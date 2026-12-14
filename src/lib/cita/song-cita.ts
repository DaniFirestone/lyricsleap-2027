import { segmentLine, splitWords, wordKey } from '@/lib/song-tokenize';
import { BLANK, type Sentence } from './types';
import { lemmaKey } from './word-stats';

export interface SongInfo {
  title: string;
  artist?: string;
  /** Sample-song slug, when the song has a share link. */
  slug?: string;
  /** Stable key for this song's lyrics (songKeyFor), so two pasted songs never mix. */
  songKey: string;
  language?: string;
}

export interface SongCitaInput {
  /** The word or phrase as saved (from the popover, a note, or Build my deck). */
  term: string;
  line: string;
  lineIndex: number;
  /** The line's translation from the song analysis, if it has one. */
  lineTranslation?: string | null;
  /** The word's meaning in this line. */
  translation?: string;
  /** Dictionary form, when the AI gave one. */
  rootWord?: string;
  partOfSpeech?: string;
  /** A slang or idiom note; used as the gloss when there's no translation. */
  explanation?: string;
  song: SongInfo;
  now?: Date;
}

/** FNV-1a over the normalized lyrics: same song text, same key, on every device. */
export function songKeyFor(lyrics: string): string {
  const text = lyrics.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * Where a word or phrase sits in a line, by whole words (so "la" never
 * matches inside "playa"). Returns the text before, the exact words, and after.
 */
export function locateInLine(line: string, term: string): { before: string; match: string; after: string } | null {
  const want = splitWords(term).map(wordKey);
  if (!want.length) return null;
  const segs = segmentLine(line);
  const words = segs.filter(s => s.wordIndex !== null);
  for (let i = 0; i + want.length <= words.length; i++) {
    if (!want.every((w, j) => wordKey(words[i + j].text) === w)) continue;
    const first = segs.indexOf(words[i]);
    const last = segs.indexOf(words[i + want.length - 1]);
    return {
      before: segs.slice(0, first).map(s => s.text).join(''),
      match: segs.slice(first, last + 1).map(s => s.text).join(''),
      after: segs.slice(last + 1).map(s => s.text).join(''),
    };
  }
  return null;
}

/** A short gloss from a longer note: its first sentence, at most ~80 characters. */
function shortGloss(text: string): string {
  const first = text.split(/(?<=[.!?])\s/)[0].trim();
  return first.length > 80 ? `${first.slice(0, 77).trimEnd()}…` : first;
}

/**
 * Turns a saved song word into a cita: the lyric line with that word blanked.
 * Built on the device from data LyricsLeap already has, with no AI call.
 * Returns null when the word isn't in the line.
 */
export function makeSongCita(input: SongCitaInput): Sentence | null {
  const found = locateInLine(input.line, input.term);
  if (!found) return null;
  const { song } = input;
  // A capital that's only there because the word opens the line is dropped;
  // answerInSentence puts it back on screen.
  const opensLine = !/[\p{L}\p{N}]/u.test(found.before);
  const answer = opensLine ? found.match.charAt(0).toLocaleLowerCase('es') + found.match.slice(1) : found.match;
  const gloss = input.translation?.trim() || (input.explanation ? shortGloss(input.explanation) : '');
  const lemma = (input.rootWord?.trim() || answer).toLocaleLowerCase('es');
  return {
    id: `song-${song.songKey}-${input.lineIndex}-${lemmaKey(answer).replace(/\s+/g, '_')}`,
    text: `${found.before}${BLANK}${found.after}`.trim(),
    translation: input.lineTranslation?.trim() ?? '',
    answer,
    accepted: [],
    lemma,
    gloss,
    pos: input.partOfSpeech,
    distractors: [],
    source: {
      kind: 'song',
      title: song.title,
      artist: song.artist,
      slug: song.slug,
      songKey: song.songKey,
      language: song.language,
      lineIndex: input.lineIndex,
    },
    createdAt: (input.now ?? new Date()).toISOString(),
  };
}

/** Rough part-of-speech family, so options are the same kind of word. */
function posFamily(pos?: string): string | null {
  if (!pos) return null;
  const p = pos.toLowerCase();
  if (p.startsWith('verb')) return 'verb';
  if (p.startsWith('noun')) return 'noun';
  if (p.startsWith('adj')) return 'adj';
  if (p.startsWith('adv')) return 'adv';
  if (p.startsWith('pron')) return 'pron';
  if (p.startsWith('prep')) return 'prep';
  if (p.startsWith('conj')) return 'conj';
  if (p.startsWith('art') || p.startsWith('det')) return 'det';
  return null;
}

function seededOrder(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return (s: string) => {
    let x = h;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
    return x >>> 0;
  };
}

/**
 * Three wrong options for Show options. Starter sentences carry their own;
 * song citas borrow single words of the same kind and similar length from the
 * other sentences, the same three every time. Phrases and thin pools get none,
 * and the review simply doesn't offer Show options.
 */
export function distractorsFor(sentence: Sentence, pool: Sentence[]): string[] {
  if (sentence.distractors.length) return sentence.distractors;
  if (/\s/.test(sentence.answer.trim())) return [];
  const family = posFamily(sentence.pos);
  const avoid = new Set([sentence.answer, ...sentence.accepted].map(a => a.toLocaleLowerCase('es')));
  const lemma = lemmaKey(sentence.lemma);
  const seen = new Set<string>();
  const candidates: string[] = [];
  for (const s of pool) {
    const word = s.answer.toLocaleLowerCase('es');
    if (/\s/.test(word) || avoid.has(word) || seen.has(word) || lemmaKey(s.lemma) === lemma) continue;
    if (family && posFamily(s.pos) !== family) continue;
    if (Math.abs(word.length - sentence.answer.length) > 3) continue;
    seen.add(word);
    candidates.push(word);
  }
  if (candidates.length < 3) return [];
  const rank = seededOrder(sentence.id);
  return candidates.sort((a, b) => rank(a) - rank(b)).slice(0, 3);
}
