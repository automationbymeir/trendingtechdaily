// functions/api/mcpDocsData.js
// Cloud-Run-safe documentation & editorial taxonomy registry for TrendingTech Daily MCP servers.
// Reads from ../../public when available in local dev/test, with embedded authoritative fallbacks
// for Cloud Functions / Cloud Run containers where /public is deployed separately to Hosting.

"use strict";

const fs = require("fs");
const path = require("path");

const SITE_ORIGIN = "https://www.trendingtechdaily.com";

function readPublicOrFallback(relPath, fallbackContent) {
  const candidates = [
    path.join(__dirname, "..", "..", "public", relPath),
    path.join(process.cwd(), "public", relPath),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, "utf8");
      }
    } catch (_err) {
      // Ignore filesystem probe errors and use fallback
    }
  }
  return fallbackContent;
}

const FALLBACK_LLMS_TXT = `# TrendingTech Daily

> Independent bilingual (English & Hebrew) technology intelligence publication covering frontier AI research, semiconductors & 2nm foundries, developer toolchains, cybersecurity, design systems, curated AI tools, and public tech equities.

TrendingTech Daily (${SITE_ORIGIN}) publishes daily technical analysis, primary-source engineering dispatches, side-by-side AI tool comparisons, and market intelligence for engineers, founders, researchers, and AI agents.

## Core Entry Points

- [Homepage (Markdown)](${SITE_ORIGIN}/index.md): Latest featured dispatches, platform overview, and top stories in clean Markdown.
- [Extended Content Archive (llms-full.txt)](${SITE_ORIGIN}/llms-full.txt): Full summaries and direct links to recent published dispatches across all verticals.
- [Agent Integration Guide (agents.md)](${SITE_ORIGIN}/agents.md): How AI agents connect via MCP, negotiate Markdown, invoke WebMCP tools, and query feeds.
- [Product MCP Server](${SITE_ORIGIN}/api/mcp): Streamable HTTP MCP server for searching articles, AI tools, market watchlists, podcasts, and newsletter subscriptions.
- [Docs MCP Server](${SITE_ORIGIN}/api/docs/mcp): Streamable HTTP MCP server for site documentation, section indexes, and editorial taxonomy.
- [AI Tools Directory Index](${SITE_ORIGIN}/ai-tools/llms.txt): Curated AI software directory, architecture guide, and AI glossary links.
- [LLM API Cost & Hebrew Token Calculator](${SITE_ORIGIN}/tools/llm-pricing-calculator): Interactive token budget simulator and Markdown table (\`/tools/llm-pricing-calculator.md\`).
- [Live AI & Cloud Status Radar](${SITE_ORIGIN}/status): Real-time 5-minute outage and latency monitor across 8 AI and developer platforms (\`/status.md\`).
- [Local LLM Hardware & VRAM Simulator](${SITE_ORIGIN}/tools/vram-calculator): GPU & Apple Silicon Unified Memory compatibility and tokens/sec calculator (\`/tools/vram-calculator.md\`).
- [Official MCP Servers Directory & JSON Builder](${SITE_ORIGIN}/mcp-servers): Verified Model Context Protocol registry and 1-click config generator (\`/mcp-servers.md\`).
- [LLM Benchmarks & Hebrew AI Index](${SITE_ORIGIN}/benchmarks): Side-by-side coding, math, Pareto value, and Hebrew/RTL engineering leaderboard (\`/benchmarks.md\`).
- [Editorial Blog Index](${SITE_ORIGIN}/blog/llms.txt): Long-form editorial essays and technical deep dives.
`;

const FALLBACK_AGENTS_MD = `# TrendingTech Daily — Agent Integration Guide

TrendingTech Daily (${SITE_ORIGIN}) is built for both human readers and autonomous AI agents. No login wall or bot-challenge blocks public dispatches, directories, or feeds.

## Remote Model Context Protocol (MCP) Servers

- **Product MCP (${SITE_ORIGIN}/api/mcp)**: Streamable HTTP JSON-RPC 2.0 server exposing search_articles, get_latest_articles, get_article_by_slug, search_ai_tools, get_ai_tool_details, get_market_watchlist, list_podcasts, and subscribe_newsletter, plus interactive ui:// MCP App views.
- **Docs MCP (${SITE_ORIGIN}/api/docs/mcp)**: Read-only Streamable HTTP server exposing search_site_docs, get_docs_page, and list_editorial_sections.

## Clean Markdown Retrieval

Send \`Accept: text/markdown\` to \`${SITE_ORIGIN}/\`, any category (\`/ai\`, \`/chips\`, \`/dev\`), or any article (\`/:category/:slug\`), or append \`.md\` directly (\`/index.md\`, \`/about.md\`, \`/contact.md\`, \`/privacy.md\`, \`/terms.md\`).

## In-Browser WebMCP

Every HTML page registers \`document.modelContext.registerTool()\` handlers for \`search_articles\`, \`get_latest_articles\`, \`get_article_content\`, \`search_ai_tools\`, \`get_market_watchlist\`, \`get_site_index\`, and \`subscribe_newsletter\`.
`;

