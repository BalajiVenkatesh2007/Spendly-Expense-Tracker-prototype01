(function (global) {
  'use strict';

  var Calc = global.VeridianCalc;
  var Currency = global.VeridianCurrency;
  var Charts = global.VeridianCharts;
  var UI = global.VeridianUI;

  var datePreset = 'month'; // 'week' | 'month' | 'year' | 'custom'
  var customStart = '';
  var customEnd = '';
  var showTotalBreakdown = false;
  var selectedTrendBucketIdx = null;

  function openCategoryTransactionsModal(categoryName, periodTxs, app) {
    var state = app.getState();
    var prefs = state.preferences;
    var cur = prefs.currency;
    var masked = !!prefs.hideBalance;

    var catTxs = periodTxs.filter(function (t) {
      return t.type === 'expense' && t.category === categoryName;
    });
    var total = catTxs.reduce(function (sum, t) {
      return sum + Currency.resolveDisplayAmount(t, prefs, state.fx).amount;
    }, 0);

    var listHtml = catTxs.length
      ? '<div class="tx-list">' + catTxs.map(function (tx) { return UI.renderTransactionRow(tx, state); }).join('') + '</div>'
      : '<div class="empty-state"><p>No transactions found for this category in the selected period.</p></div>';

    var sheet = UI.openModal({
      title: categoryName + ' — Expenses',
      maxWidth: '520px',
      bodyHtml:
        '<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:14px;background:var(--bg-input);border:1px solid var(--border-subtle);margin-bottom:14px;">' +
          '<div>' +
            '<div style="font-size:0.78rem;color:var(--text-secondary);">Period Total (' + catTxs.length + ' tx)</div>' +
            '<strong class="tabular" style="font-size:1.15rem;">' + UI.esc(masked ? '••••' : Currency.formatMoney(total, cur)) + '</strong>' +
          '</div>' +
          '<div class="tx-icon">' + UI.renderCategoryIcon(categoryName, 20) + '</div>' +
        '</div>' +
        listHtml,
      footerHtml: '<button type="button" class="btn btn-primary" data-cat-modal-close>Done</button>'
    });
    if (!sheet) return;
    sheet.querySelector('[data-cat-modal-close]').addEventListener('click', UI.closeModal);
    sheet.querySelectorAll('[data-tx-id]').forEach(function (row) {
      row.addEventListener('click', function () {
        var id = row.getAttribute('data-tx-id');
        var tx = state.transactions.find(function (t) { return t.id === id; });
        UI.openTransactionDetailModal(tx, app);
      });
    });
  }

  function render(root, app) {
    var state = app.getState();
    var prefs = state.preferences;
    var cur = prefs.currency;
    var masked = !!prefs.hideBalance;

    if (!customStart || !customEnd) {
      var now = new Date();
      var startDefault = new Date(now.getFullYear(), now.getMonth(), 1);
      customStart = startDefault.toISOString().slice(0, 10);
      customEnd = now.toISOString().slice(0, 10);
    }

    var periodTxs = Calc.filterTransactions(state.transactions, {
      datePreset: datePreset,
      startDate: customStart,
      endDate: customEnd,
      sortBy: 'newest'
    });

    var totals = Calc.computeTotals(periodTxs, prefs, state.fx);
    var catData = Calc.computeCategoryBreakdown(periodTxs, 'expense', prefs, state.fx);
    var trendBuckets = Calc.computeSpendingTrend(state.transactions, datePreset, customStart, customEnd, prefs, state.fx);
    var periodExpenses = periodTxs.filter(function (t) { return t.type === 'expense'; });
    var avgPerTx = periodExpenses.length ? totals.totalExpenses / periodExpenses.length : 0;

    var breakdownHtml = '';
    if (showTotalBreakdown) {
      breakdownHtml =
        '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border-subtle);" class="stack-sm">' +
          '<div style="font-size:0.82rem;font-weight:600;color:var(--text-secondary);">Included Expense Transactions (' + periodExpenses.length + ')</div>' +
          (periodExpenses.length
            ? '<div class="tx-list">' + periodExpenses.map(function (tx) { return UI.renderTransactionRow(tx, state); }).join('') + '</div>'
            : '<p style="margin:0;color:var(--text-secondary);font-size:0.86rem;">No expenses in this date range.</p>') +
        '</div>';
    }

    root.innerHTML =
      '<div class="stack view-enter">' +
        '<div class="page-title-row">' +
          '<div>' +
            '<h1 class="page-title">Analytics</h1>' +
            '<p class="page-subtitle">Interactive insights computed directly from your stored transactions</p>' +
          '</div>' +
        '</div>' +

        <!-- Date Range Controls -->
        '<section class="card stack-sm">' +
          '<div class="segmented" role="tablist" aria-label="Analytics Date Range">' +
            '<button type="button" class="segmented-btn ' + (datePreset === 'week' ? 'active' : '') + '" data-an-range="week">Week</button>' +
            '<button type="button" class="segmented-btn ' + (datePreset === 'month' ? 'active' : '') + '" data-an-range="month">Month</button>' +
            '<button type="button" class="segmented-btn ' + (datePreset === 'year' ? 'active' : '') + '" data-an-range="year">Year</button>' +
            '<button type="button" class="segmented-btn ' + (datePreset === 'custom' ? 'active' : '') + '" data-an-range="custom">Custom</button>' +
          '</div>' +
          (datePreset === 'custom'
            ? '<div class="form-row-2">' +
                '<div class="form-group"><label class="form-label" for="anStartDate">From</label><input type="date" id="anStartDate" value="' + UI.esc(customStart) + '" /></div>' +
                '<div class="form-group"><label class="form-label" for="anEndDate">To</label><input type="date" id="anEndDate" value="' + UI.esc(customEnd) + '" /></div>' +
              '</div>'
            : '') +
        '</section>' +

        <!-- Interactive Total Spending Card -->
        '<section class="card card-interactive">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
            '<div>' +
              '<div style="font-size:0.78rem;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.08em;">Total Spending (' + UI.esc(datePreset) + ')</div>' +
              '<div class="tabular" style="font-size:1.75rem;font-weight:700;margin-top:4px;">' + UI.esc(masked ? '••••••' : Currency.formatMoney(totals.totalExpenses, cur)) + '</div>' +
              '<div style="font-size:0.82rem;color:var(--text-secondary);margin-top:2px;" class="tabular">' +
                periodExpenses.length + ' expenses · Avg ' + UI.esc(masked ? '••••' : Currency.formatMoney(avgPerTx, cur)) + ' / tx' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="anToggleBreakdownBtn">' +
              (showTotalBreakdown ? 'Hide Transactions' : 'View Included Expenses (' + periodExpenses.length + ')') +
            '</button>' +
          '</div>' +
          breakdownHtml +
        '</section>' +

        '<div class="grid-2">' +
          <!-- Spending Trend -->
          '<section class="card">' +
            '<div class="card-header">' +
              '<div>' +
                '<h2 class="card-title">Spending Trend</h2>' +
                '<div style="font-size:0.78rem;color:var(--text-secondary);">Select any point for exact breakdown</div>' +
              '</div>' +
            '</div>' +
            '<div id="anTrendMount"></div>' +
            '<div id="anBucketTxMount" style="margin-top:10px;"></div>' +
          '</section>' +

          <!-- Income vs Expenses -->
          '<section class="card">' +
            '<div class="card-header">' +
              '<div>' +
                '<h2 class="card-title">Income vs Expenses</h2>' +
                '<div style="font-size:0.78rem;color:var(--text-secondary);">Net savings &amp; retention ratio</div>' +
              '</div>' +
            '</div>' +
            '<div id="anIncomeExpenseMount"></div>' +
          '</section>' +
        '</div>' +

        <!-- Top Categories Donut -->
        '<section class="card">' +
          '<div class="card-header">' +
            '<div>' +
              '<h2 class="card-title">Top Spending Categories</h2>' +
              '<div style="font-size:0.78rem;color:var(--text-secondary);">Click any category slice or row to view its transactions</div>' +
            '</div>' +
          '</div>' +
          '<div id="anDonutMount"></div>' +
        '</section>' +
      '</div>';

    var bucketTxMount = root.querySelector('#anBucketTxMount');
    function renderBucketDetail(bucket) {
      if (!bucketTxMount) return;
      if (!bucket || !bucket.transactions.length) {
        bucketTxMount.innerHTML = '<div style="font-size:0.8rem;color:var(--text-muted);">No transactions in selected interval.</div>';
        return;
      }
      bucketTxMount.innerHTML =
        '<div style="font-size:0.78rem;color:var(--text-secondary);margin-bottom:6px;">Transactions in <strong>' + UI.esc(bucket.label) + '</strong> (' + bucket.transactions.length + ')</div>' +
        '<div class="tx-list">' +
          bucket.transactions.slice(0, 3).map(function (tx) { return UI.renderTransactionRow(tx, state); }).join('') +
        '</div>';
      bucketTxMount.querySelectorAll('[data-tx-id]').forEach(function (row) {
        row.addEventListener('click', function () {
          var id = row.getAttribute('data-tx-id');
          var tx = state.transactions.find(function (t) { return t.id === id; });
          UI.openTransactionDetailModal(tx, app);
        });
      });
    }

    Charts.renderInteractiveTrendChart(
      root.querySelector('#anTrendMount'),
      trendBuckets,
      {
        currency: cur,
        masked: masked,
        showIncome: true,
        selectedIdx: selectedTrendBucketIdx,
        onSelectBucket: function (bucket, idx) {
          selectedTrendBucketIdx = idx;
          renderBucketDetail(bucket);
        }
      }
    );
    if (trendBuckets.length) {
      var initBucket = typeof selectedTrendBucketIdx === 'number' && trendBuckets[selectedTrendBucketIdx]
        ? trendBuckets[selectedTrendBucketIdx]
        : trendBuckets[trendBuckets.length - 1];
      renderBucketDetail(initBucket);
    }

    Charts.renderIncomeVsExpenseChart(
      root.querySelector('#anIncomeExpenseMount'),
      totals.totalIncome,
      totals.totalExpenses,
      cur,
      masked
    );

    Charts.renderInteractiveDonutChart(
      root.querySelector('#anDonutMount'),
      catData.categories,
      catData.grandTotal,
      cur,
      masked,
      function (categoryName) {
        openCategoryTransactionsModal(categoryName, periodTxs, app);
      }
    );

    root.querySelectorAll('[data-an-range]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        datePreset = btn.getAttribute('data-an-range');
        selectedTrendBucketIdx = null;
        render(root, app);
      });
    });

    var startInput = root.querySelector('#anStartDate');
    var endInput = root.querySelector('#anEndDate');
    if (startInput) {
      startInput.addEventListener('change', function () {
        customStart = startInput.value;
        render(root, app);
      });
    }
    if (endInput) {
      endInput.addEventListener('change', function () {
        customEnd = endInput.value;
        render(root, app);
      });
    }

    root.querySelector('#anToggleBreakdownBtn').addEventListener('click', function () {
      showTotalBreakdown = !showTotalBreakdown;
      render(root, app);
    });

    root.querySelectorAll('[data-tx-id]').forEach(function (row) {
      row.addEventListener('click', function () {
        var id = row.getAttribute('data-tx-id');
        var tx = state.transactions.find(function (t) { return t.id === id; });
        UI.openTransactionDetailModal(tx, app);
      });
    });
  }

  global.VeridianAnalyticsView = {
    render: render
  };
})(window);
