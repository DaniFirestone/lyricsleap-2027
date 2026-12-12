/**
 * Line Analysis Cache
 * Caches AI-generated line analysis results in session storage to avoid redundant API calls
 */

import type { AIExplanation, WordDetails } from '@/types/lyricsleap';

export interface LineAnalysisResult {
  lineText: string;
  lineTranslation: string | null;
  explanation: AIExplanation | null;
  lineWordDetails: WordDetails[] | null;
  timestamp: number;
  language: string;
}

const CACHE_KEY_PREFIX = 'lyricsleap_line_analysis_';
const CACHE_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Generate a cache key for a specific line in a specific language
 */
function getCacheKey(lineText: string, language: string): string {
  const normalized = `${lineText.trim()}_${language}`.toLowerCase();
  // Encode the string to handle Unicode characters before btoa, which only accepts Latin1.
  // This prevents crashes with languages like Spanish (ñ, á) or Japanese.
  const encodedString = unescape(encodeURIComponent(normalized));
  return `${CACHE_KEY_PREFIX}${btoa(encodedString).substring(0, 50)}`;
}


/**
 * Check if a cached result is still valid (not expired)
 */
function isValid(result: LineAnalysisResult): boolean {
  const age = Date.now() - result.timestamp;
  return age < CACHE_EXPIRY_MS;
}

/**
 * Get cached analysis for a line
 */
export function getCachedAnalysis(
  lineText: string,
  language: string
): LineAnalysisResult | null {
  try {
    const key = getCacheKey(lineText, language);
    const cached = sessionStorage.getItem(key);

    if (!cached) {
      return null;
    }

    const result = JSON.parse(cached) as LineAnalysisResult;

    if (!isValid(result)) {
      // Expired, remove it
      sessionStorage.removeItem(key);
      return null;
    }

    return result;
  } catch (error) {
    console.error('Error reading from line analysis cache:', error);
    return null;
  }
}

/**
 * Store analysis results in cache
 */
export function setCachedAnalysis(
  lineText: string,
  language: string,
  translation: string | null,
  explanation: AIExplanation | null,
  wordDetails: WordDetails[] | null
): void {
  try {
    const key = getCacheKey(lineText, language);
    const result: LineAnalysisResult = {
      lineText,
      lineTranslation: translation,
      explanation,
      lineWordDetails: wordDetails,
      timestamp: Date.now(),
      language,
    };

    sessionStorage.setItem(key, JSON.stringify(result));
  } catch (error) {
    // Session storage might be full or disabled
    console.warn('Could not cache line analysis:', error);
  }
}

/**
 * Clear all cached line analyses
 */
export function clearAnalysisCache(): void {
  try {
    const keys = Object.keys(sessionStorage);
    keys.forEach(key => {
      if (key.startsWith(CACHE_KEY_PREFIX)) {
        sessionStorage.removeItem(key);
      }
    });
  } catch (error) {
    console.error('Error clearing line analysis cache:', error);
  }
}

/**
 * Get cache statistics
 */
export function getCacheStats(): { count: number; totalSize: number } {
  try {
    const keys = Object.keys(sessionStorage);
    const cacheKeys = keys.filter(k => k.startsWith(CACHE_KEY_PREFIX));

    let totalSize = 0;
    cacheKeys.forEach(key => {
      const value = sessionStorage.getItem(key);
      if (value) {
        totalSize += value.length;
      }
    });

    return {
      count: cacheKeys.length,
      totalSize,
    };
  } catch {
    return { count: 0, totalSize: 0 };
  }
}
