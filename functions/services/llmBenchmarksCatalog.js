// functions/services/llmBenchmarksCatalog.js
// TrendingTech Daily Live LLM Benchmark & Official "Hebrew & RTL AI Index" Dataset.
// Cross-linked 1:1 by model slug with `llmPricingCatalog.js` so every benchmark card
// links directly to its monthly API token cost simulator.

'use strict';

const BENCHMARKS_LAST_UPDATED = '2026-12-13';

const LLM_BENCHMARKS = [
  {
    slug: 'claude-opus-4-5',
    name: 'Claude Opus 4.5',
    provider: 'Anthropic',
    openWeights: false,
    blendedUsdPer1M: 10.0, // (3*input + 1*output)/4 standardized 3:1 input:output ratio
    speedTps: 48,
    sweBenchPct: 79.4,
    mathGpqaPct: 86.2,
    agentToolPct: 88.5,
    hebrewIndex: 95.4,
    hebrewBreakdown: {
      nuanceLegal: 97,
      rtlUiCoding: 96,
      idiomsEditorial: 96,
      tokenEfficiency: 82,
    },
    verdict_en: '#1 overall in Hebrew editorial prose, RTL CSS architecture, and multi-file agentic refactoring.',
    verdict_he: 'מקום #1 בניסוח עברי טבעי, כתיבת קוד RTL ללא שבירות ופתרון בעיות ארכיטקטורה רב-קובציות.',
  },
  {
    slug: 'claude-sonnet-4-5',
    name: 'Claude Sonnet 4.5',
    provider: 'Anthropic',
    openWeights: false,
    blendedUsdPer1M: 6.0,
    speedTps: 78,
    sweBenchPct: 76.8,
    mathGpqaPct: 82.5,
    agentToolPct: 86.9,
    hebrewIndex: 94.1,
    hebrewBreakdown: {
      nuanceLegal: 95,
      rtlUiCoding: 96,
      idiomsEditorial: 95,
      tokenEfficiency: 82,
    },
    verdict_en: 'Daily-driver champion for software engineering, MCP tool calling, and fluent Hebrew UX copy.',
    verdict_he: 'המודל היומיומי המומלץ ביותר לפיתוח תוכנה, הפעלת כלי MCP וכתיבת מיקרו-קופי ותוכן בעברית.',
  },
  {
    slug: 'gemini-3-5-pro',
    name: 'Gemini 3.5 Pro',
    provider: 'Google',
    openWeights: false,
    blendedUsdPer1M: 3.44,
    speedTps: 85,
    sweBenchPct: 74.2,
    mathGpqaPct: 87.8,
    agentToolPct: 85.1,
    hebrewIndex: 93.6,
    hebrewBreakdown: {
      nuanceLegal: 94,
      rtlUiCoding: 92,
      idiomsEditorial: 93,
      tokenEfficiency: 96,
    },
    verdict_en: 'Best 2M-context Hebrew document & whole-repository analyzer with ultra-efficient SentencePiece Hebrew tokenization.',
    verdict_he: 'מצטיין בניתוח חוזים ומאגרי קוד ענקיים (2M טוקנים) בעברית עם הטוקנייזר החסכוני ביותר בשוק.',
  },
  {
    slug: 'openai-o3',
    name: 'OpenAI o3 (Reasoning)',
    provider: 'OpenAI',
    openWeights: false,
    blendedUsdPer1M: 3.5,
    speedTps: 65,
    sweBenchPct: 75.5,
    mathGpqaPct: 91.4,
    agentToolPct: 84.8,
    hebrewIndex: 90.2,
    hebrewBreakdown: {
      nuanceLegal: 94,
      rtlUiCoding: 90,
      idiomsEditorial: 88,
      tokenEfficiency: 88,
    },
    verdict_en: 'Highest formal math, algorithmic verification, and scientific reasoning accuracy.',
    verdict_he: 'הדיוק הגבוה ביותר במתמטיקה, אלגוריתמיקה, לוגיקה ובדיקת תקפות של קוד ונתונים פיננסיים.',
  },
  {
    slug: 'gpt-4-1',
    name: 'GPT-4.1',
    provider: 'OpenAI',
    openWeights: false,
    blendedUsdPer1M: 3.5,
    speedTps: 92,
    sweBenchPct: 71.0,
    mathGpqaPct: 80.4,
    agentToolPct: 84.2,
    hebrewIndex: 89.8,
    hebrewBreakdown: {
      nuanceLegal: 91,
      rtlUiCoding: 89,
      idiomsEditorial: 90,
      tokenEfficiency: 88,
    },
    verdict_en: 'Rock-solid strict JSON schema adherence and 1M-token enterprise instruction following.',
    verdict_he: 'אמינות גבוהה מאוד בפלט JSON מובנה ומעקב מדויק אחר הנחיות מערכת מורכבות.',
  },
  {
    slug: 'gemini-3-8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google',
    openWeights: false,
    blendedUsdPer1M: 0.26,
    speedTps: 185,
    sweBenchPct: 68.4,
    mathGpqaPct: 78.9,
    agentToolPct: 81.5,
    hebrewIndex: 91.2,
    hebrewBreakdown: {
      nuanceLegal: 90,
      rtlUiCoding: 89,
      idiomsEditorial: 90,
      tokenEfficiency: 96,
    },
    verdict_en: '#1 Pareto Value Leader: near-frontier Hebrew & coding intelligence at 1/20th the cost and 185 tok/s.',
    verdict_he: 'אלוף העלות-תועלת (Pareto #1): עברית מצוינת, 185 טוקנים לשנייה ועלות זניחה לפרודקשן.',
  },
  {
    slug: 'grok-4',
    name: 'Grok 4',
    provider: 'xAI',
    openWeights: false,
    blendedUsdPer1M: 6.0,
    speedTps: 95,
    sweBenchPct: 72.1,
    mathGpqaPct: 85.0,
    agentToolPct: 82.0,
    hebrewIndex: 86.5,
    hebrewBreakdown: {
      nuanceLegal: 87,
      rtlUiCoding: 86,
      idiomsEditorial: 88,
      tokenEfficiency: 84,
    },
    verdict_en: 'Strong real-time synthesis, financial sentiment analysis, and STEM reasoning.',
    verdict_he: 'חזק במחקר חי בזמן אמת, ניתוח סנטימנט בשוק ההון והיסק מדעי/טכני.',
  },
  {
    slug: 'deepseek-v3-2',
    name: 'DeepSeek V3.2 / R1',
    provider: 'DeepSeek',
    openWeights: true,
    blendedUsdPer1M: 0.49,
    speedTps: 72,
    sweBenchPct: 71.8,
    mathGpqaPct: 86.5,
    agentToolPct: 79.4,
    hebrewIndex: 81.4,
    hebrewBreakdown: {
      nuanceLegal: 83,
      rtlUiCoding: 87,
      idiomsEditorial: 79,
      tokenEfficiency: 73,
    },
    verdict_en: 'Top open-weights coding & math powerhouse; slightly higher Hebrew token overhead than Gemini/GPT.',
    verdict_he: 'עוצמת קוד ומתמטיקה מובילה בקוד פתוח; בעברית צורך מעט יותר טוקנים ודורש הגהה קלה בניסוח.',
  },
  {
    slug: 'gpt-4-1-mini',
    name: 'GPT-4.1 mini',
    provider: 'OpenAI',
    openWeights: false,
    blendedUsdPer1M: 0.7,
    speedTps: 165,
    sweBenchPct: 63.5,
    mathGpqaPct: 74.2,
    agentToolPct: 79.0,
    hebrewIndex: 86.9,
    hebrewBreakdown: {
      nuanceLegal: 87,
      rtlUiCoding: 85,
      idiomsEditorial: 87,
      tokenEfficiency: 88,
    },
    verdict_en: 'Fast, dependable mid-tier SaaS workhorse for bilingual chat and structured extraction.',
    verdict_he: 'סוס עבודה מהיר ויציב לצ׳אטבוטים דו-לשוניים, שירות לקוחות וחילוץ נתונים.',
  },
  {
    slug: 'llama-4-maverick',
    name: 'Llama 4 Maverick',
    provider: 'Meta (Open)',
    openWeights: true,
    blendedUsdPer1M: 0.42,
    speedTps: 210,
    sweBenchPct: 65.2,
    mathGpqaPct: 76.8,
    agentToolPct: 78.1,
    hebrewIndex: 83.2,
    hebrewBreakdown: {
      nuanceLegal: 83,
      rtlUiCoding: 84,
      idiomsEditorial: 82,
      tokenEfficiency: 85,
    },
    verdict_en: 'Ultra-fast open-weight MoE model ideal for self-hosted or multi-cloud enterprise inference.',
    verdict_he: 'מודל קוד פתוח מהיר במיוחד (210 טוקנים לשנייה) ללא נעילת ספק ענן.',
  },
  {
    slug: 'claude-haiku-4-5',
    name: 'Claude Haiku 4.5',
    provider: 'Anthropic',
    openWeights: false,
    blendedUsdPer1M: 2.0,
    speedTps: 150,
    sweBenchPct: 64.9,
    mathGpqaPct: 73.5,
    agentToolPct: 80.2,
    hebrewIndex: 88.4,
    hebrewBreakdown: {
      nuanceLegal: 89,
      rtlUiCoding: 90,
      idiomsEditorial: 90,
      tokenEfficiency: 82,
    },
    verdict_en: 'Natural Hebrew tone and strong sub-agent code editing at 3× faster speed than Opus.',
    verdict_he: 'עברית טבעית ועריכת קוד מהירה עבור תתי-סוכנים ומערכות מענה מיידי.',
  },
  {
    slug: 'gemini-3-5-flash-lite',
    name: 'Gemini 3.5 Flash-Lite',
    provider: 'Google',
    openWeights: false,
    blendedUsdPer1M: 0.13,
    speedTps: 240,
    sweBenchPct: 56.4,
    mathGpqaPct: 68.5,
    agentToolPct: 73.0,
    hebrewIndex: 85.0,
    hebrewBreakdown: {
      nuanceLegal: 83,
      rtlUiCoding: 81,
      idiomsEditorial: 84,
      tokenEfficiency: 96,
    },
    verdict_en: 'Lowest-cost high-throughput classifier, router, and bulk Hebrew translation engine (240 tok/s).',
    verdict_he: 'הזול והמהיר ביותר (240 טוקנים לשנייה) לסיווג, ניתוב ותרגום מאגרי טקסט גדולים.',
  },
];

