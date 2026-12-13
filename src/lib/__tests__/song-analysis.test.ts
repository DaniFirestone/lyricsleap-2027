import { describe, it, expect, vi } from 'vitest';
import { planSongAnalysis, buildLineAnalysis, chunkRequest, tableWordDetails } from '@/lib/song-analysis';
import { SongAnalysisRunner } from '@/lib/song-analysis-runner';
import type { AnalyzedLine } from '@/ai/flows/analyze-song-chunk-flow';
import { AnalyzeSongChunkOutputSchema } from '@/ai/flows/analyze-song-chunk-flow';
import { toOutputSchema } from '@/ai/client';

const SONG = [
  'Baby, la vida es un ciclo',
  '',
  'Dime si tú quieres',
  'Baby, la vida es un ciclo',
  'Vo’a llegar pa’ la playa',
];

/** Answer every term of a planned line, like Claude would. */
function answerFor(line: { lineNumber: number; terms: string[] }, overrides: Partial<AnalyzedLine> = {}): AnalyzedLine {
  return {
    lineNumber: line.lineNumber,
    translation: `translation ${line.lineNumber}`,
    words: line.terms.map((t, i) => ({ rootWord: 'r', termNumber: i + 1, word: t, translation: `gloss-${t}` })),
    culturalNotes: [],
    ...overrides,
  };
}

describe('planSongAnalysis', () => {
  it('analyzes repeated lines once and remembers every place they appear', () => {
    const chunks = planSongAnalysis(SONG, 'Spanish');
    const lines = chunks.flatMap((c) => c.lines);
    expect(lines.map((l) => l.text)).toEqual([SONG[0], SONG[2], SONG[4]]);
    expect(lines[0].indexes).toEqual([0, 3]);
  });

  it('leaves Spanish function words to the built-in table', () => {
    const [first] = planSongAnalysis(SONG, 'Spanish')[0].lines;
    expect(first.terms).not.toContain('la');
    expect(first.terms).not.toContain('un');
    expect(first.terms).toEqual(expect.arrayContaining(['Baby', 'vida', 'ciclo']));
  });

  it('asks about every word for other languages', () => {
    const [first] = planSongAnalysis(['la vie est belle'], 'French')[0].lines;
    expect(first.terms).toEqual(['la', 'vie', 'est', 'belle']);
  });

  it('keeps slang apostrophes inside terms', () => {
    const last = planSongAnalysis(SONG, 'Spanish')[0].lines[2];
    expect(last.terms).toContain('Vo’a');
  });

  it('splits into chunks of the given size with stable line numbers', () => {
    const many = Array.from({ length: 20 }, (_, i) => `línea número ${i}`);
    const chunks = planSongAnalysis(many, 'Spanish', 8);
    expect(chunks.map((c) => c.lines.length)).toEqual([3, 8, 8, 1]);
    expect(chunks[2].lines[0].lineNumber).toBe(12);
  });

  it('builds a request that refers to lines by number', () => {
    const [chunk] = planSongAnalysis(SONG, 'Spanish');
    const req = chunkRequest(chunk, { language: 'Spanish', artist: 'X' });
    expect(req.lines[0]).toEqual({ lineNumber: 1, text: SONG[0], terms: chunk.lines[0].terms });
  });
});

describe('buildLineAnalysis', () => {
  const [line] = planSongAnalysis(SONG, 'Spanish')[0].lines;

  it('merges Claude glosses with table words in line order', () => {
    const result = buildLineAnalysis(line, answerFor(line), 'Spanish')!;
    expect(result.translation).toBe('translation 1');
    expect(result.wordDetails.map((d) => d.word)).toEqual(['Baby', 'la', 'vida', 'es', 'un', 'ciclo'].filter(
      (w) => line.terms.includes(w) || tableWordDetails(w, 'Spanish'),
    ));
    expect(result.wordDetails.find((d) => d.word === 'la')?.translation).toBe('the');
    expect(result.explanation).toEqual({ explanations: [] });
  });

  it('returns null when a term is missing so the line is retried', () => {
    const partial = answerFor(line);
    partial.words = partial.words.slice(1);
    expect(buildLineAnalysis(line, partial, 'Spanish')).toBeNull();
    expect(buildLineAnalysis(line, undefined, 'Spanish')).toBeNull();
    expect(buildLineAnalysis(line, answerFor(line, { translation: ' ' }), 'Spanish')).toBeNull();
  });
});

