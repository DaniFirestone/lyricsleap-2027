# Design: Replace Genkit + Gemini with Anthropic SDK (Claude Sonnet 4.6)

**Date:** 2026-09-07  
**Status:** Approved  
**Scope:** AI layer only — `src/ai/`, `package.json`, env vars

---

## Problem

LyricsLeap uses Genkit + Gemini for all 11 AI flows. The user wants to switch to the Anthropic SDK (Claude Sonnet 4.6) and drop Genkit entirely.

---

## Decision

- **Provider:** Anthropic SDK (`@anthropic-ai/sdk`)
- **Model:** `claude-sonnet-4-6` for all flows (single tier — no Flash/Pro split)
- **Structured output:** `client.messages.parse()` + `zodOutputFormat` (SDK-native, Zod schemas unchanged)
- **Framework:** Drop Genkit entirely; no Genkit dev UI

---

## Files Changed

### Delete
- `src/ai/genkit.ts`
- `src/ai/dev.ts`

### Add
- `src/ai/client.ts` — Anthropic client + `callClaude` helper

### Modify
- All 11 flow files in `src/ai/flows/` — strip Genkit, keep Zod schemas, convert Handlebars prompts to template literals
- `package.json` — swap dependencies, remove genkit scripts
- `.env` and `.env.local` — replace `GEMINI_API_KEY` with `ANTHROPIC_API_KEY`

### Untouched
- `src/ai/system-prompts.ts`
- `src/app/actions.ts` — exported function signatures unchanged → **zero component changes needed**
- `src/lib/ai-cache.ts`
- `scripts/prewarm-sample-songs.ts` — imports from `actions.ts`, unaffected
- All components and pages

---

## `src/ai/client.ts` Design

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from env

export const MODEL = 'claude-sonnet-4-6';

export async function callClaude<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: z.ZodType<T>,
  maxTokens = 2048,
): Promise<T> {
  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
    output_config: { format: zodOutputFormat(schema) },
  });

  if (response.stop_reason === 'max_tokens') {
    throw new Error(`Claude output truncated — increase maxTokens (currently ${maxTokens})`);
  }
  if (!response.parsed_output) {
    throw new Error(`Claude returned no parsed output (stop_reason: ${response.stop_reason})`);
  }

  return response.parsed_output;
}
```

Key decisions:
- `messages.parse()` handles Zod validation; the SDK auto-strips unsupported JSON Schema constraints (e.g., `.or()`, `.nullable()`) and validates them client-side
- `maxTokens` defaults to `2048`; high-output flows pass `4096` (see table below)
- `stop_reason: max_tokens` is surfaced explicitly — the error message tells the developer which knob to turn
- Error propagates; `ai-cache.ts` `withCache` handles retries and 429 backoff

---

## Flow File Pattern

Each flow drops Genkit and becomes a plain async function. Zod schemas and exported function signatures are **unchanged**.

**Before (Genkit):**
```typescript
import { ai } from '@/ai/genkit';
import { TRANSLATOR_PERSONA } from '@/ai/system-prompts';

const prompt = ai.definePrompt({
  name: 'translateText',
  system: TRANSLATOR_PERSONA,
  input: { schema: InputSchema },
  output: { schema: OutputSchema },
  prompt: `Translate each line:\n{{#each lines}}{{{this}}}\n{{/each}}`,
});

export async function translateText(input: TranslateTextInput) {
  const { output } = await prompt(input);
  return output!;
}
```

**After (Anthropic SDK):**
```typescript
import { callClaude } from '@/ai/client';
import { TRANSLATOR_PERSONA } from '@/ai/system-prompts';

