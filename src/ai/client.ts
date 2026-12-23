import Anthropic from '@anthropic-ai/sdk';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { z } from 'zod';
import { recordUsage, estimateCostUsd, type ModelTier } from '@/ai/usage';

/**
 * Single entry point for every Claude call in LyricsLeap.
 *
 * - Structured outputs (`output_config.format`) instead of a forced tool call,
 *   so newer Claude models (which reject forced tool_choice) work unchanged.
 * - Model tiers per flow: `fast` for short structured lookups (thinking off,
 *   short timeout), `rich` for longer explanations.
 * - Optional cached prefix (e.g. the song text) so repeat calls on the same
 *   song reread it at the cache price.
 * - SDK-level retries for 429/5xx/overloaded, typed errors mapped to
 *   plain-language messages via `AIError.userMessage`.
 * - Usage (model, tokens, latency, cost) recorded for the audit log via
 *   `trackUsage` (src/ai/usage.ts), plus an optional per-call hook.
 */

export type { ModelTier };

/** Model tiers. Final picks per task come from the eval (see AI layer plan). */
export const MODELS = {
  /** Longer explanations (cultural context, deep dive, grammar patterns). */
  rich: process.env.AI_MODEL_RICH || 'claude-sonnet-4-6',
  /** Short structured lookups (word details, translation, triage). */
  fast: process.env.AI_MODEL_FAST || 'claude-haiku-5-5',
  /** Candidate for `rich` once the eval confirms it. */
  smart: 'claude-sonnet-5-6',
} as const;

/** @deprecated use MODELS.rich */
export const MODEL = MODELS.rich;

const TIMEOUT_MS: Record<ModelTier, number> = { fast: 30_000, rich: 60_000 };

// Created on first use so importing this module never needs credentials
// (tests, build-time imports).
let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic({ maxRetries: 3, timeout: TIMEOUT_MS.rich });
  return client;
}

export type AIErrorKind =
  | 'rate_limited'
  | 'overloaded'
  | 'refused'
  | 'truncated'
  | 'invalid_output'
  | 'auth'
  | 'bad_request'
  | 'network'
  | 'unknown';

const USER_MESSAGES: Record<AIErrorKind, string> = {
  rate_limited: 'Lots of people are learning right now. Please try again in a moment.',
  overloaded: 'The AI is busy right now. Please try again in a moment.',
  refused: "The AI couldn't help with this line. Try another line or a shorter selection.",
  truncated: 'That answer was too long to finish. Try a shorter selection.',
  invalid_output: 'The AI returned an unexpected answer. Please try again.',
  auth: 'The AI service is not configured correctly. Please let us know.',
  bad_request: "The AI couldn't process this request. Try a different line.",
  network: "Couldn't reach the AI service. Check your connection and try again.",
  unknown: 'Something went wrong. Please try again.',
};

export class AIError extends Error {
  readonly kind: AIErrorKind;
  readonly userMessage: string;
  constructor(kind: AIErrorKind, detail: string, options?: { cause?: unknown }) {
    super(`[${kind}] ${detail}`, options);
    this.name = 'AIError';
    this.kind = kind;
    this.userMessage = USER_MESSAGES[kind];
  }
}

/** Plain-language message for any error thrown by an AI call. */
export function aiErrorMessage(error: unknown): string {
  return error instanceof AIError ? error.userMessage : USER_MESSAGES.unknown;
}

export interface ClaudeUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  latencyMs: number;
}

export type Effort = 'low' | 'medium' | 'high';

/** Per-flow overrides for evals and scripts. */
export type ModelOverrides = Pick<CallClaudeOptions, 'model' | 'effort'>;

export interface CallClaudeOptions {
  /** Model tier. Defaults to 'rich'. */
  tier?: ModelTier;
  maxTokens?: number;
  /** Explicit model id (evals, scripts). Overrides the tier's model. */
  model?: string;
  /** How hard to think, on models that always think. Ignored by the others. Defaults to DEFAULT_EFFORT. */
  effort?: Effort;
  /**
   * Large stable context (e.g. the full song) placed before the per-call
   * prompt and marked for prompt caching.
   */
  cachedContext?: string;
  onUsage?: (usage: ClaudeUsage) => void;
}

const schemaCache = new WeakMap<z.ZodTypeAny, Record<string, unknown>>();

/** Convert a Zod schema to the JSON Schema shape structured outputs accepts. */
export function toOutputSchema(schema: z.ZodTypeAny): Record<string, unknown> {
  const hit = schemaCache.get(schema);
  if (hit) return hit;
  const json = zodToJsonSchema(schema, { $refStrategy: 'none', target: 'jsonSchema7' }) as Record<string, unknown>;
  delete json.$schema;
  delete json.definitions;
  schemaCache.set(schema, json);
  return json;
}

