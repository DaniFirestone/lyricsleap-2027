import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { CULTURAL_LINGUIST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

export const CulturalContextExplanationInputSchema = z.object({
  text: z.string().describe('The input text to analyze for cultural context, slang, and idioms.'),
  language: z.string().describe('The language of the input text (e.g., Spanish).'),
  region: z.string().optional().describe('An optional region to focus on for slang and cultural context (e.g., "Puerto Rico").'),
  artist: z.string().optional().describe('The artist or creator of the content, for cultural context.'),
  genre: z.string().optional().describe('The genre of the content (e.g., "reggaeton", "K-pop", "chanson").'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type CulturalContextExplanationInput = z.infer<typeof CulturalContextExplanationInputSchema>;

export const CulturalContextExplanationOutputSchema = z.object({
  explanations: z.array(
    z.object({
      term: z.string().describe('The slang or idiom.'),
      explanation: z.string().describe('Explanation of the term, including cultural context.'),
      usageExamples: z.array(z.string()).describe("Example sentences using the term. Format: 'Original sentence (English translation)'"),
    })
  ).describe('List of explanations for identified slang and idioms.'),
});
export type CulturalContextExplanationOutput = z.infer<typeof CulturalContextExplanationOutputSchema>;

export async function culturalContextExplanation(
  input: CulturalContextExplanationInput
): Promise<CulturalContextExplanationOutput> {
  const system = CULTURAL_LINGUIST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  const meta = [
    input.artist ? `Artist: ${input.artist}` : '',
    input.genre ? `Genre: ${input.genre}` : '',
  ].filter(Boolean).join('\n');
  const regionGuidelines = input.region
    ? `2.  **Regional Focus**: Pay special attention to slang from **${input.region}**.
3.  **Prioritize Slang Meaning**: Explain the idiomatic, street-level meaning — not just the literal root.`
    : '';
  return callClaude(
    system,
    `Analyze this '${input.language}' text for slang, idioms, and culturally specific expressions.

${meta}

GUIDELINES:
1.  **Identify Key Terms**: Find words or phrases a learner wouldn't understand from a dictionary. Include modern slang, regionalisms, and cultural references.
${regionGuidelines}
4.  **Be Thorough**: Better to include a borderline term than miss an important one.
5.  **Explain Clearly**: For each term, explain its meaning and cultural context. Explain *why* it's slang and what it implies.
6.  **Provide Examples**: Format each as: 'Original sentence (English translation)'.
7.  **Empty Array for Literal Text**: If a line contains no slang or idioms, return an empty array.

Text to Analyze:
${input.text}`,
    CulturalContextExplanationOutputSchema,
    { tier: 'rich', maxTokens: 4096 },
  );
}
