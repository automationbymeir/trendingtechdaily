const fs = require("fs");
const path = require("path");
const request = require("supertest");

const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn() };

function createMockDb() {
  const setMock = jest.fn(async () => ({}));
  const emptySnap = { empty: true, docs: [], forEach: () => {} };
  const chain = {
    where: jest.fn(function () { return this; }),
    orderBy: jest.fn(function () { return this; }),
    limit: jest.fn(function () { return this; }),
    get: jest.fn(async () => emptySnap),
    doc: jest.fn(() => ({
      get: jest.fn(async () => ({ exists: false })),
      set: setMock,
    })),
  };
  return {
    collection: jest.fn(() => chain),
    __setMock: setMock,
  };
}

describe("MCP Streamable HTTP servers (/api/mcp & /api/docs/mcp) and pricing removal", () => {
  let app;
  let dbMock;

  beforeEach(() => {
    jest.resetModules();
    dbMock = createMockDb();
    jest.doMock("../config", () => ({
      logger,
      db: dbMock,
      admin: {
        firestore: {
          FieldValue: { serverTimestamp: () => "2026-11-30T00:00:00Z" },
        },
      },
    }));
    app = require("../api/index");
  });

  test("Product MCP initialize negotiates 2025-11-25, sets session header, and returns rich instructions", async () => {
    const res = await request(app)
      .post("/api/mcp")
      .set("Accept", "application/json, text/event-stream")
      .send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "test-agent", version: "1.0.0" },
        },
      });

    expect(res.status).toBe(200);
    expect(res.headers["mcp-session-id"]).toBeTruthy();
    expect(res.body.jsonrpc).toBe("2.0");
    expect(res.body.id).toBe(1);
    expect(res.body.result.protocolVersion).toBe("2025-11-25");
    expect(res.body.result.capabilities.tools).toBeDefined();
    expect(res.body.result.capabilities.resources).toBeDefined();
    expect(res.body.result.instructions.length).toBeGreaterThanOrEqual(250);
  });

  test("JSON-RPC notification returns 202 Accepted with empty body", async () => {
    const res = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        method: "notifications/initialized",
      });

    expect(res.status).toBe(202);
    expect(res.text).toBe("");
  });

  test("Product MCP tools/list exposes 13 fully-typed tools with outputSchema, annotations, and 4 MCP App UI links", async () => {
    const res = await request(app)
      .post("/api/mcp")
      .send({ jsonrpc: "2.0", id: 2, method: "tools/list" });

    expect(res.status).toBe(200);
    const tools = res.body.result.tools;
    expect(tools).toHaveLength(13);

    const uiTools = tools.filter((t) => t._meta && t._meta.ui && t._meta.ui.resourceUri);
    expect(uiTools).toHaveLength(4);

    for (const tool of tools) {
      expect(tool.name).toMatch(/^[a-z][a-z0-9_]{3,}$/);
      expect(tool.description.length).toBeGreaterThanOrEqual(80);
      expect(tool.annotations).toBeDefined();
      expect(typeof tool.annotations.readOnlyHint).toBe("boolean");
      expect(tool.outputSchema).toBeDefined();
      expect(tool.outputSchema.type).toBe("object");
      const props = tool.inputSchema.properties || {};
      for (const propSchema of Object.values(props)) {
        expect(propSchema.description).toBeTruthy();
        expect(propSchema.description.length).toBeGreaterThanOrEqual(20);
      }
    }
  });

  test("Product MCP tools/call returns structuredContent and text content for articles, AI tools, watchlist, and newsletter", async () => {
    const searchRes = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "search_articles", arguments: { query: "FieldForge", limit: 5 } },
      });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.result.structuredContent.count).toBeGreaterThanOrEqual(1);
    expect(searchRes.body.result.content[0].type).toBe("text");

    const articleRes = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "get_article_by_slug", arguments: { slug: "fieldforge-gpu-em-simulation-kicad-eda" } },
      });
    expect(articleRes.body.result.structuredContent.title).toContain("FieldForge");

    const aiToolsRes = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        id: 5,
        method: "tools/call",
        params: { name: "search_ai_tools", arguments: { query: "claude", limit: 5 } },
      });
    expect(aiToolsRes.body.result.structuredContent.count).toBeGreaterThanOrEqual(1);

    const subRes = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        id: 6,
        method: "tools/call",
        params: { name: "subscribe_newsletter", arguments: { email: "agent@example.com", language: "he" } },
      });
    expect(subRes.body.result.structuredContent.status).toBe("pending_confirmation");
    expect(subRes.body.result.structuredContent.ok).toBe(true);
    expect(dbMock.__setMock).toHaveBeenCalled();

    const calcRes = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        id: 61,
        method: "tools/call",
        params: {
          name: "calculate_llm_cost",
          arguments: { requestsPerDay: 500, inputTokensPerReq: 1500, outputTokensPerReq: 500, isHebrewText: true, promptSample: "שלום עולם בדיקת טוקנים" },
        },
      });
    expect(calcRes.status).toBe(200);
    expect(calcRes.body.result.structuredContent.models.length).toBeGreaterThanOrEqual(10);
    expect(calcRes.body.result.structuredContent.promptEstimate.estimatedTokens).toBeGreaterThan(0);

    const statusRes = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        id: 62,
        method: "tools/call",
        params: { name: "get_ai_services_status", arguments: { serviceSlug: "chatgpt" } },
      });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.result.structuredContent.services).toHaveLength(1);
    expect(statusRes.body.result.structuredContent.services[0].slug).toBe("chatgpt");

    const vramRes = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        id: 63,
        method: "tools/call",
        params: { name: "check_local_llm_vram", arguments: { modelSlug: "gemma-3-27b", hardwareId: "rtx-4090-24gb" } },
      });
    expect(vramRes.status).toBe(200);
    expect(vramRes.body.result.structuredContent.verdict).toBe("fits");
    expect(vramRes.body.result.structuredContent.estimatedTokensPerSec).toBeGreaterThan(10);

    const mcpCfgRes = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        id: 64,
        method: "tools/call",
        params: { name: "generate_mcp_config", arguments: { client: "vscode", servers: ["trendingtech-daily", "github"] } },
      });
    expect(mcpCfgRes.status).toBe(200);
    expect(mcpCfgRes.body.result.structuredContent.serverCount).toBe(2);
    expect(mcpCfgRes.body.result.structuredContent.configJson).toContain('"servers"');

    const benchRes = await request(app)
      .post("/api/mcp")
      .send({
        jsonrpc: "2.0",
        id: 65,
        method: "tools/call",
        params: { name: "get_llm_benchmarks", arguments: { sortBy: "hebrew" } },
      });
    expect(benchRes.status).toBe(200);
    expect(benchRes.body.result.structuredContent.models.length).toBe(14);
    expect(benchRes.body.result.structuredContent.models[0].hebrewIndex).toBeGreaterThan(90);
  });

  test("Product MCP resources/list and resources/read serve valid self-contained MCP App HTML5 views", async () => {
    const listRes = await request(app)
      .post("/api/mcp")
      .send({ jsonrpc: "2.0", id: 7, method: "resources/list" });

    expect(listRes.status).toBe(200);
    const resources = listRes.body.result.resources;
    expect(resources.length).toBe(6);

    const uiResources = resources.filter((r) => r.uri.startsWith("ui://"));
    expect(uiResources).toHaveLength(4);

    for (const uiRes of uiResources) {
      expect(uiRes.mimeType).toBe("text/html;profile=mcp-app");
      expect(uiRes._meta).toBeUndefined();

      const readRes = await request(app)
        .post("/api/mcp")
        .send({ jsonrpc: "2.0", id: 8, method: "resources/read", params: { uri: uiRes.uri } });

      const html = readRes.body.result.contents[0].text;
      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain('name="color-scheme" content="light dark"');
      expect(html).not.toMatch(/https?:\/\//i);
    }
  });

  test("Docs MCP exposes 3 focused read-only tools without advertising resources", async () => {
    const initRes = await request(app)
      .post("/api/docs/mcp")
      .send({ jsonrpc: "2.0", id: 10, method: "initialize", params: { protocolVersion: "2025-06-18" } });

    expect(initRes.status).toBe(200);
    expect(initRes.body.result.capabilities.resources).toBeUndefined();

    const listRes = await request(app)
      .post("/api/docs/mcp")
      .send({ jsonrpc: "2.0", id: 11, method: "tools/list" });
    expect(listRes.body.result.tools).toHaveLength(3);
    expect(listRes.body.result.tools.every((t) => t.annotations.readOnlyHint === true)).toBe(true);

    const pageRes = await request(app)
      .post("/api/docs/mcp")
      .send({
        jsonrpc: "2.0",
        id: 12,
        method: "tools/call",
        params: { name: "get_docs_page", arguments: { page: "llms.txt" } },
      });
    expect(pageRes.body.result.content[0].text).toContain("TrendingTech Daily");
    expect(pageRes.body.result.content[0].text).not.toContain("/pricing");
  });

  test("MCP error handling returns structured JSON-RPC errors (-32601, -32602, -32002) and isError for missing slugs", async () => {
    const badTool = await request(app)
      .post("/api/mcp")
      .send({ jsonrpc: "2.0", id: 20, method: "tools/call", params: { name: "does_not_exist", arguments: {} } });
    expect(badTool.body.error.code).toBe(-32602);

    const badArg = await request(app)
      .post("/api/mcp")
      .send({ jsonrpc: "2.0", id: 21, method: "tools/call", params: { name: "search_articles", arguments: { query: "" } } });
    expect(badArg.body.error.code).toBe(-32602);

    const badMethod = await request(app)
      .post("/api/docs/mcp")
      .send({ jsonrpc: "2.0", id: 22, method: "resources/list" });
    expect(badMethod.body.error.code).toBe(-32601);

    const missingSlug = await request(app)
      .post("/api/mcp")
      .send({ jsonrpc: "2.0", id: 23, method: "tools/call", params: { name: "get_article_by_slug", arguments: { slug: "missing-article-xyz" } } });
    expect(missingSlug.body.result.isError).toBe(true);
  });

  test("Server cards comply with 100-char description limit and pricing files are absent", async () => {
    const prodCard = await request(app).get("/api/mcp/server-card");
    expect(prodCard.status).toBe(200);
    expect(prodCard.body.description.length).toBeLessThanOrEqual(100);
    expect(prodCard.body.kind).toBe("product");

    const docsCard = await request(app).get("/api/docs/mcp/server-card");
    expect(docsCard.status).toBe(200);
    expect(docsCard.body.description.length).toBeLessThanOrEqual(100);
    expect(docsCard.body.kind).toBe("docs");

    const publicDir = path.join(__dirname, "..", "..", "public");
    expect(fs.existsSync(path.join(publicDir, "pricing.html"))).toBe(false);
    expect(fs.existsSync(path.join(publicDir, "pricing.md"))).toBe(false);

    const staticCard = JSON.parse(fs.readFileSync(path.join(publicDir, ".well-known", "mcp", "server-card.json"), "utf8"));
    expect(staticCard.description.length).toBeLessThanOrEqual(100);
  });

  test("REST API v1, Sandbox, Idempotency-Key, async briefings, OpenAPI 3.1, and NLWeb /ask work end-to-end", async () => {
    const specRes = await request(app).get("/api/openapi.json");
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe("3.1.0");
    expect(specRes.headers["ratelimit-limit"]).toBe("120");
    expect(specRes.headers["api-version"]).toBe("2026-11-30");

    const artRes = await request(app).get("/api/v1/articles?limit=2");
    expect(artRes.status).toBe(200);
    expect(Array.isArray(artRes.body.data)).toBe(true);
    expect(artRes.body.pagination.limit).toBe(2);

    // Sandbox dry-run does NOT write to Firestore
    dbMock.__setMock.mockClear();
    const sbxSub = await request(app)
      .post("/api/sandbox/v1/newsletter/subscribe")
      .set("Idempotency-Key", "idem-test-1")
      .send({ email: "sandbox@example.com", language: "en" });
    expect(sbxSub.status).toBe(200);
    expect(sbxSub.body.sandboxDryRun).toBe(true);
    expect(dbMock.__setMock).not.toHaveBeenCalled();

    // Idempotency replay
    const sbxReplay = await request(app)
      .post("/api/sandbox/v1/newsletter/subscribe")
      .set("Idempotency-Key", "idem-test-1")
      .send({ email: "sandbox@example.com", language: "en" });
    expect(sbxReplay.headers["idempotency-replayed"]).toBe("true");

    // Async briefing job pattern
    const jobCreate = await request(app)
      .post("/api/v1/briefings")
      .send({ topic: "semiconductors" });
    expect(jobCreate.status).toBe(202);
    expect(jobCreate.headers.location).toContain(jobCreate.body.jobId);

    const jobPoll = await request(app).get(`/api/v1/briefings/${jobCreate.body.jobId}`);
    expect(jobPoll.status).toBe(200);
    expect(jobPoll.body.status).toBe("completed");

    // NLWeb JSON & SSE
    const askJson = await request(app).get("/api/ask?query=FieldForge&limit=2");
    expect(askJson.status).toBe(200);
    expect(askJson.body.results.length).toBeGreaterThanOrEqual(1);

    const askSse = await request(app)
      .get("/api/ask?query=FieldForge&streaming=true")
      .set("Accept", "text/event-stream");
    expect(askSse.status).toBe(200);
    expect(askSse.headers["content-type"]).toContain("text/event-stream");
    expect(askSse.text).toContain('"message_type":"complete"');
  });
});
