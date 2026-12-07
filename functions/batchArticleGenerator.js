// functions/batchArticleGenerator.js
//
// Collects article topics once per day, submits them as a single Gemini Batch
// job (50% cheaper, async), then processes results when the job completes.
//
// Firestore schema:
//   batchJobs/{jobId}  — one doc per submitted batch
//     { jobName, status, topics[], submittedAt, completedAt, articleCount }

const { logger, db } = require('./config');
const { loadGeminiSDK, getSafetySettings, getSafe, getGeminiSDK } = require('./utils');
const articlesAdmin = require('./admin/articles');
const { resolveEditorialArticleImage } = require('./services/editorialImageService');

const GEMINI_PRIMARY_MODEL = 'gemini-3.8-flash';
const BATCH_JOBS_COLLECTION = 'batchJobs';
const BATCH_SIZE = 24; // one article per hour of the day

function truncateWords(str, maxWords = 10) {
  const words = String(str || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ') + '…';
}

function normalizeTopicEntry(entry, idx = 0) {
  if (entry && typeof entry === 'object') {
    return {
      topic: String(entry.topic || entry.title || `trending technology topic ${idx + 1}`),
      url: String(entry.url || ''),
      publisher: String(entry.publisher || ''),
      author: entry.author ? String(entry.author) : null,
    };
  }
  return {
    topic: String(entry || `trending technology topic ${idx + 1}`),
    url: '',
    publisher: '',
    author: null,
  };
}

function normalizeAnalystTakeaway(raw) {
  const quote = raw && typeof raw === 'object' && typeof raw.quote === 'string'
    ? raw.quote.trim()
    : '';
  if (!quote) return null;
  return {
    author: 'TrendingTech Analyst Desk',
    role: 'Industry Impact Assessment',
    quote,
  };
}

// ---------------------------------------------------------------------------
// Prompt builder — transparent attribution + original analystTakeaway (no fabricated quotes)
// ---------------------------------------------------------------------------
function buildArticlePrompt(topicEntry) {
  const item = normalizeTopicEntry(topicEntry);
  const attributionContext = item.publisher
    ? `\nSource Context: Reported by ${item.publisher}${item.author ? ` (journalist: ${item.author})` : ''}${item.url ? ` (${item.url})` : ''}. Attribute factual reporting transparently to ${item.publisher}${item.author ? ` and ${item.author}` : ''} in your opening paragraph.`
    : '';

  return `Write an original, analytical tech/finance news report about "${item.topic}".${attributionContext}

Requirements:
- Write in an independent, analytical journalistic structure — never copy or closely paraphrase another article 1:1, and write a fresh headline.
- Transparently credit the reporting publication (and journalist if known) for factual reporting.
- Include technical context, architectural nuances, and market implications.
- Seamlessly integrate inline hyperlinks to verifiable primary references (e.g. arXiv papers, official corporate documentation, SEC filings, GitHub repositories) using clean HTML anchor tags: <a href="URL" target="_blank" rel="noopener noreferrer">anchor text</a>.
- NEVER invent, fabricate, or attribute quotes or social media posts to real named executives, researchers, or individuals.
- Generate an original 2-sentence "analystTakeaway" from the TrendingTech Analyst Desk assessing the industry impact.
- Length: 350-600 words.

Output MUST be ONLY a raw JSON object with these exact keys:
{
"title": "string, max 70 chars, original factual headline",
"slug": "string, lowercase, hyphenated, based on title",
"content": "string, rich HTML with <p>, <h3>, <strong> tags and inline <a href='...'> links",
"excerpt": "string, informative summary, max 160 chars",
"tags": ["array", "of", "relevant", "tags"],
"sources": [
  { "title": "string, concise title max 10 words", "url": "string, specific canonical deep URL", "publisher": "string" }
],
"analystTakeaway": {
  "author": "TrendingTech Analyst Desk",
  "role": "Industry Impact Assessment",
  "quote": "string, 2-sentence sharp technical/market implication assessment"
},
"imagePrompt": "string, 4-6 English photography keywords for editorial illustration",
"mentionedCompanies": ["array", "of", "publicly traded company names mentioned (e.g., Apple, Microsoft, NVIDIA)"],
"imageAltText": "string, descriptive alt text for the image"
}

Generate the article now. Output ONLY the JSON object.`;
}

// ---------------------------------------------------------------------------
// Parse the JSON payload from a Gemini batch response part
// ---------------------------------------------------------------------------
function parseArticleJson(rawText) {
  let text = (rawText || '').trim();
  text = text.replace(/```json\s*/g, '').replace(/```/g, '').trim();
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('No JSON object found in response');
  const parsed = JSON.parse(match[0]);
  if (!parsed.title || !parsed.content || !parsed.slug) {
    throw new Error('Missing required fields in parsed JSON');
  }
  return parsed;
}

// ---------------------------------------------------------------------------
// Collect diverse topics for the batch including Cyber Defense, AI, Chips, and Dev
// ---------------------------------------------------------------------------
async function collectTopics(newsApiKey, count) {
  const topics = [];
  const { suggestArticleTopic } = require('./callable/ai');

  const topicPrompts = [
    'Middle East cyber warfare, Iranian hacker groups (MuddyWater, Charming Kitten, Handala), defense tech, drone electronic warfare or satellite GPS jamming',
    'Frontier AI models, autonomous agents, Anthropic, OpenAI, DeepSeek, Gemini, LLM software engineering',
    'Semiconductor chip industry, NVIDIA Blackwell GPUs, TSMC fabrication, quantum computing, AI compute clusters',
    'Global cybersecurity incidents, infrastructure hacking, critical data encryption, enterprise security',
    'Tech market financial movements, Wall Street tech stocks, AI venture capital, major acquisitions'
  ];

  for (let i = 0; i < count; i++) {
    const selectedPrompt = topicPrompts[i % topicPrompts.length];

    try {
      if (i % 2 === 0) {
        const suggestion = await suggestArticleTopic({
          auth: { uid: 'batch-scheduler' },
          data: { prompt: selectedPrompt },
        });
        if (suggestion && suggestion.topic) {
          topics.push({ topic: suggestion.topic, url: '', publisher: '', author: null });
          continue;
        }
      }
    } catch (err) {
      logger.warn('collectTopics: Grok suggestion failed, falling back to NewsAPI', err.message);
    }

    // Fallback: NewsAPI headline with query rotation and preserved source attribution
    try {
      const fetch = require('node-fetch');
      const isCyber = i % 3 === 0;
      const queryParam = isCyber ? 'q=cyber+OR+iran+OR+defense' : 'category=technology';
      const res = await fetch(
        `https://newsapi.org/v2/top-headlines?${queryParam}&language=en&pageSize=5&apiKey=${newsApiKey}`
      );
      const data = await res.json();
      const article = data?.articles?.[i % (data.articles?.length || 1)];
      if (article && article.title) {
        topics.push({
          topic: article.title,
          url: article.url || '',
          publisher: (article.source && article.source.name) ? article.source.name : 'NewsAPI',
          author: article.author || null,
        });
      } else {
        topics.push({ topic: `latest technology news ${i}`, url: '', publisher: '', author: null });
      }
    } catch (err) {
      logger.error('collectTopics: NewsAPI fallback failed', err.message);
      topics.push({ topic: `trending technology topic ${i + 1}`, url: '', publisher: '', author: null });
    }
  }

  return topics;
}

// ---------------------------------------------------------------------------
// Submit a batch job to Gemini
// ---------------------------------------------------------------------------
async function submitDailyArticleBatch(newsApiKey) {
  logger.info('submitDailyArticleBatch: starting');

  const sdkLoaded = await loadGeminiSDK();
  const { GoogleGenAI } = getGeminiSDK();
  if (!sdkLoaded || !GoogleGenAI) {
    throw new Error('Gemini SDK failed to load');
  }

  const genAI = new GoogleGenAI({
    project: process.env.GCLOUD_PROJECT || 'automationbymeir',
    location: process.env.GCLOUD_LOCATION || 'us-central1',
  });

  const topics = await collectTopics(newsApiKey, BATCH_SIZE);
  logger.info(`submitDailyArticleBatch: collected ${topics.length} topics`);

  // Build inline batch requests — one per topic
  const inlineRequests = topics.map((topicEntry, idx) => ({
    key: `article-${idx}`,
    request: {
      model: `models/${GEMINI_PRIMARY_MODEL}`,
      contents: [{ role: 'user', parts: [{ text: buildArticlePrompt(topicEntry) }] }],
      safetySettings: getSafetySettings(),
    },
  }));

  const batchJob = await genAI.batches.create({
    model: `models/${GEMINI_PRIMARY_MODEL}`,
    src: inlineRequests,
    config: { displayName: `trendingtechdaily-daily-${new Date().toISOString().slice(0, 10)}` },
  });

  logger.info(`submitDailyArticleBatch: job submitted — ${batchJob.name}`);

  // Persist the job to Firestore so the processor can pick it up later
  await db.collection(BATCH_JOBS_COLLECTION).add({
    jobName: batchJob.name,
    status: 'pending',
    topics,
    submittedAt: new Date(),
    articleCount: topics.length,
  });

  return { jobName: batchJob.name, topicCount: topics.length };
}

// ---------------------------------------------------------------------------
// Process all pending batch jobs — called on a schedule
// ---------------------------------------------------------------------------
async function processPendingBatches(unsplashKey) {
  const snap = await db.collection(BATCH_JOBS_COLLECTION)
    .where('status', '==', 'pending')
    .get();

  if (snap.empty) {
    logger.info('processPendingBatches: no pending jobs');
    return { processed: 0 };
  }

  const sdkLoaded = await loadGeminiSDK();
  const { GoogleGenAI } = getGeminiSDK();
  if (!sdkLoaded || !GoogleGenAI) {
    throw new Error('Gemini SDK failed to load');
  }

  const genAI = new GoogleGenAI({
    project: process.env.GCLOUD_PROJECT || 'automationbymeir',
    location: process.env.GCLOUD_LOCATION || 'us-central1',
  });

  let totalArticlesCreated = 0;

  for (const doc of snap.docs) {
    const jobData = doc.data();
    logger.info(`processPendingBatches: checking job ${jobData.jobName}`);

    let batchJob;
    try {
      batchJob = await genAI.batches.get({ name: jobData.jobName });
    } catch (err) {
      logger.error(`processPendingBatches: failed to fetch job ${jobData.jobName}`, err.message);
      continue;
    }

    const state = batchJob.state;

    if (state === 'JOB_STATE_SUCCEEDED') {
      logger.info(`processPendingBatches: job ${jobData.jobName} succeeded, processing results`);
      const created = await _createArticlesFromBatchResults(batchJob, jobData.topics || [], unsplashKey);
      await doc.ref.update({ status: 'completed', completedAt: new Date(), articlesCreated: created });
      totalArticlesCreated += created;

    } else if (state === 'JOB_STATE_FAILED' || state === 'JOB_STATE_CANCELLED' || state === 'JOB_STATE_EXPIRED') {
      logger.error(`processPendingBatches: job ${jobData.jobName} ended with state ${state}`);
      await doc.ref.update({ status: 'failed', failedAt: new Date(), finalState: state });

    } else {
      // Still running — leave as pending
      logger.info(`processPendingBatches: job ${jobData.jobName} is ${state}, skipping`);
    }
  }

  logger.info(`processPendingBatches: created ${totalArticlesCreated} articles total`);
  return { processed: totalArticlesCreated };
}

// ---------------------------------------------------------------------------
// Turn batch results into Firestore articles
// ---------------------------------------------------------------------------
async function _createArticlesFromBatchResults(batchJob, topics, unsplashKey) {
  const responses = batchJob.dest?.inlinedResponses || [];
  let created = 0;

  for (const item of responses) {
    const idx = parseInt((item.key || '').replace('article-', ''), 10);
    const topicEntry = normalizeTopicEntry(topics[idx], idx);

    try {
      const rawText =
        item.response?.candidates?.[0]?.content?.parts?.[0]?.text || '';

      const parsed = parseArticleJson(rawText);

      // Resolve licensed editorial image + Unsplash photographer attribution
      let featuredImage = '';
      let imageAltText = parsed.imageAltText || parsed.title;
      let imageProvider = '';
      let imageCreditName = '';
      let imageCreditUrl = '';
      try {
        const img = await resolveEditorialArticleImage({
          topic: parsed.title,
          imagePrompt: parsed.imagePrompt,
          category: 'news',
          tags: parsed.tags || []
        }, unsplashKey);
        if (img?.imageUrl) {
          featuredImage = img.imageUrl;
          imageAltText = img.altText || imageAltText;
          imageProvider = img.imageProvider || 'unsplash';
          imageCreditName = img.imageCreditName || 'Unsplash Editorial';
          imageCreditUrl = img.imageCreditUrl || 'https://unsplash.com/?utm_source=trendingtechdaily&utm_medium=referral';
        }
      } catch (e) {
        logger.warn(`Image resolution note for "${parsed.title}"`, e.message);
      }

      const sources = [];
      if (topicEntry.url) {
        sources.push({
          title: truncateWords(topicEntry.topic, 10),
          url: topicEntry.url,
          publisher: topicEntry.publisher || 'Source',
          author: topicEntry.author || null,
        });
      }
      if (Array.isArray(parsed.sources)) {
        for (const s of parsed.sources) {
          if (s && s.url && s.url !== topicEntry.url) {
            sources.push({
              title: truncateWords(s.title || s.publisher || 'Reference', 10),
              url: s.url,
              publisher: s.publisher || '',
              author: s.author || null,
            });
          }
        }
      }

      const wordCount = (parsed.content || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
      const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 225));

      await articlesAdmin.createArticle({
        title: parsed.title,
        slug: parsed.slug,
        excerpt: getSafe(() => parsed.excerpt),
        category: 'news',
        tags: getSafe(() => parsed.tags, []),
        sources,
        sourceUrl: topicEntry.url || (sources[0] && sources[0].url) || '',
        socialMentions: [],
        analystTakeaway: normalizeAnalystTakeaway(parsed.analystTakeaway),
        aiAssisted: true,
        featuredImage,
        imageAltText,
        imageProvider,
        imageCreditName,
        imageCreditUrl,
        content: parsed.content,
        published: true,
        readingTimeMinutes,
        source: 'batch',
      });

      logger.info(`Created batch article with attribution: "${parsed.title}"`);
      created++;
    } catch (err) {
      logger.error(`Failed to create article for topic "${topicEntry.topic}"`, err.message);
    }
  }

  return created;
}

module.exports = { submitDailyArticleBatch, processPendingBatches };
