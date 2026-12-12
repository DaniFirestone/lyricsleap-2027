# Design: Vitest Unit Test Suite

**Date:** 2026-09-07  
**Status:** Approved  
**Scope:** `src/lib/` utilities + `src/ai/flows/` Zod schema contracts

---

## Problem

LyricsLeap has no test infrastructure. The highest-risk non-AI logic — `ai-cache.ts` (hashing, canonicalization, inflight coalescing, retry) — is untested. Regressions there silently break all 11 AI flows. Zod schema changes on flows are also undetected until runtime.

---

## Decision

- **Framework:** Vitest — ESM-native, zero TypeScript transform config, `@/*` alias via `vite-tsconfig-paths`, faster than Jest
- **Environment:** Node (no jsdom — no React component tests in this phase)
- **Coverage:** `@vitest/coverage-v8`
- **Scope:** pure utility logic + Zod schema contracts; AI calls are not exercised

---

## File Structure

```
vitest.config.ts                          ← new
src/
  lib/
    __tests__/
      ai-cache.test.ts                    ← new
      utils.test.ts                       ← new
      grammar-labels.test.ts              ← new
      song-tokenize.test.ts               ← new
  ai/
    flows/
      __tests__/
        schemas.test.ts                   ← new (all 11 flow schemas)
```

**Unchanged:** all source files, `src/app/actions.ts`, all components.

---

## Dependencies

**Add to `devDependencies`:**
```json
"vitest": "^3.0.0",
"@vitest/coverage-v8": "^3.0.0",
"vite-tsconfig-paths": "^5.0.0"
```

No `@types/` needed — Vitest ships its own types.

---

## `vitest.config.ts`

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

---

## `package.json` Scripts

```json
"test": "vitest run",
"test:watch": "vitest",
"test:coverage": "vitest run --coverage"
```

---

## Test File Specs

### `src/lib/__tests__/ai-cache.test.ts`

**Key exported surface:** `withCache(flowName, ttlMs, flowFn)`, `setCacheBackend(backend)`, `CacheBackend` interface.

**Mock strategy:** inject an in-memory `CacheBackend` via `setCacheBackend` — no Firebase Admin SDK, no credentials needed.

```typescript
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setCacheBackend, withCache, type CacheBackend } from '@/lib/ai-cache';

function makeMemoryBackend(): CacheBackend & { store: Map<string, unknown> } {
  const store = new Map<string, { result: unknown; expiry: number }>();
  const audits: unknown[] = [];
  return {
    store,
    async get(key) { return store.get(key) as { result: unknown; expiry: number } | null ?? null; },
    async set(key, payload) { store.set(key, payload); },
    async addAudit(entry) { audits.push(entry); },
  };
}
```

**Test cases:**

| Group | Test | What it asserts |
|---|---|---|
| Cache miss → hit | First call invokes flowFn; second call with same input returns cached result without calling flowFn again | `flowFn` called exactly once across two `withCache` calls |
| Cache key is order-independent | `{b:1, a:2}` and `{a:2, b:1}` produce a cache hit on the second call | `flowFn` called once for both |
| Cache key is order-independent (nested) | `{terms: ['b','a']}` vs `{terms: ['b','a']}` same; ordering inside arrays is preserved (not sorted) | arrays are NOT reordered |
| Expired entry | Backend returns entry with `expiry: Date.now() - 1`; should call flowFn again | `flowFn` called on stale entry |
| Inflight coalescing | Two concurrent calls with the same key; only one underlying flowFn invocation | `flowFn` call count === 1; both awaits resolve to the same value |
| Retry on 429 | flowFn throws `'429 Too Many Requests'` twice then succeeds; result is returned | `flowFn` called 3 times; no error thrown |
| No retry on non-rate-limit error | flowFn throws `new Error('parse error')`; error is rethrown immediately | `flowFn` called once; error propagates |
| Max retries exceeded | flowFn always throws 429; after 3 attempts throws | error propagates after maxRetries+1 calls |

**Note on isolation:** `inflight` and `l1Cache` are module-level. Use `beforeEach` to reset the memory backend so each test starts clean. For inflight coalescing, use `Promise.all` with two concurrent calls.

---

### `src/lib/__tests__/utils.test.ts`

`eqIgnoreCase` only (`cn` wraps clsx+tailwind-merge, tested by their own suites):

| Input | Expected |
|---|---|
| `('Hello', 'hello')` | `true` |
| `('WORLD', 'world')` | `true` |
| `('a', 'b')` | `false` |
| `(null, 'x')` | `false` |
| `('x', null)` | `false` |
| `(null, null)` | `false` |
| `(undefined, 'x')` | `false` |
| `('', '')` | `false` (empty string is falsy) |

