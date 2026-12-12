# SKILL.md & Sub-Agents Integration Plan for LyricsLeap

## Context Analysis
**Current State:**
- LyricsLeap has 8 AI flows (translation, cultural context, word details, flashcards, vocabulary, multilingual)
- There's evidence of a planned agent architecture (test files exist but `src/ai/agents/` directory is missing)
- All AI operations currently use single Genkit flows with Gemini 2.0 Flash
- No progressive context disclosure or specialized agent roles

**2026 SKILL.md Concept:**
- Progressive disclosure: 3-tier loading (name+description → full SKILL.md → resources/scripts)
- Skills are procedural knowledge modules that agents load on-demand
- Sub-agents isolate context for specialized tasks (translation, culture, grammar, vocabulary)
- Skills augment existing agents; sub-agents handle complex orchestration

## Implementation Plan

### Phase 1: Create SKILL.md Infrastructure (2-3 hours)

**1.1 Directory Structure**
```
src/ai/skills/
├── translation-specialist/
│   ├── SKILL.md              # Translation expert skill
│   └── dialect-notes.json    # Regional variations reference
├── puerto-rican-culture/
│   ├── SKILL.md              # Puerto Rican cultural context specialist
│   └── slang-database.json   # Curated slang/idioms
├── spanish-grammar/
│   ├── SKILL.md              # Grammar & morphology specialist
│   └── conjugation-rules.json
└── vocabulary-curator/
    ├── SKILL.md              # Vocabulary importance & theming
    └── frequency-data.json
```

**1.2 SKILL.md Format** (Example for Puerto Rican Culture Specialist)
```markdown
| name | description |
| puerto-rican-culture-specialist | Expert in Puerto Rican Spanish slang, reggaeton culture, appropriateness levels, and regional expressions |

# Puerto Rican Culture Specialist

## When to Activate
- Analyzing Puerto Rican Spanish text
- Identifying slang, idioms, regional expressions
- Determining appropriateness levels (formal/casual/vulgar/offensive)
- Providing cultural context for reggaeton/urban music lyrics

## Core Expertise
1. **Regional Slang Detection**: Identify PR-specific terms vs. general Spanish
2. **Appropriateness Classification**: Assess formality levels with cultural sensitivity
3. **Usage Context**: Explain when/where terms are socially appropriate
4. **Musical Culture**: Deep knowledge of reggaeton, trap, dembow terminology

## Instructions
[Detailed procedural knowledge about how to analyze cultural terms, appropriateness guidelines, example formats, etc.]

## References
- slang-database.json: Curated list of 500+ PR slang terms with examples
- Cultural context guidelines for urban music
```

### Phase 2: Build Sub-Agent Architecture (4-5 hours)

**2.1 Create Agent Orchestrator** (`src/ai/agents/orchestrator.ts`)
- Loads SKILL.md files on-demand (Tier 2 loading)
- Coordinates specialized sub-agents based on query type
- Implements progressive disclosure pattern
- Deduplicates responses from multiple agents

**2.2 Implement 4 Specialized Sub-Agents**
- `translation-agent.ts`: Delegates to Gemini with translation-specialist skill
- `culture-agent.ts`: Uses puerto-rican-culture skill, returns appropriateness levels
- `grammar-agent.ts`: Uses spanish-grammar skill, provides comparative analysis
- `vocabulary-agent.ts`: Uses vocabulary-curator skill, categorizes by importance/theme

**2.3 Agent Communication Pattern**
```typescript
// Tier 1: Lightweight skill discovery
const availableSkills = listSkills(); // name + description only (~50 tokens each)

// Tier 2: Load full SKILL.md when triggered
const culturalSkill = await loadSkill('puerto-rican-culture-specialist'); // ~2000 tokens

// Tier 3: Load references if needed
const slangDB = await loadReference('slang-database.json'); // ~5000 tokens
```

### Phase 3: Integrate with Existing Flows (3-4 hours)

