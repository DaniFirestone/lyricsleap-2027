import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export interface CacheBackend {
  get(key: string): Promise<{ result: unknown; expiry: number } | null>;
  set(key: string, payload: { result: unknown; expiry: number; updatedAt: number }): Promise<void>;
  addAudit(entry: Record<string, unknown>): Promise<void>;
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
const hasFirestoreAccess = Boolean(
  process.env.K_SERVICE || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIRESTORE_EMULATOR_HOST,
);

let backend: CacheBackend = hasFirestoreAccess ? adminBackend : noopBackend;

export function setCacheBackend(b: CacheBackend): void {
  backend = b;
}

const l1Cache = new Map<string, { result: unknown; expiry: number }>();
const inflight = new Map<string, Promise<unknown>>();

export const CACHE_TTL = {
  translation: 7 * 24 * 60 * 60 * 1000,
  wordDetails: 7 * 24 * 60 * 60 * 1000,
  flashcardDetails: 7 * 24 * 60 * 60 * 1000,
  examples: 7 * 24 * 60 * 60 * 1000,
  multilingual: 7 * 24 * 60 * 60 * 1000,
  deepDive: 5 * 24 * 60 * 60 * 1000,
  grammarPatterns: 5 * 24 * 60 * 60 * 1000,
  culturalContext: 3 * 24 * 60 * 60 * 1000,
  flashcardSuggestions: 3 * 24 * 60 * 60 * 1000,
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

function makeCacheKey(flowName: string, input: unknown): string {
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
  backend.set(key, { result, expiry, updatedAt: Date.now() }).catch((error) => {
    console.error('Cache write error:', error);
  });
}

async function logAudit(flowName: string, input: unknown, output: unknown): Promise<void> {
  try {
    await backend.addAudit({
      flowName,
      input,
      output,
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

    const promise = (async () => {
      let retries = 0;
      const maxRetries = 2;

      while (retries <= maxRetries) {
        try {
          const result = await flowFn(input);
          setCachedResult(key, result, ttlMs);
          logAudit(flowName, input, result);
          return result;
        } catch (error) {
          const errorStr = String(error);
          const isRateLimit = errorStr.includes('429') || errorStr.toLowerCase().includes('too many requests');

          if (isRateLimit && retries < maxRetries) {
            retries++;
            const waitTime = 1000 * Math.pow(2, retries);
            await new Promise(resolve => setTimeout(resolve, waitTime));
            continue;
          }

          throw error;
        }
      }

      throw new Error('Max retries exceeded for AI flow');
    })();

    inflight.set(key, promise);
    try {
      return await promise;
    } finally {
      inflight.delete(key);
    }
  };
}
