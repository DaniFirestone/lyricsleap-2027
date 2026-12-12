# LyricsLeap Design Document
## Figma Checklist for Revised Design

**Purpose**: Comprehensive reference of every screen, component, state, and user interaction in LyricsLeap. Use this as a checklist when building Figma frames.

**Core Philosophy**: Learn online (10-15 min) → Print it out → Enjoy offline with music

---

## Table of Contents

1. [Design Tokens](#1-design-tokens)
2. [Pages & Routes](#2-pages--routes)
3. [Global Elements](#3-global-elements)
4. [Screen 1: Upload Mode (Landing)](#4-screen-1-upload-mode-landing)
5. [Screen 2: Learn & Review Mode](#5-screen-2-learn--review-mode)
6. [Screen 3: Expanded Lyrics Mode](#6-screen-3-expanded-lyrics-mode)
7. [Modal: Suggested Flashcards](#7-modal-suggested-flashcards)
8. [Modal: Vocabulary Triage](#8-modal-vocabulary-triage)
9. [Modal: Edit Details](#9-modal-edit-details)
10. [Modal: Restart Confirmation](#10-modal-restart-confirmation)
11. [Page: Print Song](#11-page-print-song)
12. [Page: Print Flashcards](#12-page-print-flashcards)
13. [Page: About](#13-page-about)
14. [User Flow Maps](#14-user-flow-maps)
15. [Responsive Breakpoints](#15-responsive-breakpoints)
16. [LUX Theme Variant](#16-lux-theme-variant)

---

## 1. Design Tokens

### Colors (Default Dark Theme)

| Token | Value | Usage |
|---|---|---|
| Background | `hsl(215, 65%, 10%)` / #0D1526 | Page background |
| Primary | `hsl(180, 65%, 55%)` / teal | Buttons, links, highlights |
| Secondary | `hsl(220, 62%, 16%)` / #132039 | Card backgrounds |
| Accent | `hsl(45, 100%, 60%)` / #FFCC33 | Emphasis, badges |
| Muted | `hsl(215, 45%, 18%)` | Subtle backgrounds |
| Muted Foreground | `hsl(0, 0%, 82%)` | Secondary text |
| Destructive | `hsl(0, 84%, 60%)` | Delete, errors |
| Border | `hsl(215, 40%, 22%)` | Card borders |
| Card | `hsl(218, 55%, 14%)` | Card surfaces |
| Radius | 0.75rem (12px) | All rounded corners |

### Typography

| Token | Font | Usage |
|---|---|---|
| Headline | Space Grotesk | Headers, brand, card titles |
| Body | Inter | All body text, UI elements |
| Code | Monospace | (reserved) |

### Effects

- **Glassmorphism**: `backdrop-blur(12px)` with `rgba` backgrounds — used on cards
- **Glow**: Box-shadow in primary/accent/secondary colors — used on interactive elements
- **Animations**: fade-in, fade-in-up, scale-in, shimmer (loading), glow-pulse

---

## 2. Pages & Routes

| Route | Page | Description |
|---|---|---|
| `/` | Main App | Upload mode or Learn & Review mode |
| `/about` | About | Creator info, feedback form, release notes |
| `/print-song` | Print Song | White page, lyrics + translations for printing |
| `/print-flashcards` | Print Flashcards | White page, flashcard grid for printing |

---

## 3. Global Elements

### 3a. Header (sticky)

- [ ] Logo: Zap icon + "LyricsLeap" in headline font
- [ ] Nav links: "Home" (active state), "About"
- [ ] Restart button (circular icon, RotateCw) — only visible when content is loaded
- [ ] Sticky positioning at top

**States:**
- [ ] Default (no restart button — upload mode)
- [ ] With restart button (content loaded)
- [ ] Active nav link highlight

### 3b. Footer

- [ ] "LyricsLeap" copyright text
- [ ] Subtle border-top separator

### 3c. Page Background

- [ ] Gradient background (deep navy)

---

## 4. Screen 1: Upload Mode (Landing)

**Layout**: Centered content, two columns on desktop (uploader left, empty state right)

### 4a. ContentUploader Card

- [ ] Card with glass effect
- [ ] Title: "Choose Your Content"

**Language Selector:**
- [ ] Current language displayed as text with pencil edit icon
- [ ] Edit mode: dropdown with 8 languages (Spanish, Icelandic, Japanese, English, French, German, Korean, Dutch)
- [ ] Default: Spanish

**Sample Songs Section:**
- [ ] Grid/list of sample song buttons (varies by language)
- [ ] Spanish: ~10 Bad Bunny songs (MONACO, SAFAERA, BAILE INoLVIDABLE, etc.)
- [ ] Icelandic: 3 songs
- [ ] Japanese: 1 song
- [ ] Each button shows song title
- [ ] Loading state on button when selected

**LUX Album Toggle:**
- [ ] "Go to LUX" button — switches to ROSALIA album track list
- [ ] LUX view: album-specific song list with different styling
- [ ] "Back" to return to default samples

**Custom Content Options:**
- [ ] "Upload TXT File" — file input accepting .txt
- [ ] "Enter Text" button — reveals textarea
- [ ] Textarea with placeholder text
- [ ] "Analyze Text" submit button

**States to design:**
- [ ] Default (language selector + sample songs)
- [ ] Language dropdown open
- [ ] LUX album view (themed)
- [ ] Paste textarea expanded
- [ ] Loading (after song/text selected)

### 4b. Empty State Panel (right column)

- [ ] "Ready to start?" message
- [ ] Instructional text guiding user to select content
- [ ] Decorative illustration or icon

---

## 5. Screen 2: Learn & Review Mode

**Layout**: Two-column grid on desktop (lg breakpoint). Left: InteractiveTextView. Right: ExplanationPanel + FlashcardDeck stacked.

### 5a. InteractiveTextView (Left Column)

**Card Header:**
- [ ] Song title (headline font)
- [ ] Artist name (if present)
- [ ] Language badge(s)
- [ ] Edit (pencil) icon button — opens EditDetailsModal
- [ ] Print button (printer icon)

**Action Bar:**
- [ ] "Show Translation" / "Hide Translation" toggle button
  - [ ] Alternative label for multilingual: "Use Multi-Language Translation"
- [ ] "Expand" / "Collapse" button (full-width lyrics toggle, desktop only)

**Lyrics Area:**
- [ ] Each line is a clickable row
- [ ] Selected line: highlighted background
- [ ] Each word within a line is individually clickable with hover state
- [ ] Selected word: distinct highlight color

**Inline Translations (when toggled on):**
- [ ] Translation text appears below each original line
- [ ] Italic styling, muted color
- [ ] In multilingual mode: language badge next to each line (e.g., "ES", "EN")

**Content Expansion:**
- [ ] "Show Full Lyrics" / "Show Less" link at bottom of lyrics area
- [ ] When collapsed: shows ~first 15 lines with fade-out

**States to design:**
- [ ] No line selected (default after load)
- [ ] Line selected (highlighted, right panel populated)
- [ ] Word selected within a line
- [ ] Inline translations visible
- [ ] Inline translations loading (spinner on button)
- [ ] Multilingual mode with language badges
- [ ] Content collapsed (partial view with "Show Full Lyrics")
- [ ] Content expanded (all lines visible)
- [ ] Processing/loading skeleton (initial content load)

### 5b. ExplanationPanel (Right Column, Top)

**Card Header:**
- [ ] Title: "Context & Insights"
- [ ] Proficiency level indicator (clickable badge cycling: beginner → intermediate → advanced → auto)

**Empty State:**
- [ ] "Click a line to explore" prompt when no line selected

**Section 1 — Selected Line:**
- [ ] Original line text displayed
- [ ] Translation below (or loading skeleton)

**Section 2 — Word by Word:**
- [ ] Row of word badges for every word in the selected line
- [ ] Each badge is clickable
- [ ] Selected word badge: primary color highlight

**Word Popover (on badge click):**
- [ ] Word in original language (bold)
- [ ] Translation
- [ ] Part of speech tag
- [ ] Root word (if different from surface form)
- [ ] Alternate meanings list (if any)
- [ ] "Add to Flashcards" button
- [ ] "Deep Dive" button
- [ ] Loading state (skeleton in popover)

**Deep Dive Inline Section (below word badges, when triggered):**
- [ ] Word title with close button
- [ ] Etymology paragraph
- [ ] Nuances / subtle meanings
- [ ] Common mistakes section
- [ ] Synonyms list
- [ ] Antonyms list
- [ ] Usage examples (3-5)
- [ ] Cultural context / analysis
- [ ] "Generate More Examples" button
- [ ] Loading state (skeleton)

**Section 3 — Cultural Context:**
- [ ] Accordion list of culturally significant terms/phrases
- [ ] Each accordion item:
  - [ ] Term text (trigger)
  - [ ] Appropriateness badge (Formal/Casual/Vulgar/Offensive — color coded)
  - [ ] Expanded: explanation paragraph
  - [ ] Expanded: usage examples list
  - [ ] "Add to Flashcards" button per item
- [ ] Empty state: "No special cultural notes for this line"
- [ ] Loading state (skeleton)

**Section 4 — Grammar Insights (collapsible):**
- [ ] Collapsible header: "Grammar Insights" with chevron
- [ ] Lazy-loaded on expand (loading spinner)
- [ ] Each pattern:
  - [ ] Pattern name (bold)
  - [ ] Explanation
  - [ ] Example from the text
  - [ ] Learner tip (if present)
- [ ] Max 3 patterns shown

**States to design:**
- [ ] Empty (no line selected)
- [ ] Loading (line just clicked — skeletons in each section)
- [ ] Populated (all sections loaded)
- [ ] Word popover open
- [ ] Deep dive expanded for a word
- [ ] Grammar section collapsed
- [ ] Grammar section expanded with patterns
- [ ] Grammar section loading

### 5c. FlashcardDeck (Right Column, Bottom)

**Card Header:**
- [ ] Title: "My Flashcard Deck (N)" — N = count
- [ ] Toolbar buttons:
  - [ ] "Print Deck" (printer icon) — disabled when deck empty
  - [ ] "Suggest Flashcards" (sparkles icon) — disabled when no content
  - [ ] "Find Unknown Words" (search icon) — disabled when no content

**Empty State:**
- [ ] Message: "No flashcards yet"
- [ ] Hint text encouraging adding cards

**Flashcard Grid:**
- [ ] Responsive grid (2 columns on desktop, 1 on mobile)
- [ ] Each card is a flip card (3D rotation animation)

**Flashcard — Front:**
- [ ] Term text (large, centered)
- [ ] Subtle glass card styling

**Flashcard — Back:**
- [ ] Translation (if available)
- [ ] Explanation text
- [ ] Usage examples (if enriched)
- [ ] Expand icon (magnifying glass) — triggers deep dive
- [ ] Delete icon (trash) — removes card

**Flashcard — Expanded (Deep Dive):**
- [ ] Card spans 2 columns
- [ ] Shows full deep dive data (etymology, nuances, examples, etc.)
- [ ] Collapse button to return to normal size
- [ ] Loading state while fetching

**States to design:**
- [ ] Empty deck
- [ ] Deck with 1-5 cards
- [ ] Deck with 10+ cards (scrollable)
- [ ] Card front (unflipped)
- [ ] Card back (flipped)
- [ ] Card expanded with deep dive
- [ ] Card being created (skeleton animation)
- [ ] Loading suggestions (toolbar button loading)

---

## 6. Screen 3: Expanded Lyrics Mode

When user clicks "Expand" on InteractiveTextView:

- [ ] InteractiveTextView takes full width (right column hidden)
- [ ] Pagination controls appear (prev/next arrows + page indicator)
- [ ] 18 lines per page
- [ ] Click a word: floating "+" button appears near the word for quick flashcard add
- [ ] Quick add confirmation: brief toast or visual feedback
- [ ] "Collapse" button to return to two-column layout
- [ ] Disabled on small screens (button hidden)

**States:**
- [ ] Page 1 of N
- [ ] Middle page (both arrows active)
- [ ] Last page (next arrow disabled)
- [ ] Word clicked with floating "+" button visible
- [ ] After quick-add (button animates/disappears)

---

## 7. Modal: Suggested Flashcards

**Trigger**: "Suggest Flashcards" button in FlashcardDeck toolbar

### Layout
- [ ] Dialog overlay with centered modal
- [ ] Title: "AI-Suggested Flashcards"
- [ ] Subtitle: count of suggestions

### Loading State
- [ ] Spinner with "Generating suggestions..." text

### Suggestion List (paginated, 4 per page)
- [ ] Each suggestion row:
  - [ ] Checkbox (left)
  - [ ] Term (bold)
  - [ ] Explanation text
  - [ ] Usage examples (if present)
  - [ ] "Already in deck" badge (if duplicate — checkbox disabled)

### Pagination
- [ ] Page indicator: "Page X of Y"
- [ ] Previous / Next arrow buttons

### Action Buttons
- [ ] "Cancel" (secondary)
- [ ] "Add All New" (tertiary) — adds all non-duplicate suggestions
- [ ] "Add Selected (N)" (primary) — N = checked count

### States
- [ ] Loading
- [ ] Populated with suggestions
- [ ] Some items checked, some unchecked
- [ ] All items already in deck (all disabled)
- [ ] Empty results (no suggestions returned)

---

## 8. Modal: Vocabulary Triage

**Trigger**: "Find Unknown Words" button in FlashcardDeck toolbar

### Layout
- [ ] Full-height dialog (takes most of viewport)
- [ ] Cannot dismiss by clicking outside (intentional)
- [ ] Progress bar at top (percentage through word list)

### Stage 1: Triage (Swipe-Style)

- [ ] Large card displaying single word (centered, large text)
- [ ] Three action buttons below:
  - [ ] "Don't Know" (red/destructive) — adds to unknown pile
  - [ ] "Know" (green/success) — adds to known pile
  - [ ] "Reconfirm Later" (yellow/warning) — parks for later review
- [ ] Help icon (?) on the word card — fetches inline definition
- [ ] "Finish & Review Now" skip link at bottom
- [ ] Word count: "Word X of Y"

### Stage 2: Details (after clicking ?)

- [ ] Same word card but with added info:
  - [ ] Translation
  - [ ] Root word
  - [ ] Part of speech
- [ ] Two buttons:
  - [ ] "Make a Flashcard" — adds to unknown
  - [ ] "Okay, I Know This" — adds to known

### Stage 3: Confirm (reconfirm words)

- [ ] Shows each "reconfirm" word with its fetched definition
- [ ] Two buttons per word:
  - [ ] "Make a Flashcard"
  - [ ] "Yep, I Knew It!"
- [ ] Progress through reconfirm list

### Stage 4: Finished

- [ ] Success icon/message
- [ ] Summary: "You identified N unknown words"
- [ ] "Create N Flashcards" primary button
- [ ] Closes modal and creates cards

### Cancel Behavior
- [ ] If user has made progress: AlertDialog confirmation ("You'll lose your progress")
- [ ] If no progress: closes directly

### States to design
- [ ] Loading (extracting vocabulary)
- [ ] Triage stage — default word card
- [ ] Triage stage — word card with help info expanded
- [ ] Confirm stage
- [ ] Finished stage
- [ ] Cancel confirmation dialog overlay

---

## 9. Modal: Edit Details

**Trigger**: Pencil icon on InteractiveTextView header

- [ ] Small dialog
- [ ] Title input (pre-filled)
- [ ] Artist input (pre-filled, optional)
- [ ] "Cancel" button
- [ ] "Save Changes" button

---

## 10. Modal: Restart Confirmation

**Trigger**: Restart button in header (when flashcards exist)

- [ ] AlertDialog style
- [ ] Warning icon
- [ ] Title: "Start Over?"
- [ ] Description: warns about losing flashcards
- [ ] "Cancel" button
- [ ] "Yes, Start Over" destructive button

---

## 11. Page: Print Song (`/print-song`)

**Design Note**: White background, print-optimized, opens in new tab

### Header (screen only, hidden on print)
- [ ] FileText icon + song title
- [ ] Font size toggle group (S / M / L)
- [ ] Print button

### Content (prints)
- [ ] Song title (centered, headline font)
- [ ] Artist name (centered, below title)
- [ ] Two-column layout: original line | translated line (side by side per row)
- [ ] Empty line handling: "[Empty Line]" placeholder
- [ ] AI disclaimer footer text

### Empty State
- [ ] Warning icon
- [ ] "No Song Data Found" message
- [ ] "Close Tab" button

### Font Size Variants
- [ ] Small (text-xs)
- [ ] Medium (text-sm) — default
- [ ] Large (text-lg)

---

## 12. Page: Print Flashcards (`/print-flashcards`)

**Design Note**: White background, print-optimized, opens in new tab

### Header (screen only)
- [ ] Zap icon + "LyricsLeap Flashcards" title
- [ ] Print button

### Content (prints)
- [ ] Song title + artist (centered)
- [ ] 2-column grid of flashcard cells
- [ ] Each cell:
  - [ ] Term (bold, orange)
  - [ ] Explanation text
  - [ ] Usage examples (if present, smaller text)
  - [ ] Border + rounded corners + subtle shadow
  - [ ] `break-inside-avoid-page` for clean page breaks

### Empty State
- [ ] Warning icon
- [ ] "No Flashcards Found" message
- [ ] "Close Tab" button

---

## 13. Page: About (`/about`)

### Layout
- [ ] Header (same global header, no restart button)
- [ ] Content sections stacked vertically

### Sections
- [ ] **Intro**: Creator story (Dani F.), mission statement
- [ ] **How to Help**: Ways to contribute/support
- [ ] **Feedback Form**:
  - [ ] Message textarea (required, 10-1000 chars)
  - [ ] Name input (optional)
  - [ ] Email input (optional, validated)
  - [ ] Submit button with loading state
  - [ ] Success state: "Thank you!" message with "Submit More Feedback" option
- [ ] **Release Notes**: Accordion with version history
  - [ ] Latest 2 releases shown by default
  - [ ] "Show Previous Releases" button expands all

---

## 14. User Flow Maps

### Flow A: Quick Study (Recommended, ~8 min)

```
Landing → Pick sample song → View lyrics
  → Toggle "Show Translation" (see full song meaning)
  → Click "Suggest Flashcards" → Select terms in modal → Add to deck
  → (Optional) Click 2-3 interesting lines → Add terms from context
  → Print lyrics → Print flashcards → Go offline with music
```

**Figma frames needed:** 6-8 screens showing progression

### Flow B: Deep Cultural Exploration (~25 min)

```
Landing → Pick song with heavy slang
  → Click "Find Unknown Words" → Triage 40 words (swipe-style)
  → Toggle translations for overview
  → Click 8-10 lines → Read cultural context → Deep dive words
  → Add terms from context/popovers
  → Flip flashcards → Expand for deep dive on best ones
  → Print lyrics → Print flashcards → Go offline
```

**Figma frames needed:** 10-12 screens

### Flow C: Targeted Vocabulary (~15 min)

```
Landing → Paste custom lyrics → Set language
  → Toggle translation
  → "Find Unknown Words" → Full triage → Create flashcards
  → Manual review: click a few more lines → Add 3-5 more
  → Print both → Offline study
```

### Flow D: Mobile Quick Lookup (~2 min)

```
Landing (mobile) → Pick sample song
  → Tap a line → See translation + context
  → Get answer → Close (no print)
```

### Flow E: Returning User (~5 min)

```
Landing → Pick new song (knows workflow)
  → Quick translation toggle
  → Click a few interesting lines → Add cards
  → Print → Done
```

---

## 15. Responsive Breakpoints

### Desktop (lg: 1024px+)
- [ ] Two-column layout (lyrics left, insights+flashcards right)
- [ ] Expand lyrics button available
- [ ] Flashcard grid: 2 columns

### Tablet (md: 768px - 1023px)
- [ ] Single column layout, stacked
- [ ] InteractiveTextView full width
- [ ] ExplanationPanel full width below
- [ ] FlashcardDeck full width below

### Mobile (sm: < 768px)
- [ ] Single column, compact
- [ ] Expand lyrics button hidden
- [ ] Flashcard grid: 1 column
- [ ] Modals: full-screen style
- [ ] Header: condensed

**Key mobile considerations:**
- [ ] Touch targets: minimum 44px
- [ ] Word tapping precision (words close together)
- [ ] Vocabulary triage: optimized for thumb-based swiping
- [ ] Print buttons still accessible (users may save as PDF)

---

## 16. LUX Theme Variant

Triggered by "Go to LUX" in ContentUploader. Design all main screens in this alternate palette:

| Token | Value | Description |
|---|---|---|
| Background | `hsl(220, 15%, 12%)` | Deep charcoal |
| Primary | `hsl(200, 80%, 55%)` | Sky blue |
| Secondary | `hsl(280, 60%, 60%)` | Lavender |
| Accent | `hsl(340, 75%, 58%)` | Rose |

- [ ] All interactive elements use LUX primary (sky blue)
- [ ] Accent highlights use rose instead of yellow
- [ ] Cards use LUX secondary (lavender tints)
- [ ] Same layout, just different color application

---

## Component Inventory Checklist

Use this as a master checklist when building the Figma component library:

### Atoms
- [ ] Button (primary, secondary, outline, destructive, ghost, link — all sizes)
- [ ] Badge (default, outline, colored variants for appropriateness)
- [ ] Input (text, textarea)
- [ ] Checkbox
- [ ] Select / Dropdown
- [ ] Toggle Group (for font size selector)
- [ ] Accordion (trigger + content)
- [ ] Popover (trigger + content panel)
- [ ] Skeleton (loading placeholder — line, card, badge variants)
- [ ] Spinner (inline loading indicator)
- [ ] Toast (success, error)

### Molecules
- [ ] Word Badge (clickable, with popover)
- [ ] Flashcard (front, back, expanded states)
- [ ] Song Line Row (default, selected, with inline translation)
- [ ] Cultural Context Accordion Item (with appropriateness badge)
- [ ] Grammar Pattern Card
- [ ] Deep Dive Section (collapsible, multi-part)
- [ ] Suggestion Row (checkbox + term + explanation)
- [ ] Triage Word Card (large centered word + action buttons)
- [ ] Progress Bar (percentage fill)
- [ ] Language Badge (small tag showing language code)

### Organisms
- [ ] Header
- [ ] ContentUploader Card
- [ ] InteractiveTextView Card
- [ ] ExplanationPanel Card
- [ ] FlashcardDeck Card
- [ ] SuggestedFlashcardsModal
- [ ] VocabularyTriageModal (4 stage variants)
- [ ] EditDetailsModal
- [ ] RestartConfirmationDialog
- [ ] FeedbackForm Card

### Pages
- [ ] Landing / Upload Mode
- [ ] Learn & Review Mode (2-column)
- [ ] Expanded Lyrics Mode (full-width)
- [ ] Print Song Page
- [ ] Print Flashcards Page
- [ ] About Page

---

*Generated from codebase analysis on 2026-03-04*
