import { describe, expect, it } from 'vitest';
import { normalizeText, segmentLine, splitLines, splitWords, uniqueLines, wordKey } from '@/lib/song-tokenize';

describe('splitLines', () => {
  it('splits on Unix newlines', () => {
    expect(splitLines('a\nb\nc')).toEqual(['a', 'b', 'c']);
  });

  it('splits on Windows CRLF line endings', () => {
    expect(splitLines('a\r\nb')).toEqual(['a', 'b']);
  });

  it('splits on old Mac CR line endings', () => {
    expect(splitLines('a\rb')).toEqual(['a', 'b']);
  });

  it('returns a single-element array for text with no newlines', () => {
    expect(splitLines('single')).toEqual(['single']);
  });

  it('returns a single empty string for empty input', () => {
    expect(splitLines('')).toEqual(['']);
  });
});

describe('splitWords', () => {
  it('splits a basic sentence into words', () => {
    expect(splitWords('Hola mundo')).toEqual(['Hola', 'mundo']);
  });

  it('includes apostrophes inside words', () => {
    expect(splitWords("it's fine")).toEqual(["it's", 'fine']);
  });

  it('strips surrounding punctuation', () => {
    expect(splitWords('¡Hola!')).toEqual(['Hola']);
    expect(splitWords('"hello"')).toEqual(['hello']);
  });

  it('handles accented characters via Unicode letter class', () => {
    expect(splitWords('café')).toEqual(['café']);
    expect(splitWords('niño')).toEqual(['niño']);
  });

  it('returns an empty array for input with no letters', () => {
    expect(splitWords('123 456')).toEqual([]);
    expect(splitWords('')).toEqual([]);
    expect(splitWords('...')).toEqual([]);
  });
});

describe('slang apostrophes', () => {
  it('keeps leading and trailing apostrophes attached', () => {
    expect(splitWords("Si no te has venío, yo te vo'a esperar")).toEqual(['Si', 'no', 'te', 'has', 'venío', 'yo', 'te', "vo'a", 'esperar']);
    expect(splitWords("lo que digan tu' amiga'")).toEqual(['lo', 'que', 'digan', "tu'", "amiga'"]);
    expect(splitWords("'tá bien")).toEqual(["'tá", 'bien']);
  });

  it('treats curly apostrophes the same as straight ones', () => {
    expect(splitWords('tu’ amiga’')).toEqual(['tu’', 'amiga’']);
  });

  it('ignores apostrophe-only tokens and numbers', () => {
    expect(splitWords("las 24 hora' ' ok")).toEqual(['las', "hora'", 'ok']);
  });
});

describe('normalizeText', () => {
  it('repairs Cyrillic look-alike letters inside Latin words', () => {
    // "muevе'" and "ciеlo" contain CYRILLIC SMALL LETTER IE (U+0435)
    expect(normalizeText("Tú muevе' el ciеlo")).toBe("Tú mueve' el cielo");
  });

  it('leaves real Cyrillic words alone', () => {
    expect(normalizeText('світанку не')).toBe('світанку не');
  });

  it('turns non-breaking spaces into spaces and trims line ends', () => {
    expect(normalizeText('hola mundo  \nadiós ')).toBe('hola mundo\nadiós');
  });
});

describe('segmentLine', () => {
  it('numbers words in the same order as splitWords', () => {
    const line = "¿Y de nosotros quién va a hablar?, si no nos dejamos ver";
    const segs = segmentLine(line);
    const words = segs.filter((s) => s.wordIndex !== null).map((s) => s.text);
    expect(words).toEqual(splitWords(line));
    expect(segs.map((s) => s.text).join('')).toBe(line);
    expect(segs.filter((s) => s.wordIndex !== null).map((s) => s.wordIndex)).toEqual(words.map((_, i) => i));
  });
});

describe('wordKey', () => {
  it('lowercases and trims edge apostrophes', () => {
    expect(wordKey("Amiga'")).toBe('amiga');
    expect(wordKey("'Tá")).toBe('tá');
    expect(wordKey("vo'a")).toBe("vo'a");
  });
});

describe('uniqueLines', () => {
  it('groups repeated lines and skips blanks', () => {
    expect(uniqueLines(['a', '', 'b', 'a ', 'c', 'b'])).toEqual([
      { text: 'a', indexes: [0, 3] },
      { text: 'b', indexes: [2, 5] },
      { text: 'c', indexes: [4] },
    ]);
  });
});
