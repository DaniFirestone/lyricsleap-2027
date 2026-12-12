# LyricsLeap AI Flows — Reference Document

## Overview

LyricsLeap uses **Google Genkit** (`genkit` v1.8+) with the **Gemini 2.0 Flash** model (`googleai/gemini-2.0-flash`) to power all AI features. Each AI capability is implemented as a discrete "flow" — a self-contained module in `src/ai/flows/` that defines typed input/output schemas (via Zod), a Handlebars-templated prompt, and a Genkit flow function.

These flows are never called directly from client components. Instead, each flow is wrapped by a **Next.js Server Action** in `src/app/actions.ts`, which acts as the secure boundary between browser and AI model. All 10 flows share a common architectural pattern and a single Genkit instance configured in `src/ai/genkit.ts`.

---

## Integration Architecture

### Genkit Configuration (`src/ai/genkit.ts`)

```typescript
import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [googleAI()],
  model: 'googleai/gemini-2.0-flash',
});
```

A single `ai` instance is shared by all flows. The Google AI plugin reads the `GOOGLE_GENAI_API_KEY` environment variable at runtime.

### Flow ↔ Server Action ↔ Client Pipeline

```
┌──────────────┐     ┌──────────────────┐     ┌─────────────────────┐     ┌────────────┐
│ React Client │ ──▶ │ Server Action     │ ──▶ │ Flow Function       │ ──▶ │ Gemini API │
│ (page.tsx)   │     │ (actions.ts)      │     │ (src/ai/flows/*.ts) │     │            │
│              │ ◀── │ try/catch → result│ ◀── │ Zod-validated output│ ◀── │            │
└──────────────┘     └──────────────────┘     └─────────────────────┘     └────────────┘
```

**Step-by-step:**

1. **Client** calls an imported server action (e.g., `getCulturalContext(input)`) from `src/app/actions.ts`.
2. **Server Action** (marked `"use server"`) wraps the call in a `try/catch`, invokes the flow's exported function, and returns either the typed output or `{ error: string }`.
3. **Flow function** calls `ai.definePrompt(...)` with the Zod schemas and Handlebars template, then executes the prompt via `ai.defineFlow(...)`. Genkit handles serialization, model invocation, and output validation against the Zod schema.
4. **Result** flows back through the server action to the client.

Every server action follows the same error-handling pattern:

```typescript
export async function getXxx(input: XxxInput): Promise<XxxOutput | { error: string }> {
  try {
    const result = await xxxFlowFn(input);
    return result;
  } catch (error) {
    console.error("Error:", error);
    return { error: `Failed to ...: ${errorMessage}.` };
  }
}
```

### Common Flow Structure

Every flow file in `src/ai/flows/` follows this pattern:

1. `'use server'` directive at top (enables Next.js server-side execution).
2. **Input schema** — Zod object defining the parameters.
3. **Output schema** — Zod object defining the structured response.
4. **Exported async function** — the public API called by server actions.
5. **Prompt definition** — `ai.definePrompt(...)` with Handlebars template, Zod input/output schemas, and safety settings.
6. **Flow definition** — `ai.defineFlow(...)` that executes the prompt and returns the validated output.

All flows disable the `HARM_CATEGORY_DANGEROUS_CONTENT` safety filter (`threshold: 'BLOCK_NONE'`) to handle song lyrics that may contain explicit language.

---

## Flow Reference

### 1. Cultural Context Explanation

**File:** `src/ai/flows/cultural-context-explanation.ts`
**Server Action:** `getCulturalContext()`
**Purpose:** Identifies and explains slang, idioms, and culturally significant expressions in a line of text. This is the primary analysis shown in the ExplanationPanel when a user clicks a line.

#### Input: `CulturalContextExplanationInput`

| Field      | Type                | Required | Description                                                                 |
|------------|---------------------|----------|-----------------------------------------------------------------------------|
| `text`     | `string`            | Yes      | The input text to analyze for cultural context, slang, and idioms.          |
| `language` | `string`            | Yes      | The language of the input text (e.g., "Spanish").                           |
| `region`   | `string \| undefined` | No       | Optional regional focus for slang (e.g., "Puerto Rico"). Triggers extra prompt instructions for regional slang prioritization. |

#### Output: `CulturalContextExplanationOutput`

| Field          | Type                        | Description                                                   |
|----------------|-----------------------------|---------------------------------------------------------------|
| `explanations` | `Array<ExplanationObject>`  | List of identified slang/idioms with explanations.             |

Each `ExplanationObject`:

