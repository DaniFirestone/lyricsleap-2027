import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetCached, keepCached, setCacheBackend, withCache, type CacheBackend } from '@/lib/ai-cache';

// In-memory backend — no Firebase, no credentials
function makeMemoryBackend(): CacheBackend & { _store: Map<string, { result: unknown; expiry: number }> } {
  const _store = new Map<string, { result: unknown; expiry: number }>();
  return {
    _store,
    async get(key) {
      return _store.get(key) ?? null;
    },
    async set(key, payload) {
      _store.set(key, { result: payload.result, expiry: payload.expiry });
    },
    async addAudit() {
      // no-op
    },
    async delete(key) {
      _store.delete(key);
    },
  };
}

// Each test gets a fresh backend so l1Cache entries from prior tests
// (different flowName) do not interfere
let backend: ReturnType<typeof makeMemoryBackend>;

beforeEach(() => {
  backend = makeMemoryBackend();
  setCacheBackend(backend);
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('withCache — basic caching', () => {
  it('calls flowFn on first call and caches the result', async () => {
    const flowFn = vi.fn().mockResolvedValue({ answer: 42 });
    const cached = withCache('basic-cache-test', 60_000, flowFn);

    const result = await cached({ q: 'hello' });

    expect(result).toEqual({ answer: 42 });
    expect(flowFn).toHaveBeenCalledTimes(1);
  });

  it('returns cached result on second call without invoking flowFn again', async () => {
    const flowFn = vi.fn().mockResolvedValue({ answer: 42 });
    const cached = withCache('cache-hit-test', 60_000, flowFn);

    await cached({ q: 'hello' });
    const second = await cached({ q: 'hello' });

    expect(second).toEqual({ answer: 42 });
    expect(flowFn).toHaveBeenCalledTimes(1);
  });
});

describe('withCache — cache key canonicalization', () => {
  it('treats inputs with the same keys in different order as the same cache key', async () => {
    const flowFn = vi.fn().mockResolvedValue('result');
    const cached = withCache('order-test', 60_000, flowFn);

    await cached({ b: 1, a: 2 } as any);
    await cached({ a: 2, b: 1 } as any);

    // Same canonical key — flowFn called only once
    expect(flowFn).toHaveBeenCalledTimes(1);
  });

  it('treats different inputs as different cache keys', async () => {
    const flowFn = vi.fn().mockResolvedValue('result');
    const cached = withCache('diff-key-test', 60_000, flowFn);

    await cached({ q: 'hello' } as any);
    await cached({ q: 'world' } as any);

    expect(flowFn).toHaveBeenCalledTimes(2);
  });

  it('preserves array element order (arrays are NOT sorted)', async () => {
    const flowFn = vi.fn().mockResolvedValue('result');
    const cached = withCache('array-order-test', 60_000, flowFn);

    // Same order — cache hit
    await cached({ terms: ['b', 'a'] } as any);
    await cached({ terms: ['b', 'a'] } as any);
    expect(flowFn).toHaveBeenCalledTimes(1);

    // Different order — cache miss (new flowName to avoid l1 pollution)
    const cached2 = withCache('array-order-test-2', 60_000, flowFn);
    await cached2({ terms: ['b', 'a'] } as any);
    await cached2({ terms: ['a', 'b'] } as any);
    expect(flowFn).toHaveBeenCalledTimes(3); // 1 from above + 2 new
  });
});

describe('withCache — expiry', () => {
  it('calls flowFn again after a cached entry expires', async () => {
    const flowFn = vi.fn().mockResolvedValue('fresh');
    // Set backend to return an already-expired entry
    const key = `expiry-test_${[...Array(10)].map(() => Math.random()).join('')}`;
    // We can't easily inject a pre-expired l1 entry, so use TTL of 0ms:
    // first call populates, then we advance time past expiry, second call should miss
    const cached = withCache('expiry-test', 1 /* 1ms TTL */, flowFn);

    await cached({ q: 'x' });
    expect(flowFn).toHaveBeenCalledTimes(1);

    // Advance time past the 1ms TTL
    vi.advanceTimersByTime(10);

    await cached({ q: 'x' });
    expect(flowFn).toHaveBeenCalledTimes(2);
  });
});

describe('withCache — inflight coalescing', () => {
  it('deduplicates concurrent calls with the same key to a single flowFn invocation', async () => {
    let resolveFlow!: (v: string) => void;
    const flowFn = vi.fn(
      () => new Promise<string>(resolve => { resolveFlow = resolve; })
    );
    const cached = withCache('inflight-test', 60_000, flowFn);

    // Start two concurrent calls — neither has resolved yet
    const p1 = cached({ q: 'same' } as any);
    const p2 = cached({ q: 'same' } as any);

    // Let microtasks run so both calls reach the inflight check
    await Promise.resolve();
    await Promise.resolve();

    // Resolve the underlying flowFn
    resolveFlow('coalesced');

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe('coalesced');
    expect(r2).toBe('coalesced');
    expect(flowFn).toHaveBeenCalledTimes(1);
  });
});

describe('withCache — errors', () => {
  // Retries live in the Anthropic SDK client (src/ai/client.ts), so withCache
  // passes every error straight through instead of retrying a second time.
  it('rethrows errors without retrying', async () => {
    const flowFn = vi.fn().mockRejectedValue(new Error('429 Too Many Requests'));
    const cached = withCache('no-retry-429-test', 60_000, flowFn);

    await expect(cached({ q: 'x' } as any)).rejects.toThrow('429 Too Many Requests');
    expect(flowFn).toHaveBeenCalledTimes(1);
  });

  it('does not cache a failed call', async () => {
    const flowFn = vi.fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce('ok');
    const cached = withCache('no-cache-on-error-test', 60_000, flowFn);

    await expect(cached({ q: 'x' } as any)).rejects.toThrow('boom');
    await expect(cached({ q: 'x' } as any)).resolves.toBe('ok');
    expect(flowFn).toHaveBeenCalledTimes(2);
  });
});

describe('keepCached / forgetCached', () => {
  it('keeps an answer past its normal expiry', async () => {
    const flowFn = vi.fn().mockResolvedValue({ answer: 1 });
    const cached = withCache('keep-test', 1_000, flowFn);
    await cached({ q: 'a' });

    expect(await keepCached('keep-test', { q: 'a' })).toBe(true);
    vi.advanceTimersByTime(365 * 24 * 60 * 60 * 1000);
    await cached({ q: 'a' });

    expect(flowFn).toHaveBeenCalledTimes(1);
  });

  it('waits for the first write, so the short expiry cannot land last', async () => {
    let release = () => {};
    const slow = new Promise<void>((r) => { release = r; });
    const writes: number[] = [];
    let first = true;
    setCacheBackend({
      async get() { return null; },
      async set(_key, payload) {
        if (first) { first = false; await slow; }
        writes.push(payload.expiry);
      },
      async addAudit() {},
    });
    await withCache('keep-order-test', 1_000, async () => 'x')({ q: 'a' });
    const keeping = keepCached('keep-order-test', { q: 'a' });
    release();
    await keeping;
    expect(writes).toHaveLength(2);
    expect(writes[1]).toBeGreaterThan(writes[0]);
  });

  it('says when there is nothing to keep', async () => {
    expect(await keepCached('keep-empty-test', { q: 'a' })).toBe(false);
  });

  it('forgets an answer', async () => {
    const flowFn = vi.fn().mockResolvedValue('x');
    const cached = withCache('forget-test', 60_000, flowFn);
    await cached({ q: 'a' });
    await forgetCached('forget-test', { q: 'a' });
    await cached({ q: 'a' });
    expect(flowFn).toHaveBeenCalledTimes(2);
  });
});