export async function translateText(input: TranslateTextInput) {
  return callClaude(
    TRANSLATOR_PERSONA,
    `Translate each line:\n${input.lines.join('\n')}`,
    TranslateTextOutputSchema,
  );
}
```

### Handlebars → Template Literal Conversion Guide

All flows use Handlebars syntax that must be converted. These are the patterns found in the codebase:

| Handlebars | Template literal |
|---|---|
| `{{variable}}` | `${input.variable}` |
| `{{{variable}}}` | `${input.variable}` (triple-brace is HTML-escape — irrelevant here, same conversion) |
| `{{#if x}}...{{/if}}` | `${input.x ? `...` : ''}` |
| `{{#if x}}...{{else}}...{{/if}}` | `${input.x ? `...` : `...`}` |
| `{{#each arr}}{{{this}}}{{/each}}` | `${input.arr.join('\n')}` |
| `{{#each lines}}Line {{@index}}: {{{this}}}{{/each}}` | `` ${input.lines.map((l, i) => `Line ${i}: ${l}`).join('\n')} `` |
| `{{count}}` where count has a default | resolve the default before building the prompt |

### "Return JSON" lines in prompts

Several flows explicitly say "Return a JSON object with..." in their prompt text. With `messages.parse()`, the schema is communicated via `output_config`, making these lines **redundant**. They are harmless — Claude will have two consistent instructions — so they can be left in place during migration. Removing them is optional cleanup.

---

## `package.json` Changes

**Remove:**
- `genkit`
- `@genkit-ai/googleai`
- `@genkit-ai/next`
- `genkit-cli` (devDependency)
- Scripts: `genkit:dev`, `genkit:watch`

**Add:**
- `@anthropic-ai/sdk` (includes types; no `@types/` package needed)

**Note:** `zod-to-json-schema` is NOT needed — `zodOutputFormat` from `@anthropic-ai/sdk/helpers/zod` bundles its own schema conversion.

### `@genkit-ai/next` removal risk

This package integrates Genkit with Next.js server actions. After removing it, verify server actions in `actions.ts` still work correctly (import resolution, no runtime errors). If the build fails, check `next.config.ts` — the webpack fallbacks (`fs: false`, `net: false`, `tls: false`) were likely added for Genkit compatibility and can be removed at the same time.

---

## Environment Variables

| Old | New |
|---|---|
| `GEMINI_API_KEY` | `ANTHROPIC_API_KEY` |

Update in:
- `.env`
- `.env.local`
- **Firebase App Hosting:** run `firebase apphosting:secrets:set ANTHROPIC_API_KEY` (or add via Firebase Console → App Hosting → your backend → Environment variables). The `apphosting.yaml` file does not need changes.

---

## Flows That Need `maxTokens: 4096`

| Flow | Reason |
|---|---|
| `get-word-deep-dive` | Etymology + nuances + synonyms + antonyms + examples — dense single-term analysis |
| `cultural-context-explanation` | Multi-term analysis with usage examples per term |
| `suggest-flashcards-flow` | Up to 10 flashcard suggestions each with explanation + usage examples |
| `vocabulary-triage-flow` | Up to 30 items each with term + translation + rootWord + POS + alternateMeanings |

All other flows default to `2048` — their outputs are structurally bounded (single lines, small word lists, short pattern descriptions).

---

## Verification

After migration:

1. **`npm run typecheck`** — must pass with zero errors
2. **Smoke test:** load a sample song, click a line, click a word — all three panel sections (translation, cultural context, word details) must populate
3. **Deep dive:** click "Deep Dive" on a word — must populate without skeleton
4. **Flashcard suggest:** open the suggested flashcards modal — must return results
5. **Vocabulary triage:** run triage — must return categorised items

If any flow returns `{ error: ... }` in the UI, check the server logs — most likely a `max_tokens` truncation or a Zod parse failure from an incomplete response.

---

## What Doesn't Change

- `src/lib/ai-cache.ts` — `withCache` wraps the same `(input) => Promise<output>` signatures; cache keys, TTLs, Firestore backend, and request coalescing are all unchanged
- `src/app/actions.ts` — all 11 exports unchanged
- `src/ai/system-prompts.ts` — personas and `getProficiencyInstruction` unchanged
- All Zod schemas — input and output schemas are identical
- Audit logging — `logAudit` in `ai-cache.ts` is provider-agnostic
- Firestore cache — existing cached entries remain valid (cache keys are hashed from input, not provider)
- `scripts/prewarm-sample-songs.ts` — imports from `actions.ts` only; works unchanged
