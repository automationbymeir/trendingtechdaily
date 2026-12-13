// functions/services/llmPricingCatalog.js
// Single source of truth for December 2026 LLM API token pricing, prompt caching discounts,
// Batch API pricing, context windows, and Hebrew BPE/SentencePiece token overhead multipliers.

'use strict';

const USD_TO_ILS = 3.65;
const CATALOG_LAST_UPDATED = '2026-12-14';

const LLM_PRICING_MODELS = [
  {
    slug: 'claude-opus-5-5',
    name: 'Claude Opus 5.5',
    provider: 'Anthropic',
    tier: 'flagship',
    inputPer1M: 4.00,
    outputPer1M: 20.00,
    cachedInputPer1M: 0.20,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 2.10,
    speedTps: 62,
    bestFor_en: 'Hardest multi-repo software architecture, autonomous agent swarms & #1 Hebrew prose',
    bestFor_he: 'ארכיטקטורת תוכנה מורכבת, סוכני קוד אוטונומיים וניסוח עריכתי/משפטי עילאי בעברית (חלון 1M)',
  },
  {
    slug: 'claude-sonnet-5-5',
    name: 'Claude Sonnet 5.5',
    provider: 'Anthropic',
    tier: 'frontier',
    inputPer1M: 2.00,
    outputPer1M: 10.00,
    cachedInputPer1M: 0.10,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 2.10,
    speedTps: 105,
    bestFor_en: 'Daily-driver autonomous coding (Cursor / Claude Code), MCP orchestration & RTL UI',
    bestFor_he: 'סוס העבודה המוביל לפיתוח תוכנה יומיומי, הפעלת כלי MCP וכתיבת ממשקי RTL בעברית',
  },
  {
    slug: 'claude-haiku-5-5',
    name: 'Claude Haiku 5.5',
    provider: 'Anthropic',
    tier: 'ultra-budget',
    inputPer1M: 0.10,
    outputPer1M: 0.50,
    cachedInputPer1M: 0.01,
    batchDiscount: 0.5,
    contextWindow: 200000,
    contextLabel: '200K',
    hebrewMultiplier: 2.10,
    speedTps: 215,
    bestFor_en: 'Ultra-low-cost sub-agent workers, real-time customer chat & fast code edits',
    bestFor_he: 'תתי-סוכנים מהירים במיוחד, צ׳אט שירות לקוחות בזמן אמת ועריכות קוד בעלות זניחה',
  },
  {
    slug: 'gemini-4-ultra',
    name: 'Gemini 4 Ultra (Carbon)',
    provider: 'Google',
    tier: 'flagship',
    inputPer1M: 4.00,
    outputPer1M: 20.00,
    cachedInputPer1M: 0.20,
    batchDiscount: 0.5,
    contextWindow: 2000000,
    contextLabel: '2M',
    hebrewMultiplier: 1.78,
    speedTps: 74,
    bestFor_en: 'Deep scientific & multimodal reasoning across massive 2M-token repositories',
    bestFor_he: 'היסק עמוק ומולטי-מודאל על מאגרי קוד ומסמכים עצומים (עד 2M טוקנים) בעברית',
  },
  {
    slug: 'gemini-4-pro',
    name: 'Gemini 4 Pro (Neon)',
    provider: 'Google',
    tier: 'frontier',
    inputPer1M: 3.00,
    outputPer1M: 15.00,
    cachedInputPer1M: 0.15,
    batchDiscount: 0.5,
    contextWindow: 2000000,
    contextLabel: '2M',
    hebrewMultiplier: 1.78,
    speedTps: 112,
    bestFor_en: 'Agentic coding & multi-turn tool use with adjustable thinking effort & 2M context',
    bestFor_he: 'פיתוח תוכנה סוכני, שליטה ברמת החשיבה וטוקנייזר חסכוני במיוחד לעברית',
  },
  {
    slug: 'gemini-4-flash',
    name: 'Gemini 4 Flash (Hydrogen)',
    provider: 'Google',
    tier: 'fast',
    inputPer1M: 1.50,
    outputPer1M: 7.50,
    cachedInputPer1M: 0.075,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 1.78,
    speedTps: 195,
    bestFor_en: 'High-speed Gemini 4 thinking & multimodal extraction in production apps',
    bestFor_he: 'מודל Flash דור-4 מהיר עם יכולות חשיבה ומולטי-מודאל לאפליקציות פרודקשן',
  },
  {
    slug: 'gemini-3-8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google',
    tier: 'fast',
    inputPer1M: 0.75,
    outputPer1M: 3.75,
    cachedInputPer1M: 0.075,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 1.82,
    speedTps: 210,
    bestFor_en: 'High-volume bilingual RAG & agents (intro $0.75/1M rate through Dec 31, 2026)',
    bestFor_he: 'סוכני AI ומערכות RAG בנפח גבוה (בתעריף השקה מוזל עד סוף דצמבר 2026)',
  },
  {
    slug: 'gpt-5-4',
    name: 'GPT-5.4 (Flagship Reasoning)',
    provider: 'OpenAI',
    tier: 'flagship',
    inputPer1M: 2.50,
    outputPer1M: 12.00,
    cachedInputPer1M: 0.25,
    batchDiscount: 0.5,
    contextWindow: 400000,
    contextLabel: '400K',
    hebrewMultiplier: 2.05,
    speedTps: 88,
    bestFor_en: 'Formal math, SWE-bench Pro verification, strict structured outputs & deep reasoning',
    bestFor_he: 'מתמטיקה, אימות אלגוריתמי, SWE-bench Pro ופלט JSON מובנה ברמת אמינות מרבית',
  },
  {
    slug: 'gpt-5',
    name: 'GPT-5',
    provider: 'OpenAI',
    tier: 'frontier',
    inputPer1M: 1.25,
    outputPer1M: 10.00,
    cachedInputPer1M: 0.125,
    batchDiscount: 0.5,
    contextWindow: 400000,
    contextLabel: '400K',
    hebrewMultiplier: 2.05,
    speedTps: 118,
    bestFor_en: 'Balanced flagship enterprise API with 90% cache discount & 128K max output',
    bestFor_he: 'מודל הדגל המאוזן של OpenAI למערכות ארגוניות עם הנחת Cache של 90%',
  },
  {
    slug: 'gpt-5-mini',
    name: 'GPT-5 Mini',
    provider: 'OpenAI',
    tier: 'ultra-budget',
    inputPer1M: 0.25,
    outputPer1M: 2.00,
    cachedInputPer1M: 0.03,
    batchDiscount: 0.5,
    contextWindow: 400000,
    contextLabel: '400K',
    hebrewMultiplier: 2.05,
    speedTps: 190,
    bestFor_en: 'Everyday SaaS features, high-throughput routing & structured JSON extraction',
    bestFor_he: 'פיצ׳רי SaaS יומיומיים, סיווג מהיר וחילוץ נתונים בעלות נמוכה מאוד',
  },
  {
    slug: 'grok-4-5',
    name: 'Grok 4.5',
    provider: 'xAI',
    tier: 'frontier',
    inputPer1M: 2.00,
    outputPer1M: 6.00,
    cachedInputPer1M: 0.30,
    batchDiscount: 0.5,
    contextWindow: 256000,
    contextLabel: '256K',
    hebrewMultiplier: 2.20,
    speedTps: 125,
    bestFor_en: 'Real-time web/X intelligence, competitive output pricing ($6/1M) & STEM coding',
    bestFor_he: 'סינתזת מידע חי בזמן אמת, תמחור פלט אטרקטיבי ($6/1M) והיסק טכני/פיננסי',
  },
  {
    slug: 'deepseek-v4',
    name: 'DeepSeek V4 Pro',
    provider: 'DeepSeek',
    tier: 'open-weights',
    inputPer1M: 0.30,
    outputPer1M: 1.20,
    cachedInputPer1M: 0.02,
    batchDiscount: 0.5,
    contextWindow: 256000,
    contextLabel: '256K',
    hebrewMultiplier: 2.45,
    speedTps: 96,
    bestFor_en: 'Open-weights reasoning & coding leader with ultra-cheap cache hits ($0.02/1M)',
    bestFor_he: 'מוביל הקוד הפתוח בהיסק ומתמטיקה עם עלות API ו-Cache זולה במיוחד',
  },
  {
    slug: 'qwen-4-max',
    name: 'Qwen 4 / 3.8 Max',
    provider: 'Alibaba Qwen (Open)',
    tier: 'open-weights',
    inputPer1M: 0.40,
    outputPer1M: 1.20,
    cachedInputPer1M: 0.08,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 2.15,
    speedTps: 135,
    bestFor_en: '100+ language open-ecosystem coding & tool-calling model with 1M context',
    bestFor_he: 'מודל רב-לשוני חזק לקוד והפעלת כלים (1M הקשר) עם משפחת קוד פתוח ב-Apache 2.0',
  },
  {
    slug: 'llama-4-maverick',
    name: 'Llama 4 Maverick',
    provider: 'Meta (Open)',
    tier: 'open-weights',
    inputPer1M: 0.27,
    outputPer1M: 0.85,
    cachedInputPer1M: 0.10,
    batchDiscount: 0.5,
    contextWindow: 1000000,
    contextLabel: '1M',
    hebrewMultiplier: 2.18,
    speedTps: 215,
    bestFor_en: 'High-speed open-weight MoE inference without single-cloud vendor lock-in',
    bestFor_he: 'ריצה מהירה במיוחד בקוד פתוח (MoE) ללא תלות בספק ענן יחיד',
  },
];

const LEGACY_PRICING_ALIASES = {
  'claude-opus-4-5': 'claude-opus-5-5',
  'claude-opus-5': 'claude-opus-5-5',
  'claude-sonnet-4-5': 'claude-sonnet-5-5',
  'claude-sonnet-5': 'claude-sonnet-5-5',
  'claude-haiku-4-5': 'claude-haiku-5-5',
  'claude-haiku-5': 'claude-haiku-5-5',
  'gemini-3-5-pro': 'gemini-4-pro',
  'gemini-3-5-flash-lite': 'claude-haiku-5-5',
  'gpt-4-1': 'gpt-5',
  'gpt-4-1-mini': 'gpt-5-mini',
  'openai-o3': 'gpt-5-4',
  'grok-4': 'grok-4-5',
  'deepseek-v3-2': 'deepseek-v4',
};

function getModelBySlug(slug) {
  if (!slug) return null;
  const clean = String(slug).toLowerCase().trim();
  const target = LEGACY_PRICING_ALIASES[clean] || clean;
  return LLM_PRICING_MODELS.find((m) => m.slug === target) || null;
}

function estimatePromptTokens(text = '', hebrewMultiplier = 2.05) {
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
