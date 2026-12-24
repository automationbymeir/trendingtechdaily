// functions/http/aiStatus.js
// Bilingual SSR + Markdown Twin + Live JSON + Community Outage Report handler for:
//   • EN: /status, /status/:slug, POST /status/report
//   • HE: /he/status, /he/status/:slug, POST /he/status/report

const {
  MONITORED_AI_SERVICES,
  getServiceConfig,
  refreshAiServicesStatus,
  recordCommunityOutageReport,
} = require('../services/aiStatusService');
const {
  wantsMarkdown,
  setAgentDiscoveryHeaders,
  buildFrontmatter,
} = require('./agentNegotiation');

const BASE_URL = 'https://www.trendingtechdaily.com';
const ASSET_VER = '20261214_4';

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

function extractStatusSlug(rawPath, isHe) {
  const clean = String(rawPath || '').replace(/\.md$/i, '').replace(/\/+$/, '');
  const prefix = isHe ? '/he/status' : '/status';
  if (clean === prefix || clean === '') return '';
  if (clean.startsWith(prefix + '/')) {
    return clean.slice(prefix.length + 1).toLowerCase();
  }
  return '';
}

function stateLabel(state, isHe) {
  if (state === 'outage') return isHe ? 'תקלה משמעותית' : 'Major Outage';
  if (state === 'degraded') return isHe ? 'שיבושים / איטיות' : 'Degraded';
  return isHe ? 'פעיל ותקין' : 'Operational';
}

function buildStatusMeta(focusSvc, snapshot, isHe) {
  if (focusSvc) {
    const shortName = focusSvc.provider === 'OpenAI' ? 'ChatGPT' : focusSvc.name.split('&')[0].trim();
    const label = stateLabel(focusSvc.state, isHe);
    if (isHe) {
      return {
        title: `האם ${shortName} נפל עכשיו? בדיקת סטטוס ${focusSvc.provider} ותקלות בזמן אמת | TrendingTech Daily`,
        h1: `האם ${focusSvc.name_he} עובד עכשיו? סטטוס חי`,
        description: `סטטוס עדכני של ${focusSvc.name_he}: ${label} (זמן תגובה ${focusSvc.latencyMs}ms, ${focusSvc.communityReportsLastHour} דיווחי משתמשים בשעה האחרונה). בדקו תקלות API וחלופות זמינות.`,
      };
    }
    return {
      title: `Is ${shortName} Down Right Now? Live ${focusSvc.provider} Status, API Outages & Latency | TrendingTech Daily`,
      h1: `Is ${focusSvc.name} Down Right Now? Live Status`,
      description: `Live ${focusSvc.name} status check: ${label} (${focusSvc.latencyMs}ms edge latency, ${focusSvc.communityReportsLastHour} community reports in the last hour). Real-time incident tracker & working alternatives.`,
    };
  }

  if (isHe) {
    return {
      title: 'האם ChatGPT או Claude נפלו? מוניטור תקלות וסטטוס AI בזמן אמת | TrendingTech Daily',
      h1: 'מוניטור סטטוס ותקלות AI ותשתיות ענן בזמן אמת',
      description: `בדיקה חיה כל 5 דקות (${snapshot.operationalCount}/${snapshot.totalCount} מערכות תקינות כעת): בדקו אם ChatGPT, Claude, Gemini, Cursor, GitHub Copilot, Perplexity, Cloudflare או Vercel חווים תקלה ודווחו בקליק.`,
    };
  }

  return {
    title: 'Live AI Status & Outage Radar — Is ChatGPT, Claude, Gemini or Cursor Down? | TrendingTech Daily',
    h1: 'Live AI & Developer Infrastructure Status Radar',
    description: `Real-time 5-minute health & latency monitor (${snapshot.operationalCount}/${snapshot.totalCount} services operational): check live outages across ChatGPT/OpenAI, Claude, Google Gemini, Cursor, GitHub Copilot, Perplexity, Cloudflare & Vercel.`,
  };
}

