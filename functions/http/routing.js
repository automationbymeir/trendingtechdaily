// functions/http/routing.js
// Unified SSR & Agent-Ready Router for English and Hebrew categories, articles, and 404s.

const fs = require("fs");
const path = require("path");
const { db, logger } = require("../config");
const {
  SITE_ORIGIN,
  wantsMarkdown,
  setAgentDiscoveryHeaders,
  htmlToMarkdown,
  buildFrontmatter,
  sendMarkdown404,
} = require("./agentNegotiation");

function esc(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const LEGACY_SECTION_ID_TO_SLUG = {
  "o2EUdZWBkGHIt4wPqHQj": "ai",
  "xVFGnQ5Dl69ax7zpumKb": "computing",
  "87XGkoj2MILKxDUIevHj": "markets",
  "eO8mkIWvuVKYlovLnWh7": "startups",
  "SxITT4djiI0ok6WHE2io": "chips",
  "yC9gB7sJVxTMUIMoovwB": "cybersecurity",
  "xQkWIa01VBVxjw6aG3aE": "gadgets",
};

// Master Category Taxonomy
const KNOWN_TAXONOMY = {
  "ai": {
    name: "Artificial Intelligence",
    nameHe: "בינה מלאכותית",
    description: "Latest breakthroughs in large language models, multimodal reasoning systems, deep learning architectures, and agentic workflows.",
    descriptionHe: "ההתפתחויות והחידושים האחרונים במודלי שפה גדולים, מערכות היסק רב-מודאליות, ארכיטקטורות למידה עמוקה וסוכנים אוטונומיים.",
    tagClass: "badge-ai",
  },
  "ai-models": {
    name: "Reasoning Models & LLMs",
    nameHe: "מודלי שפה והיסק",
    description: "Deep architectural dives into test-time compute scaling, verifiable chain-of-thought tokens, and foundation model benchmarks.",
    descriptionHe: "ניתוחים מעמיקים של ארכיטקטורות חישוב בזמן מבחן, מודלי היסק מתקדמים ומבחני ביצועים של מודלי תשתית.",
    tagClass: "badge-ai",
  },
  "autonomous-agents": {
    name: "Autonomous AI Agents",
    nameHe: "סוכנים אוטונומיים",
    description: "Autonomous execution pipelines, tool-calling swarms, multi-agent coordination frameworks, and enterprise runtime environments.",
    descriptionHe: "צינורות הרצה אוטונומיים, סביבות ריבוי סוכנים, חיבורי כלים (Tool-calling) ותשתיות סוכנים בארגונים.",
    tagClass: "badge-ai",
  },
  "dev": {
    name: "Developer Tools & Architecture",
    nameHe: "פיתוח תוכנה",
    description: "Next-gen toolchains, compiler innovations, agentic IDEs, web runtimes, and high-performance software engineering patterns.",
    descriptionHe: "סביבות פיתוח מבוססות AI, קומפיילרים חדישים, ארכיטקטורת תוכנה וביצועים של מערכות קוד פתוח.",
    tagClass: "badge-dev",
  },
  "computing": {
    name: "Computing & Hardware",
    nameHe: "מחשוב וחומרה",
    description: "Semiconductor scaling, datacenter superclusters, optical interconnects, serverless hardware, and quantum processors.",
    descriptionHe: "טכנולוגיות שבבים, אשכולות שרתים עתירי עיבוד, חיבורים אופטיים מהירים ומחשוב קוונטי.",
    tagClass: "badge-chips",
  },
  "chips": {
    name: "Silicon & Foundries",
    nameHe: "שבבים ומפעלי ייצור",
    description: "Advanced packaging, TSMC/Intel/NVIDIA wafer yields, sub-2nm nodes, EUV lithography, and sovereign chip supply chains.",
    descriptionHe: "ייצור שבבים בתהליכי 2nm ומטה, נתוני תפוקה במפעלי ייצור, ליתוגרפיה מתקדמת ושרשראות אספקה גלובליות.",
    tagClass: "badge-chips",
  },
  "markets": {
    name: "Tech Equities & Markets",
    nameHe: "שוק ההון ומניות",
    description: "Financial analysis, public tech company earnings, semiconductor valuation multiples, and market momentum indicators.",
    descriptionHe: "ניתוח מניות טכנולוגיה מובילות, דוחות רווח והפסד, מדדי תעשיית השבבים ומגמות בוול סטריט.",
    tagClass: "badge-purple",
  },
  "market": {
    name: "Tech Equities & Markets",
    nameHe: "שוק ההון ומניות",
    description: "Financial analysis, public tech company earnings, semiconductor valuation multiples, and market momentum indicators.",
    descriptionHe: "ניתוח מניות טכנולוגיה מובילות, דוחות רווח והפסד, מדדי תעשיית השבבים ומגמות בוול סטריט.",
    tagClass: "badge-purple",
  },
  "startups": {
    name: "VC & Tech Startups",
    nameHe: "סטארטאפים והון סיכון",
    description: "Venture funding trends, AI unicorn valuations, seed rounds, growth acceleration, and founder post-mortems.",
    descriptionHe: "גיוסי הון סיכון, סטארטאפים בתחום ה-AI, חברות יוניקורן ומגמות בהשקעות טכנולוגיות.",
    tagClass: "badge-ai",
  },
  "cybersecurity": {
    name: "Cybersecurity & Defense",
    nameHe: "סייבר ואבטחה",
    description: "Zero-day vulnerability tracking, post-quantum cryptographic standards, cloud defense posture, and autonomous threat mitigation.",
    descriptionHe: "חקר חולשות אבטחה, הצפנה פוסט-קוונטית, אבטחת ענן והגנה מבוססת מערכות למידה.",
    tagClass: "badge-security",
  },
  "security": {
    name: "Cybersecurity & Defense",
    nameHe: "סייבר ואבטחה",
    description: "Zero-day vulnerability tracking, post-quantum cryptographic standards, cloud defense posture, and autonomous threat mitigation.",
    descriptionHe: "חקר חולשות אבטחה, הצפנה פוסט-קוונטית, אבטחת ענן והגנה מבוססת מערכות למידה.",
    tagClass: "badge-security",
  },
  "cyber-warfare": {
    name: "Cyber Warfare & Sovereign Defense",
    nameHe: "לוחמת סייבר ואבטחה לאומית",
    description: "Critical infrastructure defense, nation-state threat intelligence, zero-day exploit analysis, and defensive AI systems.",
    descriptionHe: "הגנה על תשתיות קריטיות, מודיעין איומי סייבר, ניתוח חולשות Zero-Day ומערכות הגנה אוטונומיות.",
    tagClass: "badge-security",
  },
  "top-stories": {
    name: "Top Tech Stories",
    nameHe: "כתבות מובילות",
    description: "The most impactful technology stories, major corporate shifts, breakthrough research papers, and breaking dispatches.",
    descriptionHe: "הידיעות המשפיעות ביותר בעולם הטכנולוגיה, מחקרים פורצי דרך ועדכונים שוטפים בזמן אמת.",
    tagClass: "badge-ai",
  },
  "gadgets": {
    name: "Consumer Tech & Hardware",
    nameHe: "גאדגטים וחומרה",
    description: "Spatial computing, smart wearables, next-gen display tech, and consumer electronics teardowns.",
    descriptionHe: "מכשירי מחשוב מרחבי, מחשוב לביש, מסכי הדור הבא וגאדגטים טכנולוגיים מתקדמים.",
    tagClass: "badge-dev",
  },
  "technology": {
    name: "Technology & Systems",
    nameHe: "טכנולוגיה ומערכות",
    description: "Enterprise engineering, cloud architecture, open-source infrastructure, and foundational technology shifts.",
    descriptionHe: "הנדסת מערכות, ארכיטקטורת ענן, תשתיות קוד פתוח ומגמות טכנולוגיות מובילות.",
    tagClass: "badge-dev",
  },
  "tech": {
    name: "Technology & Systems",
    nameHe: "טכנולוגיה ומערכות",
    description: "Enterprise engineering, cloud architecture, open-source infrastructure, and foundational technology shifts.",
    descriptionHe: "הנדסת מערכות, ארכיטקטורת ענן, תשתיות קוד פתוח ומגמות טכנולוגיות מובילות.",
    tagClass: "badge-dev",
  },
  "blockchain": {
    name: "Blockchain & Web3 Infrastructure",
    nameHe: "בלוקצ׳יין ו-Web3",
    description: "Cryptographic protocols, zero-knowledge proofs, decentralized compute networks, and digital asset infrastructure.",
    descriptionHe: "פרוטוקולים קריפטוגרפיים, הוכחות באפס ידיעה, רשתות חישוב מבוזרות ותשתיות נכסים דיגיטליים.",
    tagClass: "badge-purple",
  },
  "crypto": {
    name: "Crypto & Digital Assets",
    nameHe: "קריפטו ונכסים דיגיטליים",
    description: "Institutional crypto markets, stablecoin payment rails, Layer-2 scaling, and decentralized finance engineering.",
    descriptionHe: "שווקי קריפטו מוסדיים, תשתיות תשלומים מבוזרות, פתרונות Layer-2 והנדסת DeFi.",
    tagClass: "badge-purple",
  },
};

function normalizeCategorySlug(catValue) {
  if (!catValue) return "ai";
  const str = String(catValue).trim();
  if (LEGACY_SECTION_ID_TO_SLUG[str]) return LEGACY_SECTION_ID_TO_SLUG[str];
  const lower = str.toLowerCase();
  if (KNOWN_TAXONOMY[lower]) return lower;
  if (/^[A-Za-z0-9_-]{16,}$/.test(str)) return "ai";
  return lower.replace(/[^a-z0-9-]/g, "-") || "ai";
}

function resolveCategoryName(catValue, isHe) {
  const slug = normalizeCategorySlug(catValue);
  if (KNOWN_TAXONOMY[slug]) {
    return isHe ? (KNOWN_TAXONOMY[slug].nameHe || KNOWN_TAXONOMY[slug].name) : KNOWN_TAXONOMY[slug].name;
  }
  return catValue || (isHe ? "בינה מלאכותית" : "Artificial Intelligence");
}

function renderAnalystTakeawayCardHtml(takeaway, isHe) {
  if (!takeaway) return "";
  const rawQuote = takeaway.quote || takeaway.insight || takeaway.text || "";
  const quote = esc(rawQuote);
  if (!quote) return "";
  const desk = esc(takeaway.author || takeaway.desk || (isHe ? "דסק האנליסטים של TrendingTech" : "TrendingTech Analyst Desk"));
  const role = esc(takeaway.role || takeaway.context || (isHe ? "ניתוח השלכות לתעשייה" : "Industry Impact Assessment"));
  return `
    <aside class="article-social-quote my-4" aria-label="${desk}" style="border-inline-start:3px solid var(--accent-red);">
      <div class="social-quote-header">
        <div class="social-quote-avatar-wrapper">
          <div class="social-quote-avatar d-flex align-items-center justify-content-center fw-bold text-white" style="background:#C81E2B;" aria-hidden="true">TT</div>
          <div class="social-quote-author-info">
            <div class="social-quote-name"><span>${desk}</span></div>
            <span class="social-quote-handle">${role}</span>
          </div>
        </div>
        <i class="bi bi-cpu social-quote-platform-icon" aria-hidden="true"></i>
      </div>
      <div class="social-quote-body" dir="auto">${quote}</div>
    </aside>`;
}

function renderSingleSocialEmbedHtml(item, isHe) {
  if (!item) return "";
  const platform = String(item.platform || "X").toLowerCase();
  const quote = esc(item.quote || item.text || item.content || "");
  if (!quote) return "";
  const link = String(item.link || item.url || "").trim();

  if (platform === "github" && /^https:\/\/github\.com\/[^/]+\/[^/]+/.test(link)) {
    const repoMatch = link.match(/github\.com\/([^/]+\/[^/]+)/);
    const repoName = esc(repoMatch ? repoMatch[1] : "open-source/repo");
    const safeLink = esc(link);
    return `
      <div class="article-social-quote quote-github my-4">
        <div class="social-quote-header">
          <div class="social-quote-repo">
            <i class="bi bi-github" style="font-size:1.3rem; color:#e6edf3;" aria-hidden="true"></i>
            <span>${repoName}</span>
          </div>
          <span class="social-quote-badge">Repository</span>
        </div>
        <div class="social-quote-body">${quote}</div>
        <div class="social-quote-footer">
          <a href="${safeLink}" target="_blank" rel="noopener noreferrer" class="social-quote-btn">
            <i class="bi bi-box-arrow-up-right" aria-hidden="true"></i> <span>${isHe ? "צפה ב-GitHub" : "View on GitHub"}</span>
          </a>
        </div>
      </div>`;
  }

  // Only render a person-attributed X post if it links to an authentic numeric status ID and does NOT use a stock photo avatar
  const hasAuthenticStatusUrl = /^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]{1,30}\/status\/\d{15,25}/.test(link);
  const hasStockAvatar = String(item.avatar || item.avatarUrl || "").includes("images.unsplash.com");
  if ((platform === "x" || platform === "twitter") && hasAuthenticStatusUrl && !hasStockAvatar) {
    const author = esc(item.author || item.handle || "X Post");
    const handle = esc(item.handle || "");
    const safeLink = esc(link);
    return `
      <div class="article-social-quote quote-x my-4">
        <div class="social-quote-header">
          <div class="social-quote-avatar-wrapper">
            <div class="social-quote-avatar d-flex align-items-center justify-content-center fw-bold text-white" style="background:#1d9bf0;" aria-hidden="true">${author.charAt(0)}</div>
            <div class="social-quote-author-info">
              <div class="social-quote-name"><span>${author}</span></div>
              ${handle ? `<span class="social-quote-handle">${handle}</span>` : ""}
            </div>
          </div>
          <i class="bi bi-twitter-x social-quote-platform-icon" aria-hidden="true"></i>
        </div>
        <div class="social-quote-body">${quote}</div>
        <div class="social-quote-footer">
          <a href="${safeLink}" target="_blank" rel="noopener noreferrer" class="social-quote-btn">
            <i class="bi bi-twitter-x" aria-hidden="true"></i> <span>${isHe ? "למקור ב-𝕏" : "Source on 𝕏"}</span>
          </a>
        </div>
      </div>`;
  }

  // Fallback: render as an editorial Analyst Desk Takeaway without attributing unverified quotes to individuals
  return renderAnalystTakeawayCardHtml({ quote: item.quote || item.text || item.content }, isHe);
}

