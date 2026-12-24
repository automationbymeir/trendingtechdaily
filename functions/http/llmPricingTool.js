// functions/http/llmPricingTool.js
// Bilingual SSR + Markdown Twin + Embeddable Widget handler for:
//   • EN: /tools/llm-pricing-calculator and /tools/llm-pricing-calculator/:slug
//   • HE: /he/tools/llm-pricing-calculator and /he/tools/llm-pricing-calculator/:slug

const {
  USD_TO_ILS,
  CATALOG_LAST_UPDATED,
  LLM_PRICING_MODELS,
  getModelBySlug,
  calculateLlmApiCosts,
} = require('../services/llmPricingCatalog');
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

function extractSlugFromPath(rawPath, isHe) {
  const clean = String(rawPath || '').replace(/\.md$/i, '').replace(/\/+$/, '');
  const prefix = isHe ? '/he/tools/llm-pricing-calculator' : '/tools/llm-pricing-calculator';
  if (clean === prefix || clean === '') return '';
  if (clean.startsWith(prefix + '/')) {
    return clean.slice(prefix.length + 1).toLowerCase();
  }
  return '';
}

function buildMetaCopy(focusModel, isHe) {
  if (focusModel) {
    if (isHe) {
      return {
        title: `מחשבון עלויות ${focusModel.name} API בעברית ובדולר/שקל (${focusModel.provider}) | TrendingTech Daily`,
        h1: `מחשבון מחירי ${focusModel.name} API ומס הטוקנים בעברית`,
        description: `כמה עולה ${focusModel.name} של ${focusModel.provider}? $${focusModel.inputPer1M} למיליון טוקני קלט ו-$${focusModel.outputPer1M} לפלט (חלון הקשר ${focusModel.contextLabel}, מקדם טוקנים בעברית ×${focusModel.hebrewMultiplier}). חשבו תקציב חודשי בשקלים ובדולרים.`,
      };
    }
    return {
      title: `${focusModel.name} API Pricing Calculator (${focusModel.provider}) — Token Cost & Cache Simulator | TrendingTech Daily`,
      h1: `${focusModel.name} API Pricing & Monthly Token Cost Calculator`,
      description: `Calculate exact ${focusModel.name} (${focusModel.provider}) API costs: $${focusModel.inputPer1M}/1M input tokens, $${focusModel.cachedInputPer1M}/1M cached, $${focusModel.outputPer1M}/1M output (${focusModel.contextLabel} context). Compare against 12 frontier & open LLMs.`,
    };
  }

  if (isHe) {
    return {
      title: 'מחשבון עלויות AI וטוקנים (Gemini 4, Claude 5.5, GPT-5) + מס הטוקנים בעברית | TrendingTech Daily',
      h1: 'מחשבון עלויות LLM API ו"מס הטוקנים" בעברית',
      description: 'השוו בזמן אמת מחירי API לטוקנים בשקלים (₪) ובדולרים ($) עבור Claude 5.5 (Opus/Sonnet/Haiku), Gemini 4 (Ultra/Pro/Flash), GPT-5.4 / GPT-5, Grok 4.5, DeepSeek V4 ו-Qwen 4 — כולל Prompt Caching ובודק טוקנים חי בעברית.',
    };
  }

  return {
    title: 'LLM API Pricing Calculator (Dec 2026) — Gemini 4, Claude 5.5, GPT-5 & Token Tax | TrendingTech Daily',
    h1: 'LLM API Pricing & Multilingual Token Cost Calculator',
    description: 'Interactive Dec 2026 LLM API cost calculator comparing Claude Opus/Sonnet/Haiku 5.5, Google Gemini 4 (Carbon/Neon/Hydrogen), OpenAI GPT-5.4/GPT-5/Mini, Grok 4.5, DeepSeek V4, Qwen 4 & Llama 4 with Prompt Caching and Batch 50% savings.',
  };
}

