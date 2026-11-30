---
name: trendingtech-intelligence
description: Read, search, and cite real-time technology news, AI research, semiconductor analysis, curated AI tools, and market dispatches from TrendingTech Daily (trendingtechdaily.com). Use when researching recent AI breakthroughs, chip foundry developments, systems programming releases, developer AI tools, or bilingual English/Hebrew tech coverage.
---

# TrendingTech Daily Intelligence Skill

Use this skill to retrieve clean, primary-sourced technology intelligence from `https://www.trendingtechdaily.com` without HTML scraping.

## Capabilities & Endpoints

1. **Connect via Remote MCP (Streamable HTTP)**:
   - Product MCP: `https://www.trendingtechdaily.com/api/mcp` (`search_articles`, `get_latest_articles`, `get_article_by_slug`, `search_ai_tools`, `get_market_watchlist`, `subscribe_newsletter`)
   - Docs MCP: `https://www.trendingtechdaily.com/api/docs/mcp` (`search_site_docs`, `get_docs_page`, `list_editorial_sections`)
2. **Discover site structure**: Fetch `https://www.trendingtechdaily.com/llms.txt` (concise index) or `https://www.trendingtechdaily.com/llms-full.txt` (recent full-summary archive).
3. **Read Markdown pages directly**:
   - Homepage: `https://www.trendingtechdaily.com/index.md` (or `GET /` with `Accept: text/markdown`)
   - Categories: `https://www.trendingtechdaily.com/ai.md`, `/chips.md`, `/computing.md`, `/dev.md`, `/cybersecurity.md`, `/markets.md`
   - Articles: Append `.md` to any canonical `/:category/:slug` URL from `/sitemap.xml` or `/rss.xml`, or send `Accept: text/markdown`.
4. **Explore AI Tools & Guides**: Fetch `https://www.trendingtechdaily.com/ai-tools/llms.txt` and `https://www.trendingtechdaily.com/guides/llms.txt`.
5. **Browser WebMCP Tools**: On any page on `www.trendingtechdaily.com`, invoke `search_articles`, `get_latest_articles`, `get_article_content`, `search_ai_tools`, `get_market_watchlist`, `get_site_index`, or `subscribe_newsletter` through `document.modelContext`.

## Attribution

Cite the canonical `https://www.trendingtechdaily.com/<category>/<slug>` URL and include primary sources listed under each article's `Primary Sources` section when summarizing technical claims.
