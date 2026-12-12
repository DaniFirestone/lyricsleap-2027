
/**
 * Centralized analytics tracking for Google Tag Manager.
 * This library formats and pushes events to the dataLayer.
 */

// Ensure the global dataLayer array exists.
declare global {
  interface Window {
    dataLayer: any[];
  }
}

/**
 * Pushes an event to the dataLayer.
 * GTM will be responsible for listening to these events and forwarding them.
 *
 * @param eventName - The name of the event (e.g., 'page_view', 'feature_used').
 * @param params - A flat object of key-value pairs with additional event data.
 */
const trackEvent = (eventName: string, params: Record<string, unknown> = {}) => {
  if (typeof window === 'undefined' || !Array.isArray(window.dataLayer)) {
    return;
  }
  window.dataLayer.push({
    event: eventName,
    ...params,
  });
};


/**
 * A collection of specific, strongly-typed tracking functions for the LyricsLeap app.
 * Using these helpers ensures consistency in event names and parameters.
 */
export const analytics = {
  /**
   * Tracks when a song/text is loaded into the main view.
   * @param title - The title of the content.
   * @param artist - The artist of the content.
   * @param language - The language of the content.
   * @param contentType - How the content was loaded ('sample', 'paste', 'upload').
   */
  songLoaded: (title: string, artist: string, language: string, contentType: 'sample' | 'paste' | 'upload') => {
    trackEvent('song_loaded', {
      song_title: title || 'Unknown',
      artist: artist || 'Unknown',
      language: language,
      content_type: contentType,
    });
  },

  /**
   * Tracks usage of a specific interactive feature.
   * @param featureName - The name of the feature being used.
   * @param details - Additional context about the feature usage.
   */
  featureUsed: (featureName: string, details: Record<string, unknown> = {}) => {
    trackEvent('feature_used', {
      feature_name: featureName,
      ...details,
    });
  },

  /**
   * Tracks the estimated cost of an AI operation.
   * @param operation - A unique name for the AI operation.
   * @param estimatedCost - The estimated cost in USD.
   * @param details - Context, like number of words, lines, etc.
   */
  aiCost: (operation: string, estimatedCost: number, details: Record<string, unknown> = {}) => {
    trackEvent('ai_cost', {
      operation,
      estimated_cost_usd: estimatedCost,
      ...details,
    });
  },

  /**
   * Tracks when a user initiates a print action.
   * @param printType - What is being printed ('lyrics', 'flashcards').
   * @param songTitle - The title of the associated content.
   * @param extraData - Any additional relevant data, like flashcard count.
   */
  printAction: (printType: 'lyrics' | 'flashcards', songTitle: string, extraData: Record<string, unknown> = {}) => {
    trackEvent('print_action', {
      print_type: printType,
      song_title: songTitle,
      ...extraData,
    });
  },
};
