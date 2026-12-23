# Known Violations

Pre-existing conflicts between the codebase and [DEVELOPER_GUIDE.md](../../../../DEVELOPER_GUIDE.md). Surface these when editing the affected file; do not proactively refactor unrelated work.

**Before acting on any entry, grep to confirm it still exists** — this file will go stale as cleanup happens. Each entry below names the exact pattern to grep for.

## How to use this file

- Editing a file listed here → mention the relevant violation alongside your change, suggest the flat-design replacement, but only refactor if the user asks or the current change directly touches the violating line.
- Editing a file NOT listed here → run the [review-checklist.md](review-checklist.md) normally.
- Spotted a NEW violation not in this list → add it below.
- Fixed an entry → delete it from this file in the same commit.

## Entries

### 1. `backdrop-blur` on the header and cards

**Grep**: `backdrop-blur`
**Rule broken**: Flat design (guide §Core Design Philosophy).
**Recommended action**: replace with a flat background.

### 2. Shadow scale in tailwind.config.ts

**File**: [tailwind.config.ts](../../../../tailwind.config.ts)
**Grep**: `shadow-(soft|medium|large|xl)`
**Rule broken**: "No box shadows except logo" (guide §Core Design Philosophy).
**Recommended action**: remove with entries 3 and 4, which use it.

### 3. `shadow-medium` on Button primitive

**File**: [src/components/ui/button.tsx](../../../../src/components/ui/button.tsx)
**Grep**: `shadow-(sm|md|lg|xl|soft|medium|large)` in `button.tsx`
**Rule broken**: Flat design — buttons should have borders + flat fills, not shadows.
**Recommended action**: remove shadow classes from button variants. Use border + background swaps for state changes.

### 4. `shadow-large hover:shadow-xl` on Card primitive

**File**: [src/components/ui/card.tsx](../../../../src/components/ui/card.tsx)
**Grep**: `shadow-` in `card.tsx`
**Rule broken**: Flat design — cards are `rounded-2xl border border-border bg-card`, no shadow.
**Recommended action**: remove all `shadow-*` classes; rely on border + background-color contrast for separation.

---

## When these get big

If the inventory grows beyond ~8 entries, that's a signal to do a focused cleanup pass rather than maintaining a long list. Propose this to the user as a dedicated task.