/**
 * Request fields that turn thinking off for a model. Fast lookups are short and
 * structured, so thinking only adds seconds. Each generation spells this
 * differently: Haiku 5.5 thinks by default and takes `disabled`; Sonnet 5.5
 * rejects `disabled` and uses `between_tools`; older models don't think unless
 * asked. Opus 5.5 can't turn thinking off, so it isn't a fast-tier option.
 */
export function thinkingOff(model: string): Partial<Anthropic.MessageCreateParamsNonStreaming> {
  if (model.startsWith('claude-haiku-5')) return { thinking: { type: 'disabled' } };
  if (model.startsWith('claude-sonnet-5-5')) {
    return { thinking: { type: 'between_tools' } } as unknown as Partial<Anthropic.MessageCreateParamsNonStreaming>;
  }
  return {};
}

/** Models whose thinking can't be turned off. Effort sets how much they think. */
export function alwaysThinks(model: string): boolean {
  return /^claude-(sonnet-5-6|opus-5-[56])/.test(model);
}

const DEFAULT_EFFORT: Record<ModelTier, Effort> = { fast: 'low', rich: 'medium' };

/** Thinking counts toward max_tokens, so models that always think get this much on top of the answer. */
const THINKING_HEADROOM = 4096;

export function mapApiError(error: unknown): AIError {
  if (error instanceof AIError) return error;
  if (error instanceof Anthropic.RateLimitError) return new AIError('rate_limited', error.message, { cause: error });
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new AIError('auth', error.message, { cause: error });
  }
  if (error instanceof Anthropic.BadRequestError) return new AIError('bad_request', error.message, { cause: error });
  if (error instanceof Anthropic.InternalServerError) return new AIError('overloaded', error.message, { cause: error });
  if (error instanceof Anthropic.APIConnectionError) return new AIError('network', error.message, { cause: error });
  if (error instanceof Anthropic.APIError) {
    // 529 overloaded and other statuses not covered above
    const kind: AIErrorKind = error.status === 529 ? 'overloaded' : 'unknown';
    return new AIError(kind, error.message, { cause: error });
  }
  return new AIError('unknown', error instanceof Error ? error.message : String(error), { cause: error });
}

/**
 * Ask Claude for a JSON answer matching `schema`.
 * Throws AIError on failure; use `aiErrorMessage(err)` for UI text.
 */
export async function callClaude<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: z.ZodType<T>,
  maxTokensOrOptions: number | CallClaudeOptions = {},
): Promise<T> {
  const options: CallClaudeOptions =
    typeof maxTokensOrOptions === 'number' ? { maxTokens: maxTokensOrOptions } : maxTokensOrOptions;
  const tier: ModelTier = options.tier ?? 'rich';
  const model = options.model ?? MODELS[tier];
  const thinks = alwaysThinks(model);
  const maxTokens = (options.maxTokens ?? 2048) + (thinks ? THINKING_HEADROOM : 0);

  const system: Anthropic.TextBlockParam[] = [{ type: 'text', text: systemPrompt }];
  if (options.cachedContext) {
    system.push({ type: 'text', text: options.cachedContext, cache_control: { type: 'ephemeral' } });
  }

  const started = Date.now();
  let response: Anthropic.Message;
  try {
    response = await getClient().messages.create(
      {
        model,
        max_tokens: maxTokens,
        ...(tier === 'fast' ? thinkingOff(model) : {}),
        system,
        output_config: {
          format: { type: 'json_schema', schema: toOutputSchema(schema as z.ZodTypeAny) },
          ...(thinks ? { effort: options.effort ?? DEFAULT_EFFORT[tier] } : {}),
        },
        messages: [{ role: 'user', content: userPrompt }],
      },
      { timeout: TIMEOUT_MS[tier] },
    );
  } catch (error) {
    throw mapApiError(error);
  }

  const usage: ClaudeUsage = {
    model: response.model,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
    latencyMs: Date.now() - started,
  };
  options.onUsage?.(usage);
  recordUsage({
    model: usage.model,
    tier,
    durationMs: usage.latencyMs,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    cacheReadTokens: usage.cacheReadTokens,
    cacheWriteTokens: usage.cacheWriteTokens,
    costUsd: estimateCostUsd(model, usage),
  });

  if (response.stop_reason === 'refusal') {
    throw new AIError('refused', `Claude declined (stop_reason: refusal)`);
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AIError('truncated', `Output truncated at maxTokens=${maxTokens}`);
  }
  // New with the 5.6 models: a 200 whose JSON never matched the schema and may be cut off.
  if ((response.stop_reason as string) === 'schema_enforcement_failed') {
    throw new AIError('invalid_output', 'Claude could not match the schema (stop_reason: schema_enforcement_failed)');
  }

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new AIError('invalid_output', 'Response was not valid JSON', { cause: error });
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new AIError('invalid_output', parsed.error.message, { cause: parsed.error });
  }
  return parsed.data;
}
