export interface Release {
  version: string;
  date: string;
  features?: string[];
  improvements?: string[];
  bugFixes?: string[];
}

export const RELEASES: Release[] = [
  {
    version: "2.10.0",
    date: "February 20, 2026",
    features: [
      "Added a dedicated 3rd panel for Word Level analysis (Etymology, Nuances, and Varied Examples)",
      "Implemented persistent AI Audit trail for compliance and quality tracking",
      "New local saving functionality with 'Remember my work' preference toggle",
      "Hash-based shareable links for songs and custom content",
    ],
    improvements: [
      "Optimized AI orchestration with exponential backoff and sequential prefetching to prevent 429 rate limits",
      "Streamlined UI headers and moved session management into Settings to reduce visual noise",
      "Enhanced word interaction system across inline lyrics and sidebar vertical lists",
    ],
  },
  {
    version: "2.9.0",
    date: "February 15, 2026",
    improvements: [
      "Reverted the 2026 style refresh in favor of the previous look and feel",
    ],
  },
  {
    version: "2.8.0",
    date: "January 20, 2026",
    improvements: [
      "Asked Claude Code to give a modernized, 2026 style and implemented the result",
      "General improvement of design, particularly Word Detail Interaction",
      "Implemented event-based communication between components for better separation of concerns",
      "Optimized component rendering and state updates",
      "Enhanced TypeScript type safety across word detail handling",
    ],
    bugFixes: [
      "General bug fixes",
    ],
  },
  {
    version: "2.7.0",
    date: "December 10, 2025",
    features: [
      "Added more sample songs and detection and handling for multi-language in a single song.",
    ],
  },
  {
    version: "2.6.0",
    date: "December 3, 2025",
    features: [
      "Added more sample songs and detection and handling for multi-language in a single song.",
    ],
  },
  {
    version: "2.5.0",
    date: "December 2, 2025",
    improvements: [
      "Minimalist UI refresh with cleaner typography and reduced visual clutter",
      "Enhanced word detail popovers now show grammar notes and form explanations upfront",
      "Streamlined Deep Dive feature with subtle 'More details →' link and minimalistic modal",
      "Improved section separation with color-coded word badges and refined spacing",
      "Migrated to agentic AI architecture with specialized agents for translation, culture, grammar, and vocabulary",
      "Added appropriateness level detection for cultural terms (formal/casual/vulgar/offensive)",
    ],
  },
  {
    version: "2.4.0",
    date: "October 20, 2025",
    features: [
      "Added 'Verb Engine' link for verbs, allowing users to explore conjugations in a new preview tool.",
    ],
    improvements: [
        "The part of speech (verb, noun, etc.) for each word is now displayed in the word detail popover.",
    ],
  },
  {
    version: "2.3.0",
    date: "October 6, 2025",
    improvements: [
      "Cleaned up size of AI response on Word detail.",
      "Other minor UI refinements."
    ],
  },
  {
    version: "2.2.0",
    date: "October 3, 2025",
    features: [
        "Added a confirmation step before restarting to prevent losing flashcards.",
    ],
    improvements: [
        "Updated sample songs for a better experience.",
        "Changed the restart button to a subtler, borderless style."
    ],
  },
  {
    version: "2.1.0",
    date: "October 2, 2025",
    features: [
      "Added 'How It Works' section to the About page to clarify the app's learning philosophy.",
    ],
    improvements: [
      "Improved the general look and feel of UI elements like buttons and cards.",
    ],
  },
  {
    version: "2.0.0",
    date: "October 1, 2025",
    features: [
      "New About page with release notes, feedback form, and contact info",
    ],
    improvements: [
      "Comprehensive refresh and streamlining using Claude Sonnet 4.5",
      "60x faster line re-selection with session caching",
      "Prefetching for adjacent lines during sequential reading",
      "66% reduction in API calls when exploring analyzed content",
      "Tabbed interface for organized information display",
      "Smooth animations and transitions throughout",
      "Keyboard shortcuts for power users (Space, V, F, T)",
      "Debounced navigation to prevent rapid-fire requests",
      "Floating word detail panel with gradient design",
    ],
  },
];
