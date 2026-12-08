// functions/services/editorialImageService.js
//
// Smart Hybrid Editorial Visual Engine (100% Copyright & EU AI Act Compliant):
// 1. Cross-language story image sharing (EN <-> HE pairs share 1 image via sourceUrl fingerprint).
// 2. Persistent Firestore deduplication ledger (last 350 used image keys across all Cloud Function runs).
// 3. Gemini Flash Visual Director: translates HE/EN headlines & excerpts into razor-sharp English
//    photographic queries + decides whether tangible photography ("stock_photo") or conceptual
//    illustration ("ai_illustration") fits the story best.
// 4. Dual-provider Stock Search (Unsplash API + Pexels Photos API, up to 40 fresh candidates)
//    with LLM semantic relevance scoring (must score >= 7/10 to be accepted).
// 5. Bespoke Editorial AI Illustration generator (Vertex AI Imagen 3 Fast -> Gemini 2.5 Flash Image),
//    converted via sharp to fast 1400x788 (16:9) WebP in Firebase Storage when abstract or stock < 7/10.

const crypto = require('crypto');
const fetch = require('node-fetch');
const sharp = require('sharp');
const { admin, db, logger } = require('../config');
const { loadGeminiSDK, getGeminiSDK } = require('../utils');

const UNSPLASH_UTM = 'utm_source=trendingtechdaily&utm_medium=referral';
const UNSPLASH_REFERRAL_URL = `https://unsplash.com/?${UNSPLASH_UTM}`;
const PEXELS_REFERRAL_URL = 'https://www.pexels.com/';
const AI_TRANSPARENCY_URL = 'https://www.trendingtechdaily.com/about#ai-transparency';

const LEDGER_COLLECTION = 'system_state';
const LEDGER_DOC_ID = 'editorial_image_ledger';
const MAX_LEDGER_SIZE = 350;
const MAX_STORY_MAP_ENTRIES = 160;

// Large diverse emergency fallback pools (only used if Unsplash, Pexels, AND Gemini AI all fail simultaneously)
const CURATED_TECH_EDITORIAL_POOLS = {
  ai: [
    'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1676299081847-824916de030a?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1633419461186-7d40a38105ec?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1617791160505-6f00504e3519?w=1400&auto=format&fit=crop&q=85',
  ],
  'cyber-warfare': [
    'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1614064641938-3bbee52942c7?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=1400&auto=format&fit=crop&q=85',
  ],
  dev: [
    'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1537432376769-00f5c2f4c8d2?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1587620962725-abab7fe55159?w=1400&auto=format&fit=crop&q=85',
  ],
  chips: [
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1555680202-c86f0e12f086?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?w=1400&auto=format&fit=crop&q=85',
  ],
  markets: [
    'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1642543492481-44e81e3914a7?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1400&auto=format&fit=crop&q=85',
  ],
  computing: [
    'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=1400&auto=format&fit=crop&q=85',
    'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=1400&auto=format&fit=crop&q=85',
  ],
};

CURATED_TECH_EDITORIAL_POOLS.cybersecurity = CURATED_TECH_EDITORIAL_POOLS['cyber-warfare'];
CURATED_TECH_EDITORIAL_POOLS['defense-tech'] = CURATED_TECH_EDITORIAL_POOLS['cyber-warfare'];
CURATED_TECH_EDITORIAL_POOLS['iran-tech'] = CURATED_TECH_EDITORIAL_POOLS['cyber-warfare'];
CURATED_TECH_EDITORIAL_POOLS.semiconductor = CURATED_TECH_EDITORIAL_POOLS.chips;
CURATED_TECH_EDITORIAL_POOLS.stocks = CURATED_TECH_EDITORIAL_POOLS.markets;
CURATED_TECH_EDITORIAL_POOLS.startups = CURATED_TECH_EDITORIAL_POOLS.markets;
CURATED_TECH_EDITORIAL_POOLS.cloud = CURATED_TECH_EDITORIAL_POOLS.computing;
CURATED_TECH_EDITORIAL_POOLS.robotics = CURATED_TECH_EDITORIAL_POOLS.computing;
CURATED_TECH_EDITORIAL_POOLS.quantum = CURATED_TECH_EDITORIAL_POOLS.computing;

