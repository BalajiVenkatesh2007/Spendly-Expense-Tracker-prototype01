(function (global) {
  'use strict';

  var STORAGE_KEY = 'spendly_ledger_v1';
  var LEGACY_STORAGE_KEY = 'veridian_ledger_v1';
  var Constants = global.VeridianConstants;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) {
        var initial = Constants.createDefaultState();
        saveState(initial);
        return initial;
      }
      var parsed = JSON.parse(raw);
      var normalized = normalizeState(parsed);
      if (!localStorage.getItem(STORAGE_KEY)) {
        saveState(normalized);
      }
      return normalized;
    } catch (e) {
      var fallback = Constants.createDefaultState();
      return fallback;
    }
  }

  function normalizeState(parsed) {
    var defaults = Constants.createDefaultState();
    if (!parsed || typeof parsed !== 'object') return defaults;

    return {
      version: 1,
      profile: Object.assign({}, defaults.profile, parsed.profile || {}),
      preferences: Object.assign({}, defaults.preferences, parsed.preferences || {}, {
        notifications: Object.assign({}, defaults.preferences.notifications, (parsed.preferences && parsed.preferences.notifications) || {})
      }),
      security: Object.assign({}, defaults.security, parsed.security || {}),
      fx: Object.assign({}, defaults.fx, parsed.fx || {}),
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : defaults.transactions,
      budgets: Array.isArray(parsed.budgets) ? parsed.budgets : defaults.budgets
    };
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearAllData(startEmpty) {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch (e) {}
    var fresh = Constants.createDefaultState();
    if (startEmpty) {
      fresh.transactions = [];
      fresh.budgets = [];
    }
    saveState(fresh);
    return fresh;
  }

  // Pure-JS SHA-256 fallback when crypto.subtle is unavailable (e.g. file://)
  function sha256Fallback(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    var maxWord = Math.pow(2, 32);
    var result = '';
    var words = [];
    var asciiBitLength = ascii.length * 8;
    var hash = [];
    var k = [];
    var primeCounter = 0;
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (var i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while ((ascii.length % 64) - 56) ascii += '\x00';
    for (var j = 0; j < ascii.length; j++) {
      var code = ascii.charCodeAt(j);
      words[j >> 2] |= code << (((3 - j) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;

    for (var j2 = 0; j2 < words.length;) {
      var w = words.slice(j2, (j2 += 16));
      var oldHash = hash;
      hash = hash.slice(0, 8);
      for (var r = 0; r < 64; r++) {
        var w15 = w[r - 15], w2 = w[r - 2];
        var a = hash[0], e = hash[4];
        var temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[r] +
          (w[r] = r < 16 ? w[r] : (w[r - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[r - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
        var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (var c = 0; c < 8; c++) hash[c] = (hash[c] + oldHash[c]) | 0;
    }
    for (var h = 0; h < 8; h++) {
      for (var b = 3; b + 1; b--) {
        var v = (hash[h] >> (b * 8)) & 255;
        result += (v < 16 ? 0 : '') + v.toString(16);
      }
    }
    return result;
  }

  function hashPin(pin) {
    var payload = 'veridian_pin_salt_v1:' + String(pin);
    if (global.crypto && global.crypto.subtle && typeof TextEncoder !== 'undefined') {
      var enc = new TextEncoder().encode(payload);
      return global.crypto.subtle.digest('SHA-256', enc).then(function (buf) {
        var arr = Array.from(new Uint8Array(buf));
        return arr.map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      }).catch(function () {
        return sha256Fallback(payload);
      });
    }
    return Promise.resolve(sha256Fallback(payload));
  }

  function downloadFile(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportBackupJSON(state) {
    var copy = clone(state);
    downloadFile('spendly-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(copy, null, 2), 'application/json');
  }

  function escapeCsv(val) {
    var str = String(val == null ? '' : val).replace(/"/g, '""');
    return '"' + str + '"';
  }

  function exportTransactionsCSV(transactions) {
    var header = ['ID', 'Type', 'Title', 'Amount', 'Currency', 'Category', 'Payment Method', 'Date & Time', 'Description'].join(',');
    var lines = (transactions || []).map(function (tx) {
      return [
        escapeCsv(tx.id),
        escapeCsv(tx.type),
        escapeCsv(tx.title),
        escapeCsv(tx.amount),
        escapeCsv(tx.originalCurrency),
        escapeCsv(tx.category),
        escapeCsv(tx.paymentMethod),
        escapeCsv(tx.dateTime),
        escapeCsv(tx.description)
      ].join(',');
    });
    downloadFile('spendly-transactions-' + new Date().toISOString().slice(0, 10) + '.csv', [header].concat(lines).join('\n'), 'text/csv;charset=utf-8');
  }

  function validateImportedJSON(rawText) {
    var parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions)) {
      throw new Error('Invalid Spendly backup format.');
    }
    return normalizeState(parsed);
  }

  global.VeridianStorage = {
    STORAGE_KEY: STORAGE_KEY,
    loadState: loadState,
    saveState: saveState,
    clearAllData: clearAllData,
    hashPin: hashPin,
    exportBackupJSON: exportBackupJSON,
    exportTransactionsCSV: exportTransactionsCSV,
    validateImportedJSON: validateImportedJSON
  };
})(window);