function buildFaqs(focusModel, isHe) {
  if (isHe) {
    const list = [
      {
        q: 'מהו "מס הטוקנים בעברית" (Hebrew Token Tax) במודלי AI?',
        a: 'מנועי הטוקניזציה (BPE / SentencePiece) של רוב מודלי השפה אומנו בעיקר על אנגלית, שבה מילה ממוצעת תופסת כ-1.35 טוקנים. בעברית — בגלל אותיות השימוש המחוברות (ב, ה, ו, כ, ל, מ, ש) וייצוג UTF-8 דו-בייטי — אותה כמות מילים צורכת לרוב פי 1.85 עד פי 2.65 יותר טוקנים, ולכן מייקרת את קריאת ה-API באותו שיעור.',
      },
      {
        q: 'איך מצמצמים את עלות ה-API החודשית בעד 75% בלי להחליף מודל?',
        a: 'שתי שיטות מוכחות: (1) הפעלת Prompt Caching על הנחיות המערכת (System Prompt) ומסמכי הקשר קבועים — מוזילה את טוקני הקלט החוזרים ב-75% עד 90%; (2) שימוש ב-Batch API לעיבודים שאינם בזמן אמת (סיכומים ליליים, קטלוג, תרגום) המעניק 50% הנחה מיידית ב-OpenAI, Anthropic ו-Google.',
      },
      {
        q: 'איזה מודל משתלם ביותר לאפליקציות בעברית בנפח גבוה?',
        a: 'למשימות פרודקשן בנפח גבוה, Claude Haiku 5.5 ($0.10 למיליון טוקני קלט ו-$0.01 ב-Cache!), GPT-5 Mini ($0.25 לקלט) ו-Gemini 3.8 / 4 Flash (עם מקדם העברית היעיל ביותר ×1.78) מציעים עלות זעירה, בעוד Claude Sonnet 5.5 / Opus 5.5 ו-Gemini 4 Pro/Ultra מובילים בהנדסת תוכנה וניסוח.',
      },
    ];
    if (focusModel) {
      list.unshift({
        q: `כמה עולה ${focusModel.name} של ${focusModel.provider} למיליון טוקנים?`,
        a: `מחיר ${focusModel.name} הוא $${focusModel.inputPer1M} (כ-₪${(focusModel.inputPer1M * USD_TO_ILS).toFixed(2)}) למיליון טוקני קלט, $${focusModel.cachedInputPer1M} לקלט שמור ב-Cache, ו-$${focusModel.outputPer1M} (כ-₪${(focusModel.outputPer1M * USD_TO_ILS).toFixed(2)}) למיליון טוקני פלט, עם חלון הקשר של ${focusModel.contextLabel} טוקנים.`,
      });
    }
    return list;
  }

  const enList = [
    {
      q: 'What is the Multilingual / Hebrew Token Tax in LLM APIs?',
      a: 'Most BPE and SentencePiece tokenizers allocate ~1.35 tokens per English word, whereas morphologically rich non-Latin scripts like Hebrew consume 1.85x to 2.65x more subword tokens for the exact same semantic meaning—directly multiplying input/output billing and shrinking effective context capacity.',
    },
    {
      q: 'How much do Prompt Caching and Batch APIs actually save?',
      a: 'Prompt Caching discounts repeated system prompts, tool schemas, and RAG context prefixes by 75% to 90% across Anthropic, Google Gemini, and OpenAI. Asynchronous Batch APIs cut standard input and output token rates by 50% for workloads tolerating up to 24-hour completion.',
    },
    {
      q: 'Which LLM API offers the best price-to-performance ratio in late 2026?',
      a: 'For high-volume production workloads, Claude Haiku 5.5 ($0.10/1M input, $0.01 cached), OpenAI GPT-5 Mini ($0.25/1M input), and DeepSeek V4 Pro ($0.30/1M input) deliver remarkable throughput per dollar, while Claude Sonnet 5.5 ($2/$10, 1M context), Gemini 4 Pro/Ultra (2M context), and GPT-5.4 lead frontier software engineering.',
    },
  ];
  if (focusModel) {
    enList.unshift({
      q: `How much does ${focusModel.name} (${focusModel.provider}) cost per 1M tokens?`,
      a: `${focusModel.name} costs $${focusModel.inputPer1M} per 1M uncached input tokens, $${focusModel.cachedInputPer1M} per 1M cached input tokens, and $${focusModel.outputPer1M} per 1M output tokens, supporting a ${focusModel.contextLabel}-token context window.`,
    });
  }
  return enList;
}

