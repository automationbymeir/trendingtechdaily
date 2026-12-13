// functions/http/aiToolsGuidePage.js
// Modern 2026 Bilingual SSR + Markdown Twin Guide for:
//   • HE: /he/ai-tools/guide (and /he/ai-tools/guide.md)
//   • EN: /ai-tools/guide (and /ai-tools/guide.md)
// Rebuilt from scratch on the unified dark editorial tools-hub design system
// (no vertical explainer video), featuring an interactive 30-second AI Stack
// Recommender and direct deep-links into all 5 interactive tools & data hubs.

'use strict';

const { wantsMarkdown, setAgentDiscoveryHeaders, buildFrontmatter } = require('./agentNegotiation');
const { BASE_URL, ASSET_VER, esc, renderToolPageShell } = require('./toolPageChrome');

const GUIDE_UPDATED = '2026-12-14';

function buildGuideMeta(isHe) {
  if (isHe) {
    return {
      title: 'המדריך המעשי לבחירת כלי AI, מודלים ותשתית סוכנים (2026) | TrendingTech Daily',
      h1: 'המדריך המלא לבחירת מודלי AI, כלי פיתוח ושרתי MCP (2026)',
      description: 'איך מרכיבים סטאק AI חכם ב-2026 בלי לבזבז תקציב: אשף אינטראקטיבי לבחירת מודל וכלי עבודה ב-30 שניות, השוואת מדד העברית, חישוב עלויות טוקנים ב-₪/$, בדיקת VRAM למודלים מקומיים ומחולל mcp_config.json.',
    };
  }
  return {
    title: 'The 2026 Practical AI Tools, LLM & MCP Stack Blueprint | TrendingTech Daily',
    h1: 'The 2026 Practical Blueprint for Choosing AI Models, Tools & MCP Stacks',
    description: 'Build a high-ROI 2026 AI workflow without guesswork: interactive 30-second AI stack recommender, live LLM token cost simulator, SWE-bench & multilingual benchmarks, local GPU/Mac VRAM calculator, and 1-click MCP config builder.',
  };
}

function buildGuideFaqs(isHe) {
  if (isHe) {
    return [
      {
        q: 'איך בוחרים בין מנוי צ׳אט חודשי ($20) לבין חיבור מפתח API ישיר?',
        a: 'לשימוש אישי יומיומי בכתיבה, מחקר וקוד — מנוי קבוע ב-Claude, ChatGPT או Cursor משתלם ופשוט יותר. לעומת זאת, כשבונים מוצר תוכנה, אוטומציה עסקית או סוכן שמטפל באלפי פניות, חיבור API עם Prompt Caching וניתוב למודלים מהירים (כמו Gemini 3.8 Flash) חוסך עד 80% מהעלות — בדקו זאת במחשבון עלויות ה-LLM שלנו.',
      },
      {
        q: 'מה ההבדל בין מודל ענן מסחרי לבין מודל קוד פתוח מקומי ב-Ollama?',
        a: 'מודלי ענן מובילים (Claude Opus/Sonnet 5.5, Gemini 4 Ultra/Pro, OpenAI GPT-5.4) מספקים כיום את השיא בהיסק רב-שלבי ובניסוח עברי, אך דורשים שליחת הטקסט לשרתי הספק. מודלים מקומיים (כגון Gemma 4 27B או Qwen 4 35B-A3B MoE) רצים 100% על כרטיס המסך או ה-Mac שלכם ללא עלות לכל טוקן וללא יציאת מידע רגיש מהמחשב.',
      },
      {
        q: 'למה כדאי לחבר שרתי MCP לעורך הקוד במקום להעתיק ולהדביק מידע לצ׳אט?',
        a: 'פרוטוקול MCP מאפשר לסוכן הקוד לקרוא בזמן אמת את הסכמה המדויקת של מסד הנתונים, את קובץ העיצוב ב-Figma, את התיעוד העדכני של הספרייה ואת לוג השגיאות — מה שמונע הזיות קוד וחוסך עשרות העתקות ידניות בכל יום עבודה.',
      },
    ];
  }

  return [
    {
      q: 'When should I use a $20/mo AI subscription versus direct pay-per-token API keys?',
      a: 'Use flat-rate subscriptions (Claude Pro/Max, ChatGPT Plus, Cursor) for interactive human-in-the-loop coding and research. Switch to direct API keys with Prompt Caching and model routing (e.g. Gemini 3.8 Flash for 80% of traffic, Sonnet 4.5 / o3 for hard reasoning) when building automated workflows or SaaS features—verify exact monthly spend in our LLM Pricing Calculator.',
    },
    {
      q: 'When does running a local open-weight LLM beat calling a cloud API?',
      a: 'Local execution via Ollama or vLLM wins when handling regulated or confidential data (zero cloud egress), working offline, or running continuous background classification on hardware you already own (24GB+ RTX GPU or 32GB+ Apple Silicon Mac). Check exact fit and tok/s speed in our Local VRAM Simulator.',
    },
    {
      q: 'Why is Model Context Protocol (MCP) essential for 2026 coding agents?',
      a: 'MCP eliminates manual copy-pasting and stale training-cutoff hallucinations by giving your IDE agent live, permission-scoped access to GitHub PRs, database schemas, Figma tokens, Playwright browser tests, and live status/pricing APIs.',
    },
  ];
}

