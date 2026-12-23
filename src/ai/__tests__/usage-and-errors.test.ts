import { describe, it, expect } from 'vitest';
import { trackUsage, recordUsage, estimateCostUsd } from '@/ai/usage';
import Anthropic from '@anthropic-ai/sdk';
import { AIError, aiErrorMessage, alwaysThinks, mapApiError, thinkingOff } from '@/ai/client';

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
  it('uses the lower cache-read price of the 5.x Sonnets', () => {
    expect(estimateCostUsd('claude-sonnet-5-6', { ...zeroTokens, cacheReadTokens: 1_000_000 })).toBeCloseTo(0.1);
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

describe('AI error messages', () => {
  const apiError = (status: number) =>
    Anthropic.APIError.generate(status, { type: 'error', error: { type: 'x', message: 'raw body' } }, 'raw body', new Headers());

  it('never leaks raw API error text', () => {
    for (const s of [400, 401, 429, 500, 529]) {
      expect(aiErrorMessage(mapApiError(apiError(s)))).not.toContain('raw body');
    }
  });
  it('maps statuses to error kinds', () => {
    expect(mapApiError(apiError(429)).kind).toBe('rate_limited');
    expect(mapApiError(apiError(529)).kind).toBe('overloaded');
    expect(mapApiError(apiError(500)).kind).toBe('overloaded');
    expect(mapApiError(apiError(401)).kind).toBe('auth');
    expect(mapApiError(apiError(400)).kind).toBe('bad_request');
  });
  it('uses a generic message for non-AI errors', () => {
    expect(aiErrorMessage(new Error('zod details'))).toBe('Something went wrong. Please try again.');
    expect(aiErrorMessage(new AIError('refused', 'x'))).toMatch(/couldn't help/);
  });
});

describe('thinkingOff', () => {
  it('uses each model generation\'s own way to turn thinking off', () => {
    expect(thinkingOff('claude-haiku-5-5')).toEqual({ thinking: { type: 'disabled' } });
    expect(thinkingOff('claude-sonnet-5-5')).toEqual({ thinking: { type: 'between_tools' } });
    expect(thinkingOff('claude-sonnet-4-6')).toEqual({});
  });
});

describe('alwaysThinks', () => {
  it('is true only for models that reject turning thinking off', () => {
    expect(['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-opus-5-5'].every(alwaysThinks)).toBe(true);
    expect(['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-sonnet-4-6'].some(alwaysThinks)).toBe(false);
  });
});
