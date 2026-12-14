const { logger, db } = require('./config');
const { loadGeminiSDK, getGeminiSDK, getSafetySettings, createGeminiClient } = require('./utils');
const { generateContentWithRetry } = require('./callable/ai');
const comparisons = require('./callable/comparisons');

async function suggestComparisonPairs() {
  const sdkLoaded = await loadGeminiSDK();
  const { GoogleGenAI } = getGeminiSDK();
  if (!sdkLoaded || !GoogleGenAI) throw new Error('Gemini SDK unavailable');

  const genAI = createGeminiClient();
  const randomizer = Math.floor(Math.random() * 1000000);

  let existingSlugs = [];
  try {
    const snap = await db.collection('comparisons').orderBy('createdAt', 'desc').limit(80).get();
    existingSlugs = snap.docs.map((d) => d.data().slug).filter(Boolean);
  } catch (err) {
    logger.warn('suggestComparisonPairs: could not read existing comparisons:', err.message);
  }

  const prompt = `You are a senior SEO & AI tech editor in December 2026. Suggest 6 high-search-volume, high-intent "X vs Y" tech & AI product comparisons that developers, engineering leaders, and power users actively search on Google and AI answer engines right now.

Focus across active December 2026 categories:
- Frontier LLMs & Reasoning APIs (e.g. Claude Opus 5.5, Claude Sonnet 5.5, Gemini 4 Ultra, Gemini 4 Pro, Gemini 4 Flash, GPT-5.4, GPT-5 Mini, Grok 4.5, DeepSeek V4 Pro)
- Open-Weight & Local Models (e.g. Qwen 4, Gemma 4, Llama 4 Maverick, DeepSeek V4)
- AI Coding IDEs, Agents & Frameworks (e.g. Cursor, Windsurf, Claude Code, Google Antigravity, GitHub Copilot, LangGraph, CrewAI, Cloudflare Agents SDK)
- Developer Infrastructure & Cloud (e.g. Cloudflare Workers, Vercel, Supabase, Firebase Data Connect, Neon Postgres, Turso, Docker, Podman)
- Hardware, GPUs, Laptops & Flagship Silicon (e.g. RTX 5090, RTX 5080, Mac Studio M4 Ultra, MacBook Pro M4 Max, Snapdragon 8 Elite Gen 5, Apple A20 Pro)

DO NOT suggest any comparison that already exists in this slug list:
${existingSlugs.slice(0, 80).join(', ') || '(none)'}

Randomizer seed: ${randomizer}

Return JSON only in exactly this shape:
{
  "pairs": [
    { "itemA": "Product 1", "itemB": "Product 2", "category": "ai" }
  ]
}`;

  const result = await generateContentWithRetry(genAI, prompt, getSafetySettings());
  const text = (typeof result.text === 'function' ? result.text() : result.text) || '';
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Gemini returned no JSON');

  return JSON.parse(match[0]).pairs;
}

async function generateScheduledComparison(pairs) {
  for (const pair of pairs) {
    logger.info(`Trying to generate comparison: ${pair.itemA} vs ${pair.itemB}`);
    try {
      const result = await comparisons.createComparisonInternal(
        {
          itemA: pair.itemA,
          itemB: pair.itemB,
          category: pair.category || 'ai',
          alsoGenerateHebrew: true,
          language: 'en',
          generateImage: true,
          publish: true,
        },
        'scheduler'
      );
      logger.info(`Successfully generated bilingual comparison: ${result.slug}`);
      return result;
    } catch (err) {
      if (err.code === 'already-exists' || String(err.message || '').includes('already exists')) {
        logger.info(`Comparison ${pair.itemA} vs ${pair.itemB} already exists, trying next...`);
        continue;
      }
      logger.error(`Error generating comparison ${pair.itemA} vs ${pair.itemB}:`, err);
    }
  }
  throw new Error('Could not generate any comparison from the suggested pairs.');
}

async function dailyComparisonsCron() {
  logger.info("Scheduled comparisons generation triggered.");
  try {
    const pairs = await suggestComparisonPairs();
    if (!pairs || pairs.length === 0) {
      logger.error("No pairs suggested by Gemini.");
      return;
    }
    await generateScheduledComparison(pairs);
    logger.info("Scheduled comparisons generation completed.");
  } catch (error) {
    logger.error("Error in dailyComparisonsCron:", error);
  }
}

module.exports = { dailyComparisonsCron };