| Field           | Type       | Description                                                                   |
|-----------------|------------|-------------------------------------------------------------------------------|
| `term`          | `string`   | The slang term or idiom identified.                                           |
| `explanation`   | `string`   | Explanation of the term including cultural context.                            |
| `usageExamples` | `string[]` | Example sentences, each formatted as `"Original sentence (English translation)"`. |

#### Prompt Behavior
- Returns an empty `explanations` array for literal/simple text with no slang.
- When `region` is provided, the prompt instructs the model to prioritize street-level slang meaning over dictionary definitions.

---

### 2. Translate Text

**File:** `src/ai/flows/translate-text-flow.ts`
**Server Action:** `getFullTranslation()`
**Purpose:** Provides line-by-line translation of text. Used for both full-text translation (inline translations toggle) and single-line translation when a line is selected. Maintains a 1:1 mapping between input and output lines.

#### Input: `TranslateTextInput`

| Field            | Type                    | Required | Description                                                          |
|------------------|-------------------------|----------|----------------------------------------------------------------------|
| `text`           | `string \| undefined`   | No       | Multi-line text to translate (deprecated — use `lines` instead).     |
| `lines`          | `string[] \| undefined` | No       | Array of text lines to translate. Preferred input format.            |
| `sourceLanguage` | `string`                | Yes      | The language of the input text (e.g., "Spanish").                    |
| `targetLanguage` | `string`                | Yes      | The language to translate into (e.g., "English").                    |

#### Output: `TranslateTextOutput`

| Field             | Type       | Description                                                                     |
|-------------------|------------|---------------------------------------------------------------------------------|
| `translatedLines` | `string[]` | Array of translated lines. Same length as input; empty input lines yield empty strings. |

#### Prompt Behavior
- Accepts either `lines` array (preferred) or `text` string (legacy).
- The Handlebars template iterates lines with `{{#each lines}}` when available, falling back to `{{{text}}}`.
- Maintains exact line count parity between input and output.

---

### 3. Extract Vocabulary

**File:** `src/ai/flows/extract-vocabulary-flow.ts`
**Server Action:** `getVocabulary()`
**Purpose:** Extracts key vocabulary words from the full text for the Vocabulary Triage feature. Returns raw term strings (no definitions) so the user can sort them into "known" vs. "unknown" buckets.

#### Input: `ExtractVocabularyInput`

| Field      | Type                  | Required | Default | Description                                              |
|------------|-----------------------|----------|---------|----------------------------------------------------------|
| `text`     | `string`              | Yes      | —       | The full text to analyze.                                |
| `language` | `string`              | Yes      | —       | The language of the text (e.g., "Spanish").               |
| `count`    | `number \| undefined` | No       | `25`    | Approximate number of vocabulary words to extract.        |

#### Output: `ExtractVocabularyOutput`

| Field        | Type       | Description                                                                                 |
|--------------|------------|---------------------------------------------------------------------------------------------|
| `vocabulary` | `string[]` | List of key vocabulary terms. Single words preferred; multi-word only for inseparable idioms. |

#### Prompt Behavior
- Prioritizes terms that are common, conversational, or culturally significant.
- Returns only the terms themselves — no definitions, translations, or examples.
- Returns an empty array if text is too short or lacks meaningful vocabulary.

---

### 4. Line Word Details (Batch)

**File:** `src/ai/flows/get-line-word-details-flow.ts`
**Server Action:** `getLineWordDetails()`
**Purpose:** Provides translation, root word, and part of speech for every word in a selected line. This powers the word-level breakdown displayed below the line translation in the ExplanationPanel. Also used to enrich flashcards created via quick-add or vocabulary triage.

#### Input: `LineWordDetailsInput`

| Field      | Type                    | Required | Description                                                      |
|------------|-------------------------|----------|------------------------------------------------------------------|
| `terms`    | `string[]`              | Yes      | Array of words/phrases to get details for.                       |
| `language` | `string`                | Yes      | The language of the terms (e.g., "Spanish").                     |
| `context`  | `string \| undefined`   | No       | The original line text, providing contextual disambiguation.     |

#### Output: `LineWordDetailsOutput`

| Field     | Type                            | Description                                                                   |
|-----------|---------------------------------|-------------------------------------------------------------------------------|
| `details` | `Array<WordDetail \| null>`     | Array of detail objects in the same order as input `terms`. `null` if details unavailable for a term. |

Each `WordDetail`:

