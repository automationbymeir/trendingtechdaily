// public/js/ai-status.js
// Client-side interactivity for Live AI & Developer Infrastructure Status Radar (/status & /he/status):
// - Category filtering (All, Frontier LLMs, AI Coding IDEs, Cloud & Edge Infra)
// - Privacy-safe 1-click community issue reporting (POST /status/report)
// - Live JSON refresh & relative "checked X seconds ago" ticker.

(function () {
  'use strict';

  var root = document.getElementById('ai-status-app');
  if (!root) return;

  var lang = root.getAttribute('data-lang') === 'he' ? 'he' : 'en';
  var checkedAtIso = root.getAttribute('data-checked-at') || new Date().toISOString();
  var reportEndpoint = lang === 'he' ? '/he/status/report' : '/status/report';
  var jsonEndpoint = (lang === 'he' ? '/he/status' : '/status') + '?format=json';

  // Relative timestamp updater
  var tickerEl = document.getElementById('status-relative-time');
  function updateRelativeTicker() {
    if (!tickerEl) return;
    var diffSec = Math.max(1, Math.floor((Date.now() - new Date(checkedAtIso).getTime()) / 1000));
    if (diffSec < 60) {
      tickerEl.textContent = lang === 'he'
        ? ('נבדק לפני ' + diffSec + ' שניות')
        : ('Checked ' + diffSec + 's ago');
    } else {
      var mins = Math.floor(diffSec / 60);
      tickerEl.textContent = lang === 'he'
        ? ('נבדק לפני ' + mins + ' דקות')
        : ('Checked ' + mins + 'm ago');
    }
  }
  updateRelativeTicker();
  setInterval(updateRelativeTicker, 15000);

  // Category filter buttons
  var filterBtns = document.querySelectorAll('[data-status-filter]');
  var cards = document.querySelectorAll('[data-service-card]');

  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var cat = btn.getAttribute('data-status-filter') || 'all';
      filterBtns.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      cards.forEach(function (card) {
        var c = card.getAttribute('data-category') || '';
        if (cat === 'all' || c === cat) {
          card.style.display = '';
        } else {
          card.style.display = 'none';
        }
      });
    });
  });

  // 1-click community outage reporting
  document.querySelectorAll('[data-report-slug]').forEach(function (btn) {
    var slug = btn.getAttribute('data-report-slug');
    var storageKey = 'ttd_reported_' + slug;
    try {
      var prevTs = Number(sessionStorage.getItem(storageKey) || '0');
      if (prevTs && (Date.now() - prevTs) < 20 * 60 * 1000) {
        btn.disabled = true;
        btn.textContent = lang === 'he' ? '✓ הדיווח נקלט' : '✓ Report Logged';
      }
    } catch (_e) {}

    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      var origText = btn.textContent;
      btn.textContent = lang === 'he' ? 'שולח...' : 'Sending...';

      fetch(reportEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: slug })
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data && data.ok) {
            btn.textContent = lang === 'he' ? '✓ תודה, הדיווח נרשם' : '✓ Issue Reported';
            var countEl = document.querySelector('[data-report-count="' + slug + '"]');
            if (countEl && typeof data.communityReportsLastHour === 'number') {
              countEl.textContent = String(data.communityReportsLastHour);
            }
            try { sessionStorage.setItem(storageKey, String(Date.now())); } catch (_e) {}
          } else {
            btn.disabled = false;
            btn.textContent = origText;
          }
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = origText;
        });
    });
  });

  // Live refresh button
  var refreshBtn = document.getElementById('status-refresh-btn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', function () {
      refreshBtn.disabled = true;
      var orig = refreshBtn.textContent;
      refreshBtn.textContent = lang === 'he' ? 'מרענן...' : 'Checking...';
      fetch(jsonEndpoint, { headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (snap) {
          if (snap && snap.checkedAt) {
            checkedAtIso = snap.checkedAt;
            updateRelativeTicker();
            if (Array.isArray(snap.services)) {
              snap.services.forEach(function (svc) {
                var latEl = document.querySelector('[data-latency-slug="' + svc.slug + '"]');
                if (latEl && svc.latencyMs) latEl.textContent = svc.latencyMs + ' ms';
                var cntEl = document.querySelector('[data-report-count="' + svc.slug + '"]');
                if (cntEl && typeof svc.communityReportsLastHour === 'number') {
                  cntEl.textContent = String(svc.communityReportsLastHour);
                }
              });
            }
          }
        })
        .catch(function () {})
        .finally(function () {
          setTimeout(function () {
            refreshBtn.disabled = false;
            refreshBtn.textContent = orig;
          }, 800);
        });
    });
  }
})();
