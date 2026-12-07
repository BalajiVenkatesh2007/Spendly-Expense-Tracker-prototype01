(function (global) {
  'use strict';

  var Calc = global.VeridianCalc;
  var Currency = global.VeridianCurrency;
  var Constants = global.VeridianConstants;
  var UI = global.VeridianUI;

  var selectedMonth = Constants.toMonthKey(new Date());

  function openBudgetEditorModal(app, existingBudget, targetMonth) {
    var state = app.getState();
    var cur = state.preferences.currency;
    var sym = Currency.getCurrencyInfo(cur).symbol;
    var isNew = !existingBudget;

    var draftOverall = existingBudget ? existingBudget.overallLimit : 30000;
    var draftCategories = existingBudget
      ? JSON.parse(JSON.stringify(existingBudget.categoryLimits || {}))
      : { 'Food and dining': 7000, 'Transportation': 3000, 'Bills': 4000 };

    var monthValue = existingBudget ? existingBudget.month : (targetMonth || Constants.toMonthKey(new Date()));

    var sheet = UI.openModal({
      title: isNew ? 'Create Monthly Budget' : 'Edit Budget Limits',
      maxWidth: '540px',
      bodyHtml:
        '<div class="stack" id="budgetEditorBody">' +
          '<div class="form-row-2">' +
            '<div class="form-group">' +
              '<label class="form-label" for="budgetMonthInput">Budget Month</label>' +
              '<input type="month" id="budgetMonthInput" value="' + UI.esc(monthValue) + '" ' + (isNew ? '' : 'disabled') + ' />' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="budgetOverallInput">Overall Monthly Limit (' + UI.esc(sym) + ')</label>' +
              '<input type="number" inputmode="decimal" min="1" step="any" id="budgetOverallInput" value="' + UI.esc(draftOverall) + '" />' +
            '</div>' +
          '</div>' +
          '<div class="form-error" id="budgetEditorError"></div>' +
          '<div>' +
            '<div class="form-label" style="margin-bottom:8px;">Category Spending Limits</div>' +
            '<div class="stack-sm" id="budgetCatRows"></div>' +
          '</div>' +
          '<div style="padding:12px;border-radius:14px;background:var(--bg-input);border:1px solid var(--border-subtle);">' +
            '<div class="form-label" style="margin-bottom:8px;">Add Category Limit</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
              '<select id="budgetAddCatSelect" style="flex:1;min-width:160px;"></select>' +
              '<input type="number" inputmode="decimal" min="1" step="any" id="budgetAddCatAmt" placeholder="Limit (' + UI.esc(sym) + ')" style="width:130px;" />' +
              '<button type="button" class="btn btn-secondary btn-sm" id="budgetAddCatBtn">+ Add</button>' +
            '</div>' +
          '</div>' +
        '</div>',
      footerHtml:
        '<button type="button" class="btn btn-secondary" id="budgetCancelBtn">Cancel</button>' +
        '<button type="button" class="btn btn-primary" id="budgetSaveBtn">Save Changes</button>'
    });

    if (!sheet) return;

    var catRowsEl = sheet.querySelector('#budgetCatRows');
    var addSelectEl = sheet.querySelector('#budgetAddCatSelect');
    var addAmtEl = sheet.querySelector('#budgetAddCatAmt');
    var errEl = sheet.querySelector('#budgetEditorError');

    function renderEditorRows() {
      var keys = Object.keys(draftCategories);
      if (!keys.length) {
        catRowsEl.innerHTML = '<p style="margin:0;font-size:0.84rem;color:var(--text-secondary);">No category limits added yet.</p>';
      } else {
        catRowsEl.innerHTML = keys.map(function (cat) {
          return (
            '<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:var(--bg-input);border:1px solid var(--border-subtle);">' +
              '<div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;">' +
                UI.renderCategoryIcon(cat, 18) +
                '<span style="font-size:0.86rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + UI.esc(cat) + '</span>' +
              '</div>' +
              '<input type="number" inputmode="decimal" min="1" step="any" data-edit-cat-limit="' + UI.esc(cat) + '" value="' + UI.esc(draftCategories[cat]) + '" style="width:118px;min-height:38px;padding:6px 10px;" />' +
              '<button type="button" class="btn btn-ghost btn-sm" data-remove-cat-limit="' + UI.esc(cat) + '" style="color:var(--danger);padding:6px 8px;" aria-label="Remove ' + UI.esc(cat) + ' limit">Remove</button>' +
            '</div>'
          );
        }).join('');
      }

      var available = Constants.EXPENSE_CATEGORIES.filter(function (c) {
        return !(c.id in draftCategories);
      });
      if (available.length) {
        addSelectEl.disabled = false;
        sheet.querySelector('#budgetAddCatBtn').disabled = false;
        addSelectEl.innerHTML = available.map(function (c) {
          return '<option value="' + UI.esc(c.id) + '">' + UI.esc(c.id) + '</option>';
        }).join('');
      } else {
        addSelectEl.disabled = true;
        sheet.querySelector('#budgetAddCatBtn').disabled = true;
        addSelectEl.innerHTML = '<option value="">All categories budgeted</option>';
      }

      catRowsEl.querySelectorAll('[data-edit-cat-limit]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var c = inp.getAttribute('data-edit-cat-limit');
          draftCategories[c] = Number(inp.value) || 0;
        });
      });

      catRowsEl.querySelectorAll('[data-remove-cat-limit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var c = btn.getAttribute('data-remove-cat-limit');
          delete draftCategories[c];
          renderEditorRows();
        });
      });
    }

    sheet.querySelector('#budgetAddCatBtn').addEventListener('click', function () {
      errEl.textContent = '';
      var chosenCat = addSelectEl.value;
      var limitVal = Number(addAmtEl.value);
      if (!chosenCat) return;
      if (!Number.isFinite(limitVal) || limitVal <= 0) {
        errEl.textContent = 'Enter a positive limit amount to add a category limit.';
        return;
      }
      draftCategories[chosenCat] = Math.round(limitVal * 100) / 100;
      addAmtEl.value = '';
      renderEditorRows();
    });

    sheet.querySelector('#budgetCancelBtn').addEventListener('click', UI.closeModal);

    sheet.querySelector('#budgetSaveBtn').addEventListener('click', function () {
      errEl.textContent = '';
      var overallVal = Number(sheet.querySelector('#budgetOverallInput').value);
      var mVal = sheet.querySelector('#budgetMonthInput').value || monthValue;
      if (!Number.isFinite(overallVal) || overallVal <= 0) {
        errEl.textContent = 'Overall monthly limit must be greater than 0.';
        return;
      }
      var cleanCats = {};
      var badCat = false;
      Object.keys(draftCategories).forEach(function (k) {
        var v = Number(draftCategories[k]);
        if (!Number.isFinite(v) || v <= 0) badCat = true;
        else cleanCats[k] = Math.round(v * 100) / 100;
      });
      if (badCat) {
        errEl.textContent = 'All category spending limits must be greater than 0.';
        return;
      }

      selectedMonth = mVal;
      app.saveBudget({
        id: existingBudget ? existingBudget.id : ('budget_' + mVal),
        month: mVal,
        overallLimit: Math.round(overallVal * 100) / 100,
        categoryLimits: cleanCats
      });
      UI.closeModal();
    });

    renderEditorRows();
  }

  function render(root, app) {
    var state = app.getState();
    var prefs = state.preferences;
    var cur = prefs.currency;
    var masked = !!prefs.hideBalance;

    var activeBudget = (state.budgets || []).find(function (b) { return b.month === selectedMonth; }) || null;
    var status = Calc.computeBudgetStatus(activeBudget, state.transactions, prefs, state.fx);

    var alertsHtml = '';
    if (status) {
      if (status.exceededCount > 0) {
        alertsHtml += '<div class="alert-banner danger"><strong>Budget Alert:</strong> ' + status.exceededCount + ' spending limit' + (status.exceededCount > 1 ? 's have' : ' has') + ' been exceeded this month.</div>';
      }
      if (status.warningsCount > 0) {
        alertsHtml += '<div class="alert-banner warn"><strong>Approaching Limit:</strong> ' + status.warningsCount + ' budget limit' + (status.warningsCount > 1 ? 's are' : ' is') + ' at 80% or above.</div>';
      }
    }

    var bodyHtml = '';
    if (!status) {
      bodyHtml =
        '<section class="card empty-state">' +
          '<h4>No budget configured for ' + UI.esc(selectedMonth) + '</h4>' +
          '<p>Create a monthly spending limit and per-category caps to track your discipline automatically.</p>' +
          '<button type="button" class="btn btn-primary" id="createBudgetEmptyBtn" style="margin-top:8px;">+ Create Monthly Budget</button>' +
        '</section>';
    } else {
      var ov = status.overall;
      var ovPct = Math.min(100, Math.max(0, ov.percent));
      var ovFill = ov.status === 'exceeded' ? 'danger' : (ov.status === 'warn' ? 'warn' : '');
      var ovBadge = ov.status === 'exceeded' ? 'badge-danger' : (ov.status === 'warn' ? 'badge-warn' : 'badge-accent');
      var ovText = ov.status === 'exceeded' ? 'Exceeded' : (ov.status === 'warn' ? 'Warning (80%+)' : 'Healthy');

      var catCards = status.categories.length
        ? status.categories.map(function (c) {
            var fillCls = c.status === 'exceeded' ? 'danger' : (c.status === 'warn' ? 'warn' : '');
            var badgeCls = c.status === 'exceeded' ? 'badge-danger' : (c.status === 'warn' ? 'badge-warn' : 'badge-accent');
            var pctWidth = Math.min(100, Math.max(0, c.percent));
            return (
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                    '<div class="tx-icon" style="width:38px;height:38px;">' + UI.renderCategoryIcon(c.category, 18) + '</div>' +
                    '<div style="min-width:0;">' +
                      '<div style="font-weight:700;font-size:0.94rem;">' + UI.esc(c.category) + '</div>' +
                      '<div style="font-size:0.77rem;color:var(--text-secondary);" class="tabular">' + c.percent.toFixed(1) + '% used</div>' +
                    '</div>' +
                  '</div>' +
                  '<span class="badge ' + badgeCls + '">' + (c.status === 'exceeded' ? 'Exceeded' : (c.status === 'warn' ? 'Near Limit' : 'On Track')) + '</span>' +
                '</div>' +
                '<div class="progress-track"><div class="progress-fill ' + fillCls + '" style="width:' + pctWidth.toFixed(1) + '%;"></div></div>' +
                '<div style="display:flex;justify-content:space-between;margin-top:10px;font-size:0.82rem;" class="tabular">' +
                  '<span style="color:var(--text-secondary);">Spent: <strong style="color:var(--text-primary);">' + UI.esc(masked ? '••••' : Currency.formatMoney(c.spent, cur)) + '</strong> / ' + UI.esc(masked ? '••••' : Currency.formatMoney(c.limit, cur)) + '</span>' +
                  '<span style="color:' + (c.remaining >= 0 ? 'var(--income)' : 'var(--danger)') + ';font-weight:600;">' +
                    (c.remaining >= 0 ? 'Left: ' + UI.esc(masked ? '••••' : Currency.formatMoney(c.remaining, cur)) : 'Over: ' + UI.esc(masked ? '••••' : Currency.formatMoney(Math.abs(c.remaining), cur))) +
                  '</span>' +
                '</div>' +
              '</div>'
            );
          }).join('')
        : '<div class="card"><p style="margin:0;color:var(--text-secondary);">No category limits set yet. Click <strong>Edit Limits</strong> to add category caps.</p></div>';

      bodyHtml =
        '<section class="card">' +
          '<div class="card-header" style="flex-wrap:wrap;">' +
            '<div>' +
              '<div style="font-size:0.78rem;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.08em;">Overall Monthly Budget</div>' +
              '<h2 style="margin:4px 0 0;font-size:1.3rem;" class="tabular">' + UI.esc(masked ? '••••' : Currency.formatMoney(ov.spent, cur)) + ' <span style="font-size:0.9rem;color:var(--text-secondary);font-weight:500;">/ ' + UI.esc(masked ? '••••' : Currency.formatMoney(ov.limit, cur)) + '</span></h2>' +
            '</div>' +
            '<div style="display:flex;gap:8px;align-items:center;">' +
              '<span class="badge ' + ovBadge + '">' + ovText + ' (' + ov.percent.toFixed(1) + '%)</span>' +
            '</div>' +
          '</div>' +
          '<div class="progress-track" style="height:12px;"><div class="progress-fill ' + ovFill + '" style="width:' + ovPct.toFixed(1) + '%;"></div></div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;flex-wrap:wrap;gap:10px;">' +
            '<div class="tabular" style="font-size:0.88rem;color:var(--text-secondary);">' +
              (ov.remaining >= 0
                ? 'Remaining allowance: <strong style="color:var(--income);">' + UI.esc(masked ? '••••' : Currency.formatMoney(ov.remaining, cur)) + '</strong>'
                : 'Exceeded overall budget by <strong style="color:var(--danger);">' + UI.esc(masked ? '••••' : Currency.formatMoney(Math.abs(ov.remaining), cur)) + '</strong>') +
            '</div>' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" class="btn btn-danger btn-sm" id="deleteBudgetBtn">Delete Budget</button>' +
              '<button type="button" class="btn btn-primary btn-sm" id="editLimitsBtn">Edit Limits</button>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<div class="grid-2">' + catCards + '</div>';
    }

    root.innerHTML =
      '<div class="stack view-enter">' +
        '<div class="page-title-row">' +
          '<div>' +
            '<h1 class="page-title">Budgets</h1>' +
            '<p class="page-subtitle">Monthly spending limits that update live with your ledger</p>' +
          '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
            '<input type="month" id="budgetMonthPicker" value="' + UI.esc(selectedMonth) + '" style="width:auto;min-height:40px;padding:6px 12px;" aria-label="Select budget month" />' +
            '<button type="button" class="btn btn-secondary btn-sm" id="createNewBudgetBtn">' + (activeBudget ? 'Edit Limits' : '+ New Budget') + '</button>' +
          '</div>' +
        '</div>' +
        alertsHtml +
        bodyHtml +
      '</div>';

    root.querySelector('#budgetMonthPicker').addEventListener('change', function (e) {
      if (e.target.value) {
        selectedMonth = e.target.value;
        render(root, app);
      }
    });

    root.querySelector('#createNewBudgetBtn').addEventListener('click', function () {
      openBudgetEditorModal(app, activeBudget, selectedMonth);
    });

    var createEmpty = root.querySelector('#createBudgetEmptyBtn');
    if (createEmpty) {
      createEmpty.addEventListener('click', function () {
        openBudgetEditorModal(app, null, selectedMonth);
      });
    }

    var editLimitsBtn = root.querySelector('#editLimitsBtn');
    if (editLimitsBtn) {
      editLimitsBtn.addEventListener('click', function () {
        openBudgetEditorModal(app, activeBudget, selectedMonth);
      });
    }

    var deleteBtn = root.querySelector('#deleteBudgetBtn');
    if (deleteBtn && activeBudget) {
      deleteBtn.addEventListener('click', function () {
        UI.confirmDialog({
          title: 'Delete Monthly Budget',
          message: 'Delete the budget configuration for ' + activeBudget.month + '? Your transactions will not be deleted.',
          confirmLabel: 'Delete Budget',
          danger: true,
          onConfirm: function () {
            app.deleteBudget(activeBudget.id);
          }
        });
      });
    }
  }

  global.VeridianBudgetsView = {
    render: render
  };
})(window);
