/**
 * Runs song analysis chunks in the background: a few at a time, top of the
 * song first, with a clicked line's chunk moved to the front of the queue.
 * Lines that come back incomplete are re-requested once, on their own.
 *
 * Framework-free so it can be tested with a fake `analyze` function.
 */

import type { AnalyzedLine } from '@/ai/flows/analyze-song-chunk-flow';
import { buildLineAnalysis, type LineAnalysis, type PlannedChunk, type PlannedLine } from '@/lib/song-analysis';

export interface RunnerOptions {
  chunks: PlannedChunk[];
  language: string;
  /** Calls Claude for one chunk. Throw (or reject) on failure. */
  analyze: (chunk: PlannedChunk) => Promise<AnalyzedLine[]>;
  /** Called once per analyzed line. */
  onLine: (line: PlannedLine, analysis: LineAnalysis) => void;
  /** Called when every chunk has finished (analyzed or given up). */
  onDone?: (stats: { analyzed: number; failed: number }) => void;
  concurrency?: number;
  /** Max attempts per chunk (first try included). */
  maxAttempts?: number;
}

interface QueueItem {
  chunk: PlannedChunk;
  attempt: number;
}

export class SongAnalysisRunner {
  private queue: QueueItem[];
  private active = 0;
  private cancelled = false;
  private finished = false;
  private analyzed = new Set<number>();
  private failed = new Set<number>();
  /** lineNumber -> resolvers waiting for that line. */
  private waiters = new Map<number, ((ok: boolean) => void)[]>();
  private lineByIndex = new Map<number, PlannedLine>();
  /** lineNumber -> the chunk it was first planned in (same request = server cache hit). */
  private chunkByLine = new Map<number, PlannedChunk>();
  private readonly concurrency: number;
  private readonly maxAttempts: number;
  private totalLines: number;

  constructor(private readonly opts: RunnerOptions) {
    this.queue = opts.chunks.map((chunk) => ({ chunk, attempt: 1 }));
    this.concurrency = opts.concurrency ?? 3;
    this.maxAttempts = opts.maxAttempts ?? 2;
    this.totalLines = 0;
    for (const chunk of opts.chunks) {
      for (const line of chunk.lines) {
        this.totalLines++;
        for (const i of line.indexes) this.lineByIndex.set(i, line);
        this.chunkByLine.set(line.lineNumber, chunk);
      }
    }
  }

  start(): this {
    this.pump();
    if (this.totalLines === 0) this.finish();
    return this;
  }

  cancel(): void {
    this.cancelled = true;
    this.queue = [];
    for (const list of this.waiters.values()) list.forEach((resolve) => resolve(false));
    this.waiters.clear();
  }

  /** True once the line at this song index has been analyzed. */
  isAnalyzed(lineIndex: number): boolean {
    const line = this.lineByIndex.get(lineIndex);
    return !!line && this.analyzed.has(line.lineNumber);
  }

  /** True if this line will still be (or is being) analyzed. */
  isPending(lineIndex: number): boolean {
    const line = this.lineByIndex.get(lineIndex);
    return !!line && !this.cancelled && !this.analyzed.has(line.lineNumber) && !this.failed.has(line.lineNumber);
  }

  /** Move the chunk holding this line to the front of the queue. */
  prioritize(lineIndex: number): void {
    const line = this.lineByIndex.get(lineIndex);
    if (!line) return;
    const pos = this.queue.findIndex((q) => q.chunk.lines.some((l) => l.lineNumber === line.lineNumber));
    if (pos > 0) {
      const [item] = this.queue.splice(pos, 1);
      this.queue.unshift(item);
    }
    this.pump();
  }

  /**
   * Analyze this line's chunk again, at the front of the queue: for a line
   * that failed, or whose session cache entry expired. The request is the same
   * as the first time, so the server answers it from its shared cache.
   * Returns false if there is nothing to do (unknown line, cancelled, or
   * already queued or running).
   */
  reanalyze(lineIndex: number): boolean {
    const line = this.lineByIndex.get(lineIndex);
    if (!line || this.cancelled || this.isPending(lineIndex)) return false;
    const chunk = this.chunkByLine.get(line.lineNumber)!;
    for (const l of chunk.lines) {
      this.analyzed.delete(l.lineNumber);
      this.failed.delete(l.lineNumber);
    }
    this.queue.unshift({ chunk, attempt: 1 });
    this.pump();
    return true;
  }

  /**
   * Resolves true when the line is analyzed, false if it fails, the runner is
   * cancelled, or `timeoutMs` passes first.
   */
  waitFor(lineIndex: number, timeoutMs: number): Promise<boolean> {
    const line = this.lineByIndex.get(lineIndex);
    if (!line || this.cancelled) return Promise.resolve(false);
    if (this.analyzed.has(line.lineNumber)) return Promise.resolve(true);
    if (this.failed.has(line.lineNumber)) return Promise.resolve(false);
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      const timer = setTimeout(() => done(false), timeoutMs);
      const list = this.waiters.get(line.lineNumber) ?? [];
      list.push(done);
      this.waiters.set(line.lineNumber, list);
    });
  }

  private pump(): void {
    while (!this.cancelled && this.active < this.concurrency && this.queue.length > 0) {
      const item = this.queue.shift()!;
      this.active++;
      void this.run(item).finally(() => {
        this.active--;
        this.pump();
        if (!this.cancelled && this.active === 0 && this.queue.length === 0) this.finish();
      });
    }
  }

  private async run({ chunk, attempt }: QueueItem): Promise<void> {
    let answers: AnalyzedLine[] | null = null;
    try {
      answers = await this.opts.analyze(chunk);
    } catch (err) {
      console.debug(`[song-analysis] chunk ${chunk.id} attempt ${attempt} failed`, err);
    }
    if (this.cancelled) return;

    const byNumber = new Map((answers ?? []).map((a) => [a.lineNumber, a]));
    const missing: PlannedLine[] = [];
    for (const line of chunk.lines) {
      const analysis = buildLineAnalysis(line, byNumber.get(line.lineNumber), this.opts.language, {
        allowPartial: attempt >= this.maxAttempts,
      });
      if (analysis) {
        this.analyzed.add(line.lineNumber);
        this.opts.onLine(line, analysis);
        this.settle(line.lineNumber, true);
      } else {
        missing.push(line);
      }
    }

    if (missing.length === 0) return;
    if (attempt < this.maxAttempts) {
      // Retry only the lines that came back missing or incomplete, ahead of new work.
      this.queue.unshift({ chunk: { id: chunk.id, lines: missing }, attempt: attempt + 1 });
    } else {
      for (const line of missing) {
        this.failed.add(line.lineNumber);
        this.settle(line.lineNumber, false);
      }
    }
  }

  private settle(lineNumber: number, ok: boolean): void {
    const list = this.waiters.get(lineNumber);
    if (!list) return;
    this.waiters.delete(lineNumber);
    list.forEach((resolve) => resolve(ok));
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.opts.onDone?.({ analyzed: this.analyzed.size, failed: this.failed.size });
  }
}
