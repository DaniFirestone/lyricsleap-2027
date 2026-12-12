/**
 * Language utilities for mapping ISO codes to flags, names, and other metadata
 */

// ISO 639-1 code to flag emoji mapping
export const LANGUAGE_FLAGS: Record<string, string> = {
  es: '🇪🇸', // Spanish
  en: '🇬🇧', // English
  ja: '🇯🇵', // Japanese
  it: '🇮🇹', // Italian
  de: '🇩🇪', // German
  ca: '🏴', // Catalan (using generic flag)
  uk: '🇺🇦', // Ukrainian
  ar: '🇸🇦', // Arabic (using Saudi Arabia flag)
  scn: '🇮🇹', // Sicilian (using Italy flag)
  fr: '🇫🇷', // French
  zh: '🇨🇳', // Mandarin/Chinese
  he: '🇮🇱', // Hebrew
  pt: '🇵🇹', // Portuguese
  la: '🏛️', // Latin (using classical building)
};

// ISO 639-1 code to full language name
export const LANGUAGE_NAMES: Record<string, string> = {
  es: 'Spanish',
  en: 'English',
  ja: 'Japanese',
  it: 'Italian',
  de: 'German',
  ca: 'Catalan',
  uk: 'Ukrainian',
  ar: 'Arabic',
  scn: 'Sicilian',
  fr: 'French',
  zh: 'Mandarin',
  he: 'Hebrew',
  pt: 'Portuguese',
  la: 'Latin',
};

/**
 * Get flag emoji for a language code
 */
export function getLanguageFlag(code: string): string {
  return LANGUAGE_FLAGS[code.toLowerCase()] || '🌐';
}

/**
 * Get full language name from ISO code
 */
export function getLanguageName(code: string): string {
  return LANGUAGE_NAMES[code.toLowerCase()] || code.toUpperCase();
}

/**
 * Check if a song has multiple languages (comma-separated)
 */
export function isMultilingual(languages?: string): boolean {
  if (!languages) return false;
  return languages.includes(',');
}

/**
 * Format language display (code + flag)
 * Example: "ES 🇪🇸" or just "ES" if no flag available
 */
export function formatLanguageDisplay(code: string, includeFlag: boolean = true): string {
  const upperCode = code.toUpperCase();
  if (!includeFlag) return upperCode;

  const flag = getLanguageFlag(code);
  return flag === '🌐' ? upperCode : `${upperCode} ${flag}`;
}
