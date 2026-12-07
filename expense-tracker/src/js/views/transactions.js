(function (global) {
  'use strict';

  var Calc = global.VeridianCalc;
  var Currency = global.VeridianCurrency;
  var Constants = global.VeridianConstants;
  var UI = global.VeridianUI;

  var filters = {
    search: '',
    type: 'all',
    category: 'all',
    paymentMethod: 'all',
    datePreset: 'all',
    startDate: '',
    endDate: '',
    sortBy: 'newest'
  };

  var inspectedCategory = null;

  function render(root, app) {
    var state = app.getState();
    var prefs = state.preferences;
    var cur = prefs.currency;
    var masked = !!prefs.hideBalance;

    // Preserve focus/caret if user is typing in search
    var activeEl = document.activeElement;
    var wasSearching = activeEl && activeEl.id === 'txSearchInput';
    var caretPos = wasSearching ? activeEl.selectionStart : null;

    var filtered = Calc.filterTransactions(state.transactions, filters);
    var filteredTotals = Calc.computeTotals(filtered, prefs, state.fx);
    var allExpenseCats = Calc.computeCategoryBreakdown(state.transactions, 'expense', prefs, state.fx);

    if (!inspectedCategory && allExpenseCats.categories.length) {
      inspectedCategory = allExpenseCats.categories[0].category;
    }

    var inspectedMeta = inspectedCategory ? (allExpenseCats.byCategory[inspectedCategory] || { total: 0, count: 0 }) : { total: 0, count: 0 };
    var inspectedPct = allExpenseCats.grandTotal > 0 ? (inspectedMeta.total / allExpenseCats.grandTotal) * 100 : 0;

    var catTilesHtml = Constants.EXPENSE_CATEGORIES.map(function (cat) {
      var stats = allExpenseCats.byCategory[cat.id] || { total: 0, count: 0 };
      var isSel = inspectedCategory === cat.id;
      return (
        '<button type="button" class="cat-tile ' + (isSel ? 'active' : '') + '" data-cat-tile="' + UI.esc(cat.id) + '">' +
          '<div class="tx-icon" style="width:36px;height:36px;border-radius:10px;' + (isSel ? 'background:var(--accent);color:var(--text-inverse);border-color:var(--accent);' : '') + '">' +
            UI.renderCategoryIcon(cat.id, 18) +
          '</div>' +
          '<span class="cat-tile-name">' + UI.esc(cat.short) + '</span>' +
          '<span class="cat-tile-val tabular">' + UI.esc(masked ? '••••' : Currency.formatMoney(stats.total, cur, { compact: true })) + '</span>' +
        '</button>'
      );
    }).join('');

    var categoryOptionsHtml = '<option value="all">All Categories</option>' +
      Constants.ALL_CATEGORIES.map(function (c) {
        return '<option value="' + UI.esc(c.id) + '" ' + (filters.category === c.id ? 'selected' : '') + '>' + UI.esc(c.id) + '</option>';
      }).join('');

    var paymentOptionsHtml = '<option value="all">All Payments</option>' +
      Constants.PAYMENT_METHODS.map(function (pm) {
        return '<option value="' + UI.esc(pm.id) + '" ' + (filters.paymentMethod === pm.id ? 'selected' : '') + '>' + UI.esc(pm.label) + '</option>';
      }).join('');

    var listHtml = filtered.length
      ? '<div class="tx-list">' + filtered.map(function (tx) { return UI.renderTransactionRow(tx, state); }).join('') + '</div>'
      : '<div class="empty-state">' +
          '<h4>No matching transactions</h4>' +
          '<p>Try adjusting your search or filters, or create a new entry.</p>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="txClearFiltersEmpty">Reset Filters</button>' +
        '</div>';

    root.innerHTML =
      '<div class="stack view-enter">' +
        '<div class="page-title-row">' +
          '<div>' +
            '<h1 class="page-title">Transactions</h1>' +
            '<p class="page-subtitle">Search, filter, inspect categories, and manage entries</p>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" id="txNewBtn">+ New</button>' +
        '</div>' +

        <!-- Spending by Category (Interactive clickable icons) -->
        '<section class="card">' +
          '<div class="card-header">' +
            '<div>' +
              '<h2 class="card-title">Spending by Category</h2>' +
              '<div style="font-size:0.78rem;color:var(--text-secondary);">Tap any category icon to inspect totals</div>' +
            '</div>' +
            '<span class="badge badge-accent tabular">' + UI.esc(masked ? '••••' : Currency.formatMoney(allExpenseCats.grandTotal, cur)) + ' Total</span>' +
          '</div>' +
          '<div class="cat-icon-grid">' + catTilesHtml + '</div>' +
          (inspectedCategory
            ? '<div style="margin-top:12px;padding:12px 14px;border-radius:14px;background:var(--bg-input);border:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
                '<div>' +
                  '<div style="font-weight:700;font-size:0.94rem;">' + UI.esc(inspectedCategory) + '</div>' +
                  '<div style="font-size:0.8rem;color:var(--text-secondary);" class="tabular">' +
                    '<strong style="color:var(--text-primary);">' + UI.esc(masked ? '••••' : Currency.formatMoney(inspectedMeta.total, cur)) + '</strong> · ' +
                    inspectedMeta.count + ' transaction' + (inspectedMeta.count === 1 ? '' : 's') + ' · ' +
                    inspectedPct.toFixed(1) + '% of total expenses' +
                  '</div>' +
                '</div>' +
                '<div style="display:flex;gap:8px;">' +
                  '<button type="button" class="btn btn-secondary btn-sm" id="txApplyCatFilter">' +
                    (filters.category === inspectedCategory ? 'Clear Category Filter' : 'Filter List') +
                  '</button>' +
                '</div>' +
              '</div>'
            : '') +
        '</section>' +

        <!-- Filters & Search -->
        '<section class="card stack-sm">' +
          '<div style="display:flex;gap:8px;align-items:center;">' +
            '<input type="search" id="txSearchInput" placeholder="Search by title, merchant, or description..." value="' + UI.esc(filters.search) + '" aria-label="Search transactions" />' +
            (filters.search ? '<button type="button" class="btn btn-secondary btn-sm" id="txClearSearchBtn">Clear</button>' : '') +
          '</div>' +

          '<div class="chip-scroll" role="group" aria-label="Date Filter">' +
            ['all', 'day', 'week', 'month', 'custom'].map(function (p) {
              var labels = { all: 'All Time', day: 'Day', week: 'Week', month: 'Month', custom: 'Custom Range' };
              return '<button type="button" class="chip ' + (filters.datePreset === p ? 'active' : '') + '" data-date-preset="' + p + '">' + labels[p] + '</button>';
            }).join('') +
          '</div>' +

          (filters.datePreset === 'custom'
            ? '<div class="form-row-2">' +
                '<div class="form-group"><label class="form-label" for="txFilterStart">Start Date</label><input type="date" id="txFilterStart" value="' + UI.esc(filters.startDate) + '" /></div>' +
                '<div class="form-group"><label class="form-label" for="txFilterEnd">End Date</label><input type="date" id="txFilterEnd" value="' + UI.esc(filters.endDate) + '" /></div>' +
              '</div>'
            : '') +

          '<div class="segmented" role="group" aria-label="Type Filter">' +
            '<button type="button" class="segmented-btn ' + (filters.type === 'all' ? 'active' : '') + '" data-type-filter="all">All</button>' +
            '<button type="button" class="segmented-btn ' + (filters.type === 'expense' ? 'active' : '') + '" data-type-filter="expense">Expenses</button>' +
            '<button type="button" class="segmented-btn ' + (filters.type === 'income' ? 'active' : '') + '" data-type-filter="income">Income</button>' +
          '</div>' +

          '<div class="grid-3">' +
            '<div class="form-group">' +
              '<label class="form-label" for="txCatSelect">Category</label>' +
              '<select id="txCatSelect">' + categoryOptionsHtml + '</select>' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="txPaySelect">Payment Method</label>' +
              '<select id="txPaySelect">' + paymentOptionsHtml + '</select>' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="txSortSelect">Sort By</label>' +
              '<select id="txSortSelect">' +
                '<option value="newest" ' + (filters.sortBy === 'newest' ? 'selected' : '') + '>Newest first</option>' +
                '<option value="oldest" ' + (filters.sortBy === 'oldest' ? 'selected' : '') + '>Oldest first</option>' +
                '<option value="highest" ' + (filters.sortBy === 'highest' ? 'selected' : '') + '>Highest amount</option>' +
                '<option value="lowest" ' + (filters.sortBy === 'lowest' ? 'selected' : '') + '>Lowest amount</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
        '</section>' +

        <!-- Filtered Summary & List -->
        '<section class="card">' +
          '<div class="card-header" style="flex-wrap:wrap;">' +
            '<h2 class="card-title">' + filtered.length + ' Transaction' + (filtered.length === 1 ? '' : 's') + '</h2>' +
            '<div style="display:flex;gap:12px;font-size:0.82rem;" class="tabular">' +
              '<span style="color:var(--income);">In: ' + UI.esc(masked ? '••••' : Currency.formatMoney(filteredTotals.totalIncome, cur)) + '</span>' +
              '<span style="color:var(--expense);">Out: ' + UI.esc(masked ? '••••' : Currency.formatMoney(filteredTotals.totalExpenses, cur)) + '</span>' +
            '</div>' +
          '</div>' +
          listHtml +
        '</section>' +
      '</div>';

    var searchInput = root.querySelector('#txSearchInput');
    if (wasSearching && searchInput) {
      searchInput.focus();
      if (typeof caretPos === 'number') searchInput.setSelectionRange(caretPos, caretPos);
    }

    searchInput.addEventListener('input', function () {
      filters.search = searchInput.value;
      render(root, app);
    });

    var clearSearchBtn = root.querySelector('#txClearSearchBtn');
    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', function () {
        filters.search = '';
        render(root, app);
      });
    }

    root.querySelector('#txNewBtn').addEventListener('click', function () {
      global.VeridianTxModal.open(app, { mode: 'add', initialType: filters.type === 'income' ? 'income' : 'expense' });
    });

    root.querySelectorAll('[data-cat-tile]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        inspectedCategory = btn.getAttribute('data-cat-tile');
        render(root, app);
      });
    });

    var applyCatBtn = root.querySelector('#txApplyCatFilter');
    if (applyCatBtn) {
      applyCatBtn.addEventListener('click', function () {
        filters.category = filters.category === inspectedCategory ? 'all' : inspectedCategory;
        render(root, app);
      });
    }

    root.querySelectorAll('[data-date-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filters.datePreset = btn.getAttribute('data-date-preset');
        render(root, app);
      });
    });

    var startEl = root.querySelector('#txFilterStart');
    var endEl = root.querySelector('#txFilterEnd');
    if (startEl) {
      startEl.addEventListener('change', function () {
        filters.startDate = startEl.value;
        render(root, app);
      });
    }
    if (endEl) {
      endEl.addEventListener('change', function () {
        filters.endDate = endEl.value;
        render(root, app);
      });
    }

    root.querySelectorAll('[data-type-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filters.type = btn.getAttribute('data-type-filter');
        render(root, app);
      });
    });

    root.querySelector('#txCatSelect').addEventListener('change', function (e) {
      filters.category = e.target.value;
      render(root, app);
    });

    root.querySelector('#txPaySelect').addEventListener('change', function (e) {
      filters.paymentMethod = e.target.value;
      render(root, app);
    });

    root.querySelector('#txSortSelect').addEventListener('change', function (e) {
      filters.sortBy = e.target.value;
      render(root, app);
    });

    var resetEmptyBtn = root.querySelector('#txClearFiltersEmpty');
    if (resetEmptyBtn) {
      resetEmptyBtn.addEventListener('click', function () {
        filters = {
          search: '',
          type: 'all',
          category: 'all',
          paymentMethod: 'all',
          datePreset: 'all',
          startDate: '',
          endDate: '',
          sortBy: 'newest'
        };
        render(root, app);
      });
    }

    root.querySelectorAll('[data-tx-id]').forEach(function (row) {
      row.addEventListener('click', function () {
        var id = row.getAttribute('data-tx-id');
        var tx = state.transactions.find(function (t) { return t.id === id; });
        UI.openTransactionDetailModal(tx, app);
      });
    });
  }

  global.VeridianTransactionsView = {
    render: render
  };
})(window);
