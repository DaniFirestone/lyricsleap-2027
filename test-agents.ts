/**
 * Test script for LyricsLeap AI Agents
 * Run with: npx tsx test-agents.ts
 */

import { translateWithAgent } from './src/ai/agents/translation-agent.js';
import { analyzeCultureWithAgent } from './src/ai/agents/culture-agent.js';
import { analyzeGrammarWithAgent } from './src/ai/agents/grammar-agent.js';
import { extractVocabularyWithAgent } from './src/ai/agents/vocabulary-agent.js';
import { orchestrateLanguageLearning } from './src/ai/agents/orchestrator-agent.js';

const TEST_TEXT = `Yo te chambeo si me picheas
No me importa lo que digan
Contigo me siento viva`;

async function testTranslationAgent() {
  console.log('\n🔷 TESTING TRANSLATION AGENT\n');
  try {
    const result = await translateWithAgent({
      text: TEST_TEXT,
      sourceLanguage: 'Spanish',
      targetLanguage: 'English',
      context: 'Puerto Rican reggaeton song',
      preserveLineBreaks: true,
    });
    console.log('✅ Translation Agent Success');
    console.log('Translation:', result.translation);
    console.log('Notes:', result.notes?.length || 0, 'notes provided');
    if (result.notes && result.notes.length > 0) {
      console.log('Sample note:', result.notes[0]);
    }
  } catch (error) {
    console.error('❌ Translation Agent Failed:', error);
    throw error;
  }
}

async function testCultureAgent() {
  console.log('\n🔷 TESTING CULTURE AGENT\n');
  try {
    const result = await analyzeCultureWithAgent({
      text: TEST_TEXT,
      language: 'Spanish',
      region: 'Puerto Rico',
      focusAreas: ['slang', 'regional_variations'],
    });
    console.log('✅ Culture Agent Success');
    console.log('Cultural Terms Found:', result.culturalTerms.length);

    if (result.culturalTerms.length > 0) {
      const term = result.culturalTerms[0];
      console.log('\nSample Term:');
      console.log('  Term:', term.term);
      console.log('  Explanation:', term.explanation.substring(0, 100) + '...');
      console.log('  Usage Examples:', term.usageExamples.length);
      console.log('  Appropriateness:', term.appropriatenessLevel || 'not specified');
      if (term.usageExamples.length > 0) {
        console.log('  Example:', term.usageExamples[0]);
      }
    }

    console.log('\nOverall Context:', result.overallContext?.substring(0, 100) || 'none');
  } catch (error) {
    console.error('❌ Culture Agent Failed:', error);
    throw error;
  }
}

async function testGrammarAgent() {
  console.log('\n🔷 TESTING GRAMMAR AGENT\n');
  try {
    const result = await analyzeGrammarWithAgent({
      text: 'Yo te chambeo si me picheas',
      language: 'Spanish',
      words: ['chambeo', 'picheas'],
      analysisType: 'word_details',
      context: TEST_TEXT,
    });
    console.log('✅ Grammar Agent Success');
    console.log('Words Analyzed:', result.wordDetails?.length || 0);

    if (result.wordDetails && result.wordDetails.length > 0) {
      const word = result.wordDetails[0];
      console.log('\nSample Word Analysis:');
      console.log('  Word:', word.word);
      console.log('  Translation:', word.translation);
      console.log('  Root:', word.rootWord || 'none');
      console.log('  Part of Speech:', word.partOfSpeech);
      console.log('  Grammar Notes:', word.grammarNotes ? 'provided' : 'none');
      console.log('  Form Explanation:', word.formExplanation?.substring(0, 80) || 'none');
    }

    console.log('\nLearning Points:', result.learningPoints?.length || 0);
  } catch (error) {
    console.error('❌ Grammar Agent Failed:', error);
    throw error;
  }
}

