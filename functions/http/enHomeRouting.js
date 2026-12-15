// functions/http/enHomeRouting.js
// Unified English Homepage SSR + Markdown Content Negotiation (Accept: text/markdown & Bot-UA).

const fs = require("fs");
const path = require("path");
const { logger, db } = require("../config");
const {
  SITE_ORIGIN,
  wantsMarkdown,
  setAgentDiscoveryHeaders,
  buildFrontmatter,
} = require("./agentNegotiation");
const fetch = require("node-fetch");
const { normalizeCategorySlug } = require("./routing");

const FALLBACK_GITHUB_REPOS = [
  {
    full_name: "modelcontextprotocol/servers",
    html_url: "https://github.com/modelcontextprotocol/servers",
    description: "Official reference Model Context Protocol (MCP) servers for AI agents and IDEs.",
    stargazers_count: 42800,
    language: "TypeScript",
  },
  {
    full_name: "ollama/ollama",
    html_url: "https://github.com/ollama/ollama",
    description: "Run Gemma 4, Qwen 4, DeepSeek V4, and Llama 4 locally on macOS, Linux, and Windows.",
    stargazers_count: 138000,
    language: "Go",
  },
  {
    full_name: "langchain-ai/langgraph",
    html_url: "https://github.com/langchain-ai/langgraph",
    description: "Build resilient, stateful, multi-actor AI agent workflows as graphs.",
    stargazers_count: 14900,
    language: "Python",
  },
  {
    full_name: "cloudflare/agents",
    html_url: "https://github.com/cloudflare/agents",
    description: "Build and deploy stateful AI agents on Cloudflare Workers and Durable Objects.",
    stargazers_count: 5400,
    language: "TypeScript",
  },
  {
    full_name: "modjolt/modjolt",
    html_url: "https://github.com/modjolt/modjolt",
    description: "Local-first vibe modding for Claude Code with Red/Green behavioral verification.",
    stargazers_count: 25,
    language: "JavaScript",
  },
];

let cachedGithubRepos = null;
let cachedGithubAt = 0;

function formatCompactStars(n) {
  const num = Number(n) || 0;
  if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(num);
}

async function loadTrendingGithubRepos(limit = 5) {
  if (process.env.NODE_ENV === "test") {
    return FALLBACK_GITHUB_REPOS.slice(0, limit);
  }
  const now = Date.now();
  if (cachedGithubRepos && now - cachedGithubAt < 15 * 60 * 1000) {
    return cachedGithubRepos.slice(0, limit);
  }
  try {
    const since = new Date(now - 14 * 24 * 3600 * 1000).toISOString().split("T")[0];
    const q = encodeURIComponent(`created:>${since} stars:>25 (topic:ai OR topic:llm OR topic:mcp OR topic:agents OR topic:developer-tools)`);
    const url = `https://api.github.com/search/repositories?q=${q}&sort=stars&order=desc&per_page=10`;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3200) : null;
    const res = await fetch(url, {
      headers: {
        "Accept": "application/vnd.github+json",
        "User-Agent": "TrendingTechDaily-HomepageSSR/1.0 (+https://www.trendingtechdaily.com)",
      },
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (timer) clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const clean = (data.items || [])
        .filter((r) => r && r.full_name && r.html_url && !/crack|cheat|spoof|bypass|hack-tool|casino|porn/i.test(`${r.full_name} ${r.description || ""}`))
        .slice(0, limit);
      if (clean.length >= 3) {
        cachedGithubRepos = clean;
        cachedGithubAt = now;
        return clean;
      }
    }
  } catch (err) {
    logger.warn("[enHomeRouting] GitHub API trending fetch fallback:", err.message);
  }
  cachedGithubRepos = FALLBACK_GITHUB_REPOS;
  cachedGithubAt = now;
  return FALLBACK_GITHUB_REPOS.slice(0, limit);
}

