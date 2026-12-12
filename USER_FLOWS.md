# LyricsLeap User Flows

**Core Philosophy**: Learn online → Print it out → Enjoy offline with music 🎵

This document maps user journeys through LyricsLeap, all centered around the goal of creating printable study materials for one song at a time.

## Design Principles

LyricsLeap is built around these core beliefs:

1. **One Song, Deeply Learned** - Focus on a single song per session, not building a massive library
2. **Print to Learn** - Physical materials (lyrics + flashcards) for offline practice with music
3. **Screen-Free Practice** - The best learning happens away from the computer, with music playing
4. **Quick Digital Session** - Spend 10-15 minutes online, then take materials offline
5. **Music Creates Memory** - Singing along with printed materials builds emotional language connections

## Table of Contents
1. [User Personas](#user-personas)
2. [Primary Flow: One Song → Print → Offline](#primary-flow-one-song--print--offline)
3. [Flow 1: Quick Study Materials (Recommended)](#flow-1-quick-study-materials-recommended)
4. [Flow 2: Deep Cultural Understanding](#flow-2-deep-cultural-understanding)
5. [Flow 3: Targeted Vocabulary Building](#flow-3-targeted-vocabulary-building)
6. [Flow 4: Comprehensive Line-by-Line](#flow-4-comprehensive-line-by-line)
7. [Flow 5: Mobile Quick Reference (No Print)](#flow-5-mobile-quick-reference-no-print)
8. [User Experience Notes](#user-experience-notes)
9. [Print-Focused Success Metrics](#print-focused-success-metrics)

---

## User Personas

All personas share the same end goal: **Printable materials to practice offline with music**.

### 👤 Maria - The Quick Learner
**Goal**: Fast printout with key vocabulary for one song
**Style**: Fast-paced, wants essentials only
**Typical Time**: 8-10 minutes online → Print → 30 min offline practice
**Workflow**: Suggest Flashcards → Select best terms → Print flashcards + lyrics
**Success**: Printed deck with 10-15 key terms, practices while music plays

### 👤 Carlos - The Cultural Explorer
**Goal**: Deep understanding of slang, then comprehensive printout
**Style**: Curious, detail-oriented, wants full cultural context
**Typical Time**: 25-30 minutes online → Print → Hours of offline immersion
**Workflow**: Line-by-line exploration → Enrich flashcards → Print everything
**Success**: Printed lyrics + 20-30 enriched flashcards, becomes song expert offline

### 👤 David - The Studier
**Goal**: Complete study package for focused offline learning
**Style**: Methodical, systematic vocabulary building
**Typical Time**: 20-25 minutes online → Print → Structured study sessions offline
**Workflow**: Vocabulary triage → Manual additions → Organize → Print both materials
**Success**: Printed lyrics with translation + organized 25-35 card deck, studies systematically

### 👤 Sophia - The Returning User
**Goal**: Quick printout for a new favorite song
**Style**: Efficient, knows the workflow
**Typical Time**: 5-7 minutes online → Print → Casual listening practice
**Workflow**: Inline translation → Click interesting parts → Add few cards → Print
**Success**: Quick printout with 5-10 cards, casual learning while enjoying music

### 👤 Elena - The Mobile User (Exception)
**Goal**: Quick digital lookup on-the-go (not print-focused)
**Style**: Practical, needs immediate answers
**Typical Time**: 1-2 minutes, no printing
**Workflow**: Quick line/word lookup → Understand phrase → Return to music
**Success**: Gets answer without printing, continues listening

---

## Primary Flow: One Song → Print → Offline

**This is the recommended path for all users.** The goal is to get offline quickly with study materials.

```
1. Pick ONE song you want to learn
   ↓
2. Spend 10-15 minutes building materials
   • Toggle inline translation (see whole song)
   • Click interesting lines for details
   • Add terms to flashcards
   • Optionally: Use "Suggest Flashcards" or "Find Unknown Words"
   ↓
3. Print both materials
   • "Print Lyrics & Translation" button
   • "Print Flashcards (N)" button
   ↓
4. Go offline, play music, practice
   • Read along with printed lyrics
   • Test yourself with flashcards
   • Sing along, mark up the papers
   • Actually ENJOY the music while learning
   ↓
5. Come back for the NEXT song
   (Not to keep building the same deck)
```

### Why This Works

- **Focused learning**: One song = manageable scope
- **Emotional memory**: Music + practice = deeper retention
- **Screen-free**: Best learning happens away from devices
- **Repeatable**: Clear start and end for each song
- **Physical**: Tangible materials you can mark up, carry, review
- **Sustainable**: No digital overwhelm, just one song at a time

---

## Flow 1: Quick Study Materials (Recommended)

### Persona: Maria or Sophia

**Starting Point**: Homepage
**Goal**: Fast printout with essentials for one new song
**Time Estimate**: 8-10 minutes online + printing
**AI Cost**: Low
**End Result**: 📄 Printed lyrics + 10-15 flashcards → Offline practice

### Journey Steps

#### 1. Load Song (30 seconds)
```
Action: Click "Sample Songs" → Select "MONACO - Bad Bunny"

UI State: Lyrics loaded in InteractiveTextView

AI Calls: None yet
```

#### 2. Get Translation Overview (1 minute)
```
Action: Toggle "Inline Translation" switch
        ✨ Onboarding hint shows: "Quick start! Toggle to see full translation"

UI State:
- Loading spinner (10 seconds)
- Translation appears under each line in italics
- Can scroll and read full song meaning

AI Calls:
✓ getFullTranslation({ lines: [all lines], ... })

Result: Understands general song meaning
```

#### 3. Get AI-Suggested Flashcards (2 minutes)
```
Action: Click "Suggest Flashcards" button in Learning Tools

UI State:
- SuggestedFlashcardsModal opens
- Shows 15 AI-suggested terms with explanations
- All checked by default

Action: Quick scan, uncheck 3-4 basic terms
       → Keep the good slang/interesting terms (~12 selected)
       → Click "Add Selected to Flashcards"

AI Calls:
✓ getSuggestedFlashcards({ text: [full lyrics], count: 15 })

Result: FlashcardDeck has 12 curated terms
```

#### 4. Optional: Add 2-3 More from Clicking (3 minutes)
```
Action: Scroll through lyrics with inline translation
       → Spot interesting phrase
       → Click line to see cultural context
       → Click "Add to Flashcards" for 2-3 more terms

Result: FlashcardDeck now has ~15 cards total
```

#### 5. 🖨️ PRINT MATERIALS (2 minutes) ⭐
```
Action: Click "Print Lyrics & Translation" button

UI State:
- Uses cached translation (instant!)
- Opens /print-song in new tab
- Shows lyrics side-by-side with English

Action: Ctrl/Cmd + P → Save as PDF or Print

Action: Click "Print Flashcards (15)" button

UI State:
- Opens /print-flashcards in new tab
- Shows 15 cards in 2-column layout
- Ready to print front/back

Action: Ctrl/Cmd + P → Save as PDF or Print
```

#### 6. 🎵 GO OFFLINE AND ENJOY (30+ minutes)
```
Offline Activity:
- Put on headphones, play "MONACO" on repeat
- Follow along with printed lyrics
- Test yourself with flashcards between listens
- Sing along, mark up interesting parts
- Actually LEARN while enjoying the music

Success Metrics:
✓ Has physical materials in hand
✓ Away from screen
✓ Music playing
✓ Active learning happening
✓ Emotional connection to language
```

**Total Online Time**: 8-10 minutes
**Total AI Calls**: 2-5 (very efficient)
**Printouts**: 2 PDFs (lyrics + flashcards)
**Offline Practice**: As long as desired
**Session Success**: ✅ Print-ready materials → Offline learning achieved

---

## Flow 2: Deep Cultural Understanding

### Persona: Carlos

**Starting Point**: Homepage
**Goal**: Comprehensive printout with cultural deep-dive
**Time Estimate**: 25-30 minutes online + printing
**AI Cost**: High
**End Result**: 📄 Printed lyrics + 25-30 enriched flashcards → Deep offline study

### Journey Steps

#### 1. Load Song (1 minute)
```
Action: Select "SAFAERA - Bad Bunny" (heavy Puerto Rican slang)

UI State: 50+ lines loaded

AI Calls: None
```

#### 2. Start with Vocabulary Triage (3 minutes)
```
Action: Click "Find Unknown Words" button

UI State:
- VocabularyTriageModal shows 40 terms
- Uncheck known words (takes 2-3 minutes)
- 15 unknown terms remain checked
- Click "Create Flashcards"

AI Calls:
✓ getVocabulary({ text: [full lyrics], count: 40 })
✓ getLineWordDetails × 15 (for unknown words)

Result: FlashcardDeck has 15 basic flashcards
```

#### 3. Line-by-Line Cultural Exploration (15 minutes)
```
Action: Toggle inline translation first (overview)
       → Click 8-10 interesting lines with slang
       → Read cultural context for each
       → Click specific words for deeper explanation
       → Add 5-10 more culturally rich terms to flashcards

AI Calls:
✓ getFullTranslation (once, cached)
✓ Line analysis × 8-10 lines (3 calls each)
✓ Word details × 5-10 specific words

Result: FlashcardDeck has ~25 cards with cultural context
```

#### 4. Enrich Priority Flashcards (5 minutes)
```
Action: Review flashcard deck
       → Click "Enrich" on 7-10 most interesting terms
       → Wait for additional examples and root words

AI Calls:
✓ getFlashcardEnrichment × 7-10

Result: Top terms have rich examples and etymology
```

#### 5. 🖨️ PRINT COMPREHENSIVE PACKAGE (2 minutes) ⭐
```
Action: Click "Print Lyrics & Translation"
       → Save/Print full lyrics with translation

Action: Click "Print Flashcards (25)"
       → Save/Print enriched flashcard deck

Result:
📄 Comprehensive lyrics (3-4 pages)
📄 Rich flashcard deck (8-10 pages, 2 columns)
```

#### 6. 🎵 DEEP OFFLINE IMMERSION (Hours)
```
Offline Activity:
- Study printed materials before listening
- Play song, follow printed lyrics
- Practice flashcards during breaks
- Become expert on every slang term
- Sing along with full cultural understanding

Success Metrics:
✓ Expert-level understanding
✓ Can explain every cultural reference
✓ Offline mastery with physical materials
```

**Total Online Time**: 25-30 minutes
**Total AI Calls**: 50-60 (worth it for depth)
**Printouts**: 2 comprehensive PDFs
**Offline Practice**: Extended deep study
**Session Success**: ✅ Cultural mastery materials → Offline expertise

---

## Flow 3: Targeted Vocabulary Building

### Persona: David or Maria

**Starting Point**: Homepage with custom lyrics
**Goal**: Focused vocabulary deck for specific gaps
**Time Estimate**: 15-20 minutes online + printing
**AI Cost**: Medium
**End Result**: 📄 Printed lyrics + 20-30 targeted flashcards → Systematic study

### Journey Steps

#### 1. Load Custom Content (2 minutes)
```
Action: Paste lyrics from Spotify/Genius
       → Set language to "Spanish"
       → Enter title and artist
       → Click "Process Text"

UI State: Lyrics loaded (35 lines)

AI Calls: None
```

#### 2. Quick Translation Reference (1 minute)
```
Action: Toggle "Inline Translation"

AI Calls:
✓ getFullTranslation (cached for later use)

Result: Can see what song is about
```

#### 3. Vocabulary Triage (7 minutes)
```
Action: Click "Find Unknown Words"
       → Modal shows 40 terms sorted
       → Carefully mark known vs unknown (5 minutes)
       → 22 unknown terms remain
       → Click "Create Flashcards"

AI Calls:
✓ getVocabulary({ text: [full lyrics], count: 40 })
✓ getLineWordDetails × 22 (batch)

Result: Targeted deck with exactly the gaps
```

#### 4. Add 3-5 More from Manual Review (5 minutes)
```
Action: Skim through lyrics
       → Spot 3-5 terms that weren't in vocabulary extraction
       → Click those lines, add those terms

Result: FlashcardDeck has ~27 cards
```

#### 5. 🖨️ PRINT STUDY PACKAGE (2 minutes) ⭐
```
Action: Print both materials

Result:
📄 Lyrics with translation
📄 Focused flashcard deck (27 cards)
```

#### 6. 🎵 SYSTEMATIC OFFLINE STUDY (Multiple sessions)
```
Offline Activity:
- Organized flashcard review (systematic)
- Listen while following printed lyrics
- Track which terms are learned
- Repeat until mastery

Success Metrics:
✓ No wasted effort on known words
✓ Systematic coverage of gaps
✓ Physical materials for structured study
```

**Total Online Time**: 15-20 minutes
**Total AI Calls**: 25-30 (efficient targeting)
**Printouts**: 2 focused PDFs
**Offline Practice**: Systematic review
**Session Success**: ✅ Gap-filling materials → Targeted mastery

---

## Flow 4: Comprehensive Line-by-Line

### Persona: David (detailed learner)

**Starting Point**: Homepage
**Goal**: Complete understanding, full printout
**Time Estimate**: 35-40 minutes online + printing
**AI Cost**: Very High
**End Result**: 📄 Printed lyrics + 35-40 comprehensive flashcards → Complete mastery

### Journey Steps

#### 1-2. Load and Overview (2 minutes)
```
Action: Load song, toggle inline translation

Result: Full song overview
```

#### 3. Suggest + Triage Combo (5 minutes)
```
Action: Click "Suggest Flashcards" → Select 12 best
        Click "Find Unknown Words" → Select 15 unknown

Result: FlashcardDeck has ~25 cards
```

#### 4. Line-by-Line Manual Review (20-25 minutes)
```
Action: Systematically click through 15-20 lines
       → Read all cultural context
       → Click interesting words
       → Add 10-15 more terms to deck

Result: FlashcardDeck has ~38 cards
```

#### 5. Enrich Best Cards (5 minutes)
```
Action: Enrich 8-10 priority terms

Result: Top cards have rich detail
```

#### 6. 🖨️ PRINT COMPLETE PACKAGE (2 minutes) ⭐
```
Result:
📄 Full lyrics with translation
📄 Comprehensive flashcard deck (38 cards, 12-15 pages)
```

#### 7. 🎵 COMPLETE OFFLINE MASTERY (Many sessions)
```
Offline Activity:
- Multi-day offline study
- Complete song mastery
- Every term understood
- Can teach others

Success Metrics:
✓ 100% comprehension
✓ Can explain every nuance
✓ Multiple offline study sessions
```

**Total Online Time**: 35-40 minutes
**Total AI Calls**: 70-80 (comprehensive)
**Printouts**: 2 complete PDFs
**Offline Practice**: Multi-session mastery
**Session Success**: ✅ Complete materials → Total mastery

---

## Flow 5: Mobile Quick Reference (No Print)

### Persona: Elena

**This is the ONLY flow that doesn't result in printing.**

**Goal**: Quick lookup while listening on-the-go
**Time Estimate**: 1-2 minutes
**End Result**: Understanding → Return to music (no print)

### Journey Steps

```
1. Opens lyricsleap.com on phone
2. Loads sample song or searches for phrase
3. Taps line → Sees translation + context
4. Gets answer
5. Closes tab, returns to Spotify

Success: Quick answer, no printing needed
```

This flow is the **exception** to the print-centric design. It's for immediate reference, not study.

---

## User Experience Notes

### Primary Success Metric

**Did the user print materials and go offline to practice with music?**

All other metrics (AI calls, time spent, flashcard count) are secondary to this goal.

### Ideal User Journey

```
New User
  ↓
Tries app with one song
  ↓
Spends 10-15 minutes exploring
  ↓
Prints lyrics + flashcards
  ↓
Goes offline, practices with music
  ↓
Has "aha!" moments while singing
  ↓
Comes back for NEXT song (not to keep building)
  ↓
Repeats cycle
```

### Anti-Patterns to Discourage

❌ **Building massive digital flashcard library** without printing
✅ Instead: Print each song's deck, move to next song

❌ **Spending 2+ hours on one song** perfecting online
✅ Instead: 15-20 minutes online, rest offline with music

❌ **Loading 3-4 songs in one session** trying to bulk-build
✅ Instead: One song, print it, learn it, come back later

❌ **Never printing, just "collecting" flashcards**
✅ Instead: Print or don't bother—that's the point!

### Print-Focused UI Guidance

The app should constantly guide toward printing:

- **Print buttons prominently placed** in Learning Tools
- **Visual workflow reminder**: "Step 1: Explore → Step 2: Print → Step 3: Practice Offline"
- **Toast hints**: "You have 15 flashcards—ready to print and practice?"
- **Completion prompts**: "Great work! Print your materials and enjoy the music offline"
- **About page philosophy**: Explains the offline-first approach

---

## Print-Focused Success Metrics

### Per-Session Metrics

✅ **Primary Success**: Did user click print button(s)?
✅ **Full Success**: Did user print BOTH lyrics and flashcards?
✅ **Time Efficiency**: Online session < 25 minutes (quick digital, long offline)
✅ **Deck Size**: Flashcard count 10-35 (focused, not overwhelming)

### User Retention Metrics

✅ **Return for next song**: User comes back for a NEW song (not to keep building same deck)
✅ **Session frequency**: Once per week = one new song per week learned deeply
✅ **Print rate**: 80%+ of sessions end with printing

### Anti-Metrics (Bad Signs)

❌ Flashcard deck > 50 cards (overwhelming, not focused on one song)
❌ Session time > 45 minutes (spending too long online)
❌ Multiple songs loaded in one session without printing
❌ User never clicks print buttons (missing the point)

---

## Recommended Quick-Start Flow

**For all new users, guide them to Flow 1 (Quick Study Materials):**

1. Pick a sample song (30 sec)
2. Toggle inline translation (1 min)
3. Click "Suggest Flashcards," select ~12 terms (2 min)
4. **Print both materials** (2 min)
5. Close laptop, play song, practice offline

**Total: 5-7 minutes online → Print → Enjoy**

This teaches the core workflow immediately.

---

*Document philosophy: Print to learn. One song at a time. Offline is where the magic happens.*
*Last updated: 2025-10-01*
