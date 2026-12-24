// functions/http/comparisons.js
// SSR for "X vs Y" comparison pages — English (/compare/<slug>) and Hebrew
// (/he/compare/<slug>) plus their index pages. Emits canonical, hreflang,
// OpenGraph, FAQPage + Article JSON-LD so Googlebot indexes them instantly.
//
// Chrome (navbar, footer, fonts, sidebar) matches the rest of the site:
//   • EN → uses /nav.html loader (nav-loader.js) + /footer.html placeholder,
//     Playfair Display / Source Serif, /styles.css, article-page sidebar.
//   • HE → uses /he/nav.html loader (he-app.js) + inline Hebrew footer,
//     Heebo font, /he/styles.css, Hebrew sidebar.

const { db, logger } = require('../config');

const BASE_URL = 'https://www.trendingtechdaily.com';

function esc(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function isValidSlug(s) { return typeof s === 'string' && /^[a-z0-9-]+$/i.test(s) && s.length >= 2 && s.length <= 100; }

// ── Google Consent Mode v2 + Prior Consent Blocking (GTM & AdSense) + GPC ──────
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
      if (!w.__adsenseLoaded) {
        w.__adsenseLoaded = true;
        var a = d.createElement(s);
        a.async = true;
        a.crossOrigin = 'anonymous';
        a.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8142734137865758';
        a.onload = function() {
          try {
            var slots = d.querySelectorAll('.adsbygoogle:not([data-adsbygoogle-status])');
            slots.forEach(function() { (w.adsbygoogle = w.adsbygoogle || []).push({}); });
          } catch(e){}
        };
        d.head.appendChild(a);
      }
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
const GTM_NOSCRIPT = ``;

// ── English chrome (matches routing.js) ────────────────────────────────────────
const EN_HEAD_ASSETS = `
  ${GTM_HEAD}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="preconnect" href="https://images.unsplash.com" crossorigin>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-functions-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-storage-compat.js" defer></script>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.0/font/bootstrap-icons.css" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900&family=Source+Serif+Pro:wght@400;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css?v=20261215_1">
  <link rel="stylesheet" href="/css/cookie-consent.css">
  <style id="ttd-ad-card-shield">a .google-auto-placed,button .google-auto-placed,.card .google-auto-placed,[class*="-card"] .google-auto-placed,[class*="_card"] .google-auto-placed,.comparison-faq .google-auto-placed,.accordion-item .google-auto-placed,figure .google-auto-placed,table .google-auto-placed{display:none!important;}</style>
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">`;

const EN_FOOTER_SCRIPTS = `
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js" defer></script>
  <script src="/js/config.js?v=20261207_1" defer></script>
  <script src="/js/app-base.js?v=20261207_1" defer></script>
  <script src="/js/category-helper.js" defer></script>
  <script src="/js/auth.js?v=20261207_1" defer></script>
  <script src="/js/nav-loader.js?v=20261215_1" defer></script>
  <script src="/js/cookie-consent.js" defer></script>`;

const EN_SIDEBAR_HTML = `
  <aside class="col-lg-4">
    <div class="sidebar-section mb-4">
      <h4>Trending Articles</h4>
      <ul class="trending-topics-list" id="trending-articles-list">
        <li class="text-muted small">Loading...</li>
      </ul>
    </div>
    <div class="sidebar-section mb-4">
      <h4>Categories</h4>
      <ul class="trending-topics-list" id="categories-list">
        <li class="text-muted small">Loading...</li>
      </ul>
    </div>
    <div class="sidebar-section automation-banner mb-4 p-3 rounded" style="background:var(--bg-surface-elevated); border:1px solid var(--border-color);">
      <span class="badge badge-ai mb-2">Sponsored · By Our Publisher</span>
      <a href="https://www.automationbymeir.com/" target="_blank" rel="noopener sponsored" class="automation-banner-link" style="text-decoration:none; color:inherit; display:block;">
        <h4 class="mb-2">Automation by Meir</h4>
        <p class="small mb-0">Transform your business with custom automation</p>
      </a>
    </div>
  </aside>`;

// ── Hebrew chrome (matches hebrew-routing.js) ──────────────────────────────────
const HE_HEAD_ASSETS = `
  ${GTM_HEAD}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="preconnect" href="https://images.unsplash.com" crossorigin>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js" defer></script>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet"/>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.0/font/bootstrap-icons.css" rel="stylesheet"/>
  <link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;600;700;900&family=Orbitron:wght@900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/he/styles.css?v=20261215_1">
  <link rel="stylesheet" href="/css/cookie-consent.css">
  <style id="ttd-ad-card-shield">a .google-auto-placed,button .google-auto-placed,.card .google-auto-placed,[class*="-card"] .google-auto-placed,[class*="_card"] .google-auto-placed,.comparison-faq .google-auto-placed,.accordion-item .google-auto-placed,figure .google-auto-placed,table .google-auto-placed{display:none!important;}</style>
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">`;

const HE_FOOTER_HTML = `
  <footer class="footer" dir="rtl" lang="he">
    <div class="container">
      <div class="row">
        <div class="col-md-4 mb-4 mb-md-0">
          <h5>TrendingTech Daily</h5>
          <p class="small" style="color:#aaa;">הישארו מעודכנים עם חדשות הטכנולוגיה האחרונות בעברית · מופעל על ידי Automation by Meir.</p>
        </div>
        <div class="col-md-4 mb-4 mb-md-0">
          <h5>קישורים ומשפטי</h5>
          <ul class="footer-links">
            <li><a href="/he">ראשי</a></li>
            <li><a href="/he/compare">השוואות</a></li>
            <li><a href="/he/about">אודות ומדיניות AI</a></li>
            <li><a href="/he/contact">יצירת קשר והסרת תוכן</a></li>
            <li><a href="/he/privacy">פרטיות ואי-מכירת מידע</a></li>
            <li><a href="/he/terms">תנאי שימוש וזכויות יוצרים</a></li>
            <li><a href="/he/accessibility">הצהרת נגישות</a></li>
            <li><a href="#cookie-settings" onclick="window.openCookieSettings && window.openCookieSettings(); return false;">הגדרות עוגיות</a></li>
          </ul>
        </div>
        <div class="col-md-4">
          <h5>שפה</h5>
          <p class="small" style="color:#aaa;"><a href="/" style="color:#FFC107;">🌐 English Version</a></p>
        </div>
      </div>
      <div class="copyright"><p style="margin:0;">© 2026 TrendingTech Daily. כל הזכויות שמורות.</p></div>
    </div>
  </footer>
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js" defer></script>
  <script src="/he/js/he-app.js?v=20261215_1" defer></script>
  <script src="/he/js/he-cookie-consent.js" defer></script>`;

const HE_SIDEBAR_HTML = `
  <aside class="col-lg-4">
    <div class="sidebar-section mb-4">
      <h4>קטגוריות</h4>
      <ul class="trending-topics-list" id="categories-list">
        <li><a href="/he/ai">בינה מלאכותית <span class="badge bg-primary rounded-pill">→</span></a></li>
        <li><a href="/he/tech">טכנולוגיה <span class="badge bg-primary rounded-pill">→</span></a></li>
        <li><a href="/he/startups">סטארטאפים <span class="badge bg-primary rounded-pill">→</span></a></li>
        <li><a href="/he/gadgets">גאדג'טים <span class="badge bg-primary rounded-pill">→</span></a></li>
        <li><a href="/he/cybersecurity">סייבר ואבטחה <span class="badge bg-primary rounded-pill">→</span></a></li>
        <li><a href="/he/crypto">קריפטו <span class="badge bg-primary rounded-pill">→</span></a></li>
        <li><a href="/he/compare">השוואות <span class="badge bg-primary rounded-pill">→</span></a></li>
      </ul>
    </div>
    <div class="sidebar-section automation-banner mb-4 p-3 rounded" style="background:var(--bg-surface-elevated); border:1px solid var(--border-color);">
      <span class="badge badge-ai mb-2">בחסות · מבית המוציא לאור</span>
      <a href="https://www.automationbymeir.com/" target="_blank" rel="noopener sponsored" style="text-decoration:none;color:inherit;display:block;">
        <h4 class="mb-2" style="color:var(--text-main);">Automation by Meir</h4>
        <p class="small mb-0" style="color:var(--text-secondary);">שדרגו את העסק שלכם עם אוטומציה מותאמת אישית</p>
      </a>
    </div>
  </aside>`;

// ── Shared content helpers ─────────────────────────────────────────────────────
function renderSpecTable(specRows, aLabel, bLabel, isHebrew) {
  if (!Array.isArray(specRows) || specRows.length === 0) return '';
  const t = (en, he) => isHebrew ? he : en;
  return `<section class="comparison-specs mt-5">
    <h2 class="section-title">${t('Side-by-side specifications', 'מפרט השוואתי')}</h2>
    <div class="table-responsive">
      <table class="table table-bordered table-hover align-middle">
        <thead class="table-light">
          <tr>
            <th style="width:30%">${t('Feature', 'תכונה')}</th>
            <th>${esc(aLabel)}</th>
            <th>${esc(bLabel)}</th>
          </tr>
        </thead>
        <tbody>
          ${specRows.map(r => `<tr><th scope="row">${esc(r.label)}</th><td>${esc(r.a)}</td><td>${esc(r.b)}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>`;
}

function renderProsCons(label, items, variant) {
  if (!Array.isArray(items) || items.length === 0) return '';
  return `<div class="list-group list-group-flush">
    <div class="list-group-item fw-bold text-${variant === 'pro' ? 'success' : 'danger'}">
      <i class="bi bi-${variant === 'pro' ? 'check-circle-fill' : 'x-circle-fill'} me-2"></i>${esc(label)}
    </div>
    ${items.map(x => `<div class="list-group-item small">${esc(x)}</div>`).join('')}
  </div>`;
}

function renderItemCard(name, summary, pros, cons, isHebrew) {
  const t = (en, he) => isHebrew ? he : en;
  return `<div class="col-md-6">
    <div class="card shadow-sm h-100">
      <div class="card-body">
        <h3 class="h4 card-title">${esc(name)}</h3>
        ${summary ? `<p class="text-muted">${esc(summary)}</p>` : ''}
        ${renderProsCons(t('Pros', 'יתרונות'), pros, 'pro')}
        <div class="mt-2"></div>
        ${renderProsCons(t('Cons', 'חסרונות'), cons, 'con')}
      </div>
    </div>
  </div>`;
}

function renderFaqBlock(faqs, isHebrew) {
  if (!Array.isArray(faqs) || faqs.length === 0) return { html: '', jsonLd: null };
  const valid = faqs.filter(f => f && f.question && f.answer).slice(0, 20);
  if (!valid.length) return { html: '', jsonLd: null };
  const t = (en, he) => isHebrew ? he : en;
  const html = `<section class="comparison-faq mt-5" aria-label="${t('Frequently Asked Questions', 'שאלות נפוצות')}">
    <h2 class="section-title">${t('Frequently Asked Questions', 'שאלות נפוצות')}</h2>
    <div class="accordion" id="cmpFaq">
      ${valid.map((f, i) => `
        <div class="accordion-item">
          <h3 class="accordion-header">
            <button class="accordion-button ${i === 0 ? '' : 'collapsed'}" type="button" data-bs-toggle="collapse" data-bs-target="#cmpfaq-${i}" aria-expanded="${i === 0 ? 'true' : 'false'}">
              ${esc(f.question)}
            </button>
          </h3>
          <div id="cmpfaq-${i}" class="accordion-collapse collapse ${i === 0 ? 'show' : ''}" data-bs-parent="#cmpFaq">
            <div class="accordion-body">${esc(f.answer)}</div>
          </div>
        </div>`).join('')}
    </div>
  </section>`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    'mainEntity': valid.map(f => ({
      '@type': 'Question', 'name': f.question,
      'acceptedAnswer': { '@type': 'Answer', 'text': f.answer },
    })),
  };
  return { html, jsonLd };
}

// ── Detail page builder ────────────────────────────────────────────────────────
function buildComparisonPage(doc, isHebrew, canonicalUrl, alternateUrl) {
  const lang = isHebrew ? 'he' : 'en';
  const dir = isHebrew ? 'rtl' : 'ltr';
  const rawBaseTitle = String(doc.title || `${doc.itemA} vs ${doc.itemB}`).trim();
  const title = esc(rawBaseTitle);
  const hasYear = /\b202[5-9]\b/.test(rawBaseTitle);
  const hasHook = /specs|verdict|benchmark|מפרט|השוואה|הכרעה/i.test(rawBaseTitle);
  let rawSeoTitle = rawBaseTitle;
  if (!hasHook) {
    const yearTag = hasYear ? '' : ' (2026)';
    rawSeoTitle = isHebrew
      ? `${rawBaseTitle}${yearTag} — השוואת מפרט, ביצועים והכרעה`
      : (rawBaseTitle.length <= 46
          ? `${rawBaseTitle}${yearTag}: Specs, Benchmarks & Verdict`
          : `${rawBaseTitle}${yearTag} — Specs & Verdict`);
  }
  const seoTitle = esc(rawSeoTitle);
  const rawDesc = String(doc.metaDescription || '').trim();
  const enrichedDesc = rawDesc.length >= 85
    ? rawDesc
    : (isHebrew
        ? `${doc.itemA} מול ${doc.itemB} (2026): טבלת מפרט מלאה זה לצד זה, יתרונות וחסרונות, מבחני ביצועים ושורה תחתונה ברורה — במי כדאי לבחור?`
        : `${doc.itemA} vs ${doc.itemB} (2026): Full side-by-side specs table, benchmark differences, pros & cons, and our clear engineering verdict.`);
  const desc = esc(enrichedDesc);
  const image = esc(doc.featuredImage || '');
  const t = (en, he) => isHebrew ? he : en;

  const hreflangLinks = `
    <link rel="alternate" hreflang="en" href="${esc(lang === 'en' ? canonicalUrl : alternateUrl || canonicalUrl)}" />
    <link rel="alternate" hreflang="he" href="${esc(lang === 'he' ? canonicalUrl : alternateUrl || canonicalUrl)}" />
    <link rel="alternate" hreflang="x-default" href="${esc(lang === 'en' ? canonicalUrl : alternateUrl || canonicalUrl)}" />`;

  const { html: faqHtml, jsonLd: faqLd } = renderFaqBlock(doc.faqs, isHebrew);

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    'headline': doc.title,
    'description': doc.metaDescription,
    'image': image ? [image] : undefined,
    'inLanguage': lang,
    'mainEntityOfPage': canonicalUrl,
    'author': { '@type': 'Organization', 'name': 'TrendingTech Daily' },
    'publisher': {
      '@type': 'Organization',
      'name': 'TrendingTech Daily',
      'logo': { '@type': 'ImageObject', 'url': `${BASE_URL}/img/logo.png` },
    },
    'datePublished': doc.createdAt && doc.createdAt.toDate ? doc.createdAt.toDate().toISOString() : new Date().toISOString(),
    'dateModified': doc.updatedAt && doc.updatedAt.toDate ? doc.updatedAt.toDate().toISOString() : new Date().toISOString(),
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': [
      {
        '@type': 'ListItem',
        'position': 1,
        'name': isHebrew ? 'ראשי' : 'Home',
        'item': isHebrew ? `${BASE_URL}/he` : `${BASE_URL}/`,
      },
      {
        '@type': 'ListItem',
        'position': 2,
        'name': isHebrew ? 'השוואות' : 'Comparisons',
        'item': isHebrew ? `${BASE_URL}/he/compare` : `${BASE_URL}/compare`,
      },
      {
        '@type': 'ListItem',
        'position': 3,
        'name': `${doc.itemA} vs ${doc.itemB}`,
        'item': canonicalUrl,
      },
    ],
  };

  const heroImg = image ? `<img src="${image}" alt="${esc(doc.imageAltText || title)}" fetchpriority="high" decoding="async" class="img-fluid rounded mb-3" style="max-height:420px;width:100%;object-fit:cover;">` : '';

  const HEAD_ASSETS = isHebrew ? HE_HEAD_ASSETS : EN_HEAD_ASSETS;
  const SIDEBAR = isHebrew ? HE_SIDEBAR_HTML : EN_SIDEBAR_HTML;
  const FOOTER_BLOCK = isHebrew ? HE_FOOTER_HTML : `<div id="footer-placeholder"></div>${EN_FOOTER_SCRIPTS}`;

  const articleBody = `
    <nav aria-label="breadcrumb" class="mb-3">
      <ol class="breadcrumb">
        <li class="breadcrumb-item"><a href="${isHebrew ? '/he/' : '/'}">${t('Home', 'ראשי')}</a></li>
        <li class="breadcrumb-item"><a href="${isHebrew ? '/he/compare' : '/compare'}">${t('Comparisons', 'השוואות')}</a></li>
        <li class="breadcrumb-item active" aria-current="page">${esc(doc.itemA)} vs ${esc(doc.itemB)}</li>
      </ol>
    </nav>

    <article class="article-content comparison-article">
      <header class="mb-4">
        <div class="d-flex align-items-center gap-2 flex-wrap mb-2 small text-muted" style="font-family:var(--font-mono);">
          <span>${t('By TrendingTech Editorial Desk', 'מאת דסק המערכת TrendingTech')}</span>
          <span>·</span>
          <a href="${isHebrew ? '/he/about#ai-transparency' : '/about#ai-transparency'}" class="text-muted text-decoration-underline">${t('AI-Assisted Editorial Dispatch', 'סינתזה מערכתית בסיוע AI')}</a>
        </div>
        <h1 class="mb-3">${title}</h1>
        <div class="d-flex align-items-center gap-2 mb-3 p-2 rounded flex-wrap" style="background:var(--bg-surface-elevated, rgba(255,255,255,0.04)); border:1px solid var(--border-color, rgba(255,255,255,0.12));">
          <span class="small fw-bold px-2" style="font-family:var(--font-mono); font-size:0.75rem; color:var(--text-muted, #94a3b8);">${t('SHARE:', 'שיתוף:')}</span>
          <a href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${rawBaseTitle} — ${canonicalUrl}`)}" target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp" class="btn btn-sm btn-outline-success d-inline-flex align-items-center gap-1" style="font-size:0.78rem;">
            <i class="bi bi-whatsapp" aria-hidden="true"></i> <span>WhatsApp</span>
          </a>
          <a href="https://twitter.com/intent/tweet?text=${encodeURIComponent(rawBaseTitle)}&url=${encodeURIComponent(canonicalUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Share on X" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" style="font-size:0.78rem;">
            <i class="bi bi-twitter-x" aria-hidden="true"></i> <span>X</span>
          </a>
          <a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(canonicalUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" style="font-size:0.78rem;">
            <i class="bi bi-linkedin" aria-hidden="true"></i> <span>LinkedIn</span>
          </a>
          <button type="button" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 ms-auto" style="font-size:0.78rem;" onclick="navigator.clipboard && navigator.clipboard.writeText('${esc(canonicalUrl)}').then(() => { this.querySelector('span').textContent = '${t('Copied!', 'הועתק!')}'; });">
            <i class="bi bi-link-45deg" aria-hidden="true"></i> <span>${t('Copy Link', 'העתק קישור')}</span>
          </button>
        </div>
        ${heroImg}
        <p class="lead">${esc(doc.introduction)}</p>
      </header>

      <p class="small text-muted border-top pt-2 mt-2">${t(
        'All third-party product names and logos are trademarks of their respective owners; TrendingTech Daily is not affiliated with or endorsed by listed vendors.',
        'כל שמות המוצרים והלוגואים של צדדים שלישיים הם סימנים מסחריים של בעליהם בהתאמה; TrendingTech Daily אינו קשור לספקים המופיעים ואינו נתמך על ידם.'
      )}</p>

      <div class="row g-4 mb-4">
        ${renderItemCard(doc.itemA, doc.itemASummary, doc.prosA, doc.consA, isHebrew)}
        ${renderItemCard(doc.itemB, doc.itemBSummary, doc.prosB, doc.consB, isHebrew)}
      </div>

      ${renderSpecTable(doc.specRows, doc.itemA, doc.itemB, isHebrew)}

      <section class="comparison-verdict mt-5">
        <h2 class="section-title">${t('The Verdict', 'השורה התחתונה')}</h2>
        <div class="alert alert-primary"><p class="mb-0 fs-5">${esc(doc.verdict)}</p></div>
      </section>

      ${faqHtml}

      <section class="mt-5 pt-4 border-top" aria-label="${t('Interactive AI & Hardware Tools', 'כלים ומחשבונים אינטראקטיביים')}">
        <h2 class="h5 fw-bold mb-3">${t('Explore Live Benchmarks & Hardware Calculators', 'בדקו גם במחשבונים ובמדדי הביצועים החיים')}</h2>
        <div class="d-flex flex-wrap gap-2">
          <a href="${isHebrew ? '/he/benchmarks' : '/benchmarks'}" class="btn btn-sm btn-outline-secondary">${t('LLM Benchmarks Index →', 'טבלת ביצועי מודלי AI ←')}</a>
          <a href="${isHebrew ? '/he/tools/llm-pricing-calculator' : '/tools/llm-pricing-calculator'}" class="btn btn-sm btn-outline-secondary">${t('LLM API Cost Calculator →', 'מחשבון עלויות LLM API ←')}</a>
          <a href="${isHebrew ? '/he/tools/vram-calculator' : '/tools/vram-calculator'}" class="btn btn-sm btn-outline-secondary">${t('Local LLM & GPU VRAM Simulator →', 'סימולטור חומרה ו-VRAM ←')}</a>
          <a href="${isHebrew ? '/he/status' : '/status'}" class="btn btn-sm btn-outline-secondary">${t('Live AI Status Radar →', 'רדאר תקינות שרתי AI ←')}</a>
        </div>
      </section>
    </article>

    <div class="mt-4 mb-5">
      <a href="${isHebrew ? '/he/compare' : '/compare'}" class="btn btn-outline-primary">
        <i class="bi bi-${isHebrew ? 'arrow-right' : 'arrow-left'} me-1"></i>${t('Back to all comparisons', 'חזרה לכל ההשוואות')}
      </a>
    </div>
  `;

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${seoTitle} | TrendingTech Daily</title>
<meta name="description" content="${desc}"/>
<link rel="canonical" href="${esc(canonicalUrl)}"/>
${hreflangLinks}
<meta property="og:type" content="article"/>
<meta property="og:title" content="${seoTitle}"/>
<meta property="og:description" content="${desc}"/>
<meta property="og:url" content="${esc(canonicalUrl)}"/>
<meta property="og:site_name" content="TrendingTech Daily"/>
${image ? `<meta property="og:image" content="${image}"/>` : ''}
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${seoTitle}"/>
<meta name="twitter:description" content="${desc}"/>
${image ? `<meta name="twitter:image" content="${image}"/>` : ''}
${HEAD_ASSETS}
<script type="application/ld+json">${JSON.stringify(articleSchema)}</script>
<script type="application/ld+json">${JSON.stringify(breadcrumbSchema)}</script>
${faqLd ? `<script type="application/ld+json">${JSON.stringify(faqLd)}</script>` : ''}
<style>
  .comparison-article .section-title { font-weight: 700; margin-top: 1.5rem; }
  .comparison-article .table thead th { background: rgba(99,102,241,0.12); }
</style>
</head>
<body>
<a href="#main-content" class="skip-to-content">${t('Skip to main content', 'דלג לתוכן המרכזי')}</a>
${GTM_NOSCRIPT}
<div id="navbar-placeholder"></div>
<main id="main-content" class="container mt-4 mb-5">
  <div class="row">
    <div class="col-lg-8">
      ${articleBody}
    </div>
    ${SIDEBAR}
  </div>
</main>
${FOOTER_BLOCK}
</body></html>`;
}

// ── Index page builder ────────────────────────────────────────────────────────
function buildIndexPage(docs, isHebrew, canonicalUrl) {
  const lang = isHebrew ? 'he' : 'en';
  const dir = isHebrew ? 'rtl' : 'ltr';
  const t = (en, he) => isHebrew ? he : en;
  const title = t('Tech Comparisons — TrendingTech Daily', 'השוואות טכנולוגיה — TrendingTech Daily');
  const desc = t('Side-by-side comparisons of the latest phones, AI models, laptops and tech products.', 'השוואות בין מוצרי הטכנולוגיה הכי חמים: סמארטפונים, מודלי בינה מלאכותית, מחשבים ועוד.');

  const altBase = isHebrew ? `${BASE_URL}/compare` : `${BASE_URL}/he/compare`;
  const hreflangLinks = `
    <link rel="alternate" hreflang="en" href="${esc(isHebrew ? altBase : canonicalUrl)}" />
    <link rel="alternate" hreflang="he" href="${esc(isHebrew ? canonicalUrl : altBase)}" />
    <link rel="alternate" hreflang="x-default" href="${esc(isHebrew ? altBase : canonicalUrl)}" />`;

  const cards = docs.map(d => {
    const href = isHebrew ? `/he/compare/${d.slug}` : `/compare/${d.slug}`;
    return `<div class="col-md-6 col-lg-4 mb-4">
      <a href="${href}" class="card h-100 text-decoration-none text-reset shadow-sm">
        ${d.featuredImage ? `<img src="${esc(d.featuredImage)}" class="card-img-top" alt="${esc(d.imageAltText || d.title)}" style="aspect-ratio:16/9;object-fit:cover;" loading="lazy">` : ''}
        <div class="card-body">
          <h3 class="h5 card-title">${esc(d.title || `${d.itemA} vs ${d.itemB}`)}</h3>
          <p class="small text-muted mb-0">${esc((d.metaDescription || '').slice(0, 140))}</p>
        </div>
      </a></div>`;
  }).join('');

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    'inLanguage': lang,
    'name': title,
    'description': desc,
    'url': canonicalUrl,
  };

  const indexBreadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': [
      {
        '@type': 'ListItem',
        'position': 1,
        'name': isHebrew ? 'ראשי' : 'Home',
        'item': isHebrew ? `${BASE_URL}/he` : `${BASE_URL}/`,
      },
      {
        '@type': 'ListItem',
        'position': 2,
        'name': isHebrew ? 'השוואות' : 'Comparisons',
        'item': canonicalUrl,
      },
    ],
  };

  const HEAD_ASSETS = isHebrew ? HE_HEAD_ASSETS : EN_HEAD_ASSETS;
  const SIDEBAR = isHebrew ? HE_SIDEBAR_HTML : EN_SIDEBAR_HTML;
  const FOOTER_BLOCK = isHebrew ? HE_FOOTER_HTML : `<div id="footer-placeholder"></div>${EN_FOOTER_SCRIPTS}`;

  const body = `
    <nav aria-label="breadcrumb" class="mb-3">
      <ol class="breadcrumb">
        <li class="breadcrumb-item"><a href="${isHebrew ? '/he/' : '/'}">${t('Home', 'ראשי')}</a></li>
        <li class="breadcrumb-item active" aria-current="page">${t('Comparisons', 'השוואות')}</li>
      </ol>
    </nav>
    <header class="mb-4">
      <h1 class="mb-3">${esc(title)}</h1>
      <p class="lead">${esc(desc)}</p>
    </header>
    ${docs.length === 0 ? `<p class="text-muted">${t('No comparisons yet — check back soon.', 'עוד אין השוואות זמינות — חזרו בקרוב.')}</p>` : `<div class="row">${cards}</div>`}
  `;

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"/>
<link rel="canonical" href="${esc(canonicalUrl)}"/>
${hreflangLinks}
<meta property="og:type" content="website"/>
<meta property="og:title" content="${esc(title)}"/>
<meta property="og:description" content="${esc(desc)}"/>
<meta property="og:url" content="${esc(canonicalUrl)}"/>
${HEAD_ASSETS}
<script type="application/ld+json">${JSON.stringify(collectionSchema)}</script>
<script type="application/ld+json">${JSON.stringify(indexBreadcrumbSchema)}</script>
</head>
<body>
<a href="#main-content" class="skip-to-content">${t('Skip to main content', 'דלג לתוכן המרכזי')}</a>
${GTM_NOSCRIPT}
<div id="navbar-placeholder"></div>
<main id="main-content" class="container mt-4 mb-5">
  <div class="row">
    <div class="col-lg-8">${body}</div>
    ${SIDEBAR}
  </div>
</main>
${FOOTER_BLOCK}
</body></html>`;
}

// ── HTTP handlers ─────────────────────────────────────────────────────────────
async function handleComparison(req, res) {
  try {
    const path = (req.path || req.url || '').split('?')[0];
    const parts = path.replace(/^\/+|\/+$/g, '').split('/');
    const slug = parts[1] || '';
    const collName = 'comparisons';
    const heCollName = 'he_comparisons';

    if (!slug) {
      const snap = await db.collection(collName)
        .where('published', '==', true).orderBy('createdAt', 'desc').limit(60).get();
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      res.set('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
      return res.status(200).send(buildIndexPage(docs, false, `${BASE_URL}/compare`));
    }

    if (!isValidSlug(slug)) return res.status(404).send('Not found');

    const snap = await db.collection(collName).where('slug', '==', slug).limit(1).get();
    if (snap.empty) return res.status(404).send('Comparison not found');
    const doc = { id: snap.docs[0].id, ...snap.docs[0].data() };
    if (doc.published === false) return res.status(404).send('Comparison unavailable');

    let alternateUrl = null;
    try {
      const heSnap = await db.collection(heCollName).where('slug', '==', slug).limit(1).get();
      if (!heSnap.empty && heSnap.docs[0].data().published !== false) {
        alternateUrl = `${BASE_URL}/he/compare/${slug}`;
      }
    } catch (_e) { /* ignore */ }

    const canonicalUrl = `${BASE_URL}/compare/${slug}`;
    res.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
    return res.status(200).send(buildComparisonPage(doc, false, canonicalUrl, alternateUrl));
  } catch (e) {
    logger.error('handleComparison error', e);
    return res.status(500).send('Internal error');
  }
}

async function handleHeComparison(req, res) {
  try {
    const path = (req.path || req.url || '').split('?')[0];
    const parts = path.replace(/^\/+|\/+$/g, '').split('/');
    const slug = parts[2] || '';
    const collName = 'he_comparisons';
    const enCollName = 'comparisons';

    if (!slug) {
      const snap = await db.collection(collName)
        .where('published', '==', true).orderBy('createdAt', 'desc').limit(60).get();
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      res.set('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
      return res.status(200).send(buildIndexPage(docs, true, `${BASE_URL}/he/compare`));
    }

    if (!isValidSlug(slug)) return res.status(404).send('Not found');

    const snap = await db.collection(collName).where('slug', '==', slug).limit(1).get();
    if (snap.empty) return res.status(404).send('Comparison not found');
    const doc = { id: snap.docs[0].id, ...snap.docs[0].data() };
    if (doc.published === false) return res.status(404).send('Comparison unavailable');

    let alternateUrl = null;
    try {
      const enSnap = await db.collection(enCollName).where('slug', '==', slug).limit(1).get();
      if (!enSnap.empty && enSnap.docs[0].data().published !== false) {
        alternateUrl = `${BASE_URL}/compare/${slug}`;
      }
    } catch (_e) { /* ignore */ }

    const canonicalUrl = `${BASE_URL}/he/compare/${slug}`;
    res.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
    return res.status(200).send(buildComparisonPage(doc, true, canonicalUrl, alternateUrl));
  } catch (e) {
    logger.error('handleHeComparison error', e);
    return res.status(500).send('Internal error');
  }
}

module.exports = { handleComparison, handleHeComparison };
