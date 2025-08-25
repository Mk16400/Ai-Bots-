const EnhancedAudioBotService = require('./enhancedAudioBotService');
const botAssignmentService = require('./botAssignmentService');
const botService = require('./botService');
const logger = require('../utils/logger');
const EventEmitter = require('events');

/**
 * Bot Integration Service
 * Connects Enhanced Audio Bot Service with existing server architecture
 */
class BotIntegrationService extends EventEmitter {
  constructor() {
    super();
    
    this.enhancedBotService = new EnhancedAudioBotService();
    this.activeBotCalls = new Map();
    this.callToSessionMap = new Map();
    
    // Set up event listeners
    this.setupEventListeners();
    
    logger.info('[BOT-INTEGRATION] Bot Integration Service initialized');
  }

  setupEventListeners() {
    // Listen to enhanced bot service events
    this.enhancedBotService.on('session_ended', (sessionData) => {
      this.handleSessionEnded(sessionData);
    });

    this.enhancedBotService.on('audio_played', (audioData) => {
      this.emit('bot_audio_played', audioData);
    });

    this.enhancedBotService.on('stt_partial', (sttData) => {
      this.emit('bot_stt_partial', sttData);
    });

    // Listen to AMI events for call handling
    this.setupAMIEventHandlers();
  }

  setupAMIEventHandlers() {
    try {
      const amiService = require('./amiService');
      
      // Handle call bridge events
      amiService.on('bot_audio_bridge_established', async (bridgeInfo) => {
        await this.handleBotAudioBridge(bridgeInfo);
      });

      // Handle call end events
      amiService.on('call_ended', (callInfo) => {
        this.handleCallEnded(callInfo);
      });

    } catch (error) {
      logger.warn('[BOT-INTEGRATION] AMI service not available, continuing without AMI integration');
    }
  }

  /**
   * Handle incoming call that should be processed by a bot
   */
  async handleBotCall(callInfo, agentId) {
    try {
      logger.info(`[BOT-INTEGRATION] Handling bot call for channel ${callInfo.channel}, agent ${agentId}`);
      
      // Get bot assignment for this agent
      const assignment = botAssignmentService.getActiveAssignmentByAgent(agentId);
      if (!assignment) {
        logger.warn(`[BOT-INTEGRATION] No active bot assignment found for agent ${agentId}`);
        return null;
      }

      // Get bot configuration
      const botConfig = await this.getBotConfiguration(assignment.botId);
      if (!botConfig) {
        logger.error(`[BOT-INTEGRATION] Bot configuration not found for bot ${assignment.botId}`);
        return null;
      }

      // Enhance bot config with assignment settings
      const enhancedBotConfig = this.enhanceBotConfig(botConfig, assignment);

      // Start enhanced bot session
      const sessionId = await this.enhancedBotService.startBotSession(callInfo, enhancedBotConfig);
      
      // Track the call-to-session mapping
      this.callToSessionMap.set(callInfo.channel, sessionId);
      this.activeBotCalls.set(callInfo.channel, {
        sessionId,
        agentId,
        assignmentId: assignment.id,
        startTime: new Date(),
        callInfo,
        botConfig: enhancedBotConfig
      });

      logger.info(`[BOT-INTEGRATION] Bot session started: ${sessionId} for call ${callInfo.channel}`);
      
      // Emit event for monitoring
      this.emit('bot_call_started', {
        sessionId,
        callInfo,
        agentId,
        botConfig: enhancedBotConfig
      });

      return sessionId;

    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error handling bot call:', error);
      return null;
    }
  }

  /**
   * Get bot configuration from database/service
   */
  async getBotConfiguration(botId) {
    try {
      // Use existing bot service to get configuration
      const bot = await botService.getBotById(botId);
      
      if (bot) {
        return {
          id: bot.id,
          name: bot.name,
          description: bot.description,
          script: bot.script,
          voice: bot.voice || 'en-US-Standard-A',
          ttsConfig: bot.ttsConfig || {},
          sttConfig: bot.sttConfig || 'en-US-telephony',
          intents: bot.intents || [],
          callActions: bot.callActions || {
            onWelcome: 'continue',
            onNoResponse: 'repeat',
            onUnknownInput: 'clarify',
            onIntentMatch: 'execute',
            maxRetries: 3
          },
          settings: bot.settings || {
            conversationTimeout: 30000,
            silenceTimeout: 5000,
            maxConversationDuration: 300000,
            enableInterruption: true
          }
        };
      }

      return null;
    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error getting bot configuration:', error);
      return null;
    }
  }

  /**
   * Enhance bot config with assignment-specific settings
   */
  enhanceBotConfig(botConfig, assignment) {
    return {
      ...botConfig,
      assignment: {
        id: assignment.id,
        agentId: assignment.agentId,
        campaignId: assignment.campaignId,
        settings: assignment.callHandlingSettings || {}
      },
      // Override with assignment-specific settings if available
      settings: {
        ...botConfig.settings,
        ...(assignment.callHandlingSettings || {})
      }
    };
  }

  /**
   * Handle bot audio bridge establishment
   */
  async handleBotAudioBridge(bridgeInfo) {
    try {
      logger.info(`[BOT-INTEGRATION] Bot audio bridge established for channels: ${bridgeInfo.channel1}, ${bridgeInfo.channel2}`);
      
      // Find which channel has the bot session
      const botChannel = this.findBotChannel(bridgeInfo);
      if (!botChannel) {
        logger.debug('[BOT-INTEGRATION] No bot session found for this bridge');
        return;
      }

      const sessionId = this.callToSessionMap.get(botChannel);
      if (sessionId) {
        logger.info(`[BOT-INTEGRATION] Audio bridge ready for bot session ${sessionId}`);
        
        // Notify the enhanced bot service that audio bridge is ready
        this.emit('bot_audio_bridge_ready', {
          sessionId,
          bridgeInfo
        });
      }

    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error handling bot audio bridge:', error);
    }
  }

