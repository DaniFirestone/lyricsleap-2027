// Dev check: sends each flow's output schema to Claude once to confirm structured outputs accept it.
// Run: set -a; . ./.env.local; set +a; npx vite-node --config vitest.config.ts scripts/check-ai-schemas.ts
import { readdirSync } from 'fs';
import { callClaude, MODELS, AIError } from '@/ai/client';
const dir = process.cwd() + '/src/ai/flows';
const files = readdirSync(dir).filter(f => f.endsWith('.ts'));
let total = { in: 0, out: 0 };
for (const f of files) {
  const mod = await import(dir + '/' + f);
  for (const [name, schema] of Object.entries(mod)) {
    if (!name.endsWith('OutputSchema')) continue;
    try {
      await callClaude('You produce tiny example data for schema testing.', 'Return a minimal valid example for a Spanish song line "Baby, ya yo me enteré". Keep arrays to 1 item.', schema as any, { model: MODELS.fast, maxTokens: 1500, onUsage: u => { total.in += u.inputTokens; total.out += u.outputTokens; } });
      console.log('OK  ', name);
    } catch (e) { console.log('FAIL', name, e instanceof AIError ? e.message.slice(0, 300) : e); }
  }
}
console.log('tokens', total);
