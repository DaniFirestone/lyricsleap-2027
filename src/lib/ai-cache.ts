import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { trackUsage, type CallUsage } from '@/ai/usage';

export interface CacheBackend {
  get(key: string): Promise<{ result: unknown; expiry: number } | null>;
  set(key: string, payload: { result: unknown; expiry: number; updatedAt: number }): Promise<void>;
  addAudit(entry: Record<string, unknown>): Promise<void>;
  delete?(key: string): Promise<void>;
}

const PROJECT_ID = 'lyricsleap-2027';

let adminDb: Firestore | null = null;
let adminInitFailed = false;

function getAdminDb(): Firestore {
  if (adminDb) return adminDb;
  if (adminInitFailed) {
    throw new Error('Firebase Admin init previously failed');
  }
  try {
    if (getApps().length === 0) {
      initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
    }
    adminDb = getFirestore();
    return adminDb;
  } catch (err) {
    adminInitFailed = true;
    console.warn(
      '[ai-cache] Firebase Admin init failed — caching and audit logging disabled. ' +
        'Set GOOGLE_APPLICATION_CREDENTIALS or run `gcloud auth application-default login`. Error:',
      err,
    );
    throw err;
  }
}

const adminBackend: CacheBackend = {
  async get(key) {
    const snap = await getAdminDb().collection('ai_cache').doc(key).get();
    if (!snap.exists) return null;
    const data = snap.data();
    if (!data) return null;
    return { result: data.result, expiry: data.expiry };
  },
  async set(key, payload) {
    await getAdminDb().collection('ai_cache').doc(key).set(payload);
  },
  async addAudit(entry) {
    await getAdminDb().collection('ai_audit_logs').add(entry);
  },
  async delete(key) {
    await getAdminDb().collection('ai_cache').doc(key).delete();
  },
};

/** In-process only: used locally when no Google credentials are available. */
const noopBackend: CacheBackend = {
  async get() { return null; },
  async set() {},
  async addAudit() {},
};

/**
 * Firestore is used when running on Google Cloud (App Hosting sets K_SERVICE)
 * or when credentials/emulator are configured. Otherwise local dev would wait
 * on a credentials lookup for every call and spam errors, so the L1 memory
 * cache is used alone.
 */
export const hasFirestoreAccess = Boolean(
  process.env.K_SERVICE || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIRESTORE_EMULATOR_HOST,
);

let backend: CacheBackend = hasFirestoreAccess ? adminBackend : noopBackend;

export function setCacheBackend(b: CacheBackend): void {
  backend = b;
}

const l1Cache = new Map<string, { result: unknown; expiry: number }>();
const inflight = new Map<string, Promise<unknown>>();
/** Cache writes still on their way, so a later write to the same key can wait its turn. */
const pendingWrites = new Map<string, Promise<void>>();

export const CACHE_TTL = {
  translation: 7 * 24 * 60 * 60 * 1000,
  wordDetails: 7 * 24 * 60 * 60 * 1000,
  examples: 7 * 24 * 60 * 60 * 1000,
  multilingual: 7 * 24 * 60 * 60 * 1000,
  deepDive: 5 * 24 * 60 * 60 * 1000,
  grammarPatterns: 5 * 24 * 60 * 60 * 1000,
  songAnalysis: 7 * 24 * 60 * 60 * 1000,
  vocabularyTriage: 3 * 24 * 60 * 60 * 1000,
};

function djb2Hash(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = canonicalize((value as Record<string, unknown>)[key]);
        return acc;
      }, {});
  }
  return value;
}

function sortedStringify(obj: unknown): string {
  return JSON.stringify(canonicalize(obj));
}

export function makeCacheKey(flowName: string, input: unknown): string {
  return `${flowName}_${djb2Hash(sortedStringify(input))}`;
}

async function getCachedResult<T>(key: string): Promise<{ value: T } | null> {
  const l1Entry = l1Cache.get(key);
  if (l1Entry && l1Entry.expiry > Date.now()) {
    return { value: l1Entry.result as T };
  }
  if (l1Entry) {
    l1Cache.delete(key);
  }

  try {
    const entry = await backend.get(key);
    if (entry && entry.expiry > Date.now()) {
      l1Cache.set(key, entry);
      return { value: entry.result as T };
    }
  } catch (error) {
    console.error('Cache read error:', error);
  }

  return null;
}