const DOCS_CATALOG = [
  {
    slug: "llms.txt",
    title: "TrendingTech Daily Root Agent Index (llms.txt)",
    url: `${SITE_ORIGIN}/llms.txt`,
    category: "navigation",
    summary: "Top-level navigation index of all editorial verticals, directories, MCP servers, Markdown twins, RSS/sitemap feeds, and trust pages.",
    getContent: () => readPublicOrFallback("llms.txt", FALLBACK_LLMS_TXT),
  },
  {
    slug: "agents.md",
    title: "AI Agent Integration Guide (agents.md)",
    url: `${SITE_ORIGIN}/agents.md`,
    category: "integration",
    summary: "Complete guide for connecting to Product & Docs MCP servers, negotiating text/markdown responses, invoking in-page WebMCP tools, and handling 404s.",
    getContent: () => readPublicOrFallback("agents.md", FALLBACK_AGENTS_MD),
  },
  {
    slug: "docs.md",
    title: "API & MCP Developer Portal (docs.md)",
    url: `${SITE_ORIGIN}/docs.md`,
    category: "integration",
    summary: "Complete REST API v1, Sandbox (/api/sandbox/v1), OpenAPI 3.1, Streamable HTTP MCP, and NLWeb /ask reference.",
    getContent: () => readPublicOrFallback(
      "docs.md",
      `# TrendingTech Daily API & MCP Documentation\n\nOpenAPI: ${SITE_ORIGIN}/openapi.json · Product MCP: ${SITE_ORIGIN}/api/mcp · Docs MCP: ${SITE_ORIGIN}/api/docs/mcp · Sandbox: ${SITE_ORIGIN}/api/sandbox/v1`
    ),
  },
  {
    slug: "auth.md",
    title: "Authentication & Scopes Guide (auth.md)",
    url: `${SITE_ORIGIN}/auth.md`,
    category: "integration",
    summary: "Keyless public access posture and optional OAuth 2.0 + PKCE (S256) scoped permissions (articles:read, ai_tools:read, watchlist:read, newsletter:write).",
    getContent: () => readPublicOrFallback(
      "auth.md",
      `# Authentication & Scopes\n\nPublic read endpoints and MCP servers require no credentials. Optional OAuth 2.0 + PKCE metadata at ${SITE_ORIGIN}/.well-known/openid-configuration.`
    ),
  },
  {
    slug: "llms-full.txt",
    title: "Extended Dispatches Archive (llms-full.txt)",
    url: `${SITE_ORIGIN}/llms-full.txt`,
    category: "archive",
    summary: "Extended Markdown reference containing summaries, reading times, and primary source citations for recent published dispatches.",
    getContent: () => readPublicOrFallback(
      "llms-full.txt",
      `# TrendingTech Daily — Extended Agent Reference\n\nFetch ${SITE_ORIGIN}/llms-full.txt or call get_latest_articles on ${SITE_ORIGIN}/api/mcp for live dispatches.`
    ),
  },
  {
    slug: "index.md",
    title: "Homepage Markdown Twin (index.md)",
    url: `${SITE_ORIGIN}/index.md`,
    category: "navigation",
    summary: "Clean CommonMark twin of the TrendingTech Daily homepage with featured stories, editorial scope, and directory links.",
    getContent: () => readPublicOrFallback(
      "index.md",
      `# TrendingTech Daily — Homepage\n\nVisit ${SITE_ORIGIN}/index.md or send Accept: text/markdown to ${SITE_ORIGIN}/.`
    ),
  },
  {
    slug: "ai-tools/llms.txt",
    title: "AI Tools Directory Index (ai-tools/llms.txt)",
    url: `${SITE_ORIGIN}/ai-tools/llms.txt`,
    category: "directories",
    summary: "Navigation guide to the curated 100-tool AI Tools Directory, AI Architecture Guide (/ai-tools/guide), AI Glossary (/ai-tools/glossary), and tool comparisons (/compare).",
    getContent: () => readPublicOrFallback(
      "ai-tools/llms.txt",
      `# TrendingTech Daily — AI Tools Directory\n\n- Directory: ${SITE_ORIGIN}/ai-tools\n- Architecture Guide: ${SITE_ORIGIN}/ai-tools/guide\n- Glossary: ${SITE_ORIGIN}/ai-tools/glossary\n- Comparisons: ${SITE_ORIGIN}/compare`
    ),
  },
  {
    slug: "blog/llms.txt",
    title: "Editorial Blog Index (blog/llms.txt)",
    url: `${SITE_ORIGIN}/blog/llms.txt`,
    category: "editorial",
    summary: "Index of long-form engineering essays, systems architecture analyses, and technical post-mortems on TrendingTech Daily.",
    getContent: () => readPublicOrFallback(
      "blog/llms.txt",
      `# TrendingTech Daily — Editorial Deep Dives\n\nBrowse long-form essays at ${SITE_ORIGIN}/blog and recent dispatches via ${SITE_ORIGIN}/rss.xml.`
    ),
  },
  {
    slug: "about.md",
    title: "About TrendingTech Daily & Editorial Standards (about.md)",
    url: `${SITE_ORIGIN}/about.md`,
    category: "organization",
    summary: "Newsroom background, bilingual English/Hebrew coverage mission, primary-source verification policy, and organization details.",
    getContent: () => readPublicOrFallback(
      "about.md",
      `# About TrendingTech Daily\n\nTrendingTech Daily is an independent bilingual (English & Hebrew) technology news publication operated by Automation by Meir and headquartered in Jerusalem, Israel. Contact: info@trendingtechdaily.com.`
    ),
  },
  {
    slug: "contact.md",
    title: "Editorial & Press Contact Channels (contact.md)",
    url: `${SITE_ORIGIN}/contact.md`,
    category: "organization",
    summary: "Direct newsroom contact address (info@trendingtechdaily.com), story tip submission guidelines, and social channels.",
    getContent: () => readPublicOrFallback(
      "contact.md",
      `# Contact TrendingTech Daily\n\n- Editorial & Press Desk: info@trendingtechdaily.com\n- Contact Page: ${SITE_ORIGIN}/contact\n- Hebrew Contact Page: ${SITE_ORIGIN}/he/contact`
    ),
  },
  {
    slug: "privacy.md",
    title: "Privacy Policy (privacy.md)",
    url: `${SITE_ORIGIN}/privacy.md`,
    category: "legal",
    summary: "Reader privacy commitments, analytics practices, newsletter data handling, and unsubscribe controls.",
    getContent: () => readPublicOrFallback(
      "privacy.md",
      `# Privacy Policy — TrendingTech Daily\n\nCanonical URL: ${SITE_ORIGIN}/privacy. Data inquiries: info@trendingtechdaily.com.`
    ),
  },
  {
    slug: "terms.md",
    title: "Terms of Service & Citation Policy (terms.md)",
    url: `${SITE_ORIGIN}/terms.md`,
    category: "legal",
    summary: "Terms governing human and automated access, RSS syndication, attribution requirements, and citation norms.",
    getContent: () => readPublicOrFallback(
      "terms.md",
      `# Terms of Service — TrendingTech Daily\n\nCanonical URL: ${SITE_ORIGIN}/terms. Automated agents are welcome to read and cite articles with canonical URL attribution.`
    ),
  },
];