function renderMarkdownDocument({ focusModel, isHe, canonicalPath, sim }) {
  const meta = buildMetaCopy(focusModel, isHe);
  const canonical = `${BASE_URL}${canonicalPath}`;
  let md = buildFrontmatter({
    title: meta.title,
    description: meta.description,
    canonical,
    lastUpdated: CATALOG_LAST_UPDATED,
  });

  md += `# ${meta.h1}\n\n`;
  md += `> ${meta.description}\n\n`;

  if (focusModel) {
    md += isHe
      ? `## מפרט תמחור מהיר — ${focusModel.name} (${focusModel.provider})\n`
      : `## Quick Pricing Spec — ${focusModel.name} (${focusModel.provider})\n`;
    md += `- **Provider**: ${focusModel.provider}\n`;
    md += `- **Input (per 1M tokens)**: $${focusModel.inputPer1M} (₪${(focusModel.inputPer1M * USD_TO_ILS).toFixed(2)})\n`;
    md += `- **Cached Input (per 1M tokens)**: $${focusModel.cachedInputPer1M}\n`;
    md += `- **Output (per 1M tokens)**: $${focusModel.outputPer1M} (₪${(focusModel.outputPer1M * USD_TO_ILS).toFixed(2)})\n`;
    md += `- **Context Window**: ${focusModel.contextLabel} (${focusModel.contextWindow.toLocaleString('en-US')} tokens)\n`;
    md += `- **Hebrew Token Multiplier**: ×${focusModel.hebrewMultiplier}\n`;
    md += `- **Best For**: ${isHe ? focusModel.bestFor_he : focusModel.bestFor_en}\n\n`;
  }

  md += isHe
    ? `## טבלת השוואת מחירי LLM API מלאה (תרחיש ייחוס: 1,000 קריאות/יום, 2,000 קלט / 600 פלט, 30% Cache)\n\n`
    : `## Full 2026 LLM API Pricing Comparison (Baseline: 1,000 reqs/day, 2,000 in / 600 out, 30% cache hit)\n\n`;

  md += `| Model | Provider | Input / 1M | Cached / 1M | Output / 1M | Context | Hebrew Multiplier | Est. Monthly (USD) | Est. Monthly (ILS) |\n`;
  md += `|---|---|---:|---:|---:|---:|---:|---:|---:|\n`;
  for (const row of sim.models) {
    md += `| ${row.name} | ${row.provider} | $${row.inputPer1M} | $${row.cachedInputPer1M} | $${row.outputPer1M} | ${row.contextLabel} | ×${row.hebrewMultiplier} | $${row.monthlyUsd.toFixed(2)} | ₪${row.monthlyIls.toFixed(2)} |\n`;
  }

  md += `\n## FAQ\n\n`;
  for (const f of buildFaqs(focusModel, isHe)) {
    md += `### ${f.q}\n${f.a}\n\n`;
  }

  return md;
}

