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

**Color Palette**:
```css
--background-primary:   #0b1628   /* Main background */
--background-secondary: #0d1b30   /* Card surfaces */
--background-tertiary:  #162040   /* Button fills */
--accent-cyan:          #06b6d4   /* Primary accent */
--accent-purple:        #c084fc   /* Secondary accent (cultural context) */
--border-primary:       rgba(51,65,85,0.6)   /* Standard borders */
--border-secondary:     rgba(100,116,139,1)  /* Slate-700 */
```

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

**Component**: `LineInsights.tsx` - Word-by-word section

**Interaction Pattern**:
1. User clicks word chip
2. Word chip highlights with cyan accent
3. Tooltip appears ABOVE chip (if note exists)
4. Click again to dismiss

**Visual States**:
```tsx
// Default state
border: 'border-slate-700/60'
background: '#0b1628'
hover: 'border-slate-600'

// Active state (clicked)
border: 'border-cyan-500/40'
background: 'rgba(6,182,212,0.08)'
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

### Implementation Code Example

```tsx
// ✅ APPROVED: Simple, progressive disclosure
<motion.button
  onClick={() => setActiveWord(activeWord === item.word ? null : item.word)}
  className={`relative rounded-xl px-3 py-2 text-left border transition-all ${
    activeWord === item.word
      ? 'border-cyan-500/40'
      : 'border-slate-700/60 hover:border-slate-600'
  }`}
  style={{
    backgroundColor:
      activeWord === item.word ? 'rgba(6,182,212,0.08)' : '#0b1628',
  }}
>
  <div className="text-sm text-white">{item.word}</div>
  <div className="text-xs text-gray-500">{item.translation}</div>
  
  {/* Tooltip - only shows if word is active AND note exists */}
  <AnimatePresence>
    {activeWord === item.word && item.note && (
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 4 }}
        className="absolute bottom-full left-0 mb-2 px-3 py-1.5 rounded-lg text-xs text-gray-300 whitespace-nowrap border border-slate-700 z-10"
        style={{ backgroundColor: '#0b1628' }}
      >
        {item.note}
      </motion.div>
    )}
  </AnimatePresence>
</motion.button>
```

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

### Color Application in Motion Components

**Rule**: Never use Tailwind color classes directly in Motion components when animating.

**Why?**: Motion's animation engine can't interpolate Tailwind classes, causing animation errors.

```tsx
// ❌ WRONG: Tailwind classes in animated components
<motion.div className="bg-cyan-400/10 border-cyan-500">

// ✅ CORRECT: Explicit rgba/hex values in style prop
<motion.div 
  style={{ 
    backgroundColor: 'rgba(6,182,212,0.08)',
    border: '1px solid rgba(6,182,212,0.3)'
  }}
>
```

**Components to watch**:
- Header navigation pill (`layoutId="header-pill"`)
- Song card hover states
- Word chip active states
- Any component using `motion.div` with color transitions

### Border & Background Patterns

```tsx
// Standard card
<div 
  className="rounded-2xl border border-slate-800"
  style={{ backgroundColor: '#0d1b30' }}
>

// Interactive element (default)
<button 
  className="rounded-xl border border-slate-700/60 hover:border-slate-600"
  style={{ backgroundColor: '#0b1628' }}
>

// Interactive element (active)
<button 
  className="border-cyan-500/40"
  style={{ backgroundColor: 'rgba(6,182,212,0.08)' }}
>
```

### Icon Sizing Standards

| Context | Icon Size | Usage |
|---------|-----------|-------|
| Large feature icons | `w-6 h-6` | Empty states, large CTAs |
| Standard UI icons | `w-4 h-4` | Buttons, section headers |
| Compact icons | `w-3.5 h-3.5` | Inline hints, small labels |

```tsx
// ✅ Section header
<Sparkles className="w-4 h-4 text-cyan-400" />

// ✅ Empty state
<MousePointerClick className="w-6 h-6 text-cyan-400/50" />

// ✅ Inline hint
<MousePointerClick className="w-3.5 h-3.5" />
```

---

## Animation Guidelines

### Motion Library Usage

**Import**: Always use `motion/react` (not `framer-motion`)

```tsx
import { motion, AnimatePresence } from 'motion/react';
```

### Standard Animation Patterns

**Page entrance**:
```tsx
<motion.div
  initial={{ opacity: 0, y: 12 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ delay: 0.08 }}
