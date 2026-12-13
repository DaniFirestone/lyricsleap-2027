import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA } from '@/ai/system-prompts';
import { CONJUGATION_VALUES, PERSON_VALUES } from '@/lib/grammar-labels';

const AlternateMeaningSchema = z.object({
  meaning: z.string().describe('A brief alternate English meaning (1-3 words).'),
  partOfSpeech: z.string().optional().describe('Part of speech for this meaning, if different.'),
  notes: z.string().optional().describe('Brief note on when this meaning applies, e.g. "with accent: sí"'),
});

const POS = z.enum([
  'noun', 'verb', 'adjective', 'adverb', 'pronoun',
  'preposition', 'conjunction', 'article', 'determiner', 'interjection',
]);
const CONJUGATION = z.enum(CONJUGATION_VALUES);
const PERSON = z.enum(PERSON_VALUES);

export const WordDetailSchema = z.object({
  word: z.string().describe('The word or phrase from the input terms array.'),
  translation: z.string().describe('The English translation of the word or phrase. Be extremely concise: 1-3 words MAX. No punctuation.'),
  standardForm: z.string().optional().describe('Standard spelling when the surface word is slang or colloquial. Omit if the word is already standard.'),
  rootWord: z.string().optional().describe('The infinitive/lemma of the word, if different from the surface word.'),
  partOfSpeech: POS.or(z.string()).optional().describe('Part of speech. Prefer the enum values.'),
  conjugation: CONJUGATION.or(z.string()).optional().describe('For verb forms only. Prefer the enum values. Omit for non-verbs and standalone infinitives.'),
  person: PERSON.optional().describe('Person/number for finite verb forms. Omit for past_participle, gerund, and infinitive.'),
  alternateMeanings: z.array(AlternateMeaningSchema).optional().describe('Other common meanings of this word beyond the contextual translation.'),
});

export const LineWordDetailsInputSchema = z.object({
  terms: z.array(z.string()).describe('The words or phrases for which to get details.'),
  language: z.string().describe('The language of the text (e.g., Spanish).'),
  context: z.string().optional().describe('The original text from which the terms were extracted, providing context.'),
});
export type LineWordDetailsInput = z.infer<typeof LineWordDetailsInputSchema>;

export const LineWordDetailsOutputSchema = z.object({
  details: z.array(WordDetailSchema.nullable()).describe('An array of detail objects, one for each term in the input. The order must be the same as the input terms array. If details for a term cannot be found, return null for that item.'),
});
export type LineWordDetailsOutput = z.infer<typeof LineWordDetailsOutputSchema>;

export async function getLineWordDetails(input: LineWordDetailsInput): Promise<LineWordDetailsOutput> {
  const contextLine = input.context ? `\nContext: "${input.context}"` : '';
  return callClaude(
    WORD_ANALYST_PERSONA,
    `For each ${input.language} term return:
- 'word', 'translation' (1-3 words, no punctuation, fits context)
- 'partOfSpeech' (enum), 'rootWord' (if different), 'standardForm' (slang only)
- 'conjugation' + 'person' for finite verbs; past_participle/gerund/infinitive need no person
${contextLine}
Terms: ${input.terms.join(', ')}
Language: ${input.language}`,
    LineWordDetailsOutputSchema,
    { tier: 'fast' },
  );
}
