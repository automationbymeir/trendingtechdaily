// functions/callable/comparisons.js
// Admin callables for generating and bulk-creating "X vs Y" comparison pages.
// Stores generated comparisons in Firestore collections `comparisons` (EN) and
// `he_comparisons` (HE). Pairs EN↔HE docs via sourceComparisonId/sourceSlug.

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const { logger, db } = require('../config');
const { loadGeminiSDK, getGeminiSDK, getSafetySettings, createGeminiClient } = require('../utils');
const { generateContentWithRetry, generateArticleImage } = require('./ai');
const { submitUrlsToIndexNow } = require('../services/indexNowService');

const SITE_ORIGIN = 'https://www.trendingtechdaily.com';

const DEC_2026_TECH_CONTEXT = `Current date context: December 2026.
Verified active December 2026 products & specifications (use accurate facts when comparing these; never describe active Dec 2026 products as "unreleased" or revert to 2024 specs):
- Frontier LLMs: Anthropic Claude Opus 5.5 ($5/$25 per 1M tokens, 1M context, top coding & RTL/Hebrew quality), Claude Sonnet 5.5 ($3/$15, 1M context), Claude Haiku 5.5 ($0.80/$4); Google Gemini 4 Ultra / Carbon ($3.50/$12, 2M context, native multimodal & high reasoning), Gemini 4 Pro ($1.25/$5, 2M context), Gemini 4 Flash & Gemini 3.8 Flash ($0.15/$0.60, 1M context, ultra-low latency & efficient SentencePiece multilingual tokenizer); OpenAI GPT-5.4 ($2.50/$10, 1M context, native unified reasoning), GPT-5 Mini ($0.25/$2); xAI Grok 4.5 ($3/$15, real-time X/web synthesis).
- Open-Weight & Cost-Disruptor Models: DeepSeek V4 Pro ($0.28/$1.10 API, MoE open-weights coding/math leader), Alibaba Qwen 4 (Qwen 4 35B-A3B MoE & Qwen 4 235B, Apache-2.0), Google Gemma 4 (27B & 9B dense open weights, great on single 24GB/32GB GPU or Mac), Meta Llama 4 Maverick & Scout (MoE multimodal).
- AI Coding IDEs & Agents: Cursor (Composer multi-file agent, tab autocomplete, VS Code fork), Windsurf (Codeium Cascade flow awareness), Claude Code (Anthropic terminal-native agentic CLI), Google Antigravity (agent-first IDE & multi-agent orchestration with MCP & browser subagents), GitHub Copilot Workspace.
- AI Hardware & Silicon: NVIDIA GeForce RTX 5090 (32GB GDDR7, 1,792 GB/s bandwidth, Blackwell), RTX 4090 (24GB GDDR6X, 1,008 GB/s), Apple Mac Studio M4 Ultra (up to 192GB–512GB Unified Memory, ~819 GB/s), MacBook Pro M4 Max (up to 128GB Unified Memory, 546 GB/s), Snapdragon 8 Elite Gen 5 vs Apple A20 Pro.
- Cloud & Dev Infrastructure: Cloudflare Workers (V8 isolates, Durable Objects, D1, R2, Workers AI, 0ms cold start) vs Vercel (Next.js DX, Fluid Compute, preview workflows); Supabase (managed Postgres, pgvector, Row-Level Security, Auth) vs Firebase Data Connect & Firestore (Google Cloud managed PostgreSQL GraphQL + real-time NoSQL sync).`;

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function makeComparisonSlug(itemA, itemB) {
  const a = slugify(itemA);
  const b = slugify(itemB);
  if (!a || !b) return '';
  return `${a}-vs-${b}`;
}