function enrichBenchmarkRow(m) {
  const compositeGlobal = Number(((m.sweBenchPct + m.mathGpqaPct + m.agentToolPct + m.hebrewIndex) / 4).toFixed(1));
  // Value score: composite intelligence normalized against log-cost so ultra-cheap strong models shine
  const valueScore = Number((compositeGlobal / Math.log2(2 + m.blendedUsdPer1M)).toFixed(1));
  return {
    ...m,
    compositeGlobal,
    valueScore,
  };
}

function getBenchmarkBySlug(slug) {
  if (!slug) return null;
  const clean = String(slug).toLowerCase().trim();
  const found = LLM_BENCHMARKS.find((m) => m.slug === clean);
  return found ? enrichBenchmarkRow(found) : null;
}

/**
 * Returns sorted leaderboard according to task lens:
 * 'overall' | 'hebrew' | 'coding' | 'math' | 'value' | 'speed'
 */
function queryBenchmarks({ sortBy = 'hebrew', openWeightsOnly = false } = {}) {
  let rows = LLM_BENCHMARKS.map(enrichBenchmarkRow);
  if (openWeightsOnly) {
    rows = rows.filter((r) => r.openWeights);
  }
  const keyMap = {
    hebrew: 'hebrewIndex',
    overall: 'compositeGlobal',
    coding: 'sweBenchPct',
    math: 'mathGpqaPct',
    agents: 'agentToolPct',
    value: 'valueScore',
    speed: 'speedTps',
  };
  const sortKey = keyMap[sortBy] || 'hebrewIndex';
  rows.sort((a, b) => b[sortKey] - a[sortKey]);

  return {
    updatedAt: BENCHMARKS_LAST_UPDATED,
    sortBy: keyMap[sortBy] ? sortBy : 'hebrew',
    count: rows.length,
    leaders: {
      bestHebrew: LLM_BENCHMARKS.slice().sort((a, b) => b.hebrewIndex - a.hebrewIndex)[0]?.name,
      bestCoding: LLM_BENCHMARKS.slice().sort((a, b) => b.sweBenchPct - a.sweBenchPct)[0]?.name,
      bestValue: rows.slice().sort((a, b) => b.valueScore - a.valueScore)[0]?.name,
    },
    models: rows,
  };
}

module.exports = {
  BENCHMARKS_LAST_UPDATED,
  LLM_BENCHMARKS,
  getBenchmarkBySlug,
  queryBenchmarks,
};
