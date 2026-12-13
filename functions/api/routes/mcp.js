// functions/api/routes/mcp.js
// Streamable HTTP Model Context Protocol (MCP) servers for TrendingTech Daily:
//   1. Product MCP (/api/mcp)       — live dispatches, AI tools catalog, market watchlist, podcasts & newsletter
//   2. Docs MCP    (/api/docs/mcp)  — read-only site documentation, section indexes & editorial taxonomy

"use strict";

const crypto = require("crypto");
const express = require("express");
const { db, admin, logger } = require("../../config");
const { CATALOG: AI_TOOLS_CATALOG } = require("../../services/aiToolsCatalog");
const { MCP_UI_RESOURCES } = require("../mcpUiViews");
const { SITE_ORIGIN, DOCS_CATALOG, EDITORIAL_SECTIONS, FALLBACK_LLMS_TXT } = require("../mcpDocsData");
const { requestNewsletterDoubleOptIn } = require("../../newsletters");
const { calculateLlmApiCosts, estimatePromptTokens } = require("../../services/llmPricingCatalog");
const { refreshAiServicesStatus } = require("../../services/aiStatusService");
const { calculateVramCompatibility } = require("../../services/vramCatalog");
const { buildMcpClientConfig } = require("../../services/mcpServersCatalog");
const { queryBenchmarks } = require("../../services/llmBenchmarksCatalog");

const FINANCIAL_DISCLAIMER_EN =
  "For informational purposes only. Does not constitute financial, investment, or trading advice.";
const FINANCIAL_DISCLAIMER_HE =
  "לצורכי מידע כללי בלבד ואינו מהווה ייעוץ או שיווק השקעות המתחשב בנתונים ובצרכים המיוחדים של כל אדם.";

let articlesAdmin = null;
try {
  articlesAdmin = require("../../admin/articles");
} catch (err) {
  logger.warn("MCP: articles admin helper unavailable at module load:", err.message);
}

const SUPPORTED_PROTOCOLS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
];
const DEFAULT_PROTOCOL = "2025-11-25";

const LINK_HEADER = [
  `<${SITE_ORIGIN}/llms.txt>; rel="describedby"`,
  `<${SITE_ORIGIN}/.well-known/ard.json>; rel="ard"`,
  `<${SITE_ORIGIN}/.well-known/ai-catalog.json>; rel="ai-catalog"`,
].join(", ");

const FALLBACK_ARTICLES = [
  {
    id: "fieldforge-gpu-em-simulation-kicad-eda",
    title: "FieldForge: GPU-First EM Simulation Brings High-End EDA to KiCad",
    slug: "fieldforge-gpu-em-simulation-kicad-eda",
    category: "chips",
    excerpt: "FieldForge introduces open-source, GPU-accelerated electromagnetic simulation and automated meshing to KiCad, challenging proprietary multi-thousand-dollar EDA suites.",
    content: "FieldForge introduces open-source, GPU-accelerated electromagnetic simulation and automated meshing directly into KiCad workflows, giving hardware engineers rapid S-parameter extraction without proprietary EDA licensing.",
    author: "TrendingTech Editorial Desk",
    readingTimeMinutes: 3,
    language: "en",
    tags: ["chips", "eda", "kicad", "gpu"],
    sources: [
      { title: "GitHub - 0xSufi/fieldforge", url: "https://github.com/0xSufi/fieldforge" },
      { title: "KiCad EDA Software Suite", url: "https://www.kicad.org" },
    ],
    createdAt: "2026-11-30T10:00:00.000Z",
  },
  {
    id: "roc-version-0-1-0-functional-programming-release",
    title: "Roc 0.1.0 Released: 8-Year Journey to Fast, Friendly Functional Code",
    slug: "roc-version-0-1-0-functional-programming-release",
    category: "dev",
    excerpt: "After eight years of meticulous design, the Roc programming language has dropped version 0.1.0, bridging Elm ergonomics with native machine code.",
    content: "The Roc functional programming language reached version 0.1.0, pairing static type inference and pure functional ergonomics inspired by Elm with direct native code generation and opportunistic in-place mutation.",
    author: "TrendingTech Editorial Desk",
    readingTimeMinutes: 3,
    language: "en",
    tags: ["dev", "roc", "compilers", "functional-programming"],
    sources: [
      { title: "Roc version 0.1.0 release notes", url: "https://rtfeldman.com/roc-0.1.0" },
      { title: "Roc Language Repository", url: "https://github.com/roc-lang/roc" },
    ],
    createdAt: "2026-11-29T14:00:00.000Z",
  },
  {
    id: "nvdriver-clean-room-rust-linux-kernel-driver-nvidia",
    title: "Nvdriver Brings Clean-Room Rust Kernel Drivers to Nvidia GPUs",
    slug: "nvdriver-clean-room-rust-linux-kernel-driver-nvidia",
    category: "computing",
    excerpt: "Engineers unveiled Nvdriver, a clean-room open-source Rust Linux kernel driver for Nvidia hardware designed to bolster GPU stability and memory safety.",
    content: "Nvdriver implements a clean-room Rust Linux kernel driver targeting modern Nvidia GPU command submission and memory management, advancing memory-safe systems programming in GPU infrastructure.",
    author: "TrendingTech Editorial Desk",
    readingTimeMinutes: 3,
    language: "en",
    tags: ["rust", "linux", "nvidia", "gpu", "computing"],
    sources: [
      { title: "GitHub - QuixiAI/nvdriver", url: "https://github.com/QuixiAI/nvdriver" },
    ],
    createdAt: "2026-11-28T09:30:00.000Z",
  },
  {
    id: "aws-launches-quick-docs-sheets-slides",
    title: "AWS Challenges Microsoft and Google With AI-First Quick Suite",
    slug: "aws-launches-quick-docs-sheets-slides",
    category: "ai",
    excerpt: "Amazon Web Services takes direct aim at enterprise productivity suites with AWS Quick, introducing agentic Docs, Sheets, and Slides.",
    content: "AWS unveiled Quick, an enterprise productivity workspace integrating agentic document authoring, spreadsheet modeling, and presentation generation backed by Amazon Bedrock governance.",
    author: "TrendingTech Editorial Desk",
    readingTimeMinutes: 4,
    language: "en",
    tags: ["ai", "aws", "enterprise", "agents"],
    sources: [
      { title: "AWS Quick Announcement", url: "https://www.aboutamazon.com/news/aws/aws-quick-ai-for-work" },
    ],
    createdAt: "2026-11-27T16:15:00.000Z",
  },
];

const MARKET_WATCHLIST = [
  { symbol: "NVDA", name: "NVIDIA Corp.", sector: "semiconductors", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "TSM", name: "Taiwan Semiconductor Manufacturing (TSMC)", sector: "semiconductors", exchange: "NYSE", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "AVGO", name: "Broadcom Inc.", sector: "semiconductors", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "ASML", name: "ASML Holding N.V.", sector: "semiconductors", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "AMD", name: "Advanced Micro Devices Inc.", sector: "semiconductors", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "ARM", name: "Arm Holdings plc", sector: "semiconductors", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "MSFT", name: "Microsoft Corp.", sector: "cloud", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "AMZN", name: "Amazon.com Inc.", sector: "cloud", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "GOOGL", name: "Alphabet Inc.", sector: "ai", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "META", name: "Meta Platforms Inc.", sector: "ai", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "AAPL", name: "Apple Inc.", sector: "computing", exchange: "NASDAQ", pageUrl: `${SITE_ORIGIN}/stock-data` },
  { symbol: "BTC-USD", name: "Bitcoin (USD Spot)", sector: "crypto", exchange: "CRYPTO", pageUrl: `${SITE_ORIGIN}/stock-data` },
];

