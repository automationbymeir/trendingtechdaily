// functions/api/index.js

const express = require("express");
const cors = require("cors");
const fileUpload = require("express-fileupload");

const articleRoutes = require("./routes/articles");
const aiRoutes = require("./routes/ai");
const adminApiRoutes = require("./routes/admin");

const app = express();

app.use(cors({ origin: true }));
app.use(express.json());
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
