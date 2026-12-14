// public/js/vram-calculator.js
// Client-side interactive engine for Local LLM Hardware & VRAM Simulator ("Will It Run AI?").

(function () {
  'use strict';

  var dataEl = document.getElementById('server-vram-catalog');
  if (!dataEl) return;

  var payload;
  try {
    payload = JSON.parse(dataEl.textContent || '{}');
  } catch (e) {
    return;
  }

  var models = payload.models || [];
  var hardwareList = payload.hardware || [];
  var quants = payload.quants || [];
  var lang = payload.lang === 'he' ? 'he' : 'en';

  var params = new URLSearchParams(window.location.search);
  var state = {
    modelSlug: params.get('model') || payload.focusSlug || 'gemma-4-27b',
    hardwareId: params.get('hw') || 'rtx-4090-24gb',
    quantId: params.get('quant') || 'Q4_K_M',
    contextTokens: Number(params.get('ctx')) || 8192,
    kvQ8: params.get('kvq8') === '1'
  };

  var elModel = document.getElementById('vram-model-select');
  var elHw = document.getElementById('vram-hw-select');
  var elQuant = document.getElementById('vram-quant-select');
  var elCtxRange = document.getElementById('vram-ctx-range');
  var elCtxVal = document.getElementById('vram-ctx-val');
  var elKvCheck = document.getElementById('vram-kvq8-check');

  var elVerdictBox = document.getElementById('vram-verdict-box');
  var elVerdictTitle = document.getElementById('vram-verdict-title');
  var elVerdictSub = document.getElementById('vram-verdict-sub');
  var elSegW = document.getElementById('vram-seg-weights');
  var elSegKv = document.getElementById('vram-seg-kv');
  var elSegOh = document.getElementById('vram-seg-overhead');

  var elStatTotal = document.getElementById('vram-stat-total');
  var elStatWeights = document.getElementById('vram-stat-weights');
  var elStatKv = document.getElementById('vram-stat-kv');
  var elStatTps = document.getElementById('vram-stat-tps');
  var elOllamaCmd = document.getElementById('vram-ollama-code');
  var elMatrixBody = document.getElementById('vram-hw-matrix-tbody');

  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function calcSingle(m, hw, q, ctx, kvQ8) {
    var effCtx = Math.max(512, Math.min(m.maxContext || 128000, ctx));
    var weightsGb = (m.paramsB * q.bitsPerWeight) / 8.0;
    var activeWeightsGb = (m.activeParamsB * q.bitsPerWeight) / 8.0;
    var kvCacheGb = m.kvGbPer4kFp16 * (effCtx / 4096) * (kvQ8 ? 0.52 : 1.0);
    var overheadGb = 0.65 + weightsGb * 0.03;
    var totalGb = weightsGb + kvCacheGb + overheadGb;

    var rawTps = (hw.bandwidthGBs * 0.68) / Math.max(0.8, activeWeightsGb + Math.min(1.5, kvCacheGb * 0.15));
    var verdict = 'fits';
    var tps = 0;

    if (totalGb <= hw.usableVramGb * 0.92) {
      verdict = 'fits';
      tps = Math.max(2, Math.round(rawTps));
    } else if (totalGb <= hw.usableVramGb * 1.03) {
      verdict = 'tight';
      tps = Math.max(2, Math.round(rawTps * 0.82));
    } else if (totalGb <= hw.vramGb * 1.35) {
      verdict = 'partial_cpu';
      tps = Math.max(1, Math.round(rawTps * 0.18));
    } else {
      verdict = 'wont_fit';
      tps = 0;
    }

    return {
      weightsGb: weightsGb,
      kvCacheGb: kvCacheGb,
      overheadGb: overheadGb,
      totalGb: totalGb,
      verdict: verdict,
      tps: tps
    };
  }

  function verdictLabels(v, tps, hwName) {
    if (v === 'fits') {
      return {
        title: lang === 'he' ? ('✓ ירוץ חלק בזיכרון המלא (~' + tps + ' טוקנים/שנייה)') : ('✓ Runs Smoothly in VRAM (~' + tps + ' tok/s)'),
        sub: lang === 'he'
          ? ('כל המשקולות וה-KV Cache נכנסים לזיכרון המהיר של ' + hwName + ' עם מרווח ביטחון.')
          : ('100% GPU/Unified Memory execution on ' + hwName + ' with comfortable headroom.')
      };
    }
    if (v === 'tight') {
      return {
        title: lang === 'he' ? ('⚠ גבולי מאוד (~' + tps + ' טוקנים/שנייה)') : ('⚠ Tight VRAM Fit (~' + tps + ' tok/s)'),
        sub: lang === 'he'
          ? 'ייכנס לזיכרון אם תסגרו אפליקציות כבדות ברקע או תפעילו כיווץ Q8 ל-KV Cache.'
          : 'Fits right at the limit — close background GPU apps or enable Q8 KV Cache.'
      };
    }
    if (v === 'partial_cpu') {
      return {
        title: lang === 'he' ? ('⚠ זליגה ל-CPU / RAM איטי (~' + tps + ' טוקנים/שנייה)') : ('⚠ Partial CPU Offload (~' + tps + ' tok/s)'),
        sub: lang === 'he'
          ? 'דורש פיצול שכבות לזיכרון המערכת. ירוץ אך במהירות נמוכה משמעותית — שקלו כיווץ Q4/Q3.'
          : 'Requires splitting layers across system RAM/PCIe, reducing speed sharply.'
      };
    }
    return {
      title: lang === 'he' ? '✕ לא ייכנס לזיכרון החומרה שנבחרה' : '✕ Exceeds Hardware Memory Capacity',
      sub: lang === 'he'
        ? 'בחרו מודל קטן יותר, כיווץ Q4_K_M, או חומרה עם נפח VRAM / Unified Memory גבוה יותר.'
        : 'Select a smaller parameter model, Q4_K_M quantization, or higher-VRAM hardware.'
    };
  }

  function render() {
    var m = models.find(function (x) { return x.slug === state.modelSlug; }) || models[0];
    var hw = hardwareList.find(function (x) { return x.id === state.hardwareId; }) || hardwareList[0];
    var q = quants.find(function (x) { return x.id === state.quantId; }) || quants[0];
    if (!m || !hw || !q) return;

    if (elModel) elModel.value = m.slug;
    if (elHw) elHw.value = hw.id;
    if (elQuant) elQuant.value = q.id;
    if (elCtxRange) elCtxRange.value = state.contextTokens;
    if (elCtxVal) elCtxVal.textContent = state.contextTokens.toLocaleString('en-US') + ' tok';
    if (elKvCheck) elKvCheck.checked = state.kvQ8;

    var res = calcSingle(m, hw, q, state.contextTokens, state.kvQ8);
    var copy = verdictLabels(res.verdict, res.tps, hw.name);

    if (elVerdictBox) {
      elVerdictBox.className = 'ttd-vram-verdict verdict-' + res.verdict;
    }
    if (elVerdictTitle) elVerdictTitle.textContent = copy.title;
    if (elVerdictSub) elVerdictSub.textContent = copy.sub;

    var denom = Math.max(hw.usableVramGb, res.totalGb, 1);
    if (elSegW) elSegW.style.width = ((res.weightsGb / denom) * 100).toFixed(1) + '%';
    if (elSegKv) elSegKv.style.width = ((res.kvCacheGb / denom) * 100).toFixed(1) + '%';
    if (elSegOh) elSegOh.style.width = ((res.overheadGb / denom) * 100).toFixed(1) + '%';

    if (elStatTotal) elStatTotal.textContent = res.totalGb.toFixed(1) + ' / ' + hw.usableVramGb + ' GB';
    if (elStatWeights) elStatWeights.textContent = res.weightsGb.toFixed(1) + ' GB';
    if (elStatKv) elStatKv.textContent = res.kvCacheGb.toFixed(2) + ' GB';
    if (elStatTps) elStatTps.textContent = res.tps > 0 ? ('~' + res.tps + ' tok/s') : (lang === 'he' ? 'לא נתמך' : 'N/A');

    if (elOllamaCmd) {
      elOllamaCmd.textContent = m.ollamaCmd + (q.ollamaSuffix || '');
    }

    if (elMatrixBody) {
      elMatrixBody.innerHTML = hardwareList.map(function (h) {
        var r = calcSingle(m, h, q, state.contextTokens, state.kvQ8);
        var badgeCls = r.verdict === 'fits' ? 'operational' : (r.verdict === 'wont_fit' ? 'outage' : 'degraded');
        var badgeTxt = r.verdict === 'fits'
          ? (lang === 'he' ? 'ירוץ חלק' : 'Smooth')
          : r.verdict === 'tight'
            ? (lang === 'he' ? 'גבולי' : 'Tight Fit')
            : r.verdict === 'partial_cpu'
              ? (lang === 'he' ? 'זליגת CPU' : 'CPU Spill')
              : (lang === 'he' ? 'לא נכנס' : 'Too Large');
        return (
          '<tr' + (h.id === hw.id ? ' style="background:rgba(56,189,248,0.09);"' : '') + '>' +
            '<td style="font-weight:700;color:#fff;">' + escHtml(h.name) + '</td>' +
            '<td class="ttd-mono">' + h.vramGb + ' GB (' + h.usableVramGb + ' GB)</td>' +
            '<td class="ttd-mono">' + h.bandwidthGBs + ' GB/s</td>' +
            '<td class="ttd-mono">' + r.totalGb.toFixed(1) + ' GB</td>' +
            '<td><span class="ttd-status-pill ' + badgeCls + '">' + escHtml(badgeTxt) + '</span></td>' +
            '<td class="ttd-mono" style="font-weight:700;">' + (r.tps > 0 ? ('~' + r.tps + ' tok/s') : '—') + '</td>' +
          '</tr>'
        );
      }).join('');
    }
  }

  if (elModel) elModel.addEventListener('change', function () { state.modelSlug = elModel.value; render(); });
  if (elHw) elHw.addEventListener('change', function () { state.hardwareId = elHw.value; render(); });
  if (elQuant) elQuant.addEventListener('change', function () { state.quantId = elQuant.value; render(); });
  if (elCtxRange) elCtxRange.addEventListener('input', function () { state.contextTokens = Number(elCtxRange.value) || 8192; render(); });
  if (elKvCheck) elKvCheck.addEventListener('change', function () { state.kvQ8 = !!elKvCheck.checked; render(); });

  var copyCmdBtn = document.getElementById('vram-copy-cmd');
  if (copyCmdBtn && elOllamaCmd) {
    copyCmdBtn.addEventListener('click', function () {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(elOllamaCmd.textContent || '').then(function () {
          var orig = copyCmdBtn.textContent;
          copyCmdBtn.textContent = lang === 'he' ? '✓ הועתק!' : '✓ Copied!';
          setTimeout(function () { copyCmdBtn.textContent = orig; }, 2000);
        });
      }
    });
  }

  function buildVramShareUrl() {
    var u = new URL(window.location.href.split('?')[0]);
    u.searchParams.set('model', state.modelSlug);
    u.searchParams.set('hw', state.hardwareId);
    u.searchParams.set('quant', state.quantId);
    u.searchParams.set('ctx', String(state.contextTokens));
    if (state.kvQ8) u.searchParams.set('kvq8', '1');
    return u.toString();
  }

  var whatsappBtn = document.getElementById('vram-whatsapp-btn');
  function syncWhatsappHref() {
    if (!whatsappBtn) return;
    var url = buildVramShareUrl();
    var msg = lang === 'he'
      ? ('בדיקת תאימות חומרה ו-VRAM להרצת מודל AI מקומי: ' + url)
      : ('Check out this local LLM GPU / Mac VRAM compatibility check: ' + url);
    whatsappBtn.setAttribute('href', 'https://api.whatsapp.com/send?text=' + encodeURIComponent(msg));
  }
  if (whatsappBtn) {
    whatsappBtn.addEventListener('click', syncWhatsappHref);
  }

  var shareBtn = document.getElementById('vram-share-btn');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var url = buildVramShareUrl();
      window.history.replaceState(null, '', url);
      syncWhatsappHref();
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function () {
          var orig = shareBtn.textContent;
          shareBtn.textContent = lang === 'he' ? '✓ הקישור הועתק!' : '✓ Link Copied!';
          setTimeout(function () { shareBtn.textContent = orig; }, 2000);
        });
      }
    });
  }

  var embedToggleBtn = document.getElementById('vram-embed-toggle');
  var embedBox = document.getElementById('vram-embed-box');
  var copyEmbedBtn = document.getElementById('vram-copy-embed-btn');
  var embedSnippetEl = document.getElementById('vram-embed-snippet');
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
          setTimeout(function () { copyEmbedBtn.textContent = orig; }, 2000);
        });
      }
    });
  }

  render();
  syncWhatsappHref();
})();