const CURATED_PODCASTS = [
  {
    slug: "latent-space",
    title: "Latent Space: The AI Engineer Podcast",
    hosts: "swyx & Alessio",
    topic: "ai",
    summary: "Deep technical interviews with frontier model researchers, inference engineers, and agent builders.",
    directoryUrl: `${SITE_ORIGIN}/podcasts`,
  },
  {
    slug: "dwarkesh-podcast",
    title: "Dwarkesh Podcast",
    hosts: "Dwarkesh Patel",
    topic: "ai",
    summary: "Long-form technical conversations on scaling laws, semiconductor geopolitics, and AGI timelines.",
    directoryUrl: `${SITE_ORIGIN}/podcasts`,
  },
  {
    slug: "asianometry",
    title: "Asianometry",
    hosts: "Jon Y",
    topic: "semiconductors",
    summary: "Detailed breakdowns of EUV lithography, wafer fab economics, packaging, and Asian semiconductor history.",
    directoryUrl: `${SITE_ORIGIN}/podcasts`,
  },
  {
    slug: "oxide-and-friends",
    title: "Oxide and Friends",
    hosts: "Bryan Cantrill & Adam Leventhal",
    topic: "systems",
    summary: "Systems engineering, Rust firmware, rack-scale hardware design, and post-mortem war stories.",
    directoryUrl: `${SITE_ORIGIN}/podcasts`,
  },
  {
    slug: "darknet-diaries",
    title: "Darknet Diaries",
    hosts: "Jack Rhysider",
    topic: "cybersecurity",
    summary: "Investigative stories covering zero-day exploits, penetration testing, and nation-state cyber operations.",
    directoryUrl: `${SITE_ORIGIN}/podcasts`,
  },
  {
    slug: "acquired",
    title: "Acquired",
    hosts: "Ben Gilbert & David Rosenthal",
    topic: "markets",
    summary: "Multi-hour company histories and strategic playbooks of NVIDIA, TSMC, Microsoft, and Apple.",
    directoryUrl: `${SITE_ORIGIN}/podcasts`,
  },
];

const PRODUCT_SERVER_CARD = {
  $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  name: "com.trendingtechdaily/mcp",
  title: "TrendingTech Daily",
  version: "1.0.0",
  description: "Search AI and semiconductor news, read full articles, explore AI tools, and subscribe to briefings.",
  websiteUrl: SITE_ORIGIN,
  icons: [
    {
      src: `${SITE_ORIGIN}/img/logo.png`,
    },
  ],
  remotes: [
    {
      type: "streamable-http",
      url: `${SITE_ORIGIN}/api/mcp`,
      supportedProtocolVersions: ["2025-11-25", "2025-06-18"],
    },
  ],
  url: `${SITE_ORIGIN}/api/mcp`,
  transport: "streamable-http",
  kind: "product",
  _meta: {
    "ai.ora/kind": "product",
  },
};

const DOCS_SERVER_CARD = {
  $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  name: "com.trendingtechdaily/docs",
  title: "TrendingTech Daily Docs",
  version: "1.0.0",
  description: "Search and read TrendingTech Daily Markdown guides, section indexes, and editorial docs. Read-only.",
  websiteUrl: `${SITE_ORIGIN}/agents.md`,
  icons: [
    {
      src: `${SITE_ORIGIN}/img/logo.png`,
    },
  ],
  remotes: [
    {
      type: "streamable-http",
      url: `${SITE_ORIGIN}/api/docs/mcp`,
      supportedProtocolVersions: ["2025-11-25", "2025-06-18"],
    },
  ],
  kind: "docs",
  _meta: {
    "ai.ora/kind": "docs",
  },
};

const PRODUCT_INSTRUCTIONS = [
  "Query TrendingTech Daily's bilingual (English & Hebrew) technology newsroom, curated 100-tool AI directory, semiconductor equity watchlist, podcast catalog, and weekly newsletter.",
  "Start with get_latest_articles for breaking dispatches or search_articles for topic-specific research, then pass any returned slug into get_article_by_slug to read the full plain-text article and primary source links.",
  "For developer AI software, call search_ai_tools first and follow up with get_ai_tool_details for install commands and repository links.",
  "Use get_market_watchlist for tracked semiconductor/AI tickers, list_podcasts for curated engineering shows, and subscribe_newsletter only when a user asks to subscribe an email address.",
  `For site documentation, Markdown conventions, and editorial section schemas, connect to the read-only Docs MCP server at ${SITE_ORIGIN}/api/docs/mcp.`,
].join(" ");

const DOCS_INSTRUCTIONS = [
  "Search and read TrendingTech Daily's machine-readable site documentation, Markdown navigation indexes, and editorial taxonomy.",
  "Start with search_site_docs to locate relevant guides by keyword, read full Markdown files with get_docs_page (such as llms.txt, agents.md, or ai-tools/llms.txt), or inspect verticals and feeds with list_editorial_sections.",
  `To search live news articles, AI tools, or subscribe to newsletters, use the Product MCP server at ${SITE_ORIGIN}/api/mcp instead.`,
].join(" ");

function stripHtmlTags(raw) {
  return String(raw || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanCategorySlug(raw) {
  if (!raw) return "ai";
  const s = String(raw).trim();
  if (/^[A-Za-z0-9_-]{16,}$/.test(s)) return "ai";
  return s.toLowerCase().replace(/[^a-z0-9-]/g, "-") || "ai";
}

function normalizeArticleSources(article) {
  if (!article || typeof article !== "object") return [];
  if (Array.isArray(article.sources) && article.sources.length > 0) {
    return article.sources
      .map((s) => {
        if (!s) return null;
        if (typeof s === "string") {
          const trimmed = s.trim();
          return trimmed ? { title: trimmed, url: trimmed } : null;
        }
        const title = String(s.title || s.name || s.publisher || s.source || s.url || "").trim();
        const url = String(s.url || s.link || s.href || "").trim();
        if (!title && !url) return null;
        return { title: title || url, url };
      })
      .filter(Boolean);
  }
  const fallbackUrl = String(article.sourceUrl || article.originalUrl || "").trim();
  const fallbackTitle = String(article.sourceName || article.source || fallbackUrl).trim();
  if (fallbackUrl) {
    return [{ title: fallbackTitle || fallbackUrl, url: fallbackUrl }];
  }
  return [];
}

function formatArticleSummary(a, lang = "en") {
  const cat = cleanCategorySlug(a.category || a.categorySlug);
  const slug = a.slug || a.id;
  const prefix = lang === "he" ? "/he" : "";
  return {
    slug,
    title: a.title || "",
    category: cat,
    language: lang,
    excerpt: a.excerpt || a.summary || "",
    author: a.author || "TrendingTech Editorial Desk",
    readingTimeMinutes: Number(a.readingTimeMinutes) || 3,
    publishedAt: a.createdAt || null,
    sources: normalizeArticleSources(a),
    aiAssisted: a.aiAssisted !== undefined ? Boolean(a.aiAssisted) : true,
    url: `${SITE_ORIGIN}${prefix}/${cat}/${slug}`,
    markdownUrl: `${SITE_ORIGIN}${prefix}/${cat}/${slug}.md`,
  };
}

async function queryArticlesSafe({ query = "", category = "", language = "en", limit = 10 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 25);
  const normalizedCategory = category ? String(category).trim().toLowerCase() : "";
  const q = query ? String(query).trim().toLowerCase() : "";

  try {
    if (language === "he") {
      let ref = db.collection("he_articles").where("published", "==", true);
      if (normalizedCategory) {
        ref = ref.where("category", "==", normalizedCategory);
      }
      const snap = await ref.orderBy("createdAt", "desc").limit(q ? Math.max(safeLimit * 3, 40) : safeLimit).get();
      if (!snap.empty) {
        let items = snap.docs.map((doc) => {
          const d = doc.data() || {};
          const createdAt = d.createdAt && d.createdAt.toDate ? d.createdAt.toDate().toISOString() : (d.createdAt || null);
          return formatArticleSummary({ id: doc.id, ...d, createdAt }, "he");
        });
        if (q) {
          items = items.filter((item) =>
            item.title.toLowerCase().includes(q) || item.excerpt.toLowerCase().includes(q)
          );
        }
        return items.slice(0, safeLimit);
      }
    } else if (articlesAdmin && typeof articlesAdmin.getPublishedArticles === "function") {
      const rows = await articlesAdmin.getPublishedArticles({
        limit: safeLimit,
        category: normalizedCategory,
        query: q,
      });
      if (Array.isArray(rows) && rows.length > 0) {
        return rows.slice(0, safeLimit).map((r) => formatArticleSummary(r, "en"));
      }
    }
  } catch (err) {
    logger.warn("MCP queryArticlesSafe fallback triggered:", err.message);
  }

  let fallback = FALLBACK_ARTICLES.slice();
  if (normalizedCategory) {
    fallback = fallback.filter((a) => a.category === normalizedCategory);
  }
  if (q) {
    fallback = fallback.filter((a) =>
      a.title.toLowerCase().includes(q) ||
      a.excerpt.toLowerCase().includes(q) ||
      a.tags.some((t) => t.toLowerCase().includes(q))
    );
  }
  return fallback.slice(0, safeLimit).map((a) => formatArticleSummary(a, "en"));
}

async function fetchArticleBySlugSafe(slug) {
  const cleanSlug = String(slug || "").trim();
  try {
    if (articlesAdmin && typeof articlesAdmin.getArticleById === "function") {
      const found = await articlesAdmin.getArticleById(cleanSlug, { includeUnpublished: false });
      if (found) {
        return found;
      }
    }
  } catch (err) {
    if (err && err.status !== 404) {
      logger.warn("MCP fetchArticleBySlugSafe fallback check:", err.message);
    }
  }

  try {
    const heSnap = await db.collection("he_articles").where("slug", "==", cleanSlug).limit(1).get();
    if (!heSnap.empty) {
      const doc = heSnap.docs[0];
      const d = doc.data() || {};
      if (d.published) {
        return {
          id: doc.id,
          title: d.title || "",
          slug: d.slug || doc.id,
          excerpt: d.excerpt || "",
          content: d.content || "",
          category: d.category || "ai",
          tags: Array.isArray(d.tags) ? d.tags : [],
          author: d.author || "TrendingTech Editorial Desk",
          sources: Array.isArray(d.sources) ? d.sources : [],
          readingTimeMinutes: d.readingTimeMinutes || 3,
          language: "he",
          createdAt: d.createdAt && d.createdAt.toDate ? d.createdAt.toDate().toISOString() : null,
        };
      }
    }
  } catch (_heErr) {
    // Ignore when Firestore is unreachable in offline test suites
  }

  return FALLBACK_ARTICLES.find((a) => a.slug === cleanSlug) || null;
}

function normalizeCatalogTool(entry) {
  return {
    slug: entry.slug,
    name: entry.name,
    type: entry.type || "llm-product",
    category: entry.category || "coding",
    pricingModel: entry.pricingModel || entry.pricing || "freemium",
    summary: entry.shortDesc || entry.tagline || `${entry.name} (${entry.type || "AI tool"}) curated for ${(entry.bestFor || ["developers"]).join(", ")}.`,
    bestFor: Array.isArray(entry.bestFor) ? entry.bestFor : [],
    tags: Array.isArray(entry.tags) ? entry.tags : [],
    installCommand: entry.installCommand || null,
    homepageUrl: entry.homepage || entry.websiteUrl || null,
    repoUrl: entry.repoUrl || null,
    directoryUrl: `${SITE_ORIGIN}/ai-tools/${entry.slug}`,
  };
}

async function getMergedAiTools() {
  const bySlug = new Map();
  if (Array.isArray(AI_TOOLS_CATALOG)) {
    for (const item of AI_TOOLS_CATALOG) {
      if (item && item.slug) {
        bySlug.set(item.slug, normalizeCatalogTool(item));
      }
    }
  }
  try {
    const snap = await db.collection("ai_tools").limit(120).get();
    snap.forEach((doc) => {
      const d = doc.data() || {};
      if (d.published === false) return;
      const slug = d.slug || doc.id;
      const base = bySlug.get(slug) || {};
      bySlug.set(slug, normalizeCatalogTool({ ...base, ...d, slug }));
    });
  } catch (_err) {
    // Catalog in memory provides full 100-tool fallback
  }
  return Array.from(bySlug.values());
}

const ARTICLE_ITEM_SCHEMA = {
  type: "object",
  properties: {
    slug: { type: "string", description: "Unique URL slug for passing into get_article_by_slug." },
    title: { type: "string", description: "Headline of the published dispatch." },
    category: { type: "string", description: "Editorial category slug such as ai, chips, computing, or dev." },
    language: { type: "string", description: "ISO language code of the dispatch (en or he)." },
    excerpt: { type: "string", description: "Editorial summary of the article's core findings." },
    author: { type: "string", description: "Byline author or editorial desk." },
    readingTimeMinutes: { type: "integer", description: "Estimated reading time in minutes." },
    publishedAt: { type: ["string", "null"], description: "ISO-8601 publication timestamp when available." },
    sources: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string", description: "Upstream publisher or primary source title." },
          url: { type: "string", description: "External primary source URL." },
        },
      },
      description: "Upstream publisher and primary engineering sources cited by the dispatch.",
    },
    aiAssisted: {
      type: "boolean",
      description: "True when editorial synthesis used AI assistance alongside upstream source attribution.",
    },
    url: { type: "string", description: "Canonical HTML URL on www.trendingtechdaily.com." },
    markdownUrl: { type: "string", description: "Direct CommonMark .md twin URL for token-efficient reading." },
  },
  required: ["slug", "title", "category", "excerpt", "sources", "aiAssisted", "url", "markdownUrl"],
};