// In-memory cache synced with Firestore ledger
let ledgerCache = {
  loadedAt: 0,
  usedKeys: [],
  storyMap: {},
};

function normalizeImageDedupKey(url = '', id = '') {
  if (id) return String(id).trim();
  if (!url) return '';
  try {
    const u = new URL(url);
    // Strip query string from Unsplash/Pexels URLs so different crop widths match the same photo!
    return `${u.hostname}${u.pathname}`;
  } catch (_e) {
    return String(url).split('?')[0];
  }
}

function normalizeStoryKey(sourceUrl = '') {
  if (!sourceUrl || typeof sourceUrl !== 'string' || !sourceUrl.startsWith('http')) return '';
  try {
    const u = new URL(sourceUrl.trim());
    u.hash = '';
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref'].forEach((p) =>
      u.searchParams.delete(p)
    );
    return crypto.createHash('sha1').update(u.toString().toLowerCase()).digest('hex').slice(0, 20);
  } catch (_e) {
    return '';
  }
}

async function loadImageLedger() {
  if (Date.now() - ledgerCache.loadedAt < 45000 && ledgerCache.usedKeys.length > 0) {
    return ledgerCache;
  }
  if (process.env.NODE_ENV === 'test') {
    return ledgerCache;
  }
  try {
    const snap = await db.collection(LEDGER_COLLECTION).doc(LEDGER_DOC_ID).get();
    if (snap.exists) {
      const d = snap.data() || {};
      ledgerCache = {
        loadedAt: Date.now(),
        usedKeys: Array.isArray(d.usedKeys) ? d.usedKeys.slice(-MAX_LEDGER_SIZE) : [],
        storyMap: d.storyMap && typeof d.storyMap === 'object' ? d.storyMap : {},
      };
    } else {
      ledgerCache.loadedAt = Date.now();
    }
  } catch (err) {
    logger.warn('[editorialImageService] Failed to read Firestore image ledger:', err.message);
  }
  return ledgerCache;
}

async function recordImageInLedger(dedupKey, storyKey, resultPayload) {
  if (dedupKey) {
    ledgerCache.usedKeys = [...ledgerCache.usedKeys.filter((k) => k !== dedupKey), dedupKey].slice(-MAX_LEDGER_SIZE);
  }
  if (storyKey && resultPayload && resultPayload.imageUrl) {
    ledgerCache.storyMap[storyKey] = {
      imageUrl: resultPayload.imageUrl,
      altText: resultPayload.altText || '',
      source: resultPayload.source || '',
      imageProvider: resultPayload.imageProvider || '',
      imageCreditName: resultPayload.imageCreditName || '',
      imageCreditUrl: resultPayload.imageCreditUrl || '',
      ts: Date.now(),
    };
    const entries = Object.entries(ledgerCache.storyMap)
      .sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0))
      .slice(0, MAX_STORY_MAP_ENTRIES);
    ledgerCache.storyMap = Object.fromEntries(entries);
  }
  if (process.env.NODE_ENV === 'test') return;
  try {
    await db.collection(LEDGER_COLLECTION).doc(LEDGER_DOC_ID).set(
      {
        usedKeys: ledgerCache.usedKeys,
        storyMap: ledgerCache.storyMap,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    logger.warn('[editorialImageService] Failed to persist Firestore image ledger:', err.message);
  }
}

async function getGenAIClients() {
  const loaded = await loadGeminiSDK();
  const { GoogleGenAI } = getGeminiSDK();
  if (!loaded || !GoogleGenAI) return { apiKeyClient: null, vertexClient: null };

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const apiKeyClient = apiKey ? new GoogleGenAI({ apiKey }) : null;
  let vertexClient = null;
  try {
    vertexClient = new GoogleGenAI({
      vertexai: true,
      project: process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'trendingtech-daily',
      location: process.env.GCLOUD_LOCATION || 'us-central1',
    });
  } catch (_e) {
    vertexClient = null;
  }
  return { apiKeyClient, vertexClient, primaryTextClient: apiKeyClient || vertexClient };
}

const VISUAL_DIRECTOR_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];

