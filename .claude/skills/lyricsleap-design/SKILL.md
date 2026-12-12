---
name: lyricsleap-design
description: Use when doing UI, component, styling, or design work in the LyricsLeap project — src/components/lyricsleap/**, src/components/ui/**, src/app/globals.css, tailwind.config.ts, or anything referencing DEVELOPER_GUIDE.md. Enforces the guide's flat dark-navy aesthetic (no gradients, no glows, no box shadows except logo), cyan + purple palette, strict typography hierarchy, and motion/react patterns. Use this skill INSTEAD OF frontend-design when working in this repo, because LyricsLeap has a deliberately constrained visual language and bold creative direction is not wanted.
---

# LyricsLeap Design

**Source of truth**: [DEVELOPER_GUIDE.md](../../../DEVELOPER_GUIDE.md). This skill routes into it. Don't paraphrase the guide — open it.

## Reality map

The guide's "Component File Organization" section names files like `src/app/components/LineInsights.tsx`, `SongDetail.tsx`, `src/styles/theme.css` — **those don't exist in the current repo**. The real structure is `src/components/lyricsleap/ExplanationPanel.tsx`, `src/components/lyricsleap/InteractiveTextView.tsx`, `src/app/page.tsx`, `src/app/globals.css`. Treat the guide's *patterns* as authoritative and its *names* as illustrative. Flag this drift to the user if it causes friction.

## Principles in one paragraph

Flat, dark navy. No gradients, no glows, no box shadows except the logo. Cyan `#06b6d4` for primary accents, purple `#c084fc` for cultural-context highlights, navy `#0b1628`/`#0d1b30`/`#162040` for surfaces, `rgba(51,65,85,0.6)` for borders. Typography: `text-base` for lyrics and extended reading, `text-sm` for buttons/body, `text-xs uppercase` for section labels. Animation: `motion/react` with `style={{ backgroundColor: 'rgba(...)' }}` — never Tailwind color classes inside Motion components. Print-first: every feature should help produce better printable materials for offline practice. One song, deeply learned.

## Guide section map

When the work touches X, open the guide at Y:

| Work | Guide section |
|------|---------------|
| Any new surface / philosophy question | [DEVELOPER_GUIDE.md#core-design-philosophy](../../../DEVELOPER_GUIDE.md#core-design-philosophy) |
| Rendering any text | [#typography-standards](../../../DEVELOPER_GUIDE.md#typography-standards) |
| Word chips, insights panels, per-word interaction | [#interactive-elements-word-by-word-analysis](../../../DEVELOPER_GUIDE.md#interactive-elements-word-by-word-analysis) |
| Adding features / deciding what to build | [#learning-science-principles](../../../DEVELOPER_GUIDE.md#learning-science-principles) |
| Colors, borders, icons, buttons | [#component-standards](../../../DEVELOPER_GUIDE.md#component-standards) |
| Any Motion usage | [#animation-guidelines](../../../DEVELOPER_GUIDE.md#animation-guidelines) |
| Anything users might print | [#print-first-development](../../../DEVELOPER_GUIDE.md#print-first-development) |
| Before declaring work done | [#testing-checklist](../../../DEVELOPER_GUIDE.md#testing-checklist) |

## Four modes

- **Designing new UI** → read principles above, then [references/quick-reference.md](references/quick-reference.md) for the cheat sheet
- **Reviewing UI** → run [references/review-checklist.md](references/review-checklist.md) against the code, report file:line violations
- **Cleaning up legacy artifacts** → consult [references/known-violations.md](references/known-violations.md) to see what's already known; surface on-touch, don't refactor proactively
- **Exploring design alternatives** → [references/exploration.md](references/exploration.md) — variants must stay within the palette and flat rules

Before flagging a shipped feature as a violation, check [references/known-deviations.md](references/known-deviations.md) — some features intentionally diverge from the guide and should not be flagged.

## Non-negotiables

Always, in every UI edit:

1. **No gradients.** Anywhere. (Logo is the sole exception.)
2. **No box shadows.** Anywhere. (Logo is the sole exception.)
3. **No glows.** (`glow-*` classes / `box-shadow` with color bleed are out.)
4. **No Tailwind color classes inside `motion.*` components that animate.** Use `style={{ backgroundColor: 'rgba(...)' }}`. Motion's animation engine can't interpolate Tailwind classes.
5. **No hardcoded font weights or line heights.** Exception: `leading-relaxed` for extended reading (lyrics, cultural context). Let `theme` handle the rest.
6. **No new colors.** If a color isn't in the palette (`#0b1628`, `#0d1b30`, `#162040`, `#06b6d4`, `#c084fc`, the border rgba values), it doesn't go in.
7. **Click targets ≥ 40×40px.**
8. **Don't add per-word action buttons.** See the guide's word-chip section for why.

## When finishing any UI edit

Run the Testing Checklist at [DEVELOPER_GUIDE.md#testing-checklist](../../../DEVELOPER_GUIDE.md#testing-checklist) before declaring the work done. If in doubt, use [references/review-checklist.md](references/review-checklist.md) as a faster companion.