const EDITORIAL_SECTIONS = [
  { slug: "ai", kind: "vertical", title: "Artificial Intelligence", url: `${SITE_ORIGIN}/ai`, markdownUrl: `${SITE_ORIGIN}/ai.md`, hebrewUrl: `${SITE_ORIGIN}/he/ai`, focus: "Foundation models, multimodal reasoning, inference optimization, and AI research." },
  { slug: "ai-models", kind: "vertical", title: "Reasoning Models & LLMs", url: `${SITE_ORIGIN}/ai-models`, markdownUrl: `${SITE_ORIGIN}/ai-models.md`, hebrewUrl: `${SITE_ORIGIN}/he/ai-models`, focus: "Test-time compute scaling, evaluations, and open-weight model releases." },
  { slug: "autonomous-agents", kind: "vertical", title: "Autonomous AI Agents", url: `${SITE_ORIGIN}/autonomous-agents`, markdownUrl: `${SITE_ORIGIN}/autonomous-agents.md`, hebrewUrl: `${SITE_ORIGIN}/he/autonomous-agents`, focus: "Tool-calling protocols, MCP, WebMCP, and multi-agent orchestration." },
  { slug: "dev", kind: "vertical", title: "Developer Tools & Architecture", url: `${SITE_ORIGIN}/dev`, markdownUrl: `${SITE_ORIGIN}/dev.md`, hebrewUrl: `${SITE_ORIGIN}/he/dev`, focus: "Compilers, IDEs, Rust/C/Go/TypeScript runtimes, and open-source infrastructure." },
  { slug: "computing", kind: "vertical", title: "Computing & Hardware", url: `${SITE_ORIGIN}/computing`, markdownUrl: `${SITE_ORIGIN}/computing.md`, hebrewUrl: `${SITE_ORIGIN}/he/computing`, focus: "Superclusters, GPUs, Linux kernel engineering, retrocomputing, and quantum hardware." },
  { slug: "chips", kind: "vertical", title: "Silicon & Foundries", url: `${SITE_ORIGIN}/chips`, markdownUrl: `${SITE_ORIGIN}/chips.md`, hebrewUrl: `${SITE_ORIGIN}/he/chips`, focus: "Sub-2nm wafer nodes, EUV lithography, EDA simulation, and semiconductor supply chains." },
  { slug: "cybersecurity", kind: "vertical", title: "Cybersecurity & Defense", url: `${SITE_ORIGIN}/cybersecurity`, markdownUrl: `${SITE_ORIGIN}/cybersecurity.md`, hebrewUrl: `${SITE_ORIGIN}/he/cybersecurity`, focus: "Zero-day vulnerabilities, memory-safe kernel code, and cloud security posture." },
  { slug: "cyber-warfare", kind: "vertical", title: "Cyber Warfare", url: `${SITE_ORIGIN}/cyber-warfare`, markdownUrl: `${SITE_ORIGIN}/cyber-warfare.md`, hebrewUrl: `${SITE_ORIGIN}/he/cyber-warfare`, focus: "Critical infrastructure defense and sovereign threat intelligence." },
  { slug: "markets", kind: "vertical", title: "Tech Equities & Markets", url: `${SITE_ORIGIN}/markets`, markdownUrl: `${SITE_ORIGIN}/markets.md`, hebrewUrl: `${SITE_ORIGIN}/he/markets`, focus: "Semiconductor earnings, hyperscaler CapEx analysis, and public market multiples." },
  { slug: "startups", kind: "vertical", title: "VC & Tech Startups", url: `${SITE_ORIGIN}/startups`, markdownUrl: `${SITE_ORIGIN}/startups.md`, hebrewUrl: `${SITE_ORIGIN}/he/startups`, focus: "Seed-to-growth AI venture rounds, Israeli tech ecosystem, and founder deep dives." },
  { slug: "gadgets", kind: "vertical", title: "Consumer Tech & Gadgets", url: `${SITE_ORIGIN}/gadgets`, markdownUrl: `${SITE_ORIGIN}/gadgets.md`, hebrewUrl: `${SITE_ORIGIN}/he/gadgets`, focus: "Spatial computing, edge AI hardware, and wearables." },
  { slug: "ai-tools", kind: "directory", title: "AI Tools Directory", url: `${SITE_ORIGIN}/ai-tools`, markdownUrl: `${SITE_ORIGIN}/ai-tools/llms.txt`, hebrewUrl: `${SITE_ORIGIN}/he/ai-tools`, focus: "Curated 100-tool catalog of Claude skills, MCP connectors, GitHub repos, and LLM products." },
  { slug: "compare", kind: "directory", title: "AI Tool Comparisons", url: `${SITE_ORIGIN}/compare`, markdownUrl: `${SITE_ORIGIN}/ai-tools/llms.txt`, hebrewUrl: `${SITE_ORIGIN}/he/compare`, focus: "Side-by-side feature and workflow evaluations of developer AI tools." },
  { slug: "design-systems", kind: "directory", title: "Design Systems Decoded", url: `${SITE_ORIGIN}/design-systems`, markdownUrl: `${SITE_ORIGIN}/llms.txt`, hebrewUrl: `${SITE_ORIGIN}/he/design-systems`, focus: "Production UI token architectures and component system breakdowns." },
  { slug: "llm-cost-calculator", kind: "directory", title: "LLM API Cost & Hebrew Token Tax Calculator", url: `${SITE_ORIGIN}/tools/llm-pricing-calculator`, markdownUrl: `${SITE_ORIGIN}/tools/llm-pricing-calculator.md`, hebrewUrl: `${SITE_ORIGIN}/he/tools/llm-pricing-calculator`, focus: "Interactive 12-model LLM API cost simulator, Prompt Caching discounts, and Hebrew BPE token overhead inspector." },
  { slug: "status", kind: "directory", title: "Live AI & Developer Infrastructure Status Radar", url: `${SITE_ORIGIN}/status`, markdownUrl: `${SITE_ORIGIN}/status.md`, hebrewUrl: `${SITE_ORIGIN}/he/status`, focus: "Live 5-minute operational health, latency, incident tracker, and fallback alternatives across ChatGPT, Claude, Gemini, Cursor, Copilot, Perplexity, Cloudflare, and Vercel." },
  { slug: "vram-calculator", kind: "directory", title: "Local LLM Hardware & VRAM Simulator", url: `${SITE_ORIGIN}/tools/vram-calculator`, markdownUrl: `${SITE_ORIGIN}/tools/vram-calculator.md`, hebrewUrl: `${SITE_ORIGIN}/he/tools/vram-calculator`, focus: "Exact GPU VRAM and Apple Silicon Unified Memory footprint, KV cache math, and tokens/sec estimator for Ollama and open-weight LLMs." },
  { slug: "mcp-servers", kind: "directory", title: "Verified MCP Servers Directory & Config Builder", url: `${SITE_ORIGIN}/mcp-servers`, markdownUrl: `${SITE_ORIGIN}/mcp-servers.md`, hebrewUrl: `${SITE_ORIGIN}/he/mcp-servers`, focus: "Curated Model Context Protocol server registry with 1-click mcp_config.json generation for Cursor, Claude Desktop, VS Code, Windsurf, and Antigravity." },
  { slug: "benchmarks", kind: "directory", title: "LLM Benchmark Leaderboard & Hebrew AI Index", url: `${SITE_ORIGIN}/benchmarks`, markdownUrl: `${SITE_ORIGIN}/benchmarks.md`, hebrewUrl: `${SITE_ORIGIN}/he/benchmarks`, focus: "Original dataset ranking 12 LLMs across SWE-bench coding, GPQA math, MCP tool calling, Pareto value, and the 0–100 Hebrew & RTL Engineering Index." },
  { slug: "stock-data", kind: "directory", title: "Tech Stock Watchlist", url: `${SITE_ORIGIN}/stock-data`, markdownUrl: `${SITE_ORIGIN}/llms.txt`, hebrewUrl: `${SITE_ORIGIN}/he/stock-data`, focus: "Live market watchlist tracking NVIDIA, TSMC, ASML, Broadcom, and cloud hyperscalers." },
  { slug: "podcasts", kind: "directory", title: "Tech Podcasts Directory", url: `${SITE_ORIGIN}/podcasts`, markdownUrl: `${SITE_ORIGIN}/llms.txt`, hebrewUrl: `${SITE_ORIGIN}/he/podcasts`, focus: "Curated engineering, AI research, semiconductor, and venture capital podcasts." },
  { slug: "rss", kind: "feed", title: "RSS 2.0 Syndication Feed", url: `${SITE_ORIGIN}/rss.xml`, markdownUrl: `${SITE_ORIGIN}/llms-full.txt`, hebrewUrl: `${SITE_ORIGIN}/he`, focus: "Standard XML feed of recent published dispatches." },
  { slug: "sitemap", kind: "feed", title: "Canonical XML Sitemap", url: `${SITE_ORIGIN}/sitemap.xml`, markdownUrl: `${SITE_ORIGIN}/llms.txt`, hebrewUrl: `${SITE_ORIGIN}/he`, focus: "Full canonical URL index with lastmod timestamps and English/Hebrew hreflang alternates." },
];

module.exports = {
  SITE_ORIGIN,
  DOCS_CATALOG,
  EDITORIAL_SECTIONS,
  FALLBACK_LLMS_TXT,
};
