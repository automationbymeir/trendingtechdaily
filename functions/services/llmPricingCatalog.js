// functions/services/llmPricingCatalog.js
// Single source of truth for LLM API token pricing, prompt caching discounts,
// Batch API pricing, context windows, and Hebrew BPE/SentencePiece token overhead multipliers.

const USD_TO_ILS = 3.65;
const CATALOG_LAST_UPDATED = '2026-12-13';

const LLM_PRICING_MODELS = [
  {
    slug: 'gemini-3-8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google',
    tier: 'fast',
    inputPer1M: 0.15,
    outputPer1M: 0.60,
    cachedInputPer1M: 0.0375,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 1.85,
    speedTps: 185,
    bestFor_en: 'High-volume production agents, bilingual EN/HE apps, multimodal extraction',
    bestFor_he: 'סוכני AI בקנה מידה רחב, אפליקציות בעברית, עיבוד מסמכים ומולטי-מודאל',
  },
  {
    slug: 'gemini-3-5-flash-lite',
    name: 'Gemini 3.5 Flash-Lite',
    provider: 'Google',
    tier: 'ultra-budget',
    inputPer1M: 0.075,
    outputPer1M: 0.30,
    cachedInputPer1M: 0.0188,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 1.85,
    speedTps: 240,
    bestFor_en: 'Classification, routing, massive data pipelines at ultra-low cost',
    bestFor_he: 'סיווג טקסטים, ניתוב בקשות ועיבוד מאגרי מידע בעלות מזערית',
  },
  {
    slug: 'gemini-3-5-pro',
    name: 'Gemini 3.5 Pro',
    provider: 'Google',
    tier: 'frontier',
    inputPer1M: 1.25,
    outputPer1M: 10.00,
    cachedInputPer1M: 0.31,
    batchDiscount: 0.5,
    contextWindow: 2000000,
    contextLabel: '2M',
    hebrewMultiplier: 1.85,
    speedTps: 85,
    bestFor_en: 'Whole-repo code analysis, 2M-token RAG replacements, complex reasoning',
    bestFor_he: 'ניתוח מאגרי קוד שלמים, מסמכים ארוכים (עד 2M טוקנים) והיסק מורכב',
  },
  {
    slug: 'claude-sonnet-4-5',
    name: 'Claude Sonnet 4.5',
    provider: 'Anthropic',
    tier: 'frontier',
    inputPer1M: 3.00,
    outputPer1M: 15.00,
    cachedInputPer1M: 0.30,
    batchDiscount: 0.5,
    contextWindow: 200000,
    contextLabel: '200K',
    hebrewMultiplier: 2.35,
    speedTps: 78,
    bestFor_en: 'Autonomous software engineering, agentic tool calling, nuanced Hebrew prose',
    bestFor_he: 'פיתוח תוכנה וסוכני קוד (Cursor / Claude Code), כתיבה עריכתית איכותית בעברית',
  },
  {
    slug: 'claude-opus-4-5',
    name: 'Claude Opus 4.5',
    provider: 'Anthropic',
    tier: 'flagship',
    inputPer1M: 5.00,
    outputPer1M: 25.00,
    cachedInputPer1M: 0.50,
    batchDiscount: 0.5,
    contextWindow: 200000,
    contextLabel: '200K',
    hebrewMultiplier: 2.35,
    speedTps: 48,
    bestFor_en: 'Hardest architectural debugging, multi-step research & autonomous swarms',
    bestFor_he: 'ארכיטקטורת תוכנה מורכבת, דיבאגינג עמוק ומחקר רב-שלבי',
  },
  {
    slug: 'claude-haiku-4-5',
    name: 'Claude Haiku 4.5',
    provider: 'Anthropic',
    tier: 'fast',
    inputPer1M: 1.00,
    outputPer1M: 5.00,
    cachedInputPer1M: 0.10,
    batchDiscount: 0.5,
    contextWindow: 200000,
    contextLabel: '200K',
    hebrewMultiplier: 2.35,
    speedTps: 150,
    bestFor_en: 'Sub-agent workers, fast code autocomplete, real-time chat moderation',
    bestFor_he: 'תתי-סוכנים מהירים, מענה בזמן אמת בצ׳אט ושירות לקוחות',
  },
  {
    slug: 'gpt-4-1',
    name: 'GPT-4.1',
    provider: 'OpenAI',
    tier: 'frontier',
    inputPer1M: 2.00,
    outputPer1M: 8.00,
    cachedInputPer1M: 0.50,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 2.15,
    speedTps: 92,
    bestFor_en: 'Structured JSON outputs, 1M context instruction following, enterprise apps',
    bestFor_he: 'פלט JSON מובנה, מעקב מדויק אחר הוראות ואפליקציות ארגוניות',
  },
  {
    slug: 'gpt-4-1-mini',
    name: 'GPT-4.1 mini',
    provider: 'OpenAI',
    tier: 'fast',
    inputPer1M: 0.40,
    outputPer1M: 1.60,
    cachedInputPer1M: 0.10,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 2.15,
    speedTps: 165,
    bestFor_en: 'Balanced everyday SaaS features, customer support & RAG summarization',
    bestFor_he: 'מוצרי SaaS יומיומיים, בוטים לשירות לקוחות וסיכום מסמכים',
  },
  {
    slug: 'openai-o3',
    name: 'OpenAI o3 (Reasoning)',
    provider: 'OpenAI',
    tier: 'reasoning',
    inputPer1M: 2.00,
    outputPer1M: 8.00,
    cachedInputPer1M: 0.50,
    batchDiscount: 0.5,
    contextWindow: 200000,
    contextLabel: '200K',
    hebrewMultiplier: 2.15,
    speedTps: 65,
    bestFor_en: 'Formal math, algorithm design, scientific proofs & deep verification',
    bestFor_he: 'מתמטיקה, תכנון אלגוריתמים, לוגיקה והוכחות מורכבות',
  },
  {
    slug: 'deepseek-v3-2',
    name: 'DeepSeek V3.2 / R1',
    provider: 'DeepSeek',
    tier: 'open-weights',
    inputPer1M: 0.28,
    outputPer1M: 1.10,
    cachedInputPer1M: 0.07,
    batchDiscount: 0.5,
    contextWindow: 128000,
    contextLabel: '128K',
    hebrewMultiplier: 2.65,
    speedTps: 72,
    bestFor_en: 'Low-cost coding & math API or self-hosted open-weights deployment',
    bestFor_he: 'חישובי קוד ומתמטיקה בעלות נמוכה או פריסה עצמית בקוד פתוח',
  },
  {
    slug: 'grok-4',
    name: 'Grok 4',
    provider: 'xAI',
    tier: 'frontier',
    inputPer1M: 3.00,
    outputPer1M: 15.00,
    cachedInputPer1M: 0.75,
    batchDiscount: 0.5,
    contextWindow: 256000,
    contextLabel: '256K',
    hebrewMultiplier: 2.30,
    speedTps: 95,
    bestFor_en: 'Real-time web/social synthesis, financial & technical reasoning',
    bestFor_he: 'מחקר חי ברשת, ניתוח מגמות בזמן אמת והיסק טכני',
  },
  {
    slug: 'llama-4-maverick',
    name: 'Llama 4 Maverick',
    provider: 'Meta (Open)',
    tier: 'open-weights',
    inputPer1M: 0.27,
    outputPer1M: 0.85,
    cachedInputPer1M: 0.14,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 2.20,
    speedTps: 210,
    bestFor_en: 'High-speed open-weight MoE inference without vendor lock-in',
    bestFor_he: 'ריצה מהירה במיוחד בקוד פתוח ללא תלות בספק ענן יחיד',
  },
];