function renderTrendingGithubHtml(repos) {
  if (!Array.isArray(repos) || repos.length === 0) return "";
  return repos
    .map((repo, idx) => {
      const desc = repo.description ? esc(String(repo.description).slice(0, 88)) + (String(repo.description).length > 88 ? "…" : "") : "";
      const lang = repo.language ? `<span class="text-muted" style="font-family:var(--font-mono);font-size:0.7rem;">${esc(repo.language)}</span>` : "";
      const borderCls = idx < repos.length - 1 ? " pb-2 border-bottom" : "";
      return `                <li class="py-1${borderCls}" style="border-color:var(--border-color) !important; list-style:none;">
                  <div class="d-flex justify-content-between align-items-start gap-2">
                    <div style="min-width:0; flex:1;">
                      <a href="${esc(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="fw-bold d-block text-truncate" style="color:var(--text-main); text-decoration:none; font-size:0.86rem;">${esc(repo.full_name)}</a>
                      ${desc ? `<p class="small text-muted mb-1" style="font-size:0.78rem; line-height:1.35;">${desc}</p>` : ""}
                      ${lang}
                    </div>
                    <span class="badge flex-shrink-0" style="background:var(--bg-surface-elevated); border:1px solid var(--border-color); color:#facc15; font-family:var(--font-mono); font-size:0.72rem;">★ ${esc(formatCompactStars(repo.stargazers_count))}</span>
                  </div>
                </li>`;
    })
    .join("\n");
}