function buildPrompt(itemA, itemB, category, isHebrew) {
  if (isHebrew) {
    return `כתוב השוואה הנדסית ומעשית, מעמיקה ומועילה בין שני מוצרי טכנולוגיה לאתר חדשות ומדריכי טכנולוגיה בעברית (TrendingTech Daily). ההשוואה צריכה להיות עובדתית, עדכנית לדצמבר 2026, ללא שפה שיווקית מנופחת ובעלת ערך SEO ו-GEO גבוה.

${DEC_2026_TECH_CONTEXT}

מוצר א': ${itemA}
מוצר ב': ${itemB}
קטגוריה: ${category || 'ai'}

החזר JSON בלבד (ללא markdown, ללא הסברים) במבנה הבא:
{
  "title": "כותרת SEO אטרקטיבית בעברית (עד 68 תווים, כוללת את שני המוצרים והמילה \\"מול\\" או \\"לעומת\\")",
  "metaDescription": "תיאור מטא חד של 145-160 תווים המסכם את ההבדל המרכזי והשורה התחתונה",
  "introduction": "פסקת פתיחה חדה (Answer-First) של 2-3 משפטים המציגה מיד את ההבדל המהותי ולמי כל אחד מיועד",
  "itemASummary": "סיכום טכני ומעשי של 3-4 משפטים על מוצר א'",
  "itemBSummary": "סיכום טכני ומעשי של 3-4 משפטים על מוצר ב'",
  "specRows": [
    {"label": "תכונה / פרמטר", "a": "ערך מדויק עבור מוצר א'", "b": "ערך מדויק עבור מוצר ב'"}
  ],
  "prosA": ["יתרון 1", "יתרון 2", "יתרון 3", "יתרון 4"],
  "consA": ["חיסרון 1", "חיסרון 2"],
  "prosB": ["יתרון 1", "יתרון 2", "יתרון 3", "יתרון 4"],
  "consB": ["חיסרון 1", "חיסרון 2"],
  "verdict": "פסקת הכרעה של 3-4 משפטים המסבירה בצורה ברורה מתי לבחור במוצר א' ומתי במוצר ב' (כולל שיקולי עלות, ביצועים ותמיכה בעברית אם רלוונטי)",
  "faqs": [
    {"question": "שאלה אמיתית שמפתחים ומשתמשים מחפשים בגוגל?", "answer": "תשובה קצרה, ישירה ועובדתית (1-3 משפטים)."}
  ],
  "tags": ["תגית1", "תגית2", "תגית3"]
}

חשוב: לפחות 8-10 שורות מפרט השוואתיות (specRows), 3-4 יתרונות ו-2-3 חסרונות לכל מוצר, ו-5-7 שאלות נפוצות אמיתיות.`;
  }

  return `Write a thorough, hands-on engineering & buyer comparison of two tech products for TrendingTech Daily. The comparison must be factual, answer-first, non-promotional, up-to-date as of December 2026, and optimised for both Google Search and AI answer engines.

${DEC_2026_TECH_CONTEXT}

Item A: ${itemA}
Item B: ${itemB}
Category: ${category || 'ai'}

Return JSON only (no markdown, no explanation) in exactly this shape:
{
  "title": "SEO-friendly title under 68 chars with both product names and 'vs'",
  "metaDescription": "145-160 char meta description summarizing the key trade-off and verdict",
  "introduction": "2-3 sentence answer-first opening paragraph stating the core architectural/practical difference immediately",
  "itemASummary": "3-4 sentence technical & practical summary of Item A",
  "itemBSummary": "3-4 sentence technical & practical summary of Item B",
  "specRows": [
    {"label": "Spec / Dimension", "a": "Value for A", "b": "Value for B"}
  ],
  "prosA": ["Pro 1", "Pro 2", "Pro 3", "Pro 4"],
  "consA": ["Con 1", "Con 2"],
  "prosB": ["Pro 1", "Pro 2", "Pro 3", "Pro 4"],
  "consB": ["Con 1", "Con 2"],
  "verdict": "3-4 sentence closing decision guide — clearly state which workload, budget, or team should pick Item A vs Item B",
  "faqs": [
    {"question": "Real high-intent question developers or buyers Google?", "answer": "Short, direct, factual 1-3 sentence answer."}
  ],
  "tags": ["tag1", "tag2", "tag3"]
}

Requirements: minimum 8-10 spec rows, 3-4 pros + 2-3 cons per item, 5-7 realistic high-intent FAQs. Do not invent fake benchmark numbers — use verified specifications or clear qualitative comparisons.`;
}