function getModelBySlug(slug) {
  if (!slug) return null;
  const clean = String(slug).toLowerCase().trim();
  return LLM_PRICING_MODELS.find((m) => m.slug === clean) || null;
}

/**
 * Estimates BPE/SentencePiece token count for arbitrary English, Hebrew, or mixed code/text.
 */
function estimatePromptTokens(text = '', hebrewMultiplier = 2.15) {
  const str = String(text || '');
  if (!str.trim()) {
    return {
      chars: 0,
      words: 0,
      hebrewChars: 0,
      hebrewRatio: 0,
      englishBaselineTokens: 0,
      estimatedTokens: 0,
      hebrewOverheadPct: 0,
    };
  }
  const chars = str.length;
  const words = str.trim().split(/\s+/).filter(Boolean).length;
  const hebrewMatches = str.match(/[\u0590-\u05FF]/g) || [];
  const hebrewChars = hebrewMatches.length;
  const nonSpaceChars = str.replace(/\s+/g, '').length || 1;
  const hebrewRatio = Math.min(1, hebrewChars / nonSpaceChars);

  // English BPE averages ~1.33 tokens/word (~4 chars/token).
  // Hebrew words are morphologically denser (prefixes ב/ה/ו/כ/ל/מ/ש) and take ~1.85x-2.65x more subword tokens.
  const latinPartChars = Math.max(0, chars - hebrewChars);
  const latinTokens = latinPartChars / 4.0;
  const hebrewBaseTokens = (hebrewChars / 4.2) * hebrewMultiplier;
  const estimatedTokens = Math.max(1, Math.round(latinTokens + hebrewBaseTokens));
  const englishBaselineTokens = Math.max(1, Math.round(words * 1.35));
  const hebrewOverheadPct = hebrewChars > 5 && estimatedTokens > englishBaselineTokens
    ? Math.round(((estimatedTokens - englishBaselineTokens) / englishBaselineTokens) * 100)
    : 0;

  return {
    chars,
    words,
    hebrewChars,
    hebrewRatio: Number(hebrewRatio.toFixed(2)),
    englishBaselineTokens,
    estimatedTokens,
    hebrewOverheadPct,
  };
}

