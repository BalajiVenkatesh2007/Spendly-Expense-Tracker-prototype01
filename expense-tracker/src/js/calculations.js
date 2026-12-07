(function (global) {
  'use strict';

  var Currency = global.VeridianCurrency;
  var Constants = global.VeridianConstants;

  function parseTxDate(dateTimeStr) {
    if (!dateTimeStr) return new Date(0);
    var d = new Date(dateTimeStr);
    if (isNaN(d.getTime())) return new Date(0);
    return d;
  }

  function getRangeBounds(preset, customStart, customEnd) {
    var now = new Date();
    var start = null;
    var end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    if (preset === 'day') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    } else if (preset === 'week') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    } else if (preset === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    } else if (preset === 'year') {
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    } else if (preset === 'custom') {
      if (customStart) {
        var s = new Date(customStart + 'T00:00:00');
        if (!isNaN(s.getTime())) start = s;
      }
      if (customEnd) {
        var e = new Date(customEnd + 'T23:59:59.999');
        if (!isNaN(e.getTime())) end = e;
      }
    } else {
      return { start: null, end: null };
    }

    return { start: start, end: end };
  }

  function filterTransactions(transactions, filters) {
    var f = filters || {};
    var search = (f.search || '').trim().toLowerCase();
    var bounds = getRangeBounds(f.datePreset || 'all', f.startDate, f.endDate);

    var filtered = (transactions || []).filter(function (tx) {
      if (f.type && f.type !== 'all' && tx.type !== f.type) return false;
      if (f.category && f.category !== 'all' && tx.category !== f.category) return false;
      if (f.paymentMethod && f.paymentMethod !== 'all' && tx.paymentMethod !== f.paymentMethod) return false;

      if (bounds.start || bounds.end) {
        var d = parseTxDate(tx.dateTime);
        if (bounds.start && d < bounds.start) return false;
        if (bounds.end && d > bounds.end) return false;
      }

      if (search) {
        var haystack = ((tx.title || '') + ' ' + (tx.description || '') + ' ' + (tx.category || '') + ' ' + (tx.paymentMethod || '')).toLowerCase();
        if (haystack.indexOf(search) === -1) return false;
      }

      return true;
    });

    var sortBy = f.sortBy || 'newest';
    filtered.sort(function (a, b) {
      if (sortBy === 'oldest') {
        return parseTxDate(a.dateTime) - parseTxDate(b.dateTime);
      }
      if (sortBy === 'highest') {
        return (Number(b.amount) || 0) - (Number(a.amount) || 0);
      }
      if (sortBy === 'lowest') {
        return (Number(a.amount) || 0) - (Number(b.amount) || 0);
      }
      return parseTxDate(b.dateTime) - parseTxDate(a.dateTime);
    });

    return filtered;
  }

  function computeTotals(transactions, preferences, fxState) {
    var totalIncome = 0;
    var totalExpenses = 0;
    var mismatchCount = 0;
    var unconvertedMismatch = false;

    (transactions || []).forEach(function (tx) {
      var resolved = Currency.resolveDisplayAmount(tx, preferences, fxState);
      if (resolved.mismatch) {
        mismatchCount++;
        if (!resolved.converted) unconvertedMismatch = true;
      }
      if (tx.type === 'income') {
        totalIncome += resolved.amount;
      } else {
        totalExpenses += resolved.amount;
      }
    });

    var balance = totalIncome - totalExpenses;
    var savings = balance;
    var savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;

    return {
      totalIncome: totalIncome,
      totalExpenses: totalExpenses,
      balance: balance,
      savings: savings,
      savingsRate: savingsRate,
      count: (transactions || []).length,
      mismatchCount: mismatchCount,
      unconvertedMismatch: unconvertedMismatch
    };
  }

  function computeCategoryBreakdown(transactions, txType, preferences, fxState) {
    var targetType = txType || 'expense';
    var map = {};
    var grandTotal = 0;

    (transactions || []).forEach(function (tx) {
      if (tx.type !== targetType) return;
      var resolved = Currency.resolveDisplayAmount(tx, preferences, fxState);
      var cat = tx.category || 'Other';
      if (!map[cat]) {
        map[cat] = {
          category: cat,
          total: 0,
          count: 0,
          transactions: []
        };
      }
      map[cat].total += resolved.amount;
      map[cat].count += 1;
      map[cat].transactions.push(tx);
      grandTotal += resolved.amount;
    });

    var rows = Object.keys(map).map(function (key) {
      var item = map[key];
      var meta = Constants.getCategoryMeta(key);
      return {
        category: key,
        color: meta.color,
        total: item.total,
        count: item.count,
        percentage: grandTotal > 0 ? (item.total / grandTotal) * 100 : 0,
        transactions: item.transactions
      };
    });

    rows.sort(function (a, b) {
      return b.total - a.total;
    });

    return {
      grandTotal: grandTotal,
      categories: rows,
      byCategory: map
    };
  }

  function computeSpendingTrend(transactions, preset, customStart, customEnd, preferences, fxState) {
    var range = preset || 'month';
    var now = new Date();
    var buckets = [];
    var bucketMap = {};

    function addBucket(key, label) {
      var b = { key: key, label: label, expense: 0, income: 0, transactions: [] };
      buckets.push(b);
      bucketMap[key] = b;
    }

    if (range === 'week') {
      for (var i = 6; i >= 0; i--) {
        var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        var label = d.toLocaleDateString(undefined, { weekday: 'short' });
        addBucket(key, label);
      }
      (transactions || []).forEach(function (tx) {
        var dt = parseTxDate(tx.dateTime);
        var k = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
        if (bucketMap[k]) {
          var val = Currency.resolveDisplayAmount(tx, preferences, fxState).amount;
          if (tx.type === 'income') bucketMap[k].income += val;
          else bucketMap[k].expense += val;
          bucketMap[k].transactions.push(tx);
        }
      });
      return buckets;
    }

    if (range === 'year') {
      for (var m = 0; m < 12; m++) {
        var dm = new Date(now.getFullYear(), m, 1);
        var km = now.getFullYear() + '-' + String(m + 1).padStart(2, '0');
        var lm = dm.toLocaleDateString(undefined, { month: 'short' });
        addBucket(km, lm);
      }
      (transactions || []).forEach(function (tx) {
        var dt = parseTxDate(tx.dateTime);
        if (dt.getFullYear() !== now.getFullYear()) return;
        var k = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
        if (bucketMap[k]) {
          var val = Currency.resolveDisplayAmount(tx, preferences, fxState).amount;
          if (tx.type === 'income') bucketMap[k].income += val;
          else bucketMap[k].expense += val;
          bucketMap[k].transactions.push(tx);
        }
      });
      return buckets;
    }

    if (range === 'custom') {
      var filtered = filterTransactions(transactions, {
        datePreset: 'custom',
        startDate: customStart,
        endDate: customEnd,
        sortBy: 'oldest'
      });
      var mapCustom = {};
      filtered.forEach(function (tx) {
        var dt = parseTxDate(tx.dateTime);
        var k = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
        if (!mapCustom[k]) {
          mapCustom[k] = {
            key: k,
            label: dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
            expense: 0,
            income: 0,
            transactions: []
          };
          buckets.push(mapCustom[k]);
        }
        var val = Currency.resolveDisplayAmount(tx, preferences, fxState).amount;
        if (tx.type === 'income') mapCustom[k].income += val;
        else mapCustom[k].expense += val;
        mapCustom[k].transactions.push(tx);
      });
      return buckets;
    }

    // Default: 'month' -> Weekly buckets across current month (W1..W5) or 6-month trend when requested
    var year = now.getFullYear();
    var month = now.getMonth();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var weekStarts = [1, 8, 15, 22, 29];
    weekStarts.forEach(function (startDay, idx) {
      if (startDay <= daysInMonth) {
        var endDay = Math.min(startDay + 6, daysInMonth);
        addBucket('W' + (idx + 1), startDay + '-' + endDay);
      }
    });

    (transactions || []).forEach(function (tx) {
      var dt = parseTxDate(tx.dateTime);
      if (dt.getFullYear() !== year || dt.getMonth() !== month) return;
      var day = dt.getDate();
      var weekIdx = Math.min(Math.floor((day - 1) / 7), buckets.length - 1);
      var b = buckets[weekIdx];
      if (b) {
        var val = Currency.resolveDisplayAmount(tx, preferences, fxState).amount;
        if (tx.type === 'income') b.income += val;
        else b.expense += val;
        b.transactions.push(tx);
      }
    });

    return buckets;
  }

  function computeSixMonthTrend(transactions, preferences, fxState) {
    var now = new Date();
    var buckets = [];
    var map = {};
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      var label = d.toLocaleDateString(undefined, { month: 'short' });
      var b = { key: k, label: label, expense: 0, income: 0, transactions: [] };
      buckets.push(b);
      map[k] = b;
    }
    (transactions || []).forEach(function (tx) {
      var dt = parseTxDate(tx.dateTime);
      var k = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
      if (map[k]) {
        var val = Currency.resolveDisplayAmount(tx, preferences, fxState).amount;
        if (tx.type === 'income') map[k].income += val;
        else map[k].expense += val;
        map[k].transactions.push(tx);
      }
    });
    return buckets;
  }

  function computeBudgetStatus(budget, transactions, preferences, fxState) {
    if (!budget) return null;
    var monthKey = budget.month || Constants.toMonthKey(new Date());
    var monthExpenses = (transactions || []).filter(function (tx) {
      if (tx.type !== 'expense') return false;
      var dt = parseTxDate(tx.dateTime);
      return Constants.toMonthKey(dt) === monthKey;
    });

    var totalSpent = 0;
    var spentByCat = {};
    monthExpenses.forEach(function (tx) {
      var val = Currency.resolveDisplayAmount(tx, preferences, fxState).amount;
      totalSpent += val;
      spentByCat[tx.category] = (spentByCat[tx.category] || 0) + val;
    });

    var overallLimit = Number(budget.overallLimit) || 0;
    var overallPct = overallLimit > 0 ? (totalSpent / overallLimit) * 100 : 0;
    var overallStatus = overallLimit > 0 && totalSpent > overallLimit ? 'exceeded' : overallPct >= 80 ? 'warn' : 'ok';

    var categoryLimits = budget.categoryLimits || {};
    var categoryItems = Object.keys(categoryLimits).map(function (cat) {
      var limit = Number(categoryLimits[cat]) || 0;
      var spent = spentByCat[cat] || 0;
      var pct = limit > 0 ? (spent / limit) * 100 : 0;
      var status = limit > 0 && spent > limit ? 'exceeded' : pct >= 80 ? 'warn' : 'ok';
      return {
        category: cat,
        limit: limit,
        spent: spent,
        remaining: limit - spent,
        percent: pct,
        status: status
      };
    });

    categoryItems.sort(function (a, b) {
      return b.percent - a.percent;
    });

    return {
      month: monthKey,
      overall: {
        limit: overallLimit,
        spent: totalSpent,
        remaining: overallLimit - totalSpent,
        percent: overallPct,
        status: overallStatus
      },
      categories: categoryItems,
      warningsCount: categoryItems.filter(function (c) { return c.status === 'warn'; }).length + (overallStatus === 'warn' ? 1 : 0),
      exceededCount: categoryItems.filter(function (c) { return c.status === 'exceeded'; }).length + (overallStatus === 'exceeded' ? 1 : 0)
    };
  }

  global.VeridianCalc = {
    parseTxDate: parseTxDate,
    getRangeBounds: getRangeBounds,
    filterTransactions: filterTransactions,
    computeTotals: computeTotals,
    computeCategoryBreakdown: computeCategoryBreakdown,
    computeSpendingTrend: computeSpendingTrend,
    computeSixMonthTrend: computeSixMonthTrend,
    computeBudgetStatus: computeBudgetStatus
  };
})(window);
