const express = require('express');
const router = express.Router();
const IntegratedSipBotManager = require('../services/integratedSipBotManager');
const logger = require('../utils/logger');

// Global instance of the integrated SIP bot manager
let sipBotManager = null;

// Initialize SIP bot manager
const initializeSipBotManager = () => {
  if (!sipBotManager) {
    sipBotManager = new IntegratedSipBotManager();
    
    // Set up event listeners for logging
    sipBotManager.on('systemReady', (data) => {
      logger.info('[SIP-BOT-API] System ready:', data);
    });
    
    sipBotManager.on('conversationStarted', (data) => {
      logger.info('[SIP-BOT-API] Conversation started:', data.sessionId);
    });
    
    sipBotManager.on('conversationEnded', (data) => {
      logger.info('[SIP-BOT-API] Conversation ended:', data.conversationSummary);
    });
    
    sipBotManager.on('transferCompleted', (data) => {
      logger.info('[SIP-BOT-API] Transfer completed:', data);
    });
  }
  return sipBotManager;
};

// Start integrated SIP bot system
router.post('/start', async (req, res) => {
  try {
    const { botConfig } = req.body;
    
    logger.info('[SIP-BOT-API] Starting integrated SIP bot system...');
    
    const manager = initializeSipBotManager();
    
    // Check if already running
    if (manager.isRunning) {
      return res.status(409).json({
        success: false,
        error: 'SIP bot system is already running',
        status: manager.getSystemStatus(),
        timestamp: new Date().toISOString()
      });
    }
    
    // Start the system
    await manager.startIntegratedBot(botConfig);
    
    // Wait a moment for all components to be ready
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const status = manager.getSystemStatus();
    
    res.json({
      success: true,
      message: 'Integrated SIP bot system started successfully',
      status: status,
      systemReady: manager.isSystemReady(),
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to start integrated SIP bot:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to start integrated SIP bot system',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Stop integrated SIP bot system
router.post('/stop', async (req, res) => {
  try {
    logger.info('[SIP-BOT-API] Stopping integrated SIP bot system...');
    
    if (!sipBotManager) {
      return res.status(404).json({
        success: false,
        error: 'SIP bot system is not running',
        timestamp: new Date().toISOString()
      });
    }
    
    await sipBotManager.stopIntegratedBot();
    
    res.json({
      success: true,
      message: 'Integrated SIP bot system stopped successfully',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to stop integrated SIP bot:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to stop integrated SIP bot system',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Get system status
router.get('/status', async (req, res) => {
  try {
    if (!sipBotManager) {
      return res.json({
        success: true,
        status: 'not_initialized',
        message: 'SIP bot system is not initialized',
        timestamp: new Date().toISOString()
      });
    }
    
    const status = sipBotManager.getSystemStatus();
    
    res.json({
      success: true,
      status: status,
      systemReady: sipBotManager.isSystemReady(),
      hasActiveCall: sipBotManager.hasActiveCall(),
      conversationSummary: sipBotManager.getConversationSummary(),
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to get system status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get system status',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Get SIP bot specific status
router.get('/sip-status', async (req, res) => {
  try {
    if (!sipBotManager || !sipBotManager.sipBot) {
      return res.status(404).json({
        success: false,
        error: 'SIP bot not available',
        timestamp: new Date().toISOString()
      });
    }
    
    const sipStatus = sipBotManager.sipBot.getStatus();
    
    res.json({
      success: true,
      sipStatus: sipStatus,
      isReady: sipBotManager.sipBot.isReady(),
      currentCall: sipBotManager.sipBot.getCurrentCall(),
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to get SIP status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get SIP status',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Get Agent UI specific status
router.get('/agent-status', async (req, res) => {
  try {
    if (!sipBotManager || !sipBotManager.agentUI) {
      return res.status(404).json({
        success: false,
        error: 'Agent UI not available',
        timestamp: new Date().toISOString()
      });
    }
    
    const agentStatus = sipBotManager.agentUI.getStatus();
    
    res.json({
      success: true,
      agentStatus: agentStatus,
      isReady: sipBotManager.agentUI.isReady(),
      isLoggedIn: sipBotManager.agentUI.isLoggedIn(),
      hasActiveCall: sipBotManager.agentUI.hasActiveCall(),
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to get agent status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get agent status',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Force agent to READY status
router.post('/agent-ready', async (req, res) => {
  try {
    if (!sipBotManager || !sipBotManager.agentUI) {
      return res.status(404).json({
        success: false,
        error: 'Agent UI not available',
        timestamp: new Date().toISOString()
      });
    }
    
    logger.info('[SIP-BOT-API] Setting agent to READY status...');
    
    const result = await sipBotManager.agentUI.setAgentReady();
    
    res.json({
      success: result.success,
      message: result.success ? 'Agent set to READY successfully' : 'Failed to set agent READY',
      method: result.method,
      error: result.error,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to set agent ready:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to set agent ready',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Simulate customer input (for testing)
router.post('/simulate-input', async (req, res) => {
  try {
    const { customerText } = req.body;
    
    if (!customerText) {
      return res.status(400).json({
        success: false,
        error: 'Missing customerText',
        message: 'customerText is required to simulate input',
        timestamp: new Date().toISOString()
      });
    }
    
    if (!sipBotManager) {
      return res.status(404).json({
        success: false,
        error: 'SIP bot system not available',
        timestamp: new Date().toISOString()
      });
    }
    
    logger.info(`[SIP-BOT-API] Simulating customer input: "${customerText}"`);
    
    await sipBotManager.processCustomerInput(customerText);
    
    res.json({
      success: true,
      message: 'Customer input processed successfully',
      customerText: customerText,
      conversationActive: sipBotManager.conversationActive,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to simulate customer input:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to simulate customer input',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Play bot message (for testing)
router.post('/play-message', async (req, res) => {
  try {
    const { message, voice } = req.body;
    
    if (!message) {
      return res.status(400).json({
        success: false,
        error: 'Missing message',
        message: 'message text is required',
        timestamp: new Date().toISOString()
      });
    }
    
    if (!sipBotManager) {
      return res.status(404).json({
        success: false,
        error: 'SIP bot system not available',
        timestamp: new Date().toISOString()
      });
    }
    
    logger.info(`[SIP-BOT-API] Playing bot message: "${message}"`);
    
    await sipBotManager.playBotMessage(message, voice);
    
    res.json({
      success: true,
      message: 'Bot message played successfully',
      playedMessage: message,
      voice: voice || sipBotManager.currentBotConfig?.voice,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to play bot message:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to play bot message',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Initiate transfer
router.post('/transfer', async (req, res) => {
  try {
    const { transferType = 'AGENT', targetExtension = '1001' } = req.body;
    
    if (!sipBotManager || !sipBotManager.agentUI) {
      return res.status(404).json({
        success: false,
        error: 'Agent UI not available',
        timestamp: new Date().toISOString()
      });
    }
    
    if (!sipBotManager.hasActiveCall()) {
      return res.status(400).json({
        success: false,
        error: 'No active call to transfer',
        timestamp: new Date().toISOString()
      });
    }
    
    logger.info(`[SIP-BOT-API] Initiating transfer: ${transferType} to ${targetExtension}`);
    
    const result = await sipBotManager.agentUI.performTransfer(transferType, targetExtension);
    
    res.json({
      success: result.success,
      message: result.success ? 'Transfer initiated successfully' : 'Transfer failed',
      transferType: transferType,
      targetExtension: targetExtension,
      error: result.error,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to initiate transfer:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to initiate transfer',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Get conversation history
router.get('/conversation', async (req, res) => {
  try {
    if (!sipBotManager) {
      return res.status(404).json({
        success: false,
        error: 'SIP bot system not available',
        timestamp: new Date().toISOString()
      });
    }
    
    const conversationSummary = sipBotManager.getConversationSummary();
    const conversationState = sipBotManager.conversationState;
    
    res.json({
      success: true,
      conversationActive: sipBotManager.conversationActive,
      conversationSummary: conversationSummary,
      conversationHistory: conversationState ? {
        sessionId: conversationState.sessionId,
        startTime: conversationState.startTime,
        botResponses: conversationState.botResponses,
        customerInputs: conversationState.customerInputs,
        messageCount: conversationState.messageCount,
        lastInteraction: conversationState.lastInteraction
      } : null,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to get conversation history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get conversation history',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Restart system (stop and start)
router.post('/restart', async (req, res) => {
  try {
    const { botConfig } = req.body;
    
    logger.info('[SIP-BOT-API] Restarting integrated SIP bot system...');
    
    // Stop if running
    if (sipBotManager && sipBotManager.isRunning) {
      await sipBotManager.stopIntegratedBot();
      await new Promise(resolve => setTimeout(resolve, 3000)); // Wait for cleanup
    }
    
    // Reinitialize manager
    sipBotManager = null;
    const manager = initializeSipBotManager();
    
    // Start system
    await manager.startIntegratedBot(botConfig);
    
    // Wait for all components to be ready
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    const status = manager.getSystemStatus();
    
    res.json({
      success: true,
      message: 'Integrated SIP bot system restarted successfully',
      status: status,
      systemReady: manager.isSystemReady(),
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Failed to restart integrated SIP bot:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to restart integrated SIP bot system',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Test endpoint for system health
router.get('/health', async (req, res) => {
  try {
    const health = {
      timestamp: new Date().toISOString(),
      systemInitialized: sipBotManager !== null,
      systemRunning: sipBotManager ? sipBotManager.isRunning : false,
      systemReady: sipBotManager ? sipBotManager.isSystemReady() : false,
      hasActiveCall: sipBotManager ? sipBotManager.hasActiveCall() : false,
      components: {}
    };
    
    if (sipBotManager) {
      const status = sipBotManager.getSystemStatus();
      health.components = {
        sipBot: {
          available: !!sipBotManager.sipBot,
          registered: status.sipBotStatus?.isRegistered || false,
          processRunning: status.sipBotStatus?.processRunning || false
        },
        agentUI: {
          available: !!sipBotManager.agentUI,
          loggedIn: status.agentUIStatus?.agentStatus !== 'LOGGED_OUT',
          browserRunning: status.agentUIStatus?.browserRunning || false,
          pageActive: status.agentUIStatus?.pageActive || false
        },
        services: {
          ttsInitialized: !!sipBotManager.ttsService,
          sttInitialized: !!sipBotManager.sttService
        }
      };
    }
    
    res.json({
      success: true,
      health: health,
      overallStatus: health.systemReady ? 'READY' : health.systemRunning ? 'STARTING' : 'STOPPED'
    });
    
  } catch (error) {
    logger.error('[SIP-BOT-API] Health check failed:', error);
    res.status(500).json({
      success: false,
      error: 'Health check failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;
