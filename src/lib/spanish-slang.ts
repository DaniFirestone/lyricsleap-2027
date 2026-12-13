/**
 * Standard spellings for common clipped Spanish (Caribbean / urban lyrics).
 *
 * Code fills these in when the AI leaves `standardForm` out: the patterns are
 * regular enough that rules beat a model guess (the eval showed Haiku 5.5
 * returning only 5 of 12 slang spellings). The AI's own answer always wins
 * when it gives one.
 */

/** Whole-word clippings that don't follow a simple pattern. */
const FIXED: Record<string, string> = {
  "vo'a": 'voy a',
  'voa': 'voy a',
  'pa': 'para',
  "pa'": 'para',
  "p'": 'para',
  "pa'l": 'para el',
  'pal': 'para el',
  'na': 'nada',
  "na'": 'nada',
  'to': 'todo',
  "to'": 'todos',
  'toa': 'toda',
  "toa'": 'todas',
  "to'a": 'toda',
  "to'as": 'todas',
  'tos': 'todos',
  'vamo': 'vamos',
  "vamo'": 'vamos',
  "'tá": 'está',
  'tá': 'está',
  "'toy": 'estoy',
  'toy': 'estoy',
  "'tás": 'estás',
  'tás': 'estás',
  'pa’': 'para',
  'vo’a': 'voy a',
  'toa’': 'todas',
};

/** Real words ending in -ao / -ío that are not clipped participles. */
const NOT_CLIPPED = new Set([
  'callao', 'bacalao', 'cacao', 'sarao', 'macao', 'grao',
  'río', 'frío', 'mío', 'tío', 'lío', 'pío', 'crío', 'envío', 'desafío', 'navío', 'rocío', 'vacío', 'desvío', 'extravío', 'albedrío', 'gentío', 'estío', 'señorío', 'poderío', 'amorío', 'bravío', 'sombrío', 'tardío', 'baldío', 'impío',
]);

/** Verbs whose infinitive ends in -r followed by an enclitic with its s dropped. */
const DROPPED_S_CLITIC = /^(.+r)(no|lo|la)$/;

const APOS = /['’ʼ‘]/g;

/**
 * Best-guess standard spelling for a clipped word, or undefined if the word
 * looks standard. `partOfSpeech` (from the AI) narrows the participle rules.
 */
export function guessStandardForm(word: string, partOfSpeech?: string): string | undefined {
  const lower = word.toLocaleLowerCase('es');
  const straight = lower.replace(APOS, "'");

  const fixed = FIXED[lower] ?? FIXED[straight];
  if (fixed) return fixed;

  const isVerbish = !partOfSpeech || partOfSpeech === 'verb' || partOfSpeech === 'adjective';

  // Dropped final s marked with an apostrophe: tira' -> tiras, novia' -> novias.
  if (/'$/.test(straight) && straight.length > 2) {
    return straight.slice(0, -1) + 's';
  }
  // Dropped d in participles: llegao -> llegado, juqueao -> juqueado.
  if (isVerbish && /^.{2,}ao$/.test(lower) && !NOT_CLIPPED.has(lower)) {
    return lower.slice(0, -2) + 'ado';
  }
  // Dropped d in -ido participles: venío -> venido, perdío -> perdido.
  if (isVerbish && /^.{2,}ío$/.test(lower) && !NOT_CLIPPED.has(lower)) {
    return lower.slice(0, -2) + 'ido';
  }
  // Infinitive + clitic with the s dropped: tirarno -> tirarnos.
  if (partOfSpeech === 'verb' && DROPPED_S_CLITIC.test(lower) && lower.endsWith('rno')) {
    return lower + 's';
  }
  return undefined;
}
