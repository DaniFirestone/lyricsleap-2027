import {
  SAMPLE_SONG_NUEVAYOL,
  SAMPLE_SONG_TITI,
  SAMPLE_SONG_SAFAERA,
  SAMPLE_SONG_YO_PERREO,
  SAMPLE_SONG_DAKITI,
  SAMPLE_SONG_CALLAITA,
  SAMPLE_SONG_MOSCOW,
  SAMPLE_SONG_MONACO,
  SAMPLE_SONG_DTMF,
  SAMPLE_SONG_BAILE,
  SAMPLE_SONG_VISUR,
  SAMPLE_SONG_SYSTUR,
  SAMPLE_SONG_VAGLASKOGI,
  SAMPLE_SONG_GUNJOU,
} from '@/data/sample-songs';

export interface SampleSongRecord {
  lyrics: string;
  title: string;
  artist: string;
  language: string;
  languages?: string;
}

export const SAMPLE_SONGS_BY_SLUG: Record<string, SampleSongRecord> = {
  'nuevayol': SAMPLE_SONG_NUEVAYOL,
  'titi': SAMPLE_SONG_TITI,
  'safaera': SAMPLE_SONG_SAFAERA,
  'yo-perreo': SAMPLE_SONG_YO_PERREO,
  'dakiti': SAMPLE_SONG_DAKITI,
  'callaita': SAMPLE_SONG_CALLAITA,
  'moscow': SAMPLE_SONG_MOSCOW,
  'monaco': SAMPLE_SONG_MONACO,
  'dtmf': SAMPLE_SONG_DTMF,
  'baile': SAMPLE_SONG_BAILE,
  'visur': SAMPLE_SONG_VISUR,
  'systur': SAMPLE_SONG_SYSTUR,
  'vaglaskogi': SAMPLE_SONG_VAGLASKOGI,
  'gunjou': SAMPLE_SONG_GUNJOU,
};

const SLUG_BY_LYRICS: Map<string, string> = new Map(
  Object.entries(SAMPLE_SONGS_BY_SLUG).map(([slug, song]) => [song.lyrics, slug]),
);

export function getSampleSongSlugByLyrics(lyrics: string): string | null {
  return SLUG_BY_LYRICS.get(lyrics) ?? null;
}