| Field          | Type                    | Description                                                                                  |
|----------------|-------------------------|----------------------------------------------------------------------------------------------|
| `word`         | `string`                | The exact word from the input terms array.                                                   |
| `translation`  | `string`                | English translation (1–3 words max, no punctuation). Descriptive meaning for slang/idioms.   |
| `rootWord`     | `string \| undefined`   | Root form / lemma of the word, if applicable.                                                |
| `partOfSpeech` | `string \| undefined`   | Part of speech (e.g., "verb", "noun", "adjective").                                          |

#### Prompt Behavior
- Output array order **must exactly match** input `terms` order.
- Returns `null` in the array for any term where details cannot be determined.
- When `context` is provided, uses it for disambiguation (e.g., a word with multiple meanings).

---

### 5. Suggest Flashcards

**File:** `src/ai/flows/suggest-flashcards-flow.ts`
**Server Action:** `getSuggestedFlashcards()`
**Purpose:** Analyzes the full text and suggests the most study-worthy terms as flashcard candidates, complete with explanations and usage examples. Powers the "Suggest Flashcards" modal.

#### Input: `SuggestFlashcardsInput`

| Field      | Type                  | Required | Default | Description                                           |
|------------|-----------------------|----------|---------|-------------------------------------------------------|
| `text`     | `string`              | Yes      | —       | The full text to analyze.                             |
| `language` | `string`              | Yes      | —       | The language of the text (e.g., "Spanish").            |
| `count`    | `number \| undefined` | No       | `10`    | Approximate number of flashcards to suggest.           |

#### Output: `SuggestFlashcardsOutput`

| Field         | Type                             | Description                          |
|---------------|----------------------------------|--------------------------------------|
| `suggestions` | `Array<FlashcardSuggestion>`     | List of suggested flashcard entries. |

Each `FlashcardSuggestion`:

| Field           | Type                    | Description                                                                          |
|-----------------|-------------------------|--------------------------------------------------------------------------------------|
| `term`          | `string`                | The suggested term or phrase.                                                        |
| `explanation`   | `string`                | Concise explanation in English.                                                      |
| `usageExamples` | `string[] \| undefined` | Example sentences, each formatted as `"Original sentence (English translation)"`.    |

#### Prompt Behavior
- Strongly prefers single words over multi-word phrases.
- Returns an empty `suggestions` array for short or trivial text.

---

### 6. Get Flashcard Details

**File:** `src/ai/flows/get-flashcard-details-flow.ts`
**Server Action:** `getFlashcardDetails()`
**Purpose:** Enriches an existing flashcard with its root word and three high-quality usage examples. Called when a user views a flashcard that hasn't been enriched yet.

#### Input: `FlashcardDetailsInput`

| Field      | Type                    | Required | Description                                                    |
|------------|-------------------------|----------|----------------------------------------------------------------|
| `term`     | `string`                | Yes      | The word or phrase on the flashcard.                           |
| `language` | `string`                | Yes      | The language of the term (e.g., "Spanish").                    |
| `context`  | `string \| undefined`   | No       | Original text context for disambiguation.                      |

#### Output: `FlashcardDetailsOutput`

| Field           | Type                    | Description                                                     |
|-----------------|-------------------------|-----------------------------------------------------------------|
| `rootWord`      | `string \| undefined`   | Root form / lemma of the term. Omitted if term is already base form. |
| `usageExamples` | `string[]`              | Three diverse, high-quality example sentences using the term.   |

---

### 7. Word Deep Dive

**File:** `src/ai/flows/get-word-deep-dive-flow.ts`
**Server Action:** `getWordDeepDive()`
**Purpose:** Provides comprehensive, in-depth analysis of a single word — etymology, nuances, synonyms, antonyms, common mistakes, and extensive usage examples. Powers the "Deep Dive" modal when a user wants to learn everything about a specific word.

#### Input: `WordDeepDiveInput`

| Field      | Type                    | Required | Description                                            |
|------------|-------------------------|----------|--------------------------------------------------------|
| `term`     | `string`                | Yes      | The word or phrase to analyze.                         |
| `language` | `string`                | Yes      | The language of the term (e.g., "Spanish").             |
| `context`  | `string \| undefined`   | No       | Original sentence for contextual analysis.              |

#### Output: `WordDeepDiveOutput`

| Field            | Type                    | Description                                                                     |
|------------------|-------------------------|---------------------------------------------------------------------------------|
| `etymology`      | `string \| undefined`   | Origin and history of the word.                                                 |
| `partOfSpeech`   | `string \| undefined`   | Part of speech (e.g., "verb", "noun").                                          |
| `rootWord`       | `string \| undefined`   | Root form / lemma.                                                              |
| `nuances`        | `string \| undefined`   | Subtle meaning differences, connotations, comparison to English translation.     |
| `commonMistakes` | `string \| undefined`   | Mistakes learners commonly make with this word and how to avoid them.            |
| `synonyms`       | `string[] \| undefined` | List of synonyms.                                                               |
| `antonyms`       | `string[] \| undefined` | List of antonyms.                                                               |
| `usageExamples`  | `string[] \| undefined` | 5–8 varied example sentences across tenses, registers, and sentence types.       |
| `analysis`       | `string \| undefined`   | Free-form insights, cultural context, or additional explanations.                |

