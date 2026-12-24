// functions/http/toolPageChrome.js
// Shared Google Consent Mode v2 <head>, bilingual SEO tags, and unified nav-loader
// chrome for TrendingTech Daily interactive SEO & GEO hubs.

'use strict';

const BASE_URL = 'https://www.trendingtechdaily.com';
const ASSET_VER = '20261215_1';

function esc(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const GTM_HEAD = `<!-- Google Consent Mode v2 (Advanced Region-Aware) + Clean GA4 Bot Shield + AdSense Consent Gate -->
  <script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  (function(w,d,s){
    var n = w.navigator || {}, ua = n.userAgent || '';
    var gpc = !!(n.globalPrivacyControl);
    var c = '', ts = 0;
    try {
      c = localStorage.getItem('cookie_consent') || '';
      ts = parseInt(localStorage.getItem('cookie_consent_ts') || '0', 10);
      if (ts && (Date.now() - ts) > 15552000000) { c = ''; }
    } catch(e){}
    var isBot = !!(
      n.webdriver || w._phantom || w.__nightmare || w.callPhantom || w.Cypress || w.__playwright || w.domAutomation ||
      /bot|crawl|spider|slurp|headless|phantom|puppeteer|playwright|selenium|cypress|lighthouse|pagespeed|ptst|gtmetrix|pingdom|uptimerobot|statuscake|datadog|newrelic|bytespider|gptbot|claudebot|anthropic-ai|perplexity|ccbot|amazonbot|facebookexternalhit|facebot|twitterbot|telegrambot|discordbot|slackbot|linkedinbot|applebot|ahrefs|semrush|mj12bot|dotbot|petalbot|yandex|baiduspider|sogou|python|curl|wget|axios|go-http|java\\/|okhttp|scrapy|node-fetch|undici|^whatsapp\\//i.test(ua) ||
      (w.screen && (w.screen.width === 0 || w.screen.height === 0)) ||
      /^\\/admin(\\/|$)/i.test((w.location && w.location.pathname) || '')
    );
    var grantedAll = (c === 'all' && !gpc);
    var rejected = (c === 'necessary');
    gtag('consent', 'default', {
      ad_storage: grantedAll ? 'granted' : 'denied',
      analytics_storage: grantedAll ? 'granted' : 'denied',
      ad_user_data: grantedAll ? 'granted' : 'denied',
      ad_personalization: grantedAll ? 'granted' : 'denied',
      region: ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT','LV','LI','LT','LU','MT','NL','NO','PL','PT','RO','SK','SI','ES','SE','GB','CH'],
      wait_for_update: 500
    });
    gtag('consent', 'default', {
      ad_storage: grantedAll ? 'granted' : 'denied',
      analytics_storage: (rejected || gpc) ? 'denied' : 'granted',
      ad_user_data: grantedAll ? 'granted' : 'denied',
      ad_personalization: grantedAll ? 'granted' : 'denied',
      wait_for_update: 500
    });
    gtag('set', 'ads_data_redaction', !grantedAll);
    gtag('set', 'url_passthrough', false);

    function loadGa4() {
      // Human-signal gate: only load GA4 after real interaction or 2.5s of visible dwell (drops 0s headless bots)
      if (isBot || w.__ga4Loaded || w.__ga4Pending) return;
      w.__ga4Pending = true;
      var evs = ['pointermove','scroll','keydown','touchstart','click'];
      var go = function() {
        if (w.__ga4Loaded) return;
        evs.forEach(function(e){ w.removeEventListener(e, go, true); });
        loadGa4Now();
      };
      evs.forEach(function(e){ w.addEventListener(e, go, { capture: true, passive: true, once: true }); });
      setTimeout(function() {
        if (d.visibilityState === 'visible') { go(); }
        else { d.addEventListener('visibilitychange', function(){ if (d.visibilityState === 'visible') go(); }, { once: true }); }
      }, 2500);
    }
    function loadGa4Now() {
      if (isBot || w.__ga4Loaded) return;
      w.__ga4Loaded = true;
      gtag('js', new Date());
      gtag('config', 'G-5VF5QF9ZCJ', { anonymize_ip: true });
      var g = d.createElement(s);
      g.async = true;
      g.src = 'https://www.googletagmanager.com/gtag/js?id=G-5VF5QF9ZCJ';
      var f = d.getElementsByTagName(s)[0];
      if (f && f.parentNode) f.parentNode.insertBefore(g, f);
      else d.head.appendChild(g);
      if (!w.__clarityLoaded && !gpc && c !== 'necessary') {
        w.__clarityLoaded = true;
        w.clarity = w.clarity || function(){(w.clarity.q=w.clarity.q||[]).push(arguments);};
        var cl = d.createElement(s); cl.async = true;
        cl.src = 'https://www.clarity.ms/tag/sxa3i2w5n3';
        if (f && f.parentNode) f.parentNode.insertBefore(cl, f);
        else d.head.appendChild(cl);
      }
    }

    w.__ttdLoadConsentedTags = function() {
      var curGpc = !!((w.navigator || {}).globalPrivacyControl);
      var curC = '';
      try { curC = localStorage.getItem('cookie_consent') || ''; } catch(e){}
      if (curC !== 'all' || curGpc || isBot) return;
      gtag('set', 'ads_data_redaction', false);
      gtag('consent', 'update', {
        ad_storage: 'granted',
        analytics_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted'
      });
      loadGa4();
    };

    if (!isBot) {
      if (d.visibilityState === 'prerender') {
        d.addEventListener('visibilitychange', function() {
          if (d.visibilityState === 'visible') {
            loadGa4();
            if (grantedAll) w.__ttdLoadConsentedTags();
          }
        }, { once: true });
      } else {
        loadGa4();
        if (grantedAll) w.__ttdLoadConsentedTags();
      }
    }
  })(window, document, 'script');
  </script>`;

function renderToolPageShell({
  isHe,
  title,
  description,
  enPath,
  hePath,
  jsonLd,
  mainInnerHtml,
  extraFooterScripts = '',
  isEmbed = false,
}) {
  const canonicalPath = isHe ? hePath : enPath;
  const canonicalUrl = `${BASE_URL}${canonicalPath}`;
  const stylesheet = isHe ? `/he/styles.css?v=${ASSET_VER}` : `/styles.css?v=${ASSET_VER}`;
  const footerHtml = isEmbed
    ? `<div style="text-align:center;font-size:0.8rem;color:#9ca7ba;padding:0.75rem 0;">
        ${isHe ? 'מופעל על ידי' : 'Powered by'} <a href="${canonicalUrl}" target="_blank" rel="noopener" style="color:#38bdf8;">TrendingTech Daily</a>
      </div>`
    : `<div id="footer-placeholder"></div>
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js" defer></script>
  <script src="/js/config.js?v=20260829_v15" defer></script>
  <script src="/js/app-base.js?v=2" defer></script>
  <script src="/js/category-helper.js" defer></script>
  <script src="/js/auth.js" defer></script>
  <script src="/js/nav-loader.js?v=${ASSET_VER}" defer></script>
  <script src="/js/cookie-consent.js?v=${ASSET_VER}" defer></script>
  <script src="/js/webmcp.js?v=${ASSET_VER}" defer></script>`;

  return `<!DOCTYPE html>
<html lang="${isHe ? 'he' : 'en'}" dir="${isHe ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${canonicalUrl}">
  <link rel="alternate" hreflang="en" href="${BASE_URL}${enPath}">
  <link rel="alternate" hreflang="he" href="${BASE_URL}${hePath}">
  <link rel="alternate" hreflang="x-default" href="${BASE_URL}${enPath}">
  <link rel="alternate" type="text/markdown" href="${BASE_URL}${canonicalPath}.md">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:site_name" content="TrendingTech Daily">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  ${GTM_HEAD}
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-functions-compat.js" defer></script>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet"/>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.0/font/bootstrap-icons.css" rel="stylesheet"/>
  ${isHe ? '<link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;600;700;900&display=swap" rel="stylesheet">' : ''}
  <link rel="stylesheet" href="${stylesheet}">
  <link rel="stylesheet" href="/css/cookie-consent.css?v=${ASSET_VER}">
  <link rel="stylesheet" href="/css/tools-hub.css?v=${ASSET_VER}">
  <style id="ttd-ad-card-shield">a .google-auto-placed,button .google-auto-placed,.card .google-auto-placed,[class*="-card"] .google-auto-placed,[class*="_card"] .google-auto-placed,.ttd-faq-list .google-auto-placed,.ttd-faq-item .google-auto-placed,figure .google-auto-placed,table .google-auto-placed{display:none!important;}</style>
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
</head>
<body class="${isEmbed ? 'ttd-tool-embed-body' : 'dark-theme'}">
  ${isEmbed ? '' : '<div id="navbar-placeholder"></div>'}
  <main id="main-content" class="ttd-tool-shell">
    ${mainInnerHtml}
  </main>
  ${extraFooterScripts}
  ${footerHtml}
</body>
</html>`;
}

module.exports = {
  BASE_URL,
  ASSET_VER,
  esc,
  renderToolPageShell,
};
