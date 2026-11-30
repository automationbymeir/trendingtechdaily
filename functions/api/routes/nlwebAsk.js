// functions/api/routes/nlwebAsk.js
// NLWeb-conformant /ask endpoint (GET & POST, JSON & Server-Sent Events streaming).

"use strict";

const crypto = require("crypto");
const express = require("express");
const { queryArticlesSafe } = require("./mcp");

const router = express.Router();

async function handleAsk(req, res) {
  const isPost = req.method === "POST";
  const body = isPost && req.body && typeof req.body === "object" ? req.body : {};

  let queryText = "";
  if (typeof req.query.query === "string") {
    queryText = req.query.query;
  } else if (typeof req.query.q === "string") {
    queryText = req.query.q;
  } else if (body.query && typeof body.query === "object" && typeof body.query.text === "string") {
    queryText = body.query.text;
  } else if (typeof body.query === "string") {
    queryText = body.query;
  }

  const limitRaw = (body.prefer && body.prefer.limit) || req.query.limit || 5;
  const limit = Math.min(Math.max(Number(limitRaw) || 5, 1), 20);

  const accept = String(req.get("Accept") || "").toLowerCase();
  const streamParam = String(req.query.streaming || "").toLowerCase();
  const bodyStream = body.streaming === true || (body.prefer && body.prefer.streaming === true);
  const wantsStream =
    streamParam === "true" ||
    streamParam === "1" ||
    bodyStream ||
    (accept.includes("text/event-stream") && streamParam !== "false");

  const articles = await queryArticlesSafe({
    query: queryText.trim(),
    limit,
  });

  const queryId = `nlw_${crypto.randomUUID().slice(0, 12)}`;
  const results = articles.map((a, idx) => ({
    "@type": "NewsArticle",
    url: a.url,
    name: a.title,
    site: "trendingtechdaily.com",
    score: Number((0.95 - idx * 0.04).toFixed(2)),
    description: a.excerpt,
    schema_object: {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: a.title,
      url: a.url,
      description: a.excerpt,
      datePublished: a.publishedAt,
      articleSection: a.category,
    },
  }));

  res.set("Access-Control-Allow-Origin", "*");

  if (wantsStream) {
    res.set("Content-Type", "text/event-stream; charset=utf-8");
    res.set("Cache-Control", "no-cache, no-transform");
    res.set("X-Accel-Buffering", "no");

    const chunks = [
      `data: ${JSON.stringify({ message_type: "api_version", api_version: "0.54", query_id: queryId })}\n\n`,
      ...results.map((item) => `data: ${JSON.stringify({ message_type: "result", query_id: queryId, content: [item], results: [item] })}\n\n`),
      `data: ${JSON.stringify({ message_type: "complete", query_id: queryId })}\n\n`,
    ];
    return res.status(200).send(chunks.join(""));
  }

  return res.status(200).json({
    query_id: queryId,
    query: queryText || "*",
    results,
  });
}

router.options("/", (_req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Accept");
  res.status(204).end();
});

router.get("/", handleAsk);
router.post("/", handleAsk);

module.exports = router;