describe('AnalyzeSongChunkOutputSchema', () => {
  it('converts to a JSON schema without refs', () => {
    const json = JSON.stringify(toOutputSchema(AnalyzeSongChunkOutputSchema));
    expect(json).not.toContain('$ref');
    expect(json).toContain('termNumber');
  });
});

describe('SongAnalysisRunner', () => {
  const chunksOf = (n: number) => planSongAnalysis(Array.from({ length: n }, (_, i) => `palabra${i} bonita`), 'Spanish', 2);

  it('analyzes every chunk and reports each line once', async () => {
    const chunks = chunksOf(5);
    const onLine = vi.fn();
    const done = new Promise<{ analyzed: number; failed: number }>((resolve) => {
      new SongAnalysisRunner({
        chunks, language: 'Spanish', onLine, onDone: resolve,
        analyze: async (c) => c.lines.map((l) => answerFor(l)),
      }).start();
    });
    expect(await done).toEqual({ analyzed: 5, failed: 0 });
    expect(onLine).toHaveBeenCalledTimes(5);
  });

  it('retries only the incomplete lines, then keeps what came back', async () => {
    const chunks = chunksOf(2);
    const analyze = vi.fn(async (c: (typeof chunks)[number]) =>
      c.lines.map((l) => (l.lineNumber === 2 ? answerFor(l, { words: [] }) : answerFor(l))),
    );
    const done = new Promise<{ analyzed: number; failed: number }>((resolve) => {
      new SongAnalysisRunner({ chunks, language: 'Spanish', onLine: () => {}, onDone: resolve, analyze }).start();
    });
    expect(await done).toEqual({ analyzed: 2, failed: 0 });
    expect(analyze).toHaveBeenCalledTimes(2);
    expect(analyze.mock.calls[1][0].lines.map((l) => l.lineNumber)).toEqual([2]);
  });

  it('gives up on a line with no translation after the retry', async () => {
    const chunks = chunksOf(2);
    const analyze = vi.fn(async (c: (typeof chunks)[number]) =>
      c.lines.map((l) => (l.lineNumber === 2 ? answerFor(l, { translation: '' }) : answerFor(l))),
    );
    const done = new Promise<{ analyzed: number; failed: number }>((resolve) => {
      new SongAnalysisRunner({ chunks, language: 'Spanish', onLine: () => {}, onDone: resolve, analyze }).start();
    });
    expect(await done).toEqual({ analyzed: 1, failed: 1 });
  });

  it('reanalyze re-sends the original chunk for an analyzed or failed line', async () => {
    const chunks = chunksOf(4);
    const analyze = vi.fn(async (c: (typeof chunks)[number]) => c.lines.map((l) => answerFor(l)));
    const runner = new SongAnalysisRunner({ chunks, language: 'Spanish', onLine: () => {}, analyze }).start();
    expect(runner.reanalyze(0)).toBe(false); // still queued: nothing to do
    expect(await runner.waitFor(2, 1000)).toBe(true);
    analyze.mockClear();
    expect(runner.reanalyze(2)).toBe(true);
    expect(runner.isPending(2)).toBe(true);
    expect(await runner.waitFor(2, 1000)).toBe(true);
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(analyze.mock.calls[0][0]).toBe(chunks[1]);
  });

  it('retries a chunk whose call failed', async () => {
    const chunks = chunksOf(2);
    let calls = 0;
    const done = new Promise<{ analyzed: number; failed: number }>((resolve) => {
      new SongAnalysisRunner({
        chunks, language: 'Spanish', onLine: () => {}, onDone: resolve,
        analyze: async (c) => { if (calls++ === 0) throw new Error('busy'); return c.lines.map((l) => answerFor(l)); },
      }).start();
    });
    expect(await done).toEqual({ analyzed: 2, failed: 0 });
  });

  it('moves a clicked line’s chunk to the front and lets callers wait for it', async () => {
    const chunks = chunksOf(8); // 4 chunks of 2 lines
    const order: number[] = [];
    const runner = new SongAnalysisRunner({
      chunks, language: 'Spanish', onLine: () => {}, concurrency: 1,
      analyze: async (c) => { order.push(c.id); return c.lines.map((l) => answerFor(l)); },
    });
    runner.prioritize(7); // line index 7 is in the last chunk
    runner.start();
    expect(await runner.waitFor(7, 1000)).toBe(true);
    expect(order[0]).toBe(3);
    expect(runner.isAnalyzed(7)).toBe(true);
  });

  it('waitFor resolves false on cancel', async () => {
    const runner = new SongAnalysisRunner({
      chunks: chunksOf(2), language: 'Spanish', onLine: () => {},
      analyze: () => new Promise(() => {}),
    }).start();
    const waiting = runner.waitFor(0, 5000);
    runner.cancel();
    expect(await waiting).toBe(false);
  });
});

