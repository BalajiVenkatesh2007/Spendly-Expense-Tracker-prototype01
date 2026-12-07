(function (global) {
  'use strict';

  var Constants = global.VeridianConstants;
  var Currency = global.VeridianCurrency;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateTimeDisplay(dateTimeStr) {
    var d = new Date(dateTimeStr);
    if (isNaN(d.getTime())) return dateTimeStr || '—';
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }) + ' · ' + d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function renderCategoryIcon(categoryId, size) {
    var meta = Constants.getCategoryMeta(categoryId);
    var s = size || 20;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">' + meta.icon + '</svg>';
  }

  function showToast(message, type) {
    var root = document.getElementById('toastRoot');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'success');
    var dotColor = type === 'error' ? 'var(--danger)' : 'var(--accent)';
    el.innerHTML =
      '<span style="width:8px;height:8px;border-radius:50%;background:' + dotColor + ';flex-shrink:0;"></span>' +
      '<span>' + esc(message) + '</span>';
    root.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  var activeModalCleanup = null;

  function closeModal() {
    var root = document.getElementById('modalRoot');
    if (root) root.innerHTML = '';
    if (typeof activeModalCleanup === 'function') {
      activeModalCleanup();
      activeModalCleanup = null;
    }
    document.body.style.overflow = '';
  }

  function openModal(options) {
    closeModal();
    var root = document.getElementById('modalRoot');
    if (!root) return null;

    var opts = options || {};
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    if (opts.title) backdrop.setAttribute('aria-label', opts.title);

    var footerHtml = opts.footerHtml
      ? '<div class="modal-footer">' + opts.footerHtml + '</div>'
      : '';

    backdrop.innerHTML =
      '<div class="modal-sheet" style="' + (opts.maxWidth ? 'max-width:' + opts.maxWidth + ';' : '') + '">' +
        '<div class="modal-header">' +
          '<h3 class="modal-title">' + esc(opts.title || '') + '</h3>' +
          '<button type="button" class="icon-btn" data-modal-close aria-label="Close modal">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="modal-body">' + (opts.bodyHtml || '') + '</div>' +
        footerHtml +
      '</div>';

    root.appendChild(backdrop);
    document.body.style.overflow = 'hidden';

    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal();
    });
    var closeBtn = backdrop.querySelector('[data-modal-close]');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    function onEsc(e) {
      if (e.key === 'Escape') closeModal();
    }
    document.addEventListener('keydown', onEsc);
    activeModalCleanup = function () {
      document.removeEventListener('keydown', onEsc);
    };

    return backdrop.querySelector('.modal-sheet');
  }

  function confirmDialog(options) {
    var opts = options || {};
    var sheet = openModal({
      title: opts.title || 'Confirm Action',
      maxWidth: '420px',
      bodyHtml:
        '<p style="margin:0;color:var(--text-secondary);font-size:0.94rem;">' + esc(opts.message || 'Are you sure?') + '</p>' +
        (opts.requireKeyword
          ? '<div class="form-group" style="margin-top:14px;"><label class="form-label">Type <strong>' + esc(opts.requireKeyword) + '</strong> to confirm</label><input type="text" id="confirmKeywordInput" autocomplete="off" placeholder="' + esc(opts.requireKeyword) + '" /></div>'
          : ''),
      footerHtml:
        '<button type="button" class="btn btn-secondary" data-confirm-cancel>' + esc(opts.cancelLabel || 'Cancel') + '</button>' +
        '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-confirm-ok>' + esc(opts.confirmLabel || 'Confirm') + '</button>'
    });

    if (!sheet) return;
    var okBtn = sheet.querySelector('[data-confirm-ok]');
    var cancelBtn = sheet.querySelector('[data-confirm-cancel]');
    var kwInput = sheet.querySelector('#confirmKeywordInput');

    if (kwInput && opts.requireKeyword) {
      okBtn.disabled = true;
      kwInput.addEventListener('input', function () {
        okBtn.disabled = kwInput.value.trim() !== opts.requireKeyword;
      });
    }

    cancelBtn.addEventListener('click', closeModal);
    okBtn.addEventListener('click', function () {
      closeModal();
      if (typeof opts.onConfirm === 'function') opts.onConfirm();
    });
  }

  function renderTransactionRow(tx, state, options) {
    var opts = options || {};
    var prefs = state.preferences || {};
    var masked = !!prefs.hideBalance && !opts.ignoreMask;
    var resolved = Currency.resolveDisplayAmount(tx, prefs, state.fx);
    var prefix = tx.type === 'income' ? '+' : '-';
    var formattedAmt = masked
      ? Currency.formatMoney(0, resolved.displayCurrency, { masked: true })
      : prefix + Currency.formatMoney(resolved.amount, resolved.displayCurrency);

    var origBadge = '';
    if (!masked && resolved.mismatch) {
      origBadge = '<div class="tx-orig tabular">' +
        (resolved.converted ? '≈ from ' : 'Orig: ') +
        Currency.formatMoney(resolved.originalAmount, resolved.originalCurrency) + ' ' + esc(resolved.originalCurrency) +
        '</div>';
    }

    return (
      '<button type="button" class="tx-row" data-tx-id="' + esc(tx.id) + '">' +
        '<div class="tx-left">' +
          '<div class="tx-icon ' + esc(tx.type) + '">' + renderCategoryIcon(tx.category, 20) + '</div>' +
          '<div class="tx-info">' +
            '<div class="tx-title">' + esc(tx.title || tx.category) + '</div>' +
            '<div class="tx-sub">' +
              '<span>' + esc(tx.category) + '</span>' +
              '<span>·</span>' +
              '<span>' + esc(tx.paymentMethod) + '</span>' +
              '<span>·</span>' +
              '<span>' + esc(formatDateTimeDisplay(tx.dateTime)) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="tx-right">' +
          '<div class="tx-amount tabular ' + esc(tx.type) + '">' + esc(formattedAmt) + '</div>' +
          origBadge +
        '</div>' +
      '</button>'
    );
  }

  function openTransactionDetailModal(tx, app) {
    if (!tx) return;
    var state = app.getState();
    var resolved = Currency.resolveDisplayAmount(tx, state.preferences, state.fx);
    var amtText = (tx.type === 'income' ? '+' : '-') + Currency.formatMoney(resolved.amount, resolved.displayCurrency);

    var receiptHtml = tx.receiptDataUrl
      ? '<div style="margin-top:14px;">' +
          '<div class="form-label" style="margin-bottom:6px;">Attached Receipt</div>' +
          '<img src="' + tx.receiptDataUrl + '" alt="Transaction receipt" style="max-height:220px;border-radius:12px;border:1px solid var(--border-subtle);width:100%;object-fit:contain;background:var(--bg-input);" />' +
        '</div>'
      : '';

    var sheet = openModal({
      title: 'Transaction Details',
      bodyHtml:
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px;border-radius:16px;background:var(--bg-input);border:1px solid var(--border-subtle);margin-bottom:16px;">' +
          '<div style="display:flex;align-items:center;gap:12px;min-width:0;">' +
            '<div class="tx-icon ' + esc(tx.type) + '">' + renderCategoryIcon(tx.category, 22) + '</div>' +
            '<div style="min-width:0;">' +
              '<div style="font-weight:700;font-size:1.05rem;">' + esc(tx.title || tx.category) + '</div>' +
              '<div class="badge ' + (tx.type === 'income' ? 'badge-accent' : '') + '" style="margin-top:4px;">' + esc(tx.type === 'income' ? 'Income' : 'Expense') + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="tabular" style="font-size:1.25rem;font-weight:700;color:' + (tx.type === 'income' ? 'var(--income)' : 'var(--text-primary)') + ';">' + esc(amtText) + '</div>' +
        '</div>' +
        (resolved.mismatch
          ? '<div class="alert-banner info" style="margin-bottom:14px;">Stored original amount: <strong class="tabular">' + esc(Currency.formatMoney(resolved.originalAmount, resolved.originalCurrency)) + ' ' + esc(resolved.originalCurrency) + '</strong></div>'
          : '') +
        '<div class="stack-sm">' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Category</span><strong>' + esc(tx.category) + '</strong></div>' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Payment Method</span><strong>' + esc(tx.paymentMethod) + '</strong></div>' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Date &amp; Time</span><strong class="tabular">' + esc(formatDateTimeDisplay(tx.dateTime)) + '</strong></div>' +
          '<div class="settings-row" style="align-items:flex-start;flex-direction:column;gap:4px;"><span style="color:var(--text-secondary);font-size:0.82rem;">Description</span><span>' + esc(tx.description || 'No description provided.') + '</span></div>' +
        '</div>' +
        receiptHtml,
      footerHtml:
        '<button type="button" class="btn btn-danger" id="txDetailDeleteBtn">Delete</button>' +
        '<button type="button" class="btn btn-primary" id="txDetailEditBtn">Edit Transaction</button>'
    });

    if (!sheet) return;
    sheet.querySelector('#txDetailEditBtn').addEventListener('click', function () {
      closeModal();
      global.VeridianTxModal.open(app, { mode: 'edit', transaction: tx });
    });
    sheet.querySelector('#txDetailDeleteBtn').addEventListener('click', function () {
      confirmDialog({
        title: 'Delete Transaction',
        message: 'Remove "' + (tx.title || tx.category) + '"? All dashboard totals, analytics, and budget calculations will update immediately.',
        confirmLabel: 'Delete',
        danger: true,
        onConfirm: function () {
          app.deleteTransaction(tx.id);
        }
      });
    });
  }

  function compressImageFile(file, maxDim) {
    return new Promise(function (resolve, reject) {
      if (!file || !file.type || file.type.indexOf('image/') !== 0) {
        reject(new Error('Please select a valid image file (PNG, JPG, WebP).'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Could not read selected file.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('Invalid image file.')); };
        img.onload = function () {
          var limit = maxDim || 720;
          var w = img.width;
          var h = img.height;
          if (w > limit || h > limit) {
            if (w >= h) {
              h = Math.round((h * limit) / w);
              w = limit;
            } else {
              w = Math.round((w * limit) / h);
              h = limit;
            }
          }
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  global.VeridianUI = {
    esc: esc,
    formatDateTimeDisplay: formatDateTimeDisplay,
    renderCategoryIcon: renderCategoryIcon,
    showToast: showToast,
    openModal: openModal,
    closeModal: closeModal,
    confirmDialog: confirmDialog,
    renderTransactionRow: renderTransactionRow,
    openTransactionDetailModal: openTransactionDetailModal,
    compressImageFile: compressImageFile
  };
})(window);
