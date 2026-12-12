import { describe, expect, it } from 'vitest';
import { splitLines, splitWords } from '@/lib/song-tokenize';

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
