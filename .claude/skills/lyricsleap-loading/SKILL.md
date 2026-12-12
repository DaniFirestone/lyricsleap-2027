---
name: lyricsleap-loading
description: Use when writing, modifying, or reviewing code that calls AI flows or server actions in LyricsLeap — anything importing from src/app/actions.ts, touching isLoading* state, reading/writing caches, or handling prefetch logic. Enforces the rule that users never wait on a blank spinner. Prefers stale-while-revalidate over loading states. Use this skill INSTEAD OF any general loading-UX skill when working in this repo.
---

# LyricsLeap Loading UX

## The rule

**Users never wait on a blank screen. Loading is a design failure, not a design element.**

Every AI call in this app costs the user seconds of attention. The infrastructure to hide that cost is already built. Use it.

## Decision order

For any code path that renders data from an AI call, apply these in order. Top wins. Fall through only when the higher option is unavailable.

1. **Render stale cached data instantly.** Check the session cache first (`getCachedAnalysis`). If anything is there, render it immediately, then refresh in the background. Swap to fresh data only when it arrives. Never clear rendered data to show a spinner.
2. **Prefetch before the user asks.** On hover, on popover open, on adjacent interaction. If you can predict the next click within 1–2 steps, prefetch it. Use `prefetchCacheRef` to dedup.
3. **Skeleton matching the final layout.** If there's no cache and no prefetch, render a skeleton that mirrors the shape of the final content — not a centered `Loader2`. Use `<Skeleton>` from `src/components/ui/skeleton.tsx`.
4. **Inline spinner.** Last resort only — for truly novel, uncacheable, unpredictable actions. Inline, never full-panel.
5. **Never a blank panel.** A panel that renders nothing while `isLoading` is true is a bug.

## Hard rules (reject these anti-patterns)

- No `{isLoading ? <Loader2 /> : <Content />}` when cached content could render instead.
- No `setX(null)` before a refetch. Keep stale data on screen until fresh data replaces it.
- No full-panel or full-screen spinners on user actions.
- Skeletons must mirror the final layout shape. No centered blobs.

## Infrastructure you must reuse

| Need | Use | Where |
|---|---|---|
| Wrap a new action in cache | `withCache(name, ttl, fn)` | `src/lib/ai-cache.ts` (dual L1 Map + L2 Firestore `ai_cache`) |
| Client-side line cache | `getCachedAnalysis` / `setCachedAnalysis` / `clearAnalysisCache` | `src/lib/line-analysis-cache.ts` (sessionStorage, 30-min TTL) |
| Dedup prefetches | `prefetchCacheRef.current.add/has/delete` | `src/app/HomePageClient.tsx:131` (`Set<number>` of line indices) |
| Adjacent prefetch template | `prefetchAdjacentLines()` | `src/app/HomePageClient.tsx:369-411` — sequential with 300ms pauses to avoid API overload; copy this shape (not `Promise.all`) for new prefetch flows |
| First-line prefetch hook | `prefetchTranslation` branch in song load | `src/app/HomePageClient.tsx:320-328` |
| Skeleton primitive | `<Skeleton />` | `src/components/ui/skeleton.tsx` |
| Progressive rendering | `progressiveResultsRef` | `src/app/HomePageClient.tsx:353-365` — render each parallel call as it resolves |

Note: `src/app/page.tsx` is a thin `<Suspense>` wrapper. All client state and handlers live in `src/app/HomePageClient.tsx`.

For TTLs and cache-key shapes of existing actions, read `src/app/actions.ts` directly. It is the source of truth. This skill does not duplicate it.

## Pre-commit checklist

Any PR that touches an AI-call path must pass:

- [ ] New server action wrapped in `withCache()` with a sensible TTL
- [ ] Client checks session cache (`getCachedAnalysis`) before calling the action
- [ ] If cached data exists, it renders immediately; refresh happens silently
- [ ] Loading state is a skeleton matching the final layout — not `Loader2`, not blank
- [ ] No `setX(null)` before refetch
- [ ] Prefetch opportunity considered (hover / adjacent / on-open); if declined, noted in PR description

## Concrete backlog

For a ranked list of known loading improvements in this repo, see `targets.md` in this directory. When the user asks to "work on a loading target," start there.