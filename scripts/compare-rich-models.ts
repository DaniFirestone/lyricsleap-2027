// Compares models on the two "rich" flows (word deep dive, grammar notes):
// speed, cost, failures, and every answer saved for a side-by-side read.
//
// List the cases only (free, no API calls):
//   npx vite-node --config vitest.config.ts scripts/compare-rich-models.ts -- --check
// Run it (about $2; needs ANTHROPIC_API_KEY):
//   npx vite-node --config vitest.config.ts scripts/compare-rich-models.ts
//
// Calls the flows directly (no Firestore cache), so every run is fresh.
import { mkdirSync, writeFileSync } from 'fs';
import type { ModelOverrides } from '@/ai/client';
import { detectGrammarPatterns } from '@/ai/flows/detect-grammar-patterns-flow';
import { getWordDeepDive } from '@/ai/flows/get-word-deep-dive-flow';
import { trackUsage, type CallUsage } from '@/ai/usage';
import { LINE_CASES, WORD_CASES } from './eval/rich-tier-cases';

const VARIANTS: { name: string; overrides: ModelOverrides }[] = [
  { name: 'sonnet-4-6', overrides: { model: 'claude-sonnet-4-6' } },
  { name: 'sonnet-5-6 low', overrides: { model: 'claude-sonnet-5-6', effort: 'low' } },
  { name: 'sonnet-5-6 medium', overrides: { model: 'claude-sonnet-5-6', effort: 'medium' } },
];
/** Stop starting new calls past this, whatever happens. */
const MAX_COST_USD = 3;
const CONCURRENCY = 3;

interface Job {
  flow: 'deepDive' | 'grammar';
  label: string;
  run: (o: ModelOverrides) => Promise<unknown>;
}
const jobs: Job[] = [
  ...WORD_CASES.map((c): Job => ({ flow: 'deepDive', label: `${c.term} | ${c.context}`, run: (o) => getWordDeepDive(c, o) })),
  ...LINE_CASES.map((c): Job => ({ flow: 'grammar', label: c.text, run: (o) => detectGrammarPatterns(c, o) })),
];

console.log(`${WORD_CASES.length} words, ${LINE_CASES.length} lines, ${VARIANTS.length} variants = ${jobs.length * VARIANTS.length} calls`);
if (process.argv.includes('--check')) {
  jobs.forEach((j) => console.log(`${j.flow.padEnd(9)} ${j.label}`));
  process.exit(0);
}

interface Row { variant: string; flow: string; label: string; output?: unknown; error?: string; seconds: number; usage?: CallUsage }
const rows: Row[] = [];
let spent = 0;
let skipped = 0;

// Variants take turns on each case, so a slow spell at the API hits all of them alike.
const queue = jobs.flatMap((job) => VARIANTS.map((variant) => ({ job, variant })));
async function worker() {
  for (let next = queue.shift(); next; next = queue.shift()) {
    if (spent >= MAX_COST_USD) { skipped++; continue; }
    const { job, variant } = next;
    const started = Date.now();
    // Usage is recorded before a failure is thrown, so catch inside to keep the cost of failed calls.
    const { result, usage } = await trackUsage(async () => {
      try {
        return { output: await job.run(variant.overrides) };
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
      }
    });
    spent += usage[0]?.costUsd ?? 0;
    rows.push({ variant: variant.name, flow: job.flow, label: job.label, ...result, seconds: (Date.now() - started) / 1000, usage: usage[0] });
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const at = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))] ?? NaN;

console.log('\nflow      variant             ok     median   slowest  out tokens  cost/call');
for (const flow of ['deepDive', 'grammar']) {
  for (const { name } of VARIANTS) {
    const all = rows.filter((r) => r.flow === flow && r.variant === name);
    const ok = all.filter((r) => !r.error);
    const seconds = ok.map((r) => r.seconds);
    console.log(
      `${flow.padEnd(10)}${name.padEnd(20)}${`${ok.length}/${all.length}`.padEnd(7)}${`${at(seconds, 0.5).toFixed(1)} s`.padEnd(9)}` +
        `${Math.max(...seconds).toFixed(1).padStart(5)} s  ${mean(ok.map((r) => r.usage?.outputTokens ?? 0)).toFixed(0).padStart(10)}  $${mean(all.map((r) => r.usage?.costUsd ?? 0)).toFixed(4)}`,
    );
  }
}
rows.filter((r) => r.error).forEach((r) => console.log(`FAILED ${r.variant} ${r.flow} "${r.label}": ${r.error}`));
console.log(`\nTotal $${spent.toFixed(2)}${skipped ? `, ${skipped} calls skipped at the $${MAX_COST_USD} cap` : ''}`);

mkdirSync('eval-results', { recursive: true });
const file = `eval-results/rich-models-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
writeFileSync(file, JSON.stringify(rows, null, 2));
console.log(`All answers: ${file}`);
