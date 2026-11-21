# Deployed article-router baseline, 2026-11-21

This directory records the source deployed for `handleArticleRouting` and `handleHebrewRouting`. It is a sanitized reference snapshot, **not a deployment source directory**. Do not deploy it or use it as a replacement for the active `functions/` tree.

## What was verified

The source ZIPs were recovered from the generation-pinned objects referenced by the live Functions configuration. A fresh configuration read on 2026-11-21 confirmed the same revisions and object generations:

| Function | Current revision | Source object generation |
| --- | --- | --- |
| handleArticleRouting | handlearticlerouting-00086-zit | 1791810747127006 |
| handleHebrewRouting | handlehebrewrouting-00044-vut | 1791810822026666 |

Both ZIPs have SHA256 `d53661f43c7f839b6e0eaa704330f7993c5b92ef1df3a0c4863796e64e2fd1bf`. The archive contains 87 files. The two deployments share the same source bundle, but this does not establish the source of the other 124 deployed functions or of Firebase Hosting.

`manifest.json` records each deployed file hash, snapshot hash where included, and whether a file is exact, redacted or excluded. Of the 87 deployed files:

- 80 are preserved byte-for-byte.
- 5 JavaScript files have 13 credential literal occurrences replaced by `REDACTED`.
- 2 credential JSON files are excluded completely.

The snapshot is intentionally not byte-identical to production. Redactions are reference-only and must not be used as working credentials or deployed as executable replacements.

## Differences from main

Comparison base: `f3a63ccc85f7e4830c103e960f0be319956aad74`.

14 deployed files differ from the matching `functions/` path or are not tracked there. Two of those are the excluded credential JSON files. The 12 code/configuration differences are:

- `http/routing.js`: substantially different routing and HTML rendering implementation, including category taxonomy and article SSR.
- `http/hebrew-routing.js`: the deployed version delegates to the shared routing module. Main instead contains a standalone Hebrew implementation.
- `http/sitemap.js`: different sitemap generation logic.
- `config.js`: explicit project and storage-bucket initialization defaults.
- `package.json`, `package-lock.json`: different dependency set and versions. The deployed bundle uses `@google/genai` ^2.7.0 rather than main's ^0.12.0 and lacks several dependencies present in main.
- `scheduledArticles.js`: substantially different generation pipeline, with much of main's implementation absent from the deployed bundle.
- `utils.js`: different Gemini request construction.
- `services/unsplashService.js`: deployed code chooses the first search result; main has a broader randomized selection and more metadata.
- `admin/articles.js`: differences in default publication status and stored article fields.
- `api/routes/admin.js`: deployed source includes an article-enrichment route absent from main.
- `admin/email/nodemailer-sending.js`: mail-sending implementation differences.

This is a mixed-version source state. It is not safe to treat every deployed file as a newer replacement for main. Main also has 63 tracked files absent from this router bundle. None were removed. See `comparison.json` for the full path lists.

The active `functions/` tree, runtime versions, dependency locks and workflow files are unchanged by this reconciliation commit. A future router upgrade must deliberately reconcile the deployed router and dependency behavior against this reference instead of blindly deploying main or copying this entire bundle over it.

## Credentials and exclusions

No credential values are included in this snapshot. `redactions.json` lists code locations and key labels only.

Excluded files:

- `youtube_tokens.json`: OAuth access/refresh-token material.
- `youtube_client_secret.json`: OAuth-client credential material.

Redacted code files:

- `telegramPublisher.js`: Telegram token fallback and admin-key fallback.
- `services/socialRadarService.js`: Telegram token fallback.
- `youtubePipeline.js`: Instagram/Facebook token fallbacks and four Twitter credential fields.
- `redditPublisher.js`: Reddit client-secret/refresh-token fallbacks and admin-key fallback.
- `callable/socialRadar.js`: admin-key fallback.

The original values remain in the deployed source ZIPs identified in `manifest.json`. The hardcoded code values were also found unchanged in the comparison base on public main. No Secret Manager value/version mapping was verified, and none is claimed. No credential was tested, rotated or changed as part of this work. Any credential cleanup or rotation is a separate task.

## Checks and limits

- Recovered ZIP checksum verified against the preserved baseline.
- Every included file checked against its original and recorded hash.
- Known credential literals checked for absence throughout the new snapshot.
- Gitleaks v8.30.1 scan of this new directory: no leaks found after redaction.
- All included JavaScript files pass `node --check`.
- No dependency install, application execution, cloud build, function invocation, production deployment or traffic change was performed for this reconciliation.
- These are source-preservation checks, not functional or runtime-compatibility acceptance tests. No scanner can prove the absence of all possible secrets.

The commit uses `[skip ci]` to avoid the repository's push-triggered live Hosting deployment. Workflow definitions are preserved. Runtime-upgrade execution remains paused pending a verified rollback path.
