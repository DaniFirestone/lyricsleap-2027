# LyricsLeap Architecture Documentation

## Table of Contents
1. [Application Routes](#application-routes)
2. [State Management](#state-management)
3. [AI Flow Catalog](#ai-flow-catalog)
4. [Data Flow Diagrams](#data-flow-diagrams)
5. [Identified Duplication & Optimization Opportunities](#identified-duplication--optimization-opportunities)

---

## Application Routes

### Main Pages

```
/                           → Main application (page.tsx)
/about                      → About page with release notes and feedback form
/print-song                 → Print view for lyrics + translation
/print-flashcards           → Print view for flashcard deck
```

#### Route Details

**`/` - Main Application** ([src/app/page.tsx](src/app/page.tsx))
- **Purpose**: Interactive language learning interface
- **Components**: ContentUploader, InteractiveTextView, ExplanationPanel, FlashcardDeck
- **Modals**: SuggestedFlashcardsModal, FullTranslationModal, EditDetailsModal, VocabularyTriageModal
- **State**: All application state (content, translations, flashcards, AI responses)

**`/about` - About Page** ([src/app/about/page.tsx](src/app/about/page.tsx))
- **Purpose**: Project information, release notes, feedback form
- **Components**: LyricsLeapHeader, FeedbackForm, release notes display
- **State**: Local UI state only (expanded versions, show all releases)

**`/print-song` - Print Lyrics** ([src/app/print-song/page.tsx](src/app/print-song/page.tsx))
- **Purpose**: Print-optimized view of original text + translation
- **Data Source**: localStorage (`lyricsleapPrintSongData`)
- **State**: Print data only

**`/print-flashcards` - Print Flashcards** ([src/app/print-flashcards/page.tsx](src/app/print-flashcards/page.tsx))
- **Purpose**: Print-optimized flashcard deck
- **Data Source**: localStorage (`lyricsLeapFlashcardsToPrint`)
- **State**: Print data only

---

## State Management

### Main Application State ([src/app/page.tsx](src/app/page.tsx))

```typescript
// Content State
originalText: string                    // Raw input text
lines: string[]                         // Text split into lines
currentLanguage: string                 // Source language
contentTitle: string                    // Title of content
contentArtist?: string                  // Artist/author name

// Selection State
selectedLineIndex: number | null        // Currently selected line
selectedWord: {                         // Currently selected word
  word: string
  lineIndex: number
  wordIndex: number
} | null

// AI Response State
aiExplanation: AIExplanation | null              // Cultural context
wordDetails: WordDetails | null                  // Single word details
lineWordDetails: WordDetails[] | null            // All words in line
selectedLineTranslation: string | null           // Single line translation
fullTranslationLines: string[] | null            // Full text translation
suggestedFlashcards: ExplanationItem[] | null    // AI-suggested flashcards
triageVocabulary: string[] | null                // Vocabulary extraction

// Loading States
isLoadingExplanation: boolean
isLoadingWordDetails: boolean
isLoadingLineWordDetails: boolean
isLoadingLineTranslation: boolean
isLoadingFullTranslation: boolean
isLoadingSuggestions: boolean
isLoadingTriage: boolean
isCreatingFlashcards: boolean
isProcessingText: boolean

// UI State
showSuggestionsModal: boolean
showFullTranslationModal: boolean
showEditDetailsModal: boolean
showTriageModal: boolean
showInlineTranslations: boolean

// User Data
flashcards: Flashcard[]                 // User's flashcard deck

// Error State
aiError: string | null
```

### Caching Layer ([src/lib/line-analysis-cache.ts](src/lib/line-analysis-cache.ts))

```typescript
// In-memory cache structure
Map<cacheKey, {
  lineTranslation: string | null
  explanation: AIExplanation | null
  lineWordDetails: WordDetails[] | null
}>

// Cache key format: `${lineText}|||${language}`
```

**Purpose**: Avoid redundant AI calls for previously analyzed lines

---

## AI Flow Catalog

### 6 AI Flows (All in [src/ai/flows/](src/ai/flows/))

#### 1. **Cultural Context Explanation** ([cultural-context-explanation.ts](src/ai/flows/cultural-context-explanation.ts))
- **Input**: `{ text: string, language: string }`
- **Output**: `{ explanations: Array<{term, explanation, usageExamples}> }`
- **Purpose**: Identify slang, idioms, and culturally specific expressions
- **Called By**: Line selection, word click
- **Cost**: Medium (analyzes entire line for cultural context)

#### 2. **Translate Text** ([translate-text-flow.ts](src/ai/flows/translate-text-flow.ts))
- **Input**: `{ lines: string[], sourceLanguage: string, targetLanguage: string }`
- **Output**: `{ translatedLines: string[] }`
- **Purpose**: Line-by-line translation maintaining exact line count
- **Called By**: Line selection, full translation, inline translation toggle, print
- **Cost**: Low per line, High for full text
- **Recent Change**: Now accepts `lines` array instead of raw text to prevent mismatches

#### 3. **Get Line Word Details** ([get-line-word-details-flow.ts](src/ai/flows/get-line-word-details-flow.ts))
- **Input**: `{ line: string, language: string }`
- **Output**: `{ details: Array<{word, translation, rootWord, explanation}> }`
- **Purpose**: Word-by-word breakdown with translations and grammar
- **Called By**: Line selection, word click, vocabulary triage flashcard creation
- **Cost**: Medium (analyzes all words in line)
- **Note**: Also used for single word analysis by passing just one word

#### 4. **Suggest Flashcards** ([suggest-flashcards-flow.ts](src/ai/flows/suggest-flashcards-flow.ts))
- **Input**: `{ text: string, language: string, count: number }`
- **Output**: `{ suggestions: Array<{term, explanation, usageExamples}> }`
- **Purpose**: AI recommends key terms from full text for study
- **Called By**: "Suggest Flashcards" button
- **Cost**: High (analyzes entire text)

#### 5. **Extract Vocabulary** ([extract-vocabulary-flow.ts](src/ai/flows/extract-vocabulary-flow.ts))
- **Input**: `{ text: string, language: string, count: number }`
- **Output**: `{ vocabulary: string[] }`
- **Purpose**: Extract key vocabulary words/phrases for triage (known/unknown sorting)
- **Called By**: "Find Unknown Words" button
- **Cost**: High (analyzes entire text)

#### 6. **Get Flashcard Details** ([get-flashcard-details-flow.ts](src/ai/flows/get-flashcard-details-flow.ts))
- **Input**: `{ term: string, language: string, context?: string }`
- **Output**: `{ rootWord?: string, usageExamples: string[] }`
- **Purpose**: Enrich existing flashcards with additional examples and root word
- **Called By**: "Enrich" button on flashcard
- **Cost**: Low (single term analysis)

---

## Data Flow Diagrams

### Line Selection Flow

```
User clicks line
    ↓
handleLineSelect(index)
    ↓
Debounce 250ms
    ↓
fetchInsightsForLine(index) → 3 Parallel AI Calls:
    │
    ├─→ getFullTranslation({ lines: [lineText], ... })
    │   └─→ Set selectedLineTranslation ✓
    │
    ├─→ getCulturalContext({ text: lineText, ... })
    │   └─→ Set aiExplanation ✓
    │
    └─→ getLineWordDetails({ line: lineText, ... })
        └─→ Set lineWordDetails ✓
    ↓
prefetchAdjacentLines(index) → Background prefetch for ±1 lines
    ↓
ExplanationPanel displays results
```

### Word Selection Flow

```
User clicks word
    ↓
handleWordSelect(lineIndex, word, wordIndex)
    ↓
Check line-analysis-cache for line data
    ↓
    ├─ IF CACHED:
    │   ├─→ Use cached: lineTranslation, aiExplanation, lineWordDetails
    │   └─→ Only fetch: getLineWordDetails({ line: word, ... }) for specific word
    │
    └─ IF NOT CACHED:
        ├─→ getLineWordDetails({ line: word, ... }) [Priority 1]
        └─→ 3 Parallel calls for line context:
            ├─→ getFullTranslation({ lines: [lineText], ... })
            ├─→ getCulturalContext({ text: lineText, ... })
            └─→ getLineWordDetails({ line: lineText, ... })
    ↓
ExplanationPanel displays word details + line context
```

### Flashcard Creation Paths

```
PATH 1: From Cultural Context
    User clicks line → Cultural context shown → Click "Add to Flashcards"
    └─→ handleAddToFlashcards(ExplanationItem)

PATH 2: From Suggested Flashcards
    Click "Suggest Flashcards" → handleFetchSuggestions()
    └─→ getSuggestedFlashcards({ text: originalText, count: 15 })
    └─→ User selects items → handleAddSelectedSuggestions()

PATH 3: From Word Details
    Click word → Word details shown → Click "Add to Flashcards"
    └─→ handleAddToFlashcardsFromDetails(WordDetails)

PATH 4: From Vocabulary Triage
    Click "Find Unknown Words" → handleFetchVocabularyForTriage()
    └─→ getVocabulary({ text: originalText, count: 40 })
    └─→ User marks unknown words → handleCreateFlashcardsFromTriage()
        └─→ Batch call: getLineWordDetails() for each unknown word
```

### Translation Flow (Fixed)

```
BEFORE FIX (MISMATCHED):
lines[] split by client → [line1, line2, line3, ...]
originalText → AI splits by newlines → [line1, line2+3 combined, ...]
    └─→ Mismatch when mapping translatedLines[index]

AFTER FIX (MATCHED):
lines[] split by client → [line1, line2, line3, ...]
Pass lines[] directly to AI → AI returns exact same count
    └─→ Perfect 1:1 mapping for translatedLines[index]
```

---

## Identified Duplication & Optimization Opportunities

### 🔴 CRITICAL: Redundant AI Calls

#### Issue 1: Duplicate Translation Calls
**Location**: Multiple places call `getFullTranslation` for the same content

**Current Behavior**:
1. User clicks line → Fetches translation for that line
2. User toggles inline translations → Fetches translation for ALL lines
3. User clicks "View Full Translation" → Fetches translation for ALL lines again
4. User clicks "Print" → Fetches translation for ALL lines yet again

**Impact**: 3-4x redundant AI calls for translation

**Solution**:
```typescript
// Add state tracking
const [fullTranslationFetched, setFullTranslationFetched] = useState(false);

// Reuse cached fullTranslationLines everywhere
if (!fullTranslationLines && !fullTranslationFetched) {
  // Only fetch once
  const result = await getFullTranslation({ lines, ... });
  setFullTranslationLines(result.translatedLines);
  setFullTranslationFetched(true);
}
```

#### Issue 2: Vocabulary Extraction vs Flashcard Suggestions
**Overlap**: Both flows analyze the entire text to extract learning terms

- `extractVocabulary()`: Returns simple string list
- `suggestFlashcards()`: Returns enriched terms with explanations

**Current**: Two separate buttons calling two different flows

**Potential Optimization**:
- Could merge into one flow that returns both formats
- Or make `suggestFlashcards()` the primary, with option to show just terms
- Estimated savings: ~50% on one of these expensive operations

#### Issue 3: getLineWordDetails Used for Two Purposes
**Dual Usage**:
1. Get details for ALL words in a line (word-by-word breakdown)
2. Get details for ONE specific word (when clicking word)

**Current**: Same AI call, different input sizes

**Optimization Opportunity**:
- Could add caching at the word level (not just line level)
- When line details are fetched, cache individual words
- When word is clicked, check word-level cache first

### 🟡 MODERATE: State Management

#### Issue 4: Prop Drilling in Main Component
**Location**: [page.tsx](src/app/page.tsx) has 920 lines with massive state

**Problems**:
- All state lives in one component
- Props passed deeply through component tree
- Hard to reason about data dependencies

**Solution**: Consider React Context or state management library for:
- Flash card collection
- Current content/language
- AI response cache

#### Issue 5: Multiple Loading States
**Current**: 8 separate boolean loading states

```typescript
isLoadingExplanation
isLoadingWordDetails
isLoadingLineWordDetails
isLoadingLineTranslation
isLoadingFullTranslation
isLoadingSuggestions
isLoadingTriage
isCreatingFlashcards
```

**Optimization**: Could consolidate into a loading state map:
```typescript
const [loadingStates, setLoadingStates] = useState({
  explanation: false,
  wordDetails: false,
  lineWordDetails: false,
  lineTranslation: false,
  fullTranslation: false,
  suggestions: false,
  triage: false,
  flashcards: false,
});
```

### 🟢 LOW PRIORITY: Code Structure

#### Issue 6: Modals Could Be Lazy Loaded
**Current**: All 4 modals always imported/rendered

```typescript
<SuggestedFlashcardsModal ... />
<VocabularyTriageModal ... />
<FullTranslationModal ... />
<EditDetailsModal ... />
```

**Optimization**: Use React.lazy() to only load when opened

#### Issue 7: Print Pages Share Similar Structure
**Files**:
- [print-song/page.tsx](src/app/print-song/page.tsx)
- [print-flashcards/page.tsx](src/app/print-flashcards/page.tsx)

**Duplication**:
- Both read from localStorage
- Both have same header/footer structure
- Both have same loading/error states

**Solution**: Create shared `<PrintLayout>` component

---

## Performance Optimizations Implemented

### ✅ Line Analysis Cache
**File**: [src/lib/line-analysis-cache.ts](src/lib/line-analysis-cache.ts)

**Benefit**: Avoids re-fetching AI analysis when user clicks same line again

### ✅ Debounced Line Selection
**File**: [src/app/page.tsx](src/app/page.tsx:492)

**Benefit**: Prevents rapid-fire AI calls when user scrolls through lines quickly

### ✅ Prefetching Adjacent Lines
**File**: [src/app/page.tsx](src/app/page.tsx:429-471)

**Benefit**: Pre-loads AI analysis for lines ±1 from current, making navigation feel instant

### ✅ Parallel AI Calls
**Strategy**: Used throughout for independent AI operations

Example:
```typescript
const [translation, context, wordDetails] = await Promise.all([
  getFullTranslation(...),
  getCulturalContext(...),
  getLineWordDetails(...),
]);
```

---

## Recommended Next Steps

### High Priority
1. **Fix translation caching**: Prevent duplicate full-text translations
2. **Add loading state consolidation**: Reduce complexity
3. **Implement word-level caching**: Speed up word click interactions

### Medium Priority
4. **Consolidate vocabulary flows**: Reduce redundant AI analysis
5. **Extract state to Context**: Reduce prop drilling
6. **Add error boundary**: Graceful AI failure handling

### Low Priority
7. **Lazy load modals**: Improve initial page load
8. **Create PrintLayout component**: DRY up print pages
9. **Add analytics**: Track which AI flows are most used

---

## AI Cost Analysis

### Approximate Costs per Action (Relative)

| Action | AI Calls | Relative Cost | Cacheable? |
|--------|----------|---------------|------------|
| Click line (first time) | 3 parallel | Medium | ✅ Yes |
| Click line (cached) | 0 | Free | ✅ Cached |
| Click word (line cached) | 1 | Low | Partial |
| Click word (uncached) | 4 parallel | High | ✅ Yes |
| Toggle inline translations | 1 (all lines) | Very High | ✅ Yes |
| View full translation | 1 (all lines) | Very High | ✅ Yes |
| Suggest flashcards | 1 (full text) | Very High | ❌ No |
| Find unknown words | 1 (full text) | Very High | ❌ No |
| Enrich flashcard | 1 (single term) | Low | ❌ No |
| Print song | 0-1 | Free-Very High | Uses cache |

**Key Insight**: Full-text operations (translation, vocabulary, suggestions) are the most expensive and currently have redundant calls.

---

## Architecture Strengths

1. **Clear separation** between AI flows and UI components
2. **Server actions** pattern keeps AI logic server-side
3. **Type safety** with TypeScript throughout
4. **Caching strategy** for line-level analysis
5. **Parallel processing** where possible
6. **Responsive prefetching** improves perceived performance

## Architecture Weaknesses

1. **Monolithic state** in main component (920 lines)
2. **No global state management** (excessive prop drilling)
3. **Redundant AI calls** not fully optimized
4. **No error recovery** strategy for failed AI calls
5. **Print data** uses localStorage (fragile, could use URL params)
6. **No test coverage** for AI flows or UI components

---

*Document created: 2025-10-01*
*Last updated: 2025-10-01*