---

### `src/lib/__tests__/grammar-labels.test.ts`

**`posLabel`:**
- `posLabel('noun')` → `'noun'`
- `posLabel('past_participle')` → `'past participle'` (underscore → space)
- `posLabel(undefined)` → `undefined`

**`conjugationPhrase`:**
- `conjugationPhrase('present', '1s')` → `"present — happening now · I"`
- `conjugationPhrase('preterite', undefined)` → `"preterite — a finished past action"` (no person suffix)
- `conjugationPhrase(undefined, '1s')` → `undefined`
- `conjugationPhrase('gerund', undefined)` → `"gerund — the '-ing' form"`
- Unknown conjugation fallback: `conjugationPhrase('something_new', '2s')` → `"something new · you (informal)"` (prettify applied)
- Unknown person fallback: `conjugationPhrase('present', 'unknown_person')` → `"present — happening now · unknown person"`

---

### `src/lib/__tests__/song-tokenize.test.ts`

**`splitLines`:**
- `'a\nb\nc'` → `['a', 'b', 'c']`
- `'a\r\nb'` → `['a', 'b']` (Windows line endings)
- `'a\rb'` → `['a', 'b']` (old Mac)
- `''` → `['']`
- `'single'` → `['single']`

**`splitWords`:**
- `'Hola mundo'` → `['Hola', 'mundo']`
- `'it\'s fine'` → `['it\'s', 'fine']` (apostrophe included in word)
- `'¡Hola!'` → `['Hola']` (punctuation stripped, Unicode letter retained)
- `'café'` → `['café']` (accented chars via `\p{L}`)
- `''` → `[]`
- `'123 456'` → `[]` (digits not matched by `\p{L}`)

---

### `src/ai/flows/__tests__/schemas.test.ts`

Import the input and output schemas from each flow file. Test `safeParse` — no `callClaude` involved.

**Pattern per flow:**

```typescript
import { describe, expect, it } from 'vitest';

describe('translate-text-flow schemas', () => {
  it('accepts valid input', () => {
    const result = TranslateTextInputSchema.safeParse({
      lines: ['Hola mundo'],
      sourceLanguage: 'Spanish',
      targetLanguage: 'English',
    });
    expect(result.success).toBe(true);
  });

  it('accepts input with optional text field', () => {
    const result = TranslateTextInputSchema.safeParse({
      text: 'Hola',
      sourceLanguage: 'Spanish',
      targetLanguage: 'English',
    });
    expect(result.success).toBe(true);
  });

  it('rejects input missing required fields', () => {
    const result = TranslateTextInputSchema.safeParse({ lines: ['x'] });
    expect(result.success).toBe(false);
  });

  it('accepts valid output', () => {
    const result = TranslateTextOutputSchema.safeParse({
      translatedLines: ['Hello world'],
    });
    expect(result.success).toBe(true);
  });
});
```

**Flows to cover (one `describe` block each):**
1. `translate-text-flow` — `TranslateTextInputSchema`, `TranslateTextOutputSchema`
2. `get-line-word-details-flow` — include a valid `WordDetailSchema` with all optional fields; test nullable array entry
3. `detect-grammar-patterns-flow` — valid and empty `patterns` array
4. `extract-vocabulary-flow` — `count` optional; `vocabulary` is `string[]`
5. `get-flashcard-details-flow` — `context` optional; `usageExamples` is `string[]`
6. `generate-examples-flow` — `count` optional
7. `cultural-context-explanation-flow` — `region`, `artist`, `genre`, `proficiencyLevel` all optional
8. `get-word-deep-dive-flow` — all output fields optional; valid sparse output accepted
9. `suggest-flashcards-flow` — `usageExamples` optional on each item
10. `vocabulary-triage-flow` — `alternateMeanings` optional; nested schema validates
11. `detect-and-translate-multilingual-flow` — `knownLanguages` optional; `lineResults` array

**Note:** Schemas are not currently exported from flow files — the plan must include a step to export them (or use `z.infer` on the exported types). Preferred approach: export the schemas alongside the types.

---

## What Is Not Tested

- React components (no jsdom in this phase)
- `callClaude` or any Anthropic API call
- Firebase read/write paths (mocked out)
- `src/app/actions.ts` server actions
- E2E user flows (Playwright available for a future phase)

---

## Verification

After implementation:
1. `npm test` — all tests pass
2. `npm run test:coverage` — coverage report generated; `src/lib/ai-cache.ts`, `src/lib/utils.ts`, `src/lib/grammar-labels.ts`, `src/lib/song-tokenize.ts` should show meaningful line coverage
3. `npm run typecheck` — still zero errors (test files included in TS check via `vitest.config.ts`)
