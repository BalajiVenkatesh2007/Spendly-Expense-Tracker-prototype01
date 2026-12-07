(function (global) {
  'use strict';

  var Constants = global.VeridianConstants;
  var Currency = global.VeridianCurrency;
  var UI = global.VeridianUI;

  function open(app, options) {
    var opts = options || {};
    var state = app.getState();
    var isEdit = opts.mode === 'edit' && opts.transaction;
    var tx = opts.transaction || null;

    var initialType = isEdit ? tx.type : (opts.initialType || 'expense');
    var defaultCategory = isEdit
      ? tx.category
      : (initialType === 'income' ? 'Salary' : 'Food and dining');
    var initialPayment = isEdit
      ? tx.paymentMethod
      : (state.preferences.preferredPaymentMethod || 'UPI');

    var nowStr = Constants.toLocalDateTimeInput(new Date());
    var dtParts = (isEdit ? tx.dateTime : nowStr).split('T');
    var initDate = dtParts[0] || nowStr.split('T')[0];
    var initTime = (dtParts[1] || nowStr.split('T')[1] || '12:00').slice(0, 5);

    var activeCurrency = isEdit ? (tx.originalCurrency || state.preferences.currency) : state.preferences.currency;
    var currencyInfo = Currency.getCurrencyInfo(activeCurrency);

    var selectedType = initialType;
    var selectedCategory = defaultCategory;
    var selectedPayment = initialPayment;
    var receiptDataUrl = isEdit ? tx.receiptDataUrl : null;
    var isSubmitting = false;

    var sheet = UI.openModal({
      title: isEdit ? 'Edit Transaction' : 'New Transaction',
      maxWidth: '560px',
      bodyHtml:
        '<form id="txForm" class="stack" novalidate>' +
          '<div class="segmented" role="tablist" aria-label="Transaction Type">' +
            '<button type="button" class="segmented-btn ' + (selectedType === 'expense' ? 'active' : '') + '" data-tx-type="expense">Expense</button>' +
            '<button type="button" class="segmented-btn ' + (selectedType === 'income' ? 'active' : '') + '" data-tx-type="income">Income</button>' +
          '</div>' +

          '<div class="form-group">' +
            '<label class="form-label" for="txAmountInput">Amount (' + UI.esc(activeCurrency) + ')</label>' +
            '<div class="amount-input-wrap">' +
              '<span class="amount-currency-symbol">' + UI.esc(currencyInfo.symbol) + '</span>' +
              '<input id="txAmountInput" class="amount-input" type="number" inputmode="decimal" step="any" min="0.01" placeholder="0.00" value="' + (isEdit ? UI.esc(tx.amount) : '') + '" required />' +
            '</div>' +
            '<div class="form-error" id="txAmountError"></div>' +
          '</div>' +

          '<div class="form-group">' +
            '<label class="form-label" for="txTitleInput">Merchant / Title</label>' +
            '<input id="txTitleInput" type="text" maxlength="80" placeholder="e.g. Espresso Bar, Monthly Retainer" value="' + (isEdit ? UI.esc(tx.title) : '') + '" required />' +
            '<div class="form-error" id="txTitleError"></div>' +
          '</div>' +

          '<div class="form-group">' +
            '<span class="form-label">Category</span>' +
            '<div class="select-grid" id="txCategoryGrid"></div>' +
            '<div class="form-error" id="txCategoryError"></div>' +
          '</div>' +

          '<div class="form-row-2">' +
            '<div class="form-group">' +
              '<label class="form-label" for="txDateInput">Date</label>' +
              '<input id="txDateInput" type="date" max="' + UI.esc(nowStr.split('T')[0]) + '" value="' + UI.esc(initDate) + '" required />' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="txTimeInput">Time</label>' +
              '<input id="txTimeInput" type="time" value="' + UI.esc(initTime) + '" required />' +
            '</div>' +
          '</div>' +
          '<div class="form-error" id="txDateTimeError" style="margin-top:-10px;"></div>' +
          '<div id="txDatePreview" style="font-size:0.78rem;color:var(--text-secondary);margin-top:-10px;"></div>' +

          '<div class="form-group">' +
            '<span class="form-label">Payment Method</span>' +
            '<div class="select-grid" id="txPaymentGrid"></div>' +
            '<label style="display:flex;align-items:center;gap:8px;font-size:0.8rem;color:var(--text-secondary);margin-top:6px;cursor:pointer;">' +
              '<input type="checkbox" id="txPreferredPayment" style="width:18px;height:18px;min-height:18px;" ' + (!isEdit && selectedPayment === state.preferences.preferredPaymentMethod ? 'checked' : '') + ' />' +
              '<span>Save as preferred payment method</span>' +
            '</label>' +
          '</div>' +

          '<div class="form-group">' +
            '<label class="form-label" for="txDescInput">Description (Optional)</label>' +
            '<textarea id="txDescInput" rows="2" maxlength="240" placeholder="Add notes, invoice number, or context...">' + (isEdit ? UI.esc(tx.description || '') : '') + '</textarea>' +
          '</div>' +

          '<div class="form-group">' +
            '<span class="form-label">Receipt Attachment &amp; Scanner</span>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
              '<label class="btn btn-secondary btn-sm" style="cursor:pointer;">' +
                '<span>Upload Receipt Photo</span>' +
                '<input type="file" id="txReceiptInput" accept="image/*" class="sr-only" />' +
              '</label>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="txScanBtn">Scan Receipt (OCR)</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="txRemoveReceiptBtn" style="' + (receiptDataUrl ? '' : 'display:none;') + 'color:var(--danger);">Remove</button>' +
            '</div>' +
            '<div id="txReceiptStatus" style="font-size:0.78rem;color:var(--text-secondary);"></div>' +
            '<div id="txReceiptPreview">' +
              (receiptDataUrl ? '<img src="' + receiptDataUrl + '" alt="Receipt preview" style="max-height:160px;border-radius:10px;border:1px solid var(--border-subtle);margin-top:6px;" />' : '') +
            '</div>' +
          '</div>' +
        '</form>',
      footerHtml:
        '<button type="button" class="btn btn-secondary" id="txCancelBtn">Cancel</button>' +
        '<button type="submit" form="txForm" class="btn btn-primary" id="txSaveBtn">' + (isEdit ? 'Save Changes' : 'Save Transaction') + '</button>'
    });

    if (!sheet) return;

    var form = sheet.querySelector('#txForm');
    var amountInput = sheet.querySelector('#txAmountInput');
    var titleInput = sheet.querySelector('#txTitleInput');
    var dateInput = sheet.querySelector('#txDateInput');
    var timeInput = sheet.querySelector('#txTimeInput');
    var descInput = sheet.querySelector('#txDescInput');
    var catGrid = sheet.querySelector('#txCategoryGrid');
    var payGrid = sheet.querySelector('#txPaymentGrid');
    var datePreview = sheet.querySelector('#txDatePreview');
    var receiptInput = sheet.querySelector('#txReceiptInput');
    var scanBtn = sheet.querySelector('#txScanBtn');
    var removeReceiptBtn = sheet.querySelector('#txRemoveReceiptBtn');
    var receiptPreview = sheet.querySelector('#txReceiptPreview');
    var receiptStatus = sheet.querySelector('#txReceiptStatus');
    var saveBtn = sheet.querySelector('#txSaveBtn');

    function renderCategories() {
      var pool = selectedType === 'income'
        ? Constants.INCOME_CATEGORIES.concat(Constants.EXPENSE_CATEGORIES)
        : Constants.EXPENSE_CATEGORIES;
      var exists = pool.some(function (c) { return c.id === selectedCategory; });
      if (!exists) selectedCategory = pool[0].id;

      catGrid.innerHTML = pool.map(function (c) {
        var sel = c.id === selectedCategory;
        return (
          '<button type="button" class="option-card ' + (sel ? 'selected' : '') + '" data-cat-opt="' + UI.esc(c.id) + '">' +
            UI.renderCategoryIcon(c.id, 18) +
            '<span>' + UI.esc(c.id) + '</span>' +
          '</button>'
        );
      }).join('');

      catGrid.querySelectorAll('[data-cat-opt]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedCategory = btn.getAttribute('data-cat-opt');
          renderCategories();
        });
      });
    }

    function renderPayments() {
      payGrid.innerHTML = Constants.PAYMENT_METHODS.map(function (pm) {
        var sel = pm.id === selectedPayment;
        return (
          '<button type="button" class="option-card ' + (sel ? 'selected' : '') + '" data-pay-opt="' + UI.esc(pm.id) + '" style="min-height:46px;">' +
            '<span>' + UI.esc(pm.label) + '</span>' +
          '</button>'
        );
      }).join('');

      payGrid.querySelectorAll('[data-pay-opt]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedPayment = btn.getAttribute('data-pay-opt');
          renderPayments();
        });
      });
    }

    function updateDatePreview() {
      if (dateInput.value && timeInput.value) {
        datePreview.textContent = 'Scheduled: ' + UI.formatDateTimeDisplay(dateInput.value + 'T' + timeInput.value);
      } else {
        datePreview.textContent = '';
      }
    }

    sheet.querySelectorAll('[data-tx-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedType = btn.getAttribute('data-tx-type');
        sheet.querySelectorAll('[data-tx-type]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        selectedCategory = selectedType === 'income' ? 'Salary' : 'Food and dining';
        renderCategories();
      });
    });

    dateInput.addEventListener('change', updateDatePreview);
    timeInput.addEventListener('change', updateDatePreview);

    receiptInput.addEventListener('change', function () {
      var file = receiptInput.files && receiptInput.files[0];
      if (!file) return;
      receiptStatus.textContent = 'Attaching receipt image...';
      UI.compressImageFile(file, 800).then(function (dataUrl) {
        receiptDataUrl = dataUrl;
        receiptPreview.innerHTML = '<img src="' + dataUrl + '" alt="Receipt preview" style="max-height:160px;border-radius:10px;border:1px solid var(--border-subtle);margin-top:6px;" />';
        removeReceiptBtn.style.display = 'inline-flex';
        receiptStatus.textContent = 'Receipt image attached (' + file.name + ').';
      }).catch(function (err) {
        receiptStatus.textContent = err.message || 'Unable to attach receipt.';
      });
    });

    removeReceiptBtn.addEventListener('click', function () {
      receiptDataUrl = null;
      receiptInput.value = '';
      receiptPreview.innerHTML = '';
      removeReceiptBtn.style.display = 'none';
      receiptStatus.textContent = '';
    });

    scanBtn.addEventListener('click', function () {
      if (!receiptDataUrl) {
        receiptStatus.innerHTML = '<span style="color:var(--warning);">Upload a receipt photo first. Note: automatic OCR text extraction is not available offline — you can attach the receipt photo and enter the amount and merchant manually.</span>';
      } else {
        receiptStatus.innerHTML = '<span style="color:var(--warning);">Automatic OCR extraction is unsupported in offline mode. Your receipt image is securely attached; please verify amount and merchant above.</span>';
      }
    });

    sheet.querySelector('#txCancelBtn').addEventListener('click', UI.closeModal);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (isSubmitting) return;

      sheet.querySelector('#txAmountError').textContent = '';
      sheet.querySelector('#txTitleError').textContent = '';
      sheet.querySelector('#txCategoryError').textContent = '';
      sheet.querySelector('#txDateTimeError').textContent = '';

      var valid = true;
      var rawAmt = Number(amountInput.value);
      if (!amountInput.value || !Number.isFinite(rawAmt) || rawAmt <= 0) {
        sheet.querySelector('#txAmountError').textContent = 'Enter a valid positive amount greater than 0.';
        valid = false;
      }

      var title = titleInput.value.trim();
      if (!title) {
        sheet.querySelector('#txTitleError').textContent = 'Enter a merchant or transaction title.';
        valid = false;
      }

      if (!selectedCategory) {
        sheet.querySelector('#txCategoryError').textContent = 'Please select a category.';
        valid = false;
      }

      if (!dateInput.value || !timeInput.value) {
        sheet.querySelector('#txDateTimeError').textContent = 'Both date and time are required.';
        valid = false;
      } else {
        var chosen = new Date(dateInput.value + 'T' + timeInput.value);
        if (isNaN(chosen.getTime())) {
          sheet.querySelector('#txDateTimeError').textContent = 'Please enter a valid date and time.';
          valid = false;
        } else if (chosen.getTime() > Date.now() + 60000) {
          sheet.querySelector('#txDateTimeError').textContent = 'Future dates or times are not permitted.';
          valid = false;
        }
      }

      if (!valid) return;

      isSubmitting = true;
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      var payload = {
        type: selectedType,
        amount: Math.round(rawAmt * 100) / 100,
        originalCurrency: activeCurrency,
        title: title,
        category: selectedCategory,
        paymentMethod: selectedPayment,
        dateTime: dateInput.value + 'T' + timeInput.value,
        description: descInput.value.trim(),
        receiptDataUrl: receiptDataUrl || null
      };

      var savePreferred = sheet.querySelector('#txPreferredPayment').checked;
      if (savePreferred) {
        app.setPreferredPaymentMethod(selectedPayment);
      }

      if (isEdit) {
        app.updateTransaction(tx.id, payload);
      } else {
        app.addTransaction(payload);
      }
      UI.closeModal();
    });

    renderCategories();
    renderPayments();
    updateDatePreview();
    setTimeout(function () {
      if (!isEdit && amountInput) amountInput.focus();
    }, 60);
  }

  global.VeridianTxModal = {
    open: open
  };
})(window);
