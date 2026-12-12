/**
 * Centralized error handling utilities
 */

import { formatErrorMessage, logError, isRetryableError, AIServiceError } from './errors';

type ToastFunction = (props: {
  title?: string;
  description?: string;
  variant?: 'default' | 'destructive';
}) => void;

export interface ErrorHandlerOptions {
  toast: ToastFunction;
  context?: string;
  showToast?: boolean;
  retryFn?: () => Promise<void>;
  maxRetries?: number;
}

/**
 * Handle application errors with consistent UI feedback and logging
 */
export async function handleError(
  error: unknown,
  options: ErrorHandlerOptions
): Promise<void> {
  const { toast, context, showToast = true, retryFn, maxRetries = 1 } = options;

  // Log the error
  logError(error, context);

  // Check if we should retry
  if (retryFn && isRetryableError(error) && maxRetries > 0) {
    try {
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1s before retry
      await retryFn();
      return; // Success on retry
    } catch (retryError) {
      // Recursive retry with decreased count
      return handleError(retryError, {
        ...options,
        maxRetries: maxRetries - 1
      });
    }
  }

  // Show toast notification if enabled
  if (showToast) {
    const errorMessage = formatErrorMessage(error);
    toast({
      title: "Error",
      description: errorMessage,
      variant: "destructive",
    });
  }
}

/**
 * Wrap async AI calls with consistent error handling
 */
export async function withErrorHandling<T>(
  fn: () => Promise<T>,
  options: ErrorHandlerOptions
): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    await handleError(error, options);
    return null;
  }
}

/**
 * Create a safe wrapper for AI service calls
 */
export function createAIServiceWrapper(serviceName: string) {
  return async function<T>(
    fn: () => Promise<T>,
    toast: ErrorHandlerOptions['toast']
  ): Promise<T | { error: string }> {
    try {
      return await fn();
    } catch (error) {
      const aiError = new AIServiceError(
        error instanceof Error ? error.message : 'Unknown error',
        serviceName
      );

      await handleError(aiError, {
        toast,
        context: serviceName,
        showToast: true,
      });

      return { error: formatErrorMessage(aiError) };
    }
  };
}
