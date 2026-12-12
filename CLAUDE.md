# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**LyricsLeap** is a Next.js language learning app. Users upload or pick a song/story, click lines and words, and get AI-powered translations, cultural context, conjugation/part-of-speech breakdowns, and flashcards. Spanish is the lead language with extra tooling (polysemy highlighting, grammar labels, multi-meaning dictionary).

For design, typography, and interaction standards, see `DEVELOPER_GUIDE.md`.

## Development Commands

- `npm run dev` — dev server (Turbopack)
- `npm run build` / `npm start` — production build + run
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — `next lint` (currently broken: `.eslintrc.json` extends `next/typescript` which fails to load)
- `npm run genkit:dev` / `npm run genkit:watch` — Genkit dev UI

## Core Technologies

- **Next.js 15.5.9**, **React 18.3.1**, TypeScript, Tailwind CSS
- **Genkit 1.29** + `@genkit-ai/googleai` (Gemini 2.0 Flash) for all LLM calls
- **Radix UI** primitives in `src/components/ui/`
- State: plain React hooks — everything hangs off `src/app/page.tsx`

## Directory Structure

### `src/app/` — App Router
- `page.tsx` — main client component, owns all app state (content, lines, translations, word details, flashcards, proficiency, prefetch cache)
- `actions.ts` — server actions that wrap Genkit flows for client calls
- `layout.tsx`, `globals.css`, `sitemap.ts`, `not-found.tsx`
- Route segments:
  - `about/` — about/marketing page
  - `agents/` — embedded Genkit agent pages
  - `api/` — Next.js route handlers
  - `audit/` — admin view of AI call logs (see `/audit` in browser)
  - `tools/` — standalone internal tools
  - `print-song/`, `print-flashcards/` — print-optimized routes

### `src/ai/`
- `genkit.ts` — Genkit init with Google AI plugin
- `dev.ts` — Genkit dev entrypoint
- `flows/` — **11 flows, one per file.** Each defines Zod input/output, wraps a Gemini prompt, and is surfaced via `actions.ts`:
  - *Analysis*: `cultural-context-explanation`, `detect-grammar-patterns`, `get-line-word-details` (word-level POS/conjugation/person/standardForm/rootWord), `get-word-deep-dive`, `get-flashcard-details`
  - *Translation*: `translate-text-flow`, `detect-and-translate-multilingual-flow`, `generate-examples-flow`
  - *Vocabulary*: `suggest-flashcards-flow`, `extract-vocabulary-flow`, `vocabulary-triage-flow`

### `src/components/lyricsleap/` — 18 feature components
- *Core reading view*: `InteractiveTextView`, `ExplanationPanel`, `Header`
- *Flashcards*: `FlashcardDeck`, `SuggestedFlashcardsModal`, `EditDetailsModal`
- *Modals/panels*: `VocabularyTriageModal`, `WordDeepDiveModal`, `WordDeepDivePanel`, `FullTranslationModal`
- *Chrome / misc*: `ContentUploader`, `AboutPageClient`, `ThemeToggle`, `GuidedTour`, `FeedbackForm`, `PrintSongButton`, `AppropriatenesBadge`, `RotateDevicePrompt`

### `src/components/ui/` — generic Radix-based primitives (button, card, dialog, popover, badge, etc.)

### `src/lib/`
- `utils.ts` — `cn()` (tailwind-merge) and `eqIgnoreCase()` (nullable-safe string compare). **Single source for both.**
- `grammar-labels.ts` — Spanish `CONJUGATION_LABELS` / `PERSON_LABELS` maps plus `conjugationPhrase()` and `posLabel()`. Used by popovers to render human-readable grammar info.
- `spanish-multi-meaning-words.ts` — curated allowlist of polysemous Spanish **content** words (function words/copulas excluded). The orange chip highlight + popover "Other meanings" block are opt-in via the Word-by-Word reveal toggle and fire only when the word is on the allowlist AND the AI returned `alternateMeanings` for it in context. Callers still gate on `language === 'Spanish'`.

### `src/types/lyricsleap.ts`
Types for flashcards, AI explanation outputs, word details, proficiency levels.

## Key Features

1. **Content flow** — user pastes/selects → split into lines → `InteractiveTextView` renders clickable lines + words → selecting a line fires parallel AI calls for translation, cultural context, and word details.
2. **Word popovers** — click a word badge to see translation, POS (via `posLabel`), conjugation + person (via `conjugationPhrase`), `standardForm` for slang (e.g. `llegao → llegado`), `rootWord` for non-matching lemmas. Polysemous Spanish words get an orange-highlighted translation.
3. **Flashcards** — three creation paths: manual add from cultural-context terms, AI-suggested set, and vocabulary triage (mark known/unknown, convert unknown to flashcards).
4. **Proficiency levels** — user-selectable level is passed into flows that support it, so explanations are pitched appropriately.
5. **AI caching + prefetch** — `page.tsx` prefetches the first line's context eagerly and adjacent lines on click via `prefetchCacheRef`; server actions also cache where applicable.
6. **Analytics** — `analytics.featureUsed(...)` calls throughout `page.tsx` track flashcard adds, song loads, etc.
7. **Admin `/audit`** — browsable table of recent AI invocations (inputs, outputs, env) for debugging prompts.

## AI Flow Pattern

Every flow in `src/ai/flows/*.ts`:
1. Defines a Zod schema for input and output (prefer enums for constrained fields — see `POS`/`CONJUGATION`/`PERSON` in `get-line-word-details-flow.ts`).
2. Calls `ai.definePrompt(...)` with a system persona + Handlebars prompt.
3. Exports an async function that runs the prompt and validates output.
4. Is re-exported through `src/app/actions.ts` as a server action.

When adding a flow, follow this pattern exactly. Keep prompts terse and structured; prefer enum fields over free-form strings for anything the UI needs to branch on.

## Configuration Notes

- `next.config.ts` ignores TypeScript and ESLint build errors in production — do not rely on build to catch type errors; run `npm run typecheck` locally.
- Path alias: `@/*` → `./src/*`
- Tailwind custom animations and color tokens — see `tailwind.config.ts` and `DEVELOPER_GUIDE.md`.
- Firebase App Hosting is configured via `apphosting.yaml`.

## Testing & Quality

- No test framework is wired up; verification is manual + `npm run typecheck`.
- `npm run lint` is currently broken (missing `next/typescript` config) — worth fixing, but existing diffs don't block on it.
- When touching an AI flow, also update any caller in `page.tsx` / components that reads the changed fields.
