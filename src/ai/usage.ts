import { AsyncLocalStorage } from 'node:async_hooks';

export type ModelTier = 'fast' | 'rich';

/** USD per million tokens, used for the cost estimate in audit logs. */
const PRICING: Record<string, { input: number; output: number; cacheRead?: number }> = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
  'claude-sonnet-5-6': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-sonnet-4-6': { input: 3, output: 15 },
  'claude-opus-5-6': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
};

export interface CallUsage {
  model: string;
  tier: ModelTier;
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costUsd: number;
}

/**
 * Collects usage for every Claude call made inside `trackUsage(...)`.
 * withCache() wraps each flow in this so audit logs can record model,
 * latency, tokens and cost without changing flow signatures.
 */
const usageStore = new AsyncLocalStorage<CallUsage[]>();

export async function trackUsage<T>(fn: () => Promise<T>): Promise<{ result: T; usage: CallUsage[] }> {
  const usage: CallUsage[] = [];
  const result = await usageStore.run(usage, fn);
  return { result, usage };
}

export function estimateCostUsd(model: string, u: Pick<CallUsage, 'inputTokens' | 'outputTokens' | 'cacheReadTokens' | 'cacheWriteTokens'>): number {
  const p = PRICING[model];
  if (!p) return 0;
  const input = u.inputTokens * p.input + u.cacheReadTokens * (p.cacheRead ?? p.input * 0.1) + u.cacheWriteTokens * p.input * 1.25;
  return (input + u.outputTokens * p.output) / 1_000_000;
}


export function recordUsage(entry: CallUsage): void {
  usageStore.getStore()?.push(entry);
}
