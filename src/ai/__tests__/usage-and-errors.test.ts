import { describe, it, expect } from 'vitest';
import { trackUsage, recordUsage, estimateCostUsd } from '@/ai/usage';
import { friendlyAIError, AIRefusalError, AITruncatedError } from '@/lib/errors';

const zeroTokens = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

describe('estimateCostUsd', () => {
  it('prices Haiku 5.5 per million tokens', () => {
    expect(estimateCostUsd('claude-haiku-5-5', { ...zeroTokens, inputTokens: 1_000_000, outputTokens: 1_000_000 }))
      .toBeCloseTo(0.6);
  });
  it('bills cache reads at a tenth and cache writes at 1.25x of input', () => {
    expect(estimateCostUsd('claude-sonnet-4-6', { ...zeroTokens, cacheReadTokens: 1_000_000 })).toBeCloseTo(0.3);
    expect(estimateCostUsd('claude-sonnet-4-6', { ...zeroTokens, cacheWriteTokens: 1_000_000 })).toBeCloseTo(3.75);
  });
  it('returns 0 for unknown models', () => {
    expect(estimateCostUsd('some-other-model', { ...zeroTokens, inputTokens: 5 })).toBe(0);
  });
});

describe('trackUsage', () => {
  const entry = { model: 'claude-haiku-5-5', tier: 'fast' as const, durationMs: 10, ...zeroTokens, costUsd: 0 };

  it('collects usage recorded inside the callback, across awaits', async () => {
    const { result, usage } = await trackUsage(async () => {
      recordUsage(entry);
      await Promise.resolve();
      recordUsage({ ...entry, durationMs: 20 });
      return 'done';
    });
    expect(result).toBe('done');
    expect(usage.map((u) => u.durationMs)).toEqual([10, 20]);
  });

  it('keeps concurrent tracks separate', async () => {
    const [a, b] = await Promise.all([
      trackUsage(async () => { await Promise.resolve(); recordUsage({ ...entry, durationMs: 1 }); }),
      trackUsage(async () => { recordUsage({ ...entry, durationMs: 2 }); }),
    ]);
    expect(a.usage.map((u) => u.durationMs)).toEqual([1]);
    expect(b.usage.map((u) => u.durationMs)).toEqual([2]);
  });

  it('ignores usage recorded outside any track', () => {
    expect(() => recordUsage(entry)).not.toThrow();
  });
});

describe('friendlyAIError', () => {
  const withStatus = (status: number, name = 'APIError') => Object.assign(new Error('raw body {"type":"error"}'), { status, name });

  it('never leaks raw API error text', () => {
    for (const s of [400, 401, 429, 500, 529]) {
      expect(friendlyAIError(withStatus(s), 'translation')).not.toContain('raw body');
    }
  });
  it('maps rate limits and overload to a busy message', () => {
    expect(friendlyAIError(withStatus(429, 'RateLimitError'), 'translation')).toMatch(/busy/);
    expect(friendlyAIError(withStatus(529), 'translation')).toMatch(/busy/);
  });
  it('maps refusals, truncation, auth, network and server errors', () => {
    expect(friendlyAIError(new AIRefusalError(), 'cultural explanation')).toMatch(/couldn't explain/);
    expect(friendlyAIError(new AITruncatedError(2048), 'translation')).toMatch(/too long/);
    expect(friendlyAIError(withStatus(401), 'translation')).toMatch(/isn't set up/);
    const timeout = Object.assign(new Error('timed out'), { name: 'APIConnectionTimeoutError' });
    expect(friendlyAIError(timeout, 'translation')).toMatch(/Couldn't reach/);
    expect(friendlyAIError(withStatus(503), 'translation')).toMatch(/hiccup/);
    expect(friendlyAIError(new Error('zod'), 'translation')).toBe('Something went wrong loading the translation. Try again.');
  });
});
