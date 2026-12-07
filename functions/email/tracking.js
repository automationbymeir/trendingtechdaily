// functions/email/tracking.js
"use strict";

const { logger } = require("../config");
const { onRequest } = require("firebase-functions/v2/https");

const ALLOWED_REDIRECT_HOSTS = new Set([
  "www.trendingtechdaily.com",
  "trendingtechdaily.com",
]);

/**
 * Strictly validates click-tracking redirect destinations so only
 * https://www.trendingtechdaily.com, https://trendingtechdaily.com, or
 * single-slash relative paths are permitted. Rejects external hosts,
 * protocol-relative URLs (//evil.com), javascript:/data: URIs, and CRLF.
 */
function validateSafeRedirectUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  let candidate = rawUrl.trim();
  try {
    if (/^https?%3A%2F%2F/i.test(candidate) || /^%2F/i.test(candidate)) {
      candidate = decodeURIComponent(candidate).trim();
    }
  } catch (_err) {
    return null;
  }

  if (!candidate || /[\r\n\t\0]/.test(candidate)) return null;

  if (candidate.startsWith("/")) {
    if (candidate.startsWith("//") || candidate.startsWith("/\\")) {
      return null;
    }
    return `https://www.trendingtechdaily.com${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (!ALLOWED_REDIRECT_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch (_err) {
    return null;
  }
}

// 1x1 pixel endpoint — does not profile unconsented subscribers
const trackOpen = onRequest({ cors: true }, (_req, res) => {
  const pixel = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
  res.set("Content-Type", "image/gif");
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  return res.status(200).send(pixel);
});

// Validated click redirect endpoint (blocks open redirects)
const trackClick = onRequest({ cors: true }, (req, res) => {
  const safeUrl = validateSafeRedirectUrl(req.query.url);
  if (!safeUrl) {
    logger.warn("Blocked unsafe or missing redirect URL in trackClick");
    return res.status(400).send("Bad Request: Invalid or disallowed redirect URL.");
  }

  return res.redirect(302, safeUrl);
});

async function getCampaignTracking({ data }) {
  logger.info(`Getting tracking data for campaign ${data && data.campaignId}`);
  return { opens: 0, clicks: 0 };
}

async function getEmailAnalytics() {
  logger.info("Getting overall email analytics");
  return { totalSent: 0, openRate: 0, clickRate: 0 };
}

module.exports = {
  trackOpen,
  trackClick,
  validateSafeRedirectUrl,
  getCampaignTracking,
  getEmailAnalytics,
};
