import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

const AlternateMeaningSchema = z.object({
  meaning: z.string().describe('A brief alternate English meaning (1-3 words).'),
  partOfSpeech: z.string().optional().describe('Part of speech for this meaning, if different.'),
  notes: z.string().optional().describe('Brief note on when this meaning applies.'),
});

const VocabularyTriageItemSchema = z.object({
  term: z.string().describe('The vocabulary word or phrase.'),
  translation: z.string().describe('Concise English translation (1-3 words).'),
  rootWord: z.string().optional().describe('The root form or lemma, if applicable.'),
  partOfSpeech: z.string().optional().describe('Part of speech (e.g., "verb", "noun").'),
  alternateMeanings: z.array(AlternateMeaningSchema).optional().describe('Other common meanings beyond the contextual translation. Only include if genuinely polysemous.'),
});

export const VocabularyTriageInputSchema = z.object({
  text: z.string().describe('The full text to analyze for vocabulary.'),
  language: z.string().describe('The language of the text (e.g., Spanish).'),
  count: z.number().optional().describe('Approximate number of vocabulary items to extract (default: 30).'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type VocabularyTriageInput = z.infer<typeof VocabularyTriageInputSchema>;

export const VocabularyTriageOutputSchema = z.object({
  items: z.array(VocabularyTriageItemSchema).describe('Array of vocabulary items with details.'),
});
export type VocabularyTriageOutput = z.infer<typeof VocabularyTriageOutputSchema>;

export async function vocabularyTriage(input: VocabularyTriageInput): Promise<VocabularyTriageOutput> {
  const system = WORD_ANALYST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  const count = input.count ?? 30;
  return callClaude(
    system,
    `Extract approximately ${count} key vocabulary words from this ${input.language} text that would be most beneficial for a language learner to study.

For each word, provide:
1. The 'term' (strongly prefer single words; only use phrases for inseparable idioms)
2. A concise English 'translation' (1-3 words, no punctuation)
3. The 'rootWord' (lemma/base form), if applicable
4. The 'partOfSpeech' (verb, noun, adjective, etc.)
5. If the word has other common meanings beyond the contextual one, include them in 'alternateMeanings'. Only genuinely useful alternatives.

Prioritize terms that are common, useful for conversation, or culturally significant.

Text to Analyze:
${input.text}`,
    VocabularyTriageOutputSchema,
    { tier: 'fast', maxTokens: 4096 },
  );
}