// Smart contextual internal linker: turns up to 3 first-occurrence AI/engineering
// terms inside paragraph text nodes into subtle links to the Glossary & Calculators
// (never modifies existing <a>, <code>, <pre>, or heading tags).
function injectContextualInternalLinks(html, isHe) {
  if (!html || typeof html !== "string") return html;
  const p = isHe ? "/he" : "";
  const rules = isHe
    ? [
        { re: /\b(Model Context Protocol|MCP)\b/, href: `${p}/mcp-servers`, title: "ספריית שרתי MCP רשמיים" },
        { re: /\b(VRAM)\b/, href: `${p}/tools/vram-calculator`, title: "מחשבון VRAM למודלים מקומיים" },
        { re: /\b(RAG)\b/, href: `${p}/ai-tools/glossary#rag`, title: "מילון AI: מה זה RAG?" },
        { re: /\b(LLM|מודל שפה גדול)\b/, href: `${p}/tools/llm-pricing-calculator`, title: "מחשבון עלויות LLM API" },
        { re: /\b(LoRA)\b/, href: `${p}/ai-tools/glossary#lora`, title: "מילון AI: LoRA" },
        { re: /\b(RLHF)\b/, href: `${p}/ai-tools/glossary#rlhf`, title: "מילון AI: RLHF" },
        { re: /\b(Chain of Thought|שרשרת מחשבה)\b/i, href: `${p}/ai-tools/glossary#chain-of-thought`, title: "מילון AI: שרשרת מחשבה" },
        { re: /\b(Fine-Tuning|אימון עדין)\b/i, href: `${p}/ai-tools/glossary#fine-tuning`, title: "מילון AI: Fine-Tuning" },
        { re: /\b(Context Window|חלון הקשר)\b/i, href: `${p}/ai-tools/glossary#context-window`, title: "מילון AI: חלון הקשר" },
        { re: /\b(AI Agent|סוכן AI|סוכני AI)\b/i, href: `${p}/ai-tools/glossary#ai-agent`, title: "מילון AI: סוכני AI" },
      ]
    : [
        { re: /\b(Model Context Protocol|MCP)\b/, href: `${p}/mcp-servers`, title: "Official MCP Servers Directory" },
        { re: /\b(VRAM)\b/, href: `${p}/tools/vram-calculator`, title: "Local LLM VRAM Calculator" },
        { re: /\b(RAG)\b/, href: `${p}/ai-tools/glossary#rag`, title: "AI Glossary: Retrieval-Augmented Generation" },
        { re: /\b(API pricing|token pricing|LLM pricing)\b/i, href: `${p}/tools/llm-pricing-calculator`, title: "LLM API Pricing Calculator" },
        { re: /\b(LoRA)\b/, href: `${p}/ai-tools/glossary#lora`, title: "AI Glossary: LoRA" },
        { re: /\b(RLHF)\b/, href: `${p}/ai-tools/glossary#rlhf`, title: "AI Glossary: RLHF" },
        { re: /\b(Chain of Thought)\b/i, href: `${p}/ai-tools/glossary#chain-of-thought`, title: "AI Glossary: Chain of Thought" },
        { re: /\b(fine-tuning)\b/i, href: `${p}/ai-tools/glossary#fine-tuning`, title: "AI Glossary: Fine-Tuning" },
        { re: /\b(context window)\b/i, href: `${p}/ai-tools/glossary#context-window`, title: "AI Glossary: Context Window" },
        { re: /\b(vector database)\b/i, href: `${p}/ai-tools/glossary#vector-database`, title: "AI Glossary: Vector Database" },
        { re: /\b(hallucinations?)\b/i, href: `${p}/ai-tools/glossary#hallucination`, title: "AI Glossary: Hallucination" },
      ];

  let linked = 0;
  const usedHrefs = new Set();
  const MAX_LINKS = 3;

  return html.replace(/<p(\b[^>]*)>([\s\S]*?)<\/p>/gi, (full, attrs, inner) => {
    if (linked >= MAX_LINKS) return full;
    // Split into HTML tags vs plain text chunks so we never edit inside <a>, <code>, or attributes
    const parts = inner.split(/(<[^>]+>)/g);
    let insideSkip = 0;
    for (let i = 0; i < parts.length && linked < MAX_LINKS; i++) {
      const seg = parts[i];
      if (!seg) continue;
      if (seg.startsWith("<")) {
        if (/^<(a|code|pre|script|style|button)\b/i.test(seg)) insideSkip++;
        else if (/^<\/(a|code|pre|script|style|button)>/i.test(seg)) insideSkip = Math.max(0, insideSkip - 1);
        continue;
      }
      if (insideSkip > 0) continue;
      for (const rule of rules) {
        if (linked >= MAX_LINKS) break;
        if (usedHrefs.has(rule.href)) continue;
        if (rule.re.test(seg)) {
          parts[i] = seg.replace(
            rule.re,
            (m) => `<a href="${rule.href}" title="${esc(rule.title)}" style="color:inherit;text-decoration:underline;text-decoration-color:rgba(230,57,70,0.55);text-underline-offset:3px;">${m}</a>`
          );
          usedHrefs.add(rule.href);
          linked++;
          break;
        }
      }
    }
    return `<p${attrs}>${parts.join("")}</p>`;
  });
}

