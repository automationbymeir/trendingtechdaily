// public/js/ai-stack-guide.js
// Interactive 30-Second AI Stack Recommender on /he/ai-tools/guide and /ai-tools/guide.
// Maps user goal + budget/privacy mode directly to TrendingTech Daily's live calculators & benchmarks.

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
        title_he: 'פיתוח תוכנה בחיסכון מרבי: DeepSeek V3.2 / Gemini 3.8 Flash + VS Code MCP',
        title_en: 'Lean Coding Stack: Gemini 3.8 Flash / DeepSeek V3.2 + VS Code MCP',
        desc_he: 'שילוב מנצח של Gemini 3.8 Flash ($0.15/1M טוקנים וציון 91.2 בעברית) למשימות יומיומיות עם שרתי Context7 ו-GitHub MCP להזרקת תיעוד עדכני ללא הזיות.',
        desc_en: 'Pair Gemini 3.8 Flash ($0.15/1M input, 185 tok/s) for high-speed repo edits with Context7 and GitHub MCP servers for zero-hallucination SDK docs.',
        links: [
          { label_he: 'חשבו עלות חודשית (Gemini 3.8 Flash)', label_en: 'Calculate API Cost (Gemini 3.8 Flash)', href: prefix + '/tools/llm-pricing-calculator/gemini-3-8-flash' },
          { label_he: 'מחולל mcp_config.json ל-VS Code / Cursor', label_en: 'Generate mcp_config.json', href: prefix + '/mcp-servers' },
          { label_he: 'השוואת ציוני SWE-bench לקוד', label_en: 'Compare SWE-bench Coding Scores', href: prefix + '/benchmarks' }
        ]
      },
      balanced: {
        title_he: 'סטאק הפיתוח המומלץ ל-2026: Claude Sonnet 4.5 + Cursor + שרתי MCP רשמיים',
        title_en: 'Recommended 2026 Engineering Stack: Claude Sonnet 4.5 + Cursor + Official MCP',
        desc_he: 'Claude Sonnet 4.5 מוביל בפתרון בעיות רב-קובציות, כתיבת RTL תיקני והפעלת כלי MCP (76.8% ב-SWE-bench ו-94.1 במדד העברית). הפעילו Prompt Caching לחיסכון של עד 90% בקלט.',
        desc_en: 'Claude Sonnet 4.5 leads daily software engineering (76.8% SWE-bench, 86.9% MCP tool use). Combine with Prompt Caching to cut repeated repo context costs by up to 90%.',
        links: [
          { label_he: 'כרטיס הביצועים של Claude Sonnet 4.5', label_en: 'Claude Sonnet 4.5 Benchmark Card', href: prefix + '/benchmarks/claude-sonnet-4-5' },
          { label_he: 'בנו קובץ .cursor/mcp.json בלחיצה', label_en: 'Build .cursor/mcp.json in 1 Click', href: prefix + '/mcp-servers' },
          { label_he: 'בדיקת סטטוס זמינות Cursor ו-Claude', label_en: 'Live Cursor & Claude Status', href: prefix + '/status' }
        ]
      },
      local: {
        title_he: 'סוכן קוד מקומי 100% פרטי: Qwen 3 32B ב-Ollama (Q4_K_M)',
        title_en: '100% Private Local Coding Agent: Qwen 3 32B via Ollama (Q4_K_M)',
        desc_he: 'לעבודה על קוד רגיש ללא הוצאת מידע לענן: Qwen 3 32B רץ מקומית על כרטיס RTX 5090 (32GB) או Mac עם 36GB+ זיכרון אחוד במהירות מצוינת.',
        desc_en: 'Zero cloud egress: Qwen 3 32B (Q4_K_M) runs locally on an RTX 5090 (32GB) or 36GB+ Apple Silicon Mac with strong multi-file code editing.',
        links: [
          { label_he: 'בדקו אם המחשב שלכם יריץ Qwen 3 32B', label_en: 'Check Qwen 3 32B on Your GPU/Mac', href: prefix + '/tools/vram-calculator/qwen-3-32b' },
          { label_he: 'מאגר כלי ה-AI לקוד פתוח', label_en: 'Browse Open-Source Coding Tools', href: prefix + '/ai-tools' }
        ]
      }
    },
    hebrew_content: {
      budget: {
        title_he: 'כתיבה, תרגום וסיכום בעברית בעלות מזערית: Gemini 3.8 Flash',
        title_en: 'High-Volume Hebrew & Multilingual Content: Gemini 3.8 Flash',
        desc_he: 'הודות לטוקנייזר SentencePiece יעיל במיוחד (מקדם עברית ×1.85 בלבד לעומת ×2.35+ במתחרים), Gemini 3.8 Flash חוסך עשרות אחוזים מ"מס הטוקנים בעברית".',
        desc_en: 'With an efficient ×1.85 Hebrew SentencePiece multiplier and $0.15/1M input rate, Gemini 3.8 Flash minimizes non-Latin token overhead.',
        links: [
          { label_he: 'בדקו את הפרומפט שלכם בבודק מס הטוקנים בעברית', label_en: 'Inspect Hebrew Token Tax on Your Prompt', href: prefix + '/tools/llm-pricing-calculator' },
          { label_he: 'ללוח מדד העברית הרשמי ב-AI', label_en: 'View Official Hebrew AI Index', href: prefix + '/benchmarks' }
        ]
      },
      balanced: {
        title_he: 'איכות עריכתית, משפטית וניסוח בעברית: Claude Opus 4.5 / Sonnet 4.5 + Gemini 3.5 Pro',
        title_en: 'Editorial & Long-Document Hebrew Excellence: Claude Opus 4.5 + Gemini 3.5 Pro',
        desc_he: 'Claude Opus 4.5 מדורג #1 במדד העברית של האתר (95.4/100) לניסוח טבעי ומדויק, בעוד Gemini 3.5 Pro מצטיין בניתוח מסמכים וחוזים ארוכים בעברית עד 2 מיליון טוקנים.',
        desc_en: 'Claude Opus 4.5 ranks #1 on our Hebrew & RTL Index (95.4/100) for nuanced prose, while Gemini 3.5 Pro handles massive 2M-token Hebrew document sets.',
        links: [
          { label_he: 'טבלת מדד העברית המלאה (12 מודלים)', label_en: 'Full Hebrew & RTL Leaderboard', href: prefix + '/benchmarks' },
          { label_he: 'סימולטור עלות בשקלים (₪)', label_en: 'Simulate Monthly Cost in ILS/USD', href: prefix + '/tools/llm-pricing-calculator' },
          { label_he: 'מילון מונחי ה-AI בעברית', label_en: '35-Term AI Glossary', href: prefix + '/ai-tools/glossary' }
        ]
      },
      local: {
        title_he: 'המודל המקומי החזק ביותר לעברית: Google Gemma 3 27B ב-Ollama',
        title_en: 'Best Local Open-Weight Model for Hebrew: Google Gemma 3 27B',
        desc_he: 'דורש כ-19.9GB VRAM בלבד ב-Q4_K_M — נכנס במלואו לכרטיס RTX 4090 יחיד או ל-Mac עם 24GB–32GB זיכרון ומספק עברית עשירה בפרטיות מוחלטת.',
        desc_en: 'Requires ~19.9 GB at Q4_K_M (8K context)—fitting comfortably inside a single 24GB RTX 4090 or 32GB+ Mac with standout multilingual fluency.',
        links: [
          { label_he: 'סימולטור VRAM עבור Gemma 3 27B', label_en: 'Gemma 3 27B Hardware Matrix', href: prefix + '/tools/vram-calculator/gemma-3-27b' },
          { label_he: 'ללוח ה-Benchmarks לקוד פתוח', label_en: 'Open-Weights Benchmark Filter', href: prefix + '/benchmarks' }
        ]
      }
    },
    saas_api: {
      budget: {
        title_he: 'מנוע API בנפח גבוה (30K–1M קריאות בחודש): Gemini 3.5 Flash-Lite + Batch API',
        title_en: 'Ultra-Scale SaaS Pipeline: Gemini 3.5 Flash-Lite + 50% Batch API',
        desc_he: 'לסיווג, ניתוב (Routing) ותרגום בנפח גבוה: עלות של כ-₪44 לחודש ל-30,000 קריאות, ואפשרות להוזיל ב-50% נוספים בעיבודי Batch אסינכרוניים.',
        desc_en: 'At $0.075/1M input tokens and 240 tok/s, Flash-Lite powers high-volume routing and extraction for pennies, with 50% extra savings via Batch API.',
        links: [
          { label_he: 'חשבו תקציב API חודשי למוצר שלכם', label_en: 'Open Production API Cost Simulator', href: prefix + '/tools/llm-pricing-calculator/gemini-3-5-flash-lite' },
          { label_he: 'בדקו יציבות וזמני תגובה (ms) של הספקים', label_en: 'Check Live Provider Latency (ms)', href: prefix + '/status' }
        ]
      },
      balanced: {
        title_he: 'ארכיטקטורת Multi-Provider חכמה למוצרי SaaS: Gemini 3.8 Flash + GPT-4.1 / Sonnet Fallback',
        title_en: 'Resilient Production SaaS Stack: Gemini 3.8 Flash + GPT-4.1 / Claude Fallback',
        desc_he: 'נתבו 80% מהקריאות המהירות ל-Gemini 3.8 Flash או GPT-4.1 mini, שמרו משימות היסק מורכבות ל-Sonnet 4.5 / o3, והגדירו Fallback אוטומטי למקרה של תקלה בספק ראשי.',
        desc_en: 'Route 80% of standard requests to Gemini 3.8 Flash or GPT-4.1 mini, escalate complex reasoning to Claude Sonnet 4.5 / o3, and wire automatic failover.',
        links: [
          { label_he: 'השוו עלויות בין כל 12 ספקי ה-API', label_en: 'Compare All 12 API Providers', href: prefix + '/tools/llm-pricing-calculator' },
          { label_he: 'מוניטור תקלות ו-Fallback בזמן אמת', label_en: 'Live AI Outage & Fallback Radar', href: prefix + '/status' },
          { label_he: 'מדד עלות-תועלת (Pareto)', label_en: 'Pareto Value Leaderboard', href: prefix + '/benchmarks' }
        ]
      },
      local: {
        title_he: 'שרת ארגוני פרטי (On-Prem): Llama 3.3 70B / Llama 4 Scout על Mac Studio או H100',
        title_en: 'Self-Hosted Enterprise Inference: Llama 4 Scout / Llama 3.3 70B',
        desc_he: 'לארגונים בעלי רגולציה מחמירה (פיננסים, בריאות, ביטחון): הרצה פנימית על Mac Studio 128GB או שרת H100 80GB עם אפס יציאת נתונים.',
        desc_en: 'For regulated workloads requiring strict data residency: run Llama 4 Scout MoE or Llama 3.3 70B in-house on 128GB Unified Memory or H100 80GB.',
        links: [
          { label_he: 'חשבו דרישות שרת ו-VRAM ל-70B/109B', label_en: 'Calculate 70B/109B Server VRAM', href: prefix + '/tools/vram-calculator/llama-4-scout-109b' },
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