async function testVocabularyAgent() {
  console.log('\n🔷 TESTING VOCABULARY AGENT\n');
  try {
    const result = await extractVocabularyWithAgent({
      text: TEST_TEXT,
      language: 'Spanish',
      targetCount: 10,
      proficiencyLevel: 'intermediate',
      focusAreas: ['conversational', 'slang'],
      excludeBasic: true,
    });
    console.log('✅ Vocabulary Agent Success');
    console.log('Vocabulary Extracted:', result.vocabulary.length);
    console.log('Summary:', result.summary);
    console.log('  High Priority:', result.summary.highPriority);
    console.log('  Medium Priority:', result.summary.mediumPriority);
    console.log('  Low Priority:', result.summary.lowPriority);

    if (result.vocabulary.length > 0) {
      const vocab = result.vocabulary[0];
      console.log('\nSample Vocabulary:');
      console.log('  Word:', vocab.word);
      console.log('  Translation:', vocab.translation);
      console.log('  Importance:', vocab.importance);
      console.log('  Category:', vocab.category || 'uncategorized');
      console.log('  Reason:', vocab.reason.substring(0, 100) + '...');
    }

    if (result.thematicGroups) {
      console.log('\nThematic Groups:', Object.keys(result.thematicGroups).join(', '));
    }
  } catch (error) {
    console.error('❌ Vocabulary Agent Failed:', error);
    throw error;
  }
}

async function testOrchestratorAgent() {
  console.log('\n🔷 TESTING ORCHESTRATOR AGENT\n');
  try {
    const result = await orchestrateLanguageLearning({
      query: 'Explain the line "Yo te chambeo si me picheas" - what does it mean culturally?',
      text: TEST_TEXT,
      language: 'Spanish',
      targetLanguage: 'English',
      region: 'Puerto Rico',
      requestedAgents: ['translation', 'culture', 'grammar'],
    });
    console.log('✅ Orchestrator Agent Success');
    console.log('Agents Invoked:', result.agentsInvoked.join(', '));
    console.log('\nSummary:', result.summary);

    if (result.responses.translation) {
      console.log('\n  Translation provided: ✓');
    }
    if (result.responses.culture) {
      console.log('  Culture analysis provided: ✓');
    }
    if (result.responses.grammar) {
      console.log('  Grammar analysis provided: ✓');
    }
    if (result.responses.errors && result.responses.errors.length > 0) {
      console.log('\n  Errors encountered:', result.responses.errors);
    }

    if (result.recommendations && result.recommendations.length > 0) {
      console.log('\nRecommendations:');
      result.recommendations.forEach((rec, i) => {
        console.log(`  ${i + 1}. ${rec}`);
      });
    }
  } catch (error) {
    console.error('❌ Orchestrator Agent Failed:', error);
    throw error;
  }
}

async function runAllTests() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('    LyricsLeap AI Agents - Comprehensive Test Suite');
  console.log('═══════════════════════════════════════════════════════');

  const tests = [
    { name: 'Translation Agent', fn: testTranslationAgent },
    { name: 'Culture Agent', fn: testCultureAgent },
    { name: 'Grammar Agent', fn: testGrammarWithAgent },
    { name: 'Vocabulary Agent', fn: testVocabularyAgent },
    { name: 'Orchestrator Agent', fn: testOrchestratorAgent },
  ];

  const results = {
    passed: 0,
    failed: 0,
    errors: [] as string[],
  };

  for (const test of tests) {
    try {
      await test.fn();
      results.passed++;
    } catch (error) {
      results.failed++;
      results.errors.push(`${test.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('                    TEST RESULTS');
  console.log('═══════════════════════════════════════════════════════');
  console.log(`✅ Passed: ${results.passed}/${tests.length}`);
  console.log(`❌ Failed: ${results.failed}/${tests.length}`);

  if (results.errors.length > 0) {
    console.log('\nErrors:');
    results.errors.forEach(err => console.log(`  - ${err}`));
    process.exit(1);
  } else {
    console.log('\n🎉 All tests passed! Agents are working correctly.');
    process.exit(0);
  }
}

// Run tests
runAllTests().catch(error => {
  console.error('\n💥 Test suite failed:', error);
  process.exit(1);
});
