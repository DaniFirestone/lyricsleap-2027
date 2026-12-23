# LyricsLeap Developer Guide

**Last Updated**: 2026-03-24  
**Purpose**: Development standards, UX principles, and implementation guidance for maintaining consistency and learning effectiveness.

---

## Table of Contents
1. [Core Design Philosophy](#core-design-philosophy)
2. [Typography Standards](#typography-standards)
3. [Interactive Elements: Word-by-Word Analysis](#interactive-elements-word-by-word-analysis)
4. [Learning Science Principles](#learning-science-principles)
5. [Component Standards](#component-standards)
6. [Animation Guidelines](#animation-guidelines)
7. [Print-First Development](#print-first-development)

---

## Core Design Philosophy

### Flat, Dark Navy Aesthetic
**Rule**: No gradients, no glows, no box shadows (except for logo).

**Color Palette**: the CSS variables in `src/app/globals.css`, used through Tailwind classes. Don't write hex values or Tailwind's own cyan/slate/purple in components.

| Class | Color | Use |
|-------|-------|-----|
| `background` | navy, `215 65% 10%` | Page |
| `card` | `215 55% 14%` | Panels |
| `popover` | `215 60% 12%` | Popovers, menus |
| `muted` | `215 45% 18%` | Quiet fills |
| `primary` | teal, `180 65% 55%` | Main buttons, active states, focus |
| `accent` | yellow, `45 100% 60%` | Cultural notes, highlights |
| `destructive` | red, `0 70% 60%` | Errors, removing things |
| `border` | `215 40% 25%` | Borders |

The LUX theme and palabra cita's cream sheet (`.cita-theme`) redefine the same variables, which is why hard-coded colors break them.

**Why Flat?**
- Reduces cognitive load during learning
- Lets interactive content (lyrics, words) take center stage
- Maintains focus on language, not UI ornamentation
- Faster rendering = smoother interactions

### One Song, Deeply Learned
Every feature should support **focused, single-song exploration** leading to **printable offline materials**.

**Anti-patterns to avoid**:
- ❌ Multi-song management features
- ❌ Large-scale digital flashcard libraries
- ❌ Features encouraging prolonged screen time
- ❌ Gamification that keeps users online

**Patterns to embrace**:
- ✅ Clear, prominent print CTAs
- ✅ Quick exploration tools (10-15 min sessions)
- ✅ Deep analysis for one song at a time
- ✅ Offline-first thinking

---

## Typography Standards

### Hierarchy & Sizing

**Purpose**: Optimized for **extended reading** and **quick scanning** during 10-15 minute online sessions.

| Element | Size | Use Case | Rationale |
|---------|------|----------|-----------|
| **Lyric lines** | `text-base` (16px) | Primary content reading | Extended reading requires 16px minimum for comfort |
| **Selected line (insights)** | `text-base` (16px) | Focused analysis | Matches lyric panel for visual consistency |
| **Song title** | `text-lg` (18px) | Page headers | Prominence without overwhelming |
| **Body text (cultural context)** | `text-sm` (14px) | Secondary reading | Sufficient for contextual information |
| **Word chips - main** | `text-sm` (14px) | Interactive elements | Compact but readable |
| **Word chips - translation** | `text-xs` (12px) | Supplementary info | Visually subordinate to main word |
| **UI labels** | `text-xs uppercase` | Section headers | Clear hierarchy markers |
| **Buttons** | `text-sm` (14px) | CTAs | Standard action text |
| **Line numbers** | `text-xs` (12px) | Reference markers | Non-intrusive |

### Implementation Rules

```tsx
// ✅ CORRECT: Lyric text
<p className="text-base leading-relaxed text-white">
  {line.original}
</p>

// ❌ INCORRECT: Don't use text-sm for primary lyric content
<p className="text-sm text-white">
  {line.original}
</p>
```

```tsx
// ✅ CORRECT: Section headers
<p className="text-xs text-gray-600 uppercase tracking-wider mb-3">
  Word by Word
</p>

// ✅ CORRECT: Cultural context body
<div className="text-sm text-gray-400 leading-relaxed">
  {culturalContext.explanation}
</div>
```

**Font Weight & Line Height Rules**:
- Do NOT use Tailwind font-size, font-weight, or line-height classes unless user specifically requests changes
- Exception: Use `leading-relaxed` for multi-line readable content (lyrics, cultural context)
- Default theme styles in `/src/styles/theme.css` handle most typography

---

## Interactive Elements: Word-by-Word Analysis

### Current Implementation (Approved Design)

**Component**: `ExplanationPanel.tsx`, Word-by-Word section

**Interaction Pattern**:
1. User clicks word chip
2. Word chip highlights in teal (`primary`)
3. Tooltip appears ABOVE chip (if note exists)
4. Click again to dismiss

**Visual States**:
```tsx
// Default
'border-border/50 bg-background hover:border-primary/40'

// Active (clicked)
'border-primary/40 bg-primary/10'
```

### ✅ What We Kept (and Why)

| Feature | Rationale | Learning Science Principle |
|---------|-----------|---------------------------|
| **Simple word + translation** | Reduces cognitive load | Chunking: Present minimal information units |
| **Click-to-reveal notes** | Progressive disclosure | User controls depth of exploration |
| **Tooltip above (not modal)** | Contextual, non-disruptive | Spatial proximity: Info near source |
| **Clean visual design** | Focus on content, not chrome | Minimize extraneous cognitive load |
| **No grammar labels by default** | Encourages pattern recognition | Implicit learning before explicit rules |
| **No "Add to Flashcard" on every word** | Prevents decision fatigue | Reduce cognitive interruptions |

### ❌ What We Rejected (Production Screenshot)

The production version shown in screenshots included:
- Grammar labels ("verb") visible immediately
- "Root" information shown by default
- "Add to Flashcards" button on every word hover
- "Deep Dive" expandable section
- Multiple layers of information architecture

**Why we rejected it**:
1. **Cognitive overload**: Too much info presented simultaneously
2. **Decision fatigue**: Constant "Add to Flashcard" prompts interrupt flow
3. **Premature complexity**: Grammar labels before learner discovers patterns
4. **Visual clutter**: Detracts from the learning content itself

The code is in `ExplanationPanel.tsx`.

### Future Enhancements (If Needed)

If additional word metadata is needed (grammar, root, etc.), implement using:
1. **Secondary click action** (e.g., right-click or long-press)
2. **Expandable section at bottom** of insights panel (not per-word)
3. **User preference toggle** ("Show advanced grammar")

**Never add per-word action buttons** - this creates decision points that interrupt learning flow.

---

## Learning Science Principles

### 1. Cognitive Load Theory

**Principle**: Learners have limited working memory. Reduce extraneous load to maximize germane load (actual learning).

**Implementation**:
- Flat design (no visual distractions)
- Progressive disclosure (tooltips on demand)
- Single song focus (no multi-tasking)
- Clean information hierarchy

```tsx
// ✅ GOOD: Information revealed on demand
{showTranslation && <p>{translation}</p>}

// ❌ BAD: Everything visible at once
<div>
  <p>{original}</p>
  <p>{translation}</p>
  <p>{grammarNote}</p>
  <p>{culturalContext}</p>
  <button>Add</button>
  <button>Enrich</button>
</div>
```

### 2. Active Recall & Testing Effect

**Principle**: Retrieval practice strengthens memory more than passive review.

**Implementation**:
- Word chips show translation but encourage mental retrieval first
- Print materials enable spaced repetition offline
- Cultural context provides "testing" through explanation

**Not implemented** (by design):
- Flashcard testing UI (users do this offline with printed materials)
- Built-in SRS (spaced repetition system)
- Progress tracking

**Why?** We want users to **get offline quickly** and practice with music.

### 3. Dual Coding Theory

**Principle**: Information encoded both verbally and visually is better retained.

**Implementation**:
- Lyrics paired with music (auditory + visual)
- Word chips (visual grouping + semantic meaning)
- Print format enables physical annotation (kinesthetic)

### 4. Contextual Learning

**Principle**: Information learned in rich context is better retained and transferred.

**Implementation**:
- Cultural context section (why phrases matter)
- Full song context (not isolated vocabulary)
- Music as emotional anchor (emotional context aids memory)

### 5. Progressive Disclosure

**Principle**: Present information when users need it, not all at once.

**Implementation Checklist**:
- [ ] Is this information needed immediately? → Show it
- [ ] Is this information optional/advanced? → Hide behind click/toggle
- [ ] Does this create a decision point? → Minimize or batch decisions

```tsx
// ✅ GOOD: Progressive disclosure
<AnimatePresence>
  {contextExpanded && <DetailedExplanation />}
</AnimatePresence>

// ❌ BAD: Always visible
<DetailedExplanation />
```

---

## Component Standards

### Border & Background Patterns

```tsx
// Standard card
<div className="rounded-2xl border border-border/50 bg-card">

// Interactive element (default)
<button className="rounded-xl border border-border/50 bg-background hover:border-primary/40">

// Interactive element (active)
<button className="rounded-xl border border-primary/40 bg-primary/10">
```

### Icon Sizing Standards

| Context | Icon Size | Usage |
|---------|-----------|-------|
| Large feature icons | `w-6 h-6` | Empty states, large CTAs |
| Standard UI icons | `w-4 h-4` | Buttons, section headers |
| Compact icons | `w-3.5 h-3.5` | Inline hints, small labels |

```tsx
// ✅ Section header
<Sparkles className="w-4 h-4 text-primary" />

// ✅ Empty state
<MousePointerClick className="w-6 h-6 text-primary/50" />

// ✅ Inline hint
<MousePointerClick className="w-3.5 h-3.5" />
```

---

## Animation Guidelines

Animations are plain CSS: Tailwind transitions, the `animate-*` classes in `tailwind.config.ts` (`fade-in`, `fade-in-up`, `scale-in`, `accordion-*`), and `tailwindcss-animate` for Radix open/close states. There is no animation library in the project; don't add one for a small effect.

### Performance Rules
- Keep animation durations between 0.15s - 0.35s
- Avoid animating `width` or complex CSS properties; prefer `opacity`, `x`, `y`, `scale`

---

## Print-First Development

### Philosophy
Every feature should ask: **"Does this help users create better printable materials?"**

### Print Button Placement Rules

**Primary CTA**: Print buttons must be:
- Visually prominent (not hidden in menus)
- Clearly labeled with icon + text
- Accessible within 2 clicks from any state

**Current Locations**:
- Song detail page header: `Print Lyrics` button
- Not on the flashcard panel: flashcards are reviewed on screen, never printed (it wastes paper)

### Print Route Patterns

Print routes use separate pages optimized for `@media print`:

```tsx
// Route: /print-song/:songId
export function PrintSong() {
  // Uses window.print() CSS
  // No header/footer chrome
  // High-contrast, printer-friendly colors
}
```

**Key principles**:
- Open in new tab (`window.open(..., '_blank')`)
- No navigation UI in print view
- Optimized for 8.5x11" paper
- Side-by-side columns where possible
- Line numbers for reference

### Session Design

**Target**: 10-15 minute online sessions → Print → Offline practice

**Features that support this**:
- ✅ Quick "Suggest Flashcards" automation
- ✅ Inline translation toggle (instant overview)
- ✅ One-click word analysis
- ✅ Persistent print CTAs

**Features to avoid**:
- ❌ Complex flashcard editors (overwhelming)
- ❌ Multi-song session management
- ❌ In-app testing/quizzing (do offline)
- ❌ Social features (sharing, comments)

---

## Component File Organization

See the directory structure in `CLAUDE.md`.

---

## Decision Log

### 2026-03-24: Typography Size Increase

**Changed**:
- Lyric line text: `text-sm` → `text-base`
- Selected line in insights: `text-sm` → `text-base`

**Rationale**:
- Extended reading requires 16px minimum for comfort
- Aligns with 10-15 minute focused session goals
- Reduces eye strain during deep exploration

**Learning science**:
- Larger text = less visual fatigue = better retention
- Comfortable reading = longer focus = deeper learning

### 2026-03-24: Word Interaction Design (Approved Current, Rejected Production)

**Decision**: Keep current simple click-to-reveal design; reject production's complex hover system.

**Rejected features** (from production screenshot):
- Per-word grammar labels visible by default
- "Add to Flashcards" button on every word
- "Deep Dive" expandable per word
- Root/etymology shown immediately

**Rationale**:
- **Cognitive load**: Production version overwhelms with information
- **Decision fatigue**: Constant action prompts interrupt learning flow
- **Visual clutter**: Detracts from content
- **Premature complexity**: Grammar labels should come after pattern recognition

**Learning science alignment**:
- Progressive disclosure > information dump
- User-controlled exploration > system-driven prompts
- Minimal UI = maximal content focus
- Pattern recognition before explicit grammar

**Implementation**:
- Word chip shows: word + translation only
- Click reveals: optional note in tooltip (if exists)
- No action buttons on individual words
- Clean, flat visual style

---

## Testing Checklist

Before merging features, verify:

**Typography**:
- [ ] Primary content uses `text-base` (lyrics, selected lines)
- [ ] Buttons use `text-sm`
- [ ] Labels/hints use `text-xs`
- [ ] No hardcoded font weights or line heights (unless intentional)

**Colors**:
- [ ] Only theme classes (`bg-card`, `text-primary`, `border-border`...), no hex values
- [ ] Teal (`primary`) for main actions, yellow (`accent`) for cultural notes
- [ ] Looks right in the LUX theme too

**Flat Design**:
- [ ] No gradients (except logo)
- [ ] No glows
- [ ] No box shadows
- [ ] Borders use `border-border`

**Interactions**:
- [ ] Click targets are at least 40x40px
- [ ] Hover states provide visual feedback
- [ ] Active states are clearly distinguishable
- [ ] No action buttons that interrupt learning flow

**Animations**:
- [ ] Durations between 0.15s - 0.35s
- [ ] Stagger delays feel natural (0.03-0.05s per item)

**Print-First**:
- [ ] Print CTAs are visible and prominent
- [ ] Print routes open in new tab
- [ ] Print layouts optimized for 8.5x11"
- [ ] No unnecessary UI chrome in print views

**Learning Effectiveness**:
- [ ] Cognitive load minimized (progressive disclosure)
- [ ] User controls depth of exploration
- [ ] Information hierarchy clear
- [ ] No decision fatigue (minimize prompted actions)

---

## Quick Reference

### When to Use What

| Need | Solution | File |
|------|----------|------|
| Add new color | Use an existing theme class | `globals.css` |
| Animate a component | A Tailwind transition or `animate-*` class | `tailwind.config.ts` |
| Size text | Follow typography hierarchy | This doc |
| Add word metadata | Use progressive disclosure (tooltip/expandable) | `ExplanationPanel.tsx` |
| Create print feature | New route + window.open() | `src/app/print-*/` |
| Show/hide content | State, or a Radix primitive | `src/components/ui/` |

---

## Philosophy Summary

**LyricsLeap exists to create one thing**: Excellent printable study materials for one song at a time.

Every line of code should serve this mission:
- Fast exploration (10-15 min online)
- Deep analysis (word-level insights)
- Beautiful printouts (offline practice materials)
- Musical learning (emotional memory anchors)

**Not a flashcard app. Not a lyrics database. Not a social platform.**

A focused tool for learning languages through music, one song at a time, mostly offline.

---

*This guide is a living document. Update it when new patterns emerge or decisions are made.*