const AI_TOOL_ITEM_SCHEMA = {
  type: "object",
  properties: {
    slug: { type: "string", description: "Tool identifier slug for get_ai_tool_details." },
    name: { type: "string", description: "Display name of the AI tool, skill, or connector." },
    type: { type: "string", description: "Classification: claude-skill, mcp-connector, github-repo, llm-product, or agent-framework." },
    category: { type: "string", description: "Functional domain such as coding, agents, research, or productivity." },
    pricingModel: { type: "string", description: "Vendor pricing model (free, open-source, freemium, or paid)." },
    summary: { type: "string", description: "Concise description of what the AI tool does and who it serves." },
    bestFor: { type: "array", items: { type: "string" }, description: "Target engineering or operator personas." },
    tags: { type: "array", items: { type: "string" }, description: "Capability and ecosystem tags." },
    installCommand: { type: ["string", "null"], description: "CLI installation command when applicable." },
    homepageUrl: { type: ["string", "null"], description: "Official vendor or documentation URL." },
    repoUrl: { type: ["string", "null"], description: "Source code repository URL when open-source." },
    directoryUrl: { type: "string", description: "Canonical TrendingTech Daily profile page URL." },
  },
  required: ["slug", "name", "type", "category", "pricingModel", "summary", "directoryUrl"],
};

