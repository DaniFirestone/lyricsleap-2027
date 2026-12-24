import type { z } from "zod";
import type { CulturalNoteSchema } from "@/ai/flows/analyze-song-chunk-flow";
import type { LineWordDetailsOutput } from "@/ai/flows/get-line-word-details-flow";
import type { WordDeepDiveOutput } from "@/ai/flows/get-word-deep-dive-flow";
import type { GrammarPatternsOutput } from "@/ai/flows/detect-grammar-patterns-flow";

export interface Flashcard {
  id: string;
  term: string;
  translation?: string;
  explanation: string;
  usageExamples?: string[];
  /** The song line this card came from, with the word in place, and its translation. */
  context?: { before: string; word: string; after: string; translation?: string };
  isFlipped?: boolean;
  isEnriched: boolean;
}

export interface ExplanationItem {
  term: string;
  explanation: string;
  usageExamples?: string[];
}

/** Cultural notes for one line (slang, idioms, references), from the song analysis. */
export type AIExplanation = { explanations: z.infer<typeof CulturalNoteSchema>[] };

// This is the type for a single word's details, which comes from the LineWordDetails flow
export type WordDetails = NonNullable<LineWordDetailsOutput['details'][0]>;

export type WordDeepDive = WordDeepDiveOutput;

// Grammar pattern types
export type GrammarPatterns = GrammarPatternsOutput;
export type GrammarPattern = NonNullable<GrammarPatternsOutput['patterns'][0]>;

