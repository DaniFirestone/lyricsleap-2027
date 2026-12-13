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