function validateAndNormalize(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  const required = ['title', 'metaDescription', 'introduction', 'verdict'];
  for (const f of required) {
    if (typeof parsed[f] !== 'string' || !parsed[f].trim()) return null;
  }
  const specRows = Array.isArray(parsed.specRows)
    ? parsed.specRows
      .filter(r => r && typeof r.label === 'string' && (r.a !== undefined) && (r.b !== undefined))
      .map(r => ({ label: String(r.label).trim(), a: String(r.a ?? '').trim(), b: String(r.b ?? '').trim() }))
      .slice(0, 30)
    : [];
  if (specRows.length === 0) return null;

  const strArr = (v) => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()).slice(0, 8) : [];
  const faqs = Array.isArray(parsed.faqs)
    ? parsed.faqs
      .filter(f => f && typeof f.question === 'string' && typeof f.answer === 'string')
      .map(f => ({ question: f.question.trim(), answer: f.answer.trim() }))
      .filter(f => f.question && f.answer)
      .slice(0, 10)
    : [];

  return {
    title: parsed.title.trim().slice(0, 200),
    metaDescription: parsed.metaDescription.trim().slice(0, 300),
    introduction: parsed.introduction.trim(),
    itemASummary: (parsed.itemASummary || '').trim(),
    itemBSummary: (parsed.itemBSummary || '').trim(),
    specRows,
    prosA: strArr(parsed.prosA),
    consA: strArr(parsed.consA),
    prosB: strArr(parsed.prosB),
    consB: strArr(parsed.consB),
    verdict: parsed.verdict.trim(),
    faqs,
    tags: strArr(parsed.tags),
  };
}

async function generateComparisonDoc(itemA, itemB, category, language) {
  const isHebrew = language === 'he' || language === 'hebrew';
  const sdkLoaded = await loadGeminiSDK();
  const { GoogleGenAI } = getGeminiSDK();
  if (!sdkLoaded || !GoogleGenAI) throw new Error('Gemini SDK unavailable');

  const genAI = createGeminiClient();
  const prompt = buildPrompt(itemA, itemB, category, isHebrew);

  const result = await generateContentWithRetry(genAI, prompt, getSafetySettings());
  const text = (typeof result.text === 'function' ? result.text() : result.text) || '';
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('Gemini returned no JSON');
  let parsed;
  try { parsed = JSON.parse(m[0]); } catch (e) { throw new Error('Gemini JSON parse failed: ' + e.message); }
  const norm = validateAndNormalize(parsed);
  if (!norm) throw new Error('Gemini response failed validation');
  return norm;
}

/**
 * createComparisonInternal — Shared inner generator used by admin callables,
 * scheduled cron, and bulk HTTP seeders. Automatically pings IndexNow on publish.
 */
