import { describe, expect, it } from 'vitest';
import { buildSongPrint, collectNotes, printDocumentTitle, toVerses } from '@/lib/print-song';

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
  });
});

describe('printDocumentTitle', () => {
  it('names the song, artist and languages', () => {
    expect(printDocumentTitle({ title: 'Casa', artist: 'Ana', sourceLanguage: 'Spanish', translatedLines: [] }))
      .toBe('Casa - Ana (Spanish and English)');
  });
});
