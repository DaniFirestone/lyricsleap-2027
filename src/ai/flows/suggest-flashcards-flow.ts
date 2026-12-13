import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { CULTURAL_LINGUIST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

const FlashcardSuggestionSchema = z.object({
  term: z.string().describe('The suggested term or phrase for the flashcard.'),
  explanation: z.string().describe('A concise explanation of the term or phrase in English.'),
  usageExamples: z.array(z.string()).optional().describe("Example sentences. Format: 'Original sentence (English translation)'"),
});

export const SuggestFlashcardsInputSchema = z.object({
  text: z.string().describe('The full input text to analyze for flashcard suggestions.'),
  language: z.string().describe('The language of the input text (e.g., Spanish).'),
  count: z.number().optional().describe('Approximate number of flashcards to suggest (default: 10).'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type SuggestFlashcardsInput = z.infer<typeof SuggestFlashcardsInputSchema>;

export const SuggestFlashcardsOutputSchema = z.object({
  suggestions: z.array(FlashcardSuggestionSchema).describe('List of suggested flashcards.'),
});
export type SuggestFlashcardsOutput = z.infer<typeof SuggestFlashcardsOutputSchema>;

export async function suggestFlashcards(input: SuggestFlashcardsInput): Promise<SuggestFlashcardsOutput> {
  const system = CULTURAL_LINGUIST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  const count = input.count ?? 10;
  return callClaude(
    system,
    `Analyze the following text in ${input.language} and identify approximately ${count} key terms that would be most beneficial for a language learner to study.

When selecting terms, strongly prefer single words. Only choose multi-word phrases if they are common idioms that cannot be understood from their individual words. For each suggestion, provide the term, a concise explanation, and optionally usage examples where each example is a single string like 'Sentence (Translation)'.

If the provided text is too short or does not contain meaningful terms for study, return an empty array for the "suggestions" field.

Text to Analyze:
${input.text}`,
    SuggestFlashcardsOutputSchema,
    { tier: 'fast', maxTokens: 4096 },
  );
}