#### Prompt Behavior
- Aims for 5–8 diverse usage examples across formal/informal, different tenses, positive/negative, questions/declarations.
- Fields are all optional — the model fills what's most useful and skips irrelevant fields.

---

### 8. Detect Grammar Patterns

**File:** `src/ai/flows/detect-grammar-patterns-flow.ts`
**Server Action:** `getGrammarPatterns()`
**Purpose:** Identifies non-obvious grammar patterns in a line of text (e.g., subjunctive mood, reflexive verbs, idiomatic constructions) and explains them for language learners.

#### Input: `GrammarPatternsInput`

| Field      | Type     | Required | Description                                              |
|------------|----------|----------|----------------------------------------------------------|
| `text`     | `string` | Yes      | The line or text to analyze for grammar patterns.        |
| `language` | `string` | Yes      | The language of the text (e.g., "Spanish").               |

#### Output: `GrammarPatternsOutput`

| Field      | Type                        | Description                                                              |
|------------|-----------------------------|--------------------------------------------------------------------------|
| `patterns` | `Array<GrammarPattern>`     | Array of identified patterns (max 3). Empty array for basic grammar.     |

Each `GrammarPattern`:

| Field         | Type                    | Description                                                              |
|---------------|-------------------------|--------------------------------------------------------------------------|
| `patternName` | `string`                | Name of the pattern (e.g., "Subjunctive Mood", "Present Perfect Tense"). |
| `explanation` | `string`                | Why this pattern is used in this context, written for learners.          |
| `example`     | `string`                | The specific part of the original text demonstrating the pattern.        |
| `learnerTip`  | `string \| undefined`   | Practical advice on when/how to use this pattern.                        |

#### Prompt Behavior
- Skips basic subject-verb agreement — only surfaces non-obvious, educationally valuable patterns.
- Capped at 3 patterns per text (quality over quantity).
- Returns empty array for straightforward grammar.

---

### 9. Generate Examples

**File:** `src/ai/flows/generate-examples-flow.ts`
**Server Action:** `generateWordExamples()`
**Purpose:** Generates additional varied usage examples for a specific word. Called when the user wants more examples beyond what was initially provided by other flows.

#### Input: `GenerateExamplesInput`

| Field      | Type                    | Required | Default | Description                                            |
|------------|-------------------------|----------|---------|--------------------------------------------------------|
| `term`     | `string`                | Yes      | —       | The word or phrase to generate examples for.           |
| `language` | `string`                | Yes      | —       | The language of the term (e.g., "Spanish").             |
| `context`  | `string \| undefined`   | No       | —       | Original sentence for contextual grounding.             |
| `count`    | `number \| undefined`   | No       | `6`     | Number of examples to generate.                         |

#### Output: `GenerateExamplesOutput`

| Field      | Type       | Description                                                                              |
|------------|------------|------------------------------------------------------------------------------------------|
| `examples` | `string[]` | Array of example sentences, each formatted as `"[Language] sentence (English translation)"`. |

#### Prompt Behavior
- Generates diverse examples across: formal/informal, different tenses (past/present/future), affirmative/negative, questions/declarations, and various real-life situations.

---

### 10. Detect and Translate Multilingual

**File:** `src/ai/flows/detect-and-translate-multilingual-flow.ts`
**Server Action:** `getMultilingualTranslation()`
**Purpose:** Handles songs/texts where different lines are in different languages (e.g., a song mixing Spanish, English, and Japanese). Detects the language of each line independently and translates everything to English. Powers the "Multilingual Mode" toggle.

#### Input: `DetectAndTranslateMultilingualInput`

| Field            | Type                    | Required | Description                                                                          |
|------------------|-------------------------|----------|--------------------------------------------------------------------------------------|
| `lines`          | `string[]`              | Yes      | Array of text lines that may be in different languages.                              |
| `knownLanguages` | `string \| undefined`   | No       | Comma-separated list of expected languages (e.g., "Spanish, English, Japanese"). Guides detection. |

#### Output: `DetectAndTranslateMultilingualOutput`