async function serveLlmPricingPage(req, res, isHe) {
  const slug = extractSlugFromPath(req.path, isHe);
  let focusModel = null;
  if (slug) {
    focusModel = getModelBySlug(slug);
    if (!focusModel) {
      res.status(404).send(isHe ? 'מודל ה-AI המבוקש לא נמצא במחשבון.' : 'Requested LLM model slug not found.');
      return;
    }
  }

  const enPath = focusModel ? `/tools/llm-pricing-calculator/${focusModel.slug}` : '/tools/llm-pricing-calculator';
  const hePath = focusModel ? `/he/tools/llm-pricing-calculator/${focusModel.slug}` : '/he/tools/llm-pricing-calculator';
  const canonicalPath = isHe ? hePath : enPath;

  setAgentDiscoveryHeaders(res, {
    canonicalPath,
    markdownPath: `${canonicalPath}.md`,
  });

  const sim = calculateLlmApiCosts({
    requestsPerDay: req.query.reqs || 1000,
    inputTokensPerReq: req.query.in || 2000,
    outputTokensPerReq: req.query.out || 600,
    cacheHitRatio: req.query.cache !== undefined ? Number(req.query.cache) / 100 : 0.3,
    useBatchApi: req.query.batch === '1',
    isHebrewText: req.query.heb === '1' || (isHe && req.query.heb !== '0'),
  });

  if (req.query.format === 'json') {
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.status(200).json(sim);
    return;
  }

  if (wantsMarkdown(req)) {
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.type('text/markdown; charset=utf-8').status(200).send(
      renderMarkdownDocument({ focusModel, isHe, canonicalPath, sim })
    );
    return;
  }

  const isEmbed = req.query.embed === '1';
  const meta = buildMetaCopy(focusModel, isHe);
  const faqs = buildFaqs(focusModel, isHe);
  const canonicalUrl = `${BASE_URL}${canonicalPath}`;
  const cheapest = sim.cheapestModel || sim.models[0];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: meta.h1,
      url: canonicalUrl,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'All',
      inLanguage: isHe ? 'he-IL' : 'en-US',
      offers: { '@type': 'Offer', price: '0', priceCurrency: isHe ? 'ILS' : 'USD' },
      description: meta.description,
      publisher: { '@type': 'Organization', name: 'TrendingTech Daily', url: BASE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: isHe ? 'מאגר מחירי טוקנים של מודלי LLM ומקדמי עברית (2026)' : '2026 LLM API Token Pricing & Multilingual Tokenizer Overhead Dataset',
      description: meta.description,
      url: canonicalUrl,
      dateModified: CATALOG_LAST_UPDATED,
      license: 'https://creativecommons.org/licenses/by/4.0/',
      creator: { '@type': 'Organization', name: 'TrendingTech Daily', url: BASE_URL },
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

  const answerSummaryHtml = focusModel
    ? (isHe
        ? `<strong>תקציר מהיר (${esc(focusModel.name)}):</strong> עלות הקלט היא <span class="ttd-mono">$${focusModel.inputPer1M}/1M</span> טוקנים (<span class="ttd-mono">$${focusModel.cachedInputPer1M}/1M</span> עם Cache) ועלות הפלט <span class="ttd-mono">$${focusModel.outputPer1M}/1M</span>, עם חלון הקשר של <strong>${esc(focusModel.contextLabel)}</strong> ומקדם טוקנים בעברית של <strong>×${focusModel.hebrewMultiplier}</strong>. מומלץ במיוחד עבור: ${esc(focusModel.bestFor_he)}.`
        : `<strong>Answer-First Summary (${esc(focusModel.name)}):</strong> Priced at <span class="ttd-mono">$${focusModel.inputPer1M}/1M</span> input tokens (<span class="ttd-mono">$${focusModel.cachedInputPer1M}/1M</span> cached) and <span class="ttd-mono">$${focusModel.outputPer1M}/1M</span> output tokens with a <strong>${esc(focusModel.contextLabel)}</strong> context window and <strong>×${focusModel.hebrewMultiplier}</strong> Hebrew BPE token multiplier. Best for: ${esc(focusModel.bestFor_en)}.`)
    : (isHe
        ? `<strong>בשורה התחתונה (נכון ל-${esc(CATALOG_LAST_UPDATED)}):</strong> בתרחיש פרודקשן של 30,000 קריאות בחודש בעברית, המודל המשתלם ביותר הוא <strong>${esc(cheapest.name)}</strong> (<span class="ttd-mono">₪${cheapest.monthlyIls.toFixed(2)}</span> לחודש), בעוד מודלי דגל לקוד מורכב נעים בין <span class="ttd-mono">₪350</span> ל-<span class="ttd-mono">₪1,800</span> בחודש לפני הנחות Caching ו-Batch.`
        : `<strong>Answer-First Verdict (Updated ${esc(CATALOG_LAST_UPDATED)}):</strong> At 30,000 monthly API requests (2K input / 600 output tokens, 30% prompt cache hit), <strong>${esc(cheapest.name)}</strong> is the lowest-cost option at <span class="ttd-mono">$${cheapest.monthlyUsd.toFixed(2)}/mo</span>, while frontier coding & reasoning models range from <span class="ttd-mono">$75</span> to <span class="ttd-mono">$480/mo</span>.`);

  const modelOptionsHtml = LLM_PRICING_MODELS.map((m) => {
    const selected = (focusModel && focusModel.slug === m.slug) || (!focusModel && m.slug === 'claude-sonnet-5-5') ? ' selected' : '';
    return `<option value="${esc(m.slug)}"${selected}>${esc(m.name)} (${esc(m.provider)} · ×${m.hebrewMultiplier} HE)</option>`;
  }).join('');

  const tableRowsSsr = sim.models.map((r) => {
    const linkBase = isHe ? '/he/tools/llm-pricing-calculator/' : '/tools/llm-pricing-calculator/';
    const highlight = focusModel && focusModel.slug === r.slug ? ' style="background:rgba(56,189,248,0.09);"' : '';
    const monthlyCell = isHe ? `₪${r.monthlyIls.toFixed(2)}` : `$${r.monthlyUsd.toFixed(2)}`;
    return `<tr${highlight}>
      <td><a href="${linkBase}${esc(r.slug)}" style="color:#fff;font-weight:700;text-decoration:none;">${esc(r.name)}</a><div style="font-size:0.76rem;color:#9ca7ba;">${esc(r.provider)}</div></td>
      <td class="ttd-mono">$${r.inputPer1M}</td>
      <td class="ttd-mono">$${r.cachedInputPer1M}</td>
      <td class="ttd-mono">$${r.outputPer1M}</td>
      <td class="ttd-mono">${esc(r.contextLabel)}</td>
      <td class="ttd-mono">×${r.hebrewMultiplier}</td>
      <td class="ttd-mono" style="font-weight:800;color:#4ade80;">${monthlyCell}</td>
    </tr>`;
  }).join('');

  const barsSsr = sim.models.map((r) => {
    const maxCost = Math.max(0.001, sim.models[sim.models.length - 1].monthlyUsd);
    const pct = Math.max(3, Math.min(100, (r.monthlyUsd / maxCost) * 100));
    const linkBase = isHe ? '/he/tools/llm-pricing-calculator/' : '/tools/llm-pricing-calculator/';
    const priceLabel = isHe ? `₪${r.monthlyIls.toFixed(2)}` : `$${r.monthlyUsd.toFixed(2)}`;
    const isFocus = focusModel && focusModel.slug === r.slug ? ' is-highlighted' : '';
    return `<div class="ttd-bar-row${isFocus}">
      <div class="ttd-bar-top">
        <div>
          <a class="ttd-bar-model" href="${linkBase}${esc(r.slug)}">${esc(r.name)}</a>
          <span class="ttd-bar-provider">· ${esc(r.provider)}</span>
        </div>
        <div class="ttd-bar-price"><span class="ttd-mono">${priceLabel}</span><span style="font-size:0.78rem;font-weight:600;color:#9ca7ba;margin-inline-start:2px;">${isHe ? '/חודש' : '/mo'}</span></div>
      </div>
      <div class="ttd-bar-track"><div class="ttd-bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
      <div class="ttd-bar-meta">
        <span>$${r.costPer1kRequestsUsd} / 1K reqs</span>
        <span>${isHe ? 'חלון הקשר' : 'Context'}: ${esc(r.contextLabel)} · ~${r.hebrewMultiplier}× HE</span>
      </div>
    </div>`;
  }).join('');

  const pillLinksHtml = LLM_PRICING_MODELS.map((m) => {
    const href = `${isHe ? '/he' : ''}/tools/llm-pricing-calculator/${esc(m.slug)}`;
    const active = focusModel && focusModel.slug === m.slug ? ' active' : '';
    return `<a class="ttd-pill-link${active}" href="${href}">${esc(m.name)}</a>`;
  }).join('');

  const defaultSamplePrompt = isHe
    ? 'שלום! אני סוכן ה-AI של המערכת. סכם עבור הלקוח את פרטי ההזמנה שלו, בדוק זכאות להחזר כספי, ונסח תשובה קצרה וברורה בעברית.'
    : 'Summarize this architecture RFC into 5 executive bullet points and compare the monthly token cost in English vs. Hebrew.';

  const embedIframeSnippet = `<iframe src="${BASE_URL}${isHe ? '/he' : ''}/tools/llm-pricing-calculator?embed=1" width="100%" height="720" style="border:1px solid #222;border-radius:14px;" loading="lazy" title="${esc(meta.h1)}"></iframe>\n<p style="font-size:12px;margin-top:6px;">${isHe ? 'מופעל על ידי' : 'Powered by'} <a href="${canonicalUrl}" target="_blank" rel="noopener">${isHe ? 'מחשבון עלויות LLM של TrendingTech Daily' : 'TrendingTech Daily LLM Pricing Calculator'}</a></p>`;

  const catalogPayloadJson = JSON.stringify({
    lang: isHe ? 'he' : 'en',
    usdToIls: USD_TO_ILS,
    updatedAt: CATALOG_LAST_UPDATED,
    focusSlug: focusModel ? focusModel.slug : '',
    models: LLM_PRICING_MODELS,
  }).replace(/</g, '\\u003c');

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

  const footerBlock = isEmbed
    ? `<div style="text-align:center;font-size:0.8rem;color:#9ca7ba;padding:0.75rem 0;">
        Powered by <a href="${canonicalUrl}" target="_blank" rel="noopener" style="color:#38bdf8;">TrendingTech Daily</a>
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
<body class="${isEmbed ? 'ttd-tool-embed-body' : 'dark-theme'}">
  ${isEmbed ? '' : '<div id="navbar-placeholder"></div>'}

  <main id="main-content" class="ttd-tool-shell">
    ${isEmbed ? '' : `
    <nav class="ttd-tool-breadcrumb" aria-label="Breadcrumb">
      <a href="${isHe ? '/he' : '/'}">${isHe ? 'ראשי' : 'Home'}</a>
      <span>/</span>
      <a href="${isHe ? '/he/tools/llm-pricing-calculator' : '/tools/llm-pricing-calculator'}">${isHe ? 'מחשבון עלויות LLM' : 'LLM Pricing Calculator'}</a>
      ${focusModel ? `<span>/</span><span aria-current="page">${esc(focusModel.name)}</span>` : ''}
    </nav>`}

    <section class="ttd-tool-hero">
      <div class="ttd-tool-kicker">
        <i class="bi bi-calculator-fill" aria-hidden="true"></i>
        <span>${isHe ? 'כלי אינטראקטיבי למפתחים · מעודכן דצמבר 2026' : 'Interactive AI Engineering Tool · Updated Dec 2026'}</span>
      </div>
      <h1>${esc(meta.h1)}</h1>
      <p class="ttd-tool-lead">${esc(meta.description)}</p>
      <div class="ttd-answer-box">${answerSummaryHtml}</div>
    </section>

    <div class="ttd-toolbar">
      <div class="ttd-segmented" role="group" aria-label="${isHe ? 'בחירת מטבע' : 'Currency Switcher'}">
        <button type="button" class="ttd-seg-btn${isHe ? '' : ' active'}" data-currency-btn="USD" aria-pressed="${isHe ? 'false' : 'true'}">$ USD</button>
        <button type="button" class="ttd-seg-btn${isHe ? ' active' : ''}" data-currency-btn="ILS" aria-pressed="${isHe ? 'true' : 'false'}">₪ ILS (${USD_TO_ILS})</button>
      </div>

      <div class="ttd-action-group">
        <a id="calc-whatsapp-btn" class="ttd-btn-ghost" href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${meta.h1} — ${canonicalUrl}`)}" target="_blank" rel="noopener noreferrer" style="border-color:rgba(37,211,102,0.4);color:#4ade80;">
          <i class="bi bi-whatsapp" aria-hidden="true"></i>
          <span>WhatsApp</span>
        </a>
        <button type="button" id="calc-share-btn" class="ttd-btn-ghost">
          <i class="bi bi-link-45deg" aria-hidden="true"></i>
          <span>${isHe ? 'העתק קישור לחישוב' : 'Copy Shareable Link'}</span>
        </button>
        ${isEmbed ? '' : `
        <button type="button" id="calc-embed-toggle" class="ttd-btn-ghost">
          <i class="bi bi-code-slash" aria-hidden="true"></i>
          <span>${isHe ? 'הטמעת ווידג׳ט בחינם' : 'Embed Free Widget'}</span>
        </button>
        <a class="ttd-btn-ghost" href="${isHe ? enPath : hePath}">
          <i class="bi bi-translate" aria-hidden="true"></i>
          <span>${isHe ? 'English' : 'עברית'}</span>
        </a>`}
      </div>
    </div>

    <div id="calc-embed-box" class="ttd-embed-box" hidden>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.45rem;">
        <label for="calc-embed-snippet" style="display:block;font-size:0.84rem;font-weight:700;margin:0;">
          ${isHe ? 'העתיקו קוד HTML להטמעת המחשבון החי באתר או בבלוג שלכם (100% חינם):' : 'Copy this HTML snippet to embed the live calculator on your docs or blog (100% free):'}
        </label>
        <button type="button" id="calc-copy-embed-btn" class="ttd-btn-ghost" style="padding:0.28rem 0.65rem;font-size:0.78rem;">
          <i class="bi bi-clipboard-check" aria-hidden="true"></i>
          <span>${isHe ? 'העתק קוד הטמעה' : 'Copy Embed HTML'}</span>
        </button>
      </div>
      <textarea id="calc-embed-snippet" class="ttd-embed-code" rows="3" readonly onclick="this.select()" style="width:100%;font-family:monospace;resize:vertical;">${esc(embedIframeSnippet)}</textarea>
    </div>

    <!-- Interactive Monthly Production Simulator -->
    <div class="ttd-calc-grid">
      <section class="ttd-card" aria-labelledby="sim-controls-heading">
        <div class="ttd-card-header">
          <h2 id="sim-controls-heading" class="ttd-card-title">
            <i class="bi bi-sliders" aria-hidden="true"></i>
            <span>${isHe ? 'פרמטרים של נפח שימוש בפרודקשן' : 'Production Workload Parameters'}</span>
          </h2>
        </div>

        <div class="ttd-control-row">
          <div class="ttd-control-label">
            <label for="calc-reqs-input">${isHe ? 'קריאות API ביום (×30 בחודש)' : 'API Requests per Day (×30/mo)'}</label>
            <span id="calc-reqs-val" class="ttd-control-val">1,000 / ${isHe ? 'יום' : 'day'}</span>
          </div>
          <input id="calc-reqs-range" class="ttd-range" type="range" min="10" max="100000" step="50" value="1000" aria-label="${isHe ? 'מחוון קריאות ביום' : 'Requests per day slider'}">
          <input id="calc-reqs-input" class="ttd-num-input" type="number" min="1" max="5000000" value="1000">
        </div>

        <div class="ttd-control-row">
          <div class="ttd-control-label">
            <label for="calc-in-input">${isHe ? 'טוקני קלט ממוצעים לקריאה (Input / RAG)' : 'Avg Input Tokens per Request'}</label>
            <span id="calc-in-val" class="ttd-control-val">2,000 tok</span>
          </div>
          <input id="calc-in-range" class="ttd-range" type="range" min="100" max="50000" step="100" value="2000" aria-label="${isHe ? 'מחוון טוקני קלט' : 'Input tokens slider'}">
          <input id="calc-in-input" class="ttd-num-input" type="number" min="10" max="2000000" value="2000">
        </div>

        <div class="ttd-control-row">
          <div class="ttd-control-label">
            <label for="calc-out-input">${isHe ? 'טוקני פלט ממוצעים לקריאה (Output)' : 'Avg Output Tokens per Request'}</label>
            <span id="calc-out-val" class="ttd-control-val">600 tok</span>
          </div>
          <input id="calc-out-range" class="ttd-range" type="range" min="50" max="16000" step="50" value="600" aria-label="${isHe ? 'מחוון טוקני פלט' : 'Output tokens slider'}">
          <input id="calc-out-input" class="ttd-num-input" type="number" min="10" max="200000" value="600">
        </div>

        <div class="ttd-control-row">
          <div class="ttd-control-label">
            <label for="calc-cache-range">${isHe ? 'אחוז פגיעה ב-Prompt Cache (חיסכון 75%-90%)' : 'Prompt Cache Hit Rate (75%–90% off input)'}</label>
            <span id="calc-cache-val" class="ttd-control-val">30%</span>
          </div>
          <input id="calc-cache-range" class="ttd-range" type="range" min="0" max="95" step="5" value="30">
        </div>

        <div class="ttd-toggles-grid">
          <label class="ttd-check-card">
            <input id="calc-hebrew-check" type="checkbox"${isHe ? ' checked' : ''}>
            <div>
              <strong>${isHe ? 'שקלול "מס הטוקנים בעברית" (×1.85–×2.65)' : 'Simulate Hebrew / Non-Latin BPE Token Tax'}</strong>
              <div style="color:#9ca7ba;font-size:0.79rem;">${isHe ? 'מכפיל את כמות הטוקנים בפועל לפי יעילות הטוקנייזר של כל מודל בעברית' : 'Applies each model’s subword overhead multiplier relative to English text'}</div>
            </div>
          </label>

          <label class="ttd-check-card">
            <input id="calc-batch-check" type="checkbox">
            <div>
              <strong>${isHe ? 'שימוש ב-Batch API אסינכרוני (50% הנחה)' : 'Use Asynchronous Batch API (50% Discount)'}</strong>
              <div style="color:#9ca7ba;font-size:0.79rem;">${isHe ? 'מתאים לעיבודים ליליים, קטלוגים וסיכומי מידע שאינם דורשים תשובה מיידית' : 'Ideal for offline pipelines, evals, and bulk classification (<24h SLA)'}</div>
            </div>
          </label>
        </div>
      </section>

      <section class="ttd-card" aria-labelledby="sim-results-heading">
        <div class="ttd-card-header">
          <h2 id="sim-results-heading" class="ttd-card-title">
            <i class="bi bi-bar-chart-line-fill" aria-hidden="true"></i>
            <span>${isHe ? 'דירוג עלות חודשית משוערת (מהזול ליקר)' : 'Estimated Monthly Cost Ranking (Lowest First)'}</span>
          </h2>
        </div>
        <div id="calc-bars-container" class="ttd-bars-list">
          ${barsSsr}
        </div>
      </section>
    </div>

    <!-- Live Bilingual Prompt Tokenizer & Hebrew Token Tax Inspector -->
    <section class="ttd-card" style="margin-bottom:1.75rem;" aria-labelledby="tokenizer-heading">
      <div class="ttd-card-header">
        <h2 id="tokenizer-heading" class="ttd-card-title">
          <i class="bi bi-translate" aria-hidden="true"></i>
          <span>${isHe ? 'בודק טוקנים חי ו"מס הטוקנים בעברית" לפרומפט שלך' : 'Live Prompt Tokenizer & Hebrew Token Tax Inspector'}</span>
        </h2>
        <select id="tok-model-select" aria-label="${isHe ? 'בחירת מודל לבדיקת טוקנים' : 'Select model for tokenizer'}" style="max-width:100%;background:#0b0e14;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:0.4rem 0.65rem;font-size:0.85rem;">
          ${modelOptionsHtml}
        </select>
      </div>

      <div class="ttd-tokenizer-presets">
        <button type="button" class="ttd-preset-chip" data-prompt-preset="support_he">${isHe ? 'דוגמה: סוכן שירות בעברית' : 'Sample: Hebrew Support Agent'}</button>
        <button type="button" class="ttd-preset-chip" data-prompt-preset="rag_bilingual">${isHe ? 'דוגמה: ניתוח חוזה SaaS' : 'Sample: SaaS Contract JSON'}</button>
        <button type="button" class="ttd-preset-chip" data-prompt-preset="code_agent">${isHe ? 'דוגמה: סוכן קוד Backend' : 'Sample: Backend Refactor Prompt'}</button>
      </div>

      <label for="tok-prompt-input" class="visually-hidden">${isHe ? 'הדביקו פרומפט לבדיקת טוקנים' : 'Paste prompt text to count tokens'}</label>
      <textarea id="tok-prompt-input" class="ttd-prompt-textarea" dir="auto">${esc(defaultSamplePrompt)}</textarea>

      <div class="ttd-token-stats">
        <div class="ttd-stat-tile">
          <div class="ttd-stat-label">${isHe ? 'טוקנים משוערים במודל' : 'Estimated Model Tokens'}</div>
          <div id="tok-stat-estimated" class="ttd-stat-num">--</div>
        </div>
        <div class="ttd-stat-tile">
          <div class="ttd-stat-label">${isHe ? 'טוקנים למספר מילים זהה באנגלית' : 'English Equivalent Tokens'}</div>
          <div id="tok-stat-baseline" class="ttd-stat-num">--</div>
        </div>
        <div class="ttd-stat-tile is-tax">
          <div class="ttd-stat-label">${isHe ? 'תוספת "מס טוקנים" בעברית' : 'Hebrew Token Tax Overhead'}</div>
          <div id="tok-stat-tax" class="ttd-stat-num">--</div>
        </div>
        <div class="ttd-stat-tile">
          <div class="ttd-stat-label">${isHe ? 'עלות קלט ל-1,000 שליחות' : 'Input Cost per 1,000 Sends'}</div>
          <div id="tok-stat-cost" class="ttd-stat-num">--</div>
        </div>
      </div>

      <div style="margin-top:0.85rem;display:flex;justify-content:flex-end;">
        <button type="button" id="tok-apply-to-sim" class="ttd-btn-ghost">
          <i class="bi bi-arrow-up-circle" aria-hidden="true"></i>
          <span>${isHe ? 'הזן כמות טוקנים זו לסימולטור החודשי למעלה' : 'Apply Token Count to Monthly Simulator'}</span>
        </button>
      </div>
    </section>

    <!-- Full SSR Comparison Table -->
    <section aria-labelledby="full-table-heading">
      <h2 id="full-table-heading" style="font-size:1.28rem;font-weight:800;margin-bottom:0.85rem;">
        ${isHe ? 'טבלת השוואת מחירי API מלאה — כל 14 המודלים המובילים (דצמבר 2026)' : 'Complete Dec 2026 LLM API Pricing & Context Window Table (14 Models)'}
      </h2>
      <div class="ttd-table-wrap">
        <table class="ttd-data-table">
          <thead>
            <tr>
              <th>${isHe ? 'מודל וספק' : 'Model & Provider'}</th>
              <th>${isHe ? 'קלט / 1M' : 'Input / 1M'}</th>
              <th>${isHe ? 'קלט ב-Cache / 1M' : 'Cached / 1M'}</th>
              <th>${isHe ? 'פלט / 1M' : 'Output / 1M'}</th>
              <th>${isHe ? 'חלון הקשר' : 'Context'}</th>
              <th>${isHe ? 'מקדם עברית' : 'HE Tax'}</th>
              <th>${isHe ? 'עלות חודשית בסימולטור' : 'Simulated Monthly'}</th>
            </tr>
          </thead>
          <tbody id="calc-pricing-tbody">
            ${tableRowsSsr}
          </tbody>
        </table>
      </div>
    </section>

    ${isEmbed ? '' : `
    <!-- Programmatic Model Deep-Dive Pills -->
    <section aria-labelledby="model-pages-heading">
      <h2 id="model-pages-heading" style="font-size:1.12rem;font-weight:700;margin-bottom:0.75rem;">
        ${isHe ? 'מחשבונים ייעודיים לפי מודל:' : 'Dedicated Model Pricing Calculators:'}
      </h2>
      <div class="ttd-pill-cloud">
        ${pillLinksHtml}
      </div>
    </section>

    <!-- Cross-link to Live AI Status Radar -->
    <section class="ttd-card" style="margin-bottom:1.75rem;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;">
      <div>
        <h2 style="font-size:1.08rem;font-weight:800;margin:0 0 0.25rem;">
          ${isHe ? 'בודקים זמינות ויציבות לפני בחירת ספק API?' : 'Checking API Uptime & Latency Before Choosing a Provider?'}
        </h2>
        <p style="margin:0;font-size:0.88rem;color:#9ca7ba;">
          ${isHe ? 'צפו במוניטור התקלות וזמני התגובה החי של OpenAI, Anthropic, Gemini, Cursor ו-Cloudflare.' : 'View our real-time AI Status & Outage Radar tracking OpenAI, Claude, Gemini, Cursor, and Cloudflare.'}
        </p>
      </div>
      <a class="ttd-btn-ghost" href="${isHe ? '/he/status' : '/status'}">
        <i class="bi bi-activity" aria-hidden="true"></i>
        <span>${isHe ? 'למוניטור תקלות ה-AI החי ←' : 'Open Live AI Status Radar →'}</span>
      </a>
    </section>

    <!-- FAQ Section -->
    <section aria-labelledby="faq-heading">
      <h2 id="faq-heading" style="font-size:1.25rem;font-weight:800;margin-bottom:0.75rem;">
        ${isHe ? 'שאלות נפוצות על תמחור טוקנים וחיסכון ב-API' : 'Frequently Asked Questions — LLM API Billing & Optimization'}
      </h2>
      <div class="ttd-faq-list">
        ${faqs.map((f) => `<article class="ttd-faq-item"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></article>`).join('')}
      </div>
    </section>`}
  </main>

  <script id="server-pricing-catalog" type="application/json">${catalogPayloadJson}</script>
  <script src="/js/llm-pricing-calculator.js?v=${ASSET_VER}" defer></script>
  ${footerBlock}
</body>
</html>`;

  res.set('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
  res.type('text/html; charset=utf-8').status(200).send(html);
}

async function handleLlmPricingTool(req, res) {
  return serveLlmPricingPage(req, res, false);
}

async function handleHeLlmPricingTool(req, res) {
  return serveLlmPricingPage(req, res, true);
}

module.exports = {
  handleLlmPricingTool,
  handleHeLlmPricingTool,
};