function setCachedResult(key: string, result: unknown, ttlMs: number): void {
  const expiry = Date.now() + ttlMs;
  l1Cache.set(key, { result, expiry });
  const write: Promise<void> = backend
    .set(key, { result, expiry, updatedAt: Date.now() })
    .catch((error) => {
      console.error('Cache write error:', error);
    })
    .finally(() => {
      if (pendingWrites.get(key) === write) pendingWrites.delete(key);
    });
  pendingWrites.set(key, write);
}

/** Expiry for answers that should never be dropped (year 9999). */
const KEEP_FOREVER = 253402300799000;

/**
 * Keeps an already cached answer for good instead of its normal TTL (library
 * songs use this). Returns false when there is no cached answer to keep.
 * Throws if the write fails, so the caller can say so.
 */
export async function keepCached(flowName: string, input: unknown): Promise<boolean> {
  const key = makeCacheKey(flowName, input);
  const cached = await getCachedResult(key);
  if (!cached) return false;
  await pendingWrites.get(key);
  await backend.set(key, { result: cached.value, expiry: KEEP_FOREVER, updatedAt: Date.now() });
  l1Cache.set(key, { result: cached.value, expiry: KEEP_FOREVER });
  return true;
}

/** Removes a cached answer. */
export async function forgetCached(flowName: string, input: unknown): Promise<void> {
  const key = makeCacheKey(flowName, input);
  await pendingWrites.get(key);
  l1Cache.delete(key);
  await backend.delete?.(key);
}

function summarizeUsage(usage: CallUsage[], durationMs: number): Record<string, unknown> {
  const sum = (k: 'inputTokens' | 'outputTokens' | 'cacheReadTokens' | 'cacheWriteTokens' | 'costUsd') =>
    usage.reduce((acc, u) => acc + u[k], 0);
  return {
    durationMs,
    model: [...new Set(usage.map((u) => u.model))].join(',') || null,
    calls: usage.length,
    inputTokens: sum('inputTokens'),
    outputTokens: sum('outputTokens'),
    cacheReadTokens: sum('cacheReadTokens'),
    cacheWriteTokens: sum('cacheWriteTokens'),
    costUsd: Number(sum('costUsd').toFixed(6)),
  };
}

async function logAudit(
  flowName: string,
  input: unknown,
  output: unknown,
  metrics: Record<string, unknown> = {},
): Promise<void> {
  try {
    await backend.addAudit({
      flowName,
      input,
      output,
      ...metrics,
      timestamp: Date.now(),
      environment: process.env.NODE_ENV || 'development',
      persistent: true,
    });
  } catch (error) {
    console.error('Audit logging failed:', error);
  }
}

export function withCache<I, O>(
  flowName: string,
  ttlMs: number,
  flowFn: (input: I) => Promise<O>
): (input: I) => Promise<O> {
  return async (input: I): Promise<O> => {
    const key = makeCacheKey(flowName, input);

    const cached = await getCachedResult<O>(key);
    if (cached !== null) {
      return cached.value;
    }

    const existing = inflight.get(key);
    if (existing) {
      return existing as Promise<O>;
    }

    // Retries for rate limits, overload and timeouts happen inside the
    // Anthropic SDK (src/ai/client.ts), so there is no second retry loop here.
    const promise = (async () => {
      const started = Date.now();
      try {
        const { result, usage } = await trackUsage(() => flowFn(input));
        setCachedResult(key, result, ttlMs);
        logAudit(flowName, input, result, summarizeUsage(usage, Date.now() - started));
        return result;
      } catch (error) {
        logAudit(flowName, input, null, {
          durationMs: Date.now() - started,
          error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
        });
        throw error;
      }
    })();

    inflight.set(key, promise);
    try {
      return await promise;
    } finally {
      inflight.delete(key);
    }
  };
}
