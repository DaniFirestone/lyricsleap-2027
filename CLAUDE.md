# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**LyricsLeap** is a Next.js language learning app. Users upload or pick a song/story, click lines and words, and get AI-powered translations, cultural context, conjugation/part-of-speech breakdowns, and flashcards. Spanish is the lead language with extra tooling (polysemy highlighting, grammar labels, multi-meaning dictionary).

For design, typography, and interaction standards, see `DEVELOPER_GUIDE.md`.

## Development Commands

- `npm run dev` — dev server (Turbopack)
- `npm run build` / `npm start` — production build + run
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — `next lint` (a few known warnings, no errors)
- `npm test` — Vitest unit tests (node env)
- `npm run prewarm` — fill the shared Firestore cache for the sample songs (needs `ANTHROPIC_API_KEY` and `GOOGLE_APPLICATION_CREDENTIALS`)
- Model eval for the song analysis: `npx vite-node --config vitest.config.ts scripts/eval-song-analysis.ts` (`-- --check` validates the gold set for free)
- Model comparison for the `rich` tier (word deep dive, grammar notes; about $2): `npx vite-node --config vitest.config.ts scripts/compare-rich-models.ts` (`-- --check` lists the cases for free)

## Core Technologies

- **Next.js 15**, **React 18.3.1**, TypeScript, Tailwind CSS
- **Anthropic SDK** (`@anthropic-ai/sdk`) for all LLM calls, through `callClaude` in `src/ai/client.ts`
- **Radix UI** primitives in `src/components/ui/`
- State: plain React hooks — everything hangs off `src/app/HomePageClient.tsx`. The open song is kept in `src/lib/session-storage.ts`: for the tab always, and on the device when "Remember my song" is on

## Directory Structure

### `src/app/` — App Router
- `page.tsx` — thin `<Suspense>` wrapper around `HomePageClient.tsx`
- `HomePageClient.tsx` — main client component, owns all app state (content, lines, translations, word details, flashcards, song analysis, prefetch cache)
- `actions.ts` — server actions that wrap the AI flows (cached) for client calls
- `layout.tsx`, `globals.css`, `sitemap.ts`, `not-found.tsx`
- Route segments:
  - `about/` — about/marketing page
  - `api/` — Next.js route handlers (`api/admin/session` signs the admin in/out)
  - `admin/` — admin-only area (Google sign-in, allowlist in `ADMIN_EMAILS`); `admin/audit` is the AI call log; `admin/feedback` lists visitor feedback (`src/lib/admin-feedback.ts`), and the admin nav shows a badge for feedback newer than `admin_state/{uid}.feedbackSeenAt`. `audit/` redirects there. Every admin page/route checks `getAdmin()` from `src/lib/admin-auth.ts` on the server; visitors never sign in. The one exception is `api/admin/widget`, which feeds Dani's iPhone widget: a widget can't sign in, so it is public and returns counts and dates only (`src/lib/admin-widget-summary.ts`). Never add message text, names or error details to it.
  - `print-song/` — the printed song sheet (flashcards aren't printed, on purpose; they're reviewed in `/cita`): original and English side by side (equal columns, so folding hides the English), line numbers every 5, then slang notes and saved words from data already on the device (no AI call). "Practice sheet" (off by default, shown only when a saved word is in the lyrics) appends the song with every saved word blanked and an answer list. `src/lib/print-song.ts` builds and lays out its data; `print-song.css` holds the paper styles. The Print button opens the tab during the click (`#preparing`) and fills it in when the translation is ready, because browsers block a tab opened later. The page moves the song out of the address into session storage, since browsers print the address.
  - `admin/songs` — the song library: add, edit, preview, publish, unpublish, delete (actions in `admin/songs/actions.ts`, form in `src/components/admin/SongEditor.tsx`)
  - `suggest/` — public "Suggest a song" form; saves a waiting song for `/admin/songs`
  - `s/[slug]` — share links for sample and library songs
  - `video/` — the promo video (`public/video/`), reached from the closed fold on the About page (`PromoVideoFold`); not in the nav. Its buttons use `FlatLink`: square, flat, slightly old school
  - `cita/` — **palabra cita**: home (citas due, Begin), `review`, `library`, `library/[lemma]` (word page), `settings`. A cream sheet on LyricsLeap's navy, under LyricsLeap's header (`CitaFrame`, which also has the Today / Library / Settings tabs; the header hides on phones during a review). `.cita-theme` in `globals.css` holds the look: `cita-*` Tailwind colors, `font-cita-serif` for Spanish, Inter for English, teal `cita-accent` for the main button. It remaps the shared tokens so `ui/` components fit on cream, and stays cream in the system's dark mode, as LyricsLeap ignores that setting too. The song's deck panel (`FlashcardDeck`) uses the same `.cita-theme`, so cream always means your citas. Keep small text at 13px or more, buttons 44px or taller, Spanish in serif and English in Inter; interface words are English ("cards", "flashcards"), with Spanish for greetings and the finish; components in `src/components/cita/`, state in `src/hooks/use-citas.ts`. The header calls it "Flashcards" (`CitaHeaderLink`), with the count due once the learner has started (`hasStarted`); the nav in `Header.tsx` also links the separate verbs site, verbs.lyricsleap.com.

