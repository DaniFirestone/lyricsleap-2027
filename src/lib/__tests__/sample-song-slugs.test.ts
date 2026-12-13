import { describe, it, expect } from 'vitest';
import { SAMPLE_SONGS_BY_LANGUAGE, SAMPLE_SONGS_BY_SLUG, getSampleSongByLyrics, getSampleSongSlugByLyrics } from '@/lib/sample-song-slugs';

describe('sample song list', () => {
  it('groups every song by language exactly once', () => {
    const grouped = Object.values(SAMPLE_SONGS_BY_LANGUAGE).flat();
    expect(grouped).toHaveLength(Object.keys(SAMPLE_SONGS_BY_SLUG).length);
    for (const [lang, songs] of Object.entries(SAMPLE_SONGS_BY_LANGUAGE)) {
      expect(songs.every(s => s.language === lang)).toBe(true);
    }
  });

  it('finds a song and its slug by lyrics', () => {
    const [slug, song] = Object.entries(SAMPLE_SONGS_BY_SLUG)[0];
    expect(getSampleSongSlugByLyrics(song.lyrics)).toBe(slug);
    expect(getSampleSongByLyrics(song.lyrics)?.title).toBe(song.title);
    expect(getSampleSongByLyrics('not a song')).toBeNull();
  });
});
