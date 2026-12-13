/**
 * Custom error classes for LyricsLeap application
 */

export class LyricsLeapError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LyricsLeapError';
  }
}

export class AIServiceError extends LyricsLeapError {
  constructor(message: string, public readonly service: string) {
    super(message);
    this.name = 'AIServiceError';
  }
}

export class NetworkError extends LyricsLeapError {
  constructor(message: string) {
    super(message);
    this.name = 'NetworkError';
  }
}

export class ValidationError extends LyricsLeapError {
  constructor(message: string, public readonly field?: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class CacheError extends LyricsLeapError {
  constructor(message: string) {
    super(message);
    this.name = 'CacheError';
  }
}

/**
 * Format error for user display
 */
export function formatErrorMessage(error: unknown): string {
  if (error instanceof AIServiceError) {
    return `AI service (${error.service}) failed: ${error.message}`;
  }

  if (error instanceof NetworkError) {
    return `Network error: ${error.message}. Please check your connection.`;
  }

  if (error instanceof ValidationError) {
    return error.field
      ? `Validation error in ${error.field}: ${error.message}`
      : `Validation error: ${error.message}`;
  }

  if (error instanceof CacheError) {
    return `Cache error: ${error.message}`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'An unknown error occurred';
}

/**
 * Log error with context for debugging
 */
export function logError(error: unknown, context?: string) {
  const errorMessage = formatErrorMessage(error);
  const contextStr = context ? `[${context}]` : '';

  console.error(`${contextStr} ${errorMessage}`, error);
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof NetworkError) {
    return true;
  }

  if (error instanceof AIServiceError) {
    // Retry on timeout or rate limit errors
    return error.message.toLowerCase().includes('timeout') ||
           error.message.toLowerCase().includes('rate limit');
  }

  return false;
}

/** Claude declined to answer (stop_reason "refusal"). */
export class AIRefusalError extends LyricsLeapError {
  constructor() {
    super('The AI declined to analyze this text.');
    this.name = 'AIRefusalError';
  }
}

/** Claude hit max_tokens before finishing its structured answer. */
export class AITruncatedError extends LyricsLeapError {
  constructor(public readonly maxTokens: number) {
    super(`Claude output truncated — increase maxTokens (currently ${maxTokens})`);
    this.name = 'AITruncatedError';
  }
}

/**
 * Turn any error from an AI call into a short, plain-English message for the UI.
 * Raw API errors (JSON bodies, status codes) never reach the user; the full
 * error is still logged on the server.
 *
 * Status codes are read off the error object (Anthropic SDK errors carry
 * `status`) so this file has no dependency on the SDK.
 */
export function friendlyAIError(error: unknown, what: string): string {
  if (error instanceof AIRefusalError) {
    return `The AI couldn't explain this ${what}. Try another line.`;
  }
  if (error instanceof AITruncatedError) {
    return `That ${what} was too long to finish. Try a shorter selection.`;
  }

  const status = typeof error === 'object' && error !== null && 'status' in error
    ? Number((error as { status?: unknown }).status)
    : undefined;
  const name = error instanceof Error ? error.name : '';

  if (status === 429 || status === 529 || name === 'RateLimitError') {
    return `LyricsLeap is busy right now. Try the ${what} again in a moment.`;
  }
  if (status === 401 || status === 403) {
    return `The AI service isn't set up correctly, so the ${what} can't load. Please let us know.`;
  }
  if (name === 'APIConnectionTimeoutError' || name === 'APIConnectionError') {
    return `Couldn't reach the AI service for the ${what}. Check your connection and try again.`;
  }
  if (status !== undefined && status >= 500) {
    return `The AI service had a hiccup loading the ${what}. Try again in a moment.`;
  }
  return `Something went wrong loading the ${what}. Try again.`;
}
