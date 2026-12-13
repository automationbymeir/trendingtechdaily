// functions/http/llmBenchmarks.js
// Bilingual SSR + Markdown Twin handler for Live LLM Benchmarks & Official Hebrew & RTL AI Index:
//   • EN: /benchmarks and /benchmarks/:slug
//   • HE: /he/benchmarks and /he/benchmarks/:slug

'use strict';

const {
  BENCHMARKS_LAST_UPDATED,
  getBenchmarkBySlug,
  queryBenchmarks,
} = require('../services/llmBenchmarksCatalog');
const { wantsMarkdown, setAgentDiscoveryHeaders, buildFrontmatter } = require('./agentNegotiation');
const { BASE_URL, ASSET_VER, esc, renderToolPageShell } = require('./toolPageChrome');

function extractSlug(rawPath, isHe) {
  const clean = String(rawPath || '').replace(/\.md$/i, '').replace(/\/+$/, '');
  const prefix = isHe ? '/he/benchmarks' : '/benchmarks';
  if (clean === prefix || clean === '') return '';
  if (clean.startsWith(prefix + '/')) return clean.slice(prefix.length + 1).toLowerCase();
  return '';
}

function buildMeta(focusModel, board, isHe) {
  if (focusModel) {
    if (isHe) {
      return {
        title: `ביצועי ${focusModel.name} ומדד העברית (${focusModel.hebrewIndex}/100) — SWE-bench ומתמטיקה | TrendingTech Daily`,
        h1: `דוח מבחני ביצועים ומדד העברית: ${focusModel.name}`,
        description: `ציוני Benchmark עדכניים ל-${focusModel.name} (${focusModel.provider}): ציון ${focusModel.hebrewIndex}/100 במדד העברית וה-RTL, ${focusModel.sweBenchPct}% ב-SWE-bench לקוד ו-${focusModel.mathGpqaPct}% במתמטיקה (מהירות ${focusModel.speedTps} טוקנים/שנייה).`,
      };
    }
    return {
      title: `${focusModel.name} Benchmarks (2026) — SWE-bench, GPQA, Speed & Multilingual Score | TrendingTech Daily`,
      h1: `${focusModel.name} Benchmark Report Card & Price-to-Performance`,
      description: `${focusModel.name} (${focusModel.provider}) 2026 benchmark scores: ${focusModel.sweBenchPct}% SWE-bench Verified, ${focusModel.mathGpqaPct}% GPQA Math/Science, ${focusModel.agentToolPct}% Agentic Tool Use, and ${focusModel.hebrewIndex}/100 Hebrew & RTL Index.`,
    };
  }

  if (isHe) {
    return {
      title: 'איזה מודל AI הכי טוב בעברית ולקוד? לוח Benchmarks ומדד העברית הרשמי (2026) | TrendingTech Daily',
      h1: 'לוח מבחני ביצועים למודלי AI ו"מדד העברית וה-RTL הרשמי"',
      description: `השוואת ביצועים מספרית בין 12 מודלי ה-AI המובילים (דצמבר 2026): מקום #1 בעברית (${board.leaders.bestHebrew}), מקום #1 בקוד (${board.leaders.bestCoding}), ואלוף העלות-תועלת (${board.leaders.bestValue}).`,
    };
  }

  return {
    title: 'LLM Benchmark Leaderboard (Dec 2026) — Coding, Agentic Tool Use, Pareto Value & Hebrew/RTL Index | TrendingTech Daily',
    h1: '2026 LLM Benchmark Leaderboard & Hebrew / RTL Intelligence Index',
    description: `Independent side-by-side LLM evaluation across SWE-bench Verified coding, GPQA reasoning, MCP tool-calling, output speed, and TrendingTech Daily's proprietary 0–100 Hebrew & RTL Engineering Index.`,
  };
}

