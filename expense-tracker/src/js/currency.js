(function (global) {
  'use strict';

  var Constants = global.VeridianConstants;

  function getCurrencyInfo(code) {
    var list = Constants.CURRENCIES;
    for (var i = 0; i < list.length; i++) {
      if (list[i].code === code) return list[i];
    }
    return list[0];
  }

  function formatMoney(amount, currencyCode, options) {
    var opts = options || {};
    var info = getCurrencyInfo(currencyCode || 'INR');
    var num = Number(amount);
    if (!Number.isFinite(num)) num = 0;

    if (opts.masked) {
      return info.symbol + ' ••••••';
    }

    var abs = Math.abs(num);
    var decimals = typeof opts.decimals === 'number' ? opts.decimals : info.decimals;
    if (opts.compact && abs >= 1000) {
      try {
        var compactFmt = new Intl.NumberFormat(info.locale, {
          notation: 'compact',
          maximumFractionDigits: 1
        }).format(num);
        return (num < 0 ? '-' : '') + info.symbol + compactFmt.replace('-', '');
      } catch (e) {
        // Fallback below
      }
    }

    try {
      var formatted = new Intl.NumberFormat(info.locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      }).format(abs);
      var sign = num < 0 ? '-' : (opts.showPlus && num > 0 ? '+' : '');
      return sign + info.symbol + formatted;
    } catch (e) {
      var fixed = abs.toFixed(decimals);
      var sign2 = num < 0 ? '-' : (opts.showPlus && num > 0 ? '+' : '');
      return sign2 + info.symbol + fixed;
    }
  }

  function resolveDisplayAmount(tx, preferences, fxState) {
    var displayCurrency = (preferences && preferences.currency) || 'INR';
    var origCurrency = (tx && tx.originalCurrency) || displayCurrency;
    var rawAmount = Number(tx && tx.amount) || 0;

    if (origCurrency === displayCurrency) {
      return {
        amount: rawAmount,
        displayCurrency: displayCurrency,
        originalCurrency: origCurrency,
        originalAmount: rawAmount,
        converted: false,
        mismatch: false
      };
    }

    var mode = (preferences && preferences.currencyMode) || 'symbol';
    if (mode === 'convert' && fxState && fxState.rates && fxState.base === 'EUR') {
      // Rates stored relative to EUR for accurate cross-conversion
      var rateFrom = origCurrency === 'EUR' ? 1 : fxState.rates[origCurrency];
      var rateTo = displayCurrency === 'EUR' ? 1 : fxState.rates[displayCurrency];
      if (rateFrom && rateTo) {
        var convertedVal = (rawAmount / rateFrom) * rateTo;
        return {
          amount: convertedVal,
          displayCurrency: displayCurrency,
          originalCurrency: origCurrency,
          originalAmount: rawAmount,
          converted: true,
          mismatch: true,
          rateDate: fxState.updatedAt
        };
      }
    }

    return {
      amount: rawAmount,
      displayCurrency: displayCurrency,
      originalCurrency: origCurrency,
      originalAmount: rawAmount,
      converted: false,
      mismatch: true
    };
  }

  function fetchLiveExchangeRates() {
    if (typeof fetch !== 'function') {
      return Promise.reject(new Error('Fetch API is not available in this browser.'));
    }
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 7000) : null;

    return fetch('https://api.frankfurter.app/latest?from=EUR', {
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        if (timer) clearTimeout(timer);
        if (!res.ok) throw new Error('Exchange rate service returned HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.rates) throw new Error('Invalid exchange rate response');
        return {
          base: 'EUR',
          rates: data.rates,
          updatedAt: data.date || new Date().toISOString().slice(0, 10)
        };
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
  }

  global.VeridianCurrency = {
    getCurrencyInfo: getCurrencyInfo,
    formatMoney: formatMoney,
    resolveDisplayAmount: resolveDisplayAmount,
    fetchLiveExchangeRates: fetchLiveExchangeRates
  };
})(window);
