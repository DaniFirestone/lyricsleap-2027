import { describe, expect, it } from 'vitest';
import rows from '@/data/cita-starter.json';
import { starterFromRow, type StarterRow } from '../starter';
import { distractorsFor, locateInLine, makeSongCita, songKeyFor } from '../song-cita';
import { answerInSentence } from '../format';

const song = { title: 'Canción', artist: 'Artista', songKey: songKeyFor('letra'), language: 'Spanish' };
const now = new Date('2026-12-14T10:00:00Z');
const starter = (rows as StarterRow[]).map(starterFromRow);

describe('songKeyFor', () => {
  it('ignores spacing and case, and tells different lyrics apart', () => {
    expect(songKeyFor('Hola  mundo\nadiós')).toBe(songKeyFor('hola mundo adiós '));
    expect(songKeyFor('hola mundo')).not.toBe(songKeyFor('hola luna'));
  });
});

describe('locateInLine', () => {
  it('finds whole words only', () => {
    expect(locateInLine('Me voy a la playa', 'la')).toEqual({ before: 'Me voy a ', match: 'la', after: ' playa' });
    expect(locateInLine('En la playa', 'play')).toBeNull();
  });
  it('finds phrases and ignores case and punctuation around them', () => {
    expect(locateInLine('¡Dale, que se acaba el mundo!', 'se acaba')).toEqual({ before: '¡Dale, que ', match: 'se acaba', after: ' el mundo!' });
    expect(locateInLine('DESPACITO, quiero', 'despacito')?.match).toBe('DESPACITO');
  });
});

describe('makeSongCita', () => {
  it('blanks the word in its line and keeps where it came from', () => {
    const cita = makeSongCita({
      term: 'quiero',
      line: 'Yo te quiero mucho',
      lineIndex: 4,
      lineTranslation: 'I love you a lot',
      translation: 'I want / I love',
      rootWord: 'querer',
      partOfSpeech: 'verb',
      song,
      now,
    })!;
    expect(cita).toMatchObject({
      text: 'Yo te [____] mucho',
      answer: 'quiero',
      lemma: 'querer',
      gloss: 'I want / I love',
      translation: 'I love you a lot',
      pos: 'verb',
      distractors: [],
      source: { kind: 'song', title: 'Canción', artist: 'Artista', lineIndex: 4, songKey: song.songKey },
      createdAt: now.toISOString(),
    });
    expect(cita.id).toBe(`song-${song.songKey}-4-quiero`);
  });

  it('lower-cases a capital that only opens the line, and shows it again on screen', () => {
    const cita = makeSongCita({ term: 'Quiero', line: 'Quiero bailar', lineIndex: 0, song })!;
    expect(cita.answer).toBe('quiero');
    expect(answerInSentence(cita)).toBe('Quiero');
  });

  it('uses the first sentence of a note as the gloss when there is no translation', () => {
    const cita = makeSongCita({
      term: 'dale',
      line: 'Dale, que nos vamos',
      lineIndex: 2,
      explanation: 'Caribbean slang for "go for it". Very common in reggaeton.',
      song,
    })!;
    expect(cita.gloss).toBe('Caribbean slang for "go for it".');
    expect(cita.lemma).toBe('dale');
  });

  it('returns null when the word is not in the line', () => {
    expect(makeSongCita({ term: 'luna', line: 'Sol y mar', lineIndex: 0, song })).toBeNull();
  });
});

describe('distractorsFor', () => {
  const cita = makeSongCita({ term: 'quiero', line: 'Yo te quiero', lineIndex: 0, rootWord: 'querer', partOfSpeech: 'verb', song })!;

  it("keeps a starter sentence's own options", () => {
    expect(distractorsFor(starter[0], starter)).toEqual(starter[0].distractors);
  });

  it('borrows three verbs of similar length, the same every time, never the answer', () => {
    const d = distractorsFor(cita, starter);
    expect(d).toHaveLength(3);
    expect(d).toEqual(distractorsFor(cita, starter));
    expect(d).not.toContain('quiero');
    const verbs = new Set(starter.filter(s => s.pos?.startsWith('verb')).map(s => s.answer.toLowerCase()));
    for (const w of d) expect(verbs.has(w)).toBe(true);
  });

  it('offers none for phrases or when the pool is too thin', () => {
    const phrase = makeSongCita({ term: 'te quiero', line: 'Yo te quiero', lineIndex: 0, song })!;
    expect(distractorsFor(phrase, starter)).toEqual([]);
    expect(distractorsFor(cita, starter.slice(0, 2))).toEqual([]);
  });
});
