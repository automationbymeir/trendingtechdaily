/**
 * public/js/webmcp.js
 * WebMCP (Web Model Context Protocol) in-page tool registrations for TrendingTech Daily.
 * Exposes structured site capabilities via document.modelContext.registerTool()
 * with navigator.modelContext as a trailing compatibility fallback.
 */
(function () {
  "use strict";

  if (typeof window !== "undefined" && window.__ttdWebMcpInitialized) {
    return;
  }
  if (typeof window !== "undefined") {
    window.__ttdWebMcpInitialized = true;
  }

  var SITE_ORIGIN = "https://www.trendingtechdaily.com";

  function textResult(payload) {
    var serialized = typeof payload === "string" ? payload : JSON.stringify(payload, null, 2);
    return {
      content: [{ type: "text", text: serialized }]
    };
  }

  function stripTags(html) {
    return String(html || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function cleanCategorySlug(raw) {
    if (!raw) return "ai";
    var s = String(raw).trim();
    if (/^[A-Za-z0-9_-]{16,}$/.test(s)) return "ai";
    return s.toLowerCase().replace(/[^a-z0-9-]/g, "-") || "ai";
  }

  async function queryFirestoreArticles(opts) {
    var limitCount = Math.min(Math.max(Number(opts && opts.limit) || 10, 1), 25);
    var category = opts && opts.category ? String(opts.category).trim().toLowerCase() : "";
    var q = opts && opts.query ? String(opts.query).trim().toLowerCase() : "";

    if (typeof db !== "undefined" && db && typeof db.collection === "function") {
      var ref = db.collection("articles").where("published", "==", true);
      if (category) {
        ref = ref.where("category", "==", category);
      }
      var fetchCount = q ? Math.max(limitCount * 4, 40) : limitCount;
      var snap = await ref.orderBy("createdAt", "desc").limit(fetchCount).get();
      var results = [];
      snap.forEach(function (doc) {
        var d = doc.data() || {};
        var cat = cleanCategorySlug(d.category || d.section);
        var slug = d.slug || doc.id;
        var item = {
          id: doc.id,
          title: d.title || "",
          slug: slug,
          category: cat,
          excerpt: d.excerpt || "",
          url: SITE_ORIGIN + "/" + cat + "/" + slug,
          readingTimeMinutes: d.readingTimeMinutes || 3
        };
        if (!q ||
            item.title.toLowerCase().includes(q) ||
            item.excerpt.toLowerCase().includes(q) ||
            (Array.isArray(d.tags) && d.tags.some(function (t) { return String(t).toLowerCase().includes(q); }))) {
          results.push(item);
        }
      });
      return results.slice(0, limitCount);
    }

    var resp = await fetch("/api/articles?limit=" + encodeURIComponent(limitCount) +
      (category ? "&category=" + encodeURIComponent(category) : "") +
      (q ? "&q=" + encodeURIComponent(q) : ""));
    if (resp.ok) {
      var json = await resp.json();
      return Array.isArray(json.articles) ? json.articles : (Array.isArray(json) ? json : []);
    }
    return [];
  }

  var TOOLS = [
    {
      name: "search_articles",
      description: "Search published technology news and AI articles by keyword and optional category slug, returning matching headlines, summaries, and URLs.",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Search keywords such as OpenAI, Rust, NVIDIA, chips, or cybersecurity."
          },
          category: {
            type: "string",
            description: "Optional category filter slug (ai, dev, computing, chips, markets, startups, cybersecurity, gadgets)."
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 25,
            description: "Maximum number of matching articles to return (1-25, default 10)."
          }
        },
        required: ["query"],
        additionalProperties: false
      },
      annotations: {
        readOnlyHint: true,
        untrustedContentHint: true
      },
      execute: async function (input) {
        var matches = await queryFirestoreArticles({
          query: input && input.query,
          category: input && input.category,
          limit: input && input.limit
        });
        return textResult({
          query: (input && input.query) || "",
          count: matches.length,
          articles: matches
        });
      }
    },
    {
      name: "get_latest_articles",
      description: "List the newest published technology and AI intelligence dispatches with titles, summaries, categories, and canonical URLs.",
      inputSchema: {
        type: "object",
        properties: {
          category: {
            type: "string",
            description: "Optional category slug (ai, dev, computing, chips, markets, startups, cybersecurity, gadgets)."
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 25,
            description: "Number of recent articles to return (1-25, default 10)."
          }
        },
        additionalProperties: false
      },
      annotations: {
        readOnlyHint: true,
        untrustedContentHint: true
      },
      execute: async function (input) {
        var items = await queryFirestoreArticles({
          category: input && input.category,
          limit: input && input.limit
        });
        return textResult({
          count: items.length,
          articles: items
        });
      }
    },
    {
      name: "get_article_content",
      description: "Read the full headline, author, publication date, primary sources, and plain-text body of an article by slug or from the current page.",
      inputSchema: {
        type: "object",
        properties: {
          slug: {
            type: "string",
            description: "Article URL slug to fetch. Omit when already viewing an article page."
          }
        },
        additionalProperties: false
      },
      annotations: {
        readOnlyHint: true,
        untrustedContentHint: true
      },
      execute: async function (input) {
        var targetSlug = input && input.slug ? String(input.slug).trim() : "";

        if (!targetSlug && typeof document !== "undefined") {
          var hydratedEl = document.getElementById("server-article-data");
          if (hydratedEl && hydratedEl.textContent) {
            try {
              var parsed = JSON.parse(hydratedEl.textContent);
              return textResult({
                title: parsed.title,
                slug: parsed.slug,
                author: parsed.author,
                category: cleanCategorySlug(parsed.category),
                publishedAt: parsed.createdAt,
                excerpt: parsed.excerpt,
                body: stripTags(parsed.content),
                sources: parsed.sources || []
              });
            } catch (_err) {}
          }
        }

        if (targetSlug && typeof db !== "undefined" && db && typeof db.collection === "function") {
          var snap = await db.collection("articles").where("slug", "==", targetSlug).limit(1).get();
          if (!snap.empty) {
            var d = snap.docs[0].data() || {};
            var cat = cleanCategorySlug(d.category || d.section);
            return textResult({
              title: d.title || "",
              slug: d.slug || targetSlug,
              author: d.author || "TrendingTech Editorial Desk",
              category: cat,
              url: SITE_ORIGIN + "/" + cat + "/" + (d.slug || targetSlug),
              excerpt: d.excerpt || "",
              body: stripTags(d.content),
              sources: d.sources || []
            });
          }
        }

        if (targetSlug) {
          var mdResp = await fetch("/ai/" + encodeURIComponent(targetSlug) + ".md", {
            headers: { Accept: "text/markdown" }
          });
          if (mdResp.ok) {
            return textResult(await mdResp.text());
          }
        }

        return textResult({
          error: "ARTICLE_NOT_FOUND",
          message: "Provide a valid article slug from get_latest_articles or search_articles."
        });
      }
    },
    {
      name: "search_ai_tools",
      description: "Search the TrendingTech Daily curated AI tools directory by keyword or category and return tool names, pricing models, and links.",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Keyword or capability to match against AI tool names, descriptions, and categories."
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "Maximum number of AI tools to return (1-20, default 10)."
          }
        },
        required: ["query"],
        additionalProperties: false
      },
      annotations: {
        readOnlyHint: true,
        untrustedContentHint: true
      },
      execute: async function (input) {
        var q = String((input && input.query) || "").trim().toLowerCase();
        var cap = Math.min(Math.max(Number(input && input.limit) || 10, 1), 20);

        if (typeof db !== "undefined" && db && typeof db.collection === "function") {
          var snap = await db.collection("ai_tools").where("published", "==", true).limit(60).get();
          var tools = [];
          snap.forEach(function (doc) {
            var t = doc.data() || {};
            var hay = ((t.name || "") + " " + (t.tagline || "") + " " + (t.description || "") + " " + (t.category || "")).toLowerCase();
            if (!q || hay.includes(q)) {
              tools.push({
                name: t.name || doc.id,
                slug: t.slug || doc.id,
                category: t.category || "AI Tool",
                pricingModel: t.pricingModel || t.pricing || "Freemium",
                tagline: t.tagline || t.shortDescription || "",
                url: SITE_ORIGIN + "/ai-tools/" + (t.slug || doc.id),
                officialUrl: t.websiteUrl || t.url || ""
              });
            }
          });
          return textResult({ query: q, count: Math.min(tools.length, cap), tools: tools.slice(0, cap) });
        }

        var resp = await fetch("/ai-tools/llms.txt");
        return textResult(resp.ok ? await resp.text() : "Visit " + SITE_ORIGIN + "/ai-tools for the AI Tools directory.");
      }
    },
    {
      name: "get_market_watchlist",
      description: "Return the tracked semiconductor, cloud, and AI public equity watchlist tickers displayed on TrendingTech Daily.",
      inputSchema: {
        type: "object",
        properties: {
          sector: {
            type: "string",
            description: "Optional sector filter such as semiconductors, cloud, ai, or crypto."
          }
        },
        additionalProperties: false
      },
      annotations: {
        readOnlyHint: true
      },
      execute: async function (input) {
        var watchlist = [
          { symbol: "NVDA", name: "NVIDIA Corp.", sector: "semiconductors", pageUrl: SITE_ORIGIN + "/stock-data" },
          { symbol: "TSM", name: "Taiwan Semiconductor (TSMC)", sector: "semiconductors", pageUrl: SITE_ORIGIN + "/stock-data" },
          { symbol: "AVGO", name: "Broadcom Inc.", sector: "semiconductors", pageUrl: SITE_ORIGIN + "/stock-data" },
          { symbol: "ASML", name: "ASML Holding", sector: "semiconductors", pageUrl: SITE_ORIGIN + "/stock-data" },
          { symbol: "MSFT", name: "Microsoft Corp.", sector: "cloud", pageUrl: SITE_ORIGIN + "/stock-data" },
          { symbol: "GOOGL", name: "Alphabet Inc.", sector: "ai", pageUrl: SITE_ORIGIN + "/stock-data" },
          { symbol: "META", name: "Meta Platforms", sector: "ai", pageUrl: SITE_ORIGIN + "/stock-data" },
          { symbol: "AMZN", name: "Amazon.com Inc.", sector: "cloud", pageUrl: SITE_ORIGIN + "/stock-data" },
          { symbol: "AAPL", name: "Apple Inc.", sector: "computing", pageUrl: SITE_ORIGIN + "/stock-data" },
          { symbol: "BTC-USD", name: "Bitcoin", sector: "crypto", pageUrl: SITE_ORIGIN + "/stock-data" }
        ];
        var sec = input && input.sector ? String(input.sector).trim().toLowerCase() : "";
        var filtered = sec ? watchlist.filter(function (w) { return w.sector.includes(sec); }) : watchlist;
        return textResult({
          boardUrl: SITE_ORIGIN + "/stock-data",
          count: filtered.length,
          equities: filtered
        });
      }
    },
    {
      name: "get_site_index",
      description: "Fetch the TrendingTech Daily llms.txt navigation index listing all content sections, feeds, and agent resources.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false
      },
      annotations: {
        readOnlyHint: true
      },
      execute: async function () {
        var resp = await fetch("/llms.txt");
        return textResult(resp.ok ? await resp.text() : "Index available at " + SITE_ORIGIN + "/llms.txt");
      }
    },
    {
      name: "subscribe_newsletter",
      description: "Subscribe an email address to the TrendingTech Daily AI and semiconductor intelligence newsletter.",
      inputSchema: {
        type: "object",
        properties: {
          email: {
            type: "string",
            description: "Valid subscriber email address to receive weekly intelligence dispatches."
          },
          language: {
            type: "string",
            enum: ["en", "he"],
            description: "Preferred newsletter edition language: en (English) or he (Hebrew)."
          }
        },
        required: ["email"],
        additionalProperties: false
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: true
      },
      execute: async function (input) {
        var email = String((input && input.email) || "").trim().toLowerCase();
        var lang = input && input.language === "he" ? "he" : "en";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return textResult({ success: false, error: "INVALID_EMAIL", message: "Please provide a valid email address." });
        }
        if (typeof firebase !== "undefined" && typeof firebase.functions === "function") {
          var fn = firebase.app().functions("us-central1").httpsCallable("subscribeNewsletter");
          var res = await fn({ email: email, language: lang, source: "webmcp_agent" });
          return textResult({ success: true, email: email, language: lang, result: res && res.data });
        }
        return textResult({
          success: false,
          newsletterUrl: SITE_ORIGIN + "/newsletter",
          message: "Complete subscription at " + SITE_ORIGIN + "/newsletter"
        });
      }
    },
    {
      name: "calculate_llm_cost",
      description: "Calculate monthly LLM API token costs in USD and ILS across Gemini, Claude, GPT-4.1, o3, DeepSeek, and Llama 4 with Prompt Caching and Hebrew token overhead.",
      inputSchema: {
        type: "object",
        properties: {
          requestsPerDay: { type: "integer", description: "Daily API request volume (default 1000)." },
          inputTokensPerReq: { type: "integer", description: "Average input tokens per request (default 2000)." },
          outputTokensPerReq: { type: "integer", description: "Average output tokens per request (default 600)." },
          isHebrewText: { type: "boolean", description: "Simulate Hebrew BPE token overhead multiplier." }
        },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var qs = new URLSearchParams({
          format: "json",
          reqs: String((input && input.requestsPerDay) || 1000),
          in: String((input && input.inputTokensPerReq) || 2000),
          out: String((input && input.outputTokensPerReq) || 600),
          heb: input && input.isHebrewText ? "1" : "0"
        });
        var resp = await fetch("/tools/llm-pricing-calculator?" + qs.toString());
        return textResult(resp.ok ? await resp.json() : { calculatorUrl: SITE_ORIGIN + "/tools/llm-pricing-calculator" });
      }
    },
    {
      name: "get_ai_services_status",
      description: "Check live operational health, latency in milliseconds, and active outage incidents across ChatGPT, Claude, Gemini, Cursor, GitHub Copilot, Perplexity, Cloudflare, and Vercel.",
      inputSchema: {
        type: "object",
        properties: {
          serviceSlug: { type: "string", description: "Optional service slug such as chatgpt, claude, gemini, cursor, or cloudflare." }
        },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var slug = input && input.serviceSlug ? "/" + encodeURIComponent(String(input.serviceSlug).trim().toLowerCase()) : "";
        var resp = await fetch("/status" + slug + "?format=json");
        return textResult(resp.ok ? await resp.json() : { statusRadarUrl: SITE_ORIGIN + "/status" });
      }
    },
    {
      name: "check_local_llm_vram",
      description: "Check whether a local open-weight LLM fits on a target GPU or Apple Silicon Mac and estimate tokens/sec.",
      inputSchema: {
        type: "object",
        properties: {
          modelSlug: { type: "string", description: "Local model slug such as gemma-3-27b, qwen-3-32b, or deepseek-r1-70b." },
          hardwareId: { type: "string", description: "Hardware profile ID such as rtx-4090-24gb, rtx-5090-32gb, or mac-m4-max-64gb." }
        },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var qs = new URLSearchParams({
          format: "json",
          model: (input && input.modelSlug) || "gemma-3-27b",
          hw: (input && input.hardwareId) || "rtx-4090-24gb"
        });
        var resp = await fetch("/tools/vram-calculator?" + qs.toString());
        return textResult(resp.ok ? await resp.json() : { calculatorUrl: SITE_ORIGIN + "/tools/vram-calculator" });
      }
    },
    {
      name: "generate_mcp_config",
      description: "Generate ready-to-paste MCP server configuration JSON for Cursor, Claude Desktop, VS Code, Windsurf, or Antigravity.",
      inputSchema: {
        type: "object",
        properties: {
          client: { type: "string", description: "Target client: cursor, claude_desktop, vscode, windsurf, or antigravity." },
          servers: { type: "string", description: "Comma-separated MCP server slugs such as trendingtech-daily,github,cloudflare." }
        },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var qs = new URLSearchParams({
          format: "json",
          client: (input && input.client) || "cursor"
        });
        if (input && input.servers) qs.set("servers", String(input.servers));
        var resp = await fetch("/mcp-servers?" + qs.toString());
        return textResult(resp.ok ? await resp.json() : { directoryUrl: SITE_ORIGIN + "/mcp-servers" });
      }
    },
    {
      name: "get_llm_benchmarks",
      description: "Fetch the TrendingTech Daily 2026 LLM Benchmark Leaderboard and Hebrew & RTL AI Index.",
      inputSchema: {
        type: "object",
        properties: {
          sortBy: { type: "string", description: "Sort dimension: hebrew, overall, coding, math, agents, value, or speed." }
        },
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var sort = (input && input.sortBy) || "overall";
        var resp = await fetch("/benchmarks?format=json&sort=" + encodeURIComponent(sort));
        return textResult(resp.ok ? await resp.json() : { leaderboardUrl: SITE_ORIGIN + "/benchmarks" });
      }
    }
  ];

  // Resolve WebMCP provider on document.modelContext first, falling back to navigator.modelContext only when absent.
  function resolveModelContext() {
    var docMc = typeof document !== "undefined" && document.modelContext;
    if (docMc && typeof docMc.registerTool === "function") {
      return docMc;
    }
    var navMc = typeof navigator !== "undefined" && navigator.modelContext;
    if (navMc && typeof navMc.registerTool === "function") {
      return navMc;
    }
    return null;
  }

  var hasRegistered = false;
  function registerAllTools() {
    if (hasRegistered) {
      return;
    }
    var hasDocMc = typeof document !== "undefined" && document.modelContext && typeof document.modelContext.registerTool === "function";
    var hasNavMc = !hasDocMc && typeof navigator !== "undefined" && navigator.modelContext && typeof navigator.modelContext.registerTool === "function";
    if (!hasDocMc && !hasNavMc) {
      return;
    }
    hasRegistered = true;
    for (var i = 0; i < TOOLS.length; i++) {
      try {
        if (hasDocMc) {
          document.modelContext.registerTool(TOOLS[i]);
        } else {
          navigator.modelContext.registerTool(TOOLS[i]);
        }
      } catch (_err) {
        // Continue registering remaining tools if an individual registration fails
      }
    }
  }

  if (resolveModelContext()) {
    registerAllTools();
  } else if (typeof window !== "undefined") {
    var retryRegister = function () {
      if (resolveModelContext()) {
        registerAllTools();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("DOMContentLoaded", retryRegister, { once: true });
    }
    window.addEventListener("load", retryRegister, { once: true });
    window.addEventListener("ora:webmcp-bridge-ready", retryRegister, { once: true });
  }
})();
