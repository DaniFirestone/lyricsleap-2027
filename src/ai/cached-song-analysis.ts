/**
 * Server-only: the cached song analysis, shared by the reading view's server
 * action and the song library (which keeps its songs' answers for good).
 */
import { analyzeSongChunk } from '@/ai/flows/analyze-song-chunk-flow';
import { CACHE_TTL, withCache } from '@/lib/ai-cache';

// Bump the version suffix whenever the analysis prompt or schema changes, so
// answers cached under the old shape are not served. Library songs then use
// the normal TTL until `preparedVersion` is reset to 0 and their translations
// are saved again from /admin/songs.
export const SONG_ANALYSIS_CACHE_NAME = 'songAnalysis-v3';

export const cachedAnalyzeSongChunk = withCache(SONG_ANALYSIS_CACHE_NAME, CACHE_TTL.songAnalysis, (input: Parameters<typeof analyzeSongChunk>[0]) =>
  analyzeSongChunk(input),
);
