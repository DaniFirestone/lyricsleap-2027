# Known Deviations

Intentional divergences from [DEVELOPER_GUIDE.md](../../../../DEVELOPER_GUIDE.md). The guide is treated as aspirational; where product decisions have moved past it, we log the deviation here and the skill should **not** flag these as violations.

**Behavior**: when editing a file with a logged deviation, proceed with the change as requested. Don't lecture the user about the guide rule. If a follow-up actually requires removing the deviating feature, the user will ask.

## Entries

### 1. Per-word "Add to Flashcards"

**Files**: [src/components/lyricsleap/ExplanationPanel.tsx](../../../../src/components/lyricsleap/ExplanationPanel.tsx), anywhere word chips render an "Add to Flashcards" action.
**Guide rule** (diverged from): §Interactive Elements — "Never add per-word action buttons — this creates decision points that interrupt learning flow."
**Why it stays**: this is a core flashcard-creation path. Product decision: the convenience of one-click add outweighs the flow-interruption concern. Flashcards are the primary learning artifact the app produces.

### 2. Per-word Deep Dive

**Files**: [src/components/lyricsleap/WordDeepDivePanel.tsx](../../../../src/components/lyricsleap/WordDeepDivePanel.tsx), [src/components/lyricsleap/InteractiveTextView.tsx](../../../../src/components/lyricsleap/InteractiveTextView.tsx).
**Guide rule** (diverged from): §Interactive Elements — "Rejected: 'Deep Dive' expandable section per word."
**Why it stays**: deep dive is opt-in (requires explicit user action), so it's progressive disclosure in practice. Product decision: the value of the richer analysis justifies the UI.

### 3. Grammar labels visible by default

**Files**: [src/components/lyricsleap/ExplanationPanel.tsx](../../../../src/components/lyricsleap/ExplanationPanel.tsx) and any popover/panel that shows POS, conjugation, person.
**Guide rule** (diverged from): §Interactive Elements — guide prefers implicit pattern recognition before explicit grammar.
**Why it stays**: the app has Spanish-specific grammar tooling (`grammar-labels.ts`, conjugation phrases, standard forms) that's genuinely useful to learners. Product decision: show grammar by default; let the user ignore what they don't need.

### 4. Palabra cita's cream sheet and serif

**Files**: `src/app/cita/**`, `src/components/cita/**`, [src/components/lyricsleap/FlashcardDeck.tsx](../../../../src/components/lyricsleap/FlashcardDeck.tsx) (anything inside `.cita-theme`).
**Guide rule** (diverged from): the navy-only palette and single typeface.
**Why it stays**: product decision (Dec 2026). Citas sit on a cream sheet with serif Spanish wherever they appear, inside LyricsLeap's navy, header and teal, so the two feel like one app and stay distinct.

---

## Adding a new deviation

If you find a pattern that the guide rejects but the product has decided to keep, add it here with:
- **Files**: paths where it lives
- **Guide rule**: the exact rule diverged from
- **Why it stays**: the product reasoning

Do this when the user explicitly validates the pattern. A new deviation requires a product decision, not a developer-made exception.
