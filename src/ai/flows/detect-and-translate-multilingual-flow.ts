import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { TRANSLATOR_PERSONA } from '@/ai/system-prompts';

export const DetectAndTranslateMultilingualInputSchema = z.object({
  lines: z.array(z.string()).describe('Array of text lines that may be in different languages.'),
  knownLanguages: z.string().optional().describe('Comma-separated list of languages that appear in the text (e.g., "Spanish, English, Japanese").'),
});
export type DetectAndTranslateMultilingualInput = z.infer<typeof DetectAndTranslateMultilingualInputSchema>;

const LineResultSchema = z.object({
  originalLine: z.string().describe('The original line text.'),
  detectedLanguage: z.string().describe('ISO 639-1 language code (e.g., "es", "en", "ja", "it", "de", "ca", "uk", "ar", "scn", "fr", "zh", "he", "pt", "la").'),
  detectedLanguageName: z.string().describe('Full language name (e.g., "Spanish", "English", "Japanese").'),
  translation: z.string().describe('English translation of the line. If already in English, return the original text.'),
});

export const DetectAndTranslateMultilingualOutputSchema = z.object({
  lineResults: z.array(LineResultSchema).describe('Array of results for each line, including detected language and translation.'),
});
export type DetectAndTranslateMultilingualOutput = z.infer<typeof DetectAndTranslateMultilingualOutputSchema>;

export async function detectAndTranslateMultilingual(
  input: DetectAndTranslateMultilingualInput
): Promise<DetectAndTranslateMultilingualOutput> {
  const knownLanguagesLine = input.knownLanguages
    ? `\nThe text is known to contain the following languages: ${input.knownLanguages}`
    : '';
  return callClaude(
    TRANSLATOR_PERSONA,
    `Analyze this multilingual text (likely song lyrics) where different lines may be in different languages.
${knownLanguagesLine}

For each line:
1. Detect the language (provide ISO 639-1 code like "es", "en", "ja", "it", "de", "ca", "uk", "ar", "scn", "fr", "zh", "he", "pt", "la")
2. Provide the full language name
3. Translate the line to English (if already English, return the original text)

Input Lines:
${input.lines.map((line, i) => `Line ${i}: ${line}`).join('\n')}`,
    DetectAndTranslateMultilingualOutputSchema,
    { tier: 'fast' },
  );
}