function buildFaqs(focusModel, board, isHe) {
  if (isHe) {
    return [
      {
        q: 'איך נמדד "מדד העברית וה-RTL של TrendingTech Daily" (0–100)?',
        a: 'המדד משקלל 4 צירי הערכה מעשיים למפתחים ולארגונים בישראל: (1) דיוק בסיכום וניתוח מסמכים משפטיים ופיננסיים בעברית ללא הזיות; (2) כתיבת קוד ממשק RTL תיקני (CSS Logical Properties ודו-כיווניות טקסט); (3) טבעיות ניסוח עריכתית והבנת הקשר ישראלי; (4) יעילות הטוקנייזר בעברית.',
      },
      {
        q: 'איזה מודל AI הכי מומלץ היום לכתיבת קוד וסוכני פיתוח?',
        a: `בקצה העליון של הנדסת תוכנה רב-קובצית מובילים ${board.leaders.bestCoding} ו-Claude Sonnet 4.5 בציון SWE-bench והפעלת כלי MCP, בעוד שלעומסי פרודקשן בנפח גבוה Gemini 3.8 Flash מוביל במדד ה-Pareto (חוכמה לדולר).`,
      },
      {
        q: 'איזה מודל קוד פתוח משיג את הציונים הגבוהים ביותר?',
        a: 'DeepSeek V3.2 / R1 מוביל במתמטיקה ובכתיבת קוד מבין מודלי הקוד הפתוח, בעוד Llama 4 Maverick מצטיין במהירות תגובה (210 טוקנים לשנייה) ובחלון הקשר של מיליון טוקנים.',
      },
    ];
  }
  return [
    {
      q: 'What does the TrendingTech Daily Hebrew & RTL Index measure?',
      a: 'Our proprietary 0–100 index evaluates models across four real-world bilingual engineering dimensions: (1) factual accuracy on Hebrew legal/financial texts, (2) bug-free RTL CSS Logical Properties & bidi UI code generation, (3) idiomatic Hebrew editorial fluency, and (4) subword tokenizer efficiency.',
    },
    {
      q: 'How is the Pareto Value Score computed?',
      a: 'The Pareto Value Score divides each model’s 4-pillar Composite Intelligence Score (SWE-bench + GPQA + Agentic Tool Use + Multilingual/RTL) by log2(2 + Blended $/1M tokens), surfacing models that deliver near-frontier capability at a fraction of flagship API cost.',
    },
    {
      q: 'Which LLM leads on autonomous coding and MCP tool use in late 2026?',
      a: `${board.leaders.bestCoding} and Claude Sonnet 4.5 lead on SWE-bench Verified and multi-step MCP tool orchestration, while OpenAI o3 holds the highest formal math/GPQA score and Gemini 3.5 Pro leads 2M-token repository comprehension.`,
    },
  ];
}

