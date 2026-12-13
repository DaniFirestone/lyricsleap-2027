import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { CULTURAL_LINGUIST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

const GrammarPatternSchema = z.object({
  patternName: z.string().describe('The name of the grammar pattern (e.g., "Subjunctive Mood")'),
  explanation: z.string().describe('Why this pattern is used in this context, written for language learners'),
  example: z.string().describe('The part of the original text that demonstrates this pattern'),
  learnerTip: z.string().optional().describe('Practical advice for learners on when/how to use this pattern'),
});

export const GrammarPatternsInputSchema = z.object({
  text: z.string().describe('The line or text to analyze for grammar patterns'),
  language: z.string().describe('The language of the text (e.g., Spanish, French)'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type GrammarPatternsInput = z.infer<typeof GrammarPatternsInputSchema>;

export const GrammarPatternsOutputSchema = z.object({
  patterns: z.array(GrammarPatternSchema).describe('Array of interesting grammar patterns found. If no interesting patterns, return empty array.'),
});
export type GrammarPatternsOutput = z.infer<typeof GrammarPatternsOutputSchema>;

export async function detectGrammarPatterns(input: GrammarPatternsInput): Promise<GrammarPatternsOutput> {
  const system = CULTURAL_LINGUIST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  return callClaude(
    system,
    `Analyze this ${input.language} text for interesting grammar patterns that would help a language learner understand the structure better.

Text: "${input.text}"

Focus on patterns that are:
- Non-obvious to beginners (skip basic subject-verb agreement)
- Educationally valuable (mood, tense, aspect, word order, idiomatic constructions)
- Relevant to this specific text (don't invent patterns that aren't there)

For each pattern you identify:
1. Name it clearly (e.g., "Subjunctive in doubt expressions", "Reflexive verb usage")
2. Explain WHY it's used in this context (not just what it is)
3. Extract the specific example from the text that shows it
4. Give a practical tip for when learners should use this pattern

Important:
- If the text uses basic, straightforward grammar, return an empty array
- Maximum 3 patterns per text (quality over quantity)
- Be conversational and helpful, not academic`,
    GrammarPatternsOutputSchema,
    { tier: 'rich' },
  );
}
