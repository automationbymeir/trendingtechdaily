// functions/services/vramCatalog.js
// Single source of truth for Local LLM Hardware & VRAM Requirements ("Will It Run AI?"):
// - Open-weight LLM architectures (parameters, layers, KV-head ratio, Ollama tag)
// - GPU & Apple Silicon Unified Memory hardware profiles (VRAM GB, memory bandwidth GB/s)
// - Quantization bits-per-weight & KV-cache memory math + tokens/sec bandwidth estimator.

'use strict';

const VRAM_LAST_UPDATED = '2026-12-13';

const QUANTIZATION_PRESETS = [
  { id: 'Q4_K_M', label: 'Q4_K_M (4-bit · Recommended)', label_he: 'Q4_K_M (4-ביט · מומלץ ומאוזן)', bitsPerWeight: 4.85, qualityRetentionPct: 97, ollamaSuffix: '' },
  { id: 'Q6_K', label: 'Q6_K (6-bit · Near-Lossless)', label_he: 'Q6_K (6-ביט · איכות כמעט זהה למקור)', bitsPerWeight: 6.55, qualityRetentionPct: 99, ollamaSuffix: '-q6_K' },
  { id: 'Q8_0', label: 'Q8_0 (8-bit · Full Precision Quant)', label_he: 'Q8_0 (8-ביט · דיוק מרבי)', bitsPerWeight: 8.5, qualityRetentionPct: 99.8, ollamaSuffix: '-q8_0' },
  { id: 'FP16', label: 'FP16 / BF16 (16-bit Uncompressed)', label_he: 'FP16 / BF16 (16-ביט ללא כיווץ)', bitsPerWeight: 16.0, qualityRetentionPct: 100, ollamaSuffix: '-fp16' },
  { id: 'Q3_K_M', label: 'Q3_K_M (3-bit · Extreme Compression)', label_he: 'Q3_K_M (3-ביט · חיסכון קיצוני בזיכרון)', bitsPerWeight: 3.9, qualityRetentionPct: 91, ollamaSuffix: '-q3_K_M' },
];