// ============================================================================
// PRODUCT MCP TOOLS (8 tools — search, read, directory, watchlist, subscribe)
// ============================================================================
const PRODUCT_TOOLS = [
  {
    name: "search_articles",
    title: "Search Tech & AI Articles",
    description: "Search published TrendingTech Daily articles by keyword and optional category, returning matching headlines, summaries, slugs, and Markdown URLs. Use get_article_by_slug next for full text. MCP Apps: renders interactive article search cards.",
    _meta: { ui: { resourceUri: "ui://trendingtechdaily/article-search" } },
    annotations: {
      title: "Search Tech & AI Articles",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          minLength: 1,
          maxLength: 200,
          description: "Keyword or phrase to match against headlines, summaries, and tags (e.g. 'NVIDIA', 'Rust kernel', '2nm', 'MCP').",
        },
        category: {
          type: "string",
          enum: ["ai", "ai-models", "autonomous-agents", "dev", "computing", "chips", "cybersecurity", "cyber-warfare", "markets", "startups", "gadgets"],
          description: "Optional editorial vertical slug used to narrow search results to one topic.",
        },
        language: {
          type: "string",
          enum: ["en", "he"],
          description: "Article edition language to search: 'en' for English (default) or 'he' for Hebrew.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 25,
          description: "Maximum number of matching articles to return (integer 1-25, defaults to 10).",
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Executed search keyword query." },
        count: { type: "integer", description: "Number of matching articles returned." },
        articles: { type: "array", items: ARTICLE_ITEM_SCHEMA, description: "Matching published dispatches." },
      },
      required: ["query", "count", "articles"],
    },
    handler: async (args) => {
      if (!args || typeof args.query !== "string" || args.query.trim().length === 0) {
        const err = new Error("Invalid parameter 'query': provide a non-empty search string.");
        err.rpcCode = -32602;
        throw err;
      }
      if (args.limit !== undefined && (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > 25)) {
        const err = new Error("Invalid parameter 'limit': must be an integer between 1 and 25.");
        err.rpcCode = -32602;
        throw err;
      }
      const articles = await queryArticlesSafe({
        query: args.query,
        category: args.category,
        language: args.language || "en",
        limit: args.limit || 10,
      });
      return {
        query: args.query.trim(),
        count: articles.length,
        articles,
      };
    },
  },
  {
    name: "get_latest_articles",
    title: "Get Latest Tech Dispatches",
    description: "List the newest published technology, AI, and semiconductor dispatches in reverse-chronological order without needing a keyword. Filter by category or language ('en'/'he'). MCP Apps: renders live editorial feed.",
    _meta: { ui: { resourceUri: "ui://trendingtechdaily/latest-dispatches" } },
    annotations: {
      title: "Get Latest Tech Dispatches",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: ["ai", "ai-models", "autonomous-agents", "dev", "computing", "chips", "cybersecurity", "cyber-warfare", "markets", "startups", "gadgets"],
          description: "Optional editorial vertical slug to filter recent dispatches (omit for all verticals).",
        },
        language: {
          type: "string",
          enum: ["en", "he"],
          description: "Edition language: 'en' for English dispatches (default) or 'he' for Hebrew dispatches.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 25,
          description: "Maximum number of recent dispatches to return (integer 1-25, defaults to 10).",
        },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        language: { type: "string", description: "Selected edition language (en or he)." },
        category: { type: ["string", "null"], description: "Applied category filter or null for all categories." },
        count: { type: "integer", description: "Number of recent dispatches returned." },
        articles: { type: "array", items: ARTICLE_ITEM_SCHEMA, description: "Newest published dispatches." },
      },
      required: ["language", "count", "articles"],
    },
    handler: async (args = {}) => {
      if (args.limit !== undefined && (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > 25)) {
        const err = new Error("Invalid parameter 'limit': must be an integer between 1 and 25.");
        err.rpcCode = -32602;
        throw err;
      }
      const language = args.language === "he" ? "he" : "en";
      const articles = await queryArticlesSafe({
        category: args.category || "",
        language,
        limit: args.limit || 10,
      });
      return {
        language,
        category: args.category || null,
        count: articles.length,
        articles,
      };
    },
  },
  {
    name: "get_article_by_slug",
    title: "Read Full Article by Slug",
    description: "Fetch the complete plain-text body, summary, author, tags, and primary source citations for a single TrendingTech Daily article using a slug from search_articles or get_latest_articles.",
    annotations: {
      title: "Read Full Article by Slug",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          minLength: 2,
          maxLength: 180,
          description: "Exact article URL slug (e.g. 'fieldforge-gpu-em-simulation-kicad-eda') returned by search_articles or get_latest_articles.",
        },
      },
      required: ["slug"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        slug: { type: "string", description: "Canonical article slug." },
        title: { type: "string", description: "Full headline of the article." },
        category: { type: "string", description: "Editorial category slug." },
        author: { type: "string", description: "Article author or editorial desk." },
        publishedAt: { type: ["string", "null"], description: "ISO-8601 publication timestamp." },
        readingTimeMinutes: { type: "integer", description: "Estimated reading time in minutes." },
        excerpt: { type: "string", description: "Summary deck of the article." },
        bodyText: { type: "string", description: "Clean plain-text body stripped of HTML markup." },
        tags: { type: "array", items: { type: "string" }, description: "Topic tags attached to the article." },
        sources: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string", description: "Source title or publication." },
              url: { type: "string", description: "External primary source URL." },
            },
          },
          description: "Primary engineering and research sources cited by the article.",
        },
        aiAssisted: {
          type: "boolean",
          description: "True when editorial synthesis used AI assistance alongside upstream source attribution.",
        },
        url: { type: "string", description: "Canonical HTML article URL." },
        markdownUrl: { type: "string", description: "Direct Markdown twin URL." },
      },
      required: ["slug", "title", "category", "author", "bodyText", "sources", "aiAssisted", "url", "markdownUrl"],
    },
    handler: async (args) => {
      if (!args || typeof args.slug !== "string" || args.slug.trim().length < 2) {
        const err = new Error("Invalid parameter 'slug': provide a valid article slug string.");
        err.rpcCode = -32602;
        throw err;
      }
      const article = await fetchArticleBySlugSafe(args.slug);
      if (!article) {
        return {
          __isToolError: true,
          message: `Article slug '${args.slug}' was not found. Call get_latest_articles or search_articles first to obtain a valid published slug.`,
        };
      }
      const cat = cleanCategorySlug(article.category);
      const prefix = article.language === "he" ? "/he" : "";
      const slug = article.slug || args.slug.trim();
      return {
        slug,
        title: article.title || "",
        category: cat,
        author: article.author || "TrendingTech Editorial Desk",
        publishedAt: article.createdAt || null,
        readingTimeMinutes: Number(article.readingTimeMinutes) || 3,
        excerpt: article.excerpt || "",
        bodyText: stripHtmlTags(article.content || article.excerpt || ""),
        tags: Array.isArray(article.tags) ? article.tags : [],
        sources: normalizeArticleSources(article),
        aiAssisted: article.aiAssisted !== undefined ? Boolean(article.aiAssisted) : true,
        url: `${SITE_ORIGIN}${prefix}/${cat}/${slug}`,
        markdownUrl: `${SITE_ORIGIN}${prefix}/${cat}/${slug}.md`,
      };
    },
  },
  {
    name: "search_ai_tools",
    title: "Search Curated AI Tools Directory",
    description: "Search TrendingTech Daily's 100+ curated AI tools, MCP connectors, Claude skills, and open-source AI repositories by keyword, category, or tool type. Follow up with get_ai_tool_details for install commands. MCP Apps: renders AI tools explorer grid.",
    _meta: { ui: { resourceUri: "ui://trendingtechdaily/ai-tools-grid" } },
    annotations: {
      title: "Search Curated AI Tools Directory",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          minLength: 1,
          maxLength: 150,
          description: "Search keyword matched against tool names, capabilities, tags, and personas (e.g. 'coding', 'mcp', 'rag', 'cursor').",
        },
        type: {
          type: "string",
          enum: ["claude-skill", "mcp-connector", "github-repo", "llm-product", "agent-framework"],
          description: "Optional AI tool classification filter.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 30,
          description: "Maximum number of matching AI tools to return (integer 1-30, defaults to 12).",
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Executed search keyword." },
        count: { type: "integer", description: "Number of matching AI tools returned." },
        tools: { type: "array", items: AI_TOOL_ITEM_SCHEMA, description: "Matching AI directory entries." },
      },
      required: ["query", "count", "tools"],
    },
    handler: async (args) => {
      if (!args || typeof args.query !== "string" || args.query.trim().length === 0) {
        const err = new Error("Invalid parameter 'query': provide a non-empty keyword to search AI tools.");
        err.rpcCode = -32602;
        throw err;
      }
      const cap = Math.min(Math.max(Number(args.limit) || 12, 1), 30);
      const q = args.query.trim().toLowerCase();
      const allTools = await getMergedAiTools();
      const matches = allTools.filter((t) => {
        if (args.type && t.type !== args.type) return false;
        const haystack = [t.name, t.slug, t.category, t.type, t.summary, ...t.tags, ...t.bestFor].join(" ").toLowerCase();
        return haystack.includes(q);
      });
      return {
        query: args.query.trim(),
        count: Math.min(matches.length, cap),
        tools: matches.slice(0, cap),
      };
    },
  },
  {
    name: "get_ai_tool_details",
    title: "Get AI Tool Profile by Slug",
    description: "Retrieve the complete profile for one AI tool from the TrendingTech Daily directory by slug, including CLI install command, official homepage, source repo, pricing model, and target personas.",
    annotations: {
      title: "Get AI Tool Profile by Slug",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          minLength: 2,
          maxLength: 100,
          description: "AI tool slug returned by search_ai_tools (for example 'claude-code', 'cursor', or 'ollama').",
        },
      },
      required: ["slug"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        tool: AI_TOOL_ITEM_SCHEMA,
      },
      required: ["tool"],
    },
    handler: async (args) => {
      if (!args || typeof args.slug !== "string" || args.slug.trim().length < 2) {
        const err = new Error("Invalid parameter 'slug': provide an AI tool slug from search_ai_tools.");
        err.rpcCode = -32602;
        throw err;
      }
      const target = args.slug.trim().toLowerCase();
      const allTools = await getMergedAiTools();
      const match = allTools.find((t) => t.slug.toLowerCase() === target);
      if (!match) {
        return {
          __isToolError: true,
          message: `AI tool slug '${args.slug}' not found. Call search_ai_tools first to discover valid tool slugs.`,
        };
      }
      return { tool: match };
    },
  },
  {
    name: "get_market_watchlist",
    title: "Get Semiconductor & AI Market Watchlist",
    description: "Retrieve the public equity and digital asset watchlist tracked on TrendingTech Daily (NVIDIA, TSMC, ASML, Broadcom, hyperscalers, Bitcoin), optionally filtered by sector. MCP Apps: renders interactive market watchlist table.",
    _meta: { ui: { resourceUri: "ui://trendingtechdaily/market-watchlist" } },
    annotations: {
      title: "Get Semiconductor & AI Market Watchlist",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        sector: {
          type: "string",
          enum: ["semiconductors", "cloud", "ai", "computing", "crypto"],
          description: "Optional sector filter to restrict tickers to semiconductors, cloud, ai, computing, or crypto.",
        },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        boardUrl: { type: "string", description: "Canonical URL of the live market watchlist page." },
        sector: { type: ["string", "null"], description: "Applied sector filter or null when returning all tracked tickers." },
        count: { type: "integer", description: "Number of tickers returned." },
        equities: {
          type: "array",
          items: {
            type: "object",
            properties: {
              symbol: { type: "string", description: "Ticker symbol such as NVDA, TSM, or ASML." },
              name: { type: "string", description: "Full company or asset name." },
              sector: { type: "string", description: "Industry sector classification." },
              exchange: { type: "string", description: "Primary listing exchange." },
              pageUrl: { type: "string", description: "Link to the TrendingTech Daily market board." },
            },
            required: ["symbol", "name", "sector", "exchange", "pageUrl"],
          },
          description: "Tracked semiconductor, cloud, AI, and crypto tickers.",
        },
        disclaimer: {
          type: "string",
          description: "English financial regulatory disclaimer (informational only; not investment advice).",
        },
        disclaimerHe: {
          type: "string",
          description: "Hebrew financial regulatory disclaimer per Israeli investment advice regulations.",
        },
      },
      required: ["boardUrl", "count", "equities", "disclaimer", "disclaimerHe"],
    },
    handler: async (args = {}) => {
      if (args.sector !== undefined && !["semiconductors", "cloud", "ai", "computing", "crypto"].includes(args.sector)) {
        const err = new Error("Invalid parameter 'sector': must be one of semiconductors, cloud, ai, computing, or crypto.");
        err.rpcCode = -32602;
        throw err;
      }
      const equities = args.sector
        ? MARKET_WATCHLIST.filter((item) => item.sector === args.sector)
        : MARKET_WATCHLIST;
      return {
        boardUrl: `${SITE_ORIGIN}/stock-data`,
        sector: args.sector || null,
        count: equities.length,
        equities,
        disclaimer: FINANCIAL_DISCLAIMER_EN,
        disclaimerHe: FINANCIAL_DISCLAIMER_HE,
      };
    },
  },
  {
    name: "list_podcasts",
    title: "List Curated Tech & AI Podcasts",
    description: "List engineering, frontier AI research, semiconductor fab, systems programming, and cybersecurity podcasts curated by TrendingTech Daily, optionally filtered by topic.",
    annotations: {
      title: "List Curated Tech & AI Podcasts",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          enum: ["ai", "semiconductors", "systems", "cybersecurity", "markets"],
          description: "Optional topic filter to list podcasts focused on a single technical domain.",
        },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        directoryUrl: { type: "string", description: "Canonical URL of the TrendingTech Daily podcasts directory." },
        count: { type: "integer", description: "Number of curated podcasts returned." },
        podcasts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              slug: { type: "string", description: "Podcast identifier slug." },
              title: { type: "string", description: "Podcast title." },
              hosts: { type: "string", description: "Primary hosts." },
              topic: { type: "string", description: "Primary subject domain." },
              summary: { type: "string", description: "Editorial summary of the show's technical depth." },
              directoryUrl: { type: "string", description: "Link to the podcasts directory." },
            },
            required: ["slug", "title", "hosts", "topic", "summary", "directoryUrl"],
          },
          description: "Curated technical podcasts.",
        },
      },
      required: ["directoryUrl", "count", "podcasts"],
    },
    handler: async (args = {}) => {
      const podcasts = args.topic
        ? CURATED_PODCASTS.filter((p) => p.topic === args.topic)
        : CURATED_PODCASTS;
      return {
        directoryUrl: `${SITE_ORIGIN}/podcasts`,
        count: podcasts.length,
        podcasts,
      };
    },
  },
  {
    name: "subscribe_newsletter",
    title: "Subscribe to Weekly Intelligence Newsletter",
    description: "Initiate a double opt-in subscription for a user's email address to the free Friday TrendingTech Daily AI and semiconductor intelligence briefing in English ('en') or Hebrew ('he'). Sends a verification email; call only with explicit user intent.",
    annotations: {
      title: "Subscribe to Weekly Intelligence Newsletter",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        email: {
          type: "string",
          minLength: 5,
          maxLength: 254,
          description: "Valid email address of the reader requesting the weekly TrendingTech Daily newsletter.",
        },
        language: {
          type: "string",
          enum: ["en", "he"],
          description: "Preferred newsletter edition language: 'en' for English (default) or 'he' for Hebrew.",
        },
      },
      required: ["email"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        ok: { type: "boolean", description: "True when the double opt-in request succeeded." },
        status: { type: "string", description: "Subscription status ('pending_confirmation' or 'active')." },
        message: { type: "string", description: "Human-readable double opt-in confirmation status." },
        subscribed: { type: "boolean", description: "True once confirmed; false while awaiting email confirmation." },
        email: { type: "string", description: "Normalized subscriber email address." },
        language: { type: "string", description: "Requested edition language (en or he)." },
        frequency: { type: "string", description: "Delivery cadence of the newsletter." },
        unsubscribeUrl: { type: "string", description: "Self-service one-click unsubscribe URL." },
      },
      required: ["ok", "status", "message", "subscribed", "email", "language", "frequency", "unsubscribeUrl"],
    },
    handler: async (args) => {
      const email = args && typeof args.email === "string" ? args.email.trim().toLowerCase() : "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        const err = new Error("Invalid parameter 'email': provide a valid email address (e.g. reader@example.com).");
        err.rpcCode = -32602;
        throw err;
      }
      const language = args.language === "he" ? "he" : "en";
      const result = await requestNewsletterDoubleOptIn({
        email,
        lang: language,
        source: "mcp_agent",
      });
      const unsubscribeUrl = result.unsubscribeToken
        ? `${SITE_ORIGIN}/unsubscribeNewsletter?token=${encodeURIComponent(result.unsubscribeToken)}`
        : `${SITE_ORIGIN}/unsubscribe.html?email=${encodeURIComponent(email)}`;
      return {
        ok: true,
        status: result.status || "pending_confirmation",
        message: result.message || "Confirmation email sent (double opt-in required).",
        subscribed: result.status === "active",
        email: result.email || email,
        language,
        frequency: "weekly-friday",
        unsubscribeUrl,
      };
    },
  },
  {
    name: "calculate_llm_cost",
    title: "Calculate LLM API Token Cost & Hebrew Overhead",
    description: "Calculate monthly and per-1,000-request API token costs in USD and ILS across 14 December 2026 frontier and open-weights LLMs (Claude 5.5 Opus/Sonnet/Haiku, Gemini 4 Ultra/Pro/Flash, GPT-5.4/GPT-5/Mini, Grok 4.5, DeepSeek V4, Qwen 4, Llama 4), including Prompt Caching discounts, Batch API 50% savings, and optional Hebrew BPE subword overhead.",
    annotations: {
      title: "Calculate LLM API Token Cost & Hebrew Overhead",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        requestsPerDay: {
          type: "integer",
          minimum: 1,
          maximum: 5000000,
          description: "Estimated number of API requests executed per day (defaults to 1,000 requests/day).",
        },
        inputTokensPerReq: {
          type: "integer",
          minimum: 1,
          maximum: 2000000,
          description: "Average input prompt and RAG context tokens per request (defaults to 2,000 tokens).",
        },
        outputTokensPerReq: {
          type: "integer",
          minimum: 0,
          maximum: 200000,
          description: "Average generated completion tokens per request (defaults to 600 output tokens).",
        },
        cacheHitRatio: {
          type: "number",
          minimum: 0,
          maximum: 0.95,
          description: "Fraction of input tokens served from Prompt Cache between 0.0 and 0.95 (defaults to 0.3).",
        },
        useBatchApi: {
          type: "boolean",
          description: "Set true to apply the 50% asynchronous Batch API discount across supported providers.",
        },
        isHebrewText: {
          type: "boolean",
          description: "Set true to apply each model's Hebrew/non-Latin BPE subword token overhead multiplier.",
        },
        modelSlug: {
          type: "string",
          description: "Optional model slug filter such as 'gemini-3-8-flash', 'claude-sonnet-4-5', or 'gpt-4-1'.",
        },
        promptSample: {
          type: "string",
          description: "Optional sample prompt text in English or Hebrew to estimate exact subword token overhead.",
        },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        calculatorUrl: { type: "string", description: "Canonical URL of the interactive LLM API Cost Calculator." },
        updatedAt: { type: "string", description: "ISO date when the LLM token rate catalog was last verified." },
        usdToIlsRate: { type: "number", description: "USD to ILS conversion rate used for shekel estimates." },
        promptEstimate: {
          type: ["object", "null"],
          description: "Token and Hebrew overhead estimate when promptSample was provided, otherwise null.",
        },
        models: {
          type: "array",
          items: { type: "object" },
          description: "Sorted cost breakdown from lowest to highest monthly USD cost.",
        },
      },
      required: ["calculatorUrl", "updatedAt", "usdToIlsRate", "models"],
    },
    handler: async (args = {}) => {
      const sim = calculateLlmApiCosts({
        requestsPerDay: args.requestsPerDay,
        inputTokensPerReq: args.inputTokensPerReq,
        outputTokensPerReq: args.outputTokensPerReq,
        cacheHitRatio: args.cacheHitRatio,
        useBatchApi: Boolean(args.useBatchApi),
        isHebrewText: Boolean(args.isHebrewText),
        modelSlug: args.modelSlug || "",
      });
      const promptEstimate =
        typeof args.promptSample === "string" && args.promptSample.trim().length > 0
          ? estimatePromptTokens(args.promptSample)
          : null;
      return {
        calculatorUrl: `${SITE_ORIGIN}/tools/llm-pricing-calculator`,
        updatedAt: sim.updatedAt,
        usdToIlsRate: sim.usdToIlsRate,
        promptEstimate,
        models: sim.models,
      };
    },
  },
  {
    name: "get_ai_services_status",
    title: "Get Live AI & Cloud Infrastructure Status",
    description: "Check real-time operational health, probe latency in milliseconds, active official incidents, community outage report counts, and working fallback alternatives across ChatGPT/OpenAI, Claude, Google Gemini, Cursor, GitHub Copilot, Perplexity, Cloudflare, and Vercel.",
    annotations: {
      title: "Get Live AI & Cloud Infrastructure Status",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        serviceSlug: {
          type: "string",
          enum: ["chatgpt", "claude", "gemini", "cursor", "github-copilot", "perplexity", "cloudflare", "vercel"],
          description: "Optional service slug filter to inspect a single AI or cloud platform status.",
        },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        statusRadarUrl: { type: "string", description: "Canonical URL of the TrendingTech Daily Live AI Status Radar." },
        checkedAt: { type: "string", description: "UTC ISO-8601 timestamp of the latest telemetry probe." },
        overallState: { type: "string", description: "Aggregate platform health ('operational', 'degraded', or 'outage')." },
        operationalCount: { type: "integer", description: "Number of monitored platforms currently operational." },
        totalCount: { type: "integer", description: "Total number of monitored platforms returned." },
        services: {
          type: "array",
          items: { type: "object" },
          description: "Per-service operational state, latencyMs, activeIncidents, and recommended fallback.",
        },
      },
      required: ["statusRadarUrl", "checkedAt", "overallState", "operationalCount", "totalCount", "services"],
    },
    handler: async (args = {}) => {
      const snapshot = await refreshAiServicesStatus({ force: false });
      const services = args.serviceSlug
        ? snapshot.services.filter((s) => s.slug === args.serviceSlug)
        : snapshot.services;
      return {
        statusRadarUrl: args.serviceSlug ? `${SITE_ORIGIN}/status/${args.serviceSlug}` : `${SITE_ORIGIN}/status`,
        checkedAt: snapshot.checkedAt,
        overallState: snapshot.overallState,
        operationalCount: services.filter((s) => s.state === "operational").length,
        totalCount: services.length,
        services,
      };
    },
  },
  {
    name: "check_local_llm_vram",
    title: "Calculate Local LLM VRAM & Apple Silicon Speed",
    description: "Calculate exact GPU VRAM or Apple Silicon Unified Memory requirements (model weights + KV cache + runtime buffer), compatibility verdict, Ollama CLI command, and estimated generation speed in tokens/sec for open-weight LLMs (DeepSeek-R1, Llama 4, Qwen 3, Gemma 3, Phi-4).",
    annotations: {
      title: "Calculate Local LLM VRAM & Apple Silicon Speed",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        modelSlug: {
          type: "string",
          description: "Open-weight model slug such as 'gemma-3-27b', 'qwen-3-32b', 'deepseek-r1-70b', or 'llama-4-scout-109b'.",
        },
        hardwareId: {
          type: "string",
          description: "Target hardware profile ID such as 'rtx-4090-24gb', 'rtx-5090-32gb', 'mac-m4-pro-48gb', or 'mac-m4-max-128gb'.",
        },
        quantId: {
          type: "string",
          enum: ["Q4_K_M", "Q6_K", "Q8_0", "FP16", "Q3_K_M"],
          description: "Weight quantization preset ('Q4_K_M' recommended default, 'Q6_K', 'Q8_0', 'FP16', or 'Q3_K_M').",
        },
        contextTokens: {
          type: "integer",
          minimum: 512,
          maximum: 262144,
          description: "Active context window size in tokens for KV cache memory calculation (defaults to 8,192 tokens).",
        },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        calculatorUrl: { type: "string", description: "Canonical URL of the Local LLM VRAM Calculator." },
        verdict: { type: "string", description: "Compatibility verdict ('fits', 'tight', 'partial_cpu', or 'wont_fit')." },
        estimatedTokensPerSec: { type: "integer", description: "Estimated generation throughput in tokens per second." },
        breakdownGb: { type: "object", description: "Memory breakdown in GB (weightsGb, kvCacheGb, overheadGb, totalRequiredGb)." },
        model: { type: "object", description: "Evaluated open-weight LLM metadata and Ollama CLI command." },
        hardware: { type: "object", description: "Evaluated GPU or Apple Silicon hardware profile." },
        recommendedHardware: { type: "object", description: "Minimum recommended hardware profile for comfortable execution." },
      },
      required: ["calculatorUrl", "verdict", "estimatedTokensPerSec", "breakdownGb", "model", "hardware", "recommendedHardware"],
    },
    handler: async (args = {}) => {
      const sim = calculateVramCompatibility({
        modelSlug: args.modelSlug,
        hardwareId: args.hardwareId,
        quantId: args.quantId,
        contextTokens: args.contextTokens,
      });
      return {
        calculatorUrl: `${SITE_ORIGIN}/tools/vram-calculator/${sim.model.slug}`,
        verdict: sim.verdict,
        estimatedTokensPerSec: sim.estimatedTokensPerSec,
        breakdownGb: sim.breakdownGb,
        model: sim.model,
        hardware: sim.hardware,
        recommendedHardware: sim.recommendedHardware,
      };
    },
  },
  {
    name: "generate_mcp_config",
    title: "Generate Ready-to-Paste MCP Configuration JSON",
    description: "Generate a valid, client-specific Model Context Protocol configuration JSON file (mcp.json / claude_desktop_config.json) for Cursor, Claude Desktop, VS Code, Windsurf, or Antigravity from TrendingTech Daily's verified MCP server registry.",
    annotations: {
      title: "Generate Ready-to-Paste MCP Configuration JSON",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        servers: {
          type: "array",
          items: { type: "string" },
          description: "Array of verified MCP server slugs (e.g. ['trendingtech-daily', 'github', 'cloudflare', 'firebase', 'figma']).",
        },
        client: {
          type: "string",
          enum: ["cursor", "claude_desktop", "vscode", "windsurf", "antigravity"],
          description: "Target coding agent or IDE client format ('cursor', 'claude_desktop', 'vscode', 'windsurf', or 'antigravity').",
        },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        directoryUrl: { type: "string", description: "Canonical URL of the TrendingTech Daily MCP Servers Directory." },
        client: { type: "string", description: "Target IDE/client identifier." },
        configFilePath: { type: "string", description: "Recommended file path where the generated JSON config should be saved." },
        serverCount: { type: "integer", description: "Number of MCP server entries included in the generated config." },
        configObject: { type: "object", description: "Structured JSON configuration object." },
        configJson: { type: "string", description: "Formatted JSON string ready to write or paste." },
      },
      required: ["directoryUrl", "client", "configFilePath", "serverCount", "configObject", "configJson"],
    },
    handler: async (args = {}) => {
      const built = buildMcpClientConfig({
        slugs: Array.isArray(args.servers) ? args.servers : undefined,
        client: args.client || "cursor",
      });
      return {
        directoryUrl: `${SITE_ORIGIN}/mcp-servers`,
        client: built.client,
        configFilePath: built.configFilePath,
        serverCount: built.serverCount,
        configObject: built.configObject,
        configJson: built.configJson,
      };
    },
  },
  {
    name: "get_llm_benchmarks",
    title: "Query LLM Benchmarks & Official Hebrew AI Index",
    description: "Retrieve TrendingTech Daily's December 2026 LLM benchmark leaderboard comparing 14 frontier and open-weight models (Claude 5.5, Gemini 4, GPT-5.4/GPT-5, Grok 4.5, DeepSeek V4, Qwen 4, Llama 4) across SWE-bench coding, GPQA math/science, agentic MCP tool use, output speed, Pareto value score, and the proprietary 0–100 Hebrew & RTL Engineering Index.",
    annotations: {
      title: "Query LLM Benchmarks & Official Hebrew AI Index",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        sortBy: {
          type: "string",
          enum: ["hebrew", "overall", "coding", "math", "agents", "value", "speed"],
          description: "Ranking dimension used to sort models ('hebrew', 'overall', 'coding', 'math', 'agents', 'value', or 'speed').",
        },
        openWeightsOnly: {
          type: "boolean",
          description: "Set true to filter the leaderboard strictly to open-weights models such as DeepSeek and Llama 4.",
        },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        leaderboardUrl: { type: "string", description: "Canonical URL of the LLM Benchmark Leaderboard." },
        updatedAt: { type: "string", description: "ISO date of the latest benchmark evaluation run." },
        sortBy: { type: "string", description: "Applied ranking dimension." },
        leaders: { type: "object", description: "Top-ranked model names for Hebrew, Coding, and Pareto Value." },
        models: { type: "array", items: { type: "object" }, description: "Ranked model benchmark scorecards." },
      },
      required: ["leaderboardUrl", "updatedAt", "sortBy", "leaders", "models"],
    },
    handler: async (args = {}) => {
      const board = queryBenchmarks({
        sortBy: args.sortBy || "overall",
        openWeightsOnly: Boolean(args.openWeightsOnly),
      });
      return {
        leaderboardUrl: `${SITE_ORIGIN}/benchmarks`,
        updatedAt: board.updatedAt,
        sortBy: board.sortBy,
        leaders: board.leaders,
        models: board.models,
      };
    },
  },
];

