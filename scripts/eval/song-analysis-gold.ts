/**
 * Hand-checked answers for tricky words in two sample songs: slang spellings,
 * conjugations, lemmas and in-context meanings. Used by
 * scripts/eval-song-analysis.ts to compare models on the song analysis.
 *
 * Each expected field is optional; only the fields given are graded.
 * - rootWord / standardForm: any listed spelling counts (case, accents and
 *   apostrophes are compared loosely).
 * - translationAny: the gloss passes if it contains any listed keyword.
 */

export interface GoldWord {
  song: 'dakiti' | 'titi';
  line: string;
  word: string;
  partOfSpeech?: string;
  conjugation?: string;
  person?: string;
  rootWord?: string[];
  standardForm?: string[];
  translationAny?: string[];
}

const D = 'dakiti' as const;
const T = 'titi' as const;

export const GOLD: GoldWord[] = [
  // Dákiti
  { song: D, line: 'Baby, ya yo me enteré, se nota cuando me ves', word: 'enteré', partOfSpeech: 'verb', conjugation: 'preterite', person: '1s', rootWord: ['enterar', 'enterarse'], translationAny: ['found out', 'learned', 'realized', 'figured', 'heard', 'noticed'] },
  { song: D, line: 'Baby, ya yo me enteré, se nota cuando me ves', word: 'nota', partOfSpeech: 'verb', conjugation: 'present', person: '3s', rootWord: ['notar', 'notarse'], translationAny: ['show', 'notice', 'obvious', 'tell', 'clear'] },
  { song: D, line: 'Baby, ya yo me enteré, se nota cuando me ves', word: 'ves', partOfSpeech: 'verb', conjugation: 'present', person: '2s', rootWord: ['ver'], translationAny: ['see', 'look'] },
  { song: D, line: 'Ahí, donde no has llegao, sabes que yo te llevaré', word: 'llegao', partOfSpeech: 'verb', conjugation: 'past_participle', rootWord: ['llegar'], standardForm: ['llegado'], translationAny: ['arrived', 'reached', 'gotten', 'been', 'come', 'gone'] },
  { song: D, line: 'Ahí, donde no has llegao, sabes que yo te llevaré', word: 'llevaré', partOfSpeech: 'verb', conjugation: 'future', person: '1s', rootWord: ['llevar'], translationAny: ['take', 'bring', 'carry'] },
  { song: D, line: 'Ahí, donde no has llegao, sabes que yo te llevaré', word: 'sabes', partOfSpeech: 'verb', conjugation: 'present', person: '2s', rootWord: ['saber'], translationAny: ['know'] },
  { song: D, line: 'Y dime qué quieres beber, es que tú eres mi bebé', word: 'dime', partOfSpeech: 'verb', conjugation: 'imperative', person: '2s', rootWord: ['decir'], translationAny: ['tell', 'say'] },
  { song: D, line: 'Y dime qué quieres beber, es que tú eres mi bebé', word: 'beber', partOfSpeech: 'verb', conjugation: 'infinitive', translationAny: ['drink'] },
  { song: D, line: 'Y dime qué quieres beber, es que tú eres mi bebé', word: 'eres', partOfSpeech: 'verb', conjugation: 'present', person: '2s', rootWord: ['ser'], translationAny: ['are'] },
  { song: D, line: "Tú mueve' el culo fenomenal", word: "mueve'", partOfSpeech: 'verb', conjugation: 'present', person: '2s', rootWord: ['mover'], standardForm: ['mueves'], translationAny: ['move', 'shake'] },
  { song: D, line: 'Pa yo devorarte como animal', word: 'Pa', partOfSpeech: 'preposition', standardForm: ['para'], translationAny: ['for', 'so', 'to', 'order'] },
  { song: D, line: 'Pa yo devorarte como animal', word: 'devorarte', partOfSpeech: 'verb', conjugation: 'infinitive', rootWord: ['devorar'], translationAny: ['devour', 'eat'] },
  { song: D, line: "Si no te has venío, yo te vo'a esperar", word: 'venío', partOfSpeech: 'verb', conjugation: 'past_participle', rootWord: ['venir', 'venirse'], standardForm: ['venido'], translationAny: ['come', 'came', 'finished', 'climax', 'arrived'] },
  { song: D, line: "Si no te has venío, yo te vo'a esperar", word: "vo'a", standardForm: ['voy a'], rootWord: ['ir'], translationAny: ['going to', 'will', 'gonna'] },
  { song: D, line: "Si no te has venío, yo te vo'a esperar", word: 'esperar', partOfSpeech: 'verb', conjugation: 'infinitive', translationAny: ['wait'] },
  { song: D, line: 'Baby, a ti no me opongo', word: 'opongo', partOfSpeech: 'verb', conjugation: 'present', person: '1s', rootWord: ['oponer', 'oponerse'], translationAny: ['oppose', 'object', 'resist', 'against', 'refuse'] },
  { song: D, line: "Y si tú me tira', vamo a nadar en lo hondo", word: "tira'", partOfSpeech: 'verb', conjugation: 'present', person: '2s', rootWord: ['tirar'], standardForm: ['tiras'], translationAny: ['throw', 'hit', 'call', 'text', 'toss', 'shoot', 'make a move', 'come at'] },
  { song: D, line: "Y si tú me tira', vamo a nadar en lo hondo", word: 'vamo', partOfSpeech: 'verb', conjugation: 'present', person: '1p', rootWord: ['ir'], standardForm: ['vamos'], translationAny: ['go', "let's", 'we'] },
  { song: D, line: "Y si tú me tira', vamo a nadar en lo hondo", word: 'hondo', translationAny: ['deep'] },
  { song: D, line: 'Las copas de vino, las libras de mari', word: 'mari', partOfSpeech: 'noun', translationAny: ['weed', 'marijuana', 'mary jane', 'pot'] },
  { song: D, line: 'Las copas de vino, las libras de mari', word: 'libras', partOfSpeech: 'noun', translationAny: ['pound'] },
  { song: D, line: 'Tú estás bien suelta, yo de safari', word: 'suelta', partOfSpeech: 'adjective', rootWord: ['suelto'], translationAny: ['loose', 'free', 'wild', 'uninhibited', 'letting go', 'relaxed'] },

  // Tití Me Preguntó
  { song: T, line: "Ey, Tití me preguntó si tengo mucha' novia'", word: 'preguntó', partOfSpeech: 'verb', conjugation: 'preterite', person: '3s', rootWord: ['preguntar'], translationAny: ['asked'] },
  { song: T, line: "Ey, Tití me preguntó si tengo mucha' novia'", word: "novia'", partOfSpeech: 'noun', standardForm: ['novias'], translationAny: ['girlfriend'] },
  { song: T, line: "Ey, Tití me preguntó si tengo mucha' novia'", word: "mucha'", standardForm: ['muchas'], translationAny: ['many', 'a lot', 'lots'] },
  { song: T, line: "Me las vo'a llevar a toa' pa un VIP, un VIP", word: "toa'", standardForm: ['todas'], translationAny: ['all', 'every'] },
  { song: T, line: 'Vamo a tirarno un selfi, say "cheese", ey', word: 'tirarno', partOfSpeech: 'verb', conjugation: 'infinitive', rootWord: ['tirar', 'tirarse'], standardForm: ['tirarnos'], translationAny: ['take', 'snap'] },
  { song: T, line: 'Que sonrían las que ya les metí', word: 'sonrían', partOfSpeech: 'verb', conjugation: 'present_subjunctive', person: '3p', rootWord: ['sonreír'], translationAny: ['smile'] },
  { song: T, line: 'Que sonrían las que ya les metí', word: 'metí', partOfSpeech: 'verb', conjugation: 'preterite', person: '1s', rootWord: ['meter'] },
  { song: T, line: 'Y mi primer amor se llamaba Thalía', word: 'llamaba', partOfSpeech: 'verb', conjugation: 'imperfect', person: '3s', rootWord: ['llamar', 'llamarse'], translationAny: ['called', 'named', 'name'] },
  { song: T, line: "Tengo una colombiana que me escribe to los día'", word: 'escribe', partOfSpeech: 'verb', conjugation: 'present', person: '3s', rootWord: ['escribir'], translationAny: ['write', 'text', 'message'] },
  { song: T, line: "Tengo una colombiana que me escribe to los día'", word: "día'", partOfSpeech: 'noun', standardForm: ['días'], translationAny: ['day'] },
  { song: T, line: 'Otra en San Antonio que me quiere todavía', word: 'quiere', partOfSpeech: 'verb', conjugation: 'present', person: '3s', rootWord: ['querer'], translationAny: ['love', 'want'] },
  { song: T, line: 'Otra en San Antonio que me quiere todavía', word: 'todavía', partOfSpeech: 'adverb', translationAny: ['still'] },
];
