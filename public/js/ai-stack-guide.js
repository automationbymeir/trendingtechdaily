// public/js/ai-stack-guide.js
// Interactive 30-Second AI Stack Recommender on /he/ai-tools/guide and /ai-tools/guide.
// Maps user goal + budget/privacy mode directly to TrendingTech Daily's Dec 2026 calculators & benchmarks.

(function () {
  'use strict';

  var root = document.getElementById('ai-guide-wizard');
  if (!root) return;

  var isHe = root.getAttribute('data-lang') === 'he';
  var prefix = isHe ? '/he' : '';

  var state = {
    goal: 'coding',
    mode: 'balanced'
  };

  var RECOMMENDATIONS = {
    coding: {
      budget: {
        title_he: 'פיתוח תוכנה בחיסכון מרבי: DeepSeek V4 Pro / Claude Haiku 5.5 + VS Code MCP',
        title_en: 'Lean Coding Stack: DeepSeek V4 Pro / Claude Haiku 5.5 + VS Code MCP',
        desc_he: 'שילוב של DeepSeek V4 Pro ($0.30/1M קלט ו-$0.02 ב-Cache) או Claude Haiku 5.5 ($0.10/1M קלט) עם שרתי Context7 ו-GitHub MCP להזרקת תיעוד עדכני ללא הזיות.',
        desc_en: 'Pair DeepSeek V4 Pro ($0.30/1M input, $0.02 cached) or Claude Haiku 5.5 ($0.10/1M input) with Context7 and GitHub MCP servers for zero-hallucination SDK docs.',
        links: [
          { label_he: 'חשבו עלות חודשית (DeepSeek V4 Pro)', label_en: 'Calculate API Cost (DeepSeek V4)', href: prefix + '/tools/llm-pricing-calculator/deepseek-v4' },
          { label_he: 'מחולל mcp_config.json ל-VS Code / Cursor', label_en: 'Generate mcp_config.json', href: prefix + '/mcp-servers' },
          { label_he: 'השוואת ציוני SWE-bench לקוד', label_en: 'Compare SWE-bench Coding Scores', href: prefix + '/benchmarks' }
        ]
      },
      balanced: {
        title_he: 'סטאק הפיתוח המומלץ לדצמבר 2026: Claude Sonnet 5.5 + Gemini 4 Pro + שרתי MCP רשמיים',
        title_en: 'Recommended Dec 2026 Engineering Stack: Claude Sonnet 5.5 + Gemini 4 Pro + Official MCP',
        desc_he: 'Claude Sonnet 5.5 ($2/$10, חלון 1M וקריאת Cache ב-$0.10!) מוביל בפיתוח יומיומי, כתיבת RTL תיקני והפעלת כלי MCP, בעוד Claude Opus 5.5 ו-GPT-5.4 פותרים בעיות ארכיטקטורה קשות.',
        desc_en: 'Claude Sonnet 5.5 ($2/$10, 1M context, $0.10/1M cache read) leads daily software engineering, while Claude Opus 5.5, Gemini 4 Pro (Neon), and GPT-5.4 tackle the hardest refactors.',
        links: [
          { label_he: 'כרטיס הביצועים של Claude Sonnet 5.5', label_en: 'Claude Sonnet 5.5 Benchmark Card', href: prefix + '/benchmarks/claude-sonnet-5-5' },
          { label_he: 'בנו קובץ .cursor/mcp.json בלחיצה', label_en: 'Build .cursor/mcp.json in 1 Click', href: prefix + '/mcp-servers' },
          { label_he: 'בדיקת סטטוס זמינות Cursor ו-Claude', label_en: 'Live Cursor & Claude Status', href: prefix + '/status' }
        ]
      },
      local: {
        title_he: 'סוכן קוד מקומי 100% פרטי: Qwen 4 35B-A3B MoE או Qwen3-Coder 32B ב-Ollama',
        title_en: '100% Private Local Coding Agent: Qwen 4 35B-A3B MoE via Ollama',
        desc_he: 'לעבודה על קוד רגיש ללא הוצאת מידע לענן: Qwen 4 35B-A3B מפעיל רק 3.2B פרמטרים לטוקן (MoE) וטס במהירות שיא על RTX 4090/5090 או Mac עם 32GB+ זיכרון אחוד.',
        desc_en: 'Zero cloud egress: Qwen 4 35B-A3B MoE activates just 3.2B parameters per token—running at blazing speed on an RTX 4090/5090 or 32GB+ Apple Silicon Mac.',
        links: [
          { label_he: 'בדקו אם המחשב שלכם יריץ Qwen 4 35B-A3B', label_en: 'Check Qwen 4 35B-A3B on Your GPU/Mac', href: prefix + '/tools/vram-calculator/qwen-4-35b-a3b' },
          { label_he: 'מאגר כלי ה-AI לקוד פתוח', label_en: 'Browse Open-Source Coding Tools', href: prefix + '/ai-tools' }
        ]
      }
    },
    hebrew_content: {
      budget: {
        title_he: 'כתיבה, תרגום וסיכום בעברית בעלות מזערית: Claude Haiku 5.5 / Gemini 4 Flash',
        title_en: 'High-Volume Hebrew & Multilingual Content: Claude Haiku 5.5 / Gemini 4 Flash',
        desc_he: 'Claude Haiku 5.5 ($0.10/1M קלט) ו-Gemini 4 Flash (עם הטוקנייזר החסכוני ביותר לעברית ×1.78 בלבד) מצמצמים דרמטית את עלות עיבוד הטקסטים בעברית.',
        desc_en: 'Claude Haiku 5.5 ($0.10/1M input) and Gemini 4 Flash (×1.78 Hebrew SentencePiece efficiency) slash multilingual token billing.',
        links: [
          { label_he: 'בדקו את הפרומפט שלכם בבודק מס הטוקנים בעברית', label_en: 'Inspect Hebrew Token Tax on Your Prompt', href: prefix + '/tools/llm-pricing-calculator' },
          { label_he: 'ללוח מדד העברית הרשמי ב-AI', label_en: 'View Official Hebrew AI Index', href: prefix + '/benchmarks' }
        ]
      },
      balanced: {
        title_he: 'איכות עריכתית, משפטית וניסוח בעברית: Claude Opus 5.5 + Gemini 4 Ultra (Carbon)',
        title_en: 'Editorial & Long-Document Hebrew Excellence: Claude Opus 5.5 + Gemini 4 Ultra',
        desc_he: 'Claude Opus 5.5 מדורג #1 במדד העברית של האתר (97.6/100) לניסוח טבעי ומדויק בחלון 1M, בעוד Gemini 4 Ultra (Carbon) מצטיין בניתוח מאגרי 2M טוקנים בעברית.',
        desc_en: 'Claude Opus 5.5 ranks #1 on our Hebrew & RTL Index (97.6/100, 1M context), while Gemini 4 Ultra (Carbon) leads massive 2M-token document synthesis.',
        links: [
          { label_he: 'טבלת מדד העברית המלאה (14 מודלים)', label_en: 'Full Hebrew & RTL Leaderboard', href: prefix + '/benchmarks' },
          { label_he: 'סימולטור עלות בשקלים (₪)', label_en: 'Simulate Monthly Cost in ILS/USD', href: prefix + '/tools/llm-pricing-calculator' },
          { label_he: 'מילון מונחי ה-AI בעברית', label_en: '35-Term AI Glossary', href: prefix + '/ai-tools/glossary' }
        ]
      },
      local: {
        title_he: 'המודל המקומי החזק ביותר לעברית ומולטי-מודאל: Google Gemma 4 27B ב-Ollama',
        title_en: 'Best Local Open-Weight Model for Hebrew & Multimodal: Google Gemma 4 27B',
        desc_he: 'דורש כ-19.8GB VRAM בלבד ב-Q4_K_M — נכנס במלואו לכרטיס RTX 4090 יחיד או ל-Mac עם 24GB–32GB זיכרון ומספק עברית נקייה ומולטי-מודאל בפרטיות מוחלטת.',
        desc_en: 'Requires ~19.8 GB at Q4_K_M (8K context)—fitting inside a single 24GB RTX 4090 or 32GB+ Mac with standout multilingual and multimodal precision.',
        links: [
          { label_he: 'סימולטור VRAM עבור Gemma 4 27B', label_en: 'Gemma 4 27B Hardware Matrix', href: prefix + '/tools/vram-calculator/gemma-4-27b' },
          { label_he: 'ללוח ה-Benchmarks לקוד פתוח', label_en: 'Open-Weights Benchmark Filter', href: prefix + '/benchmarks' }
        ]
      }
    },
    saas_api: {
      budget: {
        title_he: 'מנוע API בנפח גבוה (30K–1M קריאות בחודש): Claude Haiku 5.5 / GPT-5 Mini + Batch API',
        title_en: 'Ultra-Scale SaaS Pipeline: Claude Haiku 5.5 / GPT-5 Mini + 50% Batch API',
        desc_he: 'Claude Haiku 5.5 ($0.10 לקלט / $0.50 לפלט / $0.01 ב-Cache!) ו-GPT-5 Mini ($0.25 לקלט) מאפשרים להריץ עשרות אלפי קריאות בחודש בשקלים בודדים.',
        desc_en: 'Claude Haiku 5.5 ($0.10/1M input, $0.01 cached) and GPT-5 Mini ($0.25/1M input) power high-volume SaaS features with 50% extra savings via Batch API.',
        links: [
          { label_he: 'חשבו תקציב API חודשי למוצר שלכם', label_en: 'Open Production API Cost Simulator', href: prefix + '/tools/llm-pricing-calculator/claude-haiku-5-5' },
          { label_he: 'בדקו יציבות וזמני תגובה (ms) של הספקים', label_en: 'Check Live Provider Latency (ms)', href: prefix + '/status' }
        ]
      },
      balanced: {
        title_he: 'ארכיטקטורת Multi-Provider חכמה למוצרי SaaS: GPT-5 / Gemini 4 Flash + Sonnet 5.5 Fallback',
        title_en: 'Resilient Production SaaS Stack: GPT-5 / Gemini 4 Flash + Claude Sonnet 5.5',
        desc_he: 'נתבו 80% מהתעבורה ל-GPT-5 ($1.25 לקלט) או Gemini 4 Flash / GPT-5 Mini, העבירו משימות היסק מורכבות ל-Sonnet 5.5 / GPT-5.4, והגדירו Fallback אוטומטי.',
        desc_en: 'Route 80% of requests to GPT-5 ($1.25/1M input) or Gemini 4 Flash, escalate complex reasoning to Claude Sonnet 5.5 / GPT-5.4, and wire automatic failover.',
        links: [
          { label_he: 'השוו עלויות בין כל 14 מודלי ה-API', label_en: 'Compare All 14 API Models', href: prefix + '/tools/llm-pricing-calculator' },
          { label_he: 'מוניטור תקלות ו-Fallback בזמן אמת', label_en: 'Live AI Outage & Fallback Radar', href: prefix + '/status' },
          { label_he: 'מדד עלות-תועלת (Pareto)', label_en: 'Pareto Value Leaderboard', href: prefix + '/benchmarks' }
        ]
      },
      local: {
        title_he: 'שרת ארגוני פרטי (On-Prem): Llama 4 Scout / Qwen 4 MoE על Mac Studio או H100',
        title_en: 'Self-Hosted Enterprise Inference: Llama 4 Scout / Qwen 3.8 235B MoE',
        desc_he: 'לארגונים בעלי רגולציה מחמירה (פיננסים, בריאות, ביטחון): הרצה פנימית על Mac Studio 128GB/192GB או שרת H100 עם אפס יציאת נתונים.',
        desc_en: 'For regulated workloads requiring strict data residency: run Llama 4 Scout MoE or Qwen 235B MoE in-house on 128GB–192GB Unified Memory or H100 GPUs.',
        links: [
          { label_he: 'חשבו דרישות שרת ו-VRAM ל-Llama 4 Scout', label_en: 'Calculate Llama 4 Scout Server VRAM', href: prefix + '/tools/vram-calculator/llama-4-scout-109b' },
          { label_he: 'מאגר פריימוורקים לסוכנים', label_en: 'Explore Agent Frameworks', href: prefix + '/ai-tools' }
        ]
      }
    },
    agents_mcp: {
      budget: {
        title_he: 'חיבור סוכן AI לכלים חיצוניים בחינם: TrendingTech Daily + Context7 + GitHub MCP',
        title_en: 'Zero-Cost Agent Tooling: TrendingTech Daily + Context7 + GitHub MCP',
        desc_he: 'חברו תוך 30 שניות שרתי Streamable HTTP ו-Stdio חינמיים לסביבת העבודה שלכם לקבלת נתוני אמת, מחירי טוקנים ותיעוד ספריות חי.',
        desc_en: 'Wire keyless Streamable HTTP and official npx MCP servers into your editor in 30 seconds for live telemetry, pricing math, and up-to-date docs.',
        links: [
          { label_he: 'פתחו את מחולל קובץ mcp_config.json', label_en: 'Open 1-Click mcp_config.json Builder', href: prefix + '/mcp-servers' },
          { label_he: 'לשרת ה-MCP הרשמי של TrendingTech Daily', label_en: 'TrendingTech Daily MCP Setup', href: prefix + '/mcp-servers/trendingtech-daily' }
        ]
      },
      balanced: {
        title_he: 'סביבת סוכנים מלאה לצוותי מוצר ופיתוח: Firebase / Supabase + Figma + Playwright + Sentry MCP',
        title_en: 'Full-Stack Autonomous Agent Rig: Cloud DB + Figma + Playwright + Sentry MCP',
        desc_he: 'סוכן שקורא עיצוב מ-Figma, בודק סכמה ב-Postgres/Firestore, מריץ בדיקות E2E אמיתיות ב-Playwright ומנתח שגיאות מ-Sentry — מקובץ קונפיגורציה אחד.',
        desc_en: 'Give your coding agent end-to-end context from Figma frames and database schemas to automated Playwright browser QA and Sentry stack traces.',
        links: [
          { label_he: 'הרכיבו את סל שרתי ה-MCP שלכם כעת', label_en: 'Assemble Your MCP Server Stack', href: prefix + '/mcp-servers' },
          { label_he: 'דירוג מודלים בהפעלת כלי סוכנים (Agents)', label_en: 'Agentic Tool-Use Leaderboard', href: prefix + '/benchmarks' },
          { label_he: 'השוואות כלי AI ראש-בראש', label_en: 'Head-to-Head AI Tool Comparisons', href: prefix + '/compare' }
        ]
      },
      local: {
        title_he: 'סוכן מקומי עם גישה מבוקרת לקבצים ו-Postgres ב-Read-Only',
        title_en: 'Air-Gapped Local Agent + Read-Only Postgres & Playwright MCP',
        desc_he: 'שילוב של מודל מקומי ב-Ollama עם שרתי MCP מקומיים בהרשאת קריאה-בלבד שומר על הפרדה מלאה של נתוני הפרודקשן.',
        desc_en: 'Combine local Ollama inference with read-only local stdio MCP servers so sensitive schemas and test data never leave your workstation.',
        links: [
          { label_he: 'הגדרת שרת PostgreSQL Read-Only MCP', label_en: 'PostgreSQL Read-Only MCP Guide', href: prefix + '/mcp-servers/postgres' },
          { label_he: 'מחשבון חומרה ו-VRAM למודל המקומי', label_en: 'Local Hardware & VRAM Simulator', href: prefix + '/tools/vram-calculator' }
        ]
      }
    }
  };

  var elTitle = document.getElementById('guide-rec-title');
  var elDesc = document.getElementById('guide-rec-desc');
  var elLinks = document.getElementById('guide-rec-links');

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function render() {
    var bucket = RECOMMENDATIONS[state.goal] || RECOMMENDATIONS.coding;
    var rec = bucket[state.mode] || bucket.balanced;
    if (elTitle) elTitle.textContent = isHe ? rec.title_he : rec.title_en;
    if (elDesc) elDesc.textContent = isHe ? rec.desc_he : rec.desc_en;
    if (elLinks) {
      elLinks.innerHTML = rec.links.map(function (lnk, idx) {
        var primaryStyle = idx === 0
          ? ' style="background:var(--ttd-tool-accent);border-color:var(--ttd-tool-accent);color:#fff;"'
          : '';
        return '<a class="ttd-btn-ghost" href="' + esc(lnk.href) + '"' + primaryStyle + '>' +
          '<span>' + esc(isHe ? lnk.label_he : lnk.label_en) + '</span>' +
          '<i class="bi bi-arrow-' + (isHe ? 'left' : 'right') + '-short" aria-hidden="true"></i>' +
        '</a>';
      }).join('');
    }
  }

  root.querySelectorAll('[data-guide-goal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.goal = btn.getAttribute('data-guide-goal') || 'coding';
      root.querySelectorAll('[data-guide-goal]').forEach(function (b) {
        var act = b === btn;
        b.classList.toggle('active', act);
        b.setAttribute('aria-pressed', act ? 'true' : 'false');
      });
      render();
    });
  });

  root.querySelectorAll('[data-guide-mode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.mode = btn.getAttribute('data-guide-mode') || 'balanced';
      root.querySelectorAll('[data-guide-mode]').forEach(function (b) {
        var act = b === btn;
        b.classList.toggle('active', act);
        b.setAttribute('aria-pressed', act ? 'true' : 'false');
      });
      render();
    });
  });

  render();
})();