function buildStatusFaqs(focusSvc, isHe) {
  if (isHe) {
    const faqs = [
      {
        q: 'איך מוניטור התקלות של TrendingTech Daily בודק אם שירות AI נפל?',
        a: 'המערכת שלנו דוגמת אוטומטית מדי 5 דקות את נקודות הקצה הרשמיות (Statuspage v2 / GCP Incidents JSON) ומודדת זמן תגובה (Latency ב-ms), ובמקביל משקללת דיווחי קהילה אנונימיים מהשעה האחרונה לזיהוי תקלות עוד לפני עדכון דף הסטטוס הרשמי.',
      },
      {
        q: 'מה כדאי לעשות כש-ChatGPT, Claude או Cursor חווים תקלה?',
        a: 'בעת תקלה ב-UI של שירות צ׳אט, לעיתים ה-API הרשמי ממשיך לעבוד כרגיל (ולהפך). בנוסף, בכל כרטיס שירות בדף זה מופיעה חלופה פעילה זמינה שניתן לעבור אליה מיד להמשך עבודה רציפה.',
      },
      {
        q: 'האם כפתור "דיווח על תקלה" שומר מידע אישי?',
        a: 'לא. הדיווח אנונימי לחלוטין (Zero-PII) ומשתמש בגיבוב חד-כיווני זמני שמתאפס מדי שעה לצורך מניעת כפילויות בלבד, בהתאם לתקני GDPR ותיקון 13 לחוק הגנת הפרטיות.',
      },
    ];
    if (focusSvc) {
      faqs.unshift({
        q: `האם ${focusSvc.name_he} עובד כרגע ומהי החלופה המומלצת בזמן תקלה?`,
        a: `נכון לבדיקה האחרונה, הסטטוס של ${focusSvc.name_he} הוא "${stateLabel(focusSvc.state, true)}" עם זמן תגובה של ${focusSvc.latencyMs}ms. במקרה של השבתה או שגיאות 500/429, החלופה המומלצת היא: ${focusSvc.alternatives_he}.`,
      });
    }
    return faqs;
  }

  const enFaqs = [
    {
      q: 'How frequently does TrendingTech Daily check AI service uptime?',
      a: 'Our automated Cloud Function polls official machine-readable Statuspage v2 and cloud incident feeds every 5 minutes alongside edge latency measurements and privacy-safe 60-minute community outage signals.',
    },
    {
      q: 'Why am I seeing 429 or 503 errors when the official status page still looks green?',
      a: 'Official status dashboards often lag 10–20 minutes behind initial regional rate-limit spikes or model-specific capacity bottlenecks. Watching real-time community report spikes and switching temporarily to a fallback model avoids workflow downtime.',
    },
    {
      q: 'Does the 1-click outage report store my IP address or personal data?',
      a: 'No. Community outage votes use a short-lived, non-reversible hourly cryptographic hash strictly for duplicate prevention, storing zero PII in compliance with GDPR and CCPA.',
    },
  ];
  if (focusSvc) {
    enFaqs.unshift({
      q: `Is ${focusSvc.name} down right now, and what is the best fallback?`,
      a: `As of the latest live probe, ${focusSvc.name} is ${stateLabel(focusSvc.state, false)} (${focusSvc.latencyMs}ms latency). If you experience regional timeouts, recommended working alternatives include: ${focusSvc.alternatives_en}.`,
    });
  }
  return enFaqs;
}

function renderStatusMarkdown({ focusSvc, snapshot, isHe, canonicalPath }) {
  const meta = buildStatusMeta(focusSvc, snapshot, isHe);
  let md = buildFrontmatter({
    title: meta.title,
    description: meta.description,
    canonical: `${BASE_URL}${canonicalPath}`,
    lastUpdated: snapshot.checkedAt.slice(0, 10),
  });

  md += `# ${meta.h1}\n\n`;
  md += `- **Checked At (UTC)**: ${snapshot.checkedAt}\n`;
  md += `- **Overall Verdict**: ${stateLabel(snapshot.overallState, isHe)} (${snapshot.operationalCount}/${snapshot.totalCount} operational)\n\n`;

  if (focusSvc) {
    md += `## ${isHe ? focusSvc.name_he : focusSvc.name}\n`;
    md += `- **Status**: ${stateLabel(focusSvc.state, isHe)} (${focusSvc.statusDescription})\n`;
    md += `- **Edge Probe Latency**: ${focusSvc.latencyMs} ms\n`;
    md += `- **Community Reports (Last 60m)**: ${focusSvc.communityReportsLastHour}\n`;
    md += `- **Official Status Dashboard**: ${focusSvc.officialStatusUrl}\n`;
    md += `- **Recommended Fallback**: ${isHe ? focusSvc.alternatives_he : focusSvc.alternatives_en}\n\n`;
  }

  md += `## ${isHe ? 'טבלת סטטוס חיה לכל שירותי ה-AI והענן' : 'Live AI & Cloud Infrastructure Status Table'}\n\n`;
  md += `| Service | Category | State | Probe Latency | Reports (60m) | Recommended Fallback |\n`;
  md += `|---|---|---|---:|---:|---|\n`;
  for (const s of snapshot.services) {
    md += `| ${isHe ? s.name_he : s.name} | ${isHe ? s.category_he : s.category} | ${stateLabel(s.state, isHe)} | ${s.latencyMs} ms | ${s.communityReportsLastHour} | ${isHe ? s.alternatives_he : s.alternatives_en} |\n`;
  }

  return md;
}

