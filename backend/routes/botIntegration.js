const express = require('express');
const router = express.Router();
const unifiedBotService = require('../services/unifiedBotService');
const logger = require('../utils/logger');

/**
 * Enhanced Bot Integration Routes
 * Provides complete API for bot lifecycle management with STT, scripts, and call actions
 */

// Start a new bot session for a call
router.post('/start-session', async (req, res) => {
  try {
    const { callInfo, botConfig, agentId } = req.body;
    
    if (!callInfo || !botConfig || !agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'callInfo, botConfig, and agentId are required'
      });
    }
    
    logger.info(`[API] Starting bot session for call ${callInfo.channel} with agent ${agentId}`);
    
    const sessionId = await unifiedBotService.startBotSession(callInfo, botConfig, agentId);
    
    res.json({
      success: true,
      sessionId,
      message: 'Bot session started successfully'
    });
    
  } catch (error) {
    logger.error('[API] Failed to start bot session:', error);
    res.status(500).json({
      error: 'Failed to start bot session',
      message: error.message
    });
  }
});

// Play a specific message in an active session
router.post('/play-message', async (req, res) => {
  try {
    const { sessionId, message } = req.body;
    
    if (!sessionId || !message) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'sessionId and message are required'
      });
    }
    
    const botSession = unifiedBotService.getBotSession(sessionId);
    if (!botSession) {
      return res.status(404).json({
        error: 'Session not found',
        message: `No bot session found with ID: ${sessionId}`
      });
    }
    
    logger.info(`[API] Playing message in session ${sessionId}: "${message}"`);
    
    const result = await unifiedBotService.playBotMessage(botSession, message);
    
    res.json({
      success: true,
      result,
      message: 'Message played successfully'
    });
    
  } catch (error) {
    logger.error('[API] Failed to play message:', error);
    res.status(500).json({
      error: 'Failed to play message',
      message: error.message
    });
  }
});

// Handle customer response (for manual input or testing)
router.post('/handle-response', async (req, res) => {
  try {
    const { sessionId, customerText, confidence = 0.8 } = req.body;
    
    if (!sessionId || !customerText) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'sessionId and customerText are required'
      });
    }
    
    const botSession = unifiedBotService.getBotSession(sessionId);
    if (!botSession) {
      return res.status(404).json({
        error: 'Session not found',
        message: `No bot session found with ID: ${sessionId}`
      });
    }
    
    logger.info(`[API] Processing customer response in session ${sessionId}: "${customerText}"`);
    
    await unifiedBotService.processCustomerResponse(botSession, customerText, confidence);
    
    res.json({
      success: true,
      message: 'Customer response processed successfully',
      sessionState: botSession.conversationState,
      currentStep: botSession.currentScriptStep
    });
    
  } catch (error) {
    logger.error('[API] Failed to handle customer response:', error);
    res.status(500).json({
      error: 'Failed to handle customer response',
      message: error.message
    });
  }
});

// Get session details and current state
router.get('/session/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const botSession = unifiedBotService.getBotSession(sessionId);
    if (!botSession) {
      return res.status(404).json({
        error: 'Session not found',
        message: `No bot session found with ID: ${sessionId}`
      });
    }
    
    // Return session info without sensitive data
    const sessionInfo = {
      sessionId: botSession.sessionId,
      callInfo: {
        channel: botSession.callInfo.channel,
        // Add other non-sensitive call info
      },
      agentId: botSession.agentId,
      status: botSession.status,
      conversationState: botSession.conversationState,
      currentScriptStep: botSession.currentScriptStep,
      totalScriptSteps: botSession.scriptSteps.length,
      customerResponses: botSession.customerResponses.length,
      startTime: botSession.startTime,
      lastActivity: botSession.lastActivity,
      isListening: botSession.isListening,
      isPlaying: botSession.isPlaying
    };
    
    res.json({
      success: true,
      session: sessionInfo
    });
    
  } catch (error) {
    logger.error('[API] Failed to get session details:', error);
    res.status(500).json({
      error: 'Failed to get session details',
      message: error.message
    });
  }
});

// End a bot session
router.delete('/session/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    logger.info(`[API] Ending bot session ${sessionId}`);
    
    await unifiedBotService.endBotSession(sessionId);
    
    res.json({
      success: true,
      message: 'Bot session ended successfully'
    });
    
  } catch (error) {
    logger.error('[API] Failed to end bot session:', error);
    res.status(500).json({
      error: 'Failed to end bot session',
      message: error.message
    });
  }
});

// Get service status
router.get('/status', async (req, res) => {
  try {
    const status = unifiedBotService.getStatus();
    
    res.json({
      success: true,
      status
    });
    
  } catch (error) {
    logger.error('[API] Failed to get service status:', error);
    res.status(500).json({
      error: 'Failed to get service status',
      message: error.message
    });
  }
});