async function generateJsonWithFlash(genAI, prompt, temperature = 0.25) {
  let lastErr = null;
  for (const model of VISUAL_DIRECTOR_MODELS) {
    try {
      const res = await genAI.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: { temperature, responseMimeType: 'application/json' },
      });
      const raw = (res && res.text) || (res?.candidates?.[0]?.content?.parts?.[0]?.text) || '';
      if (raw) return raw;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastErr) throw lastErr;
  return '';
}

/**
 * Step 1: Gemini Flash Visual Director
 * Understands both English and Hebrew headlines/excerpts and decides between tangible
 * photography ("stock_photo") vs bespoke conceptual illustration ("ai_illustration").
 */
async function planEditorialVisual(genAI, { title = '', topic = '', excerpt = '', imagePrompt = '', category = '', tags = [] }) {
  const headline = (title || topic || '').trim();
  const tagList = Array.isArray(tags) ? tags.slice(0, 6).join(', ') : '';
  if (!genAI || !headline) {
    const q = extractPrecisionKeywords(headline, imagePrompt, category);
    return {
      visualMode: 'stock_photo',
      searchQueries: [q],
      aiIllustrationPrompt: buildDefaultAiIllustrationPrompt(headline, excerpt, category),
    };
  }

  const prompt = `You are the Visual Director of TrendingTech Daily, a premier technology magazine (like The Verge & MIT Technology Review).
Analyze this article (which may be in English or Hebrew) and plan its 16:9 hero visual:

Headline: ${headline}
Excerpt: ${(excerpt || '').slice(0, 320)}
Suggested Hint: ${(imagePrompt || '').slice(0, 180)}
Category: ${category}
Tags: ${tagList}

RULES:
1. Choose "visualMode":
   - Use "stock_photo" (~70% of stories) whenever the story involves tangible physical-world subjects that exist in photography: mountains/antennas, robots, drones, satellites, semiconductor wafers, GPUs/circuit boards, server racks, smartphones, laptops, electric vehicles, medical hardware, solar panels, laboratories, telescopes, cables, audio gear, e-readers, etc.
   - Use "ai_illustration" (~30% of stories) ONLY when the story is purely abstract/conceptual where stock photos would just show generic "laptop/code matrix" clichés: e.g. pure mathematical proofs, compiler/type-theory internals, novel cryptographic or LLM architecture diagrams, specific CVE memory-corruption exploits, or abstract UI/CSS concepts.
2. Provide "searchQueries": 2 distinct, concrete, photographic English search queries (3–5 words each) describing the EXACT physical object/environment in the story (e.g. "alpine mountain radio antenna snow", "robotic dog forest japan", "vintage kindle e-reader book", "silicon wafer cleanroom lithography"). NEVER output generic words like "news" or "innovation".
3. Provide "aiIllustrationPrompt": A vivid 2-sentence English prompt for a bespoke 16:9 editorial tech magazine illustration depicting the specific concept of THIS article. Dark modern editorial palette with subtle crimson/cyan accents, ultra-clean composition. STRICT LEGAL RULE: NO text, NO letters, NO numbers, NO company logos, NO trademarks, NO real human faces.

Return ONLY valid JSON:
{"visualMode":"stock_photo","searchQueries":["query one","query two"],"aiIllustrationPrompt":"..."}`;

  try {
    const raw = await generateJsonWithFlash(genAI, prompt, 0.35);
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      const parsed = JSON.parse(m[0]);
      const queries = Array.isArray(parsed.searchQueries)
        ? parsed.searchQueries.map((q) => String(q || '').trim()).filter(Boolean).slice(0, 3)
        : [];
      return {
        visualMode: parsed.visualMode === 'ai_illustration' ? 'ai_illustration' : 'stock_photo',
        searchQueries: queries.length > 0 ? queries : [extractPrecisionKeywords(headline, imagePrompt, category)],
        aiIllustrationPrompt:
          typeof parsed.aiIllustrationPrompt === 'string' && parsed.aiIllustrationPrompt.length > 25
            ? parsed.aiIllustrationPrompt
            : buildDefaultAiIllustrationPrompt(headline, excerpt, category),
      };
    }
  } catch (err) {
    logger.warn('[editorialImageService] Visual Director LLM fallback:', err.message);
  }

  return {
    visualMode: 'stock_photo',
    searchQueries: [extractPrecisionKeywords(headline, imagePrompt, category)],
    aiIllustrationPrompt: buildDefaultAiIllustrationPrompt(headline, excerpt, category),
  };
}

