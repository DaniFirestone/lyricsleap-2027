# Test Suite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire up Vitest and write unit tests covering `ai-cache.ts`, pure utilities, and Zod schema contracts for all 11 AI flows.

**Architecture:** Vitest with `vite-tsconfig-paths` for `@/*` alias resolution. Tests inject a mock `CacheBackend` via the exported `setCacheBackend` — no Firebase, no Anthropic API key needed. Schemas are exported from flow files so `schemas.test.ts` can import and parse-test them directly.

**Tech Stack:** `vitest ^3.0.0`, `@vitest/coverage-v8 ^3.0.0`, `vite-tsconfig-paths ^5.0.0`, Node environment (no jsdom)

**Spec:** `docs/superpowers/specs/2026-09-07-test-suite-design.md`

## Global Constraints

- Vitest version: `^3.0.0`
- `@vitest/coverage-v8` version: `^3.0.0`
- `vite-tsconfig-paths` version: `^5.0.0`
- Test environment: `node` (no jsdom, no React)
- `npm run typecheck` must pass with zero errors after every task
- `src/app/actions.ts` must not be modified
- No Anthropic API calls in any test — `callClaude` is never invoked

---

### Task 1: Install Vitest and wire up the test runner

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`

**Interfaces:**
- Produces: `npm test` command available; Vitest runs and exits 0 with "no tests found" or similar

- [ ] **Step 1: Install dependencies**

```bash
npm install --save-dev vitest@^3.0.0 @vitest/coverage-v8@^3.0.0 vite-tsconfig-paths@^5.0.0
```

- [ ] **Step 2: Add scripts to `package.json`**

Open `package.json`. Find the `"scripts"` block and add these three entries:

```json
"test": "vitest run",
"test:watch": "vitest",
"test:coverage": "vitest run --coverage"
```

- [ ] **Step 3: Create `vitest.config.ts`**

Create the file at the repo root (`/home/user/studio/vitest.config.ts`):

```typescript
import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/lib/**', 'src/ai/flows/**'],
      exclude: ['src/lib/firebase.ts', 'src/lib/analytics.ts'],
    },
  },
});
```

- [ ] **Step 4: Verify the runner works**

```bash
npm test
```

Expected: Vitest starts, reports something like `"no test files found"` or `"0 passed"` and exits 0. If it errors, check the `vitest.config.ts` path — it must be at the repo root alongside `package.json`.

- [ ] **Step 5: Verify typecheck still passes**

```bash
npm run typecheck
```

Expected: zero errors.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vitest.config.ts
git commit -m "chore: add vitest test runner"
```

---

### Task 2: Export schemas from all 11 flow files

The Zod schemas in each flow file are currently `const` (unexported). Task 5 imports them for contract testing. This task adds `export` to exactly the input and output schema declarations in each file — no other changes.

**Files:**
- Modify: `src/ai/flows/translate-text-flow.ts`
- Modify: `src/ai/flows/get-line-word-details-flow.ts`
- Modify: `src/ai/flows/detect-grammar-patterns-flow.ts`
- Modify: `src/ai/flows/extract-vocabulary-flow.ts`
- Modify: `src/ai/flows/get-flashcard-details-flow.ts`
- Modify: `src/ai/flows/generate-examples-flow.ts`
- Modify: `src/ai/flows/cultural-context-explanation.ts`
- Modify: `src/ai/flows/get-word-deep-dive-flow.ts`
- Modify: `src/ai/flows/suggest-flashcards-flow.ts`
- Modify: `src/ai/flows/vocabulary-triage-flow.ts`
- Modify: `src/ai/flows/detect-and-translate-multilingual-flow.ts`

**Interfaces:**
- Produces: these schema names exported and importable:
  - `TranslateTextInputSchema`, `TranslateTextOutputSchema`
  - `LineWordDetailsInputSchema`, `LineWordDetailsOutputSchema`
  - `GrammarPatternsInputSchema`, `GrammarPatternsOutputSchema`
  - `ExtractVocabularyInputSchema`, `ExtractVocabularyOutputSchema`
  - `FlashcardDetailsInputSchema`, `FlashcardDetailsOutputSchema`
  - `GenerateExamplesInputSchema`, `GenerateExamplesOutputSchema`
  - `CulturalContextExplanationInputSchema`, `CulturalContextExplanationOutputSchema`
  - `WordDeepDiveInputSchema`, `WordDeepDiveOutputSchema`
  - `SuggestFlashcardsInputSchema`, `SuggestFlashcardsOutputSchema`
  - `VocabularyTriageInputSchema`, `VocabularyTriageOutputSchema`
  - `DetectAndTranslateMultilingualInputSchema`, `DetectAndTranslateMultilingualOutputSchema`

- [ ] **Step 1: Add `export` to schemas in `translate-text-flow.ts`**

Find these two lines and add `export` before `const`:

```typescript
// before:
const TranslateTextInputSchema = z.object({
// after:
export const TranslateTextInputSchema = z.object({
```

```typescript
// before:
const TranslateTextOutputSchema = z.object({
// after:
export const TranslateTextOutputSchema = z.object({
```

- [ ] **Step 2: Add `export` to schemas in `get-line-word-details-flow.ts`**

```typescript
// before:
const LineWordDetailsInputSchema = z.object({
// after:
export const LineWordDetailsInputSchema = z.object({
```

```typescript
// before:
const LineWordDetailsOutputSchema = z.object({
// after:
export const LineWordDetailsOutputSchema = z.object({
```

- [ ] **Step 3: Add `export` to schemas in `detect-grammar-patterns-flow.ts`**

```typescript
// before:
const GrammarPatternsInputSchema = z.object({
// after:
export const GrammarPatternsInputSchema = z.object({
```

```typescript
// before:
const GrammarPatternsOutputSchema = z.object({
// after:
export const GrammarPatternsOutputSchema = z.object({
```

- [ ] **Step 4: Add `export` to schemas in `extract-vocabulary-flow.ts`**

```typescript
// before:
const ExtractVocabularyInputSchema = z.object({
// after:
export const ExtractVocabularyInputSchema = z.object({
```

```typescript
// before:
const ExtractVocabularyOutputSchema = z.object({
// after:
export const ExtractVocabularyOutputSchema = z.object({
```

- [ ] **Step 5: Add `export` to schemas in `get-flashcard-details-flow.ts`**

```typescript
// before:
const FlashcardDetailsInputSchema = z.object({
// after:
export const FlashcardDetailsInputSchema = z.object({
```

```typescript
// before:
const FlashcardDetailsOutputSchema = z.object({
// after:
export const FlashcardDetailsOutputSchema = z.object({
```

- [ ] **Step 6: Add `export` to schemas in `generate-examples-flow.ts`**

```typescript
// before:
const GenerateExamplesInputSchema = z.object({
// after:
export const GenerateExamplesInputSchema = z.object({
```

```typescript
// before:
const GenerateExamplesOutputSchema = z.object({
// after:
export const GenerateExamplesOutputSchema = z.object({
```

- [ ] **Step 7: Add `export` to schemas in `cultural-context-explanation.ts`**

```typescript
// before:
const CulturalContextExplanationInputSchema = z.object({
// after:
export const CulturalContextExplanationInputSchema = z.object({
```

```typescript
// before:
const CulturalContextExplanationOutputSchema = z.object({
// after:
export const CulturalContextExplanationOutputSchema = z.object({
```

- [ ] **Step 8: Add `export` to schemas in `get-word-deep-dive-flow.ts`**

```typescript
// before:
const WordDeepDiveInputSchema = z.object({
// after:
export const WordDeepDiveInputSchema = z.object({
```

```typescript
// before:
const WordDeepDiveOutputSchema = z.object({
// after:
export const WordDeepDiveOutputSchema = z.object({
```

- [ ] **Step 9: Add `export` to schemas in `suggest-flashcards-flow.ts`**

```typescript
// before:
const SuggestFlashcardsInputSchema = z.object({
// after:
export const SuggestFlashcardsInputSchema = z.object({
```

```typescript
// before:
const SuggestFlashcardsOutputSchema = z.object({
// after:
export const SuggestFlashcardsOutputSchema = z.object({
```

- [ ] **Step 10: Add `export` to schemas in `vocabulary-triage-flow.ts`**

```typescript
// before:
const VocabularyTriageInputSchema = z.object({
// after:
export const VocabularyTriageInputSchema = z.object({
```

```typescript
// before:
const VocabularyTriageOutputSchema = z.object({
// after:
export const VocabularyTriageOutputSchema = z.object({
```

- [ ] **Step 11: Add `export` to schemas in `detect-and-translate-multilingual-flow.ts`**

```typescript
// before:
const DetectAndTranslateMultilingualInputSchema = z.object({
// after:
export const DetectAndTranslateMultilingualInputSchema = z.object({
```

```typescript
// before:
const DetectAndTranslateMultilingualOutputSchema = z.object({
// after:
export const DetectAndTranslateMultilingualOutputSchema = z.object({
```

- [ ] **Step 12: Verify typecheck passes**

```bash
npm run typecheck
```

Expected: zero errors. Adding `export` to a `const` never breaks types.

- [ ] **Step 13: Commit**

```bash
git add src/ai/flows/
git commit -m "feat: export Zod schemas from all 11 flow files for testing"
```

---

### Task 3: Write `ai-cache.test.ts`

This is the highest-value test file. `ai-cache.ts` exports `withCache`, `setCacheBackend`, and `CacheBackend`. We inject an in-memory backend so no Firebase credentials are needed. Module-level state (`l1Cache`, `inflight`) is isolated per-test by using unique `flowName` strings.

**Files:**
- Create: `src/lib/__tests__/ai-cache.test.ts`

**Interfaces:**
- Consumes: `withCache`, `setCacheBackend`, `CacheBackend` from `@/lib/ai-cache`

- [ ] **Step 1: Create `src/lib/__tests__/ai-cache.test.ts`**

```typescript
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCacheBackend, withCache, type CacheBackend } from '@/lib/ai-cache';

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

describe('withCache — retry behavior', () => {
  it('retries on 429 and succeeds after transient rate-limit errors', async () => {
    const flowFn = vi.fn()
      .mockRejectedValueOnce(new Error('429 Too Many Requests'))
      .mockRejectedValueOnce(new Error('429 Too Many Requests'))
      .mockResolvedValueOnce('success');

    const cached = withCache('retry-429-test', 60_000, flowFn);

    // Run the call — it will retry internally with setTimeout delays
    const resultPromise = cached({ q: 'x' } as any);

    // Advance through both retry delays (2^1 * 1000ms and 2^2 * 1000ms)
    await vi.advanceTimersByTimeAsync(2_000);
    await vi.advanceTimersByTimeAsync(4_000);

    const result = await resultPromise;
    expect(result).toBe('success');
    expect(flowFn).toHaveBeenCalledTimes(3);
  });

  it('does NOT retry on non-rate-limit errors', async () => {
    const flowFn = vi.fn().mockRejectedValue(new Error('Zod parse failure'));
    const cached = withCache('no-retry-test', 60_000, flowFn);

    await expect(cached({ q: 'x' } as any)).rejects.toThrow('Zod parse failure');
    expect(flowFn).toHaveBeenCalledTimes(1);
  });

  it('exhausts retries and rethrows after max 429 failures', async () => {
    const flowFn = vi.fn().mockRejectedValue(new Error('429 Too Many Requests'));
    const cached = withCache('max-retry-test', 60_000, flowFn);

    const resultPromise = cached({ q: 'x' } as any);

    // Advance through all retry delays
    await vi.advanceTimersByTimeAsync(2_000);
    await vi.advanceTimersByTimeAsync(4_000);

    await expect(resultPromise).rejects.toThrow('429 Too Many Requests');
    // Initial attempt + 2 retries = 3 total
    expect(flowFn).toHaveBeenCalledTimes(3);
  });
});
```

- [ ] **Step 2: Run the tests**

```bash
npm test src/lib/__tests__/ai-cache.test.ts
```

Expected: all 8 tests pass. If any fail, read the error message — the most likely issues are:
- Inflight coalescing test: if `flowFn` is called twice, the two calls didn't overlap. Add more `await Promise.resolve()` calls after starting p1/p2.
- Retry tests: if timers don't advance far enough, increase the `advanceTimersByTimeAsync` values.

- [ ] **Step 3: Commit**

```bash
git add src/lib/__tests__/ai-cache.test.ts
git commit -m "test: add ai-cache unit tests (caching, coalescing, retry)"
```

---

### Task 4: Write pure utility tests

Three small files covering `utils.ts`, `grammar-labels.ts`, and `song-tokenize.ts`. No mocks needed — these are pure functions.

**Files:**
- Create: `src/lib/__tests__/utils.test.ts`
- Create: `src/lib/__tests__/grammar-labels.test.ts`
- Create: `src/lib/__tests__/song-tokenize.test.ts`

**Interfaces:**
- Consumes: `eqIgnoreCase` from `@/lib/utils`; `posLabel`, `conjugationPhrase` from `@/lib/grammar-labels`; `splitLines`, `splitWords` from `@/lib/song-tokenize`

- [ ] **Step 1: Create `src/lib/__tests__/utils.test.ts`**

```typescript
import { describe, expect, it } from 'vitest';
import { eqIgnoreCase } from '@/lib/utils';

describe('eqIgnoreCase', () => {
  it('returns true for strings that differ only in case', () => {
    expect(eqIgnoreCase('Hello', 'hello')).toBe(true);
    expect(eqIgnoreCase('WORLD', 'world')).toBe(true);
    expect(eqIgnoreCase('MiXeD', 'mixed')).toBe(true);
  });

  it('returns false for genuinely different strings', () => {
    expect(eqIgnoreCase('a', 'b')).toBe(false);
  });

  it('returns false when either argument is null', () => {
    expect(eqIgnoreCase(null, 'x')).toBe(false);
    expect(eqIgnoreCase('x', null)).toBe(false);
  });

  it('returns false when either argument is undefined', () => {
    expect(eqIgnoreCase(undefined, 'x')).toBe(false);
    expect(eqIgnoreCase('x', undefined)).toBe(false);
  });

  it('returns false when both arguments are null', () => {
    expect(eqIgnoreCase(null, null)).toBe(false);
  });

  it('returns false for empty strings (falsy)', () => {
    expect(eqIgnoreCase('', '')).toBe(false);
    expect(eqIgnoreCase('', 'x')).toBe(false);
  });
});
```

- [ ] **Step 2: Create `src/lib/__tests__/grammar-labels.test.ts`**

```typescript
import { describe, expect, it } from 'vitest';
import { conjugationPhrase, posLabel } from '@/lib/grammar-labels';

describe('posLabel', () => {
  it('returns the key unchanged for single-word parts of speech', () => {
    expect(posLabel('noun')).toBe('noun');
    expect(posLabel('verb')).toBe('verb');
  });

  it('converts underscores to spaces', () => {
    expect(posLabel('past_participle')).toBe('past participle');
    expect(posLabel('present_subjunctive')).toBe('present subjunctive');
  });

  it('returns undefined when passed undefined', () => {
    expect(posLabel(undefined)).toBeUndefined();
  });
});

describe('conjugationPhrase', () => {
  it('returns the full phrase with person when both are provided', () => {
    expect(conjugationPhrase('present', '1s')).toBe('present — happening now · I');
    expect(conjugationPhrase('preterite', '3s')).toBe('preterite — a finished past action · he / she / it');
  });

  it('returns the phrase without person suffix when person is undefined', () => {
    expect(conjugationPhrase('gerund', undefined)).toBe("gerund — the '-ing' form");
    expect(conjugationPhrase('preterite', undefined)).toBe('preterite — a finished past action');
  });

  it('returns undefined when conjugation is undefined', () => {
    expect(conjugationPhrase(undefined, '1s')).toBeUndefined();
    expect(conjugationPhrase(undefined, undefined)).toBeUndefined();
  });

  it('falls back to prettify() for unknown conjugation values', () => {
    expect(conjugationPhrase('something_new', undefined)).toBe('something new');
  });

  it('falls back to prettify() for unknown person values', () => {
    expect(conjugationPhrase('present', 'unknown_person')).toBe('present — happening now · unknown person');
  });
});
```

- [ ] **Step 3: Create `src/lib/__tests__/song-tokenize.test.ts`**

```typescript
import { describe, expect, it } from 'vitest';
import { splitLines, splitWords } from '@/lib/song-tokenize';

describe('splitLines', () => {
  it('splits on Unix newlines', () => {
    expect(splitLines('a\nb\nc')).toEqual(['a', 'b', 'c']);
  });

  it('splits on Windows CRLF line endings', () => {
    expect(splitLines('a\r\nb')).toEqual(['a', 'b']);
  });

  it('splits on old Mac CR line endings', () => {
    expect(splitLines('a\rb')).toEqual(['a', 'b']);
  });

  it('returns a single-element array for text with no newlines', () => {
    expect(splitLines('single')).toEqual(['single']);
  });

  it('returns a single empty string for empty input', () => {
    expect(splitLines('')).toEqual(['']);
  });
});

describe('splitWords', () => {
  it('splits a basic sentence into words', () => {
    expect(splitWords('Hola mundo')).toEqual(['Hola', 'mundo']);
  });

  it('includes apostrophes inside words', () => {
    expect(splitWords("it's fine")).toEqual(["it's", 'fine']);
  });

  it('strips surrounding punctuation', () => {
    expect(splitWords('¡Hola!')).toEqual(['Hola']);
    expect(splitWords('"hello"')).toEqual(['hello']);
  });

  it('handles accented characters via Unicode letter class', () => {
    expect(splitWords('café')).toEqual(['café']);
    expect(splitWords('niño')).toEqual(['niño']);
  });

  it('returns an empty array for input with no letters', () => {
    expect(splitWords('123 456')).toEqual([]);
    expect(splitWords('')).toEqual([]);
    expect(splitWords('...')).toEqual([]);
  });
});
```

- [ ] **Step 4: Run all tests**

```bash
npm test
```

Expected: all tests in all three files pass. If `posLabel` or `conjugationPhrase` tests fail, double-check the exact strings in `CONJUGATION_LABELS` and `PERSON_LABELS` in `src/lib/grammar-labels.ts` — the test values above are copied from the source.

- [ ] **Step 5: Commit**

```bash
git add src/lib/__tests__/
git commit -m "test: add unit tests for utils, grammar-labels, and song-tokenize"
```

---

### Task 5: Write schema contract tests for all 11 flows

One `describe` block per flow. Each block tests: valid input parses, required fields enforced, optional fields accepted when present, valid output parses. No `callClaude` — pure Zod.

**Files:**
- Create: `src/ai/flows/__tests__/schemas.test.ts`

**Interfaces:**
- Consumes: all 22 exported schemas from Task 2

- [ ] **Step 1: Create `src/ai/flows/__tests__/schemas.test.ts`**

```typescript
import { describe, expect, it } from 'vitest';

import {
  TranslateTextInputSchema,
  TranslateTextOutputSchema,
} from '@/ai/flows/translate-text-flow';
import {
  LineWordDetailsInputSchema,
  LineWordDetailsOutputSchema,
} from '@/ai/flows/get-line-word-details-flow';
import {
  GrammarPatternsInputSchema,
  GrammarPatternsOutputSchema,
} from '@/ai/flows/detect-grammar-patterns-flow';
import {
  ExtractVocabularyInputSchema,
  ExtractVocabularyOutputSchema,
} from '@/ai/flows/extract-vocabulary-flow';
import {
  FlashcardDetailsInputSchema,
  FlashcardDetailsOutputSchema,
} from '@/ai/flows/get-flashcard-details-flow';
import {
  GenerateExamplesInputSchema,
  GenerateExamplesOutputSchema,
} from '@/ai/flows/generate-examples-flow';
import {
  CulturalContextExplanationInputSchema,
  CulturalContextExplanationOutputSchema,
} from '@/ai/flows/cultural-context-explanation';
import {
  WordDeepDiveInputSchema,
  WordDeepDiveOutputSchema,
} from '@/ai/flows/get-word-deep-dive-flow';
import {
  SuggestFlashcardsInputSchema,
  SuggestFlashcardsOutputSchema,
} from '@/ai/flows/suggest-flashcards-flow';
import {
  VocabularyTriageInputSchema,
  VocabularyTriageOutputSchema,
} from '@/ai/flows/vocabulary-triage-flow';
import {
  DetectAndTranslateMultilingualInputSchema,
  DetectAndTranslateMultilingualOutputSchema,
} from '@/ai/flows/detect-and-translate-multilingual-flow';

// ─── translate-text-flow ────────────────────────────────────────────────────

describe('TranslateTextInputSchema', () => {
  it('accepts input with lines array', () => {
    expect(TranslateTextInputSchema.safeParse({
      lines: ['Hola mundo'],
      sourceLanguage: 'Spanish',
      targetLanguage: 'English',
    }).success).toBe(true);
  });

  it('accepts input with deprecated text field', () => {
    expect(TranslateTextInputSchema.safeParse({
      text: 'Hola',
      sourceLanguage: 'Spanish',
      targetLanguage: 'English',
    }).success).toBe(true);
  });

  it('rejects input missing sourceLanguage', () => {
    expect(TranslateTextInputSchema.safeParse({
      lines: ['Hola'],
      targetLanguage: 'English',
    }).success).toBe(false);
  });
});

describe('TranslateTextOutputSchema', () => {
  it('accepts valid output', () => {
    expect(TranslateTextOutputSchema.safeParse({
      translatedLines: ['Hello world'],
    }).success).toBe(true);
  });

  it('rejects output missing translatedLines', () => {
    expect(TranslateTextOutputSchema.safeParse({}).success).toBe(false);
  });
});

// ─── get-line-word-details-flow ──────────────────────────────────────────────

describe('LineWordDetailsInputSchema', () => {
  it('accepts input with required fields', () => {
    expect(LineWordDetailsInputSchema.safeParse({
      terms: ['correr', 'rápido'],
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts input with optional context', () => {
    expect(LineWordDetailsInputSchema.safeParse({
      terms: ['correr'],
      language: 'Spanish',
      context: 'Voy a correr mañana',
    }).success).toBe(true);
  });

  it('rejects input missing language', () => {
    expect(LineWordDetailsInputSchema.safeParse({
      terms: ['correr'],
    }).success).toBe(false);
  });
});

describe('LineWordDetailsOutputSchema', () => {
  it('accepts valid output with a detail object', () => {
    expect(LineWordDetailsOutputSchema.safeParse({
      details: [{
        word: 'correr',
        translation: 'to run',
        partOfSpeech: 'verb',
        rootWord: 'correr',
        conjugation: 'infinitive',
      }],
    }).success).toBe(true);
  });

  it('accepts null entries in the details array', () => {
    expect(LineWordDetailsOutputSchema.safeParse({
      details: [null],
    }).success).toBe(true);
  });
});

// ─── detect-grammar-patterns-flow ────────────────────────────────────────────

describe('GrammarPatternsInputSchema', () => {
  it('accepts required fields', () => {
    expect(GrammarPatternsInputSchema.safeParse({
      text: 'Ojalá que llueva',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional proficiencyLevel', () => {
    expect(GrammarPatternsInputSchema.safeParse({
      text: 'Ojalá que llueva',
      language: 'Spanish',
      proficiencyLevel: 'intermediate',
    }).success).toBe(true);
  });
});

describe('GrammarPatternsOutputSchema', () => {
  it('accepts an empty patterns array', () => {
    expect(GrammarPatternsOutputSchema.safeParse({ patterns: [] }).success).toBe(true);
  });

  it('accepts patterns with all fields', () => {
    expect(GrammarPatternsOutputSchema.safeParse({
      patterns: [{
        patternName: 'Subjunctive Mood',
        explanation: 'Used to express wishes',
        example: 'Ojalá que llueva',
        learnerTip: 'Use after ojalá',
      }],
    }).success).toBe(true);
  });
});

// ─── extract-vocabulary-flow ──────────────────────────────────────────────────

describe('ExtractVocabularyInputSchema', () => {
  it('accepts required fields only', () => {
    expect(ExtractVocabularyInputSchema.safeParse({
      text: 'La vida es bella',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional count', () => {
    expect(ExtractVocabularyInputSchema.safeParse({
      text: 'La vida es bella',
      language: 'Spanish',
      count: 15,
    }).success).toBe(true);
  });
});

describe('ExtractVocabularyOutputSchema', () => {
  it('accepts a list of vocabulary strings', () => {
    expect(ExtractVocabularyOutputSchema.safeParse({
      vocabulary: ['vida', 'bella'],
    }).success).toBe(true);
  });

  it('accepts an empty vocabulary array', () => {
    expect(ExtractVocabularyOutputSchema.safeParse({ vocabulary: [] }).success).toBe(true);
  });
});

// ─── get-flashcard-details-flow ───────────────────────────────────────────────

describe('FlashcardDetailsInputSchema', () => {
  it('accepts required fields only', () => {
    expect(FlashcardDetailsInputSchema.safeParse({
      term: 'lluvia',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional context', () => {
    expect(FlashcardDetailsInputSchema.safeParse({
      term: 'lluvia',
      language: 'Spanish',
      context: 'La lluvia cae fuerte',
    }).success).toBe(true);
  });
});

describe('FlashcardDetailsOutputSchema', () => {
  it('accepts valid output with usage examples', () => {
    expect(FlashcardDetailsOutputSchema.safeParse({
      usageExamples: ['Está lloviendo. (It is raining.)', 'Me gusta la lluvia. (I like rain.)'],
    }).success).toBe(true);
  });

  it('accepts optional rootWord', () => {
    expect(FlashcardDetailsOutputSchema.safeParse({
      rootWord: 'llover',
      usageExamples: ['La lluvia cae. (Rain falls.)'],
    }).success).toBe(true);
  });
});

// ─── generate-examples-flow ───────────────────────────────────────────────────

describe('GenerateExamplesInputSchema', () => {
  it('accepts required fields only', () => {
    expect(GenerateExamplesInputSchema.safeParse({
      term: 'correr',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional count and context', () => {
    expect(GenerateExamplesInputSchema.safeParse({
      term: 'correr',
      language: 'Spanish',
      count: 4,
      context: 'Yo corro todos los días',
    }).success).toBe(true);
  });
});

describe('GenerateExamplesOutputSchema', () => {
  it('accepts a list of example strings', () => {
    expect(GenerateExamplesOutputSchema.safeParse({
      examples: ['Corro cada mañana. (I run every morning.)'],
    }).success).toBe(true);
  });
});

// ─── cultural-context-explanation ────────────────────────────────────────────

describe('CulturalContextExplanationInputSchema', () => {
  it('accepts required fields only', () => {
    expect(CulturalContextExplanationInputSchema.safeParse({
      text: 'Perreo intenso en la disco',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts all optional metadata fields', () => {
    expect(CulturalContextExplanationInputSchema.safeParse({
      text: 'Perreo intenso en la disco',
      language: 'Spanish',
      region: 'Puerto Rico',
      artist: 'Bad Bunny',
      genre: 'reggaeton',
      proficiencyLevel: 'beginner',
    }).success).toBe(true);
  });
});

describe('CulturalContextExplanationOutputSchema', () => {
  it('accepts an empty explanations array', () => {
    expect(CulturalContextExplanationOutputSchema.safeParse({
      explanations: [],
    }).success).toBe(true);
  });

  it('accepts explanations with usage examples', () => {
    expect(CulturalContextExplanationOutputSchema.safeParse({
      explanations: [{
        term: 'perreo',
        explanation: 'A style of reggaeton dancing',
        usageExamples: ['Vamos a perrear. (Let\'s dance.)'],
      }],
    }).success).toBe(true);
  });
});

// ─── get-word-deep-dive-flow ──────────────────────────────────────────────────

describe('WordDeepDiveInputSchema', () => {
  it('accepts required fields only', () => {
    expect(WordDeepDiveInputSchema.safeParse({
      term: 'chévere',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts all optional fields', () => {
    expect(WordDeepDiveInputSchema.safeParse({
      term: 'chévere',
      language: 'Spanish',
      context: 'Qué chévere eso',
      artist: 'Calle 13',
      genre: 'rap',
      proficiencyLevel: 'advanced',
    }).success).toBe(true);
  });
});

describe('WordDeepDiveOutputSchema', () => {
  it('accepts a sparse output (all fields optional)', () => {
    expect(WordDeepDiveOutputSchema.safeParse({}).success).toBe(true);
  });

  it('accepts a fully populated output', () => {
    expect(WordDeepDiveOutputSchema.safeParse({
      etymology: 'From Caribbean Spanish',
      partOfSpeech: 'adjective',
      rootWord: 'chévere',
      nuances: 'Broadly positive slang',
      commonMistakes: 'Not used in all Spanish-speaking countries',
      synonyms: ['genial', 'bacán'],
      antonyms: ['horrible'],
      usageExamples: ['¡Qué chévere! (How cool!)'],
      analysis: 'Common in Caribbean Spanish',
    }).success).toBe(true);
  });
});

// ─── suggest-flashcards-flow ──────────────────────────────────────────────────

describe('SuggestFlashcardsInputSchema', () => {
  it('accepts required fields', () => {
    expect(SuggestFlashcardsInputSchema.safeParse({
      text: 'La cumbia es un género musical',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional count and proficiencyLevel', () => {
    expect(SuggestFlashcardsInputSchema.safeParse({
      text: 'La cumbia es un género musical',
      language: 'Spanish',
      count: 5,
      proficiencyLevel: 'beginner',
    }).success).toBe(true);
  });
});

describe('SuggestFlashcardsOutputSchema', () => {
  it('accepts an empty suggestions array', () => {
    expect(SuggestFlashcardsOutputSchema.safeParse({ suggestions: [] }).success).toBe(true);
  });

  it('accepts suggestions with optional usageExamples', () => {
    expect(SuggestFlashcardsOutputSchema.safeParse({
      suggestions: [{
        term: 'cumbia',
        explanation: 'A genre of Latin music',
        usageExamples: ['La cumbia es bailable. (Cumbia is danceable.)'],
      }],
    }).success).toBe(true);
  });

  it('accepts suggestions without usageExamples', () => {
    expect(SuggestFlashcardsOutputSchema.safeParse({
      suggestions: [{ term: 'cumbia', explanation: 'A genre of Latin music' }],
    }).success).toBe(true);
  });
});

// ─── vocabulary-triage-flow ───────────────────────────────────────────────────

describe('VocabularyTriageInputSchema', () => {
  it('accepts required fields', () => {
    expect(VocabularyTriageInputSchema.safeParse({
      text: 'El amor es la fuerza más poderosa',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional count and proficiencyLevel', () => {
    expect(VocabularyTriageInputSchema.safeParse({
      text: 'El amor es la fuerza más poderosa',
      language: 'Spanish',
      count: 20,
      proficiencyLevel: 'intermediate',
    }).success).toBe(true);
  });
});

describe('VocabularyTriageOutputSchema', () => {
  it('accepts a valid items array', () => {
    expect(VocabularyTriageOutputSchema.safeParse({
      items: [{
        term: 'fuerza',
        translation: 'strength',
        rootWord: 'fuerza',
        partOfSpeech: 'noun',
      }],
    }).success).toBe(true);
  });

  it('accepts items with nested alternateMeanings', () => {
    expect(VocabularyTriageOutputSchema.safeParse({
      items: [{
        term: 'amor',
        translation: 'love',
        alternateMeanings: [{
          meaning: 'affection',
          partOfSpeech: 'noun',
          notes: 'broader sense',
        }],
      }],
    }).success).toBe(true);
  });

  it('accepts an empty items array', () => {
    expect(VocabularyTriageOutputSchema.safeParse({ items: [] }).success).toBe(true);
  });
});

// ─── detect-and-translate-multilingual-flow ───────────────────────────────────

describe('DetectAndTranslateMultilingualInputSchema', () => {
  it('accepts required lines array', () => {
    expect(DetectAndTranslateMultilingualInputSchema.safeParse({
      lines: ['Hola', 'Hello', 'Ciao'],
    }).success).toBe(true);
  });

  it('accepts optional knownLanguages', () => {
    expect(DetectAndTranslateMultilingualInputSchema.safeParse({
      lines: ['Hola', 'Hello'],
      knownLanguages: 'Spanish, English',
    }).success).toBe(true);
  });
});

describe('DetectAndTranslateMultilingualOutputSchema', () => {
  it('accepts valid lineResults', () => {
    expect(DetectAndTranslateMultilingualOutputSchema.safeParse({
      lineResults: [{
        originalLine: 'Hola',
        detectedLanguage: 'es',
        detectedLanguageName: 'Spanish',
        translation: 'Hello',
      }],
    }).success).toBe(true);
  });

  it('accepts an empty lineResults array', () => {
    expect(DetectAndTranslateMultilingualOutputSchema.safeParse({
      lineResults: [],
    }).success).toBe(true);
  });
});
```

- [ ] **Step 2: Run all tests**

```bash
npm test
```

Expected: all tests pass across all 5 test files. Common failure modes:
- Import error `"Cannot find module '@/ai/flows/...' "` — Task 2 was not completed (schemas not exported). Fix by re-running Task 2.
- `"'use server'" directive error` — Vitest may flag `'use server'` at the top of flow files. If this happens, the `vite-tsconfig-paths` plugin in `vitest.config.ts` handles it correctly for Node environment. If it still fails, add `server: { hmr: false }` to `vitest.config.ts`'s `test` block.

- [ ] **Step 3: Run coverage**

```bash
npm run test:coverage
```

Expected: a coverage report is printed. `src/lib/ai-cache.ts`, `src/lib/utils.ts`, `src/lib/grammar-labels.ts`, `src/lib/song-tokenize.ts` should all show meaningful line coverage (80%+).

- [ ] **Step 4: Verify typecheck still passes**

```bash
npm run typecheck
```

Expected: zero errors.

- [ ] **Step 5: Commit**

```bash
git add src/ai/flows/__tests__/schemas.test.ts
git commit -m "test: add Zod schema contract tests for all 11 AI flows"
```
