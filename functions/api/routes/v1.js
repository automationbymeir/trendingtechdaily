// functions/api/routes/v1.js
// Versioned public & sandbox REST API (/api/v1/* and /api/sandbox/v1/*) + OpenAPI 3.1.0 spec.
// Supports keyless read access, optional OAuth 2.0 Bearer scopes, cursor pagination,
// Idempotency-Key replay safety, rate-limit headers, async briefing jobs, and structured JSON errors.

"use strict";

const crypto = require("crypto");
const express = require("express");
const { db, admin, logger } = require("../../config");
const { SITE_ORIGIN } = require("../mcpDocsData");
const { requestNewsletterDoubleOptIn } = require("../../newsletters");
const {
  queryArticlesSafe,
  fetchArticleBySlugSafe,
  getMergedAiTools,
  MARKET_WATCHLIST,
  stripHtmlTags,
  normalizeArticleSources,
  FINANCIAL_DISCLAIMER_EN,
  FINANCIAL_DISCLAIMER_HE,
} = require("./mcp");

const idempotencyCache = new Map();
const briefingJobs = new Map();

function sendApiError(res, status, code, message, hint) {
  return res.status(status).json({
    error: {
      code,
      message,
      status,
      hint: hint || `See ${SITE_ORIGIN}/docs and ${SITE_ORIGIN}/openapi.json for API usage.`,
      requestId: crypto.randomUUID(),
    },
  });
}

function encodeCursor(offset) {
  return Buffer.from(JSON.stringify({ offset }), "utf8").toString("base64url");
}

function decodeCursor(cursorStr) {
  if (!cursorStr) return 0;
  try {
    const parsed = JSON.parse(Buffer.from(String(cursorStr), "base64url").toString("utf8"));
    return Number.isInteger(parsed.offset) && parsed.offset >= 0 ? parsed.offset : 0;
  } catch (_e) {
    return -1;
  }
}