>
```

**Staggered list items**:
```tsx
{items.map((item, index) => (
  <motion.div
    key={item.id}
    initial={{ opacity: 0, x: -8 }}
    animate={{ opacity: 1, x: 0 }}
    transition={{ delay: 0.08 + index * 0.035 }}
  >
))}
```

**Expandable content**:
```tsx
<AnimatePresence>
  {isExpanded && (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.25 }}
    >
  )}
</AnimatePresence>
```

**Interactive feedback** (hover, click):
```tsx
// Subtle scale on entrance
initial={{ opacity: 0, scale: 0.9 }}
animate={{ opacity: 1, scale: 1 }}

// Pulsing attention grabber
<motion.div
  animate={{ scale: [1, 1.5, 1], opacity: [0.3, 0, 0.3] }}
  transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
/>
```

### Performance Rules
- Keep animation durations between 0.15s - 0.35s
- Use `transition={{ type: 'spring' }}` sparingly (only for layout animations)
- Always use `AnimatePresence` when conditionally rendering Motion components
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

```
/src/app/
  ├── components/
  │   ├── Header.tsx              # Global navigation
  │   ├── LanguageSelector.tsx    # Future feature
  │   ├── LineInsights.tsx        # ⭐ Word-by-word analysis panel
  │   ├── SongCard.tsx            # Song list item
  │   ├── UploadSection.tsx       # Future feature
  │   └── ui/                     # Reusable primitives
  ├── pages/
  │   ├── Home.tsx                # Main song library
  │   ├── SongDetail.tsx          # ⭐ Primary learning interface
  │   └── PrintSong.tsx           # Print-optimized view
  ├── data/
  │   └── songs.ts                # ⭐ Shared song data
  ├── routes.ts                   # React Router configuration
  └── App.tsx                     # Router provider

/src/styles/
  ├── theme.css                   # Design tokens, base styles
  └── fonts.css                   # Font imports ONLY
```

### Component Responsibilities

**LineInsights.tsx**: 
- Display selected lyric line
- Word-by-word breakdown with click interaction
- Cultural context expandable section
- Close handler

**SongDetail.tsx**:
- Two-column layout (lyrics + insights)
- Line selection state management
- Translation toggle
- Print CTA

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
- [ ] Motion components use explicit `rgba()` or `hex` values, not Tailwind classes
- [ ] Dark navy palette maintained (`#0b1628`, `#0d1b30`, `#162040`)
- [ ] Cyan accents for primary (`#06b6d4` / `rgba(6,182,212,...)`)
- [ ] Purple accents for cultural context (`#c084fc`)

**Flat Design**:
- [ ] No gradients (except logo)
- [ ] No glows
- [ ] No box shadows
- [ ] Borders use `border-slate-800` or `border-slate-700/60`

**Interactions**:
- [ ] Click targets are at least 40x40px
- [ ] Hover states provide visual feedback
- [ ] Active states are clearly distinguishable
- [ ] No action buttons that interrupt learning flow

**Animations**:
- [ ] Durations between 0.15s - 0.35s
- [ ] `AnimatePresence` wraps conditional renders
- [ ] No janky color transitions (use explicit values)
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
| Add new color | Use existing palette variables | This doc, theme.css |
| Animate a component | Use Motion with explicit rgba values | Any component |
| Size text | Follow typography hierarchy | This doc |
| Add word metadata | Use progressive disclosure (tooltip/expandable) | LineInsights.tsx |
| Create print feature | New route + window.open() | pages/Print*.tsx |
| Show/hide content | AnimatePresence + state | Any component |

### Common Patterns

```tsx
// Standard card container
<div 
  className="rounded-2xl border border-slate-800 p-5"
  style={{ backgroundColor: '#0d1b30' }}
>

// Interactive button
<button 
  className="px-4 py-2 rounded-xl text-sm border border-slate-700 hover:border-slate-600 transition-all"
  style={{ backgroundColor: '#162040' }}
>

// Cyan accent button
<button 
  className="px-4 py-2 rounded-xl text-sm border border-cyan-500/50 text-cyan-300"
  style={{ backgroundColor: 'rgba(6,182,212,0.08)' }}
>

// Motion entrance
<motion.div
  initial={{ opacity: 0, y: 12 }}
  animate={{ opacity: 1, y: 0 }}
>
```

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
