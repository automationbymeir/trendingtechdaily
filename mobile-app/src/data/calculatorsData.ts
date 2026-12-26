export interface LlmModelPrice {
  id: string;
  name: string;
  provider: string;
  inputPer1M: number;
  outputPer1M: number;
  contextK: number;
  badge: string;
}

export const LLM_MODELS: LlmModelPrice[] = [
  { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', provider: 'Google', inputPer1M: 0.15, outputPer1M: 0.60, contextK: 1000, badge: 'Best Value' },
  { id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', provider: 'DeepSeek', inputPer1M: 0.14, outputPer1M: 0.42, contextK: 128, badge: 'Ultra Low Cost' },
  { id: 'gemini-4-pro', name: 'Gemini 4 Pro', provider: 'Google', inputPer1M: 1.50, outputPer1M: 10.00, contextK: 2000, badge: '2M Context' },
  { id: 'claude-sonnet-4.6', name: 'Claude Sonnet 4.6', provider: 'Anthropic', inputPer1M: 3.00, outputPer1M: 15.00, contextK: 200, badge: 'Top Coding' },
  { id: 'gpt-5.2', name: 'GPT-5.2', provider: 'OpenAI', inputPer1M: 2.50, outputPer1M: 10.00, contextK: 256, badge: 'All-Rounder' },
  { id: 'claude-opus-5', name: 'Claude Opus 5', provider: 'Anthropic', inputPer1M: 12.00, outputPer1M: 60.00, contextK: 200, badge: 'Frontier Reasoning' },
  { id: 'llama-4-maverick', name: 'Llama 4 Maverick (API)', provider: 'Meta / Hosted', inputPer1M: 0.25, outputPer1M: 0.85, contextK: 512, badge: 'Open Weights' },
];

export interface LocalModelSpec {
  id: string;
  name: string;
  paramsB: number;
  kvFactorGbPer1kCtx: number;
}

export const LOCAL_MODELS: LocalModelSpec[] = [
  { id: 'llama-4-8b', name: 'Llama 4 / Qwen 3 (8B)', paramsB: 8, kvFactorGbPer1kCtx: 0.09 },
  { id: 'qwen-3-14b', name: 'Qwen 3 / Gemma 3 (14B)', paramsB: 14, kvFactorGbPer1kCtx: 0.14 },
  { id: 'qwen-3-32b', name: 'Qwen 3 Coder (32B)', paramsB: 32, kvFactorGbPer1kCtx: 0.26 },
  { id: 'llama-4-70b', name: 'Llama 4 Scout / 70B', paramsB: 70, kvFactorGbPer1kCtx: 0.42 },
  { id: 'deepseek-r2-120b', name: 'DeepSeek MoE (120B)', paramsB: 120, kvFactorGbPer1kCtx: 0.55 },
];

export interface QuantOption {
  id: string;
  label: string;
  bytesPerParam: number;
}

export const QUANT_OPTIONS: QuantOption[] = [
  { id: 'q4', label: 'Q4_K_M (4-bit)', bytesPerParam: 0.58 },
  { id: 'q8', label: 'Q8_0 (8-bit)', bytesPerParam: 1.08 },
  { id: 'fp16', label: 'FP16 (16-bit)', bytesPerParam: 2.05 },
];

export function estimateVramGb(paramsB: number, bytesPerParam: number, contextK: number, kvFactor: number): number {
  const weightsGb = paramsB * bytesPerParam;
  const kvCacheGb = contextK * kvFactor;
  const overheadGb = 1.2;
  return Number((weightsGb + kvCacheGb + overheadGb).toFixed(1));
}

export function recommendGpu(vramGb: number, isHe: boolean): string {
  if (vramGb <= 7.5) return isHe ? 'RTX 4060 (8GB) / Mac M3 16GB' : 'RTX 4060 (8GB) / Mac M3 16GB';
  if (vramGb <= 15) return isHe ? 'RTX 4070 Ti Super / RTX 5070 (16GB) / Mac 24GB' : 'RTX 4070 Ti Super / RTX 5070 (16GB) / Mac 24GB';
  if (vramGb <= 23) return isHe ? 'RTX 3090 / RTX 4090 (24GB) / Mac M4 Pro 36GB' : 'RTX 3090 / RTX 4090 (24GB) / Mac M4 Pro 36GB';
  if (vramGb <= 31) return isHe ? 'RTX 5090 (32GB) / Mac M4 Max 48GB' : 'RTX 5090 (32GB) / Mac M4 Max 48GB';
  if (vramGb <= 62) return isHe ? 'Mac M4 Max 64GB / 2× RTX 4090 (48-64GB)' : 'Mac M4 Max 64GB / 2× RTX 4090 (48-64GB)';
  if (vramGb <= 120) return isHe ? 'Mac Studio M4 Ultra 128GB / 2× A100 80GB' : 'Mac Studio M4 Ultra 128GB / 2× A100 80GB';
  return isHe ? 'אשכול 2×-4× H100 / B200 (160GB+)' : '2×-4× H100 / B200 Cluster (160GB+)';
}