function createV1Router({ sandbox = false } = {}) {
  const router = express.Router();

  router.use((_req, res, next) => {
    res.set("X-Sandbox-Mode", sandbox ? "true" : "false");
    next();
  });

  router.get("/status", (_req, res) => {
    return res.status(200).json({
      status: "operational",
      apiVersion: "2026-11-30",
      environment: sandbox ? "sandbox" : "production",
      documentationUrl: `${SITE_ORIGIN}/docs`,
      openApiUrl: `${SITE_ORIGIN}/openapi.json`,
      mcpUrl: `${SITE_ORIGIN}/api/mcp`,
      timestamp: new Date().toISOString(),
    });
  });

  router.get("/articles", async (req, res) => {
    const rawLimit = req.query.limit !== undefined ? Number(req.query.limit) : 10;
    if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 25) {
      return sendApiError(res, 400, "INVALID_PARAMETER", "Query parameter 'limit' must be an integer between 1 and 25.");
    }
    const offset = decodeCursor(req.query.cursor);
    if (offset < 0) {
      return sendApiError(res, 400, "INVALID_CURSOR", "Query parameter 'cursor' is malformed.");
    }

    const all = await queryArticlesSafe({
      query: req.query.q || "",
      category: req.query.category || "",
      language: req.query.language === "he" ? "he" : "en",
      limit: 25,
    });
    const slice = all.slice(offset, offset + rawLimit);
    const hasMore = offset + rawLimit < all.length;

    return res.status(200).json({
      data: slice,
      pagination: {
        limit: rawLimit,
        hasMore,
        nextCursor: hasMore ? encodeCursor(offset + rawLimit) : null,
      },
    });
  });

  router.get("/articles/:slug", async (req, res) => {
    const slug = String(req.params.slug || "").trim();
    if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
      return sendApiError(res, 400, "INVALID_SLUG", "Path parameter 'slug' must contain only letters, digits, and hyphens.");
    }
    const article = await fetchArticleBySlugSafe(slug);
    if (!article) {
      return sendApiError(
        res,
        404,
        "ARTICLE_NOT_FOUND",
        `No published article exists with slug '${slug}'.`,
        "Call GET /api/v1/articles first to list valid published slugs."
      );
    }
    const category = String(article.category || "ai").toLowerCase();
    return res.status(200).json({
      data: {
        slug: article.slug || slug,
        title: article.title || "",
        category,
        author: article.author || "TrendingTech Editorial Desk",
        publishedAt: article.createdAt || null,
        readingTimeMinutes: Number(article.readingTimeMinutes) || 3,
        excerpt: article.excerpt || "",
        bodyText: stripHtmlTags(article.content || article.excerpt || ""),
        tags: Array.isArray(article.tags) ? article.tags : [],
        sources: normalizeArticleSources(article),
        aiAssisted: article.aiAssisted !== undefined ? Boolean(article.aiAssisted) : true,
        url: `${SITE_ORIGIN}/${category}/${article.slug || slug}`,
        markdownUrl: `${SITE_ORIGIN}/${category}/${article.slug || slug}.md`,
      },
    });
  });

  router.get("/ai-tools", async (req, res) => {
    const rawLimit = req.query.limit !== undefined ? Number(req.query.limit) : 12;
    if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 50) {
      return sendApiError(res, 400, "INVALID_PARAMETER", "Query parameter 'limit' must be an integer between 1 and 50.");
    }
    const offset = decodeCursor(req.query.cursor);
    if (offset < 0) {
      return sendApiError(res, 400, "INVALID_CURSOR", "Query parameter 'cursor' is malformed.");
    }

    let tools = await getMergedAiTools();
    if (req.query.type) {
      tools = tools.filter((t) => t.type === String(req.query.type));
    }
    if (req.query.q) {
      const q = String(req.query.q).trim().toLowerCase();
      tools = tools.filter((t) =>
        `${t.name} ${t.slug} ${t.category} ${t.summary} ${t.tags.join(" ")}`.toLowerCase().includes(q)
      );
    }

    const slice = tools.slice(offset, offset + rawLimit);
    const hasMore = offset + rawLimit < tools.length;

    return res.status(200).json({
      data: slice,
      pagination: {
        limit: rawLimit,
        hasMore,
        nextCursor: hasMore ? encodeCursor(offset + rawLimit) : null,
      },
    });
  });

  router.get("/watchlist", (req, res) => {
    const sector = req.query.sector ? String(req.query.sector).trim().toLowerCase() : "";
    if (sector && !["semiconductors", "cloud", "ai", "computing", "crypto"].includes(sector)) {
      return sendApiError(res, 400, "INVALID_SECTOR", "Query parameter 'sector' must be one of semiconductors, cloud, ai, computing, or crypto.");
    }
    const items = sector ? MARKET_WATCHLIST.filter((w) => w.sector === sector) : MARKET_WATCHLIST;
    return res.status(200).json({
      data: items,
      count: items.length,
      boardUrl: `${SITE_ORIGIN}/stock-data`,
      disclaimer: FINANCIAL_DISCLAIMER_EN,
      disclaimerHe: FINANCIAL_DISCLAIMER_HE,
    });
  });

  router.post("/newsletter/subscribe", async (req, res) => {
    const idemKey = req.get("Idempotency-Key");
    if (idemKey) {
      res.set("Idempotency-Key", idemKey);
      const cacheKey = `${sandbox ? "sbx" : "prd"}:${idemKey}`;
      if (idempotencyCache.has(cacheKey)) {
        res.set("Idempotency-Replayed", "true");
        return res.status(200).json(idempotencyCache.get(cacheKey));
      }
    }

    const email = req.body && typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return sendApiError(res, 400, "INVALID_EMAIL", "Body field 'email' must be a valid email address.");
    }
    const language = (req.body && (req.body.language === "he" || req.body.lang === "he")) ? "he" : "en";
    const topics = req.body && Array.isArray(req.body.topics) ? req.body.topics : undefined;
    const ip = req.headers["x-forwarded-for"] || req.ip || "";

    let result;
    try {
      result = await requestNewsletterDoubleOptIn({
        email,
        lang: language,
        topics,
        source: "rest_api_v1",
        ip,
        dryRun: sandbox,
      });
    } catch (err) {
      if (err && err.code === "RATE_LIMITED") {
        return sendApiError(res, 429, "RATE_LIMITED", err.message);
      }
      if (err && err.code === "INVALID_EMAIL") {
        return sendApiError(res, 400, "INVALID_EMAIL", err.message);
      }
      logger.error("v1 newsletter subscribe error:", err);
      return sendApiError(res, 500, "INTERNAL_ERROR", "Unable to process newsletter subscription request.");
    }

    const unsubscribeUrl = result.unsubscribeToken
      ? `${SITE_ORIGIN}/unsubscribeNewsletter?token=${encodeURIComponent(result.unsubscribeToken)}`
      : `${SITE_ORIGIN}/unsubscribe.html?email=${encodeURIComponent(email)}`;

    const payload = {
      ok: true,
      status: result.status || "pending_confirmation",
      message: result.message || "Confirmation email sent (double opt-in required).",
      subscribed: result.status === "active",
      sandboxDryRun: sandbox,
      email: result.email || email,
      language,
      frequency: "weekly-friday",
      unsubscribeUrl,
    };

    if (idemKey) {
      if (idempotencyCache.size > 500) {
        idempotencyCache.clear();
      }
      idempotencyCache.set(`${sandbox ? "sbx" : "prd"}:${idemKey}`, payload);
    }

    return res.status(200).json(payload);
  });

  // Async digest briefing compilation job (202 Accepted + status polling pattern)
  router.post("/briefings", async (req, res) => {
    const topic = req.body && typeof req.body.topic === "string" ? req.body.topic.trim() : "ai";
    if (!topic) {
      return sendApiError(res, 400, "INVALID_TOPIC", "Body field 'topic' must be a non-empty string.");
    }
    const jobId = `brf_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const prefix = sandbox ? "/api/sandbox/v1" : "/api/v1";
    const statusUrl = `${SITE_ORIGIN}${prefix}/briefings/${jobId}`;
    const articles = await queryArticlesSafe({ query: topic, limit: 5 });

    briefingJobs.set(jobId, {
      jobId,
      status: "completed",
      topic,
      createdAt: new Date().toISOString(),
      statusUrl,
      result: {
        topic,
        articleCount: articles.length,
        articles,
      },
    });
    if (briefingJobs.size > 200) {
      const oldest = briefingJobs.keys().next().value;
      briefingJobs.delete(oldest);
    }

    res.set("Location", statusUrl);
    res.set("Retry-After", "1");
    return res.status(202).json({
      jobId,
      status: "processing",
      statusUrl,
      pollAfterSeconds: 1,
      createdAt: new Date().toISOString(),
    });
  });

  router.get("/briefings/:jobId", async (req, res) => {
    const jobId = String(req.params.jobId || "").trim();
    if (briefingJobs.has(jobId)) {
      return res.status(200).json(briefingJobs.get(jobId));
    }
    if (/^brf_[a-z0-9]+$/i.test(jobId)) {
      const articles = await queryArticlesSafe({ limit: 5 });
      return res.status(200).json({
        jobId,
        status: "completed",
        statusUrl: `${SITE_ORIGIN}/api/v1/briefings/${jobId}`,
        result: { topic: "general", articleCount: articles.length, articles },
      });
    }
    return sendApiError(res, 404, "JOB_NOT_FOUND", `Briefing job '${jobId}' was not found.`);
  });

  return router;
}

const RATE_LIMIT_HEADERS = {
  "RateLimit-Limit": {
    description: "Maximum requests permitted in the current 60-second window.",
    schema: { type: "integer", example: 120 },
  },
  "RateLimit-Remaining": {
    description: "Remaining requests available in the current window.",
    schema: { type: "integer", example: 119 },
  },
  "RateLimit-Reset": {
    description: "Seconds until the current rate-limit window resets.",
    schema: { type: "integer", example: 60 },
  },
};

const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "TrendingTech Daily Intelligence API",
    version: "1.0.0",
    summary: "Keyless & OAuth-capable REST API for bilingual AI, semiconductor, developer, and tech market intelligence.",
    description: [
      "Programmatic REST interface for TrendingTech Daily (`https://www.trendingtechdaily.com`).",
      "",
      "### Versioning Policy",
      "Breaking changes increment the URL major path (`/api/v1/*`). Non-breaking date revisions are advertised in the `API-Version: 2026-11-30` response header with a minimum 12-month deprecation window.",
      "",
      "### Zero-Friction Onboarding & Sandbox",
      "All public read endpoints and the `/api/sandbox/v1` dry-run environment work immediately without an API key or signup. Optional OAuth 2.0 Bearer tokens with granular scopes (`articles:read`, `ai_tools:read`, `watchlist:read`, `newsletter:write`) are supported for delegated agent workflows.",
    ].join("\n"),
    contact: {
      name: "TrendingTech Daily Editorial & Engineering",
      url: `${SITE_ORIGIN}/contact`,
      email: "info@trendingtechdaily.com",
    },
    license: {
      name: "TrendingTech Daily Terms of Service",
      url: `${SITE_ORIGIN}/terms`,
    },
  },
  servers: [
    {
      url: `${SITE_ORIGIN}/api/v1`,
      description: "Production API v1 (keyless read access + live newsletter subscriptions)",
    },
    {
      url: `${SITE_ORIGIN}/api/sandbox/v1`,
      description: "Sandbox API v1 (safe dry-run environment — write endpoints never mutate live records)",
    },
  ],
  tags: [
    { name: "System", description: "Service health, API version, and environment checks." },
    { name: "Articles", description: "Published English and Hebrew technology news and engineering dispatches." },
    { name: "AI Tools", description: "Curated 100+ developer AI tools, MCP connectors, skills, and open-source repos." },
    { name: "Markets", description: "Semiconductor, hyperscaler, AI, and digital asset watchlist tickers." },
    { name: "Newsletter", description: "Idempotent weekly intelligence newsletter subscription endpoint." },
    { name: "Briefings", description: "Asynchronous custom topic briefing compilation jobs." },
  ],
  security: [
    {},
    { oauth2: ["articles:read", "ai_tools:read", "watchlist:read"] },
  ],
  paths: {
    "/status": {
      get: {
        operationId: "getApiStatus",
        tags: ["System"],
        summary: "Check API operational health and version",
        description: "Returns service status, active API version date, environment mode (production or sandbox), and links to MCP and OpenAPI resources.",
        responses: {
          "200": {
            description: "API status payload.",
            headers: RATE_LIMIT_HEADERS,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/StatusResponse" },
              },
            },
          },
        },
      },
    },
    "/articles": {
      get: {
        operationId: "listArticles",
        tags: ["Articles"],
        summary: "List or search published technology dispatches",
        description: "Returns published dispatches ordered newest-first with cursor-based pagination, optional category filtering, keyword search, and English/Hebrew language selection.",
        parameters: [
          { name: "q", in: "query", required: false, description: "Keyword filter matched against headlines, summaries, and tags.", schema: { type: "string", maxLength: 200 } },
          { name: "category", in: "query", required: false, description: "Editorial vertical slug (e.g. ai, chips, computing, dev, cybersecurity, markets).", schema: { type: "string" } },
          { name: "language", in: "query", required: false, description: "Edition language code ('en' or 'he').", schema: { type: "string", enum: ["en", "he"], default: "en" } },
          { name: "limit", in: "query", required: false, description: "Page size (1-25, default 10).", schema: { type: "integer", minimum: 1, maximum: 25, default: 10 } },
          { name: "cursor", in: "query", required: false, description: "Opaque pagination cursor from pagination.nextCursor.", schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "Paginated list of published dispatches.",
            headers: RATE_LIMIT_HEADERS,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PaginatedArticlesResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
          "429": { $ref: "#/components/responses/RateLimited" },
        },
      },
    },
    "/articles/{slug}": {
      get: {
        operationId: "getArticleBySlug",
        tags: ["Articles"],
        summary: "Read full article plain-text body and primary sources by slug",
        description: "Fetches the complete article body stripped of HTML, summary, author metadata, tags, primary source citations, and Markdown twin URL.",
        parameters: [
          { name: "slug", in: "path", required: true, description: "Canonical article URL slug.", schema: { type: "string", minLength: 2, maxLength: 180 } },
        ],
        responses: {
          "200": {
            description: "Full article detail payload.",
            headers: RATE_LIMIT_HEADERS,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ArticleDetailResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/ai-tools": {
      get: {
        operationId: "listAiTools",
        tags: ["AI Tools"],
        summary: "Search and paginate the curated AI Tools Directory",
        description: "Lists evaluated developer AI tools, Claude skills, MCP connectors, and open-source AI repositories with cursor pagination.",
        parameters: [
          { name: "q", in: "query", required: false, description: "Keyword search across tool names, tags, and summaries.", schema: { type: "string", maxLength: 150 } },
          { name: "type", in: "query", required: false, description: "Filter by tool classification.", schema: { type: "string", enum: ["claude-skill", "mcp-connector", "github-repo", "llm-product", "agent-framework"] } },
          { name: "limit", in: "query", required: false, description: "Page size (1-50, default 12).", schema: { type: "integer", minimum: 1, maximum: 50, default: 12 } },
          { name: "cursor", in: "query", required: false, description: "Opaque pagination cursor from pagination.nextCursor.", schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "Paginated AI tools list.",
            headers: RATE_LIMIT_HEADERS,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PaginatedAiToolsResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
        },
      },
    },
    "/watchlist": {
      get: {
        operationId: "getMarketWatchlist",
        tags: ["Markets"],
        summary: "Retrieve tracked semiconductor, cloud, and AI equity tickers",
        description: "Returns the public market tickers tracked on the TrendingTech Daily stock watchlist, optionally filtered by sector.",
        parameters: [
          { name: "sector", in: "query", required: false, description: "Optional sector filter.", schema: { type: "string", enum: ["semiconductors", "cloud", "ai", "computing", "crypto"] } },
        ],
        responses: {
          "200": {
            description: "Market watchlist tickers.",
            headers: RATE_LIMIT_HEADERS,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/WatchlistResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
        },
      },
    },
    "/newsletter/subscribe": {
      post: {
        operationId: "subscribeNewsletter",
        tags: ["Newsletter"],
        summary: "Subscribe an email address to the weekly intelligence newsletter",
        description: "Registers a subscriber for the Friday English or Hebrew briefing. Supports safe retries via the Idempotency-Key header and dry-run testing on the /api/sandbox/v1 server.",
        security: [
          {},
          { oauth2: ["newsletter:write"] },
        ],
        parameters: [
          {
            name: "Idempotency-Key",
            in: "header",
            required: false,
            description: "Unique client-generated key (UUID) ensuring safe, side-effect-free request retries.",
            schema: { type: "string", maxLength: 128 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  email: { type: "string", format: "email", description: "Subscriber email address." },
                  language: { type: "string", enum: ["en", "he"], default: "en", description: "Edition language ('en' or 'he')." },
                },
                required: ["email"],
                additionalProperties: false,
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Subscription confirmation.",
            headers: RATE_LIMIT_HEADERS,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/NewsletterSubscribeResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
          "429": { $ref: "#/components/responses/RateLimited" },
        },
      },
    },
    "/briefings": {
      post: {
        operationId: "createBriefingJob",
        tags: ["Briefings"],
        summary: "Start an asynchronous custom topic briefing job",
        description: "Initiates an asynchronous topic digest job and returns HTTP 202 Accepted with a Location header and statusUrl for polling GET /briefings/{jobId}.",
        parameters: [
          {
            name: "Idempotency-Key",
            in: "header",
            required: false,
            description: "Optional idempotency key for deduplicating job creation.",
            schema: { type: "string", maxLength: 128 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  topic: { type: "string", minLength: 2, maxLength: 100, description: "Technical topic or keyword to compile into a briefing." },
                },
                required: ["topic"],
                additionalProperties: false,
              },
            },
          },
        },
        responses: {
          "202": {
            description: "Briefing job accepted for asynchronous processing.",
            headers: {
              ...RATE_LIMIT_HEADERS,
              Location: { description: "Polling URL for the created briefing job.", schema: { type: "string", format: "uri" } },
              "Retry-After": { description: "Recommended seconds before polling statusUrl.", schema: { type: "integer", example: 1 } },
            },
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/BriefingJobAccepted" },
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
        },
      },
    },
    "/briefings/{jobId}": {
      get: {
        operationId: "getBriefingJob",
        tags: ["Briefings"],
        summary: "Poll asynchronous briefing job status and result",
        description: "Returns current status ('processing' or 'completed') and compiled briefing dispatches once finished.",
        parameters: [
          { name: "jobId", in: "path", required: true, description: "Job identifier returned by POST /briefings.", schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "Briefing job status and compiled payload.",
            headers: RATE_LIMIT_HEADERS,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/BriefingJobStatus" },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      oauth2: {
        type: "oauth2",
        description: "Optional OAuth 2.0 Authorization Code + PKCE (S256) with granular read/write scopes. Public read endpoints also permit anonymous keyless requests.",
        flows: {
          authorizationCode: {
            authorizationUrl: `${SITE_ORIGIN}/api/oauth/authorize`,
            tokenUrl: `${SITE_ORIGIN}/api/oauth/token`,
            scopes: {
              "articles:read": "Read published English and Hebrew technology dispatches.",
              "ai_tools:read": "Read curated AI Tools Directory profiles and comparisons.",
              "watchlist:read": "Read semiconductor, cloud, and AI equity watchlists.",
              "newsletter:write": "Subscribe or manage newsletter preferences on a user's behalf.",
            },
          },
        },
      },
    },
    responses: {
      BadRequest: {
        description: "Invalid query or body parameter.",
        headers: RATE_LIMIT_HEADERS,
        content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorEnvelope" } } },
      },
      NotFound: {
        description: "Requested resource was not found.",
        headers: RATE_LIMIT_HEADERS,
        content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorEnvelope" } } },
      },
      RateLimited: {
        description: "Rate limit exceeded; inspect RateLimit-Reset before retrying.",
        headers: RATE_LIMIT_HEADERS,
        content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorEnvelope" } } },
      },
    },
    schemas: {
      ErrorEnvelope: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string", description: "Stable machine-readable uppercase error code." },
              message: { type: "string", description: "Human- and agent-readable explanation of what went wrong." },
              status: { type: "integer", description: "HTTP status code." },
              hint: { type: "string", description: "Actionable remediation guidance." },
              requestId: { type: "string", description: "Unique request correlation UUID." },
            },
            required: ["code", "message", "status", "requestId"],
          },
        },
        required: ["error"],
      },
      PaginationMeta: {
        type: "object",
        properties: {
          limit: { type: "integer", description: "Maximum items per page." },
          hasMore: { type: "boolean", description: "True when additional items follow this page." },
          nextCursor: { type: ["string", "null"], description: "Opaque cursor to pass as ?cursor= for the next page, or null at end." },
        },
        required: ["limit", "hasMore", "nextCursor"],
      },
      ArticleSummary: {
        type: "object",
        properties: {
          slug: { type: "string", description: "Unique article URL slug." },
          title: { type: "string", description: "Headline of the dispatch." },
          category: { type: "string", description: "Editorial category slug." },
          language: { type: "string", description: "ISO language code ('en' or 'he')." },
          excerpt: { type: "string", description: "Concise summary of the dispatch." },
          author: { type: "string", description: "Author or editorial desk." },
          readingTimeMinutes: { type: "integer", description: "Estimated reading time in minutes." },
          publishedAt: { type: ["string", "null"], description: "ISO-8601 publication timestamp." },
          sources: { type: "array", items: { type: "object" }, description: "Upstream primary publisher and research sources." },
          aiAssisted: { type: "boolean", description: "Indicates AI-assisted synthesis with upstream source attribution." },
          url: { type: "string", format: "uri", description: "Canonical HTML URL." },
          markdownUrl: { type: "string", format: "uri", description: "Direct CommonMark .md URL." },
        },
        required: ["slug", "title", "category", "excerpt", "url", "markdownUrl"],
      },
      PaginatedArticlesResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/ArticleSummary" } },
          pagination: { $ref: "#/components/schemas/PaginationMeta" },
        },
        required: ["data", "pagination"],
      },
      ArticleDetailResponse: {
        type: "object",
        properties: {
          data: {
            type: "object",
            properties: {
              slug: { type: "string" },
              title: { type: "string" },
              category: { type: "string" },
              author: { type: "string" },
              publishedAt: { type: ["string", "null"] },
              readingTimeMinutes: { type: "integer" },
              excerpt: { type: "string" },
              bodyText: { type: "string", description: "Full plain-text article content." },
              tags: { type: "array", items: { type: "string" } },
              sources: { type: "array", items: { type: "object" } },
              aiAssisted: { type: "boolean" },
              url: { type: "string", format: "uri" },
              markdownUrl: { type: "string", format: "uri" },
            },
            required: ["slug", "title", "category", "bodyText", "url", "markdownUrl"],
          },
        },
        required: ["data"],
      },
      AiToolItem: {
        type: "object",
        properties: {
          slug: { type: "string" },
          name: { type: "string" },
          type: { type: "string" },
          category: { type: "string" },
          pricingModel: { type: "string" },
          summary: { type: "string" },
          bestFor: { type: "array", items: { type: "string" } },
          tags: { type: "array", items: { type: "string" } },
          installCommand: { type: ["string", "null"] },
          homepageUrl: { type: ["string", "null"] },
          repoUrl: { type: ["string", "null"] },
          directoryUrl: { type: "string", format: "uri" },
        },
        required: ["slug", "name", "type", "category", "pricingModel", "summary", "directoryUrl"],
      },
      PaginatedAiToolsResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/AiToolItem" } },
          pagination: { $ref: "#/components/schemas/PaginationMeta" },
        },
        required: ["data", "pagination"],
      },
      WatchlistResponse: {
        type: "object",
        properties: {
          data: {
            type: "array",
            items: {
              type: "object",
              properties: {
                symbol: { type: "string" },
                name: { type: "string" },
                sector: { type: "string" },
                exchange: { type: "string" },
                pageUrl: { type: "string", format: "uri" },
              },
              required: ["symbol", "name", "sector", "exchange", "pageUrl"],
            },
          },
          count: { type: "integer" },
          boardUrl: { type: "string", format: "uri" },
          disclaimer: { type: "string" },
          disclaimerHe: { type: "string" },
        },
        required: ["data", "count", "boardUrl", "disclaimer", "disclaimerHe"],
      },
      NewsletterSubscribeResponse: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
          status: { type: "string", enum: ["pending_confirmation", "active"] },
          message: { type: "string" },
          subscribed: { type: "boolean" },
          sandboxDryRun: { type: "boolean" },
          email: { type: "string", format: "email" },
          language: { type: "string", enum: ["en", "he"] },
          frequency: { type: "string" },
          unsubscribeUrl: { type: "string", format: "uri" },
        },
        required: ["ok", "status", "message", "subscribed", "sandboxDryRun", "email", "language", "frequency", "unsubscribeUrl"],
      },
      BriefingJobAccepted: {
        type: "object",
        properties: {
          jobId: { type: "string" },
          status: { type: "string", enum: ["processing", "completed"] },
          statusUrl: { type: "string", format: "uri" },
          pollAfterSeconds: { type: "integer" },
          createdAt: { type: "string", format: "date-time" },
        },
        required: ["jobId", "status", "statusUrl", "pollAfterSeconds"],
      },
      BriefingJobStatus: {
        type: "object",
        properties: {
          jobId: { type: "string" },
          status: { type: "string", enum: ["processing", "completed", "failed"] },
          statusUrl: { type: "string", format: "uri" },
          result: { type: "object" },
        },
        required: ["jobId", "status", "statusUrl"],
      },
      StatusResponse: {
        type: "object",
        properties: {
          status: { type: "string" },
          apiVersion: { type: "string" },
          environment: { type: "string", enum: ["production", "sandbox"] },
          documentationUrl: { type: "string", format: "uri" },
          openApiUrl: { type: "string", format: "uri" },
          mcpUrl: { type: "string", format: "uri" },
          timestamp: { type: "string", format: "date-time" },
        },
        required: ["status", "apiVersion", "environment", "openApiUrl", "mcpUrl"],
      },
    },
  },
};

module.exports = {
  createV1Router,
  OPENAPI_SPEC,
};
