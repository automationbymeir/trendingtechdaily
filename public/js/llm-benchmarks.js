// public/js/llm-benchmarks.js
// Interactive sorter & Pareto filter for the Live LLM Benchmarks & Official Hebrew AI Index.

(function () {
  'use strict';

  var dataEl = document.getElementById('server-benchmarks-catalog');
  if (!dataEl) return;

  var payload;
  try {
    payload = JSON.parse(dataEl.textContent || '{}');
  } catch (e) {
    return;
  }

  var models = payload.models || [];
  var lang = payload.lang === 'he' ? 'he' : 'en';
  var focusSlug = payload.focusSlug || '';

  var state = {
    sortBy: lang === 'he' ? 'hebrew' : 'overall',
    openOnly: false
  };

  var keyMap = {
    hebrew: { field: 'hebrewIndex', unit: '/100', label_en: 'Hebrew & RTL Index', label_he: 'מדד העברית וה-RTL' },
    overall: { field: 'compositeGlobal', unit: '%', label_en: 'Composite Global Score', label_he: 'ציון משוקלל כללי' },
    coding: { field: 'sweBenchPct', unit: '%', label_en: 'SWE-bench Verified', label_he: 'פיתוח תוכנה (SWE-bench)' },
    math: { field: 'mathGpqaPct', unit: '%', label_en: 'Math & Science (GPQA)', label_he: 'מתמטיקה ומדע (GPQA)' },
    agents: { field: 'agentToolPct', unit: '%', label_en: 'Agentic Tool Use', label_he: 'סוכנים והפעלת כלים' },
    value: { field: 'valueScore', unit: ' pts', label_en: 'Pareto Value Score', label_he: 'מדד עלות-תועלת (Pareto)' },
    speed: { field: 'speedTps', unit: ' tok/s', label_en: 'Output Speed', label_he: 'מהירות פלט' }
  };

  var elBars = document.getElementById('bench-bars-container');
  var elTbody = document.getElementById('bench-table-tbody');
  var elOpenCheck = document.getElementById('bench-open-only-check');

  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function render() {
    var meta = keyMap[state.sortBy] || keyMap.hebrew;
    var field = meta.field;
    var filtered = models.filter(function (m) {
      return !state.openOnly || m.openWeights;
    }).slice().sort(function (a, b) {
      return b[field] - a[field];
    });

    var maxVal = filtered.length ? Math.max(1, filtered[0][field]) : 100;
    var benchBase = lang === 'he' ? '/he/benchmarks/' : '/benchmarks/';
    var calcBase = lang === 'he' ? '/he/tools/llm-pricing-calculator/' : '/tools/llm-pricing-calculator/';

    if (elBars) {
      elBars.innerHTML = filtered.map(function (m, idx) {
        var pct = Math.max(6, Math.min(100, (m[field] / maxVal) * 100));
        var isFocus = focusSlug && m.slug === focusSlug;
        return (
          '<div class="ttd-bar-row' + (isFocus ? ' is-highlighted' : '') + '">' +
            '<div class="ttd-bar-top">' +
              '<div>' +
                '<span class="ttd-mono" style="color:#9ca7ba;margin-inline-end:0.4rem;">#' + (idx + 1) + '</span>' +
                '<a class="ttd-bar-model" href="' + benchBase + escHtml(m.slug) + '">' + escHtml(m.name) + '</a>' +
                '<span class="ttd-bar-provider">· ' + escHtml(m.provider) + (m.openWeights ? (lang === 'he' ? ' · קוד פתוח' : ' · Open') : '') + '</span>' +
              '</div>' +
              '<div class="ttd-bar-price"><span class="ttd-mono">' + m[field] + meta.unit + '</span></div>' +
            '</div>' +
            '<div class="ttd-bar-track"><div class="ttd-bar-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
            '<div class="ttd-bar-meta">' +
              '<span>' + escHtml(lang === 'he' ? m.verdict_he : m.verdict_en) + '</span>' +
              '<a href="' + calcBase + escHtml(m.slug) + '" style="color:#38bdf8;text-decoration:none;">$' + m.blendedUsdPer1M + '/1M →</a>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }

    if (elTbody) {
      elTbody.innerHTML = filtered.map(function (m, idx) {
        return (
          '<tr' + (focusSlug === m.slug ? ' style="background:rgba(56,189,248,0.09);"' : '') + '>' +
            '<td class="ttd-mono">#' + (idx + 1) + '</td>' +
            '<td><a href="' + benchBase + escHtml(m.slug) + '" style="color:#fff;font-weight:700;text-decoration:none;">' + escHtml(m.name) + '</a><div style="font-size:0.75rem;color:#9ca7ba;">' + escHtml(m.provider) + '</div></td>' +
            '<td><span class="ttd-bench-score-pill is-hebrew ttd-mono">' + m.hebrewIndex + '</span></td>' +
            '<td class="ttd-mono">' + m.sweBenchPct + '%</td>' +
            '<td class="ttd-mono">' + m.mathGpqaPct + '%</td>' +
            '<td class="ttd-mono">' + m.agentToolPct + '%</td>' +
            '<td class="ttd-mono">' + m.speedTps + ' tok/s</td>' +
            '<td class="ttd-mono"><a href="' + calcBase + escHtml(m.slug) + '" style="color:#38bdf8;text-decoration:none;">$' + m.blendedUsdPer1M + '</a></td>' +
          '</tr>'
        );
      }).join('');
    }
  }

  document.querySelectorAll('[data-bench-sort]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.sortBy = btn.getAttribute('data-bench-sort') || 'hebrew';
      document.querySelectorAll('[data-bench-sort]').forEach(function (b) {
        var act = b === btn;
        b.classList.toggle('active', act);
        b.setAttribute('aria-pressed', act ? 'true' : 'false');
      });
      render();
    });
  });

  if (elOpenCheck) {
    elOpenCheck.addEventListener('change', function () {
      state.openOnly = !!elOpenCheck.checked;
      render();
    });
  }

  render();
})();
