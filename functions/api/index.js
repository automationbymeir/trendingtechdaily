// functions/api/index.js

const express = require("express");
const cors = require("cors");
const fileUpload = require("express-fileupload");

const articleRoutes = require("./routes/articles");
const aiRoutes = require("./routes/ai");
const adminApiRoutes = require("./routes/admin");
const { productMcpRouter, docsMcpRouter } = require("./routes/mcp");

const app = express();

app.use(cors({ origin: true }));
app.use(express.json({
  limit: "1mb",
}));

// Handle invalid JSON parse errors cleanly for JSON-RPC / API callers
app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32700,
        message: "Parse error: malformed JSON payload.",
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

app.use("/mcp", productMcpRouter);
app.use("/docs/mcp", docsMcpRouter);
app.use("/articles", articleRoutes);
app.use("/admin", adminApiRoutes);
app.use("/", aiRoutes);

app.get("/test", (_req, res) => {
  res.status(200).json({
    status: "ok",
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
      hint: "See https://www.trendingtechdaily.com/llms.txt for documented site resources.",
    },
  });
});

module.exports = app;
