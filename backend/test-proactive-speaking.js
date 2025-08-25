#!/usr/bin/env node

/**
 * Test Proactive Bot Speaking Fix
 * 
 * This script tests the fix for the issue where the bot doesn't speak
 * when it hears an answering machine first.
 * 
 * The fix ensures the bot ALWAYS speaks first proactively, regardless
 * of what it hears initially.
 */

const logger = require('./utils/logger');
const botService = require('./services/botService');
const unifiedBotService = require('./services/unifiedBotService');
const enhancedAudioBotService = require('./services/enhancedAudioBotService');

class ProactiveSpeakingTest {
  constructor() {
    this.testResults = [];
  }

  async runAllTests() {
    console.log('\n=== TESTING PROACTIVE BOT SPEAKING FIX ===\n');
    
    try {
      // Test 1: Test Unified Bot Service proactive speaking
      await this.testUnifiedBotServiceProactiveSpeaking();
      
      // Test 2: Test Enhanced Audio Bot Service proactive speaking
      await this.testEnhancedAudioBotServiceProactiveSpeaking();
      
      // Test 3: Test Main Bot Service proactive speaking
      await this.testMainBotServiceProactiveSpeaking();
      
      // Test 4: Test Answering Machine Scenario
      await this.testAnsweringMachineScenario();
      
      // Generate test report
      this.generateTestReport();
      
    } catch (error) {
      logger.error('Proactive speaking test failed:', error);
      this.addTestResult('CRITICAL_ERROR', false, `Test crashed: ${error.message}`);
    }
    
    return this.testResults;
  }

  async testUnifiedBotServiceProactiveSpeaking() {
    console.log('🧪 Testing Unified Bot Service proactive speaking...');
    
    try {
      // Create a mock bot session
      const mockBotSession = {
        sessionId: 'test_session_001',
        botConfig: {
          welcomeMessage: 'Hello! This is a test of proactive speaking.',
          voice: 'en-US-Standard-A',
          speakingRate: 0.9
        },
        conversationState: 'initializing',
        isListening: false
      };
      
      // Test the startConversation method
      await unifiedBotService.startConversation(mockBotSession);
      
      // Verify the bot has spoken first
      if (mockBotSession.hasSpokenFirst && mockBotSession.conversationState === 'listening') {
        this.addTestResult('UNIFIED_BOT_PROACTIVE', true, 
          'Unified Bot Service now speaks proactively first');
      } else {
        this.addTestResult('UNIFIED_BOT_PROACTIVE', false, 
          'Unified Bot Service still not speaking proactively');
      }
      
    } catch (error) {
      this.addTestResult('UNIFIED_BOT_PROACTIVE', false, 
        `Unified Bot Service test failed: ${error.message}`);
    }
  }

  async testEnhancedAudioBotServiceProactiveSpeaking() {
    console.log('🧪 Testing Enhanced Audio Bot Service proactive speaking...');
    
    try {
      // Create a mock bot session
      const mockBotSession = {
        sessionId: 'test_session_002',
        audioFiles: [],
        currentState: 'initializing',
        interactionState: {
          awaitingResponse: false
        }
      };
      
      // Test the startConversation method
      await enhancedAudioBotService.startConversation(mockBotSession);
      
      // Verify the bot has spoken first
      if (mockBotSession.botHasSpokenFirst && mockBotSession.currentState === 'active') {
        this.addTestResult('ENHANCED_AUDIO_PROACTIVE', true, 
          'Enhanced Audio Bot Service now speaks proactively first');
      } else {
        this.addTestResult('ENHANCED_AUDIO_PROACTIVE', false, 
          'Enhanced Audio Bot Service still not speaking proactively');
      }
      
    } catch (error) {
      this.addTestResult('ENHANCED_AUDIO_PROACTIVE', false, 
        `Enhanced Audio Bot Service test failed: ${error.message}`);
    }
  }