// ============================================================================
// DOCS MCP TOOLS (3 focused read-only documentation tools)
// ============================================================================
const DOCS_TOOLS = [
  {
    name: "search_site_docs",
    title: "Search Site Documentation & Agent Guides",
    description: "Use this tool first when looking for integration instructions, Markdown URL rules, or section indexes by keyword. Searches all TrendingTech Daily documentation pages and returns matching page slugs, titles, categories, canonical URLs, and summaries.",
    annotations: {
      title: "Search Site Documentation & Agent Guides",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          minLength: 1,
          maxLength: 200,
          description: "Keyword or topic to search across documentation pages (e.g. 'webmcp', 'markdown', 'ai-tools', 'rss', 'hebrew').",
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    handler: async (args) => {
      if (!args || typeof args.query !== "string" || args.query.trim().length === 0) {
        const err = new Error("Invalid parameter 'query': provide a non-empty documentation search keyword.");
        err.rpcCode = -32602;
        throw err;
      }
      const q = args.query.trim().toLowerCase();
      const matches = DOCS_CATALOG.map((doc) => {
        const content = doc.getContent();
        const hay = `${doc.slug} ${doc.title} ${doc.summary} ${content}`.toLowerCase();
        if (!hay.includes(q)) return null;
        return {
          page: doc.slug,
          title: doc.title,
          category: doc.category,
          url: doc.url,
          summary: doc.summary,
        };
      }).filter(Boolean);

      return {
        query: args.query.trim(),
        count: matches.length,
        results: matches.length > 0 ? matches : DOCS_CATALOG.slice(0, 4).map((d) => ({
          page: d.slug,
          title: d.title,
          category: d.category,
          url: d.url,
          summary: d.summary,
        })),
      };
    },
  },
  {
    name: "get_docs_page",
    title: "Read Full Documentation Page in Markdown",
    description: "Use this tool when you know a documentation page slug from search_site_docs (such as 'llms.txt', 'agents.md', or 'ai-tools/llms.txt') and need the complete file. Returns the page slug, title, canonical URL, and full Markdown text.",
    annotations: {
      title: "Read Full Documentation Page in Markdown",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        page: {
          type: "string",
          enum: DOCS_CATALOG.map((d) => d.slug),
          description: "Documentation file path slug returned by search_site_docs (e.g. 'llms.txt', 'agents.md', 'llms-full.txt', 'ai-tools/llms.txt').",
        },
      },
      required: ["page"],
      additionalProperties: false,
    },
    handler: async (args) => {
      if (!args || typeof args.page !== "string" || args.page.trim().length === 0) {
        const err = new Error(`Invalid parameter 'page': choose one of ${DOCS_CATALOG.map((d) => d.slug).join(", ")}.`);
        err.rpcCode = -32602;
        throw err;
      }
      const cleaned = args.page.trim().replace(/^\/+/, "");
      const doc = DOCS_CATALOG.find((d) => d.slug === cleaned);
      if (!doc) {
        const err = new Error(`Unknown documentation page '${args.page}'. Available pages: ${DOCS_CATALOG.map((d) => d.slug).join(", ")}.`);
        err.rpcCode = -32602;
        throw err;
      }
      return {
        page: doc.slug,
        title: doc.title,
        url: doc.url,
        markdown: doc.getContent(),
      };
    },
  },
  {
    name: "list_editorial_sections",
    title: "List Editorial Verticals, Directories & Feeds",
    description: "Use this tool to enumerate TrendingTech Daily's site structure before browsing categories or syndication feeds. Returns section count plus each section's slug, kind ('vertical', 'directory', or 'feed'), English URL, Markdown URL, Hebrew URL, and editorial focus.",
    annotations: {
      title: "List Editorial Verticals, Directories & Feeds",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: ["vertical", "directory", "feed"],
          description: "Optional section kind filter: 'vertical' for news categories, 'directory' for interactive catalogs, or 'feed' for RSS/XML sitemaps.",
        },
      },
      additionalProperties: false,
    },
    handler: async (args = {}) => {
      if (args.kind !== undefined && !["vertical", "directory", "feed"].includes(args.kind)) {
        const err = new Error("Invalid parameter 'kind': must be 'vertical', 'directory', or 'feed'.");
        err.rpcCode = -32602;
        throw err;
      }
      const sections = args.kind
        ? EDITORIAL_SECTIONS.filter((s) => s.kind === args.kind)
        : EDITORIAL_SECTIONS;
      return {
        count: sections.length,
        sections,
      };
    },
  },
];