### `src/ai/`
- `client.ts` — `callClaude(system, prompt, zodSchema, options)`: structured outputs (`output_config` JSON schema), model tiers (`fast` = Claude Haiku 5.5 with thinking off, `rich` = Sonnet 5.6 at low effort, whose thinking can't be turned off; override with `AI_MODEL_FAST` / `AI_MODEL_RICH`), SDK retries, `AIError` + `aiErrorMessage` for plain UI errors.
- `usage.ts` — per-call model/latency/tokens/cost, collected by `withCache` into the audit log.
- `system-prompts.ts` — short personas. There is no proficiency level: every learner gets the same AI answers, so song analysis is cached once per song.
- `flows/` — **8 flows, one per file.** Each defines Zod input/output, calls `callClaude`, and is surfaced via `actions.ts`:
  - *Song analysis*: `analyze-song-chunk-flow` — translation, word details and cultural notes for ~8 lines at a time, run in the background when a song loads
  - *Analysis*: `detect-grammar-patterns`, `get-line-word-details` (word-level POS/conjugation/person/standardForm/rootWord), `get-word-deep-dive`
  - *Translation*: `translate-text-flow`, `detect-and-translate-multilingual-flow`, `generate-examples-flow`
  - *Vocabulary*: `vocabulary-triage-flow`

### `src/components/lyricsleap/` — 12 feature components
- *Core reading view*: `InteractiveTextView`, `ExplanationPanel`, `Header`
- *Flashcards*: `FlashcardDeck`, `EditDetailsModal`
- *Modals/panels*: `VocabularyTriageModal`, `WordDeepDivePanel`
- *Chrome / misc*: `ContentUploader`, `AboutPageContent` (short text in `src/data/whats-new.ts`; no version numbers or developer terms), `FeedbackForm`, `PrintSongButton`, `AppropriatenesBadge`

Start screen (`ContentUploader`): song grid first with language chips for languages that have samples (`SAMPLE_SONGS_BY_LANGUAGE`, derived from the slug list), LUX as an album card, then one paste box with its own language picker and a small .txt upload link.

Reading layout: lyrics flow with the page (no inner scroll box); at xl the insights + deck column is sticky beside them. `WordDeepDivePanel` is a right-side Sheet that opens only for "More details". Below xl, a bottom bar shows the tapped line's translation with a jump to the notes. Sample songs hide the title/artist edit pencil.

Word details live in one place: the popover on the word in the lyrics. Word-by-Word chips only select the word (they open that popover). Add-to-flashcards buttons show "In your flashcards" (click again to remove) instead of a toast; keep toasts for errors and batch results.

### `src/components/ui/` — generic Radix-based primitives (button, card, dialog, popover, badge, etc.)

### `src/hooks/`
- `use-flashcard-deck.ts` — the song's deck and the Build my deck sorter. Every add saves a palabra cita (`makeSongCita`) on the device; the deck shows this song's citas (by `songKeyFor(lyrics)`) plus session-only cards (shared deck links, words not found in any line). `HomePageClient` calls it and passes the results down.
- `use-citas.ts` — the device copy of palabra cita (`useCitas`, `updateCitas`), shared by `/cita`, the header count and the deck.
- `use-cita-sync.ts` — syncs that copy with the signed-in account (`CitaSync` in the root layout starts it, and checks the account again on entering `/cita`; `refreshCitaAccount()` after sign-in/out). Signed out, nothing is sent. Signed in: on load, 3s after each change, and when the tab comes back.

### `src/lib/`
- `sample-song-slugs.ts` — **the one sample-song list** (slug → song from `src/data/sample-songs.ts`). Share links, the start screen, prewarm and the eval read it; add a built-in song here (or, without a deploy, in `/admin/songs`).
- `library/` — **song library**, songs the admin publishes without a deploy: `library-song.ts` (types, validation, slugs; client-safe) and `library-store.ts` (server-only, Firestore `songs/{slug}`). The slug never changes, so share links and citas survive edits. Visitors get only published songs (`listPublishedSongs` sends titles without lyrics, `openLibrarySong` the lyrics); a draft opens at `/?song=<slug>` only for the signed-in admin, which is the preview. Saving a song in the editor translates it, shows the result line by line (`TranslationPreview`) and keeps the analysis for good (`keepCached`); a visitor's suggestion is translated only when the admin asks or publishes; deleting also removes its lyrics from `ai_cache` and `ai_audit_logs`. Visitors' suggestions (`saveSuggestion`, from `/suggest`) are documents in the same collection with status `waiting`, one per song (repeats raise `requests`), at most 50 a day; the admin badge and the phone widget count `status == 'waiting'`. Lyrics come along only when the submitter ticks "cleared to publish". Declining wipes lyrics and email and keeps artist and title. Publish only cleared lyrics (own, with permission, public domain).
- `languages.ts` — languages text can be filed under (paste box, library).
- `cita-beta.ts` / `cita-beta-rules.ts` — **palabra cita accounts (beta)**. Google sign-in on `/cita/settings` (`CitaAccountPanel`) posts to `api/cita/session`, which sets the same `__session` cookie as the admin sign-in, but only for beta members: admins, emails in `cita_beta/{email}` (the admin's "Give palabra cita access" button on account requests in `/admin/feedback`), or `CITA_BETA_EMAILS` (`*` opens it to everyone). `getAdmin()` still checks `ADMIN_EMAILS`, so a beta account never opens `/admin`. "Ask for an account" (`requestCitaAccount`) saves a feedback doc with `kind: 'cita-account-request'`, so it shows in `/admin` and on the widget count. `CitaAccountStatus` shows signed in / not signed in in the `/cita` headers.
- `song-tokenize.ts` — `normalizeText`, `splitLines`, `splitWords`, `segmentLine`, `wordKey`, `uniqueLines`. **Single source for line/word splitting**; the reading view and AI calls must agree on word indexes.
- `song-analysis.ts` / `song-analysis-runner.ts` — plan analysis chunks (repeated lines once, Spanish function words from `spanish-function-words.ts`), run them in the background with click-to-prioritize, and write each line into the session line cache.
- `ai-cache.ts` — `withCache(name, ttl, fn)`: in-memory + Firestore `ai_cache` (shared by all users), audit log in `ai_audit_logs`. Skips Firestore locally when no Google credentials are set.
- `cita/` — **palabra cita**, the review side (ported from Dani's standalone app): a cita is a Spanish sentence with one word blanked, typed back and rated. The question shows the word's meaning (`meaningCue` in `format.ts`, hidden when it names the word); the answer sets the rating (`suggestedRating`: right = Good, wrong = Forgot), Hard and Easy are optional, and "My answer was right" overrides a miss. Audio waits for the reveal, since it says the answer. Words get harder by `wordStep` (in `fsrs.ts`, read from the schedule, nothing stored): new shows choices, learning is typed with the meaning, familiar rotates through the word's other sentences, strong also hides the meaning. A word has **one schedule**, held by the card reviewed last (`activeCards` in `word-stats.ts`); when `buildQueue` asks it in another sentence, that sentence's card takes the schedule over, so due dates on the word's other cards are history. `fsrs.ts` (ts-fsrs 5.x, fuzz on, hint rating caps), `queue.ts` (reviews first, 12 new a day, song citas before starter sentences, one sentence per word and per song line a day), `evaluate.ts` (on-device answer check: alternates, tilde, typos; a tapped choice must match exactly), `word-stats.ts` (library aggregates), `collection.ts` (pure updates to `CitaData`), `storage.ts` (device storage under `lyricsleap:citas:v1`, never touched by loading a new song), `starter.ts` (the 1,800 starter sentences, 600 words × 3, in `src/data/cita-starter.json`, loaded on demand), `format.ts`, `sync.ts` (pure item-by-item sync: each card, song cita, settings and bonus is one item, last write wins on `updatedAt`, removals are tombstones; a first sync keeps content times so an older device can't overwrite newer reviews), `sync-store.ts` (Firestore side at `cita_accounts/{uid}/items`, behind the server actions in `src/app/cita/sync-actions.ts`, which check `getCitaUser()`), `import.ts` (Import a file in settings: this app's export or the old palabra cita app's cards; keeps the newer review). "Forget my citas" for the admin also clears the account copy. Stays on ts-fsrs 5: v6 is a new async API that needs Node 24. No letter shortcuts in review: any letter can start an answer.
- `utils.ts` — `cn()` (tailwind-merge) and `eqIgnoreCase()` (nullable-safe string compare). **Single source for both.**
- `grammar-labels.ts` — Spanish `CONJUGATION_LABELS` / `PERSON_LABELS` maps plus `conjugationPhrase()` and `posLabel()`. Used by popovers to render human-readable grammar info.
- `spanish-multi-meaning-words.ts` — curated allowlist of polysemous Spanish **content** words (function words/copulas excluded). The orange chip highlight + popover "Other meanings" block are opt-in via the Word-by-Word reveal toggle and fire only when the word is on the allowlist AND the AI returned `alternateMeanings` for it in context. Callers still gate on `language === 'Spanish'`.

### `src/types/lyricsleap.ts`
Types for flashcards, AI explanation outputs, word details.

## Key Features

1. **Content flow** — user pastes/selects → split into lines → `InteractiveTextView` renders clickable lines + words → selecting a line reads its translation, cultural notes and word details from the song analysis.
2. **Word popovers** — click a word in the lyrics (or its Word-by-Word chip) to see translation, POS (via `posLabel`), conjugation + person (via `conjugationPhrase`), `standardForm` for slang (e.g. `llegao → llegado`), `rootWord` for non-matching lemmas. Polysemous Spanish words get an orange-highlighted translation.
3. **Flashcards = palabra cita** — add a word or note from its popover/panel, or "Build my deck": one sorter that lists the song's slang/idiom notes first, then key words (mark known/unknown, add the unknown; on the same cream sheet as a review, with each word in its lyric line). Every path saves a cita with `makeSongCita` in `src/lib/cita/song-cita.ts`: the lyric line with the word blanked (whole-word match via `segmentLine`), gloss from the word translation or note, lemma from `rootWord`, the line translation from the song analysis, and a source line back to the song. No AI call, and lyrics are never sent to Claude for it. The deck panel ("Flashcards from this song") lists them with Review these now (`/cita/review?song=<songKey>`); loading another song no longer wipes them. Show choices distractors for song citas come from `distractorsFor` (same part of speech, similar length, deterministic). `makeFlashcard` is only the fallback for session-only cards.
4. **Simple | Detailed view** — one switch at the top of the insights panel (`ViewModeSwitch` in `ExplanationPanel.tsx`), saved on the device as `viewMode` in `PreferencesContext` (default Simple; "Clear saved song" resets it). Simple hides the popover's part-of-speech label, waits for "Show examples" before calling `generateWordExamples`, hides the "Other meanings" toggle, and shows grammar notes as a quiet "Grammar notes for this line" link. Detailed shows all of it. It changes only what is shown, never the AI requests, so the song analysis cache stays one entry per song. New optional extras should be hidden in Simple; the `view_mode_change` count tracks use.
5. **Song analysis + caching** — when a song loads, `HomePageClient.tsx` starts a `SongAnalysisRunner` that analyzes every unique line in chunks and fills the session line cache, so line clicks render instantly. Clicking or hovering a line moves its chunk to the front; a line that failed or expired from the session cache is re-queued with `reanalyze` (same request, so the server answers from its cache). Hover and neighbor prefetch never call flows directly; only a click that the analysis can't serve in 12s falls back to a single-line `analyzeSongChunk` call, so every line's answer comes from the same flow. Show Translation and Print read line translations from the analysis and translate only the missing lines. Server actions cache in Firestore.
6. **Analytics** — two parts, neither with cookies or visitor ids. Visits, pages and countries: Cloudflare Web Analytics (`CloudflareAnalytics` in the root layout, token in that file). What gets used: `analytics.featureUsed(...)` / `songOpened(...)` in `src/lib/analytics.ts` batch counts to the public `api/count`, which adds them to daily totals in Firestore `usage_counts/{YYYY-MM-DD}` (`usage-store.ts`), shown at `/admin/usage`. To count something new, add its name to `USAGE_EVENTS` in `usage-counts.ts`. Never send titles, lyrics or words a visitor typed; only songs from the site are counted by name.
7. **Admin `/admin/audit`** — browsable table of recent AI invocations (inputs, outputs, env, time and cost) for debugging prompts, behind the admin sign-in.
8. **Feedback** — the About page form saves to Firestore `feedback` (no email is sent); new messages show as a count badge in `/admin` until `/admin/feedback` is opened.

## AI Flow Pattern

Every flow in `src/ai/flows/*.ts`:
1. Defines a Zod schema for input and output (prefer enums for constrained fields — see `POS`/`CONJUGATION`/`PERSON` in `get-line-word-details-flow.ts`). Avoid `$ref`-producing shapes; structured outputs needs a plain JSON schema.
2. Calls `callClaude(persona, prompt, OutputSchema, { tier, maxTokens })` — `fast` for short structured lookups, `rich` for longer explanations.
3. Exports an async function returning the validated output; errors are `AIError`.
4. Is re-exported through `src/app/actions.ts` as a server action wrapped in `withCache`, returning `{ error: aiErrorMessage(error) }` on failure.
5. Never asks Claude to echo lyrics back (refer to lines by number): the lyrics-reproduction filter returns a 400.

When adding a flow, follow this pattern exactly. Keep prompts terse and structured; prefer enum fields over free-form strings for anything the UI needs to branch on.

## Configuration Notes

- `npm run build` fails on type and lint errors, and `main` deploys by itself, so run `npm run typecheck` and `npm run lint` before merging.
- Path alias: `@/*` → `./src/*`
- Tailwind custom animations and color tokens — see `tailwind.config.ts` and `DEVELOPER_GUIDE.md`.
- Firebase App Hosting is configured via `apphosting.yaml`.

## Testing & Quality

- Vitest unit tests (`npm test`) cover tokenizing, caching, song analysis planning and the runner, schemas and error mapping, and palabra cita. No component or e2e tests.
- `*.emulator.test.ts` (cita sync, song library) run only against the Firestore emulator: `firebase emulators:exec --only firestore --project demo-cita "npx vitest run emulator"` (firebase-tools isn't a dependency; install it anywhere).
- To click through the app without spending tokens, point `ANTHROPIC_BASE_URL` at a small fake server and run `npm run build && npx next start`.
- `.github/workflows/checks.yml` runs lint, typecheck, tests and the build on every pull request.
- When touching an AI flow, also update any caller in `HomePageClient.tsx` / components that reads the changed fields.