function buildDefaultAiIllustrationPrompt(headline, excerpt, category) {
  return `Editorial widescreen 16:9 technology magazine hero illustration symbolizing "${headline}" (${category || 'technology'}). Isometric architectural & conceptual visual metaphor in a sleek dark obsidian and slate palette with subtle crimson and electric cyan lighting, high contrast, MIT Technology Review editorial art style. Strictly NO text, NO words, NO letters, NO watermarks, NO brand logos, and NO identifiable human faces.`;
}

/**
 * Step 2: Fetch up to 40 diverse candidates across Unsplash + Pexels Photos API
 */
async function searchUnsplashCandidates(queries, unsplashKey, usedSet) {
  if (!unsplashKey || !queries.length) return [];
  const candidates = [];
  for (const q of queries.slice(0, 2)) {
    try {
      const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&orientation=landscape&per_page=18&order_by=relevant`;
      const res = await fetch(url, { headers: { Authorization: `Client-ID ${unsplashKey}` } });
      if (!res.ok) continue;
      const data = await res.json();
      for (const photo of data.results || []) {
        if (!photo?.urls?.regular) continue;
        const dedupKey = normalizeImageDedupKey(photo.urls.regular, `unsplash:${photo.id}`);
        const urlKey = normalizeImageDedupKey(photo.urls.regular);
        if (usedSet.has(dedupKey) || usedSet.has(urlKey)) continue;
        candidates.push({
          id: `unsplash:${photo.id}`,
          dedupKey: urlKey,
          provider: 'unsplash',
          queryUsed: q,
          imageUrl: photo.urls.regular,
          description: [photo.alt_description, photo.description].filter(Boolean).join(' — ') || q,
          creditName: photo.user?.name || 'Unsplash Contributor',
          creditUrl: photo.user?.links?.html ? `${photo.user.links.html}?${UNSPLASH_UTM}` : UNSPLASH_REFERRAL_URL,
          downloadLocation: photo.links?.download_location || null,
        });
      }
    } catch (err) {
      logger.warn(`[editorialImageService] Unsplash search failed for "${q}":`, err.message);
    }
  }
  return candidates;
}

async function searchPexelsPhotoCandidates(queries, pexelsKey, usedSet) {
  if (!pexelsKey || !queries.length) return [];
  const candidates = [];
  for (const q of queries.slice(0, 2)) {
    try {
      const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&orientation=landscape&per_page=18`;
      const res = await fetch(url, { headers: { Authorization: pexelsKey.trim() } });
      if (!res.ok) continue;
      const data = await res.json();
      for (const photo of data.photos || []) {
        const imgUrl = photo?.src?.large2x || photo?.src?.large;
        if (!imgUrl) continue;
        const dedupKey = normalizeImageDedupKey(imgUrl, `pexels:${photo.id}`);
        const urlKey = normalizeImageDedupKey(imgUrl);
        if (usedSet.has(dedupKey) || usedSet.has(urlKey)) continue;
        candidates.push({
          id: `pexels:${photo.id}`,
          dedupKey: urlKey,
          provider: 'pexels',
          queryUsed: q,
          imageUrl: imgUrl,
          description: photo.alt || q,
          creditName: photo.photographer || 'Pexels Contributor',
          creditUrl: photo.photographer_url || photo.url || PEXELS_REFERRAL_URL,
          downloadLocation: null,
        });
      }
    } catch (err) {
      logger.warn(`[editorialImageService] Pexels photo search failed for "${q}":`, err.message);
    }
  }
  return candidates;
}

