// functions/api/routes/admin.js

const express = require("express");
const router = express.Router();

const { requireAdmin } = require("../../middleware/auth");
const { logger } = require("../../config");

let uploadsAdmin;
try {
  uploadsAdmin = require("../../admin/uploads");
  logger.info("'uploadsAdmin' module loaded successfully with 'uploadFile' function.");
} catch (e) {
  logger.error("Could not load 'uploadsAdmin' from '../../admin/uploads'. Upload endpoint will fail.", e.message);
}

const { enrichRecentArticles } = require("../../services/articleEnrichmentService");

router.post("/upload", requireAdmin, (req, res) => {
  logger.info("POST /admin/upload route hit.");
  if (uploadsAdmin && typeof uploadsAdmin.uploadFile === "function") {
    return uploadsAdmin.uploadFile(req, res);
  }
  logger.error("Upload functionality is not available because 'uploadsAdmin.uploadFile' is not a valid function.");
  return res.status(500).json({
    error: "Upload functionality is currently unavailable due to a server-side configuration issue.",
  });
});

router.all("/enrich-recent-articles", requireAdmin, async (req, res) => {
  logger.info("ALL /admin/enrich-recent-articles called.");
  try {
    const count = Math.min(Math.max(parseInt(req.query.count || req.body?.count || 4, 10) || 4, 1), 20);
    const results = await enrichRecentArticles({ count });
    return res.status(200).json({ success: true, count, results });
  } catch (error) {
    logger.error("Error in /admin/enrich-recent-articles:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

logger.info("Full admin.js router module loaded.");
module.exports = router;