// Test audio generation and playback
router.post('/test-audio', async (req, res) => {
  try {
    const { message, voice } = req.body;
    
    if (!message) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'message is required'
      });
    }
    
    logger.info(`[API] Testing audio generation for: "${message}"`);
    
    // Create a test session
    const testCallInfo = { channel: 'test_channel' };
    const testBotConfig = { 
      voice: voice || 'en-US-Standard-A',
      script: { welcome: message }
    };
    const testAgentId = 'test_agent';
    
    const sessionId = await unifiedBotService.startBotSession(testCallInfo, testBotConfig, testAgentId);
    
    // Clean up test session
    setTimeout(() => {
      unifiedBotService.endBotSession(sessionId);
    }, 5000);
    
    res.json({
      success: true,
      sessionId,
      message: 'Audio test completed successfully',
      note: 'Test session will auto-cleanup in 5 seconds'
    });
    
  } catch (error) {
    logger.error('[API] Failed to test audio:', error);
    res.status(500).json({
      error: 'Failed to test audio',
      message: error.message
    });
  }
});

// NEW: Get bot script from Firestore
router.get('/bot-script/:botId', async (req, res) => {
  try {
    const { botId } = req.params;
    
    logger.info(`[API] Fetching bot script for bot ${botId}`);
    
    const script = await unifiedBotService.loadBotScriptFromFirestore(botId);
    
    res.json({
      success: true,
      botId,
      script
    });
    
  } catch (error) {
    logger.error('[API] Failed to get bot script:', error);
    res.status(500).json({
      error: 'Failed to get bot script',
      message: error.message
    });
  }
});

// NEW: Manually transfer call to human agent
router.post('/transfer-call', async (req, res) => {
  try {
    const { sessionId, transferReason = 'manual_request' } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'sessionId is required'
      });
    }
    
    const botSession = unifiedBotService.getBotSession(sessionId);
    if (!botSession) {
      return res.status(404).json({
        error: 'Session not found',
        message: `No bot session found with ID: ${sessionId}`
      });
    }
    
    logger.info(`[API] Manually transferring call for session ${sessionId}`);
    
    const result = await unifiedBotService.transferCallToHuman(botSession);
    
    res.json({
      success: result,
      message: result ? 'Call transferred successfully' : 'Call transfer failed'
    });
    
  } catch (error) {
    logger.error('[API] Failed to transfer call:', error);
    res.status(500).json({
      error: 'Failed to transfer call',
      message: error.message
    });
  }
});

// NEW: Manually hangup call
router.post('/hangup-call', async (req, res) => {
  try {
    const { sessionId, reason = 'manual_request' } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'sessionId is required'
      });
    }
    
    const botSession = unifiedBotService.getBotSession(sessionId);
    if (!botSession) {
      return res.status(404).json({
        error: 'Session not found',
        message: `No bot session found with ID: ${sessionId}`
      });
    }
    
    logger.info(`[API] Manually hanging up call for session ${sessionId}`);
    
    const result = await unifiedBotService.hangupCall(botSession);
    
    res.json({
      success: result,
      message: result ? 'Call hung up successfully' : 'Call hangup failed'
    });
    
  } catch (error) {
    logger.error('[API] Failed to hangup call:', error);
    res.status(500).json({
      error: 'Failed to hangup call',
      message: error.message
    });
  }
});

// NEW: Get session conversation history
router.get('/session/:sessionId/conversation', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const botSession = unifiedBotService.getBotSession(sessionId);
    if (!botSession) {
      return res.status(404).json({
        error: 'Session not found',
        message: `No bot session found with ID: ${sessionId}`
      });
    }
    
    const conversation = {
      sessionId: botSession.sessionId,
      startTime: botSession.startTime,
      currentStep: botSession.currentScriptStep,
      scriptSteps: botSession.scriptSteps.map((step, index) => ({
        stepNumber: index,
        message: step.message,
        expectedResponse: step.expectedResponse,
        actions: step.actions,
        isCurrent: index === botSession.currentScriptStep
      })),
      customerResponses: botSession.customerResponses,
      botMessages: [
        {
          message: botSession.lastBotMessage,
          timestamp: botSession.lastActivity,
          step: botSession.currentScriptStep
        }
      ]
    };
    
    res.json({
      success: true,
      conversation
    });
    
  } catch (error) {
    logger.error('[API] Failed to get conversation history:', error);
    res.status(500).json({
      error: 'Failed to get conversation history',
      message: error.message
    });
  }
});

// NEW: Update bot session configuration
router.put('/session/:sessionId/config', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { voice, speakingRate, volumeGainDb } = req.body;
    
    const botSession = unifiedBotService.getBotSession(sessionId);
    if (!botSession) {
      return res.status(404).json({
        error: 'Session not found',
        message: `No bot session found with ID: ${sessionId}`
      });
    }
    
    // Update session configuration
    if (voice) botSession.botConfig.voice = voice;
    if (speakingRate) botSession.botConfig.speakingRate = speakingRate;
    if (volumeGainDb) botSession.botConfig.volumeGainDb = volumeGainDb;
    
    logger.info(`[API] Updated configuration for session ${sessionId}`);
    
    res.json({
      success: true,
      message: 'Session configuration updated successfully',
      config: {
        voice: botSession.botConfig.voice,
        speakingRate: botSession.botConfig.speakingRate,
        volumeGainDb: botSession.botConfig.volumeGainDb
      }
    });
    
  } catch (error) {
    logger.error('[API] Failed to update session config:', error);
    res.status(500).json({
      error: 'Failed to update session config',
      message: error.message
    });
  }
});

module.exports = router;