async function createComparisonInternal(opts = {}, callerUid = 'admin') {
  const {
    itemA, itemB, category = 'ai', language = 'en',
    slug: slugOverride, alsoGenerateHebrew = false,
    generateImage = true, publish = true,
  } = opts;
  if (!itemA || !itemB) throw new HttpsError('invalid-argument', 'itemA and itemB are required');

  const slug = slugOverride ? slugify(slugOverride) : makeComparisonSlug(itemA, itemB);
  if (!slug) throw new HttpsError('invalid-argument', 'Could not build a valid slug');

  const primaryColl = language === 'he' ? 'he_comparisons' : 'comparisons';

  const existing = await db.collection(primaryColl).where('slug', '==', slug).limit(1).get();
  if (!existing.empty) {
    throw new HttpsError('already-exists', `A ${language} comparison with slug "${slug}" already exists (id: ${existing.docs[0].id}).`);
  }

  const primary = await generateComparisonDoc(itemA, itemB, category, language);

  let imageUrl = '';
  let imageAltText = '';
  if (generateImage) {
    try {
      const img = await generateArticleImage({
        auth: { uid: callerUid || 'admin', token: { admin: true } },
        data: { prompt: `${itemA} vs ${itemB} ${category}`, articleTitle: primary.title, articleSlug: slug },
      });
      imageUrl = (img && img.imageUrl) || '';
      imageAltText = (img && img.imageAltText) || `${itemA} vs ${itemB}`;
    } catch (e) {
      logger.warn('generateComparison: image fetch failed', e.message);
    }
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  const primaryDoc = {
    slug,
    itemA: String(itemA).trim(),
    itemB: String(itemB).trim(),
    category: String(category || 'ai').trim(),
    language: language === 'he' ? 'he' : 'en',
    ...primary,
    featuredImage: imageUrl,
    imageAltText,
    published: !!publish,
    createdAt: now,
    updatedAt: now,
  };
  const primaryRef = await db.collection(primaryColl).add(primaryDoc);
  logger.info('generateComparison: created', primaryColl, primaryRef.id, slug);

  const out = { success: true, slug, id: primaryRef.id };
  const indexNowUrls = [];
  if (publish) {
    indexNowUrls.push(language === 'he' ? `${SITE_ORIGIN}/he/compare/${slug}` : `${SITE_ORIGIN}/compare/${slug}`);
    indexNowUrls.push(language === 'he' ? `${SITE_ORIGIN}/he/compare` : `${SITE_ORIGIN}/compare`);
  }

  // Optionally also generate Hebrew mirror when primary was EN
  if (alsoGenerateHebrew && language !== 'he') {
    try {
      const existingHe = await db.collection('he_comparisons').where('slug', '==', slug).limit(1).get();
      if (existingHe.empty) {
        const he = await generateComparisonDoc(itemA, itemB, category, 'he');
        const heDoc = {
          slug,
          itemA: String(itemA).trim(),
          itemB: String(itemB).trim(),
          category: String(category || 'ai').trim(),
          language: 'he',
          ...he,
          featuredImage: imageUrl,
          imageAltText,
          published: !!publish,
          sourceComparisonId: primaryRef.id,
          sourceSlug: slug,
          createdAt: now,
          updatedAt: now,
        };
        const heRef = await db.collection('he_comparisons').add(heDoc);
        await primaryRef.update({ heComparisonId: heRef.id, heSlug: slug, updatedAt: now });
        out.heId = heRef.id;
        out.heSlug = slug;
        if (publish) {
          indexNowUrls.push(`${SITE_ORIGIN}/he/compare/${slug}`);
          indexNowUrls.push(`${SITE_ORIGIN}/he/compare`);
        }
        logger.info('generateComparison: created he_comparisons', heRef.id, slug);
      } else {
        out.heId = existingHe.docs[0].id;
        out.heSlug = slug;
      }
    } catch (e) {
      logger.warn('generateComparison: Hebrew mirror failed', e.message);
      out.hebrewError = e.message;
    }
  }

  if (indexNowUrls.length > 0) {
    submitUrlsToIndexNow(indexNowUrls).catch((err) => {
      logger.warn('generateComparison: IndexNow ping failed', err.message);
    });
  }

  return out;
}

exports.createComparisonInternal = createComparisonInternal;
exports.makeComparisonSlug = makeComparisonSlug;

/**
 * generateComparison — Admin callable. Creates one comparison doc in Firestore.
 */
exports.generateComparison = onCall({
  secrets: ['GEMINI_API_KEY', 'UNSPLASH_ACCESS_KEY', 'PEXELS_API_KEY'],
  region: 'us-central1',
  timeoutSeconds: 300,
  memory: '1GiB',
}, async (request) => {
  if (!request.auth || request.auth.token.admin !== true) {
    throw new HttpsError('permission-denied', 'Admin required');
  }
  return createComparisonInternal(request.data || {}, request.auth.uid);
});

/**
 * bulkCreateComparisonsInternal — Processes an array of pairs sequentially.
 */
async function bulkCreateComparisonsInternal({ pairs, language = 'en', alsoGenerateHebrew = true, generateImage = true } = {}, callerUid = 'admin') {
  if (!Array.isArray(pairs) || pairs.length === 0) {
    throw new HttpsError('invalid-argument', 'pairs[] is required');
  }
  const results = [];
  for (const p of pairs.slice(0, 20)) {
    if (!p || !p.itemA || !p.itemB) {
      results.push({ ok: false, error: 'missing itemA/itemB' });
      continue;
    }
    try {
      const r = await createComparisonInternal(
        { ...p, language, alsoGenerateHebrew, generateImage, publish: true },
        callerUid
      );
      results.push({ ok: true, ...r });
    } catch (e) {
      results.push({ ok: false, itemA: p.itemA, itemB: p.itemB, slug: makeComparisonSlug(p.itemA, p.itemB), error: e.message });
      logger.warn('bulkGenerateComparisons failure', p.itemA, p.itemB, e.message);
    }
  }
  return { success: true, results };
}

exports.bulkCreateComparisonsInternal = bulkCreateComparisonsInternal;

/**
 * bulkGenerateComparisons — Admin callable. Processes an array of pairs.
 */
exports.bulkGenerateComparisons = onCall({
  secrets: ['GEMINI_API_KEY', 'UNSPLASH_ACCESS_KEY', 'PEXELS_API_KEY'],
  region: 'us-central1',
  timeoutSeconds: 540,
  memory: '1GiB',
}, async (request) => {
  if (!request.auth || request.auth.token.admin !== true) {
    throw new HttpsError('permission-denied', 'Admin required');
  }
  return bulkCreateComparisonsInternal(request.data || {}, request.auth.uid);
});
