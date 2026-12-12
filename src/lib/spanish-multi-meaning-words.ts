/**
 * Curated polysemy allowlist of Spanish content words (function words/copulas excluded).
 * Gate chip highlighting with AI per-line `alternateMeanings` AND the user's reveal toggle —
 * membership here alone is not enough to paint a chip orange.
 */
export const MULTI_MEANING_WORDS: Record<string, string[]> = {
  // Common verbs with varied meanings
  'tener': ['to have', 'to hold', 'to contain', 'to experience'],
  'hacer': ['to make', 'to do', 'to cause', 'ago (time)'],
  'dar': ['to give', 'to face', 'to produce', 'to occur'],
  'llevar': ['to carry', 'to take', 'to wear', 'to lead', 'to last (time)'],
  'pasar': ['to pass', 'to happen', 'to spend (time)', 'to come in'],
  'dejar': ['to leave', 'to let', 'to allow', 'to stop doing something'],
  'poner': ['to put', 'to place', 'to set', 'to make', 'to turn on'],
  'sacar': ['to take out', 'to remove', 'to extract', 'to get (a grade)'],
  'conocer': ['to know (person)', 'to meet', 'to be familiar with'],
  'saber': ['to know (fact)', 'to know how', 'to taste'],
  'ver': ['to see', 'to watch', 'to seem', 'let\'s see'],
  'ir': ['to go', 'to leave', 'to become'],
  'venir': ['to come', 'to arrive', 'to amount to'],
  'caer': ['to fall', 'to happen', 'to suit', 'to be located'],

  // Common nouns with multiple meanings
  'banco': ['bank', 'bench'],
  'capital': ['capital (city)', 'capital (money)'],
  'copa': ['cup', 'wine glass', 'tree crown'],
  'cuello': ['neck', 'collar', 'top'],
  'costa': ['coast', 'cost'],
  'fondo': ['bottom', 'background', 'fund'],
  'gato': ['cat', 'jack (car tool)'],
  'mina': ['mine (excavation)', 'mine (explosive)', 'look/appearance'],
  'modo': ['way', 'manner', 'mode'],
  'moneda': ['coin', 'currency'],
  'orden': ['order (command)', 'order (sequence)', 'order (religious)'],
  'país': ['country', 'land'],
  'parte': ['part', 'role', 'report', 'side'],
  'puerto': ['port', 'door'],
  'red': ['net', 'network'],
  'robo': ['theft', 'robbery'],
  'sentido': ['sense', 'meaning', 'direction', 'feeling'],
  'vaso': ['glass', 'vessel', 'vase'],
  'vuelta': ['turn', 'return', 'lap', 'change (money)'],
  'cola': ['tail', 'queue', 'glue'],

  // Common adjectives with nuance
  'alto': ['tall', 'high', 'loud'],
  'bajo': ['short', 'low', 'bass', 'under'],
  'bueno': ['good', 'well', 'nice'],
  'nuevo': ['new', 'another', 'fresh'],
  'viejo': ['old', 'aged'],
  'real': ['real', 'actual', 'royal'],
  'verde': ['green', 'inexperienced', 'mature (fruit)'],
  'blanco': ['white', 'blank', 'target'],

  // Other common words
  'caso': ['case', 'situation', 'instance'],
  'cosa': ['thing', 'matter', 'affair'],
  'ejemplo': ['example', 'instance'],
  'forma': ['form', 'shape', 'way', 'manner'],
  'grado': ['degree', 'grade', 'extent'],
  'lado': ['side', 'aspect'],
  'lugar': ['place', 'location', 'site'],
  'medio': ['middle', 'half', 'means', 'average'],
  'momento': ['moment', 'instant', 'time'],
  'nivel': ['level', 'grade', 'standard'],
  'paso': ['step', 'pass', 'pace'],
  'punto': ['point', 'dot', 'period', 'spot'],
  'razón': ['reason', 'rate', 'ratio'],
  'resultado': ['result', 'outcome', 'score'],
  'sistema': ['system', 'arrangement'],
  'tipo': ['type', 'kind', 'guy', 'fellow'],
  'valor': ['value', 'courage', 'worth'],
  'ventaja': ['advantage', 'benefit'],
  'verdad': ['truth', 'true', 'really'],
  'via': ['way', 'route', 'track', 'road'],
  'vista': ['view', 'sight', 'appearance'],
  'voz': ['voice', 'word', 'vote'],
};

/**
 * Check if a word has multiple common meanings
 * Case-insensitive for ease of use
 */
export function hasMultipleMeanings(word: string): boolean {
  return word.toLowerCase() in MULTI_MEANING_WORDS;
}

/**
 * Get all meanings for a word
 */
export function getMeanings(word: string): string[] | undefined {
  return MULTI_MEANING_WORDS[word.toLowerCase()];
}
