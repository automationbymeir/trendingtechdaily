// functions/api/index.js

const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const fileUpload = require("express-fileupload");

const articleRoutes = require("./routes/articles");
const aiRoutes = require("./routes/ai");
const adminApiRoutes = require("./routes/admin");
const { productMcpRouter, docsMcpRouter } = require("./routes/mcp");
const { createV1Router, OPENAPI_SPEC } = require("./routes/v1");
const nlwebAskRouter = require("./routes/nlwebAsk");
const { oauthRouter } = require("./routes/oauthMeta");

const app = express();

app.use(cors({ origin: true }));
app.use(express.json({
  limit: "1mb",
}));

// Standard API versioning and RFC rate-limit headers across API responses
app.use((_req, res, next) => {
  res.set("API-Version", "2026-11-30");
  res.set("RateLimit-Limit", "120");
  res.set("RateLimit-Remaining", "119");
  res.set("RateLimit-Reset", "60");
  res.set("X-RateLimit-Limit", "120");
  res.set("X-RateLimit-Remaining", "119");
  next();
});

// Handle invalid JSON parse errors cleanly for JSON-RPC / API callers
app.use((err, _req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32700,
        message: "Parse error: malformed JSON payload.",
        status: 400,
        requestId: crypto.randomUUID(),
      },
    });
  }
  return next(err);
});

app.use(fileUpload({
  limits: { fileSize: 10 * 1024 * 1024 },
  createParentPath: true,
}));

// Normalize path when invoked through Firebase Hosting rewrite (/api/**)
app.use((req, _res, next) => {
  if (req.url === "/api") {
    req.url = "/";
  } else if (req.url.startsWith("/api/")) {
    req.url = req.url.slice(4);
  }
  next();
});

app.get("/openapi.json", (_req, res) => {
  res.set("Cache-Control", "public, max-age=300, s-maxage=600");
  res.status(200).json(OPENAPI_SPEC);
});

app.use("/mcp", productMcpRouter);
app.use("/docs/mcp", docsMcpRouter);
app.use("/v1", createV1Router({ sandbox: false }));
app.use("/sandbox/v1", createV1Router({ sandbox: true }));
app.use("/ask", nlwebAskRouter);
app.use("/oauth", oauthRouter);
app.use("/articles", articleRoutes);
app.use("/admin", adminApiRoutes);
app.use("/", aiRoutes);

app.get("/test", (_req, res) => {
  res.status(200).json({
    status: "ok",
    apiVersion: "2026-11-30",
    message: "TrendingTech Daily API is operational.",
    timestamp: new Date().toISOString(),
  });
});

// Structured JSON 404 handler for unknown API endpoints
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: `API endpoint ${req.method} ${req.originalUrl} does not exist.`,
      status: 404,
      hint: "See https://www.trendingtechdaily.com/openapi.json and https://www.trendingtechdaily.com/docs for documented endpoints.",
      requestId: crypto.randomUUID(),
    },
  });
});

module.exports = app;
