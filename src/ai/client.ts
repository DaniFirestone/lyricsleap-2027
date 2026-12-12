import Anthropic from '@anthropic-ai/sdk';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { z } from 'zod';

/**
 * Single entry point for every Claude call in LyricsLeap.
 *
 * - Structured outputs (`output_config.format`) instead of a forced tool call,
 *   so newer Claude models (which reject forced tool_choice) work unchanged.
 * - Optional cached prefix (e.g. the song text) so repeat calls on the same
 *   song reread it at the cache price.
 * - SDK-level retries for 429/5xx/overloaded, typed errors mapped to
 *   plain-language messages via `AIError.userMessage`.
 * - Usage (tokens, latency) reported to an optional hook for audit logging.
 */

const client = new Anthropic({ maxRetries: 3, timeout: 60_000 });

/** Model tiers. Final picks per task come from the eval (see AI layer plan). */
export const MODELS = {
  /** Default today; kept until the eval picks replacements. */
  default: 'claude-sonnet-4-6',
  fast: 'claude-haiku-5-5',
  smart: 'claude-sonnet-5-5',
} as const;

/** @deprecated use MODELS.default */
export const MODEL = MODELS.default;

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

export interface CallClaudeOptions {
  maxTokens?: number;
  model?: string;
  /**
   * Large stable context (e.g. the full song) placed before the per-call
   * prompt and marked for prompt caching.
   */
  cachedContext?: string;
  onUsage?: (usage: ClaudeUsage) => void;
}

let usageHook: ((usage: ClaudeUsage) => void) | undefined;
/** Register a global usage listener (e.g. audit logging). */
export function setUsageHook(hook: (usage: ClaudeUsage) => void): void {
  usageHook = hook;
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

function mapApiError(error: unknown): AIError {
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
  const model = options.model ?? MODELS.default;
  const maxTokens = options.maxTokens ?? 2048;

  const system: Anthropic.TextBlockParam[] = [{ type: 'text', text: systemPrompt }];
  if (options.cachedContext) {
    system.push({ type: 'text', text: options.cachedContext, cache_control: { type: 'ephemeral' } });
  }

  const started = Date.now();
  let response: Anthropic.Message;
  try {
    response = await client.messages.create({
      model,
      max_tokens: maxTokens,
      system,
      output_config: { format: { type: 'json_schema', schema: toOutputSchema(schema as z.ZodTypeAny) } },
      messages: [{ role: 'user', content: userPrompt }],
    });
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
  usageHook?.(usage);

  if (response.stop_reason === 'refusal') {
    throw new AIError('refused', `Claude declined (stop_reason: refusal)`);
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AIError('truncated', `Output truncated at maxTokens=${maxTokens}`);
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