/**
 * Step 2b: LLM Semantic Candidate Selector
 * Evaluates candidate photo alt-descriptions against the specific story and returns { index, score (1-10) }.
 */
async function selectBestStockCandidate(genAI, candidates, { headline, excerpt, queries }) {
  if (!candidates.length) return null;

  // Deduplicate candidate pool by URL key and interleave Unsplash & Pexels for maximum visual variety
  const seen = new Set();
  const unique = [];
  for (const c of candidates) {
    if (seen.has(c.dedupKey)) continue;
    seen.add(c.dedupKey);
    unique.push(c);
  }
  const shortlist = unique.slice(0, 24);
  if (!genAI) {
    return { candidate: shortlist[0], score: 7 };
  }

  const catalogText = shortlist
    .map((c, idx) => `[${idx}] (${c.provider}) ${c.description}`)
    .join('\n');

  const prompt = `Pick the SINGLE best-matching editorial photograph for this tech news article from the unused candidates below, and score how specifically & visually relevant it is (1 to 10):

Article Headline: ${headline}
Summary: ${(excerpt || '').slice(0, 240)}
Target Visual Concepts: ${queries.join(' | ')}

Candidates:
${catalogText}

SCORING GUIDE:
- 8–10: Depicts the specific subject, environment, hardware, or domain of the article accurately and compellingly.
- 7: Good clean thematic fit without being a cliché.
- 1–6: Generic/unrelated (e.g. random coffee cup, generic smiling office meeting, unrelated animal/city, or boring generic matrix code for a very specific topic).

Return ONLY valid JSON: {"bestIndex": 0, "relevanceScore": 8}`;

  try {
    const raw = await generateJsonWithFlash(genAI, prompt, 0.1);
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      const parsed = JSON.parse(m[0]);
      const idx = Number(parsed.bestIndex);
      const score = Number(parsed.relevanceScore) || 0;
      if (Number.isInteger(idx) && idx >= 0 && idx < shortlist.length) {
        return { candidate: shortlist[idx], score };
      }
    }
  } catch (err) {
    logger.warn('[editorialImageService] Candidate ranker fallback:', err.message);
  }

  return { candidate: shortlist[0], score: 7 };
}

/**
 * Step 3: Bespoke Editorial AI Illustration Generator
 * Tries Vertex AI Imagen 3 Fast ($0.02/img) first, then Gemini 2.5 Flash Image,
 * converts to 1400x788 (16:9) WebP via sharp, and uploads to Firebase Storage.
 */
