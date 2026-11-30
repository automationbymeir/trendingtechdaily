---
title: "TrendingTech Daily API & MCP Documentation"
description: "Developer and AI agent reference for TrendingTech Daily's REST API v1, Sandbox, OpenAPI 3.1 spec, Streamable HTTP MCP servers, NLWeb /ask, and WebMCP tools."
canonical: https://www.trendingtechdaily.com/docs
last-updated: 2026-11-30
---

# TrendingTech Daily API & MCP Documentation

TrendingTech Daily provides zero-signup programmatic access via Streamable HTTP MCP servers, a versioned REST API (`/api/v1`), a non-mutating Sandbox (`/api/sandbox/v1`), NLWeb (`/ask`), and Markdown twins.

## Discovery & Schema Links

- **OpenAPI 3.1 Specification**: https://www.trendingtechdaily.com/openapi.json
- **RFC 9727 API Catalog**: https://www.trendingtechdaily.com/.well-known/api-catalog
- **Product MCP Server**: `POST https://www.trendingtechdaily.com/api/mcp` ([Server Card](https://www.trendingtechdaily.com/api/mcp/server-card))
- **Docs MCP Server**: `POST https://www.trendingtechdaily.com/api/docs/mcp` ([Server Card](https://www.trendingtechdaily.com/api/docs/mcp/server-card))
- **Authentication & Scopes Guide**: https://www.trendingtechdaily.com/auth.md

## REST API v1 Endpoints

Base URLs:
- Production: `https://www.trendingtechdaily.com/api/v1`
- Sandbox (safe dry-run): `https://www.trendingtechdaily.com/api/sandbox/v1`

| Method | Path | Scope (Optional) | Description |
| --- | --- | --- | --- |
| `GET` | `/status` | Public | Operational health, `apiVersion`, and environment mode |
| `GET` | `/articles` | `articles:read` | Cursor-paginated published dispatches (`q`, `category`, `language`, `limit`, `cursor`) |
| `GET` | `/articles/{slug}` | `articles:read` | Full plain-text body, summary, tags, and primary source links |
| `GET` | `/ai-tools` | `ai_tools:read` | Cursor-paginated catalog of 100+ AI tools, skills, and MCP connectors |
| `GET` | `/watchlist` | `watchlist:read` | Semiconductor, cloud, AI, and crypto watchlist tickers |
| `POST` | `/newsletter/subscribe` | `newsletter:write` | Idempotent weekly newsletter subscription (`Idempotency-Key` supported) |
| `POST` | `/briefings` | `articles:read` | Start async topic briefing job (`202 Accepted` + `Location` polling URL) |
| `GET` | `/briefings/{jobId}` | `articles:read` | Poll async briefing job status and compiled dispatches |

## NLWeb Search (`/ask`)

Query dispatches in NLWeb JSON or Server-Sent Events (`text/event-stream`):

```bash
curl -sS "https://www.trendingtechdaily.com/ask?query=semiconductors&limit=5"
curl -sS -N -H "Accept: text/event-stream" "https://www.trendingtechdaily.com/ask?query=rust+gpu&streaming=true"
```