// ============================================================================
// PRODUCT MCP RESOURCES (4 MCP App UI views + 2 data resources)
// ============================================================================
function listProductResources() {
  return [
    ...MCP_UI_RESOURCES.map((r) => ({
      uri: r.uri,
      name: r.name,
      description: r.description,
      mimeType: r.mimeType,
    })),
    {
      uri: "trendingtech://index/llms-txt",
      name: "TrendingTech Daily Root Index (llms.txt)",
      description: "Markdown navigation index of all editorial verticals, directories, MCP servers, and machine-readable feeds.",
      mimeType: "text/markdown",
    },
    {
      uri: "trendingtech://feeds/latest-dispatches",
      name: "Latest Published Dispatches Snapshot",
      description: "JSON snapshot of the most recent published technology and AI dispatches on TrendingTech Daily.",
      mimeType: "application/json",
    },
  ];
}

async function readProductResource(uri) {
  const uiView = MCP_UI_RESOURCES.find((r) => r.uri === uri);
  if (uiView) {
    return {
      contents: [
        {
          uri: uiView.uri,
          mimeType: uiView.mimeType,
          text: uiView.html,
        },
      ],
    };
  }
  if (uri === "trendingtech://index/llms-txt") {
    const llmsEntry = DOCS_CATALOG.find((d) => d.slug === "llms.txt");
    return {
      contents: [
        {
          uri,
          mimeType: "text/markdown",
          text: llmsEntry ? llmsEntry.getContent() : FALLBACK_LLMS_TXT,
        },
      ],
    };
  }
  if (uri === "trendingtech://feeds/latest-dispatches") {
    const articles = await queryArticlesSafe({ limit: 10 });
    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify({ generatedAt: new Date().toISOString(), count: articles.length, articles }, null, 2),
        },
      ],
    };
  }
  const err = new Error(`Resource not found: '${uri}'. Call resources/list for available URIs.`);
  err.rpcCode = -32002;
  throw err;
}

