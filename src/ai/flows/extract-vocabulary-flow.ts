import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA } from '@/ai/system-prompts';

export const ExtractVocabularyInputSchema = z.object({
  text: z.string().describe('The full input text to analyze for key vocabulary.'),
  language: z.string().describe('The language of the input text (e.g., Spanish).'),
  count: z.number().optional().describe('Approximate number of vocabulary words to extract (default: 25).'),
});
export type ExtractVocabularyInput = z.infer<typeof ExtractVocabularyInputSchema>;

export const ExtractVocabularyOutputSchema = z.object({
  vocabulary: z.array(z.string()).describe('List of key vocabulary words from the text. Return only the words/phrases themselves.'),
});
export type ExtractVocabularyOutput = z.infer<typeof ExtractVocabularyOutputSchema>;

export async function extractVocabulary(input: ExtractVocabularyInput): Promise<ExtractVocabularyOutput> {
  const count = input.count ?? 25;
  return callClaude(
    WORD_ANALYST_PERSONA,
    `Analyze the following text in ${input.language} and identify approximately ${count} key vocabulary words that would be most beneficial for a language learner to study.

Strongly prioritize single words. Only select multi-word phrases if they are common idioms that cannot be understood from their individual parts. Prioritize terms that are common, useful for conversation, or culturally significant. Do NOT include definitions or examples, only the terms themselves.

If the provided text is too short or does not contain meaningful terms for study, return an empty array for the "vocabulary" field.

Text to Analyze:
${input.text}`,
    ExtractVocabularyOutputSchema,
    { tier: 'fast' },
  );
}
