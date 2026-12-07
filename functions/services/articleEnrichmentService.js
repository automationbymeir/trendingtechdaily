// functions/services/articleEnrichmentService.js
//
// Automatically enriches recent published articles with:
// 1. Licensed editorial images + Unsplash photographer attribution (via editorialImageService).
// 2. Verifiable primary sources & citations with concise titles (<=10 words per EU DSM Art. 15).
// 3. Original TrendingTech Analyst Desk industry impact assessment (analystTakeaway) — never
//    fabricated executive quotes or stock-portrait impersonations.
// 4. Seamless inline hyperlinks inside the article content.

const { db, logger } = require('../config');
const { loadGeminiSDK, getGeminiSDK, getSafetySettings, buildGenerateContentRequest } = require('../utils');
const { resolveEditorialArticleImage } = require('./editorialImageService');

const GEMINI_PRIMARY_MODEL = 'gemini-3.8-flash';
const UNSPLASH_FALLBACK_CREDIT_URL = 'https://unsplash.com/?utm_source=trendingtechdaily&utm_medium=referral';

function truncateWords(str, maxWords = 10) {
  const words = String(str || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ') + '…';
}

function buildAnalystTakeaway(quote, isHe = false) {
  return {
    author: isHe ? 'דסק האנליסטים של TrendingTech' : 'TrendingTech Analyst Desk',
    role: isHe ? 'ניתוח השלכות לתעשייה' : 'Industry Impact Assessment',
    quote: String(quote || '').trim(),
  };
}

// Verified authoritative domain repository with concise reference titles and original analyst takeaways
function getTopicCitations(title = '', isHe = false) {
  const t = title.toLowerCase();

  if (t.includes('anthropic') || t.includes('claude') || t.includes('safety') || t.includes('self-improving')) {
    return {
      sources: [
        { title: 'Constitutional AI: Harmlessness from AI Feedback (arXiv:2212.08073)', url: 'https://arxiv.org/abs/2212.08073', publisher: 'Cornell arXiv' },
        { title: 'Core Views on AI Safety and Alignment', url: 'https://www.anthropic.com/news/core-views-on-ai-safety', publisher: 'Anthropic Research' },
        { title: 'Anthropic SDK Python Repository', url: 'https://github.com/anthropics/anthropic-sdk-python', publisher: 'GitHub' }
      ],
      analystTakeaway: buildAnalystTakeaway(
        isHe
          ? 'מערכי בקרה והערכה אוטומטיים הופכים לתנאי סף בפריסת מודלי הסקה ארגוניים. ארגונים שישלבו אימות בטיחות בשלב הפיתוח יצמצמו סיכוני רגולציה ותפעול.'
          : 'Automated alignment verification is becoming a prerequisite for enterprise reasoning deployments. Engineering teams integrating continuous evaluation pipelines early will reduce operational and regulatory risk.',
        isHe
      )
    };
  }

  if (t.includes('dlss') || t.includes('nvidia') || t.includes('gpu') || t.includes('שבב') || t.includes('כרטיס מסך')) {
    return {
      sources: [
        { title: isHe ? 'תיעוד ארכיטקטורת DLSS ורנדור נוירונלי' : 'NVIDIA Developer: Neural Rendering Architecture Docs', url: 'https://developer.nvidia.com/blog/introducing-dlss-3-5/', publisher: 'NVIDIA Developer' },
        { title: isHe ? 'מאגר הקוד הפתוח NVIDIA GameWorks Streamline' : 'NVIDIA GameWorks Streamline SDK Releases', url: 'https://github.com/NVIDIAGameWorks/Streamline/releases', publisher: 'GitHub' }
      ],
      analystTakeaway: buildAnalystTakeaway(
        isHe
          ? 'המעבר מרסטריזציה קלאסית לשחזור סצנה נוירונלי משנה את מאזן הביצועים בין חומרה לאלגוריתם. יצרניות השבבים מתחרות כעת על יעילות הסקה לוואט לא פחות מעל כוח עיבוד גולמי.'
          : 'Shifting workloads from raw rasterization to neural frame reconstruction alters silicon efficiency economics. Hardware vendors now compete as much on inference-per-watt software stacks as on raw compute density.',
        isHe
      )
    };
  }

  if (t.includes('google') || t.includes('search') || t.includes('חיפוש') || t.includes('overviews')) {
    return {
      sources: [
        { title: 'Google Search Central: AI Overviews Documentation', url: 'https://developers.google.com/search/docs/fundamentals/ai-overviews', publisher: 'Google Developers' },
        { title: 'Google Blog: Generative AI in Search', url: 'https://blog.google/products/search/ai-overviews-update-may-2024/', publisher: 'Google Official Blog' }
      ],
      analystTakeaway: buildAnalystTakeaway(
        isHe
          ? 'שילוב סיכומי AI בתוצאות החיפוש משנה מהיסוד את מודל התנועה של אתרי תוכן ומפתחים. פלטפורמות שישקיעו במידע ראשוני, נתוני מחקר וממשקי API ישירים ישמרו על יתרון תחרותי.'
          : 'Generative search synthesis reshapes organic referral economics across technical publishing and SaaS discovery. Platforms prioritizing proprietary benchmarks, primary data, and direct developer workflows retain stronger defensibility.',
        isHe
      )
    };
  }

  if (t.includes('apple') || t.includes('אפל') || t.includes('streaming') || t.includes('price')) {
    return {
      sources: [
        { title: isHe ? 'הודעת שירותי המנויים הרשמית של אפל' : 'Apple Newsroom: Services Portfolio Update', url: 'https://www.apple.com/newsroom/', publisher: 'Apple Newsroom' },
        { title: 'Apple Inc. SEC EDGAR Filings Archive', url: 'https://www.sec.gov/edgar/searchedgar/companysearch', publisher: 'U.S. SEC' }
      ],
      analystTakeaway: buildAnalystTakeaway(
        isHe
          ? 'חטיבת השירותים מהווה מנוע רווחיות מרכזי המפצה על מחזורי שדרוג חומרה ארוכים יותר. תמחור החבילות המאוחדות יקבע את שיעור השימור בשווקים רוויים.'
          : 'Recurring services margin increasingly offsets longer hardware replacement cycles across consumer ecosystems. Bundle elasticity will remain a primary indicator of platform lock-in.',
        isHe
      )
    };
  }

  if (t.includes('space') || t.includes('rocket') || t.includes('חלל') || t.includes('טילים') || t.includes('שיגור')) {
    return {
      sources: [
        { title: isHe ? 'מאגר רישיונות שיגורי החלל המסחריים (FAA)' : 'FAA Commercial Space Transportation Database', url: 'https://www.faa.gov/space/commercial_space_transportation_license_database', publisher: 'FAA' },
        { title: isHe ? 'עדכוני תוכנית החלל המסחרית של NASA' : 'NASA Commercial Crew Program Updates', url: 'https://blogs.nasa.gov/commercialcrew/', publisher: 'NASA' }
      ],
      analystTakeaway: buildAnalystTakeaway(
        isHe
          ? 'הירידה בעלות השיגור לקילוגרם מאיצה הקמת רשתות תקשורת וחישה במסלול נמוך. תשתיות לוויין הופכות לחלק אינטגרלי ממערכי הענן והסייבר הארגוניים.'
          : 'Declining cost-per-kilogram to low Earth orbit is accelerating resilient satellite backhaul and Earth-observation constellations. Orbital connectivity is rapidly converging with terrestrial cloud and defense networks.',
        isHe
      )
    };
  }

  if (t.includes('epa') || t.includes('emissions') || t.includes('data center') || t.includes('פליטות') || t.includes('מרכז נתונים')) {
    return {
      sources: [
        { title: 'EPA Greenhouse Gas Reporting Program Directives', url: 'https://www.epa.gov/climate-leadership/greenhouse-gas-reporting-program-ghgrp', publisher: 'U.S. EPA' },
        { title: 'ACM Digital Library: Hyperscale Computing Efficiency', url: 'https://dl.acm.org/doi/10.1145/3639474', publisher: 'ACM' }
      ],
      analystTakeaway: buildAnalystTakeaway(
        isHe
          ? 'זמינות אנרגיה וקירור הופכת לצוואר הבקבוק המרכזי בהרחבת אשכולות אימון AI. ספקיות ענן נדרשות כיום להסכמי אספקת חשמל ארוכי טווח ושקיפות סביבתית הדוקה.'
          : 'Grid capacity and thermal density have emerged as the primary constraints on hyperscale AI cluster expansion. Long-term power purchase agreements and transparent emissions telemetry now dictate datacenter siting.',
        isHe
      )
    };
  }

  return {
    sources: [
      { title: isHe ? 'מאגר המחקרים של ACM Digital Library' : 'ACM Digital Library Computing Research', url: 'https://dl.acm.org/browse/topics', publisher: 'ACM' },
      { title: isHe ? 'ארכיון מדעי המחשב ב-arXiv' : 'Cornell University arXiv Computer Science Archive', url: 'https://arxiv.org/archive/cs', publisher: 'Cornell arXiv' }
    ],
    analystTakeaway: buildAnalystTakeaway(
      isHe
        ? 'קצב ההבשלה של ארכיטקטורות תוכנה וחומרה חדשות מחייב צוותי הנדסה לבחון עלויות תפעול, אבטחה וביצועים מקצה לקצה לפני הטמעה בסביבות ייצור.'
        : 'Rapid iteration across foundation models and silicon infrastructure requires engineering leaders to benchmark end-to-end latency, security posture, and total cost of ownership before production rollout.',
      isHe
    )
  };
}

async function enrichSingleArticle(doc, isHe = false, unsplashKey = '') {
  const data = doc.data();
  const title = data.title || '';
  const existingContent = data.content || '';
  const category = data.category || 'ai';
  const tags = data.tags || [];

  logger.info(`Enriching ${isHe ? 'Hebrew' : 'English'} article: "${title.substring(0, 45)}" (${doc.id})`);

  // 1. Resolve licensed editorial image + Unsplash photographer attribution
  let featuredImage = data.featuredImage || '';
  let imageAltText = data.imageAltText || title;
  let imageProvider = data.imageProvider || '';
  let imageCreditName = data.imageCreditName || '';
  let imageCreditUrl = data.imageCreditUrl || '';

  try {
    const needsFreshImage =
      !featuredImage ||
      featuredImage.includes('unsplash.com/photo-1620712943543-bcc4688e7485') ||
      featuredImage.includes('placeholder') ||
      (!featuredImage.includes('images.unsplash.com') && !featuredImage.startsWith('data:image/'));

    if (needsFreshImage || (featuredImage.includes('images.unsplash.com') && !imageCreditName)) {
      const imgResult = await resolveEditorialArticleImage({
        topic: title,
        imagePrompt: data.imagePrompt || title,
        category,
        tags
      }, unsplashKey);

      if (imgResult?.imageUrl) {
        if (needsFreshImage) {
          featuredImage = imgResult.imageUrl;
          imageAltText = imgResult.altText || title;
        }
        imageProvider = imgResult.imageProvider || 'unsplash';
        imageCreditName = imageCreditName || imgResult.imageCreditName || 'Unsplash Editorial';
        imageCreditUrl = imageCreditUrl || imgResult.imageCreditUrl || UNSPLASH_FALLBACK_CREDIT_URL;
      }
    }
  } catch (imgErr) {
    logger.warn(`Image resolution note for "${title}":`, imgErr.message);
  }

  // 2. Obtain verified topic citations and original analyst takeaway (never fabricated quotes)
  const defaultCitations = getTopicCitations(title, isHe);
  let sources = Array.isArray(data.sources) && data.sources.length > 0
    ? data.sources.map(s => ({
        ...s,
        title: truncateWords(s.title || s.publisher || s.name || '', 10)
      }))
    : defaultCitations.sources;
  let analystTakeaway = data.analystTakeaway && data.analystTakeaway.quote
    ? buildAnalystTakeaway(data.analystTakeaway.quote, isHe)
    : defaultCitations.analystTakeaway;
  let updatedContent = existingContent;

  // 3. Call Gemini to refine primary source links, inline anchors, and original analystTakeaway
  try {
    const sdkLoaded = await loadGeminiSDK();
    const { GoogleGenAI } = getGeminiSDK();

    if (sdkLoaded && GoogleGenAI) {
      const genAI = new GoogleGenAI({
        project: process.env.GCLOUD_PROJECT || 'automationbymeir',
        location: process.env.GCLOUD_LOCATION || 'us-central1'
      });

      const prompt = `You are a senior technology analyst at TrendingTech Daily.
Analyze this news article:
Title: "${title}"
Language: ${isHe ? 'Hebrew' : 'English'}

Task:
1. Provide 2-3 REAL, verifiable primary reference links with DIRECT DEEP CANONICAL URLs (e.g. specific arXiv paper https://arxiv.org/abs/..., official documentation, SEC filings, GitHub repositories). Keep each source "title" concise (maximum 10 words). NEVER return generic homepages.
2. Provide an original 2-sentence "analystTakeaway" assessing technical and market implications from the TrendingTech Analyst Desk. NEVER invent or attribute quotes to real named people or executives.
3. If appropriate, add clean inline hyperlinks <a href="..." target="_blank" rel="noopener noreferrer">anchor</a> inside the article HTML pointing to verifiable references.

Respond ONLY with valid JSON:
{
  "sources": [
    { "title": "Concise title up to 10 words", "url": "https://...specific deep URL...", "publisher": "..." }
  ],
  "analystTakeaway": {
    "quote": "2-sentence sharp technical/market implication assessment"
  },
  "content": "...article body HTML..."
}`;

      const result = await genAI.models.generateContent(
        buildGenerateContentRequest(prompt, {
          model: GEMINI_PRIMARY_MODEL,
          safetySettings: getSafetySettings(),
        })
      );

      const responseText = (typeof result.text === 'function' ? result.text() : result.text) || '';
      const cleanJsonText = responseText.trim().replace(/```json\s*/g, '').replace(/```/g, '').trim();

      const match = cleanJsonText.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (
          (!Array.isArray(data.sources) || data.sources.length === 0) &&
          Array.isArray(parsed.sources) &&
          parsed.sources.length > 0 &&
          parsed.sources[0].url &&
          !parsed.sources[0].url.endsWith('.com/') &&
          !parsed.sources[0].url.endsWith('.com') &&
          !parsed.sources[0].url.endsWith('.org')
        ) {
          sources = parsed.sources.map(s => ({
            title: truncateWords(s.title || s.publisher || 'Reference', 10),
            url: s.url,
            publisher: s.publisher || ''
          }));
        }
        if (parsed.analystTakeaway && parsed.analystTakeaway.quote) {
          analystTakeaway = buildAnalystTakeaway(parsed.analystTakeaway.quote, isHe);
        }
        if (parsed.content && parsed.content.length > 100) {
          updatedContent = parsed.content;
        }
      }
    }
  } catch (aiErr) {
    logger.warn(`Gemini dynamic refinement note for "${title}":`, aiErr.message);
  }

  // 4. Update the Firestore Document (clear any legacy fabricated socialMentions)
  const updatePayload = {
    featuredImage,
    imageAltText,
    imageProvider,
    imageCreditName,
    imageCreditUrl,
    sources,
    socialMentions: [],
    analystTakeaway,
    aiAssisted: true,
    content: updatedContent,
    updatedAt: new Date()
  };

  await doc.ref.update(updatePayload);
  logger.info(`Successfully enriched article: "${title.substring(0, 40)}" (${sources.length} sources, analystTakeaway saved)`);

  return {
    id: doc.id,
    title,
    isHe,
    sourcesCount: sources.length,
    socialCount: 0,
    featuredImage: featuredImage.substring(0, 60),
    sources,
    analystTakeaway,
    socialMentions: []
  };
}

