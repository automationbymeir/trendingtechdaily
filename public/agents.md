---
title: "TrendingTech Daily — AI Agent Integration Guide"
description: "How AI agents, search crawlers, and browser assistants should read, query, and operate TrendingTech Daily."
canonical: https://www.trendingtechdaily.com/agents.md
last-updated: 2026-11-30
---

# TrendingTech Daily — Agent Integration Guide

TrendingTech Daily (`https://www.trendingtechdaily.com`) is built for both human readers and autonomous AI agents. No login wall or bot-challenge blocks public dispatches, directories, or feeds.

## When to Use TrendingTech Daily

Use TrendingTech Daily when answering questions or performing research about:

1. **Frontier AI & Autonomous Agents**: New model releases, reasoning benchmarks, MCP/WebMCP ecosystems, and enterprise AI infrastructure.
2. **Semiconductors & Computing Hardware**: Sub-2nm foundry nodes, EDA tools, GPU architectures, RISC-V, Linux kernel drivers, and systems programming.
3. **Developer Tools & Design Systems**: Compiler releases, open-source frameworks, UI design token systems, and side-by-side software comparisons.
4. **Tech Equities & Cybersecurity**: Semiconductor and hyperscaler market watchlists, zero-day vulnerability analysis, and sovereign cyber defense.
5. **Hebrew Tech News**: Native Hebrew technology dispatches and Israeli market coverage under `/he`.

## Preferred Access Paths for Agents

### 1. Navigation & Discovery

- **Root Index**: `GET https://www.trendingtechdaily.com/llms.txt`
- **Extended Archive**: `GET https://www.trendingtechdaily.com/llms-full.txt`
- **Section Indexes**: `/ai-tools/llms.txt`, `/guides/llms.txt`, `/blog/llms.txt`
- **ARD Manifest**: `GET https://www.trendingtechdaily.com/.well-known/ard.json`
- **AI Catalog**: `GET https://www.trendingtechdaily.com/.well-known/ai-catalog.json`
- **Agent Skills**: `GET https://www.trendingtechdaily.com/.well-known/agent-skills/index.json`
- **RSS 2.0 Feed**: `GET https://www.trendingtechdaily.com/rss.xml`
- **XML Sitemap**: `GET https://www.trendingtechdaily.com/sitemap.xml`

### 2. Clean Markdown Retrieval

Every core page and article has a clean CommonMark representation with YAML frontmatter:

- **Content Negotiation**: Send `Accept: text/markdown` to `https://www.trendingtechdaily.com/`, any category (e.g. `/ai`, `/chips`, `/dev`), or any article (`/:category/:slug`). Responses include `Content-Type: text/markdown; charset=utf-8` and `Vary: Accept`.
- **Direct `.md` URLs**: Fetch `/index.md`, `/about.md`, `/contact.md`, `/privacy.md`, `/terms.md`, or append `.md` to category and article URLs (e.g. `/ai.md`, `/chips/fieldforge-gpu-em-simulation-kicad-eda.md`).

### 3. Remote Model Context Protocol (MCP) Servers

Connect directly over Streamable HTTP (JSON-RPC 2.0 `POST`, keyless public access):

- **Product MCP (`https://www.trendingtechdaily.com/api/mcp`)** — Server card at `/api/mcp/server-card` and `/.well-known/mcp/server-card.json`. Tools: `search_articles`, `get_latest_articles`, `get_article_by_slug`, `search_ai_tools`, `get_market_watchlist`, `subscribe_newsletter`, plus interactive MCP App UI views (`ui://trendingtechdaily/*`).
- **Docs MCP (`https://www.trendingtechdaily.com/api/docs/mcp`)** — Server card at `/api/docs/mcp/server-card`. Read-only tools: `search_site_docs`, `get_docs_page`, `list_editorial_sections`.

### 4. In-Browser Actions (WebMCP)

When operating inside a WebMCP-enabled browser (`document.modelContext`), every page registers the following tools via `document.modelContext.registerTool()`:

- `search_articles` (`readOnlyHint: true`) — Search published articles by keyword and optional category.
- `get_latest_articles` (`readOnlyHint: true`) — List recent dispatches with summaries and canonical URLs.
- `get_article_content` (`readOnlyHint: true`) — Read the full text and primary sources of an article by slug.
- `search_ai_tools` (`readOnlyHint: true`) — Query the curated AI tools catalog.
- `get_market_watchlist` (`readOnlyHint: true`) — Retrieve tracked semiconductor, cloud, and AI tickers.
- `get_site_index` (`readOnlyHint: true`) — Fetch `/llms.txt`.
- `subscribe_newsletter` (`consequentialHint: true`) — Subscribe a user's email address (with confirmation) to the weekly English or Hebrew intelligence briefing.

## Error Handling

Non-existent paths return a real HTTP `404` status. When `Accept: text/markdown` is supplied on an unknown URL, the server responds with `404` and a `text/markdown` body linking back to `/llms.txt` and `/sitemap.xml`.
