import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { TRANSLATOR_PERSONA } from '@/ai/system-prompts';

export const TranslateTextInputSchema = z.object({
  text: z.string().optional().describe('The multi-line text to translate (deprecated, use lines instead).'),
  lines: z.array(z.string()).optional().describe('Array of text lines to translate.'),
  sourceLanguage: z.string().describe('The language of the input text (e.g., Spanish).'),
  targetLanguage: z.string().describe('The language to translate the text into (e.g., English).'),
});
export type TranslateTextInput = z.infer<typeof TranslateTextInputSchema>;

export const TranslateTextOutputSchema = z.object({
  translatedLines: z.array(z.string()).describe('An array of translated lines, corresponding to the input lines.'),
});
export type TranslateTextOutput = z.infer<typeof TranslateTextOutputSchema>;

const CHUNK_SIZE = 12;

async function translateChunk(chunk: string[], input: TranslateTextInput): Promise<string[]> {
  const result = await callClaude(
    TRANSLATOR_PERSONA,
    `Translate each numbered line from ${input.sourceLanguage} to ${input.targetLanguage}.
Return exactly ${chunk.length} strings, one per numbered line, in order. Do not repeat the original text.

${chunk.map((line, i) => `${i + 1}. ${line}`).join('\n')}`,
    TranslateTextOutputSchema,
    { tier: 'fast', maxTokens: 1500 },
  );
  return result.translatedLines;
}

/**
 * Translates line by line. Blank and repeated lines (choruses) are sent once,
 * and lines go in small chunks run in parallel, so one blocked or failed
 * chunk leaves only those lines empty instead of failing the whole song.
 */
export async function translateText(input: TranslateTextInput): Promise<TranslateTextOutput> {
  const lines = input.lines ?? (input.text ? [input.text] : []);
  const unique = [...new Set(lines.map((l) => l.trim()).filter(Boolean))];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += CHUNK_SIZE) chunks.push(unique.slice(i, i + CHUNK_SIZE));

  const settled = await Promise.allSettled(chunks.map((c) => translateChunk(c, input)));
  if (settled.length > 0 && settled.every((r) => r.status === 'rejected')) {
    throw (settled[0] as PromiseRejectedResult).reason;
  }

  const byLine = new Map<string, string>();
  settled.forEach((r, ci) => {
    if (r.status !== 'fulfilled') return;
    chunks[ci].forEach((src, i) => byLine.set(src, r.value[i] ?? ''));
  });
  return { translatedLines: lines.map((l) => byLine.get(l.trim()) ?? '') };
}
