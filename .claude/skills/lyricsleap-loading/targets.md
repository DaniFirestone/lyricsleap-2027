# Loading Targets

Ranked backlog of concrete loading wins in LyricsLeap. Each target has a one-line rationale and a file:line anchor. Tick off / remove items as they're completed.

Work top-down unless there's a reason to skip.

---

*(Backlog empty — see Done section below.)*

---

**Audit notes:**

- The `Loader2` in `InteractiveTextView.tsx:7,278,291` is acceptable — it's inside the translation-toggle button itself, not hosting a panel. Not a target.

---

## Done

- **#1 Expand adjacent line prefetch ±1 → ±2** — `210a287`. `prefetchAdjacentLines` now warms both neighbors and their neighbors, ±1 first.
- **#2 Prefetch Suggested Flashcards on song load** — `69a6990`. Fire-and-forget in `handleContentSubmit`.
- **#3 Prefetch Word Deep Dive on popover open** — `589349c`. Effect fires when `selectedWord` changes, deduped by key including `proficiencyLevel`.
- **#4 Skeleton the ExplanationPanel body** — `85bad3c`. Unified `<ExplanationPanelSkeleton />` when no data yet; per-section skeletons reshaped to match final layout.
- **#5 Fix line-click cache flicker** — `a0118b5`. Cache check moved above loading-flag set. (SWR background refresh explicitly deferred — revisit if staleness reports surface.)
- **#6 Prefetch word examples on hover** — `004f1db`. `onMouseEnter` on word span, component-local dedup capped at 200.
- **#7 Replace full-panel modal spinners with skeletons** — `e6e26c7`. WordDeepDive, SuggestedFlashcards, FullTranslation, VocabularyTriage each get a layout-matched skeleton.
- **#8 Drop 400 ms debounce on hot line clicks** — `HomePageClient.tsx` `handleLineSelect`. Synchronous `getCachedAnalysis` peek; cache hit bypasses the timer, cold path keeps the 400 ms.
- **#9 Stop blanking `lineWordDetails` on cross-line word clicks** — `HomePageClient.tsx` `handleWordSelect`. Dropped the three `setX(null)` calls; `fetchInsightsForLine` overwrites (or paints from cache) instead of flashing skeleton.
- **#10 Client-side Deep Dive SWR cache** — `HomePageClient.tsx` `handleDeepDive`. New `deepDiveDataCacheRef: Map<key, WordDeepDive>`; cached opens paint instantly with no skeleton.
- **#11 Quick-add flashcards reuses loaded word details** — `HomePageClient.tsx` `handleQuickAddToFlashcards`. Looks up the term in `lineWordDetails` first; only round-trips on miss.
- **#12 Hover-intent gate on word-examples prefetch** — `InteractiveTextView.tsx` `onMouseEnter`. 150 ms delay before firing `generateWordExamples`; `onMouseLeave` cancels. (Verified prefetch is consumed by `ExplanationPanel.tsx:70` — kept the prefetch, just gated it.)
- **#13 Fast-fill word details on cross-line repeats, polysemy-guarded** — `HomePageClient.tsx` `recordFastFillDetails` + `fastFillWordDetails` state; `InteractiveTextView.tsx` falls back to it when line-scoped details aren't loaded yet. Spanish polysemous words (per `hasMultipleMeanings`) are excluded so we don't flicker between meanings — they wait for the real result.
- **#14 Warm every line into the client cache on song load** — `HomePageClient.tsx` `handleContentSubmit`. Replaced the first-line-only prefetch with a fire-and-forget parallel sweep of all non-empty lines: fetches cultural context + word details, populates `setCachedAnalysis` and `fastFillWordDetails`, and adds to `prefetchCacheRef`. First clicks then paint instantly via the #8 hot-line bypass instead of paying 3 round trips. **Tuning:** initial concurrency=4 caused transient "Could not retrieve details for this word" errors when a foreground click landed mid-sweep (~11 concurrent Gemini calls). Dropped to concurrency=2 and added `userActiveRef` + `waitForIdle()` so `warmLine` pauses 400 ms at a time while `handleLineSelect`/`handleWordSelect` have fired in the last 2.5 s.
- **#15 Drop the 400 ms debounce on every line click** — `HomePageClient.tsx` `handleLineSelect`. The cold-line debounce was eating ~400 ms off every first click for no real benefit — `activeSelectionIdRef` inside `fetchInsightsForLine` already discards stale results on rapid scroll. `fetchInsightsForLine` is now called synchronously from the click handler; cache hits paint instantly, cache misses fire calls without the artificial delay.
- **#16 Race line 0 into the client cache the moment a sample song loads** — `HomePageClient.tsx` `handleContentSubmit`. Fires `getFullTranslation`/`getCulturalContext`/`getLineWordDetails` for the first non-empty line in parallel with (not after) the full-song translation prefetch. For sample songs prewarmed by `scripts/prewarm-sample-songs.ts` this lands the first line in the client cache within ~500 ms of song load — typically before the user can click — so the first click paints instantly with no spinner.
- **#17 Coalesce concurrent in-flight requests in `withCache`** — `src/lib/ai-cache.ts`. Added an `inflight: Map<key, Promise<unknown>>` between the cache read and the LLM call: if the same key is already being fetched, the new caller awaits the existing promise. Without this, a background prefetch racing a foreground click for the same line caused two identical Gemini requests; under load that's what surfaced "Could not retrieve" errors. Independent fix from #14's concurrency dial-back, complements it.
