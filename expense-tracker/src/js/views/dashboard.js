(function (global) {
  'use strict';

  var Calc = global.VeridianCalc;
  var Currency = global.VeridianCurrency;
  var Constants = global.VeridianConstants;
  var Charts = global.VeridianCharts;
  var UI = global.VeridianUI;

  var chartMode = 'month'; // 'month' | '6m'
  var selectedChartIdx = null;
  var menuOpen = false;

  function openBalanceDetailsModal(state, totals) {
    var cur = state.preferences.currency;
    var expenses = state.transactions.filter(function (t) { return t.type === 'expense'; });
    var highestExpense = expenses.reduce(function (max, t) {
      var amt = Currency.resolveDisplayAmount(t, state.preferences, state.fx).amount;
      return amt > max.amount ? { amount: amt, title: t.title } : max;
    }, { amount: 0, title: 'None' });

    var avgExpense = expenses.length ? totals.totalExpenses / expenses.length : 0;

    UI.openModal({
      title: 'Balance Details',
      maxWidth: '460px',
      bodyHtml:
        '<div class="stack-sm">' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Available Balance</span><strong class="tabular" style="color:var(--accent);font-size:1.1rem;">' + UI.esc(Currency.formatMoney(totals.balance, cur)) + '</strong></div>' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Total Income</span><strong class="tabular" style="color:var(--income);">+' + UI.esc(Currency.formatMoney(totals.totalIncome, cur)) + '</strong></div>' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Total Expenses</span><strong class="tabular" style="color:var(--expense);">-' + UI.esc(Currency.formatMoney(totals.totalExpenses, cur)) + '</strong></div>' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Overall Savings Rate</span><strong class="tabular">' + totals.savingsRate.toFixed(1) + '%</strong></div>' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Average Expense</span><strong class="tabular">' + UI.esc(Currency.formatMoney(avgExpense, cur)) + '</strong></div>' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Largest Expense</span><div style="text-align:right;"><div class="tabular" style="font-weight:700;">' + UI.esc(Currency.formatMoney(highestExpense.amount, cur)) + '</div><div style="font-size:0.75rem;color:var(--text-secondary);">' + UI.esc(highestExpense.title) + '</div></div></div>' +
          '<div class="settings-row"><span style="color:var(--text-secondary);">Total Ledger Entries</span><strong class="tabular">' + totals.count + '</strong></div>' +
        '</div>',
      footerHtml: '<button type="button" class="btn btn-primary" data-modal-done>Done</button>'
    }).querySelector('[data-modal-done]').addEventListener('click', UI.closeModal);
  }

  function openAccountSummaryModal(state, totals, app) {
    var cur = state.preferences.currency;
    var byMethod = {};
    Constants.PAYMENT_METHODS.forEach(function (pm) { byMethod[pm.id] = 0; });
    state.transactions.forEach(function (tx) {
      if (tx.type !== 'expense') return;
      var val = Currency.resolveDisplayAmount(tx, state.preferences, state.fx).amount;
      byMethod[tx.paymentMethod] = (byMethod[tx.paymentMethod] || 0) + val;
    });

    var rowsHtml = Constants.PAYMENT_METHODS.map(function (pm) {
      return '<div class="settings-row"><span style="color:var(--text-secondary);">' + UI.esc(pm.label) + '</span><strong class="tabular">' + UI.esc(Currency.formatMoney(byMethod[pm.id] || 0, cur)) + '</strong></div>';
    }).join('');

    var sheet = UI.openModal({
      title: 'Account Summary',
      maxWidth: '480px',
      bodyHtml:
        '<div class="stack">' +
          '<div class="alert-banner info">Account holder: <strong>' + UI.esc(state.profile.name) + '</strong> · Active display currency: <strong>' + UI.esc(cur) + '</strong></div>' +
          '<div>' +
            '<div class="form-label" style="margin-bottom:8px;">Expense Volume by Payment Method</div>' +
            '<div class="stack-sm">' + rowsHtml + '</div>' +
          '</div>' +
        '</div>',
      footerHtml:
        '<button type="button" class="btn btn-secondary" id="summaryExportCsvBtn">Export CSV</button>' +
        '<button type="button" class="btn btn-primary" id="summaryCloseBtn">Close</button>'
    });
    if (!sheet) return;
    sheet.querySelector('#summaryCloseBtn').addEventListener('click', UI.closeModal);
    sheet.querySelector('#summaryExportCsvBtn').addEventListener('click', function () {
      global.VeridianStorage.exportTransactionsCSV(state.transactions);
      UI.showToast('Transactions exported to CSV.');
    });
  }

  function render(root, app) {
    var state = app.getState();
    var prefs = state.preferences;
    var cur = prefs.currency;
    var masked = !!prefs.hideBalance;

    var totals = Calc.computeTotals(state.transactions, prefs, state.fx);
    var monthTxs = Calc.filterTransactions(state.transactions, { datePreset: 'month' });
    var monthTotals = Calc.computeTotals(monthTxs, prefs, state.fx);
    var monthCats = Calc.computeCategoryBreakdown(monthTxs, 'expense', prefs, state.fx);

    var currentMonthKey = Constants.toMonthKey(new Date());
    var currentBudget = (state.budgets || []).find(function (b) { return b.month === currentMonthKey; }) || state.budgets[0];
    var budgetStatus = Calc.computeBudgetStatus(currentBudget, state.transactions, prefs, state.fx);

    var recent = Calc.filterTransactions(state.transactions, { sortBy: 'newest' }).slice(0, 5);

    var balText = masked ? Currency.formatMoney(0, cur, { masked: true }) : Currency.formatMoney(totals.balance, cur);
    var incText = masked ? Currency.formatMoney(0, cur, { masked: true }) : Currency.formatMoney(totals.totalIncome, cur);
    var expText = masked ? Currency.formatMoney(0, cur, { masked: true }) : Currency.formatMoney(totals.totalExpenses, cur);

    var budgetHtml = '';
    if (budgetStatus) {
      var pct = Math.min(100, Math.max(0, budgetStatus.overall.percent));
      var fillCls = budgetStatus.overall.status === 'exceeded' ? 'danger' : (budgetStatus.overall.status === 'warn' ? 'warn' : '');
      var badgeCls = budgetStatus.overall.status === 'exceeded' ? 'badge-danger' : (budgetStatus.overall.status === 'warn' ? 'badge-warn' : 'badge-accent');
      var statusLabel = budgetStatus.overall.status === 'exceeded' ? 'Exceeded' : (budgetStatus.overall.status === 'warn' ? 'Approaching Limit' : 'On Track');

      budgetHtml =
        '<div class="card">' +
          '<div class="card-header">' +
            '<div>' +
              '<h2 class="card-title">Monthly Budget Progress</h2>' +
              '<div style="font-size:0.78rem;color:var(--text-secondary);">' + UI.esc(budgetStatus.month) + '</div>' +
            '</div>' +
            '<span class="badge ' + badgeCls + '">' + statusLabel + '</span>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;" class="tabular">' +
            '<span style="font-size:0.9rem;color:var(--text-secondary);">Spent <strong style="color:var(--text-primary);">' + UI.esc(masked ? '••••' : Currency.formatMoney(budgetStatus.overall.spent, cur)) + '</strong></span>' +
            '<span style="font-size:0.85rem;color:var(--text-secondary);">of ' + UI.esc(masked ? '••••' : Currency.formatMoney(budgetStatus.overall.limit, cur)) + ' (' + budgetStatus.overall.percent.toFixed(0) + '%)</span>' +
          '</div>' +
          '<div class="progress-track"><div class="progress-fill ' + fillCls + '" style="width:' + pct.toFixed(1) + '%;"></div></div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;">' +
            '<span style="font-size:0.8rem;color:var(--text-secondary);" class="tabular">' +
              (budgetStatus.overall.remaining >= 0
                ? 'Remaining: <strong style="color:var(--income);">' + UI.esc(masked ? '••••' : Currency.formatMoney(budgetStatus.overall.remaining, cur)) + '</strong>'
                : 'Over budget by <strong style="color:var(--danger);">' + UI.esc(masked ? '••••' : Currency.formatMoney(Math.abs(budgetStatus.overall.remaining), cur)) + '</strong>') +
            '</span>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="dashManageBudgetBtn">Manage Budget</button>' +
          '</div>' +
        '</div>';
    } else {
      budgetHtml =
        '<div class="card">' +
          '<div class="card-header"><h2 class="card-title">Monthly Budget Progress</h2></div>' +
          '<p style="margin:0 0 12px;color:var(--text-secondary);font-size:0.88rem;">No monthly budget configured yet.</p>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="dashManageBudgetBtn">Set Monthly Budget</button>' +
        '</div>';
    }

    var overviewCatsHtml = monthCats.categories.slice(0, 4).map(function (c) {
      return (
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--border-subtle);">' +
          '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
            '<span style="width:10px;height:10px;border-radius:50%;background:' + UI.esc(c.color) + ';flex-shrink:0;"></span>' +
            '<span style="font-size:0.86rem;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + UI.esc(c.category) + '</span>' +
          '</div>' +
          '<div class="tabular" style="font-size:0.86rem;font-weight:600;flex-shrink:0;">' +
            UI.esc(masked ? '••••' : Currency.formatMoney(c.total, cur)) +
            ' <span style="color:var(--text-muted);font-weight:400;">(' + c.percentage.toFixed(0) + '%)</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    var recentHtml = recent.length
      ? '<div class="tx-list">' + recent.map(function (tx) { return UI.renderTransactionRow(tx, state); }).join('') + '</div>'
      : '<div class="empty-state"><h4>No transactions yet</h4><p>Use Add Income or Add Expense above to record your first entry.</p></div>';

    root.innerHTML =
      '<div class="stack view-enter">' +
        '<div class="page-title-row">' +
          '<div>' +
            '<h1 class="page-title">Welcome back, ' + UI.esc(state.profile.name.split(' ')[0]) + '</h1>' +
            '<p class="page-subtitle">Real-time financial overview and recent ledger activity</p>' +
          '</div>' +
        '</div>' +

        (totals.unconvertedMismatch
          ? '<div class="alert-banner info">Some entries are stored in another currency. Enable live conversion in Profile → Preferences or view individual items for original currency values.</div>'
          : '') +

        '<div class="dashboard-grid">' +
          '<div class="stack">' +
            <!-- Main Balance Card -->
            '<section class="balance-card" aria-label="Available Balance">' +
              '<div class="balance-card-top">' +
                '<div>' +
                  '<div class="balance-label">Available Balance</div>' +
                  '<div class="balance-amount tabular" id="dashBalanceValue">' + UI.esc(balText) + '</div>' +
                  '<div class="balance-meta">' +
                    '<span class="balance-pill tabular">' + (totals.savingsRate >= 0 ? '▲ ' : '▼ ') + totals.savingsRate.toFixed(1) + '% Savings Rate</span>' +
                    '<span>' + UI.esc(cur) + ' · ' + totals.count + ' entries</span>' +
                  '</div>' +
                '</div>' +
                '<div class="balance-menu-wrap">' +
                  '<button type="button" class="balance-kebab" id="balanceMenuBtn" aria-haspopup="menu" aria-expanded="' + (menuOpen ? 'true' : 'false') + '" aria-label="Balance options">' +
                    '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>' +
                  '</button>' +
                  (menuOpen
                    ? '<div class="dropdown-menu" role="menu" id="balanceDropdown">' +
                        '<button type="button" class="dropdown-item" role="menuitem" data-bal-action="toggle-mask">' +
                          '<span>' + (masked ? 'Show Balance' : 'Hide Balance') + '</span>' +
                        '</button>' +
                        '<button type="button" class="dropdown-item" role="menuitem" data-bal-action="details">' +
                          '<span>View Balance Details</span>' +
                        '</button>' +
                        '<button type="button" class="dropdown-item" role="menuitem" data-bal-action="summary">' +
                          '<span>Account Summary</span>' +
                        '</button>' +
                      '</div>'
                    : '') +
                '</div>' +
              '</div>' +

              '<div class="balance-metrics-row">' +
                '<div class="balance-metric-box">' +
                  '<div class="balance-metric-label"><span style="color:#34D399;">↓</span> Total Income</div>' +
                  '<div class="balance-metric-val tabular">' + UI.esc(incText) + '</div>' +
                '</div>' +
                '<div class="balance-metric-box">' +
                  '<div class="balance-metric-label"><span style="color:#F87171;">↑</span> Total Expenses</div>' +
                  '<div class="balance-metric-val tabular">' + UI.esc(expText) + '</div>' +
                '</div>' +
              '</div>' +

              '<div class="balance-actions-row">' +
                '<button type="button" class="btn btn-hero-income" id="dashAddIncomeBtn">+ Add Income</button>' +
                '<button type="button" class="btn btn-hero-expense" id="dashAddExpenseBtn">- Add Expense</button>' +
              '</div>' +
            '</section>' +

            <!-- Interactive Monthly Spending Chart -->
            '<section class="card">' +
              '<div class="card-header">' +
                '<div>' +
                  '<h2 class="card-title">Monthly Spending Chart</h2>' +
                  '<div style="font-size:0.78rem;color:var(--text-secondary);">Tap any point to inspect period totals</div>' +
                '</div>' +
                '<div class="segmented" style="width:auto;">' +
                  '<button type="button" class="segmented-btn ' + (chartMode === 'month' ? 'active' : '') + '" data-dash-chart="month" style="padding:4px 10px;min-height:32px;font-size:0.76rem;">This Month</button>' +
                  '<button type="button" class="segmented-btn ' + (chartMode === '6m' ? 'active' : '') + '" data-dash-chart="6m" style="padding:4px 10px;min-height:32px;font-size:0.76rem;">6 Months</button>' +
                '</div>' +
              '</div>' +
              '<div id="dashChartMount"></div>' +
            '</section>' +
          '</div>' +

          '<div class="stack">' +
            <!-- Spending Overview -->
            '<section class="card">' +
              '<div class="card-header">' +
                '<div>' +
                  '<h2 class="card-title">Spending Overview</h2>' +
                  '<div style="font-size:0.78rem;color:var(--text-secondary);">This month\'s outflow</div>' +
                '</div>' +
                '<strong class="tabular" style="font-size:1.05rem;">' + UI.esc(masked ? '••••' : Currency.formatMoney(monthTotals.totalExpenses, cur)) + '</strong>' +
              '</div>' +
              (overviewCatsHtml || '<p style="margin:0;color:var(--text-secondary);font-size:0.86rem;">No expenses recorded this month yet.</p>') +
            '</section>' +

            budgetHtml +

            <!-- Recent Transactions -->
            '<section class="card">' +
              '<div class="card-header">' +
                '<h2 class="card-title">Recent Transactions</h2>' +
                '<button type="button" class="btn btn-ghost btn-sm" id="dashSeeAllBtn">See All →</button>' +
              '</div>' +
              recentHtml +
            '</section>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Chart mount
    var buckets = chartMode === '6m'
      ? Calc.computeSixMonthTrend(state.transactions, prefs, state.fx)
      : Calc.computeSpendingTrend(state.transactions, 'month', null, null, prefs, state.fx);

    Charts.renderInteractiveTrendChart(
      root.querySelector('#dashChartMount'),
      buckets,
      {
        currency: cur,
        masked: masked,
        showIncome: true,
        selectedIdx: selectedChartIdx,
        onSelectBucket: function (_b, idx) {
          selectedChartIdx = idx;
        }
      }
    );

    // Three-dot balance menu
    var menuBtn = root.querySelector('#balanceMenuBtn');
    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      menuOpen = !menuOpen;
      render(root, app);
    });

    var dropdown = root.querySelector('#balanceDropdown');
    if (dropdown) {
      dropdown.querySelectorAll('[data-bal-action]').forEach(function (item) {
        item.addEventListener('click', function () {
          var action = item.getAttribute('data-bal-action');
          menuOpen = false;
          if (action === 'toggle-mask') {
            app.toggleHideBalance();
          } else if (action === 'details') {
            render(root, app);
            openBalanceDetailsModal(state, totals);
          } else if (action === 'summary') {
            render(root, app);
            openAccountSummaryModal(state, totals, app);
          }
        });
      });

      var closeOutside = function (ev) {
        if (!root.contains(ev.target) || (!ev.target.closest('#balanceDropdown') && !ev.target.closest('#balanceMenuBtn'))) {
          menuOpen = false;
          document.removeEventListener('click', closeOutside);
          if (document.body.contains(root)) render(root, app);
        }
      };
      setTimeout(function () {
        document.addEventListener('click', closeOutside);
      }, 0);
    }

    root.querySelector('#dashAddIncomeBtn').addEventListener('click', function () {
      global.VeridianTxModal.open(app, { mode: 'add', initialType: 'income' });
    });

    root.querySelector('#dashAddExpenseBtn').addEventListener('click', function () {
      global.VeridianTxModal.open(app, { mode: 'add', initialType: 'expense' });
    });

    root.querySelector('#dashSeeAllBtn').addEventListener('click', function () {
      app.navigate('transactions');
    });

    var manageBudgetBtn = root.querySelector('#dashManageBudgetBtn');
    if (manageBudgetBtn) {
      manageBudgetBtn.addEventListener('click', function () {
        app.navigate('budgets');
      });
    }

    root.querySelectorAll('[data-dash-chart]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        chartMode = btn.getAttribute('data-dash-chart');
        selectedChartIdx = null;
        render(root, app);
      });
    });

    root.querySelectorAll('[data-tx-id]').forEach(function (row) {
      row.addEventListener('click', function () {
        var id = row.getAttribute('data-tx-id');
        var tx = state.transactions.find(function (t) { return t.id === id; });
        UI.openTransactionDetailModal(tx, app);
      });
    });
  }

  global.VeridianDashboardView = {
    render: render
  };
})(window);
