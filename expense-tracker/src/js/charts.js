(function (global) {
  'use strict';

  var Currency = global.VeridianCurrency;
  var UI = global.VeridianUI;

  function renderInteractiveTrendChart(container, buckets, options) {
    if (!container) return;
    var opts = options || {};
    var currency = opts.currency || 'INR';
    var masked = !!opts.masked;
    var list = buckets || [];

    if (!list.length) {
      container.innerHTML = '<div class="empty-state"><p>No activity in this date range yet.</p></div>';
      return;
    }

    var selectedIdx = typeof opts.selectedIdx === 'number' && opts.selectedIdx < list.length
      ? opts.selectedIdx
      : list.length - 1;

    var maxVal = 1;
    list.forEach(function (b) {
      if (b.expense > maxVal) maxVal = b.expense;
      if (opts.showIncome && b.income > maxVal) maxVal = b.income;
    });

    var svgW = 560;
    var svgH = 190;
    var padL = 14;
    var padR = 14;
    var padT = 18;
    var padB = 34;
    var plotW = svgW - padL - padR;
    var plotH = svgH - padT - padB;
    var step = list.length > 1 ? plotW / (list.length - 1) : plotW / 2;

    var points = list.map(function (b, idx) {
      var x = list.length === 1 ? padL + plotW / 2 : padL + idx * step;
      var y = padT + plotH - (b.expense / maxVal) * plotH;
      return { x: x, y: y, b: b, idx: idx };
    });

    var linePath = points.map(function (p, i) {
      return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1);
    }).join(' ');

    var areaPath = linePath +
      ' L' + points[points.length - 1].x.toFixed(1) + ',' + (padT + plotH) +
      ' L' + points[0].x.toFixed(1) + ',' + (padT + plotH) + ' Z';

    var gridLines = [0.25, 0.5, 0.75, 1].map(function (ratio) {
      var gy = padT + plotH - ratio * plotH;
      return '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (svgW - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--border-subtle)" stroke-dasharray="4 4"/>';
    }).join('');

    var barW = Math.min(26, Math.max(10, (plotW / Math.max(list.length, 1)) * 0.45));
    var interactiveNodes = points.map(function (p) {
      var isSel = p.idx === selectedIdx;
      var barH = Math.max(3, (p.b.expense / maxVal) * plotH);
      var barY = padT + plotH - barH;
      return (
        '<g data-chart-idx="' + p.idx + '" style="cursor:pointer;">' +
          '<rect x="' + (p.x - barW / 2).toFixed(1) + '" y="' + barY.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + barH.toFixed(1) + '" rx="5" fill="' + (isSel ? 'var(--accent)' : 'rgba(221,184,107,0.22)') + '"/>' +
          '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (isSel ? 6 : 4) + '" fill="' + (isSel ? 'var(--accent)' : 'var(--bg-surface)') + '" stroke="var(--accent)" stroke-width="2.2"/>' +
          '<rect x="' + (p.x - Math.max(barW, 24) / 2).toFixed(1) + '" y="' + padT + '" width="' + Math.max(barW, 24).toFixed(1) + '" height="' + (plotH + 26) + '" fill="transparent"/>' +
          '<text x="' + p.x.toFixed(1) + '" y="' + (svgH - 10) + '" text-anchor="middle" font-size="11" fill="' + (isSel ? 'var(--accent)' : 'var(--text-muted)') + '" font-weight="' + (isSel ? '700' : '500') + '">' + UI.esc(p.b.label) + '</text>' +
        '</g>'
      );
    }).join('');

    function buildInfoHtml(idx) {
      var item = list[idx] || list[0];
      var expTxt = masked ? Currency.formatMoney(0, currency, { masked: true }) : Currency.formatMoney(item.expense, currency);
      var incTxt = masked ? Currency.formatMoney(0, currency, { masked: true }) : Currency.formatMoney(item.income, currency);
      return (
        '<div><strong>' + UI.esc(item.label) + '</strong> · <span style="color:var(--text-secondary);">' + item.transactions.length + ' tx</span></div>' +
        '<div style="display:flex;gap:12px;align-items:center;" class="tabular">' +
          '<span>Spent: <strong style="color:var(--text-primary);">' + UI.esc(expTxt) + '</strong></span>' +
          (opts.showIncome ? '<span>In: <strong style="color:var(--income);">' + UI.esc(incTxt) + '</strong></span>' : '') +
        '</div>'
      );
    }

    container.innerHTML =
      '<div class="chart-wrap">' +
        '<div class="chart-tooltip-bar" data-chart-readout>' + buildInfoHtml(selectedIdx) + '</div>' +
        '<svg viewBox="0 0 ' + svgW + ' ' + svgH + '" width="100%" style="overflow:visible;" role="img" aria-label="Interactive spending trend chart">' +
          '<defs>' +
            '<linearGradient id="spendlyAreaGrad" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#DDB86B" stop-opacity="0.24"/>' +
              '<stop offset="100%" stop-color="#DDB86B" stop-opacity="0.0"/>' +
            '</linearGradient>' +
          '</defs>' +
          gridLines +
          '<path d="' + areaPath + '" fill="url(#spendlyAreaGrad)"/>' +
          '<path d="' + linePath + '" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
          interactiveNodes +
        '</svg>' +
      '</div>';

    var groups = container.querySelectorAll('[data-chart-idx]');
    groups.forEach(function (g) {
      g.addEventListener('click', function () {
        var idx = Number(g.getAttribute('data-chart-idx'));
        renderInteractiveTrendChart(container, list, Object.assign({}, opts, { selectedIdx: idx }));
        if (typeof opts.onSelectBucket === 'function') {
          opts.onSelectBucket(list[idx], idx);
        }
      });
    });
  }

  function renderIncomeVsExpenseChart(container, income, expense, currency, masked) {
    if (!container) return;
    var max = Math.max(income, expense, 1);
    var incPct = Math.round((income / max) * 100);
    var expPct = Math.round((expense / max) * 100);
    var savings = income - expense;
    var savingsPct = income > 0 ? ((savings / income) * 100) : 0;

    var incStr = masked ? Currency.formatMoney(0, currency, { masked: true }) : Currency.formatMoney(income, currency);
    var expStr = masked ? Currency.formatMoney(0, currency, { masked: true }) : Currency.formatMoney(expense, currency);
    var savStr = masked ? Currency.formatMoney(0, currency, { masked: true }) : Currency.formatMoney(savings, currency, { showPlus: true });

    container.innerHTML =
      '<div class="stack-sm">' +
        '<div>' +
          '<div style="display:flex;justify-content:space-between;font-size:0.85rem;margin-bottom:6px;">' +
            '<span style="color:var(--text-secondary);">Total Income</span>' +
            '<strong class="tabular" style="color:var(--income);">' + UI.esc(incStr) + '</strong>' +
          '</div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + incPct + '%;"></div></div>' +
        '</div>' +
        '<div>' +
          '<div style="display:flex;justify-content:space-between;font-size:0.85rem;margin-bottom:6px;">' +
            '<span style="color:var(--text-secondary);">Total Expenses</span>' +
            '<strong class="tabular" style="color:var(--expense);">' + UI.esc(expStr) + '</strong>' +
          '</div>' +
          '<div class="progress-track"><div class="progress-fill danger" style="width:' + expPct + '%;background:var(--expense);"></div></div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:12px;background:var(--bg-input);border:1px solid var(--border-subtle);margin-top:4px;">' +
          '<div>' +
            '<div style="font-size:0.78rem;color:var(--text-secondary);">Net Savings</div>' +
            '<div class="tabular" style="font-size:1.05rem;font-weight:700;color:' + (savings >= 0 ? 'var(--income)' : 'var(--danger)') + ';">' + UI.esc(savStr) + '</div>' +
          '</div>' +
          '<div class="badge ' + (savingsPct >= 0 ? 'badge-accent' : 'badge-danger') + ' tabular">' +
            (income > 0 ? savingsPct.toFixed(1) + '% saved' : 'No income in range') +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function renderInteractiveDonutChart(container, categories, grandTotal, currency, masked, onSelectCategory) {
    if (!container) return;
    if (!categories || !categories.length || grandTotal <= 0) {
      container.innerHTML = '<div class="empty-state"><p>No expense data in this range to plot categories.</p></div>';
      return;
    }

    var radius = 70;
    var circumference = 2 * Math.PI * radius;
    var offset = 0;

    var segments = categories.map(function (c, i) {
      var dash = (c.total / grandTotal) * circumference;
      var gap = Math.max(0, circumference - dash);
      var seg =
        '<circle cx="95" cy="95" r="' + radius + '" fill="transparent" ' +
        'stroke="' + UI.esc(c.color) + '" stroke-width="22" ' +
        'stroke-dasharray="' + dash.toFixed(2) + ' ' + gap.toFixed(2) + '" ' +
        'stroke-dashoffset="' + (-offset).toFixed(2) + '" ' +
        'data-donut-cat="' + UI.esc(c.category) + '" style="cursor:pointer;transition:opacity 160ms ease;" />';
      offset += dash;
      return seg;
    }).join('');

    var centerTotal = masked ? '••••' : Currency.formatMoney(grandTotal, currency, { compact: true });

    var legend = categories.map(function (c) {
      var amtStr = masked ? Currency.formatMoney(0, currency, { masked: true }) : Currency.formatMoney(c.total, currency);
      return (
        '<button type="button" class="settings-row" data-donut-cat="' + UI.esc(c.category) + '" style="padding:10px 12px;min-height:46px;">' +
          '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
            '<span style="width:10px;height:10px;border-radius:50%;background:' + UI.esc(c.color) + ';flex-shrink:0;"></span>' +
            '<span style="font-size:0.86rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + UI.esc(c.category) + '</span>' +
          '</div>' +
          '<div style="text-align:right;flex-shrink:0;" class="tabular">' +
            '<div style="font-size:0.86rem;font-weight:700;">' + UI.esc(amtStr) + '</div>' +
            '<div style="font-size:0.72rem;color:var(--text-secondary);">' + c.percentage.toFixed(1) + '% · ' + c.count + ' tx</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    container.innerHTML =
      '<div class="donut-layout">' +
        '<div style="display:flex;justify-content:center;">' +
          '<svg width="190" height="190" viewBox="0 0 190 190" role="img" aria-label="Category spending donut chart">' +
            '<circle cx="95" cy="95" r="' + radius + '" fill="transparent" stroke="var(--bg-pill)" stroke-width="22"/>' +
            '<g transform="rotate(-90 95 95)">' + segments + '</g>' +
            '<text x="95" y="90" text-anchor="middle" font-size="11" fill="var(--text-secondary)">Total Spent</text>' +
            '<text x="95" y="110" text-anchor="middle" font-size="16" font-weight="700" fill="var(--text-primary)">' + UI.esc(centerTotal) + '</text>' +
          '</svg>' +
        '</div>' +
        '<div class="stack-sm">' + legend + '</div>' +
      '</div>';

    if (typeof onSelectCategory === 'function') {
      container.querySelectorAll('[data-donut-cat]').forEach(function (el) {
        el.addEventListener('click', function () {
          var catName = el.getAttribute('data-donut-cat');
          onSelectCategory(catName);
        });
      });
    }
  }

  global.VeridianCharts = {
    renderInteractiveTrendChart: renderInteractiveTrendChart,
    renderIncomeVsExpenseChart: renderIncomeVsExpenseChart,
    renderInteractiveDonutChart: renderInteractiveDonutChart
  };
})(window);
