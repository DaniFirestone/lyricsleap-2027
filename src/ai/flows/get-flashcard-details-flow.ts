import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA } from '@/ai/system-prompts';

export const FlashcardDetailsInputSchema = z.object({
  term: z.string().describe('The word or phrase on the flashcard.'),
  language: z.string().describe('The language of the term (e.g., Spanish).'),
  context: z.string().optional().describe('The original text from which the term was extracted, providing context.'),
});
export type FlashcardDetailsInput = z.infer<typeof FlashcardDetailsInputSchema>;

export const FlashcardDetailsOutputSchema = z.object({
  rootWord: z.string().optional().describe('The root form or lemma of the term, if applicable.'),
  usageExamples: z.array(z.string()).describe('Three diverse and high-quality example sentences using the term in the specified language.'),
});
export type FlashcardDetailsOutput = z.infer<typeof FlashcardDetailsOutputSchema>;

export async function getFlashcardDetails(input: FlashcardDetailsInput): Promise<FlashcardDetailsOutput> {
  const contextLine = input.context ? `\nThe original context for the term was: "${input.context}"` : '';
  return callClaude(
    WORD_ANALYST_PERSONA,
    `For the '${input.language}' term '${input.term}', provide the following details:
1. The 'rootWord' (lemma or base form). If the term is already a root word or doesn't have one, omit this field.
2. Three distinct, high-quality 'usageExamples' that showcase how the word is used in different, common situations.
${contextLine}
Term: ${input.term}
Language: ${input.language}`,
    FlashcardDetailsOutputSchema,
    { tier: 'fast' },
  );
}