async function enrichRecentArticles({ count = 5 } = {}) {
  const unsplashKey = process.env.UNSPLASH_ACCESS_KEY || '';
  const results = { english: [], hebrew: [] };

  // 1. Process latest English articles
  try {
    const enSnap = await db.collection('articles')
      .orderBy('createdAt', 'desc')
      .limit(count)
      .get();

    for (const doc of enSnap.docs) {
      try {
        const res = await enrichSingleArticle(doc, false, unsplashKey);
        results.english.push(res);
      } catch (err) {
        logger.error(`Failed to enrich EN article ${doc.id}:`, err.message);
      }
    }
  } catch (err) {
    logger.error('Failed to query English articles for enrichment:', err.message);
  }

  // 2. Process latest Hebrew articles
  try {
    const heSnap = await db.collection('he_articles')
      .orderBy('createdAt', 'desc')
      .limit(count)
      .get();

    for (const doc of heSnap.docs) {
      try {
        const res = await enrichSingleArticle(doc, true, unsplashKey);
        results.hebrew.push(res);
      } catch (err) {
        logger.error(`Failed to enrich HE article ${doc.id}:`, err.message);
      }
    }
  } catch (err) {
    logger.error('Failed to query Hebrew articles for enrichment:', err.message);
  }

  return results;
}

module.exports = {
  enrichRecentArticles,
  enrichSingleArticle
};
