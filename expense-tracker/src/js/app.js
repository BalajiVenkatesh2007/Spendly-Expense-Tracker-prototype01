(function (global) {
  'use strict';

  var Storage = global.VeridianStorage;
  var Calc = global.VeridianCalc;
  var Constants = global.VeridianConstants;
  var UI = global.VeridianUI;

  var NAV_ITEMS = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: '<rect x="3" y="3" width="8" height="8" rx="2" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="3" width="8" height="5" rx="2" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="10" width="8" height="11" rx="2" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="13" width="8" height="8" rx="2" stroke="currentColor" stroke-width="1.8"/>'
    },
    {
      id: 'transactions',
      label: 'Transactions',
      icon: '<path d="M7 7h10M7 12h10M7 17h6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="4" cy="7" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="17" r="1" fill="currentColor"/>'
    },
    {
      id: 'budgets',
      label: 'Budgets',
      icon: '<path d="M4 19h16M6 15V9a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M9 11h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: '<path d="M4 19h16M7 16v-4M12 16V8M17 16V5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: '<circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="1.8"/><path d="M5 20a7 7 0 0 1 14 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    }
  ];

  var state = Storage.loadState();
  var activeTab = 'dashboard';
  var isLocked = !!(state.security && state.security.pinEnabled && state.security.pinHash);
  var pinEntry = '';

  function applyTheme() {
    var theme = (state.preferences && state.preferences.theme) || 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#070809' : '#f3f5f4');
    }
  }

  function renderNav() {
    var bottomNav = document.getElementById('bottomNav');

    if (bottomNav) {
      bottomNav.innerHTML = NAV_ITEMS.map(function (item) {
        var active = item.id === activeTab;
        return (
          '<button type="button" class="bottom-nav-btn ' + (active ? 'active' : '') + '" data-nav-tab="' + item.id + '" aria-current="' + (active ? 'page' : 'false') + '">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">' + item.icon + '</svg>' +
            '<span>' + item.label + '</span>' +
          '</button>'
        );
      }).join('');
    }

    document.querySelectorAll('[data-nav-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate(btn.getAttribute('data-nav-tab'));
      });
    });
  }

  function renderHeaderActions() {
    var mount = document.getElementById('topHeaderActions');
    if (!mount) return;
    var isDark = state.preferences.theme !== 'light';
    var pinOn = !!(state.security && state.security.pinEnabled);

    mount.innerHTML =
      (pinOn
        ? '<button type="button" class="icon-btn" id="headerLockBtn" title="Lock App" aria-label="Lock App">' +
            '<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="1.8"/></svg>' +
          '</button>'
        : '') +
      '<button type="button" class="icon-btn" id="headerThemeBtn" title="Toggle Dark/Light Theme" aria-label="Toggle Dark/Light Theme">' +
        (isDark
          ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
          : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>') +
      '</button>';

    var themeBtn = document.getElementById('headerThemeBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        app.updatePreferences({ theme: state.preferences.theme === 'dark' ? 'light' : 'dark' });
      });
    }
    var lockBtn = document.getElementById('headerLockBtn');
    if (lockBtn) {
      lockBtn.addEventListener('click', function () {
        app.lockApp();
      });
    }
  }

  function renderActiveView() {
    var root = document.getElementById('viewRoot');
    if (!root) return;

    if (activeTab === 'dashboard') global.VeridianDashboardView.render(root, app);
    else if (activeTab === 'transactions') global.VeridianTransactionsView.render(root, app);
    else if (activeTab === 'budgets') global.VeridianBudgetsView.render(root, app);
    else if (activeTab === 'analytics') global.VeridianAnalyticsView.render(root, app);
    else if (activeTab === 'profile') global.VeridianProfileView.render(root, app);
  }

  function renderPinOverlay() {
    var root = document.getElementById('pinRoot');
    if (!root) return;
    if (!isLocked) {
      root.innerHTML = '';
      return;
    }

    var dots = [0, 1, 2, 3].map(function (i) {
      return '<div class="pin-dot ' + (i < pinEntry.length ? 'filled' : '') + '"></div>';
    }).join('');

    root.innerHTML =
      '<div class="pin-overlay" role="dialog" aria-modal="true" aria-label="App Lock">' +
        '<div class="pin-card">' +
          '<svg width="56" height="56" viewBox="0 0 64 64" fill="none">' +
            '<rect width="64" height="64" rx="16" fill="#090B0D"/>' +
            '<rect x="1.5" y="1.5" width="61" height="61" rx="14.5" stroke="#22252A" stroke-width="1.5"/>' +
            '<path d="M32 10L50 18.5V31.5C50 42.4 42.3 51.3 32 54.5C21.7 51.3 14 42.4 14 31.5V18.5L32 10Z" stroke="#DDB86B" stroke-opacity="0.34" stroke-width="2" fill="#12110E"/>' +
            '<path d="M21 24.5L31.5 39.5L44 21.5" stroke="#DDB86B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="M37.5 21.5H44V28" stroke="#DDB86B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<circle cx="31.5" cy="44.5" r="2.5" fill="#DDB86B"/>' +
          '</svg>' +
          '<div>' +
            '<h2 style="margin:0;font-size:1.25rem;">Spendly Locked</h2>' +
            '<p style="margin:4px 0 0;font-size:0.84rem;color:var(--text-secondary);">Enter your 4-digit PIN to unlock</p>' +
          '</div>' +
          '<div class="pin-dots">' + dots + '</div>' +
          '<div id="pinErrorMsg" style="font-size:0.8rem;color:var(--danger);min-height:1.1em;"></div>' +
          '<div class="pin-keypad">' +
            ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', '⌫'].map(function (k) {
              return '<button type="button" class="pin-key" data-pin-key="' + k + '">' + k + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>';

    root.querySelectorAll('[data-pin-key]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.getAttribute('data-pin-key');
        if (k === 'Clear') {
          pinEntry = '';
          renderPinOverlay();
          return;
        }
        if (k === '⌫') {
          pinEntry = pinEntry.slice(0, -1);
          renderPinOverlay();
          return;
        }
        if (pinEntry.length < 4) {
          pinEntry += k;
          renderPinOverlay();
          if (pinEntry.length === 4) {
            Storage.hashPin(pinEntry).then(function (hash) {
              if (hash === state.security.pinHash) {
                isLocked = false;
                pinEntry = '';
                renderPinOverlay();
                UI.showToast('Unlocked.');
              } else {
                pinEntry = '';
                renderPinOverlay();
                var err = document.getElementById('pinErrorMsg');
                if (err) err.textContent = 'Incorrect PIN. Try again.';
              }
            });
          }
        }
      });
    });
  }

  function checkBudgetAlertsForTx(tx) {
    if (!tx || tx.type !== 'expense') return;
    var notifs = state.preferences.notifications || {};
    var monthKey = (tx.dateTime || '').slice(0, 7) || Constants.toMonthKey(new Date());
    var budget = (state.budgets || []).find(function (b) { return b.month === monthKey; });
    if (!budget) return;

    var status = Calc.computeBudgetStatus(budget, state.transactions, state.preferences, state.fx);
    if (!status) return;

    if (status.overall.status === 'exceeded' && notifs.budgetExceeded) {
      UI.showToast('Monthly overall budget exceeded!', 'error');
    } else if (status.overall.status === 'warn' && notifs.budgetWarning) {
      UI.showToast('Approaching monthly overall budget limit (' + status.overall.percent.toFixed(0) + '%).');
    } else {
      var catMatch = status.categories.find(function (c) { return c.category === tx.category; });
      if (catMatch && catMatch.status === 'exceeded' && notifs.budgetExceeded) {
        UI.showToast(tx.category + ' budget limit exceeded!', 'error');
      } else if (catMatch && catMatch.status === 'warn' && notifs.budgetWarning) {
        UI.showToast(tx.category + ' budget reached ' + catMatch.percent.toFixed(0) + '%.');
      }
    }
  }

  function renderAll() {
    applyTheme();
    renderNav();
    renderHeaderActions();
    renderActiveView();
    renderPinOverlay();
  }

  function navigate(tabId) {
    activeTab = tabId;
    renderNav();
    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  var app = {
    getState: function () { return state; },
    navigate: navigate,
    saveCurrentState: function () {
      Storage.saveState(state);
    },
    addTransaction: function (payload) {
      var nowIso = new Date().toISOString();
      var tx = Object.assign({
        id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        createdAt: nowIso,
        updatedAt: nowIso
      }, payload);
      state.transactions.unshift(tx);
      Storage.saveState(state);
      renderActiveView();
      if (state.preferences.notifications.txFeedback) {
        UI.showToast((tx.type === 'income' ? 'Income' : 'Expense') + ' saved.');
      }
      checkBudgetAlertsForTx(tx);
    },
    updateTransaction: function (id, payload) {
      var idx = state.transactions.findIndex(function (t) { return t.id === id; });
      if (idx === -1) return;
      state.transactions[idx] = Object.assign({}, state.transactions[idx], payload, {
        updatedAt: new Date().toISOString()
      });
      Storage.saveState(state);
      renderActiveView();
      if (state.preferences.notifications.txFeedback) {
        UI.showToast('Transaction updated.');
      }
      checkBudgetAlertsForTx(state.transactions[idx]);
    },
    deleteTransaction: function (id) {
      state.transactions = state.transactions.filter(function (t) { return t.id !== id; });
      Storage.saveState(state);
      renderActiveView();
      UI.showToast('Transaction deleted.');
    },
    saveBudget: function (budgetPayload) {
      var nowIso = new Date().toISOString();
      var idx = state.budgets.findIndex(function (b) { return b.month === budgetPayload.month || b.id === budgetPayload.id; });
      if (idx !== -1) {
        state.budgets[idx] = Object.assign({}, state.budgets[idx], budgetPayload, { updatedAt: nowIso });
      } else {
        state.budgets.push(Object.assign({}, budgetPayload, { createdAt: nowIso, updatedAt: nowIso }));
      }
      Storage.saveState(state);
      renderActiveView();
      UI.showToast('Budget limits saved.');
    },
    deleteBudget: function (budgetId) {
      state.budgets = state.budgets.filter(function (b) { return b.id !== budgetId; });
      Storage.saveState(state);
      renderActiveView();
      UI.showToast('Budget deleted.');
    },
    updateProfile: function (updates) {
      state.profile = Object.assign({}, state.profile, updates);
      Storage.saveState(state);
      renderActiveView();
    },
    updatePreferences: function (updates) {
      state.preferences = Object.assign({}, state.preferences, updates);
      Storage.saveState(state);
      renderAll();
    },
    setPreferredPaymentMethod: function (method) {
      state.preferences.preferredPaymentMethod = method;
      Storage.saveState(state);
    },
    toggleHideBalance: function () {
      state.preferences.hideBalance = !state.preferences.hideBalance;
      Storage.saveState(state);
      renderActiveView();
    },
    setFxRates: function (fxData) {
      state.fx = fxData;
      Storage.saveState(state);
    },
    setPinLock: function (enabled, pinHash) {
      state.security.pinEnabled = !!enabled;
      state.security.pinHash = enabled ? pinHash : null;
      Storage.saveState(state);
      renderHeaderActions();
    },
    lockApp: function () {
      if (state.security && state.security.pinEnabled && state.security.pinHash) {
        isLocked = true;
        pinEntry = '';
        renderPinOverlay();
      }
    },
    replaceState: function (newState) {
      state = newState;
      Storage.saveState(state);
      renderAll();
    },
    resetAllData: function (startEmpty) {
      state = Storage.clearAllData(startEmpty);
      isLocked = false;
      renderAll();
    }
  };

  if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }

  global.VeridianApp = app;
  renderAll();
})(window);