describe('buildLineAnalysis matching', () => {
  const line = planSongAnalysis(["Si no te has venío, yo te vo'a esperar"], 'Spanish')[0].lines[0];

  it('matches details by the echoed word even when term numbers are shifted', () => {
    // Claude numbered every word in the line instead of the terms list.
    const answer: AnalyzedLine = {
      lineNumber: 1,
      translation: "If you haven't come, I'll wait for you",
      words: line.terms.map((t, i) => ({ rootWord: 'r', termNumber: i + 3, word: t, translation: `gloss-${t}` })),
      culturalNotes: [],
    };
    const result = buildLineAnalysis(line, answer, 'Spanish')!;
    expect(result).not.toBeNull();
    expect(result.wordDetails.find((d) => d.word === 'venío')?.translation).toBe('gloss-venío');
    expect(result.wordDetails.find((d) => d.word === "vo'a")?.translation).toBe("gloss-vo'a");
  });

  it('accepts echoes that differ only in accents or apostrophe style', () => {
    const answer: AnalyzedLine = {
      lineNumber: 1,
      translation: 'x',
      words: line.terms.map((t, i) => ({
        rootWord: 'r',
        termNumber: i + 1,
        word: t.replace('í', 'i').replace("'", '’'),
        translation: `gloss-${i}`,
      })),
      culturalNotes: [],
    };
    expect(buildLineAnalysis(line, answer, 'Spanish')).not.toBeNull();
  });
});

describe('first chunk size', () => {
  it('keeps the first chunk small so the top of the song is ready first', () => {
    const many = Array.from({ length: 20 }, (_, i) => `línea número ${i}`);
    expect(planSongAnalysis(many, 'Spanish').map((c) => c.lines.length)).toEqual([3, 8, 8, 1]);
  });
});

describe('accented look-alike words in one line', () => {
  const line = planSongAnalysis(['Y dime qué quieres beber, es que tú eres mi bebé'], 'Spanish')[0].lines[0];

  it('keeps qué and que apart when both are terms', () => {
    const answer: AnalyzedLine = {
      lineNumber: 1, translation: 'x', culturalNotes: [],
      words: line.terms.map((t, i) => ({ rootWord: 'r', termNumber: i + 1, word: t, translation: `gloss-${t}` })),
    };
    const result = buildLineAnalysis(line, answer, 'Spanish');
    expect(result).not.toBeNull();
    for (const t of line.terms) {
      expect(result!.wordDetails.find((d) => d.word === t)?.translation).toBe(`gloss-${t}`);
    }
  });

  it('keeps a partial line on the last attempt', () => {
    const answer: AnalyzedLine = {
      lineNumber: 1, translation: 'x', culturalNotes: [],
      words: [{ rootWord: 'r', termNumber: 1, word: line.terms[0], translation: 'g' }],
    };
    expect(buildLineAnalysis(line, answer, 'Spanish')).toBeNull();
    expect(buildLineAnalysis(line, answer, 'Spanish', { allowPartial: true })?.wordDetails.length).toBeGreaterThan(0);
  });
});

describe('slang spellings filled by code', () => {
  it('adds standardForm when Claude leaves it out, and keeps Claude’s when given', () => {
    const line = planSongAnalysis(["Ahí, donde no has llegao, sabes que yo te llevaré"], 'Spanish')[0].lines[0];
    const answer: AnalyzedLine = {
      lineNumber: 1, translation: 'x', culturalNotes: [],
      words: line.terms.map((t, i) => ({ rootWord: 'r', termNumber: i + 1, word: t, translation: 'g', partOfSpeech: 'verb' })),
    };
    const result = buildLineAnalysis(line, answer, 'Spanish')!;
    expect(result.wordDetails.find((d) => d.word === 'llegao')?.standardForm).toBe('llegado');
    expect(result.wordDetails.find((d) => d.word === 'sabes')?.standardForm).toBeUndefined();
  });
});
