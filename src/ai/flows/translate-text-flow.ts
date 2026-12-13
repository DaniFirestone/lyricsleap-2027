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

export async function translateText(input: TranslateTextInput): Promise<TranslateTextOutput> {
  const lines = input.lines ?? (input.text ? [input.text] : []);
  return callClaude(
    TRANSLATOR_PERSONA,
    `Translate the following lines from ${input.sourceLanguage} to ${input.targetLanguage} on a line-by-line basis.
The output must be an array of strings with the exact same number of elements as the input.
Each string is the translation of the corresponding line. If an input line is empty or whitespace, the translated line must also be an empty string.

Input Lines (${input.sourceLanguage}):
${lines.map((line, i) => `Line ${i}: ${line}`).join('\n')}`,
    TranslateTextOutputSchema,
    { tier: 'fast' },
  );
}
