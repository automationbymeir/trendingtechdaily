// public/js/llm-pricing-calculator.js
// Client-side interactive engine for the Bilingual LLM API Pricing & Hebrew Token Tax Calculator.
// Reads SSR-injected #server-pricing-catalog JSON so there is zero network waterfall on load.

(function () {
  'use strict';

  var catalogEl = document.getElementById('server-pricing-catalog');
  if (!catalogEl) return;

  var payload;
  try {
    payload = JSON.parse(catalogEl.textContent || '{}');
  } catch (e) {
    console.error('[llm-pricing-calculator] Failed to parse catalog JSON:', e);
    return;
  }

  var models = Array.isArray(payload.models) ? payload.models : [];
  var usdToIls = Number(payload.usdToIls) || 3.65;
  var lang = payload.lang === 'he' ? 'he' : 'en';
  var focusSlug = payload.focusSlug || '';

  var PRESETS = {
    support_he: 'שלום! אני סוכן התמיכה החכם של המערכת. אנא סכם עבור הלקוח את סטטוס ההזמנה שלו, בדוק האם מגיע לו זיכוי לפי מדיניות ההחזרים שלנו בישראל, ונסח תשובה קצרה, ברורה ומנומסת בעברית.',
    rag_bilingual: 'Analyze the attached 12-page SaaS contract and extract: 1) Renewal date & termination notice window, 2) Liability cap in USD/ILS, 3) GDPR & Israeli Privacy Amendment 13 DPA clauses. Return strict JSON.',
    code_agent: 'Refactor this Express + Firestore Cloud Function handler to add caching headers, exponential backoff retry, and Jest unit tests without breaking backwards compatibility.'
  };

  var params = new URLSearchParams(window.location.search);
  var state = {
    currency: params.get('cur') === 'ILS' ? 'ILS' : (lang === 'he' && !params.get('cur') ? 'ILS' : 'USD'),
    reqsPerDay: clampNum(params.get('reqs'), 1, 5000000, 1000),
    inputTokens: clampNum(params.get('in'), 10, 2000000, 2000),
    outputTokens: clampNum(params.get('out'), 10, 200000, 600),
    cachePct: clampNum(params.get('cache'), 0, 95, 30),
    useBatch: params.get('batch') === '1',
    hebrewTax: params.get('heb') === '1' || (lang === 'he' && params.get('heb') !== '0'),
    selectedTokenizerModel: focusSlug || 'claude-sonnet-5-5'
  };

  function clampNum(raw, min, max, fallback) {
    if (raw === null || raw === undefined || raw === '') return fallback;
    var n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMoney(usdAmount) {
    var val = state.currency === 'ILS' ? usdAmount * usdToIls : usdAmount;
    var sym = state.currency === 'ILS' ? '₪' : '$';
    if (val === 0) return sym + '0.00';
    if (val < 0.01) return sym + val.toFixed(5);
    if (val < 1) return sym + val.toFixed(3);
    if (val >= 1000) {
      return sym + val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    }
    return sym + val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function estimateTokensForPrompt(text, hebrewMultiplier) {
    var str = String(text || '');
    if (!str.trim()) {
      return { chars: 0, words: 0, hebrewChars: 0, englishBaseline: 0, estimated: 0, overheadPct: 0 };
    }
    var chars = str.length;
    var words = str.trim().split(/\s+/).filter(Boolean).length;
    var hebMatches = str.match(/[\u0590-\u05FF]/g) || [];
    var hebChars = hebMatches.length;
    var latinChars = Math.max(0, chars - hebChars);
    var estimated = Math.max(1, Math.round((latinChars / 4.0) + ((hebChars / 4.2) * (hebrewMultiplier || 2.15))));
    var englishBaseline = Math.max(1, Math.round(words * 1.35));
    var overheadPct = (hebChars > 5 && estimated > englishBaseline)
      ? Math.round(((estimated - englishBaseline) / englishBaseline) * 100)
      : 0;
    return {
      chars: chars,
      words: words,
      hebrewChars: hebChars,
      englishBaseline: englishBaseline,
      estimated: estimated,
      overheadPct: overheadPct
    };
  }

  function computeAllModels() {
    var monthlyReqs = state.reqsPerDay * 30;
    var cacheRatio = state.cachePct / 100;

    var rows = models.map(function (m) {
      var langScale = state.hebrewTax ? (m.hebrewMultiplier / 1.35) : 1;
      var effIn = Math.round(state.inputTokens * langScale);
      var effOut = Math.round(state.outputTokens * langScale);
      var uncachedIn = effIn * (1 - cacheRatio);
      var cachedIn = effIn * cacheRatio;
      var batchFactor = state.useBatch ? (1 - (m.batchDiscount || 0.5)) : 1;

      var perReqUsd =
        ((uncachedIn / 1e6) * m.inputPer1M * batchFactor) +
        ((cachedIn / 1e6) * m.cachedInputPer1M) +
        ((effOut / 1e6) * m.outputPer1M * batchFactor);

      var monthlyUsd = perReqUsd * monthlyReqs;
      return {
        model: m,
        effIn: effIn,
        effOut: effOut,
        per1kUsd: perReqUsd * 1000,
        monthlyUsd: monthlyUsd
      };
    });

    rows.sort(function (a, b) { return a.monthlyUsd - b.monthlyUsd; });
    return rows;
  }

  // DOM Elements
  var elReqsRange = document.getElementById('calc-reqs-range');
  var elReqsInput = document.getElementById('calc-reqs-input');
  var elReqsVal = document.getElementById('calc-reqs-val');

  var elInRange = document.getElementById('calc-in-range');
  var elInInput = document.getElementById('calc-in-input');
  var elInVal = document.getElementById('calc-in-val');

  var elOutRange = document.getElementById('calc-out-range');
  var elOutInput = document.getElementById('calc-out-input');
  var elOutVal = document.getElementById('calc-out-val');

  var elCacheRange = document.getElementById('calc-cache-range');
  var elCacheVal = document.getElementById('calc-cache-val');

  var elBatchCheck = document.getElementById('calc-batch-check');
  var elHebCheck = document.getElementById('calc-hebrew-check');

  var elBarsContainer = document.getElementById('calc-bars-container');
  var elTableBody = document.getElementById('calc-pricing-tbody');

  var elPromptInput = document.getElementById('tok-prompt-input');
  var elTokModelSelect = document.getElementById('tok-model-select');
  var elTokEst = document.getElementById('tok-stat-estimated');
  var elTokBase = document.getElementById('tok-stat-baseline');
  var elTokTax = document.getElementById('tok-stat-tax');
  var elTokCost = document.getElementById('tok-stat-cost');
  var elApplyTokensBtn = document.getElementById('tok-apply-to-sim');

  function syncControlsFromState() {
    if (elReqsRange) elReqsRange.value = Math.min(100000, state.reqsPerDay);
    if (elReqsInput) elReqsInput.value = state.reqsPerDay;
    if (elReqsVal) elReqsVal.textContent = state.reqsPerDay.toLocaleString('en-US') + (lang === 'he' ? ' / יום' : ' / day');

    if (elInRange) elInRange.value = Math.min(50000, state.inputTokens);
    if (elInInput) elInInput.value = state.inputTokens;
    if (elInVal) elInVal.textContent = state.inputTokens.toLocaleString('en-US') + ' tok';

    if (elOutRange) elOutRange.value = Math.min(16000, state.outputTokens);
    if (elOutInput) elOutInput.value = state.outputTokens;
    if (elOutVal) elOutVal.textContent = state.outputTokens.toLocaleString('en-US') + ' tok';

    if (elCacheRange) elCacheRange.value = state.cachePct;
    if (elCacheVal) elCacheVal.textContent = state.cachePct + '%';

    if (elBatchCheck) elBatchCheck.checked = state.useBatch;
    if (elHebCheck) elHebCheck.checked = state.hebrewTax;

    document.querySelectorAll('[data-currency-btn]').forEach(function (btn) {
      var isCur = btn.getAttribute('data-currency-btn') === state.currency;
      btn.classList.toggle('active', isCur);
      btn.setAttribute('aria-pressed', isCur ? 'true' : 'false');
    });
  }

  function renderSimulator() {
    var rows = computeAllModels();
    var maxCost = rows.length ? Math.max(0.0001, rows[rows.length - 1].monthlyUsd) : 1;
    var basePath = lang === 'he' ? '/he/tools/llm-pricing-calculator/' : '/tools/llm-pricing-calculator/';

    if (elBarsContainer) {
      elBarsContainer.innerHTML = rows.map(function (r, idx) {
        var m = r.model;
        var pct = Math.max(3, Math.min(100, (r.monthlyUsd / maxCost) * 100));
        var isExpensive = idx >= rows.length - 3 && rows.length > 4;
        var isFocus = focusSlug && m.slug === focusSlug;
        var per1kLabel = lang === 'he'
          ? (formatMoney(r.per1kUsd) + ' ל-1,000 קריאות')
          : (formatMoney(r.per1kUsd) + ' / 1K reqs');
        var ctxLabel = (lang === 'he' ? 'חלון הקשר: ' : 'Context: ') + m.contextLabel;

        return (
          '<div class="ttd-bar-row' + (isFocus ? ' is-highlighted' : '') + '">' +
            '<div class="ttd-bar-top">' +
              '<div>' +
                '<a class="ttd-bar-model" href="' + basePath + escHtml(m.slug) + '">' + escHtml(m.name) + '</a>' +
                '<span class="ttd-bar-provider">· ' + escHtml(m.provider) + '</span>' +
              '</div>' +
              '<div class="ttd-bar-price"><span class="ttd-mono">' + escHtml(formatMoney(r.monthlyUsd)) + '</span><span style="font-size:0.78rem;font-weight:600;color:#9ca7ba;margin-inline-start:2px;">' + (lang === 'he' ? '/חודש' : '/mo') + '</span></div>' +
            '</div>' +
            '<div class="ttd-bar-track"><div class="ttd-bar-fill' + (isExpensive ? ' tier-expensive' : '') + '" style="width:' + pct.toFixed(1) + '%"></div></div>' +
            '<div class="ttd-bar-meta">' +
              '<span>' + escHtml(per1kLabel) + '</span>' +
              '<span>' + escHtml(ctxLabel) + ' · ~' + escHtml(m.hebrewMultiplier) + '× HE</span>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }

    if (elTableBody) {
      elTableBody.innerHTML = rows.map(function (r) {
        var m = r.model;
        var isFocus = focusSlug && m.slug === focusSlug;
        return (
          '<tr' + (isFocus ? ' style="background:rgba(56,189,248,0.09);"' : '') + '>' +
            '<td><a href="' + basePath + escHtml(m.slug) + '" style="color:#fff;font-weight:700;text-decoration:none;">' + escHtml(m.name) + '</a><div style="font-size:0.76rem;color:#9ca7ba;">' + escHtml(m.provider) + '</div></td>' +
            '<td class="ttd-mono">' + escHtml(formatMoney(m.inputPer1M)) + '</td>' +
            '<td class="ttd-mono">' + escHtml(formatMoney(m.cachedInputPer1M)) + '</td>' +
            '<td class="ttd-mono">' + escHtml(formatMoney(m.outputPer1M)) + '</td>' +
            '<td class="ttd-mono">' + escHtml(m.contextLabel) + '</td>' +
            '<td class="ttd-mono">×' + escHtml(m.hebrewMultiplier) + '</td>' +
            '<td class="ttd-mono" style="font-weight:800;color:#4ade80;">' + escHtml(formatMoney(r.monthlyUsd)) + '</td>' +
          '</tr>'
        );
      }).join('');
    }
  }

  function renderTokenizer() {
    if (!elPromptInput) return;
    var chosenSlug = (elTokModelSelect && elTokModelSelect.value) || state.selectedTokenizerModel;
    var m = models.find(function (x) { return x.slug === chosenSlug; }) || models[0];
    if (!m) return;

    var res = estimateTokensForPrompt(elPromptInput.value, m.hebrewMultiplier);
    if (elTokEst) elTokEst.textContent = res.estimated.toLocaleString('en-US');
    if (elTokBase) elTokBase.textContent = res.englishBaseline.toLocaleString('en-US');
    if (elTokTax) {
      elTokTax.textContent = res.overheadPct > 0 ? ('+' + res.overheadPct + '%') : '0%';
    }
    if (elTokCost) {
      var singleCallUsd = (res.estimated / 1e6) * m.inputPer1M;
      elTokCost.textContent = formatMoney(singleCallUsd * 1000);
    }
    return res;
  }

  function buildShareUrl() {
    var u = new URL(window.location.href.split('?')[0]);
    u.searchParams.set('cur', state.currency);
    u.searchParams.set('reqs', String(state.reqsPerDay));
    u.searchParams.set('in', String(state.inputTokens));
    u.searchParams.set('out', String(state.outputTokens));
    u.searchParams.set('cache', String(state.cachePct));
    u.searchParams.set('batch', state.useBatch ? '1' : '0');
    u.searchParams.set('heb', state.hebrewTax ? '1' : '0');
    return u.toString();
  }

  // Wire listeners
  function bindPair(rangeEl, inputEl, key, min, max) {
    if (rangeEl) {
      rangeEl.addEventListener('input', function () {
        state[key] = clampNum(rangeEl.value, min, max, state[key]);
        syncControlsFromState();
        renderSimulator();
      });
    }
    if (inputEl) {
      inputEl.addEventListener('input', function () {
        state[key] = clampNum(inputEl.value, min, max, state[key]);
        if (rangeEl) rangeEl.value = Math.min(Number(rangeEl.max) || max, state[key]);
        if (key === 'reqsPerDay' && elReqsVal) elReqsVal.textContent = state.reqsPerDay.toLocaleString('en-US') + (lang === 'he' ? ' / יום' : ' / day');
        if (key === 'inputTokens' && elInVal) elInVal.textContent = state.inputTokens.toLocaleString('en-US') + ' tok';
        if (key === 'outputTokens' && elOutVal) elOutVal.textContent = state.outputTokens.toLocaleString('en-US') + ' tok';
        renderSimulator();
      });
    }
  }

  bindPair(elReqsRange, elReqsInput, 'reqsPerDay', 1, 5000000);
  bindPair(elInRange, elInInput, 'inputTokens', 10, 2000000);
  bindPair(elOutRange, elOutInput, 'outputTokens', 10, 200000);

  if (elCacheRange) {
    elCacheRange.addEventListener('input', function () {
      state.cachePct = clampNum(elCacheRange.value, 0, 95, 30);
      syncControlsFromState();
      renderSimulator();
    });
  }

  if (elBatchCheck) {
    elBatchCheck.addEventListener('change', function () {
      state.useBatch = !!elBatchCheck.checked;
      renderSimulator();
    });
  }

  if (elHebCheck) {
    elHebCheck.addEventListener('change', function () {
      state.hebrewTax = !!elHebCheck.checked;
      renderSimulator();
    });
  }

  document.querySelectorAll('[data-currency-btn]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.currency = btn.getAttribute('data-currency-btn') === 'ILS' ? 'ILS' : 'USD';
      syncControlsFromState();
      renderSimulator();
      renderTokenizer();
    });
  });

  document.querySelectorAll('[data-prompt-preset]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var key = chip.getAttribute('data-prompt-preset');
      if (PRESETS[key] && elPromptInput) {
        elPromptInput.value = PRESETS[key];
        renderTokenizer();
      }
    });
  });

  if (elPromptInput) {
    elPromptInput.addEventListener('input', renderTokenizer);
  }
  if (elTokModelSelect) {
    elTokModelSelect.addEventListener('change', function () {
      state.selectedTokenizerModel = elTokModelSelect.value;
      renderTokenizer();
    });
  }

  if (elApplyTokensBtn) {
    elApplyTokensBtn.addEventListener('click', function () {
      var res = renderTokenizer();
      if (res && res.estimated > 0) {
        state.inputTokens = res.estimated;
        state.hebrewTax = false; // Already tokenized directly
        syncControlsFromState();
        renderSimulator();
      }
    });
  }

  var whatsappBtn = document.getElementById('calc-whatsapp-btn');
  function syncWhatsappHref() {
    if (!whatsappBtn) return;
    var url = buildShareUrl();
    var msg = lang === 'he'
      ? ('חישבתי עלויות LLM API ומס טוקנים בעברית — הנה התוצאה: ' + url)
      : ('Check out this live LLM API & token cost simulation: ' + url);
    whatsappBtn.setAttribute('href', 'https://api.whatsapp.com/send?text=' + encodeURIComponent(msg));
  }

  var shareBtn = document.getElementById('calc-share-btn');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var url = buildShareUrl();
      window.history.replaceState(null, '', url);
      syncWhatsappHref();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          var orig = shareBtn.textContent;
          shareBtn.textContent = lang === 'he' ? '✓ הקישור הועתק!' : '✓ Link Copied!';
          setTimeout(function () { shareBtn.textContent = orig; }, 2200);
        });
      }
    });
  }
  if (whatsappBtn) {
    whatsappBtn.addEventListener('click', syncWhatsappHref);
  }

  var embedToggleBtn = document.getElementById('calc-embed-toggle');
  var embedBox = document.getElementById('calc-embed-box');
  var copyEmbedBtn = document.getElementById('calc-copy-embed-btn');
  var embedSnippetEl = document.getElementById('calc-embed-snippet');
  if (embedToggleBtn && embedBox) {
    embedToggleBtn.addEventListener('click', function () {
      var hidden = embedBox.hasAttribute('hidden');
      if (hidden) embedBox.removeAttribute('hidden');
      else embedBox.setAttribute('hidden', '');
    });
  }
  if (copyEmbedBtn && embedSnippetEl) {
    copyEmbedBtn.addEventListener('click', function () {
      var code = embedSnippetEl.value || embedSnippetEl.textContent || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function () {
          var orig = copyEmbedBtn.textContent;
          copyEmbedBtn.textContent = lang === 'he' ? '✓ קוד ההטמעה הועתק!' : '✓ Embed Code Copied!';
          setTimeout(function () { copyEmbedBtn.textContent = orig; }, 2200);
        });
      }
    });
  }

  syncControlsFromState();
  renderSimulator();
  renderTokenizer();
  syncWhatsappHref();
})();
