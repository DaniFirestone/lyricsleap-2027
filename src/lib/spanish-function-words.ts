/**
 * Common Spanish function words with a fixed, context-free gloss. Words here
 * can be shown without an AI call. Deliberately excludes words whose meaning
 * depends on context or accent (que/qué, como/cómo, si/sí, se/sé, te/té, el/él,
 * mi/mí, tu/tú, mas/más, solo, pa, para vs por nuances), which stay with Claude.
 *
 * Keys are lowercase and match `wordKey()` from song-tokenize.
 */

export type FunctionWordPOS =
  | 'article'
  | 'preposition'
  | 'conjunction'
  | 'pronoun'
  | 'determiner'
  | 'adverb'
  | 'interjection';

export interface FunctionWord {
  translation: string;
  partOfSpeech: FunctionWordPOS;
}

const fw = (translation: string, partOfSpeech: FunctionWordPOS): FunctionWord => ({ translation, partOfSpeech });

export const SPANISH_FUNCTION_WORDS: Readonly<Record<string, FunctionWord>> = {
  // Articles
  la: fw('the', 'article'),
  los: fw('the', 'article'),
  las: fw('the', 'article'),
  un: fw('a', 'article'),
  una: fw('a', 'article'),
  unos: fw('some', 'article'),
  unas: fw('some', 'article'),
  // Prepositions
  a: fw('to', 'preposition'),
  de: fw('of', 'preposition'),
  en: fw('in', 'preposition'),
  con: fw('with', 'preposition'),
  sin: fw('without', 'preposition'),
  hasta: fw('until', 'preposition'),
  desde: fw('from', 'preposition'),
  entre: fw('between', 'preposition'),
  hacia: fw('toward', 'preposition'),
  contra: fw('against', 'preposition'),
  // Conjunctions
  y: fw('and', 'conjunction'),
  e: fw('and', 'conjunction'),
  o: fw('or', 'conjunction'),
  u: fw('or', 'conjunction'),
  pero: fw('but', 'conjunction'),
  ni: fw('nor', 'conjunction'),
  porque: fw('because', 'conjunction'),
  aunque: fw('although', 'conjunction'),
  // Subject and object pronouns (unambiguous forms)
  yo: fw('I', 'pronoun'),
  nosotros: fw('we', 'pronoun'),
  nosotras: fw('we', 'pronoun'),
  ellos: fw('they', 'pronoun'),
  ellas: fw('they', 'pronoun'),
  ella: fw('she', 'pronoun'),
  usted: fw('you', 'pronoun'),
  ustedes: fw('you all', 'pronoun'),
  me: fw('me', 'pronoun'),
  nos: fw('us', 'pronoun'),
  conmigo: fw('with me', 'pronoun'),
  contigo: fw('with you', 'pronoun'),
  // Possessives
  mis: fw('my', 'determiner'),
  tus: fw('your', 'determiner'),
  su: fw('his/her/your', 'determiner'),
  sus: fw('his/her/your', 'determiner'),
  nuestro: fw('our', 'determiner'),
  nuestra: fw('our', 'determiner'),
  // Demonstratives
  este: fw('this', 'determiner'),
  esta: fw('this', 'determiner'),
  estos: fw('these', 'determiner'),
  estas: fw('these', 'determiner'),
  ese: fw('that', 'determiner'),
  esa: fw('that', 'determiner'),
  esos: fw('those', 'determiner'),
  esas: fw('those', 'determiner'),
  // Adverbs
  no: fw('not', 'adverb'),
  siempre: fw('always', 'adverb'),
  nunca: fw('never', 'adverb'),
  también: fw('also', 'adverb'),
  tampoco: fw('neither', 'adverb'),
  muy: fw('very', 'adverb'),
  aquí: fw('here', 'adverb'),
  ahí: fw('there', 'adverb'),
  allí: fw('there', 'adverb'),
  hoy: fw('today', 'adverb'),
  ahora: fw('now', 'adverb'),
  // Interjections
  ey: fw('hey', 'interjection'),
  oye: fw('hey', 'interjection'),
};

export function lookupFunctionWord(key: string): FunctionWord | undefined {
  return Object.prototype.hasOwnProperty.call(SPANISH_FUNCTION_WORDS, key) ? SPANISH_FUNCTION_WORDS[key] : undefined;
}