/**
 * Computes monthly and per-request API costs across all (or one) models.
 */
function calculateLlmApiCosts({
  requestsPerDay = 1000,
  inputTokensPerReq = 2000,
  outputTokensPerReq = 600,
  cacheHitRatio = 0.3,
  useBatchApi = false,
  isHebrewText = false,
  modelSlug = '',
} = {}) {
  const reqsDay = Math.max(1, Number(requestsPerDay) || 1000);
  const baseIn = Math.max(1, Number(inputTokensPerReq) || 2000);
  const baseOut = Math.max(0, Number(outputTokensPerReq) || 600);
  const cacheRatio = Math.max(0, Math.min(0.95, Number(cacheHitRatio) || 0));
  const monthlyReqs = reqsDay * 30;

  const list = modelSlug && getModelBySlug(modelSlug)
    ? [getModelBySlug(modelSlug)]
    : LLM_PRICING_MODELS;

  const breakdown = list.map((m) => {
    // If input was specified as English-equivalent words/tokens and user toggles Hebrew overhead simulation,
    // scale by (m.hebrewMultiplier / 1.85) relative to multilingual baseline or full multiplier
    const langScale = isHebrewText ? (m.hebrewMultiplier / 1.35) : 1;
    const effIn = Math.round(baseIn * langScale);
    const effOut = Math.round(baseOut * langScale);

    const uncachedIn = effIn * (1 - cacheRatio);
    const cachedIn = effIn * cacheRatio;

    const batchFactor = useBatchApi ? (1 - (m.batchDiscount || 0)) : 1;
    const costPerReqUsd =
      ((uncachedIn / 1e6) * m.inputPer1M * batchFactor) +
      ((cachedIn / 1e6) * m.cachedInputPer1M) +
      ((effOut / 1e6) * m.outputPer1M * batchFactor);

    const monthlyUsd = costPerReqUsd * monthlyReqs;
    const monthlyIls = monthlyUsd * USD_TO_ILS;

    return {
      slug: m.slug,
      name: m.name,
      provider: m.provider,
      tier: m.tier,
      contextLabel: m.contextLabel,
      inputPer1M: m.inputPer1M,
      outputPer1M: m.outputPer1M,
      cachedInputPer1M: m.cachedInputPer1M,
      hebrewMultiplier: m.hebrewMultiplier,
      effectiveInputTokens: effIn,
      effectiveOutputTokens: effOut,
      costPer1kRequestsUsd: Number((costPerReqUsd * 1000).toFixed(4)),
      monthlyUsd: Number(monthlyUsd.toFixed(2)),
      monthlyIls: Number(monthlyIls.toFixed(2)),
      bestFor_en: m.bestFor_en,
      bestFor_he: m.bestFor_he,
    };
  }).sort((a, b) => a.monthlyUsd - b.monthlyUsd);

  return {
    updatedAt: CATALOG_LAST_UPDATED,
    usdToIlsRate: USD_TO_ILS,
    assumptions: {
      requestsPerDay: reqsDay,
      monthlyRequests: monthlyReqs,
      inputTokensPerReq: baseIn,
      outputTokensPerReq: baseOut,
      cacheHitRatio: cacheRatio,
      useBatchApi: !!useBatchApi,
      isHebrewText: !!isHebrewText,
    },
    cheapestModel: breakdown[0] || null,
    models: breakdown,
  };
}

module.exports = {
  USD_TO_ILS,
  CATALOG_LAST_UPDATED,
  LLM_PRICING_MODELS,
  getModelBySlug,
  estimatePromptTokens,
  calculateLlmApiCosts,
};