**3.1 Smart Analysis Mode Toggle**
- Add `useSmartAnalysis` state to main page
- Create UI toggle: "Standard Mode" vs "Smart Multi-Agent Mode"
- When Smart Mode enabled, route to orchestrator instead of individual flows

**3.2 Backward Compatibility**
- Keep existing flows as fallback
- Smart mode is opt-in enhancement
- Users can compare Standard vs Smart results

**3.3 Cultural Context Enhancement**
- Replace `cultural-context-explanation.ts` flow with culture-agent when Smart Mode on
- Automatically adds appropriateness badges (infrastructure already exists per AGENT_INTEGRATION_PROGRESS.md)
- Shows regional context (Puerto Rico focus if detected)

### Phase 4: Progressive Disclosure UI (2-3 hours)

**4.1 Agent Status Indicator Component**
```tsx
<AgentStatusIndicator>
  ✓ Translation (puerto-rican-dialect skill loaded)
  ⏳ Culture (analyzing slang...)
  ✓ Grammar (comparative analysis complete)
</AgentStatusIndicator>
```

**4.2 Skill Loading Feedback**
- Show which skills are loaded for transparency
- "Loaded: Puerto Rican Culture Specialist (+500 slang terms)"
- Educational for users to understand why results are better

### Phase 5: Optimize for Puerto Rican Spanish (2 hours)

**5.1 Enhanced Puerto Rican Culture Skill**
- Curate slang database from sample songs (NUEVAYoL, Tití Me Preguntó, Safaera, etc.)
- Add appropriateness classifications for reggaeton terminology
- Include regional variations (PR vs. Dominican vs. Cuban Spanish)

**5.2 Translation Specialist for Reggaeton**
- Train on untranslatable wordplay examples
- Provide cultural notes for puns/double meanings
- Preserve line break structure for lyrics

## Benefits Over Current Architecture

**1. Context Efficiency**
- Current: Every AI call sends full prompt instructions (~500 tokens overhead)
- With SKILL.md: Load skills once, reuse across calls (Tier 1 = 50 tokens)
- Estimated token savings: 40-60% for repeated operations

**2. Specialized Expertise**
- Current: Generic prompts try to do everything
- With Skills: Domain-specific knowledge per agent (e.g., Puerto Rican vs. Mexican slang)
- Better accuracy for regional dialects

**3. Progressive Enhancement**
- Load heavy resources (slang databases, conjugation tables) only when needed
- Tier 3 references stay server-side, not in every prompt

**4. Maintainability**
- Skills are markdown files → easy to update/version
- Reference data (JSON) separate from prompts
- Community could contribute regional SKILL.md files

**5. Cost Optimization**
- Orchestrator runs agents in parallel (no change from current parallel approach)
- But skill reuse across conversations reduces redundant context
- Smart caching at skill level, not just flow level

## Estimated Timeline
- Phase 1: 2-3 hours (SKILL.md creation)
- Phase 2: 4-5 hours (sub-agent implementation)
- Phase 3: 3-4 hours (integration)
- Phase 4: 2-3 hours (UI components)
- Phase 5: 2 hours (PR-specific optimization)

**Total: 13-17 hours for full implementation**

## Key Files to Create/Modify
**New:**
- `src/ai/skills/*/SKILL.md` (4 skills)
- `src/ai/agents/orchestrator.ts`
- `src/ai/agents/skill-loader.ts`
- `src/ai/agents/translation-agent.ts`
- `src/ai/agents/culture-agent.ts`
- `src/ai/agents/grammar-agent.ts`
- `src/ai/agents/vocabulary-agent.ts`
- `src/components/lyricsleap/SmartAnalysisToggle.tsx`
- `src/components/lyricsleap/AgentStatusIndicator.tsx`

**Modified:**
- `src/app/page.tsx` (add Smart Mode toggle)
- `src/app/actions.ts` (add orchestrator server action)
- `src/ai/genkit.ts` (potentially add skill context injection)

This plan aligns with the 2026 SKILL.md standard while leveraging LyricsLeap's existing infrastructure and addressing the specific need for Puerto Rican Spanish translation expertise.