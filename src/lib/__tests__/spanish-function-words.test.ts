import { describe, expect, it } from 'vitest';
import { SPANISH_FUNCTION_WORDS, lookupFunctionWord } from '@/lib/spanish-function-words';
import { wordKey } from '@/lib/song-tokenize';
import { MULTI_MEANING_WORDS } from '@/lib/spanish-multi-meaning-words';

describe('spanish function words', () => {
  it('looks up by wordKey', () => {
    expect(lookupFunctionWord(wordKey('Pero'))?.translation).toBe('but');
    expect(lookupFunctionWord('toString')).toBeUndefined();
  });

  it('excludes accent- or context-dependent words', () => {
    for (const w of ['que', 'qué', 'como', 'si', 'sí', 'se', 'sé', 'te', 'el', 'él', 'mi', 'tu', 'mas', 'más', 'pa', 'por', 'para']) {
      expect(lookupFunctionWord(w)).toBeUndefined();
    }
  });

  it('does not overlap the multi-meaning allowlist', () => {
    const multiWords = new Set(Object.keys(MULTI_MEANING_WORDS).map((w) => w.toLowerCase()));
    expect(multiWords.size).toBeGreaterThan(0);
    const overlap = Object.keys(SPANISH_FUNCTION_WORDS).filter((w) => multiWords.has(w));
    expect(overlap).toEqual([]);
  });
});
