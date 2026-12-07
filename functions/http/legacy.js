// functions/http/legacy.js
// Decommissioned legacy Yahoo Finance scraper endpoints.
// Never scrapes unofficial Yahoo endpoints and never serves fabricated random prices.

"use strict";

const { logger } = require("../config");

const DEPRECATION_PAYLOAD = Object.freeze({
  error: "Deprecated endpoint",
  disclaimer:
    "Market widgets are served via licensed TradingView embeds. Not investment advice.",
});

async function yahooFinance(req, res) {
  logger.info("(Legacy) Rejected call to decommissioned yahooFinance endpoint", {
    path: req.path,
  });
  return res.status(410).json(DEPRECATION_PAYLOAD);
}

async function yahooFinanceHistory(req, res) {
  logger.info("(Legacy) Rejected call to decommissioned yahooFinanceHistory endpoint", {
    path: req.path,
  });
  return res.status(410).json(DEPRECATION_PAYLOAD);
}

module.exports = {
  yahooFinance,
  yahooFinanceHistory,
};