function formatArticleBody(content, isHe, socialMentions = [], analystTakeaway = null) {
  const embeds = [];
  if (analystTakeaway && (analystTakeaway.quote || analystTakeaway.insight || analystTakeaway.text)) {
    embeds.push({ __isTakeaway: true, data: analystTakeaway });
  }
  if (Array.isArray(socialMentions)) {
    socialMentions.forEach((m) => embeds.push({ __isTakeaway: false, data: m }));
  }
  const renderEmbed = (entry) => entry.__isTakeaway
    ? renderAnalystTakeawayCardHtml(entry.data, isHe)
    : renderSingleSocialEmbedHtml(entry.data, isHe);
  if (!content) {
    return `<p>${isHe ? "תוכן הכתבה בטעינה..." : "Article content unavailable."}</p>`;
  }

  if (content.includes("<p>") || content.includes("<div>")) {
    const pTags = content.split(/<\/p>/i);
    if (pTags.length >= 3 && embeds.length > 0) {
      let resultHtml = "";
      let embedIndex = 0;
      pTags.forEach((pPart, idx) => {
        if (!pPart.trim()) return;
        resultHtml += pPart + "</p>";
        if (idx === 1 && embeds[embedIndex]) {
          resultHtml += renderEmbed(embeds[embedIndex]);
          embedIndex++;
        }
        if (idx === 2 && pTags.length >= 5) {
          resultHtml += `
            <div class="ad-unit ad-in-article my-4">
              <span class="ad-label">${isHe ? "תוכן ממומן" : "ADVERTISEMENT"}</span>
              <ins class="adsbygoogle"
                   style="display:block; text-align:center;"
                   data-ad-layout="in-article"
                   data-ad-format="fluid"
                   data-ad-client="ca-pub-8142734137865758"
                   data-ad-slot="6948572103"></ins>
            </div>`;
        }
        if (idx === 3 && embeds[embedIndex]) {
          resultHtml += renderEmbed(embeds[embedIndex]);
          embedIndex++;
        }
      });
      while (embedIndex < embeds.length) {
        resultHtml += renderEmbed(embeds[embedIndex]);
        embedIndex++;
      }
      return resultHtml;
    }
    return content;
  }

  const blocks = content.split(/\n\n+/);
  let pCount = 0;
  let adInserted = false;
  let embedIndex = 0;
  let output = "";

  blocks.forEach((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return;
    if (trimmed.startsWith("## ")) {
      output += `<h2 class="mt-4 mb-3 fw-bold" style="font-family:var(--font-display); font-size:1.65rem; color:var(--text-main);">${esc(trimmed.replace("## ", ""))}</h2>`;
      return;
    }
    if (trimmed.startsWith("### ")) {
      output += `<h3 class="mt-3 mb-2 fw-bold" style="font-size:1.35rem; color:var(--text-main);">${esc(trimmed.replace("### ", ""))}</h3>`;
      return;
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      const items = trimmed.split("\n").map((li) => `<li>${esc(li.replace(/^[-*]\s+/, ""))}</li>`).join("");
      output += `<ul class="my-3 ps-4">${items}</ul>`;
      return;
    }

    pCount++;
    output += `<p class="mb-4" style="line-height:1.8;">${esc(trimmed)}</p>`;

    if (pCount === 2 && embeds[embedIndex]) {
      output += renderEmbed(embeds[embedIndex]);
      embedIndex++;
    }

    const nextBlock = blocks[idx + 1] ? blocks[idx + 1].trim() : "";
    const isNextHeading = nextBlock.startsWith("##") || nextBlock.startsWith("###");
    if (pCount === 3 && !adInserted && blocks.length >= 5 && !isNextHeading) {
      adInserted = true;
      output += `
        <div class="ad-unit ad-in-article my-4">
          <span class="ad-label">${isHe ? "תוכן ממומן" : "ADVERTISEMENT"}</span>
          <ins class="adsbygoogle"
               style="display:block; text-align:center;"
               data-ad-layout="in-article"
               data-ad-format="fluid"
               data-ad-client="ca-pub-8142734137865758"
               data-ad-slot="6948572103"></ins>
        </div>`;
    }

    if (pCount === 4 && embeds[embedIndex]) {
      output += renderEmbed(embeds[embedIndex]);
      embedIndex++;
    }
  });

  while (embedIndex < embeds.length) {
    output += renderEmbed(embeds[embedIndex]);
    embedIndex++;
  }
  return output;
}

function renderTagsHtml(tags, isHe) {
  if (!Array.isArray(tags) || tags.length === 0) return "";
  return tags.map((tag) => {
    const tagUrl = isHe ? `/he/search?q=${encodeURIComponent(tag)}` : `/search.html?q=${encodeURIComponent(tag)}`;
    return `<a href="${tagUrl}" class="badge bg-dark text-light border border-secondary text-decoration-none me-1 mb-1 p-2" style="font-family:var(--font-mono); font-size:0.75rem;">#${esc(tag)}</a>`;
  }).join(" ");
}

function truncateSourceTitle(raw, maxWords = 10) {
  if (!raw || typeof raw !== "string") return "";
  const words = raw.trim().split(/\s+/);
  return words.length > maxWords ? words.slice(0, maxWords).join(" ") + "…" : raw.trim();
}

function renderSourcesBoxHtml(sources, isHe) {
  const list = Array.isArray(sources) ? sources.filter((s) => s && s.url) : [];
  if (list.length === 0) return "";

  const listHtml = list.map((src) => {
    const shortTitle = truncateSourceTitle(src.title || src.publisher || src.domain || (isHe ? "מקור ראשוני" : "Primary Source"), 10);
    const title = esc(shortTitle);
    const url = esc(src.url || "#");
    const authorBy = src.author ? ` · ${esc(src.author)}` : "";
    const publisher = esc(src.publisher || src.domain || (isHe ? "מקור רשמי" : "Official Source")) + authorBy;
    return `
      <li class="article-source-item">
        <a href="${url}" target="_blank" rel="noopener noreferrer" class="article-source-link">
          <i class="bi bi-link-45deg" aria-hidden="true"></i>
          <span>${title}</span>
          <i class="bi bi-box-arrow-up-right small" aria-hidden="true"></i>
        </a>
        <span class="article-source-publisher">${publisher}</span>
      </li>`;
  }).join("");

  return `
    <div class="article-sources-card mt-4 mb-4">
      <div class="article-sources-header">
        <i class="bi bi-journal-text text-danger"></i>
        <span>${isHe ? "מקורות וסימוכין נוספים" : "Sources & Primary References"}</span>
      </div>
      <ul class="article-sources-list">${listHtml}</ul>
    </div>`;
}

