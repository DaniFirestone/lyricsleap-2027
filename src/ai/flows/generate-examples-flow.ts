import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA } from '@/ai/system-prompts';

export const GenerateExamplesInputSchema = z.object({
  term: z.string().describe('The word or phrase to generate examples for'),
  language: z.string().describe('The language of the term (e.g., Spanish)'),
  context: z.string().optional().describe('The original sentence or text from which the term was extracted'),
  count: z.number().optional().describe('Number of examples to generate (default: 6)'),
});
export type GenerateExamplesInput = z.infer<typeof GenerateExamplesInputSchema>;

export const GenerateExamplesOutputSchema = z.object({
  examples: z.array(z.string()).describe('Array of example sentences. Each must be in the format: "language sentence (English translation)"'),
});
export type GenerateExamplesOutput = z.infer<typeof GenerateExamplesOutputSchema>;

export async function generateExamples(input: GenerateExamplesInput): Promise<GenerateExamplesOutput> {
  const count = input.count ?? 6;
  const contextLine = input.context ? `\nOriginal context: "${input.context}"` : '';
  return callClaude(
    WORD_ANALYST_PERSONA,
    `Generate ${count} varied example sentences using the ${input.language} word "${input.term}".
${contextLine}

Create diverse examples showing different uses:
1. Formal and informal contexts
2. Different tenses (past, present, future)
3. Affirmative and negative statements
4. Questions and declarative sentences
5. Different grammatical constructions (if applicable)
6. Various real-life situations where this word would be used

Each example must be in the format: "${input.language} sentence (English translation)"

Make the examples practical and useful for language learners. Show the word in natural, conversational contexts.`,
    GenerateExamplesOutputSchema,
    { tier: 'fast' },
  );
}