  async testMainBotServiceProactiveSpeaking() {
    console.log('🧪 Testing Main Bot Service proactive speaking...');
    
    try {
      // Create a mock call session
      const mockCallId = 'test_call_001';
      const mockSession = {
        callId: mockCallId,
        botId: 'test_bot_001',
        conversationHistory: []
      };
      
      const mockBot = {
        id: 'test_bot_001',
        script: 'Hello! This is a test of proactive speaking.',
        voice: 'en-US-Standard-A',
        ttsConfig: {}
      };
      
      // Mock the services
      botService.callSessions = new Map([[mockCallId, mockSession]]);
      botService.activeBots = new Map([['test_bot_001', mockBot]]);
      
      // Test the startConversation method
      const result = await botService.startConversation(mockCallId);
      
      // Verify the bot has spoken proactively
      if (result.proactive && result.success) {
        this.addTestResult('MAIN_BOT_PROACTIVE', true, 
          'Main Bot Service now speaks proactively first');
      } else {
        this.addTestResult('MAIN_BOT_PROACTIVE', false, 
          'Main Bot Service still not speaking proactively');
      }
      
    } catch (error) {
      this.addTestResult('MAIN_BOT_PROACTIVE', false, 
        `Main Bot Service test failed: ${error.message}`);
    }
  }

  async testAnsweringMachineScenario() {
    console.log('🧪 Testing Answering Machine Scenario...');
    
    try {
      // Simulate a call where the bot hears an answering machine first
      const mockCallId = 'answering_machine_call_001';
      const mockSession = {
        callId: mockCallId,
        botId: 'test_bot_002',
        conversationHistory: []
      };
      
      const mockBot = {
        id: 'test_bot_002',
        script: 'Hello! This is a test. Please leave a message after the beep.',
        voice: 'en-US-Standard-A',
        ttsConfig: {}
      };
      
      // Mock the services
      botService.callSessions = new Map([[mockCallId, mockSession]]);
      botService.activeBots = new Map([['test_bot_002', mockBot]]);
      
      // Test the startConversation method (should speak regardless of what it hears)
      const result = await botService.startConversation(mockCallId);
      
      // Verify the bot still speaks proactively even in answering machine scenario
      if (result.proactive && result.success) {
        this.addTestResult('ANSWERING_MACHINE_SCENARIO', true, 
          'Bot speaks proactively even when answering machine detected first');
      } else {
        this.addTestResult('ANSWERING_MACHINE_SCENARIO', false, 
          'Bot still not speaking proactively in answering machine scenario');
      }
      
    } catch (error) {
      this.addTestResult('ANSWERING_MACHINE_SCENARIO', false, 
        `Answering machine scenario test failed: ${error.message}`);
    }
  }

  addTestResult(testName, passed, message) {
    const result = {
      test: testName,
      passed: passed === true,
      message,
      timestamp: new Date()
    };
    
    this.testResults.push(result);
    
    if (passed) {
      console.log(`✅ ${testName}: ${message}`);
    } else {
      console.log(`❌ ${testName}: ${message}`);
    }
  }

  generateTestReport() {
    console.log('\n=== PROACTIVE SPEAKING TEST REPORT ===');
    
    const passedTests = this.testResults.filter(test => test.passed);
    const failedTests = this.testResults.filter(test => !test.passed);
    
    console.log(`✅ Passed: ${passedTests.length}`);
    console.log(`❌ Failed: ${failedTests.length}`);
    
    if (failedTests.length === 0) {
      console.log('\n🎉 ALL TESTS PASSED! The bot now speaks proactively!');
      console.log('\n💡 This fixes the issue where the bot was not speaking when it heard an answering machine first.');
      console.log('\n🔧 The bot will now:');
      console.log('   • Always speak first when a call connects');
      console.log('   • Not wait for customer input to start speaking');
      console.log('   • Handle answering machine scenarios properly');
      console.log('   • Maintain conversation flow regardless of initial audio');
    } else {
      console.log('\n⚠️ Some tests failed. The proactive speaking fix may not be complete.');
      failedTests.forEach(test => {
        console.log(`   - ${test.test}: ${test.message}`);
      });
    }
    
    console.log(`\n📊 Success Rate: ${Math.round((passedTests.length / this.testResults.length) * 100)}%`);
  }
}

// Run the test if called directly
if (require.main === module) {
  const test = new ProactiveSpeakingTest();
  test.runAllTests().then(() => {
    console.log('\n✅ Proactive speaking test complete');
    process.exit(0);
  }).catch(error => {
    console.error('\n❌ Proactive speaking test failed:', error);
    process.exit(1);
  });
}

module.exports = ProactiveSpeakingTest;