function renderGuideMarkdown(isHe, canonicalPath) {
  const meta = buildGuideMeta(isHe);
  const p = isHe ? '/he' : '';
  let md = buildFrontmatter({
    title: meta.title,
    description: meta.description,
    canonical: `${BASE_URL}${canonicalPath}`,
    lastUpdated: GUIDE_UPDATED,
  });

  md += `# ${meta.h1}\n\n> ${meta.description}\n\n`;
  md += isHe
    ? `## ארגז הכלים האינטראקטיבי של TrendingTech Daily\n\n`
    : `## TrendingTech Daily Interactive Decision & Telemetry Suite\n\n`;

  md += `- **${isHe ? 'מחשבון עלויות LLM API ומס הטוקנים בעברית' : 'LLM API Pricing & Multilingual Token Tax Calculator'}**: ${BASE_URL}${p}/tools/llm-pricing-calculator\n`;
  md += `- **${isHe ? 'לוח Benchmarks ומדד העברית הרשמי ב-AI' : 'LLM Benchmark Leaderboard & Hebrew/RTL Index'}**: ${BASE_URL}${p}/benchmarks\n`;
  md += `- **${isHe ? 'מחשבון חומרה ו-VRAM למודלים מקומיים (Ollama)' : 'Local LLM Hardware & VRAM Simulator'}**: ${BASE_URL}${p}/tools/vram-calculator\n`;
  md += `- **${isHe ? 'ספריית שרתי MCP רשמיים ומחולל mcp_config.json' : 'Official MCP Servers Directory & 1-Click JSON Builder'}**: ${BASE_URL}${p}/mcp-servers\n`;
  md += `- **${isHe ? 'מוניטור סטטוס ותקלות AI בזמן אמת' : 'Live AI & Cloud Infrastructure Status Radar'}**: ${BASE_URL}${p}/status\n`;
  md += `- **${isHe ? 'מאגר 100 כלי ה-AI המלא' : 'Curated 100-Tool AI Directory'}**: ${BASE_URL}${p}/ai-tools\n`;
  md += `- **${isHe ? 'מילון מונחי ה-AI' : 'AI Engineering Glossary'}**: ${BASE_URL}${p}/ai-tools/glossary\n\n`;

  md += `## FAQ\n\n`;
  for (const f of buildGuideFaqs(isHe)) {
    md += `### ${f.q}\n${f.a}\n\n`;
  }
  return md;
}

