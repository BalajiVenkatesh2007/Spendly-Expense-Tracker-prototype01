(function (global) {
  'use strict';

  var Constants = global.VeridianConstants;
  var Currency = global.VeridianCurrency;
  var Calc = global.VeridianCalc;
  var Storage = global.VeridianStorage;
  var UI = global.VeridianUI;

  var isEditingProfile = false;
  var draftAvatar = null; // { avatarType, avatarPresetId, avatarDataUrl }

  function renderAvatarHtml(profile, sizePx) {
    var s = sizePx || 68;
    var type = profile.avatarType || 'initials';
    if (type === 'upload' && profile.avatarDataUrl) {
      return '<div class="avatar-circle" style="width:' + s + 'px;height:' + s + 'px;"><img src="' + profile.avatarDataUrl + '" alt="' + UI.esc(profile.name) + ' avatar" /></div>';
    }
    if (type === 'preset') {
      var preset = Constants.AVATAR_PRESETS.find(function (p) { return p.id === profile.avatarPresetId; });
      if (preset && preset.svg) {
        return '<div class="avatar-circle" style="width:' + s + 'px;height:' + s + 'px;">' + preset.svg + '</div>';
      }
    }
    var parts = String(profile.name || 'V').trim().split(/\s+/);
    var initials = (parts[0] ? parts[0][0] : 'V') + (parts[1] ? parts[1][0] : '');
    return '<div class="avatar-circle" style="width:' + s + 'px;height:' + s + 'px;">' + UI.esc(initials.toUpperCase()) + '</div>';
  }

  function openCurrencyModal(app) {
    var state = app.getState();
    var prefs = state.preferences;
    var selectedCode = prefs.currency;
    var selectedMode = prefs.currencyMode || 'symbol';

    var sheet = UI.openModal({
      title: 'Currency & Display Format',
      maxWidth: '520px',
      bodyHtml:
        '<div class="stack">' +
          '<div class="alert-banner info" style="font-size:0.8rem;">' +
            'Stored transaction amounts are <strong>never silently altered</strong> when changing display currency.' +
          '</div>' +
          '<div class="form-group">' +
            '<span class="form-label">Select Display Currency</span>' +
            '<div class="grid-2" id="currencyGrid" style="gap:8px;">' +
              Constants.CURRENCIES.map(function (c) {
                var sel = c.code === selectedCode;
                return (
                  '<button type="button" class="settings-row ' + (sel ? 'active' : '') + '" data-cur-code="' + UI.esc(c.code) + '" style="min-height:48px;padding:10px 12px;' + (sel ? 'border-color:var(--accent);background:var(--accent-dim);' : '') + '">' +
                    '<div style="display:flex;align-items:center;gap:10px;">' +
                      '<span style="font-weight:700;color:var(--accent);width:32px;">' + UI.esc(c.symbol) + '</span>' +
                      '<div><div style="font-weight:600;font-size:0.86rem;">' + UI.esc(c.code) + '</div><div style="font-size:0.74rem;color:var(--text-secondary);">' + UI.esc(c.name) + '</div></div>' +
                    '</div>' +
                    (sel ? '<span class="badge badge-accent">Active</span>' : '') +
                  '</button>'
                );
              }).join('') +
            '</div>' +
          '</div>' +

          '<div class="form-group">' +
            '<span class="form-label">Cross-Currency Display Mode</span>' +
            '<div class="segmented">' +
              '<button type="button" class="segmented-btn ' + (selectedMode === 'symbol' ? 'active' : '') + '" data-cur-mode="symbol">Symbol Only (No FX)</button>' +
              '<button type="button" class="segmented-btn ' + (selectedMode === 'convert' ? 'active' : '') + '" data-cur-mode="convert">Live FX Conversion</button>' +
            '</div>' +
            '<div style="font-size:0.78rem;color:var(--text-secondary);margin-top:4px;" id="fxStatusNote">' +
              (state.fx && state.fx.updatedAt
                ? 'Last live ECB rates via Frankfurter: ' + UI.esc(state.fx.updatedAt)
                : 'Live FX uses European Central Bank reference rates via api.frankfurter.app when fetched.') +
            '</div>' +
            '<div style="margin-top:8px;">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="fetchFxBtn">Fetch Live Exchange Rates</button>' +
            '</div>' +
          '</div>' +
        '</div>',
      footerHtml:
        '<button type="button" class="btn btn-secondary" id="curCancelBtn">Cancel</button>' +
        '<button type="button" class="btn btn-primary" id="curSaveBtn">Apply Currency</button>'
    });

    if (!sheet) return;

    function highlightGrid() {
      sheet.querySelectorAll('[data-cur-code]').forEach(function (btn) {
        var code = btn.getAttribute('data-cur-code');
        var active = code === selectedCode;
        btn.style.borderColor = active ? 'var(--accent)' : '';
        btn.style.background = active ? 'var(--accent-dim)' : '';
      });
    }

    sheet.querySelectorAll('[data-cur-code]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedCode = btn.getAttribute('data-cur-code');
        highlightGrid();
      });
    });

    sheet.querySelectorAll('[data-cur-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedMode = btn.getAttribute('data-cur-mode');
        sheet.querySelectorAll('[data-cur-mode]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
      });
    });

    sheet.querySelector('#fetchFxBtn').addEventListener('click', function () {
      var fxBtn = sheet.querySelector('#fetchFxBtn');
      var note = sheet.querySelector('#fxStatusNote');
      fxBtn.disabled = true;
      fxBtn.textContent = 'Fetching rates...';
      Currency.fetchLiveExchangeRates()
        .then(function (fxData) {
          app.setFxRates(fxData);
          note.textContent = 'Updated live ECB rates (' + fxData.updatedAt + '). Original values remain preserved.';
          UI.showToast('Live exchange rates updated.');
        })
        .catch(function (err) {
          note.innerHTML = '<span style="color:var(--danger);">Could not fetch live rates: ' + UI.esc(err.message) + '</span>';
        })
        .finally(function () {
          fxBtn.disabled = false;
          fxBtn.textContent = 'Fetch Live Exchange Rates';
        });
    });

    sheet.querySelector('#curCancelBtn').addEventListener('click', UI.closeModal);
    sheet.querySelector('#curSaveBtn').addEventListener('click', function () {
      app.updatePreferences({
        currency: selectedCode,
        currencyMode: selectedMode
      });
      UI.closeModal();
      UI.showToast('Display currency updated to ' + selectedCode + '.');
    });
  }

  function openPrivacySecurityModal(app) {
    var state = app.getState();
    var sec = state.security || {};
    var isSecure = window.isSecureContext && typeof window.PublicKeyCredential !== 'undefined';

    var sheet = UI.openModal({
      title: 'Privacy & Security',
      maxWidth: '560px',
      bodyHtml:
        '<div class="stack">' +
          '<div class="alert-banner info">' +
            '<div><strong>Local-First Storage:</strong> All transactions, budgets, profile details, and preferences are stored locally on this device. No analytics trackers or third-party cloud sync are active.</div>' +
          '</div>' +

          '<div>' +
            '<div class="form-label" style="margin-bottom:8px;">App Lock (Client-Side PIN)</div>' +
            '<div class="card" style="padding:14px;">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
                '<div>' +
                  '<div style="font-weight:600;">4-Digit PIN Lock</div>' +
                  '<div style="font-size:0.78rem;color:var(--text-secondary);">' + (sec.pinEnabled ? 'Enabled (SHA-256 hashed locally)' : 'Disabled — require a 4-digit PIN when opening Spendly') + '</div>' +
                '</div>' +
                '<div style="display:flex;gap:8px;">' +
                  (sec.pinEnabled ? '<button type="button" class="btn btn-secondary btn-sm" id="lockAppNowBtn">Lock Now</button>' : '') +
                  (sec.pinEnabled ? '<button type="button" class="btn btn-danger btn-sm" id="disablePinBtn">Disable PIN</button>' : '') +
                '</div>' +
              '</div>' +
              '<div style="display:flex;gap:8px;margin-top:12px;align-items:center;">' +
                '<input type="password" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" id="newPinInput" placeholder="' + (sec.pinEnabled ? 'Enter new 4-digit PIN' : 'Set 4-digit PIN') + '" style="max-width:190px;" />' +
                '<button type="button" class="btn btn-primary btn-sm" id="savePinBtn">' + (sec.pinEnabled ? 'Change PIN' : 'Enable PIN') + '</button>' +
              '</div>' +
              '<div class="form-error" id="pinSetupError"></div>' +
            '</div>' +
          '</div>' +

          '<div>' +
            '<div class="form-label" style="margin-bottom:8px;">Biometric / Platform Passkey Status</div>' +
            '<div class="settings-row" style="flex-direction:column;align-items:flex-start;gap:6px;">' +
              '<div style="font-weight:600;font-size:0.9rem;" id="bioStatusTitle">Checking platform capability...</div>' +
              '<div style="font-size:0.8rem;color:var(--text-secondary);" id="bioStatusDesc">' +
                (isSecure
                  ? 'Checking WebAuthn platform authenticator availability...'
                  : 'Platform biometric / WebAuthn authentication requires HTTPS or localhost and is unavailable when opened directly via file://.') +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div>' +
            '<div class="form-label" style="margin-bottom:8px;">App Permissions &amp; Security Overview</div>' +
            '<div class="stack-sm">' +
              '<div class="settings-row"><span style="color:var(--text-secondary);">Local Storage</span><span class="badge badge-accent">Active</span></div>' +
              '<div class="settings-row"><span style="color:var(--text-secondary);">File / Photo Access</span><span class="badge">On-demand only (Avatars &amp; Receipts)</span></div>' +
              '<div class="settings-row"><span style="color:var(--text-secondary);">Network Calls</span><span class="badge">Only when you request Live FX Rates</span></div>' +
            '</div>' +
          '</div>' +

          '<div>' +
            '<div class="form-label" style="margin-bottom:8px;">Data Portability &amp; Export</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="secExportJsonBtn">Export Full Backup (JSON)</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="secExportCsvBtn">Export Ledger (CSV)</button>' +
              '<label class="btn btn-secondary btn-sm" style="cursor:pointer;">' +
                '<span>Restore Backup (JSON)</span>' +
                '<input type="file" id="secImportJsonInput" accept="application/json,.json" class="sr-only" />' +
              '</label>' +
            '</div>' +
          '</div>' +

          '<div>' +
            '<div class="form-label" style="margin-bottom:8px;">Privacy Policy Summary</div>' +
            '<p style="margin:0;font-size:0.82rem;color:var(--text-secondary);line-height:1.55;">' +
              'Spendly - Expense Tracker processes all financial records locally on your device. Clearing app/site data will remove local records unless you export a JSON backup first. Optional live currency rate queries contact api.frankfurter.app with no personal identifiers.' +
            '</p>' +
          '</div>' +

          '<div style="padding-top:8px;border-top:1px solid var(--border-subtle);">' +
            '<div class="form-label" style="margin-bottom:8px;color:var(--danger);">Danger Zone</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-danger btn-sm" id="deleteAllEmptyBtn">Delete All Data (Start Fresh)</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="resetDemoDataBtn">Reset to Demo Dataset</button>' +
            '</div>' +
          '</div>' +
        '</div>',
      footerHtml: '<button type="button" class="btn btn-primary" id="secDoneBtn">Close</button>'
    });

    if (!sheet) return;
    sheet.querySelector('#secDoneBtn').addEventListener('click', UI.closeModal);

    // Check WebAuthn honestly
    var bioTitle = sheet.querySelector('#bioStatusTitle');
    var bioDesc = sheet.querySelector('#bioStatusDesc');
    if (isSecure && window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) {
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then(function (avail) {
          bioTitle.textContent = avail ? 'Platform Authenticator Detected' : 'No Platform Biometric Sensor Detected';
          bioDesc.textContent = avail
            ? 'Your browser supports WebAuthn platform authenticators over this origin. Local PIN Lock provides immediate offline device locking without requiring a server passkey backend.'
            : 'No built-in Touch ID / Windows Hello WebAuthn authenticator was reported by this browser.';
        })
        .catch(function () {
          bioTitle.textContent = 'Biometric Check Unavailable';
        });
    } else {
      bioTitle.textContent = 'Unavailable in Current Context';
    }

    sheet.querySelector('#savePinBtn').addEventListener('click', function () {
      var val = sheet.querySelector('#newPinInput').value.trim();
      var err = sheet.querySelector('#pinSetupError');
      err.textContent = '';
      if (!/^\d{4}$/.test(val)) {
        err.textContent = 'PIN must be exactly 4 digits (0-9).';
        return;
      }
      Storage.hashPin(val).then(function (hash) {
        app.setPinLock(true, hash);
        UI.showToast('4-digit App PIN Lock enabled.');
        openPrivacySecurityModal(app);
      });
    });

    var disableBtn = sheet.querySelector('#disablePinBtn');
    if (disableBtn) {
      disableBtn.addEventListener('click', function () {
        app.setPinLock(false, null);
        UI.showToast('App PIN Lock disabled.');
        openPrivacySecurityModal(app);
      });
    }

    var lockNowBtn = sheet.querySelector('#lockAppNowBtn');
    if (lockNowBtn) {
      lockNowBtn.addEventListener('click', function () {
        UI.closeModal();
        app.lockApp();
      });
    }

    sheet.querySelector('#secExportJsonBtn').addEventListener('click', function () {
      Storage.exportBackupJSON(app.getState());
      UI.showToast('Full JSON backup downloaded.');
    });

    sheet.querySelector('#secExportCsvBtn').addEventListener('click', function () {
      Storage.exportTransactionsCSV(app.getState().transactions);
      UI.showToast('Transactions CSV downloaded.');
    });

    sheet.querySelector('#secImportJsonInput').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var imported = Storage.validateImportedJSON(reader.result);
          app.replaceState(imported);
          UI.closeModal();
          UI.showToast('Backup restored (' + imported.transactions.length + ' transactions).');
        } catch (err) {
          UI.showToast(err.message || 'Invalid backup file.', 'error');
        }
      };
      reader.readAsText(file);
    });

    sheet.querySelector('#deleteAllEmptyBtn').addEventListener('click', function () {
      UI.confirmDialog({
        title: 'Delete All Data',
        message: 'This permanently erases all transactions, budgets, and custom settings from this device.',
        confirmLabel: 'Erase Everything',
        danger: true,
        requireKeyword: 'DELETE',
        onConfirm: function () {
          app.resetAllData(true);
          UI.showToast('All data cleared.');
        }
      });
    });

    sheet.querySelector('#resetDemoDataBtn').addEventListener('click', function () {
      UI.confirmDialog({
        title: 'Reset to Demo Dataset',
        message: 'Replace your current local data with the initial Spendly sample transactions and budget?',
        confirmLabel: 'Reset Demo Data',
        danger: true,
        onConfirm: function () {
          app.resetAllData(false);
          UI.showToast('Sample dataset restored.');
        }
      });
    });
  }

  function openAboutModal() {
    var info = Constants.APP_INFO;
    var activeTab = 'overview';

    var sheet = UI.openModal({
      title: 'About ' + info.fullTitle,
      maxWidth: '540px',
      bodyHtml:
        '<div class="stack">' +
          '<div style="display:flex;align-items:center;gap:14px;padding:16px;border-radius:18px;background:var(--hero-gradient);border:1px solid rgba(221,184,107,0.28);color:#f5f5f3;">' +
            '<svg width="52" height="52" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
              '<rect width="64" height="64" rx="16" fill="#090B0D"/>' +
              '<rect x="1.5" y="1.5" width="61" height="61" rx="14.5" stroke="#22252A" stroke-width="1.5"/>' +
              '<path d="M32 10L50 18.5V31.5C50 42.4 42.3 51.3 32 54.5C21.7 51.3 14 42.4 14 31.5V18.5L32 10Z" stroke="#DDB86B" stroke-opacity="0.34" stroke-width="2" fill="#12110E"/>' +
              '<path d="M21 24.5L31.5 39.5L44 21.5" stroke="#DDB86B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
              '<path d="M37.5 21.5H44V28" stroke="#DDB86B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
              '<circle cx="31.5" cy="44.5" r="2.5" fill="#DDB86B"/>' +
            '</svg>' +
            '<div>' +
              '<div style="font-size:1.15rem;font-weight:700;">' + UI.esc(info.fullTitle) + '</div>' +
              '<div style="font-size:0.8rem;color:#a6a39a;">Private Mobile Finance Companion</div>' +
              '<span class="badge badge-accent" style="margin-top:6px;">Version ' + UI.esc(info.version) + '</span>' +
            '</div>' +
          '</div>' +

          '<div class="segmented" id="aboutTabs">' +
            '<button type="button" class="segmented-btn active" data-about-tab="overview">Overview</button>' +
            '<button type="button" class="segmented-btn" data-about-tab="privacy">Privacy Policy</button>' +
            '<button type="button" class="segmented-btn" data-about-tab="terms">Terms</button>' +
          '</div>' +

          '<div id="aboutTabContent"></div>' +
        '</div>',
      footerHtml: '<button type="button" class="btn btn-primary" id="aboutCloseBtn">Close</button>'
    });

    if (!sheet) return;
    var mount = sheet.querySelector('#aboutTabContent');

    function renderTab() {
      if (activeTab === 'overview') {
        mount.innerHTML =
          '<div class="stack-sm">' +
            '<p style="margin:0;font-size:0.88rem;color:var(--text-secondary);line-height:1.6;">' +
              'Spendly - Expense Tracker is a precision mobile expense tracking application designed for disciplined cash-flow clarity, real-time budgeting, and private financial analytics without clutter.' +
            '</p>' +
            '<div>' +
              '<div class="form-label" style="margin-bottom:6px;">Key Capabilities</div>' +
              '<ul style="margin:0;padding-left:18px;font-size:0.84rem;color:var(--text-secondary);display:flex;flex-direction:column;gap:4px;">' +
                '<li>Real-time balance, income, and expense ledger with multi-currency preservation</li>' +
                '<li>Interactive trend and donut analytics with period &amp; custom date filtering</li>' +
                '<li>Monthly overall &amp; category budgets with live threshold alerts</li>' +
                '<li>Local JSON/CSV portability and client-side 4-digit PIN lock</li>' +
              '</ul>' +
            '</div>' +
            '<div class="settings-row"><span style="color:var(--text-secondary);">Developer</span><strong>' + UI.esc(info.developer) + '</strong></div>' +
            '<div class="settings-row">' +
              '<div><div style="font-size:0.78rem;color:var(--text-secondary);">Contact &amp; Support</div><strong>' + UI.esc(info.supportEmail) + '</strong></div>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="copySupportBtn">Copy Email</button>' +
            '</div>' +
          '</div>';
        var copyBtn = mount.querySelector('#copySupportBtn');
        if (copyBtn) {
          copyBtn.addEventListener('click', function () {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(info.supportEmail).then(function () {
                UI.showToast('Support email copied.');
              });
            } else {
              UI.showToast('Support: ' + info.supportEmail);
            }
          });
        }
      } else if (activeTab === 'privacy') {
        mount.innerHTML =
          '<div class="stack-sm" style="font-size:0.85rem;color:var(--text-secondary);line-height:1.6;">' +
            '<p style="margin:0;"><strong style="color:var(--text-primary);">Data Residency:</strong> Your profile, transactions, receipts, and budgets live exclusively in local storage on your mobile device.</p>' +
            '<p style="margin:0;"><strong style="color:var(--text-primary);">Zero Tracking:</strong> Spendly embeds no third-party ad SDKs, telemetry beacons, or behavioral trackers.</p>' +
            '<p style="margin:0;"><strong style="color:var(--text-primary);">User Control:</strong> You can export your entire ledger in JSON or CSV or wipe local data at any time in Privacy &amp; Security.</p>' +
          '</div>';
      } else {
        mount.innerHTML =
          '<div class="stack-sm" style="font-size:0.85rem;color:var(--text-secondary);line-height:1.6;">' +
            '<p style="margin:0;"><strong style="color:var(--text-primary);">Personal Ledger Use:</strong> Spendly - Expense Tracker is a personal expense tracking and budgeting application and does not constitute tax, legal, or investment advice.</p>' +
            '<p style="margin:0;"><strong style="color:var(--text-primary);">Local Backups:</strong> Because records are stored locally on your device, you are responsible for maintaining periodic JSON/CSV exports before clearing app storage.</p>' +
          '</div>';
      }
    }

    sheet.querySelectorAll('[data-about-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTab = btn.getAttribute('data-about-tab');
        sheet.querySelectorAll('[data-about-tab]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderTab();
      });
    });

    sheet.querySelector('#aboutCloseBtn').addEventListener('click', UI.closeModal);
    renderTab();
  }

  function render(root, app) {
    var state = app.getState();
    var profile = state.profile;
    var prefs = state.preferences;
    var totals = Calc.computeTotals(state.transactions, prefs, state.fx);
    var curInfo = Currency.getCurrencyInfo(prefs.currency);

    if (!draftAvatar) {
      draftAvatar = {
        avatarType: profile.avatarType || 'initials',
        avatarPresetId: profile.avatarPresetId || 'emerald',
        avatarDataUrl: profile.avatarDataUrl || null
      };
    }

    var profileDisplay = isEditingProfile ? Object.assign({}, profile, draftAvatar) : profile;

    var profileCardHtml = '';
    if (!isEditingProfile) {
      profileCardHtml =
        '<section class="card">' +
          '<div class="profile-hero">' +
            renderAvatarHtml(profile, 72) +
            '<div style="flex:1;min-width:180px;">' +
              '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                '<h2 style="margin:0;font-size:1.22rem;">' + UI.esc(profile.name) + '</h2>' +
                '<span class="badge badge-accent">Private Member</span>' +
              '</div>' +
              '<div style="font-size:0.86rem;color:var(--text-secondary);margin-top:2px;">' + UI.esc(profile.email) + '</div>' +
              '<div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">' +
                UI.esc([profile.occupation, profile.location].filter(Boolean).join(' · ')) +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm" id="editProfileBtn">Edit Profile</button>' +
          '</div>' +
          (profile.bio
            ? '<p style="margin:14px 0 0;padding-top:12px;border-top:1px solid var(--border-subtle);font-size:0.86rem;color:var(--text-secondary);">' + UI.esc(profile.bio) + '</p>'
            : '') +
          '<div class="grid-3" style="margin-top:14px;">' +
            '<div style="padding:10px 12px;border-radius:12px;background:var(--bg-input);border:1px solid var(--border-subtle);">' +
              '<div style="font-size:0.74rem;color:var(--text-secondary);">Phone</div>' +
              '<div style="font-size:0.86rem;font-weight:600;margin-top:2px;">' + UI.esc(profile.phone || 'Not set') + '</div>' +
            '</div>' +
            '<div style="padding:10px 12px;border-radius:12px;background:var(--bg-input);border:1px solid var(--border-subtle);">' +
              '<div style="font-size:0.74rem;color:var(--text-secondary);">Entries Logged</div>' +
              '<div class="tabular" style="font-size:0.86rem;font-weight:600;margin-top:2px;">' + totals.count + ' transactions</div>' +
            '</div>' +
            '<div style="padding:10px 12px;border-radius:12px;background:var(--bg-input);border:1px solid var(--border-subtle);">' +
              '<div style="font-size:0.74rem;color:var(--text-secondary);">Member Since</div>' +
              '<div class="tabular" style="font-size:0.86rem;font-weight:600;margin-top:2px;">' + UI.esc(profile.memberSince || '2026') + '</div>' +
            '</div>' +
          '</div>' +
        '</section>';
    } else {
      profileCardHtml =
        '<section class="card">' +
          '<div class="card-header"><h2 class="card-title">Edit Personal Profile</h2></div>' +
          '<form id="profileEditForm" class="stack" novalidate>' +
            '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">' +
              renderAvatarHtml(profileDisplay, 68) +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                '<label class="btn btn-secondary btn-sm" style="cursor:pointer;">' +
                  '<span>Upload Photo</span>' +
                  '<input type="file" id="avatarUploadInput" accept="image/*" class="sr-only" />' +
                '</label>' +
                Constants.AVATAR_PRESETS.map(function (p) {
                  var isPresetSel = (p.id === 'initials' && draftAvatar.avatarType === 'initials') ||
                    (p.id !== 'initials' && draftAvatar.avatarType === 'preset' && draftAvatar.avatarPresetId === p.id);
                  return '<button type="button" class="chip ' + (isPresetSel ? 'active' : '') + '" data-avatar-preset="' + UI.esc(p.id) + '">' + UI.esc(p.label) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            '<div class="form-row-2">' +
              '<div class="form-group">' +
                '<label class="form-label" for="profNameInput">Full Name *</label>' +
                '<input type="text" id="profNameInput" maxlength="60" value="' + UI.esc(profile.name) + '" required />' +
                '<div class="form-error" id="profNameErr"></div>' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label" for="profEmailInput">Email Address *</label>' +
                '<input type="email" id="profEmailInput" maxlength="80" value="' + UI.esc(profile.email) + '" required />' +
                '<div class="form-error" id="profEmailErr"></div>' +
              '</div>' +
            '</div>' +

            '<div class="form-row-2">' +
              '<div class="form-group">' +
                '<label class="form-label" for="profPhoneInput">Phone Number</label>' +
                '<input type="tel" id="profPhoneInput" maxlength="25" value="' + UI.esc(profile.phone || '') + '" placeholder="+91 98201 44190" />' +
                '<div class="form-error" id="profPhoneErr"></div>' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label" for="profOccInput">Occupation / Role</label>' +
                '<input type="text" id="profOccInput" maxlength="50" value="' + UI.esc(profile.occupation || '') + '" />' +
              '</div>' +
            '</div>' +

            '<div class="form-group">' +
              '<label class="form-label" for="profLocInput">Location</label>' +
              '<input type="text" id="profLocInput" maxlength="50" value="' + UI.esc(profile.location || '') + '" />' +
            '</div>' +

            '<div class="form-group">' +
              '<label class="form-label" for="profBioInput">Personal Financial Note / Bio</label>' +
              '<textarea id="profBioInput" rows="2" maxlength="160">' + UI.esc(profile.bio || '') + '</textarea>' +
            '</div>' +

            '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
              '<button type="button" class="btn btn-secondary" id="profCancelBtn">Cancel</button>' +
              '<button type="submit" class="btn btn-primary" id="profSaveBtn">Save Changes</button>' +
            '</div>' +
          '</form>' +
        '</section>';
    }

    root.innerHTML =
      '<div class="stack view-enter">' +
        '<div class="page-title-row">' +
          '<div>' +
            '<h1 class="page-title">Profile &amp; Settings</h1>' +
            '<p class="page-subtitle">Personal identity, currency preferences, privacy, and app info</p>' +
          '</div>' +
        '</div>' +

        profileCardHtml +

        <!-- Preferences -->
        '<section class="card stack">' +
          '<div class="card-header" style="margin-bottom:0;">' +
            '<h2 class="card-title">Preferences</h2>' +
            '<span class="badge">' + UI.esc(prefs.theme === 'dark' ? 'Matte Black' : 'Light Mode') + '</span>' +
          '</div>' +

          '<div class="stack-sm">' +
            '<button type="button" class="settings-row" id="prefCurrencyBtn">' +
              '<div>' +
                '<div style="font-weight:600;">Display Currency</div>' +
                '<div style="font-size:0.78rem;color:var(--text-secondary);">' + UI.esc(curInfo.name) + ' (' + UI.esc(curInfo.code) + ' ' + UI.esc(curInfo.symbol) + ') · ' + (prefs.currencyMode === 'convert' ? 'Live FX' : 'Symbol only') + '</div>' +
              '</div>' +
              '<span class="badge badge-accent">' + UI.esc(curInfo.code + ' ' + curInfo.symbol) + ' ›</span>' +
            '</button>' +

            '<div class="settings-row">' +
              '<div>' +
                '<div style="font-weight:600;">Appearance Theme</div>' +
                '<div style="font-size:0.78rem;color:var(--text-secondary);">Switch between Luxury Matte Black (Dark) and Light Mode</div>' +
              '</div>' +
              '<button type="button" class="switch ' + (prefs.theme === 'dark' ? 'on' : '') + '" id="prefThemeSwitch" role="switch" aria-checked="' + (prefs.theme === 'dark' ? 'true' : 'false') + '" aria-label="Dark mode toggle"></button>' +
            '</div>' +

            '<div class="settings-row">' +
              '<div style="flex:1;">' +
                '<div style="font-weight:600;">Preferred Payment Method</div>' +
                '<div style="font-size:0.78rem;color:var(--text-secondary);">Pre-selected when adding new transactions</div>' +
              '</div>' +
              '<select id="prefPaymentSelect" style="width:auto;min-width:140px;min-height:38px;padding:6px 10px;">' +
                Constants.PAYMENT_METHODS.map(function (pm) {
                  return '<option value="' + UI.esc(pm.id) + '" ' + (prefs.preferredPaymentMethod === pm.id ? 'selected' : '') + '>' + UI.esc(pm.label) + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
          '</div>' +

          '<div class="stack-sm">' +
            '<div class="form-label">Notification Preferences</div>' +
            '<div class="settings-row">' +
              '<span>Budget Warning Alerts (80%+)</span>' +
              '<button type="button" class="switch ' + (prefs.notifications.budgetWarning ? 'on' : '') + '" data-notif-key="budgetWarning" role="switch" aria-checked="' + (!!prefs.notifications.budgetWarning) + '"></button>' +
            '</div>' +
            '<div class="settings-row">' +
              '<span>Budget Exceeded Alerts (100%+)</span>' +
              '<button type="button" class="switch ' + (prefs.notifications.budgetExceeded ? 'on' : '') + '" data-notif-key="budgetExceeded" role="switch" aria-checked="' + (!!prefs.notifications.budgetExceeded) + '"></button>' +
            '</div>' +
            '<div class="settings-row">' +
              '<span>Transaction Save Confirmations</span>' +
              '<button type="button" class="switch ' + (prefs.notifications.txFeedback ? 'on' : '') + '" data-notif-key="txFeedback" role="switch" aria-checked="' + (!!prefs.notifications.txFeedback) + '"></button>' +
            '</div>' +
          '</div>' +

          '<div style="display:flex;justify-content:flex-end;">' +
            '<button type="button" class="btn btn-primary btn-sm" id="savePrefsBtn">Save Preference Changes</button>' +
          '</div>' +
        '</section>' +

        <!-- Privacy & App Info -->
        '<section class="card stack-sm">' +
          '<h2 class="card-title" style="margin-bottom:4px;">Security &amp; App Information</h2>' +
          '<button type="button" class="settings-row" id="openPrivacyBtn">' +
            '<div>' +
              '<div style="font-weight:600;">Privacy &amp; Security</div>' +
              '<div style="font-size:0.78rem;color:var(--text-secondary);">PIN App Lock, local storage, JSON/CSV export, permissions &amp; data reset</div>' +
            '</div>' +
            '<span class="badge">' + (state.security.pinEnabled ? 'PIN Active' : 'Open') + ' ›</span>' +
          '</button>' +
          '<button type="button" class="settings-row" id="openAboutBtn">' +
            '<div>' +
              '<div style="font-weight:600;">About Spendly - Expense Tracker</div>' +
              '<div style="font-size:0.78rem;color:var(--text-secondary);">Version ' + UI.esc(Constants.APP_INFO.version) + ', features, privacy policy, terms &amp; support</div>' +
            '</div>' +
            '<span class="badge">v' + UI.esc(Constants.APP_INFO.version) + ' ›</span>' +
          '</button>' +
        '</section>' +
      '</div>';

    if (!isEditingProfile) {
      root.querySelector('#editProfileBtn').addEventListener('click', function () {
        draftAvatar = {
          avatarType: profile.avatarType || 'initials',
          avatarPresetId: profile.avatarPresetId || 'emerald',
          avatarDataUrl: profile.avatarDataUrl || null
        };
        isEditingProfile = true;
        render(root, app);
      });
    } else {
      root.querySelector('#avatarUploadInput').addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        UI.compressImageFile(file, 320).then(function (dataUrl) {
          draftAvatar = {
            avatarType: 'upload',
            avatarPresetId: draftAvatar.avatarPresetId,
            avatarDataUrl: dataUrl
          };
          render(root, app);
          UI.showToast('Avatar photo ready. Click Save Changes to apply.');
        }).catch(function (err) {
          UI.showToast(err.message, 'error');
        });
      });

      root.querySelectorAll('[data-avatar-preset]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var pid = btn.getAttribute('data-avatar-preset');
          if (pid === 'initials') {
            draftAvatar = { avatarType: 'initials', avatarPresetId: 'initials', avatarDataUrl: null };
          } else {
            draftAvatar = { avatarType: 'preset', avatarPresetId: pid, avatarDataUrl: null };
          }
          render(root, app);
        });
      });

      root.querySelector('#profCancelBtn').addEventListener('click', function () {
        isEditingProfile = false;
        draftAvatar = null;
        render(root, app);
      });

      root.querySelector('#profileEditForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var nameEl = root.querySelector('#profNameInput');
        var emailEl = root.querySelector('#profEmailInput');
        var phoneEl = root.querySelector('#profPhoneInput');
        var occEl = root.querySelector('#profOccInput');
        var locEl = root.querySelector('#profLocInput');
        var bioEl = root.querySelector('#profBioInput');

        root.querySelector('#profNameErr').textContent = '';
        root.querySelector('#profEmailErr').textContent = '';
        root.querySelector('#profPhoneErr').textContent = '';

        var valid = true;
        var nameVal = nameEl.value.trim();
        var emailVal = emailEl.value.trim();
        var phoneVal = phoneEl.value.trim();

        if (nameVal.length < 2) {
          root.querySelector('#profNameErr').textContent = 'Name must be at least 2 characters.';
          valid = false;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
          root.querySelector('#profEmailErr').textContent = 'Enter a valid email address.';
          valid = false;
        }
        if (phoneVal && !/^[+\d\s().-]{7,25}$/.test(phoneVal)) {
          root.querySelector('#profPhoneErr').textContent = 'Enter a valid phone number.';
          valid = false;
        }

        if (!valid) return;

        app.updateProfile(Object.assign({
          name: nameVal,
          email: emailVal,
          phone: phoneVal,
          occupation: occEl.value.trim(),
          location: locEl.value.trim(),
          bio: bioEl.value.trim()
        }, draftAvatar));

        isEditingProfile = false;
        draftAvatar = null;
        UI.showToast('Profile saved permanently.');
      });
    }

    root.querySelector('#prefCurrencyBtn').addEventListener('click', function () {
      openCurrencyModal(app);
    });

    root.querySelector('#prefThemeSwitch').addEventListener('click', function () {
      var nextTheme = prefs.theme === 'dark' ? 'light' : 'dark';
      app.updatePreferences({ theme: nextTheme });
    });

    root.querySelector('#prefPaymentSelect').addEventListener('change', function (e) {
      app.updatePreferences({ preferredPaymentMethod: e.target.value });
    });

    root.querySelectorAll('[data-notif-key]').forEach(function (sw) {
      sw.addEventListener('click', function () {
        var k = sw.getAttribute('data-notif-key');
        var nextNotifs = Object.assign({}, prefs.notifications);
        nextNotifs[k] = !nextNotifs[k];
        app.updatePreferences({ notifications: nextNotifs });
      });
    });

    root.querySelector('#savePrefsBtn').addEventListener('click', function () {
      app.saveCurrentState();
      UI.showToast('Preferences saved.');
    });

    root.querySelector('#openPrivacyBtn').addEventListener('click', function () {
      openPrivacySecurityModal(app);
    });

    root.querySelector('#openAboutBtn').addEventListener('click', openAboutModal);
  }

  global.VeridianProfileView = {
    render: render
  };
})(window);
