import { z } from 'zod';
import { callClaude, type CallClaudeOptions } from '@/ai/client';
import { WORD_ANALYST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';
import { WordDetailSchema } from '@/ai/flows/get-line-word-details-flow';

/**
 * Song analysis, one chunk of lines per call.
 *
 * Fills in everything a line click needs (translation, word details, short
 * cultural notes) ahead of time. Lines and words are referred to by number and
 * the lyrics are never echoed back, which keeps the answer short and avoids
 * the filter for reproducing song lyrics.
 */

export const AnalyzeSongChunkInputSchema = z.object({
  language: z.string().describe('Language of the song (e.g., Spanish).'),
  lines: z
    .array(
      z.object({
        lineNumber: z.number().int().describe('Number used to refer to this line.'),
        text: z.string().describe('The line text.'),
        terms: z.array(z.string()).describe('Words in this line that need details, in order.'),
      }),
    )
    .describe('Unique lines to analyze, usually about 8.'),
  artist: z.string().optional(),
  proficiencyLevel: z.string().optional(),
  /** Whole song, sent as context so each chunk understands the story. */
  songText: z.string().optional(),
});
export type AnalyzeSongChunkInput = z.infer<typeof AnalyzeSongChunkInputSchema>;

export const CulturalNoteSchema = z.object({
  term: z.string().describe('The slang, idiom or reference, as written in the line.'),
  explanation: z.string().describe('What it means here and the cultural context. 1-3 sentences.'),
  usageExamples: z.array(z.string()).describe("0-2 short examples. Format: 'Original sentence (English translation)'"),
});

export const AnalyzedLineSchema = z.object({
  lineNumber: z.number().int().describe('The lineNumber from the input.'),
  translation: z.string().describe('Natural English translation of the line.'),
  words: z
    .array(
      WordDetailSchema.extend({
        termNumber: z.number().int().describe('1-based position of the term in that line\'s terms list.'),
        // Required here (optional in the per-line flow): the eval showed models
        // skip an optional rootWord for most verbs, even regular ones.
        rootWord: z
          .string()
          .describe('Dictionary form. Verbs: the infinitive (enteré -> enterar, dime -> decir, vo\'a -> ir). Other words: the lemma, or the word itself if it already is one.'),
      }),
    )
    .describe('One entry per term, in the same order as the terms list.'),
  culturalNotes: z
    .array(CulturalNoteSchema)
    .describe('Slang, idioms, double meanings or cultural references a learner would miss. Empty if none.'),
});
export type AnalyzedLine = z.infer<typeof AnalyzedLineSchema>;

export const AnalyzeSongChunkOutputSchema = z.object({
  lines: z.array(AnalyzedLineSchema).describe('One entry per input line.'),
});
export type AnalyzeSongChunkOutput = z.infer<typeof AnalyzeSongChunkOutputSchema>;

function buildPrompt(input: AnalyzeSongChunkInput): string {
  const meta = input.artist ? `Artist: ${input.artist}\n` : '';
  const lineBlock = input.lines
    .map((l) => {
      const terms = l.terms.map((t, i) => `${i + 1}=${t}`).join(' ');
      return `L${l.lineNumber}: ${l.text}\n  terms: ${terms || '(none)'}`;
    })
    .join('\n');

  return `Analyze these ${input.language} song lines for an English-speaking learner.
${meta}
For EACH line return lineNumber, translation, words and culturalNotes.
- translation: natural English, keep the tone and slang register. Do not repeat the original text.
- words: one entry per numbered term (number the terms list, not the line), with termNumber, 'word' (the term exactly as listed), 'translation' (1-3 words, fits this line, no punctuation), 'partOfSpeech' (enum), 'rootWord' (REQUIRED for every verb form: its infinitive, e.g. enteré -> enterar, dime -> decir; for other words the lemma if different), 'conjugation' + 'person' for finite verbs. Add 'alternateMeanings' only for words with other common meanings.
- standardForm is REQUIRED for every slang or clipped spelling: dropped letters or an apostrophe (llegao -> llegado, venío -> venido, vo'a -> voy a, pa' -> para, mueve' -> mueves, tu' amiga' -> tus amigas). Analyze the standard form: a dropped final s (mueve', tira') is usually the tú present, not an imperative.
- culturalNotes: only for slang, idioms, double meanings or cultural references; [] if none.

${lineBlock}`;
}

/** `opts.model` lets the eval compare models; the app uses the fast tier. */
export async function analyzeSongChunk(
  input: AnalyzeSongChunkInput,
  opts: { model?: string; onUsage?: CallClaudeOptions['onUsage'] } = {},
): Promise<AnalyzeSongChunkOutput> {
  const termCount = input.lines.reduce((n, l) => n + l.terms.length, 0);
  return callClaude(
    WORD_ANALYST_PERSONA + getProficiencyInstruction(input.proficiencyLevel),
    buildPrompt(input),
    AnalyzeSongChunkOutputSchema,
    {
      tier: 'fast',
      model: opts.model,
      onUsage: opts.onUsage,
      // ~60 tokens per word entry plus translation and notes per line.
      maxTokens: Math.min(16000, 1500 + termCount * 90 + input.lines.length * 250),
      cachedContext: input.songText ? `Full song, for context only:\n${input.songText}` : undefined,
    },
  );
}