async function serveAiToolsGuidePage(req, res, isHe) {
  const enPath = '/ai-tools/guide';
  const hePath = '/he/ai-tools/guide';
  const canonicalPath = isHe ? hePath : enPath;
  const p = isHe ? '/he' : '';

  setAgentDiscoveryHeaders(res, {
    canonicalPath,
    markdownPath: `${canonicalPath}.md`,
  });

  if (wantsMarkdown(req)) {
    res.set('Cache-Control', 'public, max-age=600, s-maxage=3600');
    res.type('text/markdown; charset=utf-8').status(200).send(renderGuideMarkdown(isHe, canonicalPath));
    return;
  }

  const meta = buildGuideMeta(isHe);
  const faqs = buildGuideFaqs(isHe);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: meta.h1,
      description: meta.description,
      url: `${BASE_URL}${canonicalPath}`,
      dateModified: GUIDE_UPDATED,
      inLanguage: isHe ? 'he-IL' : 'en-US',
      author: { '@type': 'Organization', name: 'TrendingTech Daily', url: BASE_URL },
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

  const hubs = isHe
    ? [
        {
          icon: 'bi-calculator-fill',
          badge: 'חיסכון ב-API · ₪ / $',
          title: 'מחשבון עלויות LLM ו"מס הטוקנים בעברית"',
          desc: 'הדביקו פרומפט בעברית או באנגלית, מדדו כמה טוקנים נוספים הוא צורך בעברית, וחשבו תקציב חודשי ל-12 מודלים כולל Prompt Caching ו-Batch API.',
          cta: 'פתחו את מחשבון העלויות ←',
          href: '/he/tools/llm-pricing-calculator',
        },
        {
          icon: 'bi-trophy-fill',
          badge: 'דאטה מקורי · 0–100',
          title: 'לוח Benchmarks ו"מדד העברית הרשמי"',
          desc: 'מי באמת מוביל בעברית, ב-RTL, בכתיבת קוד (SWE-bench) ובמתמטיקה? טבלת ביצועים חיה כולל סינון עלות-תועלת (Pareto) וקוד פתוח.',
          cta: 'לדירוג המודלים המלא ←',
          href: '/he/benchmarks',
        },
        {
          icon: 'bi-gpu-card',
          badge: 'Ollama · RTX & Mac M4',
          title: 'מחשבון חומרה ו-VRAM ל-AI מקומי',
          desc: 'בדקו אילו מודלי קוד פתוח (Gemma 3, Qwen 3, DeepSeek-R1, Llama 4) ירוצו חלק על ה-Mac או כרטיס המסך שלכם ובאיזו מהירות טוקנים לשנייה.',
          cta: 'בדקו תאימות חומרה ←',
          href: '/he/tools/vram-calculator',
        },
        {
          icon: 'bi-plug-fill',
          badge: 'Cursor · VS Code · Claude',
          title: 'ספריית שרתי MCP ומחולל קובץ JSON',
          desc: 'סמנו ב-Checkbox שרתי MCP רשמיים ומאומתים (GitHub, Firebase, Cloudflare, Figma, TrendingTech Daily) וקבלו קובץ קונפיגורציה מוכן להדבקה.',
          cta: 'בנו קובץ mcp_config.json ←',
          href: '/he/mcp-servers',
        },
        {
          icon: 'bi-broadcast-pin',
          badge: 'ניטור חי כל 5 דקות',
          title: 'מוניטור סטטוס ותקלות AI בזמן אמת',
          desc: 'בדקו אם ChatGPT, Claude, Gemini, Cursor או Cloudflare חווים כרגע תקלה או איטיות, צפו בזמני תגובה ב-ms וקבלו המלצה לחלופה פעילה.',
          cta: 'ללוח הסטטוס החי ←',
          href: '/he/status',
        },
        {
          icon: 'bi-grid-1x2-fill',
          badge: '100+ כלים · השוואות · מילון',
          title: 'מאגר כלי ה-AI, השוואות ומילון המונחים',
          desc: 'סינון מהיר של כלי פיתוח, סוכנים ומסגרות קוד פתוח — כולל הוראות התקנה מהירות, השוואות ראש-בראש ומילון של 35 מונחי יסוד בעברית.',
          cta: 'למאגר כלי ה-AI המלא ←',
          href: '/he/ai-tools',
        },
      ]
    : [
        {
          icon: 'bi-calculator-fill',
          badge: 'API ROI · USD & ILS',
          title: 'LLM API Cost & Multilingual Token Calculator',
          desc: 'Paste any prompt to measure non-Latin BPE token overhead and simulate monthly production API costs across 12 models with Prompt Caching & Batch 50% discounts.',
          cta: 'Open Cost Calculator →',
          href: '/tools/llm-pricing-calculator',
        },
        {
          icon: 'bi-trophy-fill',
          badge: 'Original Dataset · Dec 2026',
          title: 'LLM Benchmarks & Hebrew / RTL Index',
          desc: 'Compare 12 frontier and open-weight models across SWE-bench Verified coding, GPQA math, MCP tool use, Pareto value, and our 0–100 Hebrew/RTL Index.',
          cta: 'Explore Benchmarks →',
          href: '/benchmarks',
        },
        {
          icon: 'bi-gpu-card',
          badge: 'Ollama · NVIDIA & Apple M4',
          title: 'Local LLM Hardware & VRAM Simulator',
          desc: 'Calculate exact weights + KV cache memory footprint and estimated tokens/sec for Gemma 3, Qwen 3, DeepSeek-R1, and Llama 4 on your GPU or Mac.',
          cta: 'Check Your Hardware →',
          href: '/tools/vram-calculator',
        },
        {
          icon: 'bi-plug-fill',
          badge: 'Cursor · VS Code · Claude',
          title: 'Verified MCP Servers & 1-Click JSON Builder',
          desc: 'Select official Model Context Protocol servers (GitHub, Cloudflare, Firebase, Figma, TrendingTech Daily) and generate a ready-to-paste config file.',
          cta: 'Build mcp_config.json →',
          href: '/mcp-servers',
        },
        {
          icon: 'bi-broadcast-pin',
          badge: '5-Minute Live Telemetry',
          title: 'Live AI & Cloud Infrastructure Status Radar',
          desc: 'Real-time outage detection, edge latency in milliseconds, community issue reports, and working fallback alternatives across 8 core platforms.',
          cta: 'Check Live Status →',
          href: '/status',
        },
        {
          icon: 'bi-grid-1x2-fill',
          badge: '100+ Tools · Glossary · Vs',
          title: 'Curated AI Tools Directory & Glossary',
          desc: 'Filter vetted coding agents, open-source repositories, and workflow tools with CLI quick-starts, side-by-side comparisons, and plain-language definitions.',
          cta: 'Browse AI Directory →',
          href: '/ai-tools',
        },
      ];

  const hubsHtml = hubs.map((h) => `
    <a class="ttd-hub-card" href="${h.href}">
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.75rem;">
          <span class="ttd-hub-icon"><i class="bi ${h.icon}" aria-hidden="true"></i></span>
          <span class="ttd-badge-mini">${esc(h.badge)}</span>
        </div>
        <h3 style="font-size:1.06rem;font-weight:800;color:#fff;margin:0 0 0.45rem;">${esc(h.title)}</h3>
        <p style="font-size:0.87rem;color:#cbd5e1;line-height:1.58;margin:0;">${esc(h.desc)}</p>
      </div>
      <span class="ttd-hub-cta">${esc(h.cta)}</span>
    </a>`).join('');

  const mainInnerHtml = `
    <nav class="ttd-tool-breadcrumb" aria-label="Breadcrumb">
      <a href="${isHe ? '/he' : '/'}">${isHe ? 'ראשי' : 'Home'}</a>
      <span>/</span>
      <a href="${p}/ai-tools">${isHe ? 'כלי AI' : 'AI Tools'}</a>
      <span>/</span>
      <span aria-current="page">${isHe ? 'המדריך המעשי לסטאק AI' : '2026 AI Stack Blueprint'}</span>
    </nav>

    <section class="ttd-tool-hero">
      <div class="ttd-tool-kicker">
        <i class="bi bi-compass-fill" aria-hidden="true"></i>
        <span>${isHe ? 'מדריך ארכיטקטורה וכלי עבודה · מהדורת דצמבר 2026' : 'Practical AI Engineering Blueprint · Dec 2026 Edition'}</span>
      </div>
      <h1>${esc(meta.h1)}</h1>
      <p class="ttd-tool-lead">${esc(meta.description)}</p>
      <div class="ttd-answer-box">
        ${isHe
          ? `<strong>כלל הזהב לדצמבר 2026:</strong> אל תבחרו כלי AI לפי באזז ברשתות — התאימו כל שכבה למשימה ומדדו אותה במספרים: <strong>Claude Sonnet/Opus 5.5</strong> ו-<strong>Gemini 4 Ultra/Pro</strong> להנדסת תוכנה וניסוח עברי עילאי (<a href="/he/benchmarks" style="color:#38bdf8;">97.6 במדד העברית</a>), <strong>Claude Haiku 5.5 / GPT-5 Mini / Gemini 4 Flash</strong> לעומסי API בנפח גבוה (<a href="/he/tools/llm-pricing-calculator" style="color:#38bdf8;">החל מ-$0.10/1M טוקנים</a>), <strong>Gemma 4 / Qwen 4 MoE</strong> להרצה מקומית פרטית (<a href="/he/tools/vram-calculator" style="color:#38bdf8;">מחשבון VRAM</a>), ושרתי <strong>MCP רשמיים</strong> לחיבור ישיר לקוד ולדאטה.`
          : `<strong>The Dec 2026 Golden Rule:</strong> Stop picking AI tools from social hype—match each layer to verifiable telemetry: <strong>Claude Opus/Sonnet 5.5</strong>, <strong>Gemini 4 Ultra/Pro</strong> &amp; <strong>GPT-5.4</strong> for frontier software engineering (<a href="/benchmarks" style="color:#38bdf8;">88.4% SWE-bench</a>), <strong>Claude Haiku 5.5 / GPT-5 Mini</strong> for high-volume API throughput (<a href="/tools/llm-pricing-calculator" style="color:#38bdf8;">from $0.10/1M input</a>), <strong>Gemma 4 / Qwen 4 MoE</strong> for private local inference (<a href="/tools/vram-calculator" style="color:#38bdf8;">VRAM Simulator</a>), and verified <strong>MCP servers</strong> for live tool access.`}
      </div>
    </section>

    <div class="ttd-toolbar">
      <div class="ttd-action-group">
        <a class="ttd-btn-ghost" href="${p}/ai-tools">
          <i class="bi bi-grid" aria-hidden="true"></i>
          <span>${isHe ? 'למאגר 100 כלי ה-AI' : '100-Tool Directory'}</span>
        </a>
        <a class="ttd-btn-ghost" href="${p}/ai-tools/glossary">
          <i class="bi bi-journal-code" aria-hidden="true"></i>
          <span>${isHe ? 'מילון מונחי AI (35 מונחים)' : 'AI Glossary (35 Terms)'}</span>
        </a>
        <a class="ttd-btn-ghost" href="${p}/compare">
          <i class="bi bi-intersect" aria-hidden="true"></i>
          <span>${isHe ? 'השוואות A מול B' : 'A vs B Comparisons'}</span>
        </a>
      </div>
      <a class="ttd-btn-ghost" href="${isHe ? enPath : hePath}">
        <i class="bi bi-translate" aria-hidden="true"></i>
        <span>${isHe ? 'English Guide' : 'למדריך בעברית'}</span>
      </a>
    </div>

    <!-- Interactive 30-Second AI Stack Recommender -->
    <section id="ai-guide-wizard" data-lang="${isHe ? 'he' : 'en'}" class="ttd-card" style="margin-bottom:2rem;" aria-labelledby="wizard-heading">
      <div class="ttd-card-header">
        <h2 id="wizard-heading" class="ttd-card-title">
          <i class="bi bi-magic" aria-hidden="true"></i>
          <span>${isHe ? 'אשף החלטה ב-30 שניות: איזה סטאק וכלי מתאים בדיוק למשימה שלך?' : '30-Second Interactive AI Stack Recommender'}</span>
        </h2>
      </div>

      <div style="margin-bottom:0.4rem;font-size:0.84rem;font-weight:700;color:#cbd5e1;">
        ${isHe ? '1. מה המטרה המרכזית שלך?' : '1. What are you building or solving today?'}
      </div>
      <div class="ttd-wizard-options" role="group" aria-label="${isHe ? 'בחירת משימה' : 'Select primary goal'}">
        <button type="button" class="ttd-wizard-chip active" data-guide-goal="coding" aria-pressed="true">${isHe ? '💻 פיתוח תוכנה וסוכני קוד' : '💻 Software Engineering & Code'}</button>
        <button type="button" class="ttd-wizard-chip" data-guide-goal="hebrew_content" aria-pressed="false">${isHe ? '✍️ תוכן, מחקר ומסמכים בעברית' : '✍️ Multilingual / Hebrew Docs & Research'}</button>
        <button type="button" class="ttd-wizard-chip" data-guide-goal="saas_api" aria-pressed="false">${isHe ? '🚀 מוצר SaaS / אוטומציית API' : '🚀 Production SaaS & API Pipelines'}</button>
        <button type="button" class="ttd-wizard-chip" data-guide-goal="agents_mcp" aria-pressed="false">${isHe ? '🔌 חיבור AI ל-DB, Figma ו-GitHub (MCP)' : '🔌 Connecting Agents via MCP'}</button>
      </div>

      <div style="margin-bottom:0.4rem;font-size:0.84rem;font-weight:700;color:#cbd5e1;">
        ${isHe ? '2. מה סדר העדיפויות שלך בתקציב ובפרטיות?' : '2. What is your cost & data-privacy posture?'}
      </div>
      <div class="ttd-wizard-options" role="group" aria-label="${isHe ? 'בחירת תקציב ופרטיות' : 'Select cost and privacy posture'}">
        <button type="button" class="ttd-wizard-chip" data-guide-mode="budget" aria-pressed="false">${isHe ? '⚡ חיסכון מרבי בעלויות' : '⚡ Maximum Cost Efficiency'}</button>
        <button type="button" class="ttd-wizard-chip active" data-guide-mode="balanced" aria-pressed="true">${isHe ? '🏆 פרודקשן מאוזן (מומלץ)' : '🏆 Best Production ROI (Recommended)'}</button>
        <button type="button" class="ttd-wizard-chip" data-guide-mode="local" aria-pressed="false">${isHe ? '🔒 100% מקומי ופרטי (ללא ענן)' : '🔒 100% Private Local / Self-Hosted'}</button>
      </div>

      <div class="ttd-wizard-result" aria-live="polite">
        <div style="font-size:0.76rem;text-transform:uppercase;letter-spacing:0.04em;color:#38bdf8;font-weight:800;margin-bottom:0.3rem;">
          ${isHe ? 'ההמלצה המותאמת עבורך:' : 'Recommended 2026 Stack:'}
        </div>
        <h3 id="guide-rec-title" style="font-size:1.12rem;font-weight:800;color:#fff;margin:0 0 0.45rem;">
          ${isHe ? 'סטאק הפיתוח המומלץ לדצמבר 2026: Claude Sonnet 5.5 + Cursor + שרתי MCP רשמיים' : 'Recommended Dec 2026 Engineering Stack: Claude Sonnet 5.5 + Cursor + Official MCP'}
        </h3>
        <p id="guide-rec-desc" style="font-size:0.9rem;color:#dbe3f0;line-height:1.6;margin:0 0 0.9rem;">
          ${isHe
            ? 'Claude Sonnet 5.5 ($2/$10 וחלון 1M) מוביל בפיתוח יומיומי, כתיבת RTL תיקני והפעלת כלי MCP (85.6% ב-SWE-bench ו-96.2 במדד העברית), עם קריאת Cache ב-$0.10 בלבד למיליון טוקנים.'
            : 'Claude Sonnet 5.5 ($2/$10, 1M context) leads daily software engineering (85.6% SWE-bench, 92.1% MCP tool use) with $0.10/1M Prompt Cache reads.'}
        </p>
        <div id="guide-rec-links" class="ttd-action-group">
          <a class="ttd-btn-ghost" href="${p}/benchmarks/claude-sonnet-5-5" style="background:var(--ttd-tool-accent);border-color:var(--ttd-tool-accent);color:#fff;">
            <span>${isHe ? 'כרטיס הביצועים של Claude Sonnet 5.5' : 'Claude Sonnet 5.5 Benchmark Card'}</span>
          </a>
          <a class="ttd-btn-ghost" href="${p}/mcp-servers">
            <span>${isHe ? 'בנו קובץ .cursor/mcp.json בלחיצה' : 'Build .cursor/mcp.json in 1 Click'}</span>
          </a>
          <a class="ttd-btn-ghost" href="${p}/status">
            <span>${isHe ? 'בדיקת סטטוס זמינות Cursor ו-Claude' : 'Live Cursor & Claude Status'}</span>
          </a>
        </div>
      </div>
    </section>

    <!-- All 6 Interactive Hubs & Tools Grid -->
    <section aria-labelledby="tools-suite-heading">
      <h2 id="tools-suite-heading" style="font-size:1.32rem;font-weight:800;margin-bottom:0.35rem;">
        ${isHe ? 'מרכז הכלים והמחשבונים החיים של האתר' : 'Interactive AI Engineering Calculators & Live Radars'}
      </h2>
      <p style="color:#9ca7ba;font-size:0.92rem;margin-bottom:1rem;">
        ${isHe ? 'כל מדור בנוי על נתונים מספריים חיים — ללא הרשמה וללא ניחושים:' : 'Every hub below runs live zero-login math and telemetry:'}
      </p>
      <div class="ttd-guide-hub-grid">
        ${hubsHtml}
      </div>
    </section>

    <!-- 4 Architectural Layers Table (SSR GEO Magnet) -->
    <section aria-labelledby="architecture-table-heading">
      <h2 id="architecture-table-heading" style="font-size:1.28rem;font-weight:800;margin-bottom:0.85rem;">
        ${isHe ? 'ארבע השכבות של עולם ה-AI ב-2026 — טבלת השוואה והחלטה' : 'The 4 Layers of a Modern 2026 AI Stack — Decision Matrix'}
      </h2>
      <div class="ttd-table-wrap">
        <table class="ttd-data-table">
          <thead>
            <tr>
              <th>${isHe ? 'שכבה טכנולוגית' : 'Stack Layer'}</th>
              <th>${isHe ? 'תפקיד בפועל' : 'Core Role'}</th>
              <th>${isHe ? 'מובילים ב-2026' : '2026 Leaders'}</th>
              <th>${isHe ? 'מודל עלות טיפוסי' : 'Typical Cost'}</th>
              <th>${isHe ? 'כלי בדיקה באתר' : 'Verification Tool'}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="font-weight:700;color:#fff;">${isHe ? '1. מודלי ענן והיסק (Frontier LLMs)' : '1. Cloud Frontier & Reasoning LLMs'}</td>
              <td>${isHe ? 'כתיבה, ניתוח מסמכים ארוכים, קוד מורכב והיסק מתמטי' : 'Complex reasoning, multi-file coding, 1M–2M context synthesis'}</td>
              <td>Claude 5.5, Gemini 4 (Ultra/Pro/Flash), GPT-5.4 / GPT-5</td>
              <td class="ttd-mono">$0.10 – $20 / 1M</td>
              <td><a href="${p}/benchmarks" style="color:#38bdf8;font-weight:700;text-decoration:none;">${isHe ? 'לוח Benchmarks ←' : 'Benchmarks →'}</a></td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#fff;">${isHe ? '2. סביבות פיתוח וסוכני קוד (AI IDEs)' : '2. AI Coding IDEs & CLI Agents'}</td>
              <td>${isHe ? 'עריכת קוד רב-קובצית, הרצת טסטים ותיקון באגים אוטונומי' : 'Autonomous repo editing, terminal test loops, PR reviews'}</td>
              <td>Cursor, Claude Code, GitHub Copilot, Windsurf</td>
              <td class="ttd-mono">$10 – $40 / mo + API</td>
              <td><a href="${p}/ai-tools" style="color:#38bdf8;font-weight:700;text-decoration:none;">${isHe ? 'מאגר כלי AI ←' : 'AI Directory →'}</a></td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#fff;">${isHe ? '3. מחברי MCP ו-WebMCP' : '3. MCP & WebMCP Connectors'}</td>
              <td>${isHe ? 'חיבור מאובטח של הסוכן ל-GitHub, מסדי נתונים, Figma ודאטה חי' : 'Standardized live access to DB schemas, Git, Figma & telemetry'}</td>
              <td>GitHub, Cloudflare, Firebase, Figma, Context7</td>
              <td>${isHe ? 'חינם (קוד פתוח / OAuth)' : 'Free (Open Protocol)'}</td>
              <td><a href="${p}/mcp-servers" style="color:#38bdf8;font-weight:700;text-decoration:none;">${isHe ? 'מחולל MCP JSON ←' : 'MCP Builder →'}</a></td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#fff;">${isHe ? '4. הרצה מקומית (Local Open-Weights)' : '4. Local Open-Weight Inference'}</td>
              <td>${isHe ? 'פרטיות מוחלטת (Zero Egress), עבודה Offline ואפס עלות לטוקן' : '100% on-device data privacy, offline execution, $0/token'}</td>
              <td>Gemma 4 27B, Qwen 4 35B-A3B, DeepSeek-V4, Llama 4</td>
              <td>${isHe ? '$0 לטוקן (חומרה מקומית)' : '$0 / token (Own GPU/Mac)'}</td>
              <td><a href="${p}/tools/vram-calculator" style="color:#38bdf8;font-weight:700;text-decoration:none;">${isHe ? 'מחשבון VRAM ←' : 'VRAM Calculator →'}</a></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 5 Practical Production Rules -->
    <section aria-labelledby="rules-heading">
      <h2 id="rules-heading" style="font-size:1.25rem;font-weight:800;margin-bottom:0.85rem;">
        ${isHe ? '5 כללי ברזל לחיסכון בכסף, מניעת הזיות ואבטחת מידע' : '5 Engineering Rules to Cut Token Spend & Prevent Hallucinations'}
      </h2>
      <div class="ttd-rule-list">
        <div class="ttd-rule-card">
          <strong>${isHe ? '1. אל תתעלמו מ"מס הטוקנים בעברית" במערכות פרודקשן:' : '1. Account for Multilingual Subword Overhead Before Scaling:'}</strong>
          <span style="color:#cbd5e1;font-size:0.9rem;">
            ${isHe
              ? ' פרומפט בעברית צורך פי 1.85 עד פי 2.65 יותר טוקנים מאותו טקסט באנגלית. בדקו תמיד את ההפרש האמיתי בשקלים במחשבון עלויות ה-LLM שלנו לפני בחירת מודל ברירת מחדל.'
              : ' Non-Latin scripts like Hebrew consume 1.85x–2.65x more BPE tokens than English. Always benchmark real prompt token counts in our LLM Pricing Calculator before committing to a provider.'}
          </span>
        </div>
        <div class="ttd-rule-card">
          <strong>${isHe ? '2. הפעילו Prompt Caching מהיום הראשון:' : '2. Enable Prompt Caching on Day One:'}</strong>
          <span style="color:#cbd5e1;font-size:0.9rem;">
            ${isHe
              ? ' שמירת System Prompt ארוך, הגדרות כלים ומסמכי הקשר קבועים ב-Cache חותכת 75%–90% מעלות טוקני הקלט ב-Anthropic, Google Gemini ו-OpenAI וגם מקצרת את זמן התגובה (TTFT).'
              : ' Caching static system instructions, MCP tool schemas, and RAG prefixes cuts repeated input token billing by 75%–90% and slashes time-to-first-token.'}
          </span>
        </div>
        <div class="ttd-rule-card">
          <strong>${isHe ? '3. הפרידו בין תוכניות צ׳אט חינמיות לבין מידע עסקי רגיש:' : '3. Never Paste Confidential Data into Free Consumer Tiers:'}</strong>
          <span style="color:#cbd5e1;font-size:0.9rem;">
            ${isHe
              ? ' תוכניות צרכן חינמיות עשויות להשתמש בשיחות לאימון מודלים. למידע של לקוחות או קוד קנייני השתמשו אך ורק ב-API עסקי (Zero Data Retention), בתוכנית Team/Enterprise, או במודל מקומי דרך Ollama.'
              : ' Free consumer chat tiers frequently train on user inputs. Use commercial API endpoints (Zero Data Retention), Team/Enterprise plans, or local Ollama models for proprietary code and customer data.'}
          </span>
        </div>
        <div class="ttd-rule-card">
          <strong>${isHe ? '4. החזיקו תמיד ספק גיבוי (Fallback) מוכן לתקלות ענן:' : '4. Wire a Secondary Provider Fallback for Outages:'}</strong>
          <span style="color:#cbd5e1;font-size:0.9rem;">
            ${isHe
              ? ' גם ספקי הענק חווים עומסים ושגיאות 529/503. היעזרו במוניטור הסטטוס החי שלנו (/he/status) כדי לזהות תקלות בזמן אמת ולהגדיר מעבר אוטומטי למודל חלופי תקין.'
              : ' Even frontier labs hit regional rate-limit and 503 spikes. Monitor live latency on /status and configure automatic failover to a secondary model family.'}
          </span>
        </div>
        <div class="ttd-rule-card">
          <strong>${isHe ? '5. תנו לסוכני MCP הרשאות מינימליות (Least Privilege):' : '5. Apply Least-Privilege Scopes to MCP Connectors:'}</strong>
          <span style="color:#cbd5e1;font-size:0.9rem;">
            ${isHe
              ? ' בחיבור מסדי נתונים וחשבונות ענן ל-Cursor או Claude Desktop, השתמשו בשרתי Read-Only או בטוקנים מוגבלי-פרויקט מתוך ספריית שרתי ה-MCP הרשמיים שלנו.'
              : ' Connect databases with read-only roles and project-scoped tokens using verified official packages from our MCP Servers Directory.'}
          </span>
        </div>
      </div>
    </section>

    <!-- FAQ Section -->
    <section aria-labelledby="guide-faq-heading">
      <h2 id="guide-faq-heading" style="font-size:1.25rem;font-weight:800;margin-bottom:0.75rem;">
        ${isHe ? 'שאלות נפוצות' : 'Frequently Asked Questions'}
      </h2>
      <div class="ttd-faq-list">
        ${faqs.map((f) => `<article class="ttd-faq-item"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></article>`).join('')}
      </div>
    </section>
  `;

  const html = renderToolPageShell({
    isHe,
    title: meta.title,
    description: meta.description,
    enPath,
    hePath,
    jsonLd,
    mainInnerHtml,
    extraFooterScripts: `<script src="/js/ai-stack-guide.js?v=${ASSET_VER}" defer></script>`,
  });

  res.set('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');
  res.type('text/html; charset=utf-8').status(200).send(html);
}

module.exports = {
  serveAiToolsGuidePage,
};
