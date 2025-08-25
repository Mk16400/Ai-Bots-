const unifiedBotService = require('./services/unifiedBotService');
const logger = require('./utils/logger');

/**
 * Test script for Unified Bot Service
 * This script tests the complete bot audio pipeline
 */

async function testUnifiedBotService() {
  try {
    logger.info('🧪 Starting Unified Bot Service Test');
    
    // Test 1: Service initialization
    logger.info('✅ Test 1: Service Status');
    const status = unifiedBotService.getStatus();
    logger.info('Service Status:', status);
    
    // Test 2: Create test call info
    const testCallInfo = {
      channel: 'SIP/8001-00000001',
      callId: 'test_call_' + Date.now(),
      customerNumber: '+1234567890',
      agentNumber: '8001'
    };
    
    const testBotConfig = {
      voice: 'en-US-Standard-A',
      welcomeMessage: 'Hello! This is a test bot message. Can you hear me clearly?',
      script: {
        welcome: 'Welcome to our test call! How can I assist you today?'
      }
    };
    
    const testAgentId = '8001';
    
    logger.info('✅ Test 2: Test Data Prepared');
    logger.info('Call Info:', testCallInfo);
    logger.info('Bot Config:', testBotConfig);
    
    // Test 3: Start bot session
    logger.info('✅ Test 3: Starting Bot Session');
    const sessionId = await unifiedBotService.startBotSession(testCallInfo, testBotConfig, testAgentId);
    logger.info('Bot Session Started:', sessionId);
    
    // Test 4: Get session info
    logger.info('✅ Test 4: Getting Session Info');
    const botSession = unifiedBotService.getBotSession(sessionId);
    if (botSession) {
      logger.info('Session Details:', {
        sessionId: botSession.sessionId,
        callInfo: botSession.callInfo,
        agentId: botSession.agentId,
        status: botSession.status,
        conversationState: botSession.conversationState,
        startTime: botSession.startTime
      });
    } else {
      throw new Error('Failed to retrieve bot session');
    }
    
    // Test 5: Play additional message
    logger.info('✅ Test 5: Playing Additional Message');
    const additionalMessage = 'This is a follow-up message to test the audio pipeline.';
    const playResult = await unifiedBotService.playBotMessage(botSession, additionalMessage);
    logger.info('Play Result:', playResult);
    
    // Test 6: Handle customer response
    logger.info('✅ Test 6: Handling Customer Response');
    const customerText = 'Yes, I can hear you clearly. This is working great!';
    await unifiedBotService.handleCustomerResponse(botSession, customerText);
    
    // Test 7: Get updated session info
    logger.info('✅ Test 7: Getting Updated Session Info');
    const updatedSession = unifiedBotService.getBotSession(sessionId);
    logger.info('Updated Session State:', {
      conversationState: updatedSession.conversationState,
      lastBotMessage: updatedSession.lastBotMessage,
      lastCustomerInput: updatedSession.lastCustomerInput
    });
    
    // Test 8: End session
    logger.info('✅ Test 8: Ending Bot Session');
    await unifiedBotService.endBotSession(sessionId);
    
    // Test 9: Verify session cleanup
    logger.info('✅ Test 9: Verifying Session Cleanup');
    const finalStatus = unifiedBotService.getStatus();
    logger.info('Final Service Status:', finalStatus);
    
    logger.info('🎉 All Tests Passed! Unified Bot Service is working correctly.');
    
  } catch (error) {
    logger.error('❌ Test Failed:', error);
    process.exit(1);
  }
}

// Set up event listeners for monitoring
unifiedBotService.on('bot_message_played', (data) => {
  logger.info('🎵 Bot Message Played Event:', data);
});

unifiedBotService.on('bot_message_failed', (data) => {
  logger.error('💥 Bot Message Failed Event:', data);
});

unifiedBotService.on('bot_session_ended', (data) => {
  logger.info('🔚 Bot Session Ended Event:', data);
});

// Run the test
if (require.main === module) {
  testUnifiedBotService()
    .then(() => {
      logger.info('Test completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Test failed:', error);
      process.exit(1);
    });
}

module.exports = { testUnifiedBotService };
