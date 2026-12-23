import { describe, expect, it } from 'vitest';
import {
  SongInputSchema, SuggestionSchema, changesTranslations, matchKey, toStatus, isSlug, mentionsAnyLine, slugify, tellingLines, toListing, type SongInput,
} from '@/lib/library/library-song';

const song: SongInput = { title: 'Cielito Lindo', artist: 'Quirino Mendoza', language: 'Spanish', lyrics: 'De la Sierra Morena' };

describe('slugify', () => {
  it('drops accents and punctuation', () => {
    expect(slugify('Tití Me Preguntó')).toBe('titi-me-pregunto');
    expect(slugify("  ¿Pa' qué?  ")).toBe('pa-que');
  });
  it('is empty when there are no Latin letters', () => {
    expect(slugify('群青')).toBe('');
  });
  it('always makes a valid slug', () => {
    expect(isSlug(slugify('a'.repeat(59) + ' b c'))).toBe(true);
  });
});

describe('isSlug', () => {
  it('rejects paths and other types', () => {
    for (const bad of ['', 'a/b', '../x', 'A', '-a', 'a'.repeat(81), null, 3, {}]) expect(isSlug(bad)).toBe(false);
  });
});

describe('SongInputSchema', () => {
  it('trims and accepts a song', () => {
    expect(SongInputSchema.parse({ ...song, title: '  Cielito Lindo ' }).title).toBe('Cielito Lindo');
  });
  it('needs every field and a known language', () => {
    expect(SongInputSchema.safeParse({ ...song, lyrics: '  ' }).error?.issues[0].message).toBe('Add the lyrics.');
    expect(SongInputSchema.safeParse({ ...song, language: 'Klingon' }).success).toBe(false);
    expect(SongInputSchema.safeParse({ ...song, lyrics: 'a'.repeat(20001) }).success).toBe(false);
  });
});

describe('SuggestionSchema', () => {
  const s = { ...song, cleared: true, email: '' };
  it('needs lyrics when the song is marked as cleared', () => {
    expect(SuggestionSchema.safeParse({ ...s, lyrics: ' ' }).error?.issues[0].message).toBe('Add the lyrics.');
    expect(SuggestionSchema.safeParse(s).success).toBe(true);
  });
  it('drops lyrics and email when it is not', () => {
    expect(SuggestionSchema.parse({ ...s, cleared: false, email: 'a@example.com' })).toMatchObject({ lyrics: '', email: '' });
  });
  it('rejects a broken email', () => {
    expect(SuggestionSchema.safeParse({ ...s, email: 'nope' }).success).toBe(false);
  });
});

it('matches the same song however it is typed', () => {
  expect(matchKey('Tití Me Preguntó', 'Bad Bunny')).toBe(matchKey(' titi me pregunto? ', 'BAD BUNNY'));
  expect(matchKey('群青', 'YOASOBI')).not.toBe(matchKey('夜に駆ける', 'YOASOBI'));
});

it('reads an unknown status as a draft, never as public', () => {
  expect(toStatus('waiting')).toBe('waiting');
  expect(toStatus('???')).toBe('draft');
});

it('only a new title keeps the saved translations', () => {
  expect(changesTranslations(song, { ...song, title: 'x' })).toBe(false);
  expect(changesTranslations(song, { ...song, artist: 'x' })).toBe(true);
  expect(changesTranslations(song, { ...song, lyrics: 'x' })).toBe(true);
});

it('listings carry no lyrics', () => {
  expect(toListing({ slug: 'x', ...song })).not.toHaveProperty('lyrics');
});

describe('finding a song in the AI log', () => {
  it('uses the longer lines, or all of them when every line is short', () => {
    expect(tellingLines(['Ay, ay, ay, ay', 'De la Sierra Morena, cielito lindo', ''])).toEqual(['De la Sierra Morena, cielito lindo']);
    expect(tellingLines(['Ay, ay', 'Ay, ay'])).toEqual(['Ay, ay']);
  });
  it('looks inside nested input', () => {
    const lines = ['De la Sierra Morena'];
    expect(mentionsAnyLine({ lines: [{ text: 'De la Sierra Morena, cielito' }] }, lines)).toBe(true);
    expect(mentionsAnyLine({ term: 'Morena', n: 3, x: null }, lines)).toBe(false);
  });
});