| Field         | Type                    | Description                                               |
|---------------|-------------------------|-----------------------------------------------------------|
| `lineResults` | `Array<LineResult>`     | Array of per-line results with language detection and translation. |

Each `LineResult`:

| Field                  | Type     | Description                                                                    |
|------------------------|----------|--------------------------------------------------------------------------------|
| `originalLine`         | `string` | The original line text.                                                        |
| `detectedLanguage`     | `string` | ISO 639-1 language code (e.g., "es", "en", "ja", "it", "de", "ca", "uk", "ar", "scn", "fr", "zh", "he", "pt", "la"). |
| `detectedLanguageName` | `string` | Full language name (e.g., "Spanish", "English", "Japanese", "Sicilian").       |
| `translation`          | `string` | English translation. If the line is already English, returns the original text. |

#### Prompt Behavior
- Supports a wide range of languages including less common ones (Sicilian, Catalan, Ukrainian, etc.).
- When `knownLanguages` is provided, uses it as a hint to improve detection accuracy.

---

## Server Action ↔ Flow Mapping

| Server Action (actions.ts)     | Flow Function                         | Flow File                                       |
|--------------------------------|---------------------------------------|--------------------------------------------------|
| `getCulturalContext()`         | `culturalContextExplanation()`        | `cultural-context-explanation.ts`                |
| `getFullTranslation()`        | `translateText()`                     | `translate-text-flow.ts`                         |
| `getVocabulary()`             | `extractVocabulary()`                 | `extract-vocabulary-flow.ts`                     |
| `getLineWordDetails()`        | `getLineWordDetails()`               | `get-line-word-details-flow.ts`                  |
| `getSuggestedFlashcards()`    | `suggestFlashcards()`                 | `suggest-flashcards-flow.ts`                     |
| `getFlashcardDetails()`       | `getFlashcardDetails()`              | `get-flashcard-details-flow.ts`                  |
| `getWordDeepDive()`           | `getWordDeepDive()`                  | `get-word-deep-dive-flow.ts`                     |
| `getGrammarPatterns()`        | `detectGrammarPatterns()`             | `detect-grammar-patterns-flow.ts`                |
| `generateWordExamples()`      | `generateExamples()`                  | `generate-examples-flow.ts`                      |
| `getMultilingualTranslation()` | `detectAndTranslateMultilingual()`   | `detect-and-translate-multilingual-flow.ts`      |

---

## Client-Side Invocation Patterns

### Line Selection — Parallel Calls
When a user clicks a line, `page.tsx` fires three AI calls in parallel:
1. `getFullTranslation()` — single-line translation (skipped if full translation already cached)
2. `getCulturalContext()` — slang/idiom analysis
3. `getLineWordDetails()` — word-by-word breakdown

Results populate the UI progressively as each resolves. All three results are cached together in an in-memory line analysis cache.

### Prefetching
Adjacent lines (±1) are prefetched in the background via `Promise.all()` of all three analysis calls, stored in the line analysis cache for instant display.

### Full Translation
Triggered by the "Show Translation" toggle or automatically on sample song selection (`prefetchTranslation: true`). Calls `getFullTranslation()` with all lines at once.

### Multilingual Mode
Activated via toggle for songs with `languages` metadata. Calls `getMultilingualTranslation()` instead of `getFullTranslation()`, replacing the standard translation pipeline with per-line language detection.

### Vocabulary Triage Pipeline
1. `getVocabulary()` extracts ~40 terms from the full text.
2. Results are filtered against existing flashcards, deduplicated, and sorted.
3. `getLineWordDetails()` is called on the filtered terms for pre-fetched details.
4. User sorts terms into known/unknown.
5. Unknown terms are converted to flashcards using pre-fetched details (or individual `getLineWordDetails()` calls as fallback).

### Flashcard Enrichment
- **Quick add:** `getLineWordDetails()` called with a single term to fetch translation and root word.
- **Suggestions modal:** `getSuggestedFlashcards()` called with full text.
- **Detail enrichment:** `getFlashcardDetails()` called when viewing an unenriched flashcard.
- **Deep dive:** `getWordDeepDive()` called for comprehensive single-word analysis.

---

## Genkit Development Mode

The file `src/ai/dev.ts` registers flows with the Genkit dev server for local testing:

```bash
npm run genkit:dev     # Start Genkit dev UI
npm run genkit:watch   # Start with auto-reload on file changes
```

This opens the Genkit developer UI where individual flows can be tested with custom inputs independently of the Next.js application. Note: only 7 of the 10 flows are registered in `dev.ts` (the multilingual, grammar patterns, and generate examples flows are not imported there).
