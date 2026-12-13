import Anthropic from '@anthropic-ai/sdk';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { z } from 'zod';
import { AIRefusalError, AITruncatedError } from '@/lib/errors';
import { recordUsage, estimateCostUsd, type ModelTier } from '@/ai/usage';

/**
 * Model tiers.
 * - fast: short, structured lookups (word details, line translation, triage).
 *   Latency matters most here, so thinking is turned off.
 * - rich: longer explanations (cultural context, deep dive, grammar patterns).
 *
 * Both can be overridden with env vars (AI_MODEL_FAST / AI_MODEL_RICH) so a
 * model change or rollback needs no code change.
 */
export type { ModelTier };

export const MODELS: Record<ModelTier, string> = {
  fast: process.env.AI_MODEL_FAST || 'claude-haiku-5-5',
  rich: process.env.AI_MODEL_RICH || 'claude-sonnet-4-6',
};

/** Kept for callers that only need "the" model name (e.g. audit labels). */
export const MODEL = MODELS.rich;

const REQUEST_TIMEOUT_MS: Record<ModelTier, number> = {
  fast: 30_000,
  rich: 60_000,
};

// Created on first use so importing this module never needs credentials
// (tests, build-time imports). The SDK retries 429/5xx/timeouts itself.
let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic({ maxRetries: 2 });
  return client;
}

export interface CallOptions {
  /** Which model tier to use. Defaults to 'rich'. */
  tier?: ModelTier;
  maxTokens?: number;
}

/** Build the tool input schema Claude fills in. Exported for tests. */
export function toToolInputSchema(schema: z.ZodTypeAny): Anthropic.Tool['input_schema'] {
  const jsonSchema = zodToJsonSchema(schema, { $refStrategy: 'none' });
  // Remove $schema meta key — Anthropic rejects it
  const { $schema: _omit, ...inputSchema } = jsonSchema as Record<string, unknown>;
  return inputSchema as Anthropic.Tool['input_schema'];
}

export async function callClaude<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: z.ZodType<T>,
  options: number | CallOptions = {},
): Promise<T> {
  const opts: CallOptions = typeof options === 'number' ? { maxTokens: options } : options;
  const tier = opts.tier ?? 'rich';
  const model = MODELS[tier];
  const maxTokens = opts.maxTokens ?? 2048;

  const started = Date.now();
  const response = await getClient().messages.create(
    {
      model,
      max_tokens: maxTokens,
      // Fast lookups skip thinking: it adds seconds and these answers are
      // short and structured. Forced tool use also requires it off.
      ...(tier === 'fast' ? { thinking: { type: 'disabled' as const } } : {}),
      system: [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }],
      tools: [
        {
          name: 'structured_output',
          description: 'Return the structured result.',
          input_schema: toToolInputSchema(schema),
        },
      ],
      tool_choice: { type: 'tool', name: 'structured_output' },
      messages: [{ role: 'user', content: userPrompt }],
    },
    { timeout: REQUEST_TIMEOUT_MS[tier] },
  );

  const u = response.usage;
  const tokens = {
    inputTokens: u.input_tokens ?? 0,
    outputTokens: u.output_tokens ?? 0,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
  };
  recordUsage({
    model,
    tier,
    durationMs: Date.now() - started,
    ...tokens,
    costUsd: estimateCostUsd(model, tokens),
  });

  if (response.stop_reason === 'refusal') {
    throw new AIRefusalError();
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AITruncatedError(maxTokens);
  }

  const toolUse = response.content.find((b) => b.type === 'tool_use');
  if (!toolUse || toolUse.type !== 'tool_use') {
    throw new Error(`Claude returned no tool_use block (stop_reason: ${response.stop_reason})`);
  }

  return schema.parse(toolUse.input) as T;
}