const LOCAL_LLM_MODELS = [
  {
    slug: 'deepseek-r1-8b',
    name: 'DeepSeek-R1 Distill 8B',
    family: 'DeepSeek',
    paramsB: 8.0,
    activeParamsB: 8.0,
    isMoE: false,
    kvBytesPerTokenFp16: 0.00013, // GB per 1K tokens -> ~0.13 GB per 1K at FP16 KV (scaled below)
    kvGbPer4kFp16: 0.52,
    maxContext: 128000,
    ollamaCmd: 'ollama run deepseek-r1:8b',
    bestFor_en: 'Fast local reasoning & coding on 8GB–16GB laptops and gaming GPUs',
    bestFor_he: 'היסק וכתיבת קוד מהירה על מחשבים ניידים וכרטיסי 8GB–16GB',
  },
  {
    slug: 'phi-4-14b',
    name: 'Microsoft Phi-4 14B',
    family: 'Microsoft',
    paramsB: 14.7,
    activeParamsB: 14.7,
    isMoE: false,
    kvGbPer4kFp16: 0.78,
    maxContext: 32000,
    ollamaCmd: 'ollama run phi4:14b',
    bestFor_en: 'STEM, math, and structured JSON extraction on 12GB–16GB VRAM',
    bestFor_he: 'מתמטיקה, לוגיקה וחילוץ JSON מובנה על 12GB–16GB זיכרון',
  },
  {
    slug: 'mistral-small-24b',
    name: 'Mistral Small 3.1 (24B)',
    family: 'Mistral',
    paramsB: 24.0,
    activeParamsB: 24.0,
    isMoE: false,
    kvGbPer4kFp16: 0.95,
    maxContext: 128000,
    ollamaCmd: 'ollama run mistral-small:24b',
    bestFor_en: 'Low-latency multilingual & European/Hebrew assistant on 16GB–24GB',
    bestFor_he: 'עוזר רב-לשוני מהיר ומדויק שמתאים ל-RTX 4090 או Mac 24GB+',
  },
  {
    slug: 'gemma-3-27b',
    name: 'Google Gemma 3 27B',
    family: 'Google',
    paramsB: 27.4,
    activeParamsB: 27.4,
    isMoE: false,
    kvGbPer4kFp16: 1.05,
    maxContext: 128000,
    ollamaCmd: 'ollama run gemma3:27b',
    bestFor_en: 'Strongest multilingual & Hebrew open model in the single-24GB-GPU class',
    bestFor_he: 'המודל הפתוח החזק ביותר לעברית ולמולטי-מודאל בקטגוריית כרטיס 24GB יחיד',
  },
  {
    slug: 'qwen-3-32b',
    name: 'Qwen 3 / Qwen2.5-Coder 32B',
    family: 'Alibaba Qwen',
    paramsB: 32.8,
    activeParamsB: 32.8,
    isMoE: false,
    kvGbPer4kFp16: 1.25,
    maxContext: 128000,
    ollamaCmd: 'ollama run qwen3:32b',
    bestFor_en: 'Local Cursor/Continue IDE coding agent rivaling cloud frontier models',
    bestFor_he: 'סוכן קוד מקומי ב-IDE שמתחרה במודלי ענן בתשלום (מעולה ל-RTX 5090 / Mac 36GB+)',
  },
  {
    slug: 'deepseek-r1-70b',
    name: 'DeepSeek-R1 Distill Llama 70B',
    family: 'DeepSeek',
    paramsB: 70.6,
    activeParamsB: 70.6,
    isMoE: false,
    kvGbPer4kFp16: 1.35,
    maxContext: 128000,
    ollamaCmd: 'ollama run deepseek-r1:70b',
    bestFor_en: 'Heavyweight local chain-of-thought reasoning on 48GB–64GB+ workstations',
    bestFor_he: 'היסק עמוק ופתרון בעיות מורכבות על Mac 64GB+ או שני כרטיסי 24GB',
  },
  {
    slug: 'llama-3-3-70b',
    name: 'Meta Llama 3.3 70B Instruct',
    family: 'Meta',
    paramsB: 70.6,
    activeParamsB: 70.6,
    isMoE: false,
    kvGbPer4kFp16: 1.35,
    maxContext: 128000,
    ollamaCmd: 'ollama run llama3.3:70b',
    bestFor_en: 'General-purpose enterprise RAG & tool calling without cloud data egress',
    bestFor_he: 'מערכות RAG ארגוניות בפרטיות מלאה ללא הוצאת מידע לענן',
  },
  {
    slug: 'llama-4-scout-109b',
    name: 'Meta Llama 4 Scout (109B MoE · 17B Active)',
    family: 'Meta',
    paramsB: 109.0,
    activeParamsB: 17.0,
    isMoE: true,
    kvGbPer4kFp16: 1.15,
    maxContext: 1000000,
    ollamaCmd: 'ollama run llama4:scout',
    bestFor_en: 'Blazing-fast MoE speed on Mac Studio 96GB/128GB+ Unified Memory',
    bestFor_he: 'ארכיטקטורת MoE מהירה במיוחד על Mac Studio עם 96GB–128GB זיכרון אחוד',
  },
  {
    slug: 'qwen-3-235b-moe',
    name: 'Qwen 3 235B-A22B (MoE)',
    family: 'Alibaba Qwen',
    paramsB: 235.0,
    activeParamsB: 22.0,
    isMoE: true,
    kvGbPer4kFp16: 1.6,
    maxContext: 128000,
    ollamaCmd: 'ollama run qwen3:235b-a22b',
    bestFor_en: 'Frontier-grade local intelligence on Mac Studio 192GB/512GB or multi-GPU',
    bestFor_he: 'ביצועי קצה ברמת מודלי ענן על Mac Studio 192GB+ או שרת מרובה GPUs',
  },
  {
    slug: 'deepseek-v3-671b',
    name: 'DeepSeek-V3.2 / R1 Full 671B (MoE · 37B Active)',
    family: 'DeepSeek',
    paramsB: 671.0,
    activeParamsB: 37.0,
    isMoE: true,
    kvGbPer4kFp16: 2.2,
    maxContext: 128000,
    ollamaCmd: 'ollama run deepseek-r1:671b',
    bestFor_en: 'Full un-distilled frontier cluster / Mac Studio M3/M4 Ultra 512GB',
    bestFor_he: 'המודל המלא ללא כיווץ דיסטילציה — לשרתי GPU או Mac Studio 512GB',
  },
];

