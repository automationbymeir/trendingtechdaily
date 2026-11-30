// functions/http/agentNegotiation.js
// Shared HTTP helpers for AI agent content negotiation (Accept: text/markdown,
// Bot-UA markdown serving, .md URL twins, RFC 8288 Link headers, and Markdown 404s).

const SITE_ORIGIN = "https://www.trendingtechdaily.com";

const AGENT_USER_RE = /\b(ChatGPT-User|Claude-User|Perplexity-User)\b/i;

/**
 * Determines whether the incoming request should receive text/markdown.
 * - Explicit .md URL suffix -> true
 * - Accept header includes text/markdown (and does not rank text/html higher) -> true
 * - Known user-triggered AI agent UA with Accept: * / * (not asking for text/html) -> true
 */
function wantsMarkdown(req) {
  if (!req) return false;
  const reqPath = String(req.path || "");
  if (reqPath.endsWith(".md")) return true;

  const accept = String((req.headers && req.headers.accept) || "").toLowerCase();
  const ua = String((req.headers && req.headers["user-agent"]) || "");

  if (accept.includes("text/markdown") || accept.includes("text/x-markdown")) {
    // Respect explicit preference if text/html has higher quality, otherwise serve markdown
    const mdMatch = accept.match(/text\/(?:x-)?markdown(?:\s*;\s*q=([0-9.]+))?/);
    const htmlMatch = accept.match(/text\/html(?:\s*;\s*q=([0-9.]+))?/);
    const mdQ = mdMatch ? (mdMatch[1] !== undefined ? parseFloat(mdMatch[1]) : 1.0) : 0;
    const htmlQ = htmlMatch ? (htmlMatch[1] !== undefined ? parseFloat(htmlMatch[1]) : 1.0) : 0;
    if (!htmlMatch || mdQ >= htmlQ) {
      return mdQ > 0;
    }
  }

  if (AGENT_USER_RE.test(ua) && !accept.includes("text/html")) {
    return true;
  }

  return false;
}

/**
 * Attaches Vary: Accept and RFC 8288 Link discovery headers.
 */
function setAgentDiscoveryHeaders(res, { canonicalPath = "/", markdownPath = "/index.md" } = {}) {
  const existingVary = res.getHeader ? res.getHeader("Vary") : null;
  if (!existingVary) {
    res.set("Vary", "Accept, User-Agent");
  } else {
    let varyStr = String(existingVary);
    if (!varyStr.toLowerCase().includes("accept")) varyStr += ", Accept";
    if (!varyStr.toLowerCase().includes("user-agent")) varyStr += ", User-Agent";
    res.set("Vary", varyStr);
  }

  const links = [
    `<${SITE_ORIGIN}${canonicalPath}>; rel="canonical"`,
    `</sitemap.xml>; rel="sitemap"; type="application/xml"`,
    `<${markdownPath}>; rel="alternate"; type="text/markdown"`,
    `</llms.txt>; rel="describedby"; type="text/plain"`,
    `</.well-known/ard.json>; rel="ard"; type="application/json"`,
    `</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/json"`,
  ];
  res.set("Link", links.join(", "));
}

/**
 * Converts HTML article fragments into clean, well-formed CommonMark.
 */
function htmlToMarkdown(html) {
  if (!html) return "";
  let md = String(html);

  md = md.replace(/<script[\s\S]*?<\/script>/gi, "");
  md = md.replace(/<style[\s\S]*?<\/style>/gi, "");
  md = md.replace(/<ins[\s\S]*?<\/ins>/gi, "");

  md = md.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n\n# $1\n\n");
  md = md.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n\n## $1\n\n");
  md = md.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n\n### $1\n\n");
  md = md.replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, "\n\n#### $1\n\n");
  md = md.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)");
  md = md.replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, "**$1**");
  md = md.replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, "*$1*");
  md = md.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`");
  md = md.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, "\n\n> $1\n\n");
  md = md.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1");
  md = md.replace(/<\/(?:p|div|ul|ol|section|article)>/gi, "\n\n");
  md = md.replace(/<br\s*\/?>/gi, "\n");
  md = md.replace(/<[^>]+>/g, "");

  md = md
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–");

  return md.replace(/\n{3,}/g, "\n\n").trim();
}

function yamlSafe(val) {
  const clean = String(val || "").replace(/\r?\n/g, " ").replace(/"/g, '\\"').trim();
  return `"${clean}"`;
}

function buildFrontmatter({ title, description, canonical, lastUpdated }) {
  const lines = [
    "---",
    `title: ${yamlSafe(title)}`,
    `description: ${yamlSafe(description)}`,
    `canonical: ${canonical}`,
    `last-updated: ${lastUpdated || new Date().toISOString().slice(0, 10)}`,
    "---",
    "",
  ];
  return lines.join("\n");
}

function sendMarkdown404(req, res) {
  const requestedPath = String((req && req.originalUrl) || (req && req.path) || "/unknown");
  setAgentDiscoveryHeaders(res, { canonicalPath: "/", markdownPath: "/index.md" });
  res.set("Content-Type", "text/markdown; charset=utf-8");
  res.set("Cache-Control", "no-cache, no-store, must-revalidate");

  const body = [
    "---",
    'title: "404 Not Found — TrendingTech Daily"',
    'description: "The requested resource was not found on TrendingTech Daily."',
    `canonical: ${SITE_ORIGIN}/`,
    "---",
    "",
    "# 404 — Page Not Found",
    "",
    `The path \`${requestedPath}\` does not exist on **TrendingTech Daily**.`,
    "",
    "## Helpful Resources for AI Agents & Visitors",
    "",
    `- [Agent Navigation Index (llms.txt)](${SITE_ORIGIN}/llms.txt): Complete machine-readable directory of sections, feeds, and capabilities.`,
    `- [Extended Agent Archive (llms-full.txt)](${SITE_ORIGIN}/llms-full.txt): Recent full-text dispatches and platform reference.`,
    `- [Homepage (Markdown)](${SITE_ORIGIN}/index.md): Latest AI, semiconductor, developer, and market dispatches.`,
    `- [XML Sitemap](${SITE_ORIGIN}/sitemap.xml): Canonical list of all published articles, AI tools, and comparisons.`,
    `- [AI Tools Directory](${SITE_ORIGIN}/ai-tools): Curated index of developer and enterprise AI tools.`,
    `- [Contact Editorial Desk](${SITE_ORIGIN}/contact): Reach the TrendingTech Daily team.`,
    "",
  ].join("\n");

  return res.status(404).send(body);
}

module.exports = {
  SITE_ORIGIN,
  wantsMarkdown,
  setAgentDiscoveryHeaders,
  htmlToMarkdown,
  buildFrontmatter,
  sendMarkdown404,
};
