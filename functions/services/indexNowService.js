// functions/services/indexNowService.js
// Real-time IndexNow URL notification service for Bing, ChatGPT Search, Copilot, Yandex, Naver & Seznam.

"use strict";

const fetch = require("node-fetch");
const { logger } = require("../config");

const SITE_HOST = "www.trendingtechdaily.com";
const SITE_ORIGIN = `https://${SITE_HOST}`;
const INDEXNOW_KEY = "7d4b9f2e6a1c80e5b3f7d29c4a6e18b0";
const INDEXNOW_KEY_LOCATION = `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`;
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

const LEGACY_SECTION_ID_TO_SLUG = {
  o2EUdZWBkGHIt4wPqHQj: "ai",
  xVFGnQ5Dl69ax7zpumKb: "computing",
  "87XGkoj2MILKxDUIevHj": "markets",
  eO8mkIWvuVKYlovLnWh7: "startups",
  SxITT4djiI0ok6WHE2io: "chips",
  yC9gB7sJVxTMUIMoovwB: "cybersecurity",
  xQkWIa01VBVxjw6aG3aE: "gadgets",
};

function normalizeCategorySlug(rawCategory) {
  if (!rawCategory) return "ai";
  const str = String(rawCategory).trim();
  if (LEGACY_SECTION_ID_TO_SLUG[str]) return LEGACY_SECTION_ID_TO_SLUG[str];
  if (/^[A-Za-z0-9_-]{16,}$/.test(str)) return "ai";
  return str.toLowerCase().replace(/[^a-z0-9-]/g, "-") || "ai";
}

function buildCanonicalArticleUrl(articleData = {}, docId = "", isHe = false) {
  const slug = String(articleData.slug || docId || "").trim();
  if (!slug) return null;
  const catSlug = normalizeCategorySlug(articleData.category || articleData.section);
  return isHe
    ? `${SITE_ORIGIN}/he/${catSlug}/${encodeURIComponent(slug)}`
    : `${SITE_ORIGIN}/${catSlug}/${encodeURIComponent(slug)}`;
}

async function submitUrlsToIndexNow(urls = []) {
  if (process.env.NODE_ENV === "test") {
    return { skipped: true, reason: "test-env" };
  }

  const cleanUrls = Array.from(
    new Set(
      (Array.isArray(urls) ? urls : [urls])
        .map((u) => String(u || "").trim())
        .filter((u) => u.startsWith(`${SITE_ORIGIN}/`) || u === SITE_ORIGIN)
    )
  ).slice(0, 1000);

  if (cleanUrls.length === 0) {
    return { skipped: true, reason: "empty-url-list" };
  }

  try {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "User-Agent": "TrendingTechDaily-IndexNow/1.0 (+https://www.trendingtechdaily.com/about)",
      },
      body: JSON.stringify({
        host: SITE_HOST,
        key: INDEXNOW_KEY,
        keyLocation: INDEXNOW_KEY_LOCATION,
        urlList: cleanUrls,
      }),
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (timer) clearTimeout(timer);

    logger.info(`[IndexNow] Submitted ${cleanUrls.length} URL(s) -> HTTP ${res.status}`, {
      sample: cleanUrls[0],
    });
    return { ok: res.status >= 200 && res.status < 300, status: res.status, count: cleanUrls.length };
  } catch (err) {
    logger.warn(`[IndexNow] Non-critical ping warning: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

async function pingWebSub(isHe = false) {
  if (process.env.NODE_ENV === "test") return { skipped: true, reason: "test-env" };
  const feedUrl = isHe ? `${SITE_ORIGIN}/he/rss.xml` : `${SITE_ORIGIN}/rss.xml`;
  try {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    const res = await fetch("https://pubsubhubbub.appspot.com/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `hub.mode=publish&hub.url=${encodeURIComponent(feedUrl)}`,
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (timer) clearTimeout(timer);
    logger.info(`[WebSub] Pinged hub for ${feedUrl} -> HTTP ${res.status}`);
    return { ok: res.status >= 200 && res.status < 300, status: res.status, feedUrl };
  } catch (err) {
    logger.warn(`[WebSub] Non-critical ping warning: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

async function submitArticleToIndexNow(articleData = {}, docId = "", isHe = false) {
  const articleUrl = buildCanonicalArticleUrl(articleData, docId, isHe);
  if (!articleUrl) return { skipped: true, reason: "missing-slug" };
  const homeUrl = isHe ? `${SITE_ORIGIN}/he` : `${SITE_ORIGIN}/`;
  const [idxRes, webSubRes] = await Promise.all([
    submitUrlsToIndexNow([
      articleUrl,
      homeUrl,
      `${SITE_ORIGIN}/news-sitemap.xml`,
    ]),
    pingWebSub(isHe),
  ]);
  return { ...idxRes, webSub: webSubRes };
}

module.exports = {
  INDEXNOW_KEY,
  INDEXNOW_KEY_LOCATION,
  buildCanonicalArticleUrl,
  submitUrlsToIndexNow,
  submitArticleToIndexNow,
  pingWebSub,
};
