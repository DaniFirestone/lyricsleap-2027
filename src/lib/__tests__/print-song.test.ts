import { describe, expect, it } from 'vitest';
import { buildSongPrint, collectNotes, printDocumentTitle, toPractice, toVerses } from '@/lib/print-song';

const lines = ['', "Vamos pa' casa", 'Otra vez', '', '  ', "Vamos pa' casa", "Mira pa' allá"];
const notesFor = (line: string) => (line.includes("pa'") ? [{ term: "pa'", explanation: 'para' }] : []);

describe('toVerses', () => {
  it('splits at blank lines, never prints them, and numbers the rest', () => {
    const verses = toVerses(lines, ['', 'Going home', 'Again', '', '', 'Going home', 'Look there']);
    expect(verses.map((v) => v.map((l) => l.number))).toEqual([[1, 2], [3, 4]]);
    expect(verses[1][1]).toEqual({ number: 4, original: "Mira pa' allá", translation: 'Look there' });
  });

  it('leaves a missing translation empty', () => {
    expect(toVerses(['Hola'], [])[0][0].translation).toBe('');
    expect(toVerses(['Hola'], null)[0][0].translation).toBe('');
  });
});

describe('collectNotes', () => {
  it('keeps one note per term, at its first line', () => {
    expect(collectNotes(lines, notesFor)).toEqual([{ term: "pa'", explanation: 'para', lineIndex: 1 }]);
  });
});

describe('buildSongPrint', () => {
  it('points notes at printed line numbers and leaves noted terms out of the words', () => {
    const card = (term: string, translation?: string) => ({ id: term, term, translation, explanation: '', isEnriched: true });
    const data = buildSongPrint({
      lines, translatedLines: null, language: 'Spanish', title: 'Casa', notesFor,
      cards: [card("Pa'", 'for'), card('casa', 'house'), card('vez')],
    });
    expect(data.notes).toEqual([{ term: "pa'", explanation: 'para', line: 1 }]);
    expect(data.words).toEqual([{ term: 'casa', translation: 'house' }]);
    expect(data.practiceWords?.map((w) => w.term)).toEqual(["Pa'", 'casa', 'vez']);
  });
});

describe('printDocumentTitle', () => {
  it('names the song, artist and languages', () => {
    expect(printDocumentTitle({ title: 'Casa', artist: 'Ana', sourceLanguage: 'Spanish', translatedLines: [] }))
      .toBe('Casa - Ana (Spanish and English)');
  });
});

describe('toPractice', () => {
  const word = (term: string) => ({ term, translation: `${term} (en)` });
  const parts = (songLines: string[], terms: string[]) =>
    toPractice(toVerses(songLines, null), terms.map(word))?.verses.flat().map((l) => l.parts);

  it('blanks every repeat with the same number, numbered in song order', () => {
    const sheet = toPractice(toVerses(['La luna y el mar', 'Luna, mi luna'], null), [word('mar'), word('luna')]);
    expect(sheet?.verses[0].map((l) => l.parts)).toEqual([
      ['La ', { blank: 1, wordCount: 1 }, ' y el ', { blank: 2, wordCount: 1 }],
      [{ blank: 1, wordCount: 1 }, ', mi ', { blank: 1, wordCount: 1 }],
    ]);
    expect(sheet?.answers.map((a) => a.answer)).toEqual(['luna', 'mar']);
  });

  it('matches whole words only, and a phrase before a word inside it', () => {
    expect(parts(['La playa'], ['la'])).toEqual([[{ blank: 1, wordCount: 1 }, ' playa']]);
    expect(parts(["Un ratito na' má' ratito"], ['ratito', "ratito na' má'"])).toEqual([
      ['Un ', { blank: 1, wordCount: 3 }, ' ', { blank: 2, wordCount: 1 }],
    ]);
  });

  it('is null when no saved word is in the song', () => {
    expect(toPractice(toVerses(['Hola'], null), [word('mar')])).toBeNull();
  });
});