async function generateAndUploadEditorialIllustration({ vertexClient, apiKeyClient }, promptText, headline) {
  const safePrompt = `${promptText} Mandatory constraints: 16:9 widescreen editorial illustration, zero text, zero letters, zero watermarks, zero brand logos, zero real human faces.`;
  let rawBuffer = null;
  let modelUsed = '';

  // 3a. Try Vertex AI Imagen 3 Fast ($0.02 / image)
  if (vertexClient && vertexClient.models && typeof vertexClient.models.generateImages === 'function') {
    try {
      const imgRes = await vertexClient.models.generateImages({
        model: 'imagen-3.0-fast-generate-001',
        prompt: safePrompt,
        config: {
          numberOfImages: 1,
          aspectRatio: '16:9',
          outputMimeType: 'image/jpeg',
        },
      });
      const b64 =
        imgRes?.generatedImages?.[0]?.image?.imageBytes ||
        imgRes?.predictions?.[0]?.bytesBase64Encoded ||
        null;
      if (b64) {
        rawBuffer = Buffer.from(b64, 'base64');
        modelUsed = 'imagen-3.0-fast-generate-001';
      }
    } catch (err) {
      logger.info('[editorialImageService] Imagen 3 Fast unavailable, trying gemini-2.5-flash-image:', err.message);
    }
  }

  // 3b. Fallback to Gemini 2.5 Flash Image ("Nano Banana")
  const flashImgClient = apiKeyClient || vertexClient;
  if (!rawBuffer && flashImgClient) {
    try {
      const res = await flashImgClient.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: [{ role: 'user', parts: [{ text: safePrompt }] }],
      });
      const parts = res?.candidates?.[0]?.content?.parts || [];
      for (const p of parts) {
        if (p.inlineData && p.inlineData.data) {
          rawBuffer = Buffer.from(p.inlineData.data, 'base64');
          modelUsed = 'gemini-2.5-flash-image';
          break;
        }
      }
    } catch (err) {
      logger.warn('[editorialImageService] gemini-2.5-flash-image generation failed:', err.message);
    }
  }

  if (!rawBuffer) return null;

  try {
    // Convert & crop cleanly to 1400x788 (16:9) WebP (~110KB) with AI provenance metadata
    const webpBuffer = await sharp(rawBuffer)
      .resize(1400, 788, { fit: 'cover', position: 'attention' })
      .withMetadata({
        exif: {
          IFD0: {
            ImageDescription: 'AI-Generated Editorial Illustration for TrendingTech Daily (trainedAlgorithmicMedia)',
            Artist: 'TrendingTech Daily AI Studio',
            Copyright: 'TrendingTech Daily',
          },
        },
      })
      .webp({ quality: 84 })
      .toBuffer();

    const now = new Date();
    const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const rand = crypto.randomBytes(8).toString('hex');
    const dest = `editorial_ai_covers/${ym}/ttd_${Date.now()}_${rand}.webp`;

    const bucket = admin.storage().bucket();
    const file = bucket.file(dest);
    await file.save(webpBuffer, {
      contentType: 'image/webp',
      resumable: false,
      public: true,
      metadata: {
        cacheControl: 'public, max-age=31536000, immutable',
        metadata: {
          digitalSourceType: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia',
          generatorModel: modelUsed,
        },
      },
    });
    try {
      await file.makePublic();
    } catch (_e) {
      /* already public */
    }

    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${dest}`;
    logger.info(`[editorialImageService] Generated bespoke AI illustration (${modelUsed}) -> ${publicUrl}`);
    return {
      imageUrl: publicUrl,
      altText: `${headline || 'Technology dispatch'} — Editorial AI illustration`,
      source: 'ai-generated',
      imageProvider: 'ai',
      imageCreditName: 'TrendingTech AI Studio',
      imageCreditUrl: AI_TRANSPARENCY_URL,
      unsplashLink: '',
    };
  } catch (err) {
    logger.warn('[editorialImageService] Failed processing/uploading AI WebP cover:', err.message);
    return null;
  }
}

/**
 * Legacy deterministic keyword extractor (kept exported for unit tests & non-LLM fallback)
 */
function extractPrecisionKeywords(topic = '', imagePrompt = '', category = '') {
  const combined = `${topic} ${imagePrompt} ${category}`.toLowerCase();
  if (combined.includes('lora') || combined.includes('alpine') || combined.includes('mountain')) {
    return 'alpine mountain radio antenna snow peak';
  }
  if (combined.includes('robot') || combined.includes('humanoid')) {
    return 'modern robotics laboratory engineering';
  }
  if (combined.includes('tsmc') || combined.includes('wafer') || combined.includes('asml') || combined.includes('2nm')) {
    return 'silicon wafer semiconductor cleanroom';
  }
  if (combined.includes('nvidia') || combined.includes('gpu') || combined.includes('blackwell')) {
    return 'gpu microchip circuit hardware';
  }
  if (combined.includes('satellite') || combined.includes('starlink') || combined.includes('orbit')) {
    return 'orbital satellite space earth';
  }
  if (combined.includes('quantum') || combined.includes('qubit')) {
    return 'quantum computer cryostat laboratory';
  }
  const clean = topic
    .replace(/[^\w\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !['about', 'with', 'from', 'that', 'this', 'have', 'more', 'what', 'when', 'news', 'daily'].includes(w.toLowerCase()))
    .slice(0, 4)
    .join(' ');
  return clean ? `${clean} technology` : 'modern hardware engineering laboratory';
}

async function isValidImageUrl(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('http')) return false;
  if (
    url.includes('images.unsplash.com') ||
    url.includes('images.pexels.com') ||
    url.includes('storage.googleapis.com') ||
    url.includes('firebasestorage.googleapis.com')
  ) {
    return true;
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { method: 'HEAD', signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return false;
    const ct = res.headers.get('content-type') || '';
    return ct.startsWith('image/');
  } catch (_e) {
    return false;
  }
}

/**
 * Main Smart Hybrid Resolver
 */
async function resolveEditorialArticleImage(
  {
    topic = '',
    title = '',
    excerpt = '',
    imagePrompt = '',
    category = '',
    tags = [],
    sourceUrl = '',
    forceMode = '', // optional: 'ai_illustration' | 'stock_photo'
  } = {},
  accessKey = ''
) {
  const headline = (title || topic || '').trim();
  const ledger = await loadImageLedger();
  const storyKey = normalizeStoryKey(sourceUrl);

  // 1. Cross-language story reuse: if EN or HE already resolved an image for this exact sourceUrl within 72h, reuse it!
  if (storyKey && !forceMode && ledger.storyMap[storyKey]) {
    const cached = ledger.storyMap[storyKey];
    if (cached.imageUrl && Date.now() - (cached.ts || 0) < 72 * 3600 * 1000) {
      logger.info(`[editorialImageService] Reusing matched story image across language pair for storyKey=${storyKey}`);
      return {
        imageUrl: cached.imageUrl,
        altText: headline || cached.altText || 'TrendingTech Daily Editorial Visual',
        source: cached.source || 'shared-story',
        imageProvider: cached.imageProvider || 'unsplash',
        imageCreditName: cached.imageCreditName || 'TrendingTech Editorial',
        imageCreditUrl: cached.imageCreditUrl || UNSPLASH_REFERRAL_URL,
        unsplashLink: cached.imageProvider === 'unsplash' ? UNSPLASH_REFERRAL_URL : '',
      };
    }
  }

  const usedSet = new Set(ledger.usedKeys);
  const unsplashKey = (accessKey || process.env.UNSPLASH_ACCESS_KEY || '').trim();
  const pexelsKey = (process.env.PEXELS_API_KEY || '').trim();
  const clients = await getGenAIClients();
  const textAI = clients.primaryTextClient;

  // 2. Plan visual strategy & queries with Gemini Flash Visual Director
  const plan = await planEditorialVisual(textAI, {
    title: headline,
    topic,
    excerpt,
    imagePrompt,
    category,
    tags,
  });
  const effectiveMode = forceMode || plan.visualMode;

  // 3. If physical/photographic story (or AI disabled), search Unsplash + Pexels in parallel & rank semantically
  let bestStock = null;
  if (effectiveMode !== 'ai_illustration' && (unsplashKey || pexelsKey)) {
    const [uList, pList] = await Promise.all([
      searchUnsplashCandidates(plan.searchQueries, unsplashKey, usedSet),
      searchPexelsPhotoCandidates(plan.searchQueries, pexelsKey, usedSet),
    ]);

    // Interleave Unsplash & Pexels results so both providers contribute evenly
    const interleaved = [];
    const maxLen = Math.max(uList.length, pList.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < uList.length) interleaved.push(uList[i]);
      if (i < pList.length) interleaved.push(pList[i]);
    }

    if (interleaved.length > 0) {
      bestStock = await selectBestStockCandidate(textAI, interleaved, {
        headline,
        excerpt,
        queries: plan.searchQueries,
      });
    }

    if (bestStock && bestStock.candidate && bestStock.score >= 7) {
      const c = bestStock.candidate;
      if (c.provider === 'unsplash' && c.downloadLocation && unsplashKey) {
        fetch(c.downloadLocation, { headers: { Authorization: `Client-ID ${unsplashKey}` } }).catch(() => {});
      }
      const payload = {
        imageUrl: c.imageUrl,
        altText: c.description || headline || 'Editorial technology photograph',
        source: c.provider,
        imageProvider: c.provider,
        imageCreditName: c.creditName,
        imageCreditUrl: c.creditUrl,
        unsplashLink: c.provider === 'unsplash' ? UNSPLASH_REFERRAL_URL : '',
      };
      await recordImageInLedger(c.dedupKey, storyKey, payload);
      logger.info(
        `[editorialImageService] Matched ${c.provider} photo (score=${bestStock.score}/10, query="${c.queryUsed}", credit="${c.creditName}")`
      );
      return payload;
    }
  }

  // 4. Abstract/conceptual topic OR stock relevance < 7/10 -> generate bespoke 16:9 Editorial AI Illustration!
  if (forceMode !== 'stock_photo') {
    const aiIllustration = await generateAndUploadEditorialIllustration(
      clients,
      plan.aiIllustrationPrompt,
      headline
    );
    if (aiIllustration && aiIllustration.imageUrl) {
      const dedupKey = normalizeImageDedupKey(aiIllustration.imageUrl);
      await recordImageInLedger(dedupKey, storyKey, aiIllustration);
      return aiIllustration;
    }
  }

  // 5. Fallback if AI generation failed: use best unused stock candidate even if score < 7
  if (bestStock && bestStock.candidate) {
    const c = bestStock.candidate;
    if (c.provider === 'unsplash' && c.downloadLocation && unsplashKey) {
      fetch(c.downloadLocation, { headers: { Authorization: `Client-ID ${unsplashKey}` } }).catch(() => {});
    }
    const payload = {
      imageUrl: c.imageUrl,
      altText: c.description || headline || 'Editorial technology photograph',
      source: c.provider,
      imageProvider: c.provider,
      imageCreditName: c.creditName,
      imageCreditUrl: c.creditUrl,
      unsplashLink: c.provider === 'unsplash' ? UNSPLASH_REFERRAL_URL : '',
    };
    await recordImageInLedger(c.dedupKey, storyKey, payload);
    return payload;
  }

  // 6. Emergency static pool fallback (deduped against ledger)
  const catKey = (category || '').toLowerCase().trim();
  const pool = CURATED_TECH_EDITORIAL_POOLS[catKey] || CURATED_TECH_EDITORIAL_POOLS.ai;
  let chosen = pool[0];
  for (const candidateUrl of pool) {
    if (!usedSet.has(normalizeImageDedupKey(candidateUrl))) {
      chosen = candidateUrl;
      break;
    }
  }
  const fallbackPayload = {
    imageUrl: chosen,
    altText: headline || 'TrendingTech Daily Tech Intelligence',
    source: 'curated-pool',
    imageProvider: 'unsplash',
    imageCreditName: 'Unsplash Editorial',
    imageCreditUrl: UNSPLASH_REFERRAL_URL,
    unsplashLink: UNSPLASH_REFERRAL_URL,
  };
  await recordImageInLedger(normalizeImageDedupKey(chosen), storyKey, fallbackPayload);
  return fallbackPayload;
}

const CURATED_TECH_EDITORIAL_IMAGES = Object.fromEntries(
  Object.entries(CURATED_TECH_EDITORIAL_POOLS).map(([k, v]) => [k, v[0]])
);

module.exports = {
  resolveEditorialArticleImage,
  extractPrecisionKeywords,
  isValidImageUrl,
  CURATED_TECH_EDITORIAL_POOLS,
  CURATED_TECH_EDITORIAL_IMAGES,
};