function selectContextualHubs(articleData, catSlug, isHe) {
  const prefix = isHe ? "/he" : "";
  const haystack = [
    articleData.title || "",
    articleData.excerpt || "",
    Array.isArray(articleData.tags) ? articleData.tags.join(" ") : "",
    catSlug || "",
  ].join(" ").toLowerCase();

  const catalog = [
    {
      id: "pricing",
      score: /token|finops|pricing|cost|api|billing|עלויות|טוקנ|מחיר|תקציב/.test(haystack) ? 10 : 3,
      href: `${prefix}/tools/llm-pricing-calculator`,
      badge: isHe ? "מחשבון חי" : "LIVE CALCULATOR",
      title: isHe ? "מחשבון עלויות LLM API ו״מס הטוקנים״ בעברית" : "LLM API Pricing & Token Cost Calculator",
      desc: isHe ? "השוו עלויות API בזמן אמת בין Claude Opus 5.5, Gemini 4 ו-GPT-5.4." : "Compare real-time token costs across Claude Opus 5.5, Gemini 4, GPT-5.4 & DeepSeek V4.",
    },
    {
      id: "vram",
      score: /vram|gpu|nvidia|chip|silicon|hardware|local|ollama|llama|gemma|qwen|rtx|apple|מקומי|שבב|חומרה|כרטיס מסך/.test(haystack) || catSlug === "chips" || catSlug === "computing" ? 10 : 2,
      href: `${prefix}/tools/vram-calculator`,
      badge: isHe ? "סימולטור חומרה" : "VRAM SIMULATOR",
      title: isHe ? "סימולטור חומרה ו-VRAM להרצת מודלים מקומיים" : "Local LLM Hardware & VRAM Simulator",
      desc: isHe ? "בדקו אם Llama 4, Gemma 4 או Qwen 4 ירוצו על ה-Mac או ה-GPU שלכם." : "Check whether Llama 4, Gemma 4, or Qwen 4 fits your GPU or Apple Silicon RAM.",
    },
    {
      id: "mcp",
      score: /mcp|agent|ide|cursor|claude|antigravity|developer|code|github|open-source|סוכנ|פיתוח|קוד/.test(haystack) || catSlug === "dev" || catSlug === "autonomous-agents" ? 10 : 2,
      href: `${prefix}/mcp-servers`,
      badge: isHe ? "בונה קונפיגורציה" : "MCP BUILDER",
      title: isHe ? "מאגר שרתי MCP מאומתים ובונה mcp_config.json" : "Verified MCP Servers & 1-Click Config Builder",
      desc: isHe ? "הרכיבו קובץ הגדרות מוכן ל-Cursor, Claude Desktop, VS Code ו-Antigravity." : "Generate ready-to-paste MCP JSON configs for Cursor, Claude, VS Code & Antigravity.",
    },
    {
      id: "status",
      score: /outage|down|status|server|cloud|latency|cyber|security|incident|תקל|שיבוש|שרת|ענן|סייבר/.test(haystack) || catSlug === "cybersecurity" || catSlug === "cyber-warfare" ? 10 : 2,
      href: `${prefix}/status`,
      badge: isHe ? "ניטור זמן אמת" : "LIVE TELEMETRY",
      title: isHe ? "רדאר תקינות וזמינות שרתי AI וענן בזמן אמת" : "Live AI & Cloud Services Status Radar",
      desc: isHe ? "בדיקת זמינות וזמני תגובה חיים של OpenAI, Anthropic, Gemini, Cursor ו-Cloudflare." : "Real-time uptime & latency checks across OpenAI, Anthropic, Gemini, Cursor & Cloudflare.",
    },
    {
      id: "benchmarks",
      score: /benchmark|llm|model|gemini|claude|gpt|deepseek|grok|reasoning|מודל|בינה|עברית/.test(haystack) || catSlug === "ai" || catSlug === "ai-models" ? 9 : 4,
      href: `${prefix}/benchmarks`,
      badge: isHe ? "מדד העברית" : "BENCHMARK INDEX",
      title: isHe ? "טבלת ביצועי מודלי שפה ומדד ה-AI הרשמי לעברית" : "Live LLM Benchmarks & Multilingual Coding Index",
      desc: isHe ? "דירוג עדכני של מודלי דצמבר 2026 בקוד, מתמטיקה, סוכנים ועברית/RTL." : "December 2026 leaderboard across coding, math, autonomous agents & RTL accuracy.",
    },
    {
      id: "compare",
      score: /vs|compare|showdown|laptop|phone|snapdragon|macbook|pixel|השווא|מול/.test(haystack) || catSlug === "gadgets" ? 9 : 3,
      href: `${prefix}/compare`,
      badge: isHe ? "ראש בראש" : "HEAD-TO-HEAD",
      title: isHe ? "השוואות טכנולוגיה, שבבים ומודלים זה לצד זה" : "Side-by-Side Tech, Silicon & AI Comparisons",
      desc: isHe ? "טבלאות מפרט מלאות, יתרונות וחסרונות והכרעה הנדסית." : "Full spec tables, benchmark deltas, pros & cons, and engineering verdicts.",
    },
  ];

  catalog.sort((a, b) => b.score - a.score);
  return catalog.slice(0, 3);
}

function renderInternalSeoMeshHtml(relatedArticles, hubs, catSlug, catDisplayNameRaw, isHe) {
  const catHref = isHe ? `/he/${esc(catSlug)}` : `/${esc(catSlug)}`;
  const guideHref = isHe ? "/he/ai-tools/guide" : "/ai-tools/guide";

  const hubsHtml = hubs.map((h) => `
    <div class="col-md-4 google-anno-skip">
      <a href="${h.href}" class="related-hub-card google-anno-skip d-block h-100 p-3 rounded-3 text-decoration-none" data-ad-exclude="true" style="background:var(--bg-surface-elevated); border:1px solid var(--border-color); transition:border-color 0.2s;">
        <span class="badge badge-ai mb-2" style="font-size:0.68rem;">${esc(h.badge)}</span>
        <h3 class="h6 fw-bold mb-1" style="color:var(--text-main); line-height:1.35;">${esc(h.title)}</h3>
        <p class="small mb-0" style="color:var(--text-secondary); line-height:1.5; font-size:0.82rem;">${esc(h.desc)}</p>
      </a>
    </div>`).join("");

  const relatedHtml = Array.isArray(relatedArticles) && relatedArticles.length > 0
    ? `
    <div class="mt-4 pt-4 border-top google-anno-skip" style="border-color:var(--border-color) !important;">
      <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
        <h2 class="h5 fw-bold mb-0" style="font-family:var(--font-display); color:var(--text-main);">
          ${isHe ? `עוד בקטגוריית ${esc(catDisplayNameRaw)}` : `More in ${esc(catDisplayNameRaw)}`}
        </h2>
        <a href="${catHref}" class="small fw-semibold" style="color:var(--accent-red); text-decoration:none;">
          ${isHe ? "לכל הכתבות במדור ←" : "View all in category →"}
        </a>
      </div>
      <div class="row g-3 google-anno-skip">
        ${relatedArticles.map((ra) => {
          const rSlug = esc(ra.slug || ra.id);
          const rCat = esc(ra.normCat || catSlug || "ai");
          const rHref = isHe ? `/he/${rCat}/${rSlug}` : `/${rCat}/${rSlug}`;
          return `
          <div class="col-md-6 google-anno-skip">
            <a href="${rHref}" class="related-article-card google-anno-skip d-block h-100 p-3 rounded-3 text-decoration-none" data-ad-exclude="true" style="background:var(--bg-surface); border:1px solid var(--border-color);">
              <h3 class="h6 fw-bold mb-1" style="color:var(--text-main); line-height:1.4;">${esc(ra.title || "")}</h3>
              ${ra.excerpt ? `<p class="small text-muted mb-0" style="font-size:0.82rem; line-height:1.5;">${esc(String(ra.excerpt).slice(0, 120))}${String(ra.excerpt).length > 120 ? "…" : ""}</p>` : ""}
            </a>
          </div>`;
        }).join("")}
      </div>
    </div>`
    : "";

  return `
    <section class="article-seo-mesh google-anno-skip mt-4 pt-4 border-top" data-ad-exclude="true" style="border-color:var(--border-color) !important;" aria-label="${isHe ? "כלים וכתבות קשורות" : "Related Tools and Dispatches"}">
      <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
        <h2 class="h5 fw-bold mb-0" style="font-family:var(--font-display); color:var(--text-main);">
          ${isHe ? "כלים אינטראקטיביים ומדדים קשורים" : "Related Interactive Tools & Benchmarks"}
        </h2>
        <a href="${guideHref}" class="small fw-semibold" style="color:var(--accent-red); text-decoration:none;">
          ${isHe ? "למדריך כלי ה-AI המלא ←" : "30-Sec AI Stack Guide →"}
        </a>
      </div>
      <div class="row g-3">
        ${hubsHtml}
      </div>
      ${relatedHtml}
    </section>`;
}

async function fetchCategoryArticles(cleanSlug, isHe, limit = 12) {
  const col = isHe ? "he_articles" : "articles";
  const reverseLegacyIds = Object.entries(LEGACY_SECTION_ID_TO_SLUG)
    .filter(([, s]) => s === cleanSlug)
    .map(([id]) => id);
  const candidates = Array.from(new Set([cleanSlug, ...reverseLegacyIds]));
  if (cleanSlug === "cybersecurity") candidates.push("security", "cyber-warfare");
  if (cleanSlug === "markets") candidates.push("market");
  if (cleanSlug === "technology" || cleanSlug === "tech") candidates.push("computing", "dev");

  try {
    const snap = await db.collection(col)
      .where("published", "==", true)
      .orderBy("createdAt", "desc")
      .limit(60)
      .get();

    const matched = [];
    snap.forEach((doc) => {
      const d = doc.data();
      const rawCat = String(d.category || d.section || "");
      const normCat = normalizeCategorySlug(rawCat);
      if (cleanSlug === "top-stories" || candidates.includes(rawCat) || candidates.includes(normCat)) {
        matched.push({ id: doc.id, ...d, normCat });
      }
    });
    return matched.slice(0, limit);
  } catch (err) {
    logger.warn("[SSR] Category articles query fallback:", err.message);
    return [];
  }
}

