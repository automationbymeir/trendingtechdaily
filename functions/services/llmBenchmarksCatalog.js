// functions/services/llmBenchmarksCatalog.js
// TrendingTech Daily December 2026 Live LLM Benchmark & Official "Hebrew & RTL AI Index" Dataset.
// Synced 1:1 by model slug with `llmPricingCatalog.js` across all 14 verified Dec 2026 models.

'use strict';

const BENCHMARKS_LAST_UPDATED = '2026-12-14';

const LLM_BENCHMARKS = [
  {
    slug: 'claude-opus-5-5',
    name: 'Claude Opus 5.5',
    provider: 'Anthropic',
    openWeights: false,
    blendedUsdPer1M: 8.0, // (3*$4 + 1*$20)/4
    speedTps: 62,
    sweBenchPct: 88.4,
    mathGpqaPct: 92.6,
    agentToolPct: 93.8,
    hebrewIndex: 97.6,
    hebrewBreakdown: {
      nuanceLegal: 99,
      rtlUiCoding: 98,
      idiomsEditorial: 98,
      tokenEfficiency: 86,
    },
    verdict_en: '#1 overall in autonomous software engineering (SWE-bench / MCP swarms), RTL UI architecture & Hebrew editorial prose.',
    verdict_he: 'מקום #1 בפיתוח תוכנה אוטונומי, תזמור סוכני MCP, ארכיטקטורת RTL וניסוח עברי ברמת עורך אנושי (1M הקשר).',
  },
  {
    slug: 'gemini-4-ultra',
    name: 'Gemini 4 Ultra (Carbon)',
    provider: 'Google',
    openWeights: false,
    blendedUsdPer1M: 8.0, // (3*$4 + 1*$20)/4
    speedTps: 74,
    sweBenchPct: 86.2,
    mathGpqaPct: 94.1,
    agentToolPct: 91.5,
    hebrewIndex: 96.4,
    hebrewBreakdown: {
      nuanceLegal: 97,
      rtlUiCoding: 95,
      idiomsEditorial: 96,
      tokenEfficiency: 98,
    },
    verdict_en: 'Google’s flagship deep-reasoning powerhouse: 2M-token multimodal comprehension & ultra-efficient Hebrew tokenization.',
    verdict_he: 'ספינת הדגל של גוגל (Carbon): היסק מדעי עמוק, ניתוח מאגרי 2M טוקנים והטוקנייזר החסכוני ביותר לעברית.',
  },
  {
    slug: 'gpt-5-4',
    name: 'GPT-5.4 (Flagship Reasoning)',
    provider: 'OpenAI',
    openWeights: false,
    blendedUsdPer1M: 4.88, // (3*$2.50 + 1*$12)/4
    speedTps: 88,
    sweBenchPct: 87.1,
    mathGpqaPct: 94.8,
    agentToolPct: 92.4,
    hebrewIndex: 94.8,
    hebrewBreakdown: {
      nuanceLegal: 97,
      rtlUiCoding: 94,
      idiomsEditorial: 94,
      tokenEfficiency: 90,
    },
    verdict_en: '#1 in formal math, algorithmic verification & SWE-bench Pro generalization with strict JSON schema reliability.',
    verdict_he: 'מקום #1 במתמטיקה, אימות אלגוריתמי ו-SWE-bench Pro עם אמינות מושלמת בפלט JSON מובנה.',
  },
  {
    slug: 'claude-sonnet-5-5',
    name: 'Claude Sonnet 5.5',
    provider: 'Anthropic',
    openWeights: false,
    blendedUsdPer1M: 4.0, // (3*$2 + 1*$10)/4
    speedTps: 105,
    sweBenchPct: 85.6,
    mathGpqaPct: 89.4,
    agentToolPct: 92.1,
    hebrewIndex: 96.2,
    hebrewBreakdown: {
      nuanceLegal: 97,
      rtlUiCoding: 98,
      idiomsEditorial: 97,
      tokenEfficiency: 86,
    },
    verdict_en: 'Best daily-driver coding & agent model ($2/$10 with $0.10 cache reads & 1M context window).',
    verdict_he: 'הבחירה היומיומית המשתלמת ביותר למפתחים ב-Cursor ו-Claude Code ($2/$10, קריאת Cache ב-$0.10 וחלון 1M).',
  },
  {
    slug: 'gemini-4-pro',
    name: 'Gemini 4 Pro (Neon)',
    provider: 'Google',
    openWeights: false,
    blendedUsdPer1M: 6.0, // (3*$3 + 1*$15)/4
    speedTps: 112,
    sweBenchPct: 84.5,
    mathGpqaPct: 91.2,
    agentToolPct: 90.8,
    hebrewIndex: 95.3,
    hebrewBreakdown: {
      nuanceLegal: 96,
      rtlUiCoding: 94,
      idiomsEditorial: 95,
      tokenEfficiency: 98,
    },
    verdict_en: 'Tunable thinking-effort coding & agentic model with 2M context and $0.15/1M context cache reads.',
    verdict_he: 'מודל הפיתוח והסוכנים של סדרת Gemini 4 (Neon) עם שליטה בעומק החשיבה וחלון הקשר של 2 מיליון טוקנים.',
  },
  {
    slug: 'gpt-5',
    name: 'GPT-5',
    provider: 'OpenAI',
    openWeights: false,
    blendedUsdPer1M: 3.44, // (3*$1.25 + 1*$10)/4
    speedTps: 118,
    sweBenchPct: 82.9,
    mathGpqaPct: 89.8,
    agentToolPct: 90.0,
    hebrewIndex: 93.4,
    hebrewBreakdown: {
      nuanceLegal: 95,
      rtlUiCoding: 93,
      idiomsEditorial: 93,
      tokenEfficiency: 90,
    },
    verdict_en: 'Aggressive $1.25/1M base input pricing ($0.125 cached) makes GPT-5 an enterprise production staple.',
    verdict_he: 'תמחור קלט אגרסיבי של $1.25 למיליון טוקנים ($0.125 ב-Cache) הופך את GPT-5 לבסיס מצוין למערכות ארגוניות.',
  },
  {
    slug: 'grok-4-5',
    name: 'Grok 4.5',
    provider: 'xAI',
    openWeights: false,
    blendedUsdPer1M: 3.0, // (3*$2 + 1*$6)/4
    speedTps: 125,
    sweBenchPct: 81.4,
    mathGpqaPct: 89.0,
    agentToolPct: 87.6,
    hebrewIndex: 90.1,
    hebrewBreakdown: {
      nuanceLegal: 91,
      rtlUiCoding: 89,
      idiomsEditorial: 91,
      tokenEfficiency: 85,
    },
    verdict_en: 'Fast STEM & live-web intelligence with standout $6/1M output token pricing.',
    verdict_he: 'מהיר מאוד בהיסק מדעי ומחקר רשת חי עם מחיר פלט נמוך במיוחד ($6 למיליון טוקנים).',
  },
  {
    slug: 'gemini-4-flash',
    name: 'Gemini 4 Flash (Hydrogen)',
    provider: 'Google',
    openWeights: false,
    blendedUsdPer1M: 3.0, // (3*$1.50 + 1*$7.50)/4
    speedTps: 195,
    sweBenchPct: 80.8,
    mathGpqaPct: 87.5,
    agentToolPct: 88.2,
    hebrewIndex: 93.8,
    hebrewBreakdown: {
      nuanceLegal: 93,
      rtlUiCoding: 92,
      idiomsEditorial: 93,
      tokenEfficiency: 98,
    },
    verdict_en: '195 tok/s next-gen Flash reasoning with $0.075/1M cached reads and top-tier Hebrew accuracy.',
    verdict_he: 'דור 4 של Flash (Hydrogen): 195 טוקנים לשנייה, יכולות חשיבה מובנות ועברית מדויקת וחסכונית.',
  },
  {
    slug: 'deepseek-v4',
    name: 'DeepSeek V4 Pro',
    provider: 'DeepSeek',
    openWeights: true,
    blendedUsdPer1M: 0.53, // (3*$0.30 + 1*$1.20)/4
    speedTps: 96,
    sweBenchPct: 81.2,
    mathGpqaPct: 90.4,
    agentToolPct: 85.5,
    hebrewIndex: 86.2,
    hebrewBreakdown: {
      nuanceLegal: 87,
      rtlUiCoding: 90,
      idiomsEditorial: 84,
      tokenEfficiency: 78,
    },
    verdict_en: '#1 open-weights reasoning & coding titan at $0.30/$1.20 ($0.02 cache hit).',
    verdict_he: 'מלך הקוד הפתוח בהיסק, אלגוריתמים וקוד בעלות זעירה של $0.30 לקלט ו-$0.02 ב-Cache.',
  },
  {
    slug: 'qwen-4-max',
    name: 'Qwen 4 / 3.8 Max',
    provider: 'Alibaba Qwen (Open)',
    openWeights: true,
    blendedUsdPer1M: 0.6, // (3*$0.40 + 1*$1.20)/4
    speedTps: 135,
    sweBenchPct: 80.5,
    mathGpqaPct: 88.6,
    agentToolPct: 87.9,
    hebrewIndex: 88.5,
    hebrewBreakdown: {
      nuanceLegal: 89,
      rtlUiCoding: 90,
      idiomsEditorial: 87,
      tokenEfficiency: 88,
    },
    verdict_en: 'Versatile 1M-context open-ecosystem coding & multilingual agent leader.',
    verdict_he: 'מוביל רב-לשוני וסוכני באקוסיסטם הפתוח עם חלון הקשר של מיליון טוקנים.',
  },
  {
    slug: 'gemini-3-8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google',
    openWeights: false,
    blendedUsdPer1M: 1.5, // (3*$0.75 + 1*$3.75)/4
    speedTps: 210,
    sweBenchPct: 78.4,
    mathGpqaPct: 84.2,
    agentToolPct: 85.6,
    hebrewIndex: 92.1,
    hebrewBreakdown: {
      nuanceLegal: 91,
      rtlUiCoding: 90,
      idiomsEditorial: 91,
      tokenEfficiency: 97,
    },
    verdict_en: 'High-throughput 210 tok/s workhorse on $0.75/$3.75 promotional pricing through year-end 2026.',
    verdict_he: 'סוס עבודה מהיר (210 טוקנים/שנייה) בתעריף מוזל של $0.75/$3.75 עד סוף דצמבר 2026.',
  },
  {
    slug: 'gpt-5-mini',
    name: 'GPT-5 Mini',
    provider: 'OpenAI',
    openWeights: false,
    blendedUsdPer1M: 0.69, // (3*$0.25 + 1*$2.00)/4
    speedTps: 190,
    sweBenchPct: 74.6,
    mathGpqaPct: 82.8,
    agentToolPct: 84.9,
    hebrewIndex: 89.6,
    hebrewBreakdown: {
      nuanceLegal: 90,
      rtlUiCoding: 89,
      idiomsEditorial: 89,
      tokenEfficiency: 90,
    },
    verdict_en: 'Exceptional $0.25/1M input ($0.03 cached) SaaS workhorse for structured JSON & tool routing.',
    verdict_he: 'תמורה מעולה למחיר ($0.25 לקלט, $0.03 ב-Cache) לאפליקציות SaaS, סיווג ופלט מובנה.',
  },
  {
    slug: 'llama-4-maverick',
    name: 'Llama 4 Maverick',
    provider: 'Meta (Open)',
    openWeights: true,
    blendedUsdPer1M: 0.42,
    speedTps: 215,
    sweBenchPct: 73.8,
    mathGpqaPct: 81.5,
    agentToolPct: 82.4,
    hebrewIndex: 85.4,
    hebrewBreakdown: {
      nuanceLegal: 85,
      rtlUiCoding: 86,
      idiomsEditorial: 84,
      tokenEfficiency: 87,
    },
    verdict_en: 'Blazing 215 tok/s open-weight MoE model for multi-cloud enterprise deployment.',
    verdict_he: 'מודל MoE פתוח ומהיר במיוחד (215 טוקנים/שנייה) לפריסה עצמאית ללא נעילת ספק.',
  },
  {
    slug: 'claude-haiku-5-5',
    name: 'Claude Haiku 5.5',
    provider: 'Anthropic',
    openWeights: false,
    blendedUsdPer1M: 0.2, // (3*$0.10 + 1*$0.50)/4
    speedTps: 215,
    sweBenchPct: 75.2,
    mathGpqaPct: 80.6,
    agentToolPct: 85.1,
    hebrewIndex: 91.0,
    hebrewBreakdown: {
      nuanceLegal: 91,
      rtlUiCoding: 92,
      idiomsEditorial: 92,
      tokenEfficiency: 86,
    },
    verdict_en: '#1 Pareto Value Champion: $0.10/$0.50 ($0.01 cached!) with crisp Hebrew fluency and 75%+ SWE-bench.',
    verdict_he: 'אלוף העלות-תועלת (Pareto #1): רק $0.10 לקלט ו-$0.50 לפלט ($0.01 ב-Cache!) עם עברית טבעית ומהירות שיא.',
  },
];

const LEGACY_BENCHMARK_ALIASES = {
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

function enrichBenchmarkRow(m) {
  const compositeGlobal = Number(((m.sweBenchPct + m.mathGpqaPct + m.agentToolPct + m.hebrewIndex) / 4).toFixed(1));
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
  const target = LEGACY_BENCHMARK_ALIASES[clean] || clean;
  const found = LLM_BENCHMARKS.find((m) => m.slug === target);
  return found ? enrichBenchmarkRow(found) : null;
}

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
      bestMath: LLM_BENCHMARKS.slice().sort((a, b) => b.mathGpqaPct - a.mathGpqaPct)[0]?.name,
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
