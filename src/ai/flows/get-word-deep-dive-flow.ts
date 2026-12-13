import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { CULTURAL_LINGUIST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

export const WordDeepDiveInputSchema = z.object({
  term: z.string().describe('The word or phrase to analyze.'),
  language: z.string().describe('The language of the term (e.g., Spanish).'),
  context: z.string().optional().describe('The original sentence or text from which the term was extracted, providing context.'),
  artist: z.string().optional().describe('The artist or creator of the content, for cultural context.'),
  genre: z.string().optional().describe('The genre of the content (e.g., "reggaeton", "K-pop").'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type WordDeepDiveInput = z.infer<typeof WordDeepDiveInputSchema>;

export const WordDeepDiveOutputSchema = z.object({
  etymology: z.string().optional().describe('The origin and history of the word.'),
  partOfSpeech: z.string().optional().describe("The part of speech of the word (e.g., 'verb', 'noun', 'adjective')."),
  rootWord: z.string().optional().describe('The root form or lemma of the term, if applicable.'),
  nuances: z.string().optional().describe('Explanation of subtle differences in meaning, connotation, or usage.'),
  commonMistakes: z.string().optional().describe('Common mistakes language learners make when using this word, and how to avoid them.'),
  synonyms: z.array(z.string()).optional().describe('A list of synonyms for the term.'),
  antonyms: z.array(z.string()).optional().describe('A list of antonyms for the term.'),
  usageExamples: z.array(z.string()).optional().describe("Example sentences. Format each as: 'Original sentence (English translation)'"),
  analysis: z.string().optional().describe('Free-form analysis — additional insights, cultural context, or explanations.'),
});
export type WordDeepDiveOutput = z.infer<typeof WordDeepDiveOutputSchema>;

export async function getWordDeepDive(input: WordDeepDiveInput): Promise<WordDeepDiveOutput> {
  const system = CULTURAL_LINGUIST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  const meta = [
    input.artist ? `Artist: ${input.artist}` : '',
    input.genre ? `Genre: ${input.genre}` : '',
    input.context ? `Context: "${input.context}"` : '',
  ].filter(Boolean).join('\n');
  return callClaude(
    system,
    `Provide an in-depth analysis of the ${input.language} word "${input.term}".

${meta}

Provide whatever information is most useful for a language learner:
- What does this word really mean? (nuances, connotations, feelings it conveys)
- Where does it come from? (etymology — only if interesting/relevant)
- How is it used? (examples in different contexts — IMPORTANT: provide 5-8 varied examples)
- What should learners watch out for? (common mistakes)
- Similar/opposite words? (synonyms/antonyms)
- Grammar details (part of speech, root form)

CRITICAL: For usage examples, provide diverse contexts:
- Formal and informal situations
- Different tenses (past, present, future)
- Positive and negative statements
- Questions and declarations
- Different registers (casual conversation, professional, literary)

Format each example as: "${input.language} sentence (English translation)"

Be conversational and helpful. Focus on what's most interesting and useful about this word. If something isn't relevant, leave it out.

Put any general insights or cultural context in the 'analysis' field.`,
    WordDeepDiveOutputSchema,
    { tier: 'rich', maxTokens: 4096 },
  );
}