const HARDWARE_PROFILES = [
  { id: 'rtx-3060-12gb', name: 'NVIDIA RTX 3060 (12GB)', category: 'NVIDIA GPU', vramGb: 12, usableVramGb: 11.2, bandwidthGBs: 360 },
  { id: 'rtx-4060ti-16gb', name: 'NVIDIA RTX 4060 Ti / 5060 Ti (16GB)', category: 'NVIDIA GPU', vramGb: 16, usableVramGb: 15.0, bandwidthGBs: 448 },
  { id: 'rtx-4090-24gb', name: 'NVIDIA RTX 4090 / 3090 (24GB)', category: 'NVIDIA GPU', vramGb: 24, usableVramGb: 22.8, bandwidthGBs: 1008 },
  { id: 'rtx-5090-32gb', name: 'NVIDIA RTX 5090 (32GB GDDR7)', category: 'NVIDIA GPU', vramGb: 32, usableVramGb: 30.5, bandwidthGBs: 1792 },
  { id: 'dual-rtx-4090-48gb', name: 'Dual NVIDIA RTX 4090 (2×24GB = 48GB)', category: 'Multi-GPU', vramGb: 48, usableVramGb: 45.5, bandwidthGBs: 920 },
  { id: 'rx-7900xtx-24gb', name: 'AMD Radeon RX 7900 XTX (24GB)', category: 'AMD GPU', vramGb: 24, usableVramGb: 22.5, bandwidthGBs: 960 },
  { id: 'mac-m4-16gb', name: 'Apple Mac M3/M4 (16GB Unified)', category: 'Apple Silicon', vramGb: 16, usableVramGb: 11.5, bandwidthGBs: 120 },
  { id: 'mac-m4-pro-24gb', name: 'MacBook Pro M4 Pro (24GB Unified)', category: 'Apple Silicon', vramGb: 24, usableVramGb: 18.0, bandwidthGBs: 273 },
  { id: 'mac-m4-pro-48gb', name: 'MacBook Pro M4 Pro (48GB Unified)', category: 'Apple Silicon', vramGb: 48, usableVramGb: 38.0, bandwidthGBs: 273 },
  { id: 'mac-m4-max-64gb', name: 'MacBook Pro M4 Max (64GB Unified)', category: 'Apple Silicon', vramGb: 64, usableVramGb: 51.0, bandwidthGBs: 546 },
  { id: 'mac-m4-max-128gb', name: 'MacBook Pro / Studio M4 Max (128GB)', category: 'Apple Silicon', vramGb: 128, usableVramGb: 104.0, bandwidthGBs: 546 },
  { id: 'mac-ultra-192gb', name: 'Mac Studio M2/M4 Ultra (192GB)', category: 'Apple Silicon', vramGb: 192, usableVramGb: 160.0, bandwidthGBs: 819 },
  { id: 'mac-ultra-512gb', name: 'Mac Studio M3/M4 Ultra (512GB)', category: 'Apple Silicon', vramGb: 512, usableVramGb: 448.0, bandwidthGBs: 819 },
  { id: 'ryzen-ai-max-128gb', name: 'AMD Ryzen AI Max+ 395 (128GB Unified)', category: 'AI Mini-PC', vramGb: 128, usableVramGb: 96.0, bandwidthGBs: 256 },
  { id: 'nvidia-h100-80gb', name: 'NVIDIA H100 PCIe/SXM (80GB HBM3)', category: 'Datacenter', vramGb: 80, usableVramGb: 77.0, bandwidthGBs: 2039 },
];

function getVramModelBySlug(slug) {
  if (!slug) return null;
  const clean = String(slug).toLowerCase().trim();
  return LOCAL_LLM_MODELS.find((m) => m.slug === clean) || null;
}

function getHardwareById(hwId) {
  if (!hwId) return null;
  const clean = String(hwId).toLowerCase().trim();
  return HARDWARE_PROFILES.find((h) => h.id === clean) || null;
}

function getQuantById(quantId) {
  const clean = String(quantId || 'Q4_K_M').toUpperCase().trim();
  return QUANTIZATION_PRESETS.find((q) => q.id.toUpperCase() === clean) || QUANTIZATION_PRESETS[0];
}

/**
 * Calculates exact VRAM footprint (weights + KV cache + runtime buffer),
 * compatibility verdict, and estimated generation speed (tokens/sec).
 */