function renderCategoryArticlesHtml(articles, cleanSlug, isHe) {
  if (!articles || articles.length === 0) return "";
  return articles.map((a) => {
    const slug = esc(a.slug || a.id);
    const cat = esc(a.normCat || cleanSlug || "ai");
    const href = isHe ? `/he/${cat}/${slug}` : `/${cat}/${slug}`;
    const title = esc(a.title || "");
    const excerpt = esc(a.excerpt || "");
    const img = esc(a.featuredImage || "");
    const readMin = a.readingTimeMinutes || 3;
    return `
      <article class="feed-article-card google-anno-skip mb-4 p-3 rounded" data-ad-exclude="true" style="background:var(--bg-surface); border:1px solid var(--border-color);">
        <div class="d-flex flex-column flex-md-row gap-3">
          ${img ? `<a href="${href}" style="flex-shrink:0;"><img src="${img}" alt="${title}" loading="lazy" style="width:200px; height:125px; object-fit:cover; border-radius:8px;"></a>` : ""}
          <div>
            <h3 class="h5 mb-2"><a href="${href}" style="color:var(--text-main); text-decoration:none;">${title}</a></h3>
            <p class="text-muted small mb-2">${excerpt}</p>
            <span class="text-muted" style="font-family:var(--font-mono); font-size:0.75rem;">${readMin} ${isHe ? "דק׳ קריאה" : "min read"}</span>
          </div>
        </div>
      </article>`;
  }).join("\n");
}