function serializeToolDescriptor(tool, includeOutputSchema) {
  const out = {
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: tool.annotations,
  };
  if (tool._meta) {
    out._meta = tool._meta;
  }
  if (includeOutputSchema && tool.outputSchema) {
    out.outputSchema = tool.outputSchema;
  }
  return out;
}

async function dispatchRpcMessage(msg, surfaceConfig, resHeaders) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) {
    return {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid Request: expected a JSON-RPC 2.0 object." },
    };
  }

  const hasId = Object.prototype.hasOwnProperty.call(msg, "id") && msg.id !== undefined;
  const id = hasId ? msg.id : null;

  if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string" || !msg.method.trim()) {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Invalid JSON-RPC 2.0 request: 'jsonrpc' must be '2.0' and 'method' must be a string." },
    };
  }

  // Notifications (no id) acknowledge silently per JSON-RPC 2.0 & MCP Streamable HTTP
  if (!hasId) {
    return null;
  }

  const method = msg.method;
  const params = msg.params && typeof msg.params === "object" ? msg.params : {};

  try {
    if (method === "initialize") {
      const requestedVersion = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      const negotiatedVersion = SUPPORTED_PROTOCOLS.includes(requestedVersion)
        ? requestedVersion
        : DEFAULT_PROTOCOL;
      if (!resHeaders["Mcp-Session-Id"]) {
        resHeaders["Mcp-Session-Id"] = crypto.randomUUID();
      }
      resHeaders["MCP-Protocol-Version"] = negotiatedVersion;

      const capabilities = {
        tools: { listChanged: false },
      };
      if (surfaceConfig.enableResources) {
        capabilities.resources = { subscribe: false, listChanged: false };
      }

      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: negotiatedVersion,
          capabilities,
          serverInfo: surfaceConfig.serverInfo,
          instructions: surfaceConfig.instructions,
        },
      };
    }

    if (method === "ping") {
      return { jsonrpc: "2.0", id, result: {} };
    }

    if (method === "prompts/list") {
      return { jsonrpc: "2.0", id, result: { prompts: [] } };
    }

    if (method === "tools/list") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          tools: surfaceConfig.tools.map((t) => serializeToolDescriptor(t, surfaceConfig.includeOutputSchema)),
        },
      };
    }

    if (method === "tools/call") {
      const toolName = typeof params.name === "string" ? params.name.trim() : "";
      if (!toolName) {
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Invalid params: 'name' is required for tools/call." },
        };
      }
      const tool = surfaceConfig.tools.find((t) => t.name === toolName);
      if (!tool) {
        return {
          jsonrpc: "2.0",
          id,
          error: {
            code: -32602,
            message: `Unknown tool '${toolName}'. Available tools: ${surfaceConfig.tools.map((t) => t.name).join(", ")}.`,
          },
        };
      }
      if (params.arguments !== undefined && (typeof params.arguments !== "object" || params.arguments === null || Array.isArray(params.arguments))) {
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Invalid params: 'arguments' must be a JSON object." },
        };
      }

      const rawArgs = params.arguments || {};
      const allowedProps = (tool.inputSchema && tool.inputSchema.properties) || {};
      if (tool.inputSchema && tool.inputSchema.additionalProperties === false) {
        const unknownKeys = Object.keys(rawArgs).filter((k) => !Object.prototype.hasOwnProperty.call(allowedProps, k));
        if (unknownKeys.length > 0) {
          return {
            jsonrpc: "2.0",
            id,
            error: {
              code: -32602,
              message: `Unknown argument(s) for ${toolName}: ${unknownKeys.join(", ")}. Allowed arguments: ${Object.keys(allowedProps).join(", ") || "none"}.`,
            },
          };
        }
      }

      const data = await tool.handler(rawArgs);
      if (data && data.__isToolError) {
        return {
          jsonrpc: "2.0",
          id,
          result: {
            isError: true,
            content: [{ type: "text", text: data.message }],
          },
        };
      }

      const resultPayload = {
        content: [
          {
            type: "text",
            text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
          },
        ],
      };
      if (surfaceConfig.includeOutputSchema && tool.outputSchema && typeof data === "object" && data !== null) {
        resultPayload.structuredContent = data;
      }

      return {
        jsonrpc: "2.0",
        id,
        result: resultPayload,
      };
    }

    if (surfaceConfig.enableResources && method === "resources/list") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          resources: listProductResources(),
        },
      };
    }

    if (surfaceConfig.enableResources && method === "resources/read") {
      const uri = typeof params.uri === "string" ? params.uri.trim() : "";
      if (!uri) {
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Invalid params: 'uri' string is required for resources/read." },
        };
      }
      const resourceResult = await readProductResource(uri);
      return {
        jsonrpc: "2.0",
        id,
        result: resourceResult,
      };
    }

    return {
      jsonrpc: "2.0",
      id,
      error: {
        code: -32601,
        message: `Method not found: '${method}'. Supported methods: initialize, ping, tools/list, tools/call${surfaceConfig.enableResources ? ", resources/list, resources/read" : ""}.`,
      },
    };
  } catch (err) {
    const code = Number.isInteger(err.rpcCode) ? err.rpcCode : -32603;
    return {
      jsonrpc: "2.0",
      id,
      error: {
        code,
        message: err.message || "Internal MCP server error.",
      },
    };
  }
}

