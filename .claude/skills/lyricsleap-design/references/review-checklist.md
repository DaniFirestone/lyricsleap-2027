# Review Checklist

Run this after any UI edit, or when asked to review a component. Report violations as `file:line` references. For each section, the **grep** column gives the exact pattern to search.

**Scope rule**: if this edit *introduces* a new violation, block. If the file *already* had one and this edit doesn't touch it, note and move on — don't turn a small change into a refactor. See [known-violations.md](known-violations.md) for pre-existing issues; see [known-deviations.md](known-deviations.md) for features that intentionally diverge from the guide.

## Typography

- [ ] Primary content (lyrics, selected lines) uses `text-base` — grep: `text-(sm|xs).*lyric`
- [ ] Buttons use `text-sm` — grep: `<button.*text-(base|lg|xl)`
- [ ] Section labels use `text-xs uppercase` — grep: `uppercase` in label contexts
- [ ] No hardcoded `font-(bold|medium|light)` or `leading-(tight|loose)` except `leading-relaxed` — grep: `font-bold|font-medium|font-light|leading-tight|leading-loose`

## Colors

- [ ] Theme classes only, no hex or Tailwind cyan/slate/purple — grep: `#[0-9a-fA-F]{6}|(cyan|slate|purple)-[0-9]`
- [ ] Teal (`primary`) for main actions, yellow (`accent`) for cultural notes
- [ ] No new palette colors introduced

## Flat design

- [ ] **No `bg-gradient-*`** anywhere — grep: `bg-gradient-`
- [ ] **No `shadow-*`** except on the logo — grep: `shadow-(sm|md|lg|xl|2xl|soft|medium|large|xl|inner|glow)`
- [ ] **No glow classes** — grep: `glow-(primary|accent|secondary)`
- [ ] **No glassmorphism utilities** on new code — grep: `\.glass(-strong|-card)?|backdrop-blur`
- [ ] Borders use `border-border`

## Interactions

- [ ] Click targets ≥ 40×40px (visual check; watch for `p-1`/`p-1.5` on clickable items)
- [ ] Hover and active states both defined (not just hover)
- [ ] **No per-word action buttons** (Add to Flashcards, Deep Dive button on each word) — see [known-deviations.md](known-deviations.md) before flagging

## Animations

- [ ] Durations 0.15s–0.35s (`duration: 0.15`–`0.35`, or tailwind `duration-200`–`duration-300`)
- [ ] Staggered lists use delays in the 0.03–0.05s per-item range
- [ ] No animation of `width` or complex CSS properties

## Print-first

- [ ] If this is a user-facing feature, it supports or doesn't block printing
- [ ] Print CTAs (if present) are visible, not buried
- [ ] New print routes open in a new tab (`window.open(..., '_blank')`)

## Learning effectiveness

- [ ] Information revealed on demand (progressive disclosure), not all at once
- [ ] No new decision points that interrupt learning flow (extra prompts/buttons mid-task)
- [ ] User controls depth of exploration (click to reveal, not auto-expand)

## Reporting template

```
<file>:<line> — <one-line violation>
  Rule: DEVELOPER_GUIDE.md § <section>
  Scope: <new|pre-existing — see known-violations.md>
```