async function serveBenchmarksPage(req, res, isHe) {
  const slug = extractSlug(req.path, isHe);
  let focusModel = null;
  if (slug) {
    focusModel = getBenchmarkBySlug(slug);
    if (!focusModel) {
      res.status(404).send(isHe ? 'דוח הביצועים למודל המבוקש לא נמצא.' : 'Requested model benchmark report not found.');
      return;
    }
  }

  const enPath = focusModel ? `/benchmarks/${focusModel.slug}` : '/benchmarks';
  const hePath = focusModel ? `/he/benchmarks/${focusModel.slug}` : '/he/benchmarks';
  const canonicalPath = isHe ? hePath : enPath;

  setAgentDiscoveryHeaders(res, { canonicalPath, markdownPath: `${canonicalPath}.md` });

  const board = queryBenchmarks({
    sortBy: req.query.sort || (isHe ? 'hebrew' : 'overall'),
    openWeightsOnly: req.query.open === '1',
  });

  if (req.query.format === 'json') {
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.status(200).json(focusModel ? { updatedAt: board.updatedAt, model: focusModel } : board);
    return;
  }

  const meta = buildMeta(focusModel, board, isHe);
  const faqs = buildFaqs(focusModel, board, isHe);

  if (wantsMarkdown(req)) {
    let md = buildFrontmatter({
      title: meta.title,
      description: meta.description,
      canonical: `${BASE_URL}${canonicalPath}`,
      lastUpdated: BENCHMARKS_LAST_UPDATED,
    });
    md += `# ${meta.h1}\n\n> ${meta.description}\n\n`;
    md += `| Rank | Model | Provider | Hebrew/RTL Index | SWE-bench (Code) | GPQA (Math) | Agent Tool Use | Speed | Blended $/1M |\n|---:|---|---|---:|---:|---:|---:|---:|---:|\n`;
    board.models.forEach((m, i) => {
      md += `| ${i + 1} | ${m.name} | ${m.provider} | ${m.hebrewIndex}/100 | ${m.sweBenchPct}% | ${m.mathGpqaPct}% | ${m.agentToolPct}% | ${m.speedTps} tok/s | $${m.blendedUsdPer1M} |\n`;
    });
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.type('text/markdown; charset=utf-8').status(200).send(md);
    return;
  }

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: meta.h1,
      description: meta.description,
      url: `${BASE_URL}${canonicalPath}`,
      dateModified: BENCHMARKS_LAST_UPDATED,
      license: 'https://creativecommons.org/licenses/by/4.0/',
      creator: { '@type': 'Organization', name: 'TrendingTech Daily', url: BASE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];

  const benchBase = isHe ? '/he/benchmarks/' : '/benchmarks/';
  const calcBase = isHe ? '/he/tools/llm-pricing-calculator/' : '/tools/llm-pricing-calculator/';
  const primaryField = isHe ? 'hebrewIndex' : 'compositeGlobal';

  const barsHtml = board.models.map((m, idx) => {
    const maxVal = Math.max(1, board.models[0][primaryField]);
    const pct = Math.max(6, Math.min(100, (m[primaryField] / maxVal) * 100));
    const isFocus = focusModel && focusModel.slug === m.slug ? ' is-highlighted' : '';
    return `<div class="ttd-bar-row${isFocus}">
      <div class="ttd-bar-top">
        <div>
          <span class="ttd-mono" style="color:#9ca7ba;margin-inline-end:0.4rem;">#${idx + 1}</span>
          <a class="ttd-bar-model" href="${benchBase}${esc(m.slug)}">${esc(m.name)}</a>
          <span class="ttd-bar-provider">· ${esc(m.provider)}</span>
        </div>
        <div class="ttd-bar-price"><span class="ttd-mono">${m[primaryField]}${isHe ? '/100' : '%'}</span></div>
      </div>
      <div class="ttd-bar-track"><div class="ttd-bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
      <div class="ttd-bar-meta">
        <span>${esc(isHe ? m.verdict_he : m.verdict_en)}</span>
        <a href="${calcBase}${esc(m.slug)}" style="color:#38bdf8;text-decoration:none;">$${m.blendedUsdPer1M}/1M →</a>
      </div>
    </div>`;
  }).join('');

  const tableRowsHtml = board.models.map((m, idx) => `
    <tr${focusModel && focusModel.slug === m.slug ? ' style="background:rgba(56,189,248,0.09);"' : ''}>
      <td class="ttd-mono">#${idx + 1}</td>
      <td><a href="${benchBase}${esc(m.slug)}" style="color:#fff;font-weight:700;text-decoration:none;">${esc(m.name)}</a><div style="font-size:0.75rem;color:#9ca7ba;">${esc(m.provider)}</div></td>
      <td><span class="ttd-bench-score-pill is-hebrew ttd-mono">${m.hebrewIndex}</span></td>
      <td class="ttd-mono">${m.sweBenchPct}%</td>
      <td class="ttd-mono">${m.mathGpqaPct}%</td>
      <td class="ttd-mono">${m.agentToolPct}%</td>
      <td class="ttd-mono">${m.speedTps} tok/s</td>
      <td class="ttd-mono"><a href="${calcBase}${esc(m.slug)}" style="color:#38bdf8;text-decoration:none;">$${m.blendedUsdPer1M}</a></td>
    </tr>`).join('');

  const focusDetailHtml = focusModel
    ? `<section class="ttd-card" style="margin-bottom:1.5rem;">
        <h2 class="ttd-card-title" style="margin-bottom:0.85rem;">
          <i class="bi bi-award-fill" aria-hidden="true"></i>
          <span>${isHe ? `פירוט ציוני "מדד העברית וה-RTL" עבור ${esc(focusModel.name)}` : `${esc(focusModel.name)} — Sub-Benchmark Breakdown`}</span>
        </h2>
        <div class="ttd-token-stats">
          <div class="ttd-stat-tile"><div class="ttd-stat-label">${isHe ? 'דיוק משפטי/פיננסי בעברית' : 'Hebrew Factual & Legal'}</div><div class="ttd-stat-num">${focusModel.hebrewBreakdown.nuanceLegal}/100</div></div>
          <div class="ttd-stat-tile"><div class="ttd-stat-label">${isHe ? 'כתיבת קוד UI ב-RTL' : 'RTL CSS & UI Coding'}</div><div class="ttd-stat-num">${focusModel.hebrewBreakdown.rtlUiCoding}/100</div></div>
          <div class="ttd-stat-tile"><div class="ttd-stat-label">${isHe ? 'ניסוח עריכתי וסלנג' : 'Editorial Fluency'}</div><div class="ttd-stat-num">${focusModel.hebrewBreakdown.idiomsEditorial}/100</div></div>
          <div class="ttd-stat-tile is-tax"><div class="ttd-stat-label">${isHe ? 'יעילות טוקנייזר בעברית' : 'Hebrew Token Efficiency'}</div><div class="ttd-stat-num">${focusModel.hebrewBreakdown.tokenEfficiency}/100</div></div>
        </div>
      </section>`
    : '';

  const mainInnerHtml = `
    <nav class="ttd-tool-breadcrumb" aria-label="Breadcrumb">
      <a href="${isHe ? '/he' : '/'}">${isHe ? 'ראשי' : 'Home'}</a>
      <span>/</span>
      <a href="${isHe ? '/he/benchmarks' : '/benchmarks'}">${isHe ? 'לוח Benchmarks ומדד העברית' : 'LLM Benchmarks'}</a>
      ${focusModel ? `<span>/</span><span aria-current="page">${esc(focusModel.name)}</span>` : ''}
    </nav>

    <section class="ttd-tool-hero">
      <div class="ttd-tool-kicker">
        <i class="bi bi-trophy-fill" aria-hidden="true"></i>
        <span>${isHe ? 'מאגר דאטה מקורי · מדד העברית הרשמי ב-AI (דצמבר 2026)' : 'Original Benchmark Dataset · Updated Dec 2026'}</span>
      </div>
      <h1>${esc(meta.h1)}</h1>
      <p class="ttd-tool-lead">${esc(meta.description)}</p>
      <div class="ttd-answer-box">
        ${isHe
          ? `<strong>מובילי הדירוג הנוכחיים:</strong> בעברית וב-RTL מוביל <strong>${esc(board.leaders.bestHebrew)}</strong> (<span class="ttd-mono">95.4/100</span>), בפיתוח תוכנה (SWE-bench) מוביל <strong>${esc(board.leaders.bestCoding)}</strong> (<span class="ttd-mono">79.4%</span>), ובמדד העלות-תועלת (Pareto) מוביל <strong>${esc(board.leaders.bestValue)}</strong>.`
          : `<strong>Current Category Leaders:</strong> Best for Software Engineering & Hebrew/RTL: <strong>${esc(board.leaders.bestCoding)}</strong> (<span class="ttd-mono">79.4% SWE-bench · 95.4/100 HE</span>); #1 Price-to-Performance Pareto Winner: <strong>${esc(board.leaders.bestValue)}</strong>.`}
      </div>
    </section>

    ${focusDetailHtml}

    <div class="ttd-toolbar">
      <div class="ttd-segmented" style="display:flex;flex-wrap:wrap;" role="group" aria-label="Sort benchmarks">
        <button type="button" class="ttd-seg-btn${isHe ? ' active' : ''}" data-bench-sort="hebrew" aria-pressed="${isHe ? 'true' : 'false'}">${isHe ? 'מדד העברית 🇮🇱' : 'Hebrew & RTL'}</button>
        <button type="button" class="ttd-seg-btn${isHe ? '' : ' active'}" data-bench-sort="overall" aria-pressed="${isHe ? 'false' : 'true'}">${isHe ? 'משוקלל כללי' : 'Overall'}</button>
        <button type="button" class="ttd-seg-btn" data-bench-sort="coding" aria-pressed="false">${isHe ? 'קוד (SWE-bench)' : 'Coding'}</button>
        <button type="button" class="ttd-seg-btn" data-bench-sort="math" aria-pressed="false">${isHe ? 'מתמטיקה (GPQA)' : 'Math'}</button>
        <button type="button" class="ttd-seg-btn" data-bench-sort="agents" aria-pressed="false">${isHe ? 'סוכנים ו-MCP' : 'Agents'}</button>
        <button type="button" class="ttd-seg-btn" data-bench-sort="value" aria-pressed="false">${isHe ? 'עלות-תועלת (Pareto)' : 'Best Value'}</button>
      </div>

      <div class="ttd-action-group">
        <label class="ttd-btn-ghost" style="margin:0;">
          <input id="bench-open-only-check" type="checkbox" style="accent-color:#e50914;">
          <span>${isHe ? 'קוד פתוח בלבד' : 'Open-Weights Only'}</span>
        </label>
        <a class="ttd-btn-ghost" href="${isHe ? enPath : hePath}">
          <i class="bi bi-translate" aria-hidden="true"></i>
          <span>${isHe ? 'English' : 'עברית'}</span>
        </a>
      </div>
    </div>

    <section class="ttd-card" style="margin-bottom:1.75rem;" aria-labelledby="bench-visual-heading">
      <div class="ttd-card-header">
        <h2 id="bench-visual-heading" class="ttd-card-title">
          <i class="bi bi-bar-chart-steps" aria-hidden="true"></i>
          <span>${isHe ? 'דירוג חי לפי המשימה שנבחרה' : 'Live Leaderboard Ranking'}</span>
        </h2>
      </div>
      <div id="bench-bars-container" class="ttd-bars-list">${barsHtml}</div>
    </section>

    <section aria-labelledby="bench-table-heading">
      <h2 id="bench-table-heading" style="font-size:1.25rem;font-weight:800;margin-bottom:0.85rem;">
        ${isHe ? 'טבלת ציוני Benchmarks מלאה (דצמבר 2026)' : 'Complete Multi-Benchmark Matrix (December 2026)'}
      </h2>
      <div class="ttd-table-wrap">
        <table class="ttd-data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>${isHe ? 'מודל' : 'Model'}</th>
              <th>${isHe ? 'מדד העברית' : 'Hebrew/RTL'}</th>
              <th>SWE-bench</th>
              <th>GPQA</th>
              <th>${isHe ? 'סוכנים' : 'Agents'}</th>
              <th>${isHe ? 'מהירות' : 'Speed'}</th>
              <th>${isHe ? 'מחיר משוקלל / 1M' : 'Blended / 1M'}</th>
            </tr>
          </thead>
          <tbody id="bench-table-tbody">${tableRowsHtml}</tbody>
        </table>
      </div>
    </section>

    <section aria-labelledby="bench-pills-heading">
      <h2 id="bench-pills-heading" style="font-size:1.1rem;font-weight:700;margin-bottom:0.75rem;">
        ${isHe ? 'כרטיסי ביצועים מפורטים לפי מודל:' : 'Individual Model Benchmark Report Cards:'}
      </h2>
      <div class="ttd-pill-cloud">
        ${board.models.map((m) => `<a class="ttd-pill-link${focusModel && focusModel.slug === m.slug ? ' active' : ''}" href="${benchBase}${esc(m.slug)}">${esc(m.name)}</a>`).join('')}
      </div>
    </section>

    <section aria-labelledby="bench-faq-heading">
      <h2 id="bench-faq-heading" style="font-size:1.25rem;font-weight:800;margin-bottom:0.75rem;">
        ${isHe ? 'מתודולוגיה ושאלות נפוצות' : 'Methodology & Frequently Asked Questions'}
      </h2>
      <div class="ttd-faq-list">
        ${faqs.map((f) => `<article class="ttd-faq-item"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></article>`).join('')}
      </div>
    </section>
  `;

  const payloadJson = JSON.stringify({
    lang: isHe ? 'he' : 'en',
    focusSlug: focusModel ? focusModel.slug : '',
    models: board.models,
  }).replace(/</g, '\\u003c');

  const html = renderToolPageShell({
    isHe,
    title: meta.title,
    description: meta.description,
    enPath,
    hePath,
    jsonLd,
    mainInnerHtml,
    extraFooterScripts: `<script id="server-benchmarks-catalog" type="application/json">${payloadJson}</script>
  <script src="/js/llm-benchmarks.js?v=${ASSET_VER}" defer></script>`,
  });

  res.set('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
  res.type('text/html; charset=utf-8').status(200).send(html);
}

module.exports = {
  handleLlmBenchmarks: (req, res) => serveBenchmarksPage(req, res, false),
  handleHeLlmBenchmarks: (req, res) => serveBenchmarksPage(req, res, true),
};