function setMcpHeaders(req, res) {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID");
  res.set("Access-Control-Expose-Headers", "Mcp-Session-Id, MCP-Protocol-Version");
  res.set("Cache-Control", "no-store");
  res.set("Link", LINK_HEADER);
  const incomingSession = req.get("Mcp-Session-Id");
  if (incomingSession) {
    res.set("Mcp-Session-Id", incomingSession);
  }
}

function createMcpRouter(surfaceConfig) {
  const router = express.Router();

  router.options(["/", "/server-card"], (req, res) => {
    setMcpHeaders(req, res);
    res.status(204).end();
  });

  router.get("/server-card", (req, res) => {
    setMcpHeaders(req, res);
    res.set("Cache-Control", "public, max-age=300, s-maxage=600");
    res.status(200).json(surfaceConfig.serverCard);
  });

  router.post("/", async (req, res) => {
    setMcpHeaders(req, res);
    const body = req.body;
    const extraHeaders = {};

    if (body === undefined || body === null || (typeof body !== "object")) {
      return res.status(400).json({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: request body must be valid JSON." },
      });
    }

    if (Array.isArray(body)) {
      if (body.length === 0) {
        return res.status(400).json({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32600, message: "Invalid Request: empty JSON-RPC batch." },
        });
      }
      const responses = (await Promise.all(body.map((item) => dispatchRpcMessage(item, surfaceConfig, extraHeaders)))).filter(Boolean);
      for (const [k, v] of Object.entries(extraHeaders)) {
        res.set(k, v);
      }
      if (responses.length === 0) {
        return res.status(202).end();
      }
      return res.status(200).json(responses);
    }

    const singleResponse = await dispatchRpcMessage(body, surfaceConfig, extraHeaders);
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.set(k, v);
    }
    if (!singleResponse) {
      return res.status(202).end();
    }

    const accept = String(req.get("Accept") || "").toLowerCase();
    const wantsSseOnly = accept.includes("text/event-stream") && !accept.includes("application/json") && !accept.includes("*/*");
    if (wantsSseOnly) {
      res.set("Content-Type", "text/event-stream; charset=utf-8");
      return res.status(200).send(`event: message\ndata: ${JSON.stringify(singleResponse)}\n\n`);
    }

    return res.status(200).json(singleResponse);
  });

  router.get("/", (req, res) => {
    setMcpHeaders(req, res);
    res.set("Allow", "POST, DELETE, OPTIONS");
    return res.status(405).json({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32600,
        message: `Use HTTP POST for Streamable HTTP JSON-RPC requests. Server card available at ${surfaceConfig.serverCardPath}.`,
      },
    });
  });

  router.delete("/", (req, res) => {
    setMcpHeaders(req, res);
    return res.status(200).json({ terminated: true });
  });

  return router;
}

const productMcpRouter = createMcpRouter({
  serverInfo: {
    name: "trendingtech-daily",
    title: "TrendingTech Daily",
    version: "1.0.0",
  },
  instructions: PRODUCT_INSTRUCTIONS,
  tools: PRODUCT_TOOLS,
  enableResources: true,
  includeOutputSchema: true,
  serverCard: PRODUCT_SERVER_CARD,
  serverCardPath: "/api/mcp/server-card",
});

const docsMcpRouter = createMcpRouter({
  serverInfo: {
    name: "trendingtech-daily-docs",
    title: "TrendingTech Daily Docs",
    version: "1.0.0",
  },
  instructions: DOCS_INSTRUCTIONS,
  tools: DOCS_TOOLS,
  enableResources: false,
  includeOutputSchema: false,
  serverCard: DOCS_SERVER_CARD,
  serverCardPath: "/api/docs/mcp/server-card",
});

module.exports = {
  productMcpRouter,
  docsMcpRouter,
  PRODUCT_SERVER_CARD,
  DOCS_SERVER_CARD,
  PRODUCT_TOOLS,
  DOCS_TOOLS,
  queryArticlesSafe,
  fetchArticleBySlugSafe,
  getMergedAiTools,
  MARKET_WATCHLIST,
  stripHtmlTags,
  normalizeArticleSources,
  FINANCIAL_DISCLAIMER_EN,
  FINANCIAL_DISCLAIMER_HE,
};