  /**
   * Find which channel in the bridge has a bot session
   */
  findBotChannel(bridgeInfo) {
    const channels = [bridgeInfo.channel1, bridgeInfo.channel2];
    return channels.find(channel => this.callToSessionMap.has(channel));
  }

  /**
   * Handle call ended
   */
  handleCallEnded(callInfo) {
    try {
      const channel = callInfo.channel;
      const sessionId = this.callToSessionMap.get(channel);
      
      if (sessionId) {
        logger.info(`[BOT-INTEGRATION] Call ended for bot session ${sessionId}`);
        
        // End the bot session
        this.enhancedBotService.endBotSession(sessionId, 'call_ended');
        
        // Clean up mappings
        this.callToSessionMap.delete(channel);
        this.activeBotCalls.delete(channel);
        
        this.emit('bot_call_ended', {
          sessionId,
          callInfo,
          reason: 'call_ended'
        });
      }

    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error handling call ended:', error);
    }
  }

  /**
   * Handle session ended from enhanced bot service
   */
  handleSessionEnded(sessionData) {
    try {
      logger.info(`[BOT-INTEGRATION] Bot session ended: ${sessionData.sessionId}, reason: ${sessionData.reason}`);
      
      // Find and clean up the call mapping
      const callEntry = Array.from(this.activeBotCalls.entries())
        .find(([channel, callData]) => callData.sessionId === sessionData.sessionId);
      
      if (callEntry) {
        const [channel, callData] = callEntry;
        
        // Update bot assignment statistics
        this.updateBotStatistics(callData, sessionData);
        
        // Clean up mappings
        this.callToSessionMap.delete(channel);
        this.activeBotCalls.delete(channel);
      }

      this.emit('bot_session_completed', sessionData);

    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error handling session ended:', error);
    }
  }

  /**
   * Update bot assignment statistics
   */
  updateBotStatistics(callData, sessionData) {
    try {
      const assignment = botAssignmentService.getAssignmentById(callData.assignmentId);
      if (assignment) {
        const stats = assignment.statistics || {
          totalCallsHandled: 0,
          transferredCalls: 0,
          completedCalls: 0,
          averageHandlingTime: 0
        };

        stats.totalCallsHandled++;
        
        switch (sessionData.reason) {
          case 'transferred':
            stats.transferredCalls++;
            break;
          case 'completed':
          case 'call_ended':
            stats.completedCalls++;
            break;
        }

        // Update average handling time
        const totalTime = stats.averageHandlingTime * (stats.totalCallsHandled - 1) + sessionData.duration;
        stats.averageHandlingTime = totalTime / stats.totalCallsHandled;

        // Update assignment with new statistics
        botAssignmentService.updateAssignmentStatistics(callData.assignmentId, stats);
      }

    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error updating bot statistics:', error);
    }
  }

  /**
   * Process audio stream for STT
   */
  processCallAudio(channel, audioBuffer) {
    try {
      const sessionId = this.callToSessionMap.get(channel);
      if (sessionId) {
        this.enhancedBotService.processAudioStream(sessionId, audioBuffer);
      }
    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error processing call audio:', error);
    }
  }

  /**
   * Force end bot session
   */
  async endBotSession(channel, reason = 'manual') {
    try {
      const sessionId = this.callToSessionMap.get(channel);
      if (sessionId) {
        logger.info(`[BOT-INTEGRATION] Manually ending bot session ${sessionId}, reason: ${reason}`);
        await this.enhancedBotService.endBotSession(sessionId, reason);
        return true;
      }
      return false;
    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error ending bot session:', error);
      return false;
    }
  }

  /**
   * Get bot session status
   */
  getBotSessionStatus(channel) {
    try {
      const sessionId = this.callToSessionMap.get(channel);
      if (sessionId) {
        return this.enhancedBotService.getSessionStatus(sessionId);
      }
      return null;
    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error getting bot session status:', error);
      return null;
    }
  }

  /**
   * Get all active bot calls
   */
  getActiveBotCalls() {
    try {
      const activeCalls = {};
      this.activeBotCalls.forEach((callData, channel) => {
        const sessionStatus = this.enhancedBotService.getSessionStatus(callData.sessionId);
        activeCalls[channel] = {
          ...callData,
          sessionStatus
        };
      });
      return activeCalls;
    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error getting active bot calls:', error);
      return {};
    }
  }

  /**
   * Get integration health status
   */
  getHealthStatus() {
    try {
      const activeSessions = this.enhancedBotService.getActiveSessions();
      const activeCallsCount = this.activeBotCalls.size;
      
      return {
        status: 'healthy',
        activeSessions: Object.keys(activeSessions).length,
        activeCalls: activeCallsCount,
        mappedCalls: this.callToSessionMap.size,
        enhancedBotService: 'running',
        integrationService: 'running'
      };
    } catch (error) {
      logger.error('[BOT-INTEGRATION] Error getting health status:', error);
      return {
        status: 'error',
        error: error.message
      };
    }
  }
}

// Create singleton instance
const botIntegrationService = new BotIntegrationService();

module.exports = botIntegrationService;
