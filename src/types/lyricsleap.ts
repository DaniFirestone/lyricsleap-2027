import type { CulturalContextExplanationOutput } from "@/ai/flows/cultural-context-explanation";
import type { LineWordDetailsOutput } from "@/ai/flows/get-line-word-details-flow";
import type { WordDeepDiveOutput } from "@/ai/flows/get-word-deep-dive-flow";
import type { GrammarPatternsOutput } from "@/ai/flows/detect-grammar-patterns-flow";
export type ProficiencyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface Flashcard {
  id: string;
  term: string;
  translation?: string;
  explanation: string;
  usageExamples?: string[];
  isFlipped?: boolean;
  isEnriched: boolean;
}

export interface ExplanationItem {
  term: string;
  explanation: string;
  usageExamples?: string[];
}

export type AIExplanation = CulturalContextExplanationOutput;

// This is the type for a single word's details, which comes from the LineWordDetails flow
export type WordDetails = NonNullable<LineWordDetailsOutput['details'][0]>;

export type WordDeepDive = WordDeepDiveOutput;

// Grammar pattern types
export type GrammarPatterns = GrammarPatternsOutput;
export type GrammarPattern = NonNullable<GrammarPatternsOutput['patterns'][0]>;