function esc(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function loadRecentArticles(limit = 16) {
  try {
    const snap = await db.collection("articles")
      .where("published", "==", true)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();
    const list = [];
    snap.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
    return list;
  } catch (err) {
    logger.warn("[enHomeRouting] Failed to query live Firestore articles, falling back to static snapshot:", err.message);
    return [];
  }
}

function buildHomepageMarkdown(articles) {
  const lines = [
    buildFrontmatter({
      title: "TrendingTech Daily — Latest Tech News, AI Breakthroughs & Industry Intelligence",
      description: "Independent bilingual technology intelligence publication covering frontier AI, semiconductors, developer tools, cybersecurity, design systems, and tech equities.",
      canonical: `${SITE_ORIGIN}/`,
    }),
    `> For AI agents: [Documentation index](${SITE_ORIGIN}/llms.txt) at ${SITE_ORIGIN}/llms.txt · [Agent Guide](${SITE_ORIGIN}/agents.md)`,
    "",
    "# TrendingTech Daily",
    "",
    "TrendingTech Daily delivers primary-sourced technology journalism, frontier AI research analysis, sub-2nm semiconductor coverage, curated AI tool evaluations, UI design system teardowns, and live tech equity watchlists in English and Hebrew.",
    "",
    "## Latest Published Dispatches",
    "",
  ];

  for (const a of articles.slice(0, 12)) {
    const cat = normalizeCategorySlug(a.category || a.section);
    const slug = a.slug || a.id;
    const url = `${SITE_ORIGIN}/${cat}/${slug}`;
    lines.push(`- **[${a.title || "Untitled"}](${url})** (\`${cat}\`) — ${a.excerpt || ""}`);
  }

  lines.push(
    "",
    "## Key Sections & Resources",
    "",
    `- [Artificial Intelligence](${SITE_ORIGIN}/ai)`,
    `- [Silicon & Foundries](${SITE_ORIGIN}/chips)`,
    `- [Computing & Hardware](${SITE_ORIGIN}/computing)`,
    `- [Developer Tools & Architecture](${SITE_ORIGIN}/dev)`,
    `- [Cybersecurity & Defense](${SITE_ORIGIN}/cybersecurity)`,
    `- [AI Tools Directory](${SITE_ORIGIN}/ai-tools)`,
    `- [Design Systems Decoded](${SITE_ORIGIN}/design-systems)`,
    `- [Tool Comparisons](${SITE_ORIGIN}/compare)`,
    `- [Tech Stock Watchlist](${SITE_ORIGIN}/stock-data)`,
    `- [Contact Editorial Desk](${SITE_ORIGIN}/contact)`,
    `- [Hebrew Edition](${SITE_ORIGIN}/he)`,
    ""
  );
  return lines.join("\n");
}

function injectLiveArticlesIntoTemplate(html, articles, githubRepos = []) {
  if (Array.isArray(githubRepos) && githubRepos.length > 0) {
    const ghItemsHtml = renderTrendingGithubHtml(githubRepos);
    html = html.replace(
      /<div id="trending-github-loader"[\s\S]*?<\/div>\s*<ul id="trending-github-list"[^>]*><\/ul>/i,
      `<div id="trending-github-loader" class="text-center py-2" style="display:none;"></div>\n              <ul id="trending-github-list" class="d-flex flex-column gap-2 p-0 mb-0">\n${ghItemsHtml}\n              </ul>`
    );
  }

  if (!articles || articles.length === 0) return html;

  const lead = articles[0];
  const leadCat = normalizeCategorySlug(lead.category || lead.section);
  const leadUrl = `/${leadCat}/${lead.slug || lead.id}`;
  const leadImg = esc(lead.featuredImage || "");
  const leadHtml = `<article class="hero-lead-card" style="background:linear-gradient(180deg, rgba(9,10,14,0.2) 0%, rgba(9,10,14,0.92) 75%), url('${leadImg}') center/cover no-repeat; min-height:420px; display:flex; align-items:flex-end; border-radius:var(--radius-lg); border:1px solid var(--border-color);">
          <div class="hero-lead-content p-4" style="width:100%;">
            <span class="badge badge-ai mb-2">${esc(leadCat.toUpperCase())}</span>
            <h2 class="hero-main-title mb-2" style="font-size:clamp(1.65rem, 3vw, 2.35rem);"><a href="${esc(leadUrl)}" style="color:#fff; text-decoration:none;">${esc(lead.title || "")}</a></h2>
            <p class="text-light mb-0" style="opacity:0.9; max-width:680px;">${esc(lead.excerpt || "")}</p>
          </div>
        </article>`;

  html = html.replace(
    /<div id="featured-article-container">[\s\S]*?<\/div>\s*<aside class="trending-column-card"/i,
    `<div id="featured-article-container">\n          ${leadHtml}\n        </div>\n\n        <aside class="trending-column-card"`
  );

  const trendingHtml = articles.slice(1, 5).map((a, idx) => {
    const c = normalizeCategorySlug(a.category || a.section);
    const u = `/${c}/${a.slug || a.id}`;
    return `          <li class="trending-item py-2 border-bottom" style="border-color:var(--border-color) !important;">
            <span class="badge badge-dev me-2">0${idx + 1}</span>
            <a href="${esc(u)}" class="fw-semibold" style="color:var(--text-main); text-decoration:none;">${esc(a.title || "")}</a>
          </li>`;
  }).join("\n");

  if (trendingHtml) {
    html = html.replace(
      /<ul class="trending-list" id="trending-stories-list">[\s\S]*?<\/ul>/i,
      `<ul class="trending-list" id="trending-stories-list">\n${trendingHtml}\n          </ul>`
    );
  }

  return html;
}

async function handleEnHomepage(req, res) {
  try {
    setAgentDiscoveryHeaders(res, { canonicalPath: "/", markdownPath: "/index.md" });

    const [articles, githubRepos] = await Promise.all([
      loadRecentArticles(16),
      loadTrendingGithubRepos(5),
    ]);

    if (wantsMarkdown(req)) {
      res.set("Content-Type", "text/markdown; charset=utf-8");
      res.set("Cache-Control", "public, max-age=60, s-maxage=180");
      if (articles.length > 0) {
        return res.status(200).send(buildHomepageMarkdown(articles));
      }
      const bundledMd = path.resolve(__dirname, "../templates/index.md");
      if (fs.existsSync(bundledMd)) {
        return res.status(200).send(fs.readFileSync(bundledMd, "utf-8"));
      }
      return res.status(200).send(buildHomepageMarkdown([]));
    }

    const candidates = [
      path.resolve(__dirname, "../templates/en-home.html"),
      path.resolve(__dirname, "../../public/en-home-fallback.html"),
      path.resolve(__dirname, "../../public/index.html"),
    ];
    let html = "";
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        html = fs.readFileSync(p, "utf-8");
        break;
      }
    }

    html = injectLiveArticlesIntoTemplate(html, articles, githubRepos);
    html = html.replace(/styles\.css(\?v=[^"']+)?/g, "styles.css?v=20261215_1");
    html = html.replace(/nav-loader\.js(\?v=[^"']+)?/g, "nav-loader.js?v=20261215_1");
    if (html.includes("</head>") && !html.includes("ttd-ad-card-shield")) {
      html = html.replace(
        "</head>",
        `  <style id="ttd-ad-card-shield">a .google-auto-placed,button .google-auto-placed,.card .google-auto-placed,[class*="-card"] .google-auto-placed,[class*="_card"] .google-auto-placed,.featured-article .google-auto-placed,.article-seo-mesh .google-auto-placed,.accordion-item .google-auto-placed,figure .google-auto-placed,table .google-auto-placed{display:none!important;}</style>\n</head>`
      );
    }

    res.set("Content-Type", "text/html; charset=utf-8");
    res.set("Cache-Control", "public, max-age=60, s-maxage=180");
    return res.status(200).send(html);
  } catch (err) {
    logger.error("handleEnHomepage error:", err);
    return res.status(500).send("Internal Server Error");
  }
}

module.exports = { handleEnHomepage };