async function renderCategorySSR(req, res, categorySlug, isHe = false) {
  try {
    const cleanSlug = String(categorySlug || req.query.slug || "ai").replace(/\.md$/i, "").toLowerCase().trim();
    const taxonomyItem = KNOWN_TAXONOMY[cleanSlug];
    if (!taxonomyItem) {
      return serve404(req, res, isHe);
    }

    const displayName = isHe ? (taxonomyItem.nameHe || taxonomyItem.name) : taxonomyItem.name;
    const displayDesc = isHe ? (taxonomyItem.descriptionHe || taxonomyItem.description) : taxonomyItem.description;
    const canonicalPath = isHe ? `/he/${cleanSlug}` : `/${cleanSlug}`;
    const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
    const markdownPath = `${canonicalPath}.md`;

    const rawCatReqPath = String(req.path || "");
    const expectedCatPath = rawCatReqPath.endsWith(".md") ? markdownPath : canonicalPath;
    const normalizedCatReqPath = rawCatReqPath.replace(/\/+$/, "") || "/";
    if (
      normalizedCatReqPath !== expectedCatPath ||
      Boolean(req.query && (req.query.slug || req.query.category))
    ) {
      return res.redirect(301, expectedCatPath);
    }

    const articles = await fetchCategoryArticles(cleanSlug, isHe, 12);

    if (wantsMarkdown(req)) {
      setAgentDiscoveryHeaders(res, { canonicalPath, markdownPath });
      res.set("Content-Type", "text/markdown; charset=utf-8");
      res.set("Cache-Control", "public, max-age=300, s-maxage=900");
      const mdLines = [
        buildFrontmatter({
          title: `${displayName} — TrendingTech Daily`,
          description: displayDesc,
          canonical: canonicalUrl,
        }),
        `# ${displayName}`,
        "",
        displayDesc,
        "",
        `## Latest Dispatches in ${displayName}`,
        "",
      ];
      if (articles.length === 0) {
        mdLines.push(`Browse more categories via [llms.txt](${SITE_ORIGIN}/llms.txt).`);
      } else {
        for (const a of articles) {
          const href = `${SITE_ORIGIN}${isHe ? "/he" : ""}/${a.normCat || cleanSlug}/${a.slug || a.id}`;
          mdLines.push(`- [${a.title}](${href}): ${a.excerpt || ""}`);
        }
      }
      mdLines.push("", `---`, `[Agent Index (llms.txt)](${SITE_ORIGIN}/llms.txt) · [Homepage](${SITE_ORIGIN}/)`);
      return res.status(200).send(mdLines.join("\n"));
    }

    const bundledPath = path.resolve(__dirname, isHe ? "../templates/he-category.html" : "../templates/category.html");
    const publicPath = path.resolve(__dirname, isHe ? "../../public/he/category.html" : "../../public/category.html");
    const templatePath = fs.existsSync(bundledPath) ? bundledPath : publicPath;
    let html = fs.existsSync(templatePath) ? fs.readFileSync(templatePath, "utf-8") : "";

    if (!html) {
      return serve404(req, res, isHe);
    }

    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(displayName)} — TrendingTech Daily</title>`);
    html = html.replace(/<link id="canonicalLink"[\s\S]*?>/i, `<link id="canonicalLink" rel="canonical" href="${canonicalUrl}" />\n  <link rel="alternate" type="text/markdown" href="${markdownPath}" />`);
    html = html.replace(/<meta name="description"[\s\S]*?>/i, `<meta name="description" content="${esc(displayDesc)}" />`);
    html = html.replace(/<meta property="og:title" id="ogTitle"[\s\S]*?>/i, `<meta property="og:title" id="ogTitle" content="${esc(displayName)} — TrendingTech Daily" />`);
    html = html.replace(/<meta property="og:description" id="ogDescription"[\s\S]*?>/i, `<meta property="og:description" id="ogDescription" content="${esc(displayDesc)}" />`);
    html = html.replace(/<meta property="og:url" id="ogUrl"[\s\S]*?>/i, `<meta property="og:url" id="ogUrl" content="${canonicalUrl}" />`);
    html = html.replace(/<h1 class="hero-main-title" id="category-title"[\s\S]*?>[\s\S]*?<\/h1>/i, `<h1 class="hero-main-title" id="category-title" style="font-size:clamp(1.75rem, 3.5vw, 2.5rem); margin-bottom:0.5rem;">${esc(displayName)}</h1>`);
    html = html.replace(/<p id="category-description"[\s\S]*?>[\s\S]*?<\/p>/i, `<p id="category-description" style="color:var(--text-muted); font-size:1.05rem; margin-bottom:0; max-width:750px;">${esc(displayDesc)}</p>`);

    if (articles.length > 0) {
      const renderedCards = renderCategoryArticlesHtml(articles, cleanSlug, isHe);
      html = html.replace(
        /<div id="articles-container">[\s\S]*?<\/div>\s*<\/div>/i,
        `<div id="articles-container">${renderedCards}</div>\n      </div>`
      );
    }

    const catBreadcrumbLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": isHe ? "ראשי" : "Home",
          "item": `${SITE_ORIGIN}${isHe ? "/he" : "/"}`,
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": displayName,
          "item": canonicalUrl,
        },
      ],
    };
    const adCardShieldCss = `<style id="ttd-ad-card-shield">a .google-auto-placed,button .google-auto-placed,.card .google-auto-placed,[class*="-card"] .google-auto-placed,[class*="_card"] .google-auto-placed,.featured-article .google-auto-placed,.article-seo-mesh .google-auto-placed,.article-faq-section .google-auto-placed,.accordion-item .google-auto-placed,figure .google-auto-placed,table .google-auto-placed{display:none!important;}</style>`;
    const catSchemaTag = `<script type="application/ld+json">${JSON.stringify(catBreadcrumbLd)}</script>\n  ${adCardShieldCss}`;
    html = html.replace(/styles\.css(\?v=[^"']+)?/g, "styles.css?v=20261215_1");
    html = html.replace(/nav-loader\.js(\?v=[^"']+)?/g, "nav-loader.js?v=20261215_1");
    if (html.includes("</head>")) {
      html = html.replace("</head>", `  ${catSchemaTag}\n</head>`);
    }

    setAgentDiscoveryHeaders(res, { canonicalPath, markdownPath });
    res.set("Content-Type", "text/html; charset=utf-8");
    res.set("Cache-Control", "public, max-age=600, s-maxage=3600");
    return res.status(200).send(html);
  } catch (err) {
    logger.error("Error in renderCategorySSR:", err);
    return serve404(req, res, isHe);
  }
}

async function renderArticleSSR(req, res, isHe = false) {
  try {
    const rawPath = String(req.path || "");
    const pathWithoutMd = rawPath.endsWith(".md") ? rawPath.slice(0, -3) : rawPath;
    const pathSegments = pathWithoutMd.split("/").filter(Boolean);

    if (pathSegments[0] === "he") {
      pathSegments.shift();
      isHe = true;
    }

    // Reject dot-paths (e.g. /.well-known/unknown) and static asset misses immediately with 404
    if (
      rawPath.includes("/.well-known/") ||
      pathSegments.some((seg) => seg.startsWith(".")) ||
      /\.(?:json|xml|txt|js|css|png|jpg|jpeg|svg|webp|ico|woff2?)$/i.test(rawPath)
    ) {
      return serve404(req, res, isHe);
    }

    // 0. Check if this is a Category Page request
    const isExplicitCategory =
      (pathSegments.length > 0 && (pathSegments[0] === "category" || pathSegments[0] === "category.html")) ||
      pathWithoutMd.includes("category.html");
    const singleSeg = pathSegments.length === 1 ? pathSegments[0].toLowerCase() : "";
    const resolvedSingleCat = LEGACY_SECTION_ID_TO_SLUG[pathSegments[0]] || (KNOWN_TAXONOMY[singleSeg] ? singleSeg : "");
    const isKnownTaxonomySlug =
      (pathSegments.length === 1 && Boolean(resolvedSingleCat)) ||
      (req.query.slug && KNOWN_TAXONOMY[String(req.query.slug).toLowerCase()] && !req.query.id);

    if (isExplicitCategory || (isKnownTaxonomySlug && !req.query.id)) {
      let targetCat = req.query.slug || req.query.category || resolvedSingleCat;
      if (!targetCat || !KNOWN_TAXONOMY[String(targetCat).toLowerCase()]) {
        if (pathSegments.length >= 2 && pathSegments[0] === "category") {
          targetCat = pathSegments[1];
        }
      }
      if (!targetCat || !KNOWN_TAXONOMY[String(targetCat).toLowerCase()]) {
        return serve404(req, res, isHe);
      }
      return renderCategorySSR(req, res, targetCat, isHe);
    }

    // More than 2 segments (after /he removal) cannot be /:category/:article -> 404
    if (pathSegments.length > 2) {
      return serve404(req, res, isHe);
    }

    let categorySlug = "ai";
    let articleSlug = "";
    let docId = "";

    if (req.query.slug) articleSlug = String(req.query.slug).replace(/\.md$/i, "").trim();
    if (req.query.id) docId = String(req.query.id).trim();
    if (req.query.article) articleSlug = String(req.query.article).replace(/\.md$/i, "").trim();

    if (!articleSlug && !docId) {
      if (pathSegments.length === 2) {
        if (pathSegments[0] === "article") {
          articleSlug = pathSegments[1];
        } else {
          categorySlug = pathSegments[0];
          articleSlug = pathSegments[1];
        }
      } else if (pathSegments.length === 1 && pathSegments[0] !== "article") {
        articleSlug = pathSegments[0];
      }
    }

    if (!articleSlug && !docId) {
      return serve404(req, res, isHe);
    }

    if (articleSlug && !/^[a-z0-9][a-z0-9_-]{0,160}$/i.test(articleSlug)) {
      return serve404(req, res, isHe);
    }
    if (docId && !/^[a-z0-9_-]{2,120}$/i.test(docId)) {
      return serve404(req, res, isHe);
    }

    logger.info(`[SSR] Fetching article: slug="${articleSlug}", docId="${docId}" (isHe: ${isHe})`);

    let articleData = null;
    let articleId = null;
    const collectionsToScan = isHe ? ["he_articles", "articles"] : ["articles", "he_articles"];

    if (docId) {
      for (const col of collectionsToScan) {
        if (articleData) break;
        try {
          const docSnap = await db.collection(col).doc(docId).get();
          if (docSnap.exists) {
            articleData = docSnap.data();
            articleId = docSnap.id;
          }
        } catch (err) {
          logger.warn(`[SSR] Error finding by docId "${docId}" in ${col}:`, err.message);
        }
      }
    }

    if (!articleData && articleSlug) {
      for (const col of collectionsToScan) {
        if (articleData) break;
        try {
          const slugSnap = await db.collection(col).where("slug", "==", articleSlug).limit(1).get();
          if (!slugSnap.empty) {
            const doc = slugSnap.docs[0];
            articleData = doc.data();
            articleId = doc.id;
          }
        } catch (err) {
          logger.warn(`[SSR] Error finding by slug "${articleSlug}" in ${col}:`, err.message);
        }
      }
    }

    if (!articleData && articleSlug) {
      for (const col of collectionsToScan) {
        if (articleData) break;
        try {
          const docSnap = await db.collection(col).doc(articleSlug).get();
          if (docSnap.exists) {
            articleData = docSnap.data();
            articleId = docSnap.id;
          }
        } catch (err) {
          logger.warn(`[SSR] Error finding by slug-as-docId in ${col}:`, err.message);
        }
      }
    }

    // Real HTTP 404 when article does not exist (fixes soft-404s!)
    if (!articleData || articleData.published === false) {
      return serve404(req, res, isHe);
    }

    const rawTitle = articleData.title || (isHe ? "ללא כותרת" : "Untitled Article");
    const title = esc(rawTitle);
    const rawExcerpt = articleData.excerpt || articleData.summary || (articleData.content ? articleData.content.slice(0, 200).replace(/<[^>]*>/g, "") + "..." : "");
    const cleanExcerpt = rawExcerpt.replace(/["\n\r]/g, " ").trim();
    const author = esc(articleData.author || (isHe ? "מערכת TrendingTech" : "TrendingTech Staff"));
    const image = articleData.featuredImage || articleData.imageUrl || articleData.image || "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=1200&auto=format&fit=crop&q=80";

    function parseTimestamp(ts) {
      if (!ts) return null;
      if (typeof ts.toDate === "function") return ts.toDate();
      if (typeof ts._seconds === "number") return new Date(ts._seconds * 1000);
      if (typeof ts.seconds === "number") return new Date(ts.seconds * 1000);
      const parsed = new Date(ts);
      return isNaN(parsed.getTime()) ? null : parsed;
    }

    let datePublished = new Date().toISOString();
    let dateFormatted = "November 2026";
    const pubD = parseTimestamp(articleData.createdAt);
    if (pubD) {
      datePublished = pubD.toISOString();
      dateFormatted = pubD.toLocaleDateString(isHe ? "he-IL" : "en-US", { month: "long", day: "numeric", year: "numeric" });
    }
    const modD = parseTimestamp(articleData.updatedAt);
    const dateModified = modD ? modD.toISOString() : datePublished;

    const catSlug = normalizeCategorySlug(articleData.category || articleData.section || categorySlug);
    const catDisplayNameRaw = resolveCategoryName(catSlug, isHe);
    const catDisplayName = esc(catDisplayNameRaw);
    const finalSlug = articleData.slug || articleSlug;
    const canonicalPath = isHe ? `/he/${catSlug}/${finalSlug}` : `/${catSlug}/${finalSlug}`;
    const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
    const markdownPath = `${canonicalPath}.md`;
    const readingTime = articleData.readingTimeMinutes || Math.max(3, Math.ceil((articleData.content || "").length / 1000)) || 5;

    const expectedArticlePath = rawPath.endsWith(".md") ? markdownPath : canonicalPath;
    const normalizedArticleReqPath = rawPath.replace(/\/+$/, "") || "/";
    if (
      normalizedArticleReqPath !== expectedArticlePath ||
      Boolean(req.query && (req.query.slug || req.query.id || req.query.article))
    ) {
      return res.redirect(301, expectedArticlePath);
    }

    // Serve clean Markdown twin when requested by AI agents
    if (wantsMarkdown(req)) {
      setAgentDiscoveryHeaders(res, { canonicalPath, markdownPath });
      res.set("Content-Type", "text/markdown; charset=utf-8");
      res.set("Cache-Control", "public, max-age=1800, s-maxage=3600");

      const bodyMd = htmlToMarkdown(articleData.content || "");
      const sourcesList = Array.isArray(articleData.sources) && articleData.sources.length > 0
        ? ["", "## Primary Sources", "", ...articleData.sources.map((s) => `- [${s.title || s.url}](${s.url}) (${s.publisher || "Source"})`)]
        : [];
      const mdDoc = [
        buildFrontmatter({
          title: rawTitle,
          description: cleanExcerpt,
          canonical: canonicalUrl,
          lastUpdated: dateModified.slice(0, 10),
        }),
        `# ${rawTitle}`,
        "",
        `*By ${articleData.author || "TrendingTech Staff"} · ${dateFormatted} · ${readingTime} min read · Category: [${resolveCategoryName(catSlug, isHe)}](${SITE_ORIGIN}${isHe ? "/he" : ""}/${catSlug})*`,
        "",
        rawExcerpt ? `> ${rawExcerpt}\n` : "",
        bodyMd,
        ...sourcesList,
        "",
        "---",
        `[Agent Index (llms.txt)](${SITE_ORIGIN}/llms.txt) · [More in ${resolveCategoryName(catSlug, isHe)}](${SITE_ORIGIN}${isHe ? "/he" : ""}/${catSlug})`,
      ].join("\n");
      return res.status(200).send(mdDoc);
    }

    let relatedArticles = [];
    try {
      const catPeerList = await fetchCategoryArticles(catSlug, isHe, 8);
      relatedArticles = catPeerList
        .filter((a) => (a.slug || a.id) !== finalSlug && a.id !== articleId)
        .slice(0, 4);
      if (relatedArticles.length < 2) {
        const recentAll = await fetchCategoryArticles("top-stories", isHe, 8);
        const existingIds = new Set([articleId, ...relatedArticles.map((r) => r.id)]);
        for (const item of recentAll) {
          if (relatedArticles.length >= 4) break;
          if ((item.slug || item.id) === finalSlug || existingIds.has(item.id)) continue;
          existingIds.add(item.id);
          relatedArticles.push(item);
        }
      }
    } catch (_relErr) {
      relatedArticles = [];
    }
    const contextualHubs = selectContextualHubs(articleData, catSlug, isHe);
    const seoMeshHtml = renderInternalSeoMeshHtml(relatedArticles, contextualHubs, catSlug, catDisplayNameRaw, isHe);

    const candidates = [
      isHe ? path.resolve(__dirname, "../templates/he/article.html") : path.resolve(__dirname, "../templates/article.html"),
      isHe ? path.resolve(__dirname, "../../public/he/article.html") : path.resolve(__dirname, "../../public/article.html"),
      path.resolve(__dirname, "../templates/article.html"),
      path.resolve(__dirname, "../../public/article.html"),
    ];
    let html = "";
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        html = fs.readFileSync(p, "utf-8");
        break;
      }
    }
    if (!html) {
      return serve404(req, res, isHe);
    }

    const articleInnerHtml = `
      <article class="article-content-wrapper">
        <header class="article-header mb-4">
          <div class="d-flex align-items-center gap-2 mb-3">
            <a href="${isHe ? `/he/${encodeURIComponent(catSlug)}` : `/${encodeURIComponent(catSlug)}`}" class="badge badge-ai" style="text-decoration:none;">${catDisplayName}</a>
            <span style="font-family:var(--font-mono); font-size:0.8125rem; color:var(--text-muted);">${esc(dateFormatted)}</span>
          </div>
          <h1 class="article-main-heading mb-3" style="font-family:var(--font-display); font-size:clamp(2rem, 4.5vw, 3.25rem); font-weight:900; line-height:1.1; color:var(--text-main);">
            ${title}
          </h1>
          <div class="article-meta-row d-flex align-items-center justify-content-between flex-wrap gap-2 py-3 border-top border-bottom" style="border-color:var(--border-color) !important; font-family:var(--font-mono); font-size:0.8125rem; color:var(--text-secondary);">
            <div class="d-flex align-items-center flex-wrap gap-2">
              <span>${isHe ? "מאת" : "By"} <strong class="text-main">${author}</strong></span>
              <span>·</span>
              <span><i class="bi bi-clock me-1" aria-hidden="true"></i>${readingTime} ${isHe ? "דקות קריאה" : "min read"}</span>
              <span>·</span>
              <a href="${isHe ? "/he/about#ai-transparency" : "/about#ai-transparency"}" class="text-decoration-none" style="color:var(--text-muted);" title="${isHe ? "מדיניות עריכה ושקיפות בינה מלאכותית" : "Editorial Standards & AI Transparency"}">
                <i class="bi bi-stars me-1" aria-hidden="true"></i>${isHe ? "סינתזה מערכתית בסיוע AI" : "AI-Assisted Editorial"}
              </a>
            </div>
            <div class="d-flex align-items-center gap-2">
              <button type="button" id="read-aloud-btn" class="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1" style="font-family:var(--font-mono); font-size:0.8125rem;">
                <i class="bi bi-volume-up" aria-hidden="true"></i> <span>${isHe ? "האזנה (קריינות AI)" : "Listen (AI Voice)"}</span>
              </button>
            </div>
          </div>
        </header>

        <div class="d-flex align-items-center gap-2 mb-4 p-2 rounded" style="background:var(--bg-surface-elevated); border:1px solid var(--border-color);">
          <span class="small fw-bold px-2" style="font-family:var(--font-mono); font-size:0.75rem; color:var(--text-muted);">${isHe ? "שיתוף:" : "SHARE:"}</span>
          <a href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${rawTitle} — ${canonicalUrl}`)}" id="share-whatsapp" target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp" class="btn-icon btn-sm" title="WhatsApp" style="color:#25D366; font-size:0.95rem;"><i class="bi bi-whatsapp"></i></a>
          <a href="https://twitter.com/intent/tweet?text=${encodeURIComponent(rawTitle)}&url=${encodeURIComponent(canonicalUrl)}" id="share-twitter" target="_blank" rel="noopener noreferrer" aria-label="Share on X" class="btn-icon btn-sm" title="X (Twitter)" style="color:var(--text-main); font-size:0.9rem;"><i class="bi bi-twitter-x"></i></a>
          <a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(canonicalUrl)}" id="share-linkedin" target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn" class="btn-icon btn-sm" title="LinkedIn" style="color:var(--text-main); font-size:0.9rem;"><i class="bi bi-linkedin"></i></a>
          <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalUrl)}" id="share-facebook" target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook" class="btn-icon btn-sm" title="Facebook" style="color:var(--text-main); font-size:0.9rem;"><i class="bi bi-facebook"></i></a>
          <button type="button" id="share-copy-link" class="btn btn-outline btn-sm d-inline-flex align-items-center gap-1 ms-auto" style="font-size:0.75rem;">
            <i class="bi bi-link-45deg"></i> <span>${isHe ? "העתק קישור" : "Copy Link"}</span>
          </button>
          <span id="copy-link-feedback" class="small text-success ms-2" style="display:none; font-family:var(--font-mono); font-size:0.75rem;">${isHe ? "הקישור הועתק!" : "Copied!"}</span>
        </div>

        <figure class="article-featured-media mb-4" style="border-radius:var(--radius-lg); overflow:hidden; border:1px solid var(--border-color); background:#000;">
          <img src="${esc(image)}" alt="${esc(articleData.imageAltText || rawTitle)}" fetchpriority="high" decoding="async" style="width:100%; max-height:540px; object-fit:cover;" onerror="this.src='https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=1200&auto=format&fit=crop&q=80'">
          ${articleData.imageProvider === "permissioned" ? `
          <figcaption class="px-3 py-2 small" style="background:var(--bg-surface); color:var(--text-muted); font-family:var(--font-mono); font-size:0.75rem; border-top:1px solid var(--border-color);">
            ${isHe ? "תמונה באדיבות:" : "Image Courtesy:"} <a href="${esc(articleData.imageCreditUrl || "https://github.com/")}" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary);">${esc(articleData.imageCreditName || "Official Source")}</a>
          </figcaption>` : (articleData.imageProvider === "pexels" || String(image).includes("images.pexels.com")) ? `
          <figcaption class="px-3 py-2 small" style="background:var(--bg-surface); color:var(--text-muted); font-family:var(--font-mono); font-size:0.75rem; border-top:1px solid var(--border-color);">
            ${isHe ? "צילום:" : "Photo:"} <a href="${esc(articleData.imageCreditUrl || "https://www.pexels.com/")}" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary);">${esc(articleData.imageCreditName || "Pexels")}</a> · <a href="https://www.pexels.com/" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary);">Pexels</a>
          </figcaption>` : (articleData.imageProvider === "unsplash" || String(image).includes("images.unsplash.com")) ? `
          <figcaption class="px-3 py-2 small" style="background:var(--bg-surface); color:var(--text-muted); font-family:var(--font-mono); font-size:0.75rem; border-top:1px solid var(--border-color);">
            ${isHe ? "צילום:" : "Photo:"} <a href="${esc(articleData.imageCreditUrl || "https://unsplash.com/?utm_source=trendingtechdaily&utm_medium=referral")}" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary);">${esc(articleData.imageCreditName || "Unsplash")}</a> · <a href="https://unsplash.com/?utm_source=trendingtechdaily&utm_medium=referral" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary);">Unsplash</a>
          </figcaption>` : (articleData.imageProvider === "ai" || String(image).includes("storage.googleapis.com") || String(image).includes("firebasestorage")) ? `
          <figcaption class="px-3 py-2 small" style="background:var(--bg-surface); color:var(--text-muted); font-family:var(--font-mono); font-size:0.75rem; border-top:1px solid var(--border-color);">
            ${isHe ? "איור מערכת מקורי (נוצר בסיוע AI) · TrendingTech Daily" : "Editorial Illustration (AI-Generated) · TrendingTech Daily"}
          </figcaption>` : ""}
        </figure>

        ${articleData.excerpt ? `<p class="article-standfirst fs-5 fw-bold mb-4 pb-3 border-bottom" style="color:var(--text-main); line-height:1.6; border-color:var(--border-color) !important;">${esc(articleData.excerpt)}</p>` : ""}

        <div class="article-body-content mb-4" style="font-size:1.125rem; line-height:1.8; color:var(--text-main);">
          ${injectContextualInternalLinks(formatArticleBody(articleData.content || "", isHe, articleData.socialMentions, articleData.analystTakeaway), isHe)}
        </div>

        ${renderSourcesBoxHtml(articleData.sources, isHe)}

        ${Array.isArray(articleData.faqs) && articleData.faqs.filter((f) => f && f.question && f.answer).length > 0 ? `
        <section class="article-faq-section mt-4 pt-4 border-top" style="border-color:var(--border-color) !important;" aria-label="${isHe ? "שאלות נפוצות" : "Frequently Asked Questions"}">
          <h2 class="h5 fw-bold mb-3" style="font-family:var(--font-display); color:var(--text-main);">${isHe ? "שאלות נפוצות" : "Frequently Asked Questions"}</h2>
          <div class="d-flex flex-column gap-3">
            ${articleData.faqs.filter((f) => f && f.question && f.answer).slice(0, 10).map((f) => `
            <div class="p-3 rounded-3" style="background:var(--bg-surface-elevated); border:1px solid var(--border-color);">
              <h3 class="h6 fw-bold mb-2" style="color:var(--text-main);">${esc(f.question)}</h3>
              <p class="small mb-0" style="color:var(--text-secondary); line-height:1.6;">${esc(f.answer)}</p>
            </div>`).join("")}
          </div>
        </section>` : ""}

        <div class="article-tags-section d-flex align-items-center flex-wrap gap-2 pt-4 border-top" style="border-color:var(--border-color) !important;">
          <span class="small fw-bold text-muted me-2" style="font-family:var(--font-mono); font-size:0.75rem;">${isHe ? "תגיות:" : "TAGS:"}</span>
          ${renderTagsHtml(articleData.tags, isHe)}
        </div>

        ${seoMeshHtml}

        <div class="telegram-cta-card mt-4 p-4 rounded-3 d-flex align-items-center justify-content-between flex-wrap gap-3" style="background:linear-gradient(135deg, rgba(34, 158, 217, 0.14) 0%, rgba(14, 16, 22, 0.96) 100%); border:1px solid rgba(34, 158, 217, 0.4); box-shadow:0 8px 24px rgba(0,0,0,0.35);">
          <div class="d-flex align-items-center gap-3">
            <div style="width:50px; height:50px; border-radius:12px; background:#229ED9; display:flex; align-items:center; justify-content:center; color:#fff; font-size:1.75rem; flex-shrink:0; box-shadow:0 4px 14px rgba(34, 158, 217, 0.45);">
              <i class="bi bi-telegram"></i>
            </div>
            <div>
              <h2 class="mb-1 fw-bold" style="font-size:1.15rem; color:#fff; font-family:var(--font-display); line-height:1.2;">
                ${isHe ? "רוצים לקבל עדכוני AI וטכנולוגיה בזמן אמת?" : "Want real-time AI & tech intelligence dispatches?"}
              </h2>
              <p class="mb-0 text-muted" style="font-size:0.875rem; line-height:1.45;">
                ${isHe ? "הצטרפו לערוץ הטלגרם הרשמי של TrendingTech Daily למבזקים חיים, מחקרים מעמיקים וכלים חדשים ישירות לנייד." : "Join the official TrendingTech Daily Telegram channel for breaking research, model launches, and market analysis."}
              </p>
            </div>
          </div>
          <a href="${isHe ? "https://t.me/+tXn569Iw7QpkNjlk" : "https://t.me/+S6EM_ZmX9sAzNzU0"}" target="_blank" rel="noopener noreferrer" class="btn d-inline-flex align-items-center gap-2 px-3 py-2 fw-bold text-white" style="background:#0B6FA4; border-color:#0B6FA4; font-size:0.92rem; border-radius:8px; white-space:nowrap; box-shadow:0 4px 12px rgba(11, 111, 164, 0.35); text-decoration:none;">
            <i class="bi bi-telegram" aria-hidden="true"></i> <span>${isHe ? "הצטרפו לערוץ בטלגרם" : "Join Telegram Channel"}</span>
          </a>
        </div>
      </article>`;

    const rawAuthorName = String(articleData.author || (isHe ? "מערכת TrendingTech" : "TrendingTech Editorial Desk"));
    const isOrgAuthor = /trendingtech|staff|desk|editorial|team|מערכת|דסק/i.test(rawAuthorName);
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      "mainEntityOfPage": {
        "@type": "WebPage",
        "@id": canonicalUrl,
      },
      "headline": rawTitle,
      "description": cleanExcerpt,
      "image": [image],
      "datePublished": datePublished,
      "dateModified": dateModified,
      "author": {
        "@type": isOrgAuthor ? "Organization" : "Person",
        "name": rawAuthorName,
        ...(isOrgAuthor ? { "url": `${SITE_ORIGIN}${isHe ? "/he/about" : "/about"}` } : {}),
      },
      "publisher": {
        "@type": "NewsMediaOrganization",
        "name": "TrendingTech Daily",
        "url": SITE_ORIGIN,
        "logo": {
          "@type": "ImageObject",
          "url": `${SITE_ORIGIN}/img/logo.png`,
        },
      },
    };

    const breadcrumbLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": isHe ? "ראשי" : "Home",
          "item": `${SITE_ORIGIN}${isHe ? "/he" : "/"}`,
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": catDisplayNameRaw,
          "item": `${SITE_ORIGIN}${isHe ? `/he/${catSlug}` : `/${catSlug}`}`,
        },
        {
          "@type": "ListItem",
          "position": 3,
          "name": rawTitle,
          "item": canonicalUrl,
        },
      ],
    };

    const validFaqs = Array.isArray(articleData.faqs)
      ? articleData.faqs.filter((f) => f && f.question && f.answer).slice(0, 10)
      : [];
    const faqLdScript = validFaqs.length > 0
      ? `\n  <script type="application/ld+json">${JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "mainEntity": validFaqs.map((f) => ({
            "@type": "Question",
            "name": String(f.question),
            "acceptedAnswer": { "@type": "Answer", "text": String(f.answer) },
          })),
        })}</script>`
      : "";

    const structuredDataScript = `<script type="application/ld+json">${JSON.stringify(jsonLd, null, 2)}</script>\n  <script type="application/ld+json">${JSON.stringify(breadcrumbLd)}</script>${faqLdScript}`;
    const clientState = {
      id: articleId,
      ...articleData,
      createdAt: datePublished,
      updatedAt: dateModified,
    };
    const hydrationScript = `<script id="server-article-data" type="application/json">${JSON.stringify(clientState).replace(/<\//g, "<\\/")}</script>`;

    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title} - TrendingTech Daily</title>`);
    html = html.replace(/<link id="canonicalLink"[\s\S]*?>/i, `<link id="canonicalLink" rel="canonical" href="${canonicalUrl}" />\n  <link rel="alternate" type="text/markdown" href="${markdownPath}" />`);
    html = html.replace(/<meta name="description"[\s\S]*?>/i, `<meta name="description" content="${esc(cleanExcerpt)}" />`);

    const adCardShieldCss = `<style id="ttd-ad-card-shield">a .google-auto-placed,button .google-auto-placed,.card .google-auto-placed,[class*="-card"] .google-auto-placed,[class*="_card"] .google-auto-placed,.featured-article .google-auto-placed,.article-seo-mesh .google-auto-placed,.article-faq-section .google-auto-placed,.accordion-item .google-auto-placed,figure .google-auto-placed,table .google-auto-placed{display:none!important;}</style>`;
    const ogTags = `
  <meta property="og:title" id="ogTitle" content="${title}" />
  <meta property="og:description" id="ogDescription" content="${esc(cleanExcerpt)}" />
  <meta property="og:url" id="ogUrl" content="${canonicalUrl}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta property="og:type" content="article" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" id="twitterTitle" content="${title}" />
  <meta name="twitter:description" id="twitterDescription" content="${esc(cleanExcerpt)}" />
  <meta name="twitter:image" content="${esc(image)}" />
  ${structuredDataScript}
  ${adCardShieldCss}`;

    html = html.replace(/styles\.css(\?v=[^"']+)?/g, "styles.css?v=20261215_1");
    html = html.replace(/nav-loader\.js(\?v=[^"']+)?/g, "nav-loader.js?v=20261215_1");
    if (html.includes("</head>")) {
      html = html.replace("</head>", `${ogTags}\n</head>`);
    }

    html = html.replace(/<article id="article-container">[\s\S]*?<\/article>/i, `<article id="article-container">${articleInnerHtml}</article>`);

    if (html.includes("</body>")) {
      html = html.replace("</body>", `${hydrationScript}\n</body>`);
    }

    setAgentDiscoveryHeaders(res, { canonicalPath, markdownPath });
    res.set("Content-Type", "text/html; charset=utf-8");
    res.set("Cache-Control", "public, max-age=300, s-maxage=900, stale-while-revalidate=1800");
    return res.status(200).send(html);
  } catch (error) {
    logger.error("Error in renderArticleSSR:", error);
    return serve404(req, res, isHe);
  }
}

function serve404(req, res, _isHe) {
  if (wantsMarkdown(req)) {
    return sendMarkdown404(req, res);
  }
  const bundledPath = path.resolve(__dirname, "../templates/404.html");
  const publicPath = path.resolve(__dirname, "../../public/404.html");
  const notFoundPath = fs.existsSync(bundledPath) ? bundledPath : publicPath;
  setAgentDiscoveryHeaders(res, { canonicalPath: "/", markdownPath: "/index.md" });
  res.set("Content-Type", "text/html; charset=utf-8");
  res.set("Cache-Control", "no-cache, no-store, must-revalidate");
  if (fs.existsSync(notFoundPath)) {
    return res.status(404).send(fs.readFileSync(notFoundPath, "utf-8"));
  }
  return res.status(404).send("<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>404 Not Found | TrendingTech Daily</title></head><body><main><h1>404 — Page Not Found</h1><p>The requested page does not exist. Visit <a href=\"/llms.txt\">/llms.txt</a> or <a href=\"/sitemap.xml\">/sitemap.xml</a> for valid URLs.</p></main></body></html>");
}

exports.handleArticleRouting = async (req, res) => {
  return renderArticleSSR(req, res, false);
};

exports.handleHebrewRouting = async (req, res) => {
  return renderArticleSSR(req, res, true);
};

exports.handleLegacyRedirects = async (req, res) => {
  try {
    const isHe = req.path.startsWith("/he");
    const slug = req.query.slug || req.query.article || req.query.id;

    if (slug) {
      const snap = await db.collection("articles").where("slug", "==", slug).limit(1).get();
      let category = "ai";
      if (!snap.empty) {
        const d = snap.docs[0].data();
        category = normalizeCategorySlug(d.category || d.section || "ai");
      }
      const targetUrl = isHe ? `/he/${category}/${slug}` : `/${category}/${slug}`;
      return res.redirect(301, targetUrl);
    }

    if (req.path.includes("category.html")) {
      const catSlug = normalizeCategorySlug(req.query.slug || "ai");
      const targetUrl = isHe ? `/he/${catSlug}` : `/${catSlug}`;
      return res.redirect(301, targetUrl);
    }

    return res.redirect(301, isHe ? "/he" : "/");
  } catch (error) {
    logger.error("Error in handleLegacyRedirects:", error);
    return res.redirect(301, "/");
  }
};

exports.handleDynamicRouting = exports.handleArticleRouting;
exports.KNOWN_TAXONOMY = KNOWN_TAXONOMY;
exports.normalizeCategorySlug = normalizeCategorySlug;
