# Changelog

All notable changes to LyricsLeap will be documented in this file.

## [0.2.0] - 2025-12-02

### UI/UX Refresh
- **Minimalist Design**: Streamlined interface with reduced visual clutter
  - Removed decorative icons from section headers
  - Lightened selection highlights and hover states
  - Simplified word detail popovers with cleaner typography
  - Improved section separation with subtle uppercase headers
- **Enhanced Word Details**: More information displayed upfront in popovers
  - Grammar notes and form explanations now shown immediately
  - "Deep Dive" replaced with subtle "More details →" link
  - Stacked compact word badges with color-coded backgrounds
- **Cleaner Deep Dive Modal**: Minimalistic overlay design
  - Simplified headers without decorative elements
  - Reordered content to prioritize analysis and nuances
  - Examples styled with accent borders instead of bullets

### AI & Architecture
- **Agentic Approach**: Migrated to specialized AI agent architecture
  - Integrated 5 dedicated agents: Translation, Culture, Grammar, Vocabulary, Orchestrator
  - Added appropriateness level detection for cultural terms (formal/casual/vulgar/offensive)
  - Improved prompt engineering for more accurate and structured AI outputs
  - Flexible schema validation to reduce parsing errors
- **Enhanced Claude Code Integration**: Added 8 specialized development agents
  - Domain-specific agents for AI flows, components, and type safety
  - Proactive type checking and optimization agents

## [0.1.0] - Initial Release
- Core interactive text analysis features
- AI-powered translations and cultural context
- Flashcard generation and management
- Sample song content (Despacito, Ojalá)
