// functions/api/routes/articles.js

const express = require("express");
const router = express.Router();

const { requireAdmin } = require("../../middleware/auth");
const { logger } = require("../../config");

let articlesAdmin;
try {
  articlesAdmin = require("../../admin/articles");
} catch (e) {
  logger.error("Could not load 'articles' admin module from '../../admin/articles'.", e.message);
}

// === PUBLIC ROUTES (paginated, published-only) ===
router.get("/", async (req, res) => {
  if (!articlesAdmin || typeof articlesAdmin.getPublishedArticles !== "function") {
    return res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Articles service not loaded." } });
  }
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const category = req.query.category ? String(req.query.category) : "";
    const query = req.query.q || req.query.query ? String(req.query.q || req.query.query) : "";
    const articles = await articlesAdmin.getPublishedArticles({ limit, category, query });
    res.set("Cache-Control", "public, max-age=120, s-maxage=300");
    return res.status(200).json({ count: articles.length, limit, articles });
  } catch (error) {
    logger.error("Error getting published articles:", error);
    return res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Failed to retrieve articles." } });
  }
});

router.get("/:id", async (req, res) => {
  if (!articlesAdmin || typeof articlesAdmin.getArticleById !== "function") {
    return res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Articles service not loaded." } });
  }
  try {
    const article = await articlesAdmin.getArticleById(req.params.id, { includeUnpublished: false });
    res.set("Cache-Control", "public, max-age=300, s-maxage=600");
    return res.status(200).json(article);
  } catch (error) {
    if (error.status === 404) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: error.message } });
    }
    logger.error(`Error getting article ${req.params.id}:`, error);
    return res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Failed to retrieve the article." } });
  }
});

// === ADMIN ROUTES ===
router.post("/", requireAdmin, async (req, res) => {
  try {
    const article = await articlesAdmin.createArticle(req.body);
    return res.status(201).json(article);
  } catch (error) {
    logger.error("API Error in POST /articles:", error);
    return res.status(500).json({ error: error.message || "Failed to create the article." });
  }
});

router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const article = await articlesAdmin.updateArticle(req.params.id, req.body);
    return res.status(200).json(article);
  } catch (error) {
    if (error.status === 404) {
      return res.status(404).json({ error: error.message });
    }
    logger.error(`API Error in PUT /articles/${req.params.id}:`, error);
    return res.status(500).json({ error: error.message || "Failed to update the article." });
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    await articlesAdmin.deleteArticle(req.params.id);
    return res.status(200).json({ success: true, message: "Article deleted successfully." });
  } catch (error) {
    if (error.status === 404) {
      return res.status(404).json({ error: error.message });
    }
    logger.error(`API Error in DELETE /articles/${req.params.id}:`, error);
    return res.status(500).json({ error: error.message || "Failed to delete the article." });
  }
});

module.exports = router;
