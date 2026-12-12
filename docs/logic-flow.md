
# LyricsLeap Logic Flow

This document outlines the primary user interaction and data flows within the LyricsLeap application using a Mermaid.js diagram.

## Flowchart

```mermaid
graph TD
    subgraph Initialization
        A[User loads content via uploader] --> B{ContentUploader};
        B -- onContentSubmit --> C[page.tsx: handleContentSubmit];
        C --> D[State update: set lines, originalText, language, etc.];
        D --> E[InteractiveTextView renders the lines];
    end

    subgraph "Scenario 1: User Selects a Line"
        E -- User clicks a line --> F[InteractiveTextView: onLineSelect];
        F --> G[page.tsx: handleLineSelect];
        G --> H{State Update: selectedLineIndex};
        H --> I{useEffect triggers fetchLineInsights};
        I -->|Immediate| J[API Call: getFullTranslation];
        I -->|Parallel| K[API Call: getCulturalContext];
        I -->|Parallel| L[API Call: getLineWordDetails];
        J --> M{State Update: selectedLineTranslation};
        K --> N{State Update: aiExplanation};
        L --> O{State Update: lineWordDetails};
        subgraph PanelUpdate1 [ExplanationPanel Re-renders]
            M & N & O --> P[UI shows line translation, word-by-word breakdown, and cultural context];
        end
    end

    subgraph "Scenario 2: User Selects a Word"
        E -- User clicks a specific word --> Q[InteractiveTextView: onWordSelect];
        Q --> R[page.tsx: handleWordSelect];
        R --> S{State Update: selectedWord};
        S --> T{useEffect triggers};
        T -- Reads from existing 'lineWordDetails' state --> U{Finds specific word's details};
        U --> V{State Update: wordDetails};
        V --> W[ExplanationPanel re-renders to show specific Word Details at the top];
    end

    subgraph "Scenario 3: User Uses Learning Tools"
        X[User clicks a 'Learning Tool' button] --> Y{page.tsx handler function};
        Y --> Z[API call, e.g., getSuggestedFlashcards];
        Z --> AA{State Update: e.g., suggestedFlashcards};
        AA --> BB[UI: Modal appears with results];
    end
```