function calculateVramCompatibility({
  modelSlug = 'gemma-3-27b',
  hardwareId = 'rtx-4090-24gb',
  quantId = 'Q4_K_M',
  contextTokens = 8192,
  kvCacheQuantized = false,
} = {}) {
  const model = getVramModelBySlug(modelSlug) || LOCAL_LLM_MODELS[3];
  const hw = getHardwareById(hardwareId) || HARDWARE_PROFILES[2];
  const quant = getQuantById(quantId);
  const ctx = Math.max(512, Math.min(model.maxContext, Number(contextTokens) || 8192));

  // Weights GB = (paramsB * bitsPerWeight) / 8
  const weightsGb = (model.paramsB * quant.bitsPerWeight) / 8.0;
  // Active weights read per generated token (critical for MoE tokens/sec!)
  const activeWeightsGb = (model.activeParamsB * quant.bitsPerWeight) / 8.0;

  // KV cache scales linearly with context window; Q8 KV cache cuts it by ~48%
  const kvScale = (ctx / 4096) * (kvCacheQuantized ? 0.52 : 1.0);
  const kvCacheGb = model.kvGbPer4kFp16 * kvScale;

  // CUDA / Metal compute graph & activation scratchpad overhead (~0.65GB + 3% weights)
  const overheadGb = 0.65 + weightsGb * 0.03;
  const totalRequiredGb = Number((weightsGb + kvCacheGb + overheadGb).toFixed(2));

  let verdict = 'fits'; // 'fits' | 'tight' | 'offload'
  let estimatedTps = 0;
  const utilizationPct = Math.round((totalRequiredGb / hw.usableVramGb) * 100);

  // Memory-bandwidth bound inference: TPS ≈ (Bandwidth * 0.68 efficiency) / (activeWeightsGb + small activation read)
  const rawGpuTps = (hw.bandwidthGBs * 0.68) / Math.max(0.8, activeWeightsGb + Math.min(1.5, kvCacheGb * 0.15));

  if (totalRequiredGb <= hw.usableVramGb * 0.92) {
    verdict = 'fits';
    estimatedTps = Math.max(2, Math.round(rawGpuTps));
  } else if (totalRequiredGb <= hw.usableVramGb * 1.03) {
    verdict = 'tight';
    estimatedTps = Math.max(2, Math.round(rawGpuTps * 0.82));
  } else if (totalRequiredGb <= hw.vramGb * 1.35) {
    verdict = 'partial_cpu';
    // Partial CPU/PCIe spill drastically drops generation throughput
    estimatedTps = Math.max(1, Math.round(rawGpuTps * 0.18));
  } else {
    verdict = 'wont_fit';
    estimatedTps = 0;
  }

  // Recommend smallest hardware profile that fits comfortably
  const recommendedHw =
    HARDWARE_PROFILES.slice()
      .sort((a, b) => a.usableVramGb - b.usableVramGb)
      .find((h) => totalRequiredGb <= h.usableVramGb * 0.92) || HARDWARE_PROFILES[HARDWARE_PROFILES.length - 1];

  return {
    updatedAt: VRAM_LAST_UPDATED,
    model: {
      slug: model.slug,
      name: model.name,
      family: model.family,
      paramsB: model.paramsB,
      activeParamsB: model.activeParamsB,
      isMoE: model.isMoE,
      ollamaCmd: model.ollamaCmd,
    },
    hardware: hw,
    quantization: quant,
    contextTokens: ctx,
    kvCacheQuantized: !!kvCacheQuantized,
    breakdownGb: {
      weightsGb: Number(weightsGb.toFixed(2)),
      kvCacheGb: Number(kvCacheGb.toFixed(2)),
      overheadGb: Number(overheadGb.toFixed(2)),
      totalRequiredGb,
      usableHardwareGb: hw.usableVramGb,
      utilizationPct,
    },
    verdict,
    estimatedTokensPerSec: estimatedTps,
    recommendedHardware: {
      id: recommendedHw.id,
      name: recommendedHw.name,
      vramGb: recommendedHw.vramGb,
    },
  };
}

module.exports = {
  VRAM_LAST_UPDATED,
  QUANTIZATION_PRESETS,
  LOCAL_LLM_MODELS,
  HARDWARE_PROFILES,
  getVramModelBySlug,
  getHardwareById,
  calculateVramCompatibility,
};
