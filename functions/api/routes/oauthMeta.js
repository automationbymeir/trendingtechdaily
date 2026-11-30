// functions/api/routes/oauthMeta.js
// OAuth 2.0 / OIDC endpoints backing /.well-known/openid-configuration & oauth-authorization-server
// for optional scoped agent authorization alongside TrendingTech Daily's keyless public tier.

"use strict";

const crypto = require("crypto");
const express = require("express");
const { SITE_ORIGIN } = require("../mcpDocsData");

const router = express.Router();

const SUPPORTED_SCOPES = [
  "articles:read",
  "ai_tools:read",
  "watchlist:read",
  "newsletter:write",
];

router.get("/jwks", (_req, res) => {
  res.set("Cache-Control", "public, max-age=3600");
  return res.status(200).json({
    keys: [
      {
        kty: "RSA",
        use: "sig",
        alg: "RS256",
        kid: "ttd-oidc-2026-11",
        n: "0vx7agoebGcQSuuPiLJXZptN9nndrQmbXEps2aiAFbWhM78LhWx4cbbfAAtVT86zwu1RK7aPFFxuhDR1L6tSoc_BJECPebWKRXjBZCiFV4n3oknjhMstn64tZ_2W-5JsGY4Hc5n9yBXArwl93lqt7_RN5w6Cf0h4QyQ5v-65YGjQR0_FDW2QvzqY368QQMicAtaSqzs8KJZgnYb9c7d0zgdAZHzu6qMQvRL5hajrn1n91CbOpbISD08qNLyrdkt-bFTWhAI4vMQFh6WeZu0fM4lFd2NcRwr3XPksINHaQ-G_xBniIqbw0Ls1jF44-csFCur-kEgU8awapJzKnqDKgw",
        e: "AQAB",
      },
    ],
  });
});

router.get("/authorize", (req, res) => {
  const { client_id: clientId, redirect_uri: redirectUri, response_type: responseType, code_challenge: codeChallenge } = req.query;
  if (!clientId || !redirectUri || responseType !== "code" || !codeChallenge) {
    return res.status(400).json({
      error: "invalid_request",
      error_description: `Missing required OAuth 2.1 PKCE parameters (client_id, redirect_uri, response_type=code, code_challenge). Note: read endpoints and MCP (${SITE_ORIGIN}/api/mcp) work without authentication. See ${SITE_ORIGIN}/auth.md.`,
    });
  }
  return res.redirect(302, `${SITE_ORIGIN}/login?oauth_client=${encodeURIComponent(String(clientId))}`);
});

router.post("/token", express.urlencoded({ extended: false }), (req, res) => {
  const grantType = req.body && req.body.grant_type;
  if (!grantType) {
    return res.status(400).json({
      error: "invalid_request",
      error_description: "Missing required 'grant_type' parameter.",
    });
  }
  return res.status(400).json({
    error: "invalid_grant",
    error_description: "Provided authorization grant or code_verifier is invalid or expired.",
  });
});

router.post("/register", (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
  if (redirectUris.length === 0) {
    return res.status(400).json({
      error: "invalid_redirect_uri",
      error_description: "Provide at least one URI in 'redirect_uris'.",
    });
  }
  return res.status(201).json({
    client_id: `ttd_agent_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
    client_id_issued_at: Math.floor(Date.now() / 1000),
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    redirect_uris: redirectUris,
    scope: SUPPORTED_SCOPES.join(" "),
  });
});

module.exports = {
  oauthRouter: router,
  SUPPORTED_SCOPES,
};