async function serveAiStatusRequest(req, res, isHe) {
  const slug = extractStatusSlug(req.path, isHe);

  // Handle POST /status/report or /he/status/report
  if (req.method === 'POST' && slug === 'report') {
    res.set('Cache-Control', 'no-store');
    const targetSlug = (req.body && req.body.slug) || req.query.slug || '';
    const rawIp =
      req.headers['cf-connecting-ip'] ||
      (String(req.headers['x-forwarded-for'] || '').split(',')[0] || '').trim() ||
      req.ip ||
      '';
    const out = await recordCommunityOutageReport({ slug: targetSlug, rawIp });
    res.status(out.ok ? 200 : 400).json(out);
    return;
  }

  if (slug && slug !== 'report' && !getServiceConfig(slug)) {
    res.status(404).send(isHe ? 'שירות ה-AI המבוקש אינו מנוטר בלוח זה.' : 'Requested service slug is not monitored on this radar.');
    return;
  }

  const snapshot = await refreshAiServicesStatus({ force: req.query.refresh === '1' });
  const focusSvc = slug ? snapshot.services.find((s) => s.slug === slug) || null : null;

  const enPath = focusSvc ? `/status/${focusSvc.slug}` : '/status';
  const hePath = focusSvc ? `/he/status/${focusSvc.slug}` : '/he/status';
  const canonicalPath = isHe ? hePath : enPath;

  setAgentDiscoveryHeaders(res, {
    canonicalPath,
    markdownPath: `${canonicalPath}.md`,
  });

  if (req.query.format === 'json') {
    res.set('Cache-Control', 'public, max-age=30, s-maxage=60');
    res.status(200).json(focusSvc ? { checkedAt: snapshot.checkedAt, service: focusSvc } : snapshot);
    return;
  }

  if (wantsMarkdown(req)) {
    res.set('Cache-Control', 'public, max-age=30, s-maxage=60');
    res.type('text/markdown; charset=utf-8').status(200).send(
      renderStatusMarkdown({ focusSvc, snapshot, isHe, canonicalPath })
    );
    return;
  }

  const meta = buildStatusMeta(focusSvc, snapshot, isHe);
  const faqs = buildStatusFaqs(focusSvc, isHe);
  const canonicalUrl = `${BASE_URL}${canonicalPath}`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: meta.h1,
      url: canonicalUrl,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      inLanguage: isHe ? 'he-IL' : 'en-US',
      dateModified: snapshot.checkedAt,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: meta.description,
      publisher: { '@type': 'Organization', name: 'TrendingTech Daily', url: BASE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];

  const bannerState = focusSvc ? focusSvc.state : snapshot.overallState;
  const bannerVerdictText = focusSvc
    ? (isHe
        ? `${focusSvc.name_he}: ${stateLabel(focusSvc.state, true)} (${focusSvc.latencyMs}ms)`
        : `${focusSvc.name}: ${stateLabel(focusSvc.state, false)} (${focusSvc.latencyMs}ms)`)
    : (snapshot.overallState === 'operational'
        ? (isHe
            ? `כל מערכות ה-AI והענן המנוטרות פועלות כסדרן (${snapshot.operationalCount}/${snapshot.totalCount})`
            : `All Monitored AI & Cloud Platforms Operational (${snapshot.operationalCount}/${snapshot.totalCount})`)
        : (isHe
            ? `זוהו שיבושים פעילים ב-${snapshot.totalCount - snapshot.operationalCount} מתוך ${snapshot.totalCount} שירותים`
            : `Active Disruptions Detected on ${snapshot.totalCount - snapshot.operationalCount} of ${snapshot.totalCount} Platforms`));

  const orderedServices = focusSvc
    ? [focusSvc, ...snapshot.services.filter((s) => s.slug !== focusSvc.slug)]
    : snapshot.services;

  const cardsHtml = orderedServices.map((s) => {
    const linkHref = `${isHe ? '/he/status/' : '/status/'}${esc(s.slug)}`;
    const isFocusedStyle = focusSvc && focusSvc.slug === s.slug
      ? ' style="border-color:#38bdf8;box-shadow:0 0 0 1px rgba(56,189,248,0.3);"'
      : '';
    const incidentHtml = Array.isArray(s.activeIncidents) && s.activeIncidents.length > 0
      ? `<div class="ttd-incident-alert"><strong>${isHe ? 'אירוע פעיל:' : 'Active Incident:'}</strong> ${esc(s.activeIncidents[0].name)} (${esc(s.activeIncidents[0].status)})</div>`
      : '';

    return `<article class="ttd-service-card" data-service-card="${esc(s.slug)}" data-category="${esc(s.category)}"${isFocusedStyle}>
      <div>
        <div class="ttd-service-top">
          <div>
            <h2 class="ttd-service-name"><a href="${linkHref}">${esc(isHe ? s.name_he : s.name)}</a></h2>
            <div class="ttd-service-cat">${esc(s.provider)} · ${esc(isHe ? s.category_he : s.category)}</div>
          </div>
          <span class="ttd-status-pill ${esc(s.state)}">
            <span class="ttd-pulse-dot ${esc(s.state)}" aria-hidden="true"></span>
            <span>${esc(stateLabel(s.state, isHe))}</span>
          </span>
        </div>

        <div class="ttd-service-metrics" style="margin-top:0.75rem;">
          <span><i class="bi bi-speedometer2" aria-hidden="true"></i> ${isHe ? 'זמן תגובה:' : 'Probe:'} <strong class="ttd-mono" data-latency-slug="${esc(s.slug)}">${s.latencyMs} ms</strong></span>
          <span><i class="bi bi-people" aria-hidden="true"></i> ${isHe ? 'דיווחים בשעה האחרונה:' : 'Reports (60m):'} <strong class="ttd-mono" data-report-count="${esc(s.slug)}">${s.communityReportsLastHour}</strong></span>
        </div>

        ${incidentHtml}

        <div style="margin-top:0.7rem;font-size:0.82rem;color:#9ca7ba;">
          <strong>${isHe ? 'חלופה זמינה:' : 'Fallback:'}</strong> ${esc(isHe ? s.alternatives_he : s.alternatives_en)}
        </div>
      </div>

      <div class="ttd-service-footer">
        <a href="${esc(s.officialStatusUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem;color:#9ca7ba;text-decoration:none;">
          ${isHe ? 'דף סטטוס רשמי ↗' : 'Official Status ↗'}
        </a>
        <button type="button" class="ttd-report-btn" data-report-slug="${esc(s.slug)}">
          ${isHe ? '⚡ חווה תקלה כרגע?' : '⚡ Report Issue Now'}
        </button>
      </div>
    </article>`;
  }).join('');

  const servicePillsHtml = MONITORED_AI_SERVICES.map((s) => {
    const href = `${isHe ? '/he/status/' : '/status/'}${esc(s.slug)}`;
    const active = focusSvc && focusSvc.slug === s.slug ? ' active' : '';
    return `<a class="ttd-pill-link${active}" href="${href}">${esc(isHe ? s.name_he : s.name)}</a>`;
  }).join('');

  const headAssets = isHe
    ? `${GTM_HEAD}
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js" defer></script>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet"/>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.0/font/bootstrap-icons.css" rel="stylesheet"/>
  <link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;600;700;900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/he/styles.css?v=${ASSET_VER}">
  <link rel="stylesheet" href="/css/cookie-consent.css?v=${ASSET_VER}">
  <link rel="stylesheet" href="/css/tools-hub.css?v=${ASSET_VER}">`
    : `${GTM_HEAD}
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-functions-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-storage-compat.js" defer></script>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet"/>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.0/font/bootstrap-icons.css" rel="stylesheet"/>
  <link rel="stylesheet" href="/styles.css?v=${ASSET_VER}">
  <link rel="stylesheet" href="/css/cookie-consent.css?v=${ASSET_VER}">
  <link rel="stylesheet" href="/css/tools-hub.css?v=${ASSET_VER}">`;

  const footerBlock = `<div id="footer-placeholder"></div>
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js" defer></script>
  <script src="/js/config.js?v=20260829_v15" defer></script>
  <script src="/js/app-base.js?v=2" defer></script>
  <script src="/js/category-helper.js" defer></script>
  <script src="/js/auth.js" defer></script>
  <script src="/js/nav-loader.js?v=${ASSET_VER}" defer></script>
  <script src="/js/cookie-consent.js?v=${ASSET_VER}" defer></script>
  <script src="/js/webmcp.js?v=${ASSET_VER}" defer></script>`;

  const html = `<!DOCTYPE html>
<html lang="${isHe ? 'he' : 'en'}" dir="${isHe ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(meta.title)}</title>
  <meta name="description" content="${esc(meta.description)}">
  <link rel="canonical" href="${canonicalUrl}">
  <link rel="alternate" hreflang="en" href="${BASE_URL}${enPath}">
  <link rel="alternate" hreflang="he" href="${BASE_URL}${hePath}">
  <link rel="alternate" hreflang="x-default" href="${BASE_URL}${enPath}">
  <link rel="alternate" type="text/markdown" href="${BASE_URL}${canonicalPath}.md">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(meta.title)}">
  <meta property="og:description" content="${esc(meta.description)}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:site_name" content="TrendingTech Daily">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(meta.title)}">
  <meta name="twitter:description" content="${esc(meta.description)}">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  ${headAssets}
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
</head>
<body class="dark-theme">
  <div id="navbar-placeholder"></div>

  <main id="main-content" class="ttd-tool-shell">
    <div id="ai-status-app" data-lang="${isHe ? 'he' : 'en'}" data-checked-at="${esc(snapshot.checkedAt)}">
      <nav class="ttd-tool-breadcrumb" aria-label="Breadcrumb">
        <a href="${isHe ? '/he' : '/'}">${isHe ? 'ראשי' : 'Home'}</a>
        <span>/</span>
        <a href="${isHe ? '/he/status' : '/status'}">${isHe ? 'מוניטור תקלות AI' : 'AI Status Radar'}</a>
        ${focusSvc ? `<span>/</span><span aria-current="page">${esc(isHe ? focusSvc.name_he : focusSvc.name)}</span>` : ''}
      </nav>

      <section class="ttd-tool-hero">
        <div class="ttd-tool-kicker">
          <i class="bi bi-broadcast-pin" aria-hidden="true"></i>
          <span>${isHe ? 'ניטור חי מדי 5 דקות · אפס הרשמה' : 'Live 5-Minute Telemetry · Zero Login Required'}</span>
        </div>
        <h1>${esc(meta.h1)}</h1>
        <p class="ttd-tool-lead">${esc(meta.description)}</p>
      </section>

      <div class="ttd-status-banner state-${esc(bannerState)}" role="status" aria-live="polite">
        <div class="ttd-status-verdict">
          <span class="ttd-pulse-dot ${esc(bannerState)}" aria-hidden="true"></span>
          <span>${esc(bannerVerdictText)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:0.65rem;flex-wrap:wrap;">
          <span id="status-relative-time" style="font-size:0.84rem;color:#cbd5e1;">${esc(snapshot.checkedAt.slice(11, 19))} UTC</span>
          <button type="button" id="status-refresh-btn" class="ttd-btn-ghost">
            <i class="bi bi-arrow-clockwise" aria-hidden="true"></i>
            <span>${isHe ? 'בדוק שוב כעת' : 'Refresh Live'}</span>
          </button>
          <a class="ttd-btn-ghost" href="${isHe ? enPath : hePath}">
            <i class="bi bi-translate" aria-hidden="true"></i>
            <span>${isHe ? 'English' : 'עברית'}</span>
          </a>
        </div>
      </div>

      <div class="ttd-toolbar">
        <div class="ttd-segmented" role="group" aria-label="${isHe ? 'סינון לפי קטגוריה' : 'Filter by category'}">
          <button type="button" class="ttd-seg-btn active" data-status-filter="all" aria-pressed="true">${isHe ? 'הכל (8)' : 'All (8)'}</button>
          <button type="button" class="ttd-seg-btn" data-status-filter="Frontier LLMs" aria-pressed="false">${isHe ? 'מודלי LLM' : 'LLMs'}</button>
          <button type="button" class="ttd-seg-btn" data-status-filter="AI Coding IDEs" aria-pressed="false">${isHe ? 'סביבות קוד' : 'Coding IDEs'}</button>
          <button type="button" class="ttd-seg-btn" data-status-filter="Cloud & Edge Infra" aria-pressed="false">${isHe ? 'ענן ו-Edge' : 'Cloud & Edge'}</button>
        </div>

        <div class="ttd-action-group">
          <a class="ttd-btn-ghost" href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${meta.h1} — ${canonicalUrl}`)}" target="_blank" rel="noopener noreferrer" style="border-color:rgba(37,211,102,0.4);color:#4ade80;">
            <i class="bi bi-whatsapp" aria-hidden="true"></i>
            <span>WhatsApp</span>
          </a>
          <a class="ttd-btn-ghost" href="https://t.me/trendingtechdaily_il" target="_blank" rel="noopener noreferrer">
            <i class="bi bi-telegram" aria-hidden="true"></i>
            <span>${isHe ? 'התראות תקלות חיות בטלגרם' : 'Live Outage Alerts on Telegram'}</span>
          </a>
        </div>
      </div>

      <section class="ttd-status-grid" aria-label="${isHe ? 'כרטיסי סטטוס שירותי AI' : 'Monitored AI services'}">
        ${cardsHtml}
      </section>

      <!-- Programmatic Deep-Dive Links -->
      <section aria-labelledby="service-pages-heading">
        <h2 id="service-pages-heading" style="font-size:1.12rem;font-weight:700;margin-bottom:0.75rem;">
          ${isHe ? 'דפי בדיקת סטטוס ייעודיים לפי שירות:' : 'Dedicated Live Service Status Checks:'}
        </h2>
        <div class="ttd-pill-cloud">
          ${servicePillsHtml}
        </div>
      </section>

      <!-- Cross-link to LLM Pricing Calculator -->
      <section class="ttd-card" style="margin-bottom:1.75rem;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;">
        <div>
          <h2 style="font-size:1.08rem;font-weight:800;margin:0 0 0.25rem;">
            ${isHe ? 'בונים מנגנון Fallback רב-ספקי למקרה של השבתה?' : 'Designing a Multi-Provider LLM Fallback Strategy?'}
          </h2>
          <p style="margin:0;font-size:0.88rem;color:#9ca7ba;">
            ${isHe ? 'השוו עלויות טוקנים בשקלים ובדולרים בין Claude, Gemini ו-OpenAI במחשבון ה-API החדש שלנו.' : 'Compare monthly token costs across Claude, Gemini, OpenAI, and DeepSeek in our interactive LLM Pricing Calculator.'}
          </p>
        </div>
        <a class="ttd-btn-ghost" href="${isHe ? '/he/tools/llm-pricing-calculator' : '/tools/llm-pricing-calculator'}">
          <i class="bi bi-calculator" aria-hidden="true"></i>
          <span>${isHe ? 'למחשבון עלויות ה-LLM ←' : 'Open LLM Pricing Calculator →'}</span>
        </a>
      </section>

      <!-- FAQ Section -->
      <section aria-labelledby="status-faq-heading">
        <h2 id="status-faq-heading" style="font-size:1.25rem;font-weight:800;margin-bottom:0.75rem;">
          ${isHe ? 'שאלות נפוצות על תקלות שרתים וזמינות AI' : 'Frequently Asked Questions — AI Outages & API Reliability'}
        </h2>
        <div class="ttd-faq-list">
          ${faqs.map((f) => `<article class="ttd-faq-item"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></article>`).join('')}
        </div>
      </section>
    </div>
  </main>

  <script src="/js/ai-status.js?v=${ASSET_VER}" defer></script>
  ${footerBlock}
</body>
</html>`;

  res.set('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=120');
  res.type('text/html; charset=utf-8').status(200).send(html);
}

async function handleAiStatus(req, res) {
  return serveAiStatusRequest(req, res, false);
}

async function handleHeAiStatus(req, res) {
  return serveAiStatusRequest(req, res, true);
}

module.exports = {
  handleAiStatus,
  handleHeAiStatus,
};
