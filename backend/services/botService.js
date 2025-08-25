const { createDocument, updateDocument, getDocument, getDocuments, deleteDocument, COLLECTIONS } = require('../config/firebase');
const ttsService = require('./ttsService');
const sttService = require('./sttService');
const vicidialService = require('./vicidialService');
const vicidialApiService = require('./vicidialApiService');
const audioBridgeService = require('./audioBridgeService');
const logger = require('../utils/logger');

class BotService {
  constructor() {
    this.activeBots = new Map();
    this.callSessions = new Map();
    this.conversationStates = new Map();
  }

  async createBot(botData) {
    try {
      const bot = {
        name: botData.name,
        description: botData.description || '',
        voice: botData.voice || 'en-US-Standard-A',
        ttsConfig: botData.ttsConfig || {
          speakingRate: 1.0,
          pitch: 0.0,
          volumeGainDb: 0.0
        },
        sttConfig: botData.sttConfig || 'en-US-telephony',
        script: botData.script || '',
        intents: botData.intents || [],
        isActive: botData.isActive || false,
        assignedAgent: botData.assignedAgent || null,
        campaign: botData.campaign || null,
        callActions: botData.callActions || {
          onWelcome: 'continue',
          onNoResponse: 'repeat',
          onUnknownInput: 'clarify',
          onIntentMatch: 'execute',
          maxRetries: 3
        },
        settings: {
          conversationTimeout: botData.conversationTimeout || 30000,
          silenceTimeout: botData.silenceTimeout || 5000,
          maxConversationDuration: botData.maxConversationDuration || 300000,
          enableInterruption: botData.enableInterruption || true
        }
      };

      const botId = await createDocument(COLLECTIONS.BOTS, bot);
      logger.info(`Bot created with ID: ${botId}`);
      
      return { id: botId, ...bot };
    } catch (error) {
      logger.error('Failed to create bot:', error);
      throw error;
    }
  }

  async updateBot(botId, updates) {
    try {
      await updateDocument(COLLECTIONS.BOTS, botId, updates);
      logger.info(`Bot updated: ${botId}`);
      
      // Update active bot if it's currently running
      if (this.activeBots.has(botId)) {
        const activeBot = this.activeBots.get(botId);
        Object.assign(activeBot, updates);
      }
      
      return { success: true };
    } catch (error) {
      logger.error('Failed to update bot:', error);
      throw error;
    }
  }

  async getBot(botId) {
    try {
      const bot = await getDocument(COLLECTIONS.BOTS, botId);
      return bot;
    } catch (error) {
      logger.error('Failed to get bot:', error);
      throw error;
    }
  }

  // Alias for getBotById (used by server.js)
  async getBotById(botId) {
    return this.getBot(botId);
  }

  async getAllBots() {
    try {
      const bots = await getDocuments(COLLECTIONS.BOTS);
      return bots;
    } catch (error) {
      logger.error('Failed to get all bots:', error);
      throw error;
    }
  }

  async deleteBot(botId) {
    try {
      // Stop bot if it's active
      if (this.activeBots.has(botId)) {
        await this.stopBot(botId);
      }
      
      await deleteDocument(COLLECTIONS.BOTS, botId);
      logger.info(`Bot deleted: ${botId}`);
      
      return { success: true };
    } catch (error) {
      logger.error('Failed to delete bot:', error);
      throw error;
    }
  }

  async startBot(botId) {
    try {
      const bot = await this.getBot(botId);
      if (!bot) {
        throw new Error(`Bot not found: ${botId}`);
      }

      // Check if bot has assigned agent - if not, look for active assignments
      let assignedAgent = bot.assignedAgent;
      
      if (!assignedAgent) {
        // Look for active bot assignments
        const botAssignmentService = require('./botAssignmentService');
        const assignments = Array.from(botAssignmentService.activeAssignments.values());
        const botAssignment = assignments.find(a => a.botId === botId && a.agentLoginInfo && a.agentLoginInfo.active);
        
        if (botAssignment) {
          assignedAgent = botAssignment.agentId;
          logger.info(`Using assigned agent ${assignedAgent} from active assignment for bot ${botId}`);
        } else {
          throw new Error(`Bot ${botId} has no assigned agent. Please assign an agent first.`);
        }
      }

      // Initialize bot in memory
      const activeBot = {
        ...bot,
        startTime: new Date(),
        status: 'starting',
        activeCallsCount: 0,
        totalCallsHandled: 0,
        vicidialSessionId: null,
        agentLoginStatus: 'pending'
      };

      this.activeBots.set(botId, activeBot);

      // Update active bot with the resolved assigned agent
      activeBot.assignedAgent = assignedAgent;
      
      // Login as assigned agent
      try {
        const loginResult = await this.loginBotAsAgent(botId, assignedAgent, bot.campaign || '001');
        
        // Update bot with Vicidial session info
        activeBot.vicidialSessionId = loginResult.vicidialSessionId;
        activeBot.agentLoginStatus = 'logged_in';
        activeBot.status = 'active';
        
        logger.info(`Bot ${botId} logged in as agent ${assignedAgent} with Vicidial session ${loginResult.vicidialSessionId}`);
        
        // CRITICAL: Set agent to READY status using Vicidial API after successful login
        try {
          logger.info(`Setting agent ${assignedAgent} to READY status after bot login`);
          const apiReadyResult = await vicidialApiService.setAgentReady(assignedAgent);
          
          if (apiReadyResult.success) {
            logger.info(`Agent ${assignedAgent} successfully set to READY via Vicidial API for bot ${botId}`);
            // Update bot with ready status info
            activeBot.agentStatus = 'READY';
            activeBot.agentReadySetAt = new Date();
            activeBot.agentReadyMethod = 'vicidial_api';
          } else {
            logger.warn(`Failed to set agent ${assignedAgent} to READY via API: ${apiReadyResult.response}`);
            activeBot.agentStatus = 'PAUSED';
            activeBot.agentReadyMethod = 'api_failed';
          }
        } catch (readyError) {
          logger.error(`Error setting agent ${assignedAgent} to READY:`, readyError);
          activeBot.agentStatus = 'PAUSED';
          activeBot.agentReadyMethod = 'error';
        }
        
        // Start auto-dialing if configured
        if (bot.autoDialing !== false) { // Default to true unless explicitly disabled
          await this.startAutoDialing(botId);
        }
        
      } catch (loginError) {
        activeBot.agentLoginStatus = 'failed';
        activeBot.status = 'error';
        logger.error(`Failed to login bot ${botId} as agent ${bot.assignedAgent}:`, loginError);
        throw new Error(`Agent login failed: ${loginError.message}`);
      }

      // Update bot status in database
      await this.updateBot(botId, { 
        isActive: true,
        lastStarted: new Date(),
        vicidialSessionId: activeBot.vicidialSessionId
      });

      logger.info(`Bot started successfully: ${botId}`);
      return { 
        success: true, 
        botId, 
        agentId: assignedAgent,
        vicidialSessionId: activeBot.vicidialSessionId,
        status: activeBot.status
      };
    } catch (error) {
      logger.error('Failed to start bot:', error);
      throw error;
    }
  }

  async loginBotAsAgent(botId, agentId, campaignId = '001') {
    try {
      logger.info(`Logging in bot ${botId} as agent ${agentId} to campaign ${campaignId}`);
      
      // Create a unique session ID for this bot
      const botSessionId = `bot_${botId}_${agentId}_${Date.now()}`;
      
      // Login using vicidialService with the same password for all agents
      const agentPassword = process.env.VICIDIAL_AGENT_PASSWORD || 'hello123';
      
      const loginResult = await vicidialService.loginAgent(
        botSessionId, 
        agentId, 
        agentPassword, 
        campaignId
      );
      
      if (!loginResult.success) {
        throw new Error(`Agent login failed for ${agentId}`);
      }
      
      logger.info(`Bot ${botId} successfully logged in as agent ${agentId}, Vicidial session: ${loginResult.vicidialSessionId}`);
      
      return {
        success: true,
        botSessionId,
        agentId,
        campaignId,
        vicidialSessionId: loginResult.vicidialSessionId,
        sessionId: loginResult.sessionId
      };
    } catch (error) {
      logger.error(`Failed to login bot ${botId} as agent ${agentId}:`, error);
      throw error;
    }
  }

async startAutoDialing(botId) {
    try {
      const activeBot = this.activeBots.get(botId);
      if (!activeBot) {
        throw new Error(`Bot ${botId} is not active`);
      }
      
      if (!activeBot.vicidialSessionId) {
        throw new Error(`Bot ${botId} does not have a valid Vicidial session`);
      }

      // Make agent ready for receiving calls
      await vicidialApiService.resumeAgent(activeBot.assignedAgent);
      
      logger.info(`Starting auto-dialing for bot ${botId} (Agent: ${activeBot.assignedAgent})`);
      
      // Set bot status to dialing
      activeBot.status = 'dialing';
      activeBot.autoDialingActive = true;
      activeBot.dialingStartTime = new Date();
      
      // Start the auto-dialing loop
      this.scheduleNextDial(botId);
      
      logger.info(`Auto-dialing started for bot ${botId}`);
      return { success: true, status: 'dialing_started' };
    } catch (error) {
      logger.error(`Failed to start auto-dialing for bot ${botId}:`, error);
      throw error;
    }
  }

  scheduleNextDial(botId, delay = 5000) {
    const activeBot = this.activeBots.get(botId);
    if (!activeBot || !activeBot.autoDialingActive) {
      return;
    }
    
    // Schedule the next dial attempt
    setTimeout(() => {
      this.attemptDial(botId);
    }, delay);
  }
  
  async attemptDial(botId) {
    try {
      const activeBot = this.activeBots.get(botId);
      if (!activeBot || !activeBot.autoDialingActive) {
        return;
      }
      
      // Check if bot is already handling maximum calls
      const maxConcurrentCalls = activeBot.maxConcurrentCalls || 1;
      if (activeBot.activeCallsCount >= maxConcurrentCalls) {
        logger.info(`Bot ${botId} at max concurrent calls (${maxConcurrentCalls}), skipping dial`);
        this.scheduleNextDial(botId, 10000); // Wait longer if at capacity
        return;
      }
      
      logger.info(`Bot ${botId} attempting to initiate next call`);
      
      // Check if agent is ready using API instead of Puppeteer
      if (activeBot.assignedAgent) {
        const agentReadyResult = await vicidialApiService.isAgentReady(activeBot.assignedAgent);
        
        if (agentReadyResult.success && agentReadyResult.isReady) {
          logger.info(`Agent ${activeBot.assignedAgent} is ready for calls. Status: ${agentReadyResult.status}`);
        } else {
          logger.warn(`Agent ${activeBot.assignedAgent} is not ready. Status: ${agentReadyResult.status}`);
          // Try to make agent ready
          await vicidialApiService.setAgentReady(activeBot.assignedAgent);
        }
      }
      
      // Simulate call initiation - in real implementation, this would trigger Vicidial dialing
      // For now, we'll just log and prepare for incoming call handling
      const simulatedCallId = `call_${botId}_${Date.now()}`;
      
      logger.info(`Bot ${botId} ready for next call. Simulated call ID: ${simulatedCallId}`);
      
      // Update bot statistics
      activeBot.totalDialAttempts = (activeBot.totalDialAttempts || 0) + 1;
      activeBot.lastDialAttempt = new Date();
      
      // Schedule next dial
      this.scheduleNextDial(botId, 15000); // 15 second interval between dial attempts
      
    } catch (error) {
      logger.error(`Error during dial attempt for bot ${botId}:`, error);
      // Continue with next scheduled dial
      this.scheduleNextDial(botId, 20000);
    }
  }

  async stopBot(botId) {
    try {
      const activeBot = this.activeBots.get(botId);
      if (activeBot) {
        // Stop auto-dialing
        activeBot.autoDialingActive = false;
        
        // Logout agent using API instead of closing browser session
        if (activeBot.assignedAgent) {
          try {
            await vicidialApiService.logoutAgent(activeBot.assignedAgent);
            logger.info(`Logged out agent ${activeBot.assignedAgent} for bot ${botId}`);
          } catch (logoutError) {
            logger.warn(`Failed to logout agent ${activeBot.assignedAgent} for bot ${botId}:`, logoutError.message);
          }
        }
      }
      
      // Stop all active calls for this bot
      const botSessions = Array.from(this.callSessions.entries())
        .filter(([sessionId, session]) => session.botId === botId);

      for (const [sessionId, session] of botSessions) {
        await this.endCall(sessionId);
      }

      // Remove from active bots
      this.activeBots.delete(botId);

      // Update bot status in database
      await this.updateBot(botId, { 
        isActive: false,
        lastStopped: new Date(),
        vicidialSessionId: null
      });

      logger.info(`Bot stopped: ${botId}`);
      return { success: true, botId };
    } catch (error) {
      logger.error('Failed to stop bot:', error);
      throw error;
    }
  }

  async handleIncomingCall(callId, botId, callData) {
    try {
      const bot = this.activeBots.get(botId);
      if (!bot) {
        throw new Error(`Bot not active: ${botId}`);
      }

      // Create call session
      const session = {
        callId,
        botId,
        startTime: new Date(),
        status: 'connected',
        callData,
        conversationHistory: [],
        currentIntent: null,
        retryCount: 0,
        isUserSpeaking: false,
        lastActivity: new Date()
      };

      this.callSessions.set(callId, session);
      this.conversationStates.set(callId, { phase: 'welcome', waitingForInput: false });

      // Update bot active calls count
      bot.activeCallsCount++;

      // Start conversation with welcome message
      await this.startConversation(callId);

      logger.info(`Incoming call handled - Bot: ${botId}, Call: ${callId}`);
      return { success: true, callId, botId };
    } catch (error) {
      logger.error('Failed to handle incoming call:', error);
      throw error;
    }
  }

  async startConversation(callId) {
    try {
      const session = this.callSessions.get(callId);
      const bot = this.activeBots.get(session.botId);
      
      if (!session || !bot) {
        throw new Error(`Invalid session or bot for call: ${callId}`);
      }

      // CRITICAL FIX: Always speak first, don't wait for customer input
      logger.info(`[BOT-SERVICE] Starting proactive conversation for call: ${callId}`);
      
      // Extract welcome message from script
      const welcomeMessage = this.extractWelcomeMessage(bot.script);
      
      // Generate speech audio
      const audioData = await ttsService.synthesizeSpeech(welcomeMessage, {
        voice: bot.voice,
        ...bot.ttsConfig
      });

      // CRITICAL: Play audio to actual phone call immediately
      try {
        const audioPlayResult = await audioBridgeService.playAudioToCall(
          callId, 
          audioData, 
          bot.assignedAgent, 
          bot.vicidialSessionId
        );
        
        if (audioPlayResult.success) {
          logger.info(`[BOT-SERVICE] ✅ Bot proactively spoke to call ${callId} via ${audioPlayResult.method}`);
        } else {
          logger.warn(`[BOT-SERVICE] ⚠️ Failed to play bot audio to call ${callId}, but continuing conversation`);
        }
      } catch (audioError) {
        logger.error(`[BOT-SERVICE] ❌ Error playing bot audio to call ${callId}:`, audioError);
        // Continue conversation even if audio playback fails
      }

      // Add to conversation history
      session.conversationHistory.push({
        type: 'bot',
        message: welcomeMessage,
        timestamp: new Date(),
        audioGenerated: true,
        audioPlayedToCall: true,
        proactive: true // Mark as proactive speech
      });

      // Update conversation state to listening mode
      this.conversationStates.set(callId, { 
        phase: 'listening', 
        waitingForInput: true,
        lastBotMessage: welcomeMessage,
        botHasSpokenFirst: true, // Mark that bot has spoken first
        conversationStarted: new Date()
      });

      // Start STT for user response
      await sttService.startStreamingRecognition(callId, {
        sttConfig: bot.sttConfig
      });

      logger.info(`[BOT-SERVICE] ✅ Proactive conversation started for call: ${callId}`);
      
      return {
        success: true,
        audioData,
        message: welcomeMessage,
        proactive: true
      };
    } catch (error) {
      logger.error('[BOT-SERVICE] Failed to start conversation:', error);
      throw error;
    }
  }

  async processUserInput(callId, transcript, confidence) {
    try {
      const session = this.callSessions.get(callId);
      const bot = this.activeBots.get(session.botId);
      const conversationState = this.conversationStates.get(callId);
      
      if (!session || !bot || !conversationState) {
        throw new Error(`Invalid session data for call: ${callId}`);
      }

      // Add user input to conversation history
      session.conversationHistory.push({
        type: 'user',
        message: transcript,
        confidence,
        timestamp: new Date()
      });

      // Process intent
      const intent = await this.processIntent(transcript, bot.intents);
      session.currentIntent = intent;

      // Determine bot response based on intent
      const botResponse = await this.generateBotResponse(session, bot, intent);

      // Execute call action if needed
      if (intent && intent.action) {
        await this.executeCallAction(callId, intent.action, session);
      }

      // Generate TTS audio for response
      const audioData = await ttsService.synthesizeSpeech(botResponse, {
        voice: bot.voice,
        ...bot.ttsConfig
      });

      // CRITICAL: Play bot response audio to actual phone call
      try {
        const audioPlayResult = await audioBridgeService.playAudioToCall(
          callId, 
          audioData, 
          bot.assignedAgent, 
          bot.vicidialSessionId
        );
        
        if (audioPlayResult.success) {
          logger.info(`Bot response audio successfully played to call ${callId} via ${audioPlayResult.method}`);
        } else {
          logger.warn(`Failed to play bot response audio to call ${callId}, but continuing conversation`);
        }
      } catch (audioError) {
        logger.error(`Error playing bot response audio to call ${callId}:`, audioError);
        // Continue conversation even if audio playback fails
      }

      // Add bot response to conversation history
      session.conversationHistory.push({
        type: 'bot',
        message: botResponse,
        timestamp: new Date(),
        audioGenerated: true,
        audioPlayedToCall: true,
        intent: intent
      });

      // Update conversation state
      conversationState.phase = 'listening';
      conversationState.waitingForInput = true;
      conversationState.lastBotMessage = botResponse;

      // Reset retry count on successful interaction
      session.retryCount = 0;
      session.lastActivity = new Date();

      logger.info(`User input processed for call: ${callId}, Intent: ${intent?.name || 'none'}`);
      
      return {
        success: true,
        botResponse,
        audioData,
        intent,
        shouldContinue: intent?.action !== 'end_call'
      };
    } catch (error) {
      logger.error('Failed to process user input:', error);
      throw error;
    }
  }

  async processIntent(transcript, intents) {
    try {
      const normalizedTranscript = transcript.toLowerCase().trim();
      
      // Simple intent matching based on keywords
      for (const intent of intents) {
        const keywords = intent.keywords || [];
        const hasKeyword = keywords.some(keyword => 
          normalizedTranscript.includes(keyword.toLowerCase())
        );
        
        if (hasKeyword) {
          return {
            name: intent.name,
            action: intent.action,
            response: intent.response,
            confidence: 0.8 // Simple confidence score
          };
        }
      }

      // No intent matched
      return null;
    } catch (error) {
      logger.error('Failed to process intent:', error);
      return null;
    }
  }

  async generateBotResponse(session, bot, intent) {
    try {
      // If intent matched, use intent response
      if (intent && intent.response) {
        return intent.response;
      }

      // Fallback responses based on retry count
      if (session.retryCount === 0) {
        return "I didn't quite understand that. Could you please repeat or rephrase your response?";
      } else if (session.retryCount === 1) {
        return "I'm having trouble understanding. Could you please speak more clearly?";
      } else {
        return "I'm sorry, but I'm having difficulty understanding your response. Let me transfer you to a human agent.";
      }
    } catch (error) {
      logger.error('Failed to generate bot response:', error);
      return "I'm experiencing some technical difficulties. Please hold on.";
    }
  }

  async executeCallAction(callId, action, session) {
    try {
      switch (action) {
        case 'transfer':
          await this.transferCall(callId);
          break;
        case 'end_call':
          // Use the comprehensive call completion method
          await this.completeCallWithDisposition(callId, 'SALE');
          break;
        case 'end_call_with_disposition':
          const disposition = session.disposition || 'SALE';
          await this.completeCallWithDisposition(callId, disposition);
          break;
        case 'hold':
          await this.holdCall(callId);
          break;
        case 'collect_info':
          await this.collectInformation(callId);
          break;
        case 'transfer_conference':
          // Conference transfer using API
          const bot = this.activeBots.get(session.botId);
          if (bot && bot.assignedAgent) {
            await vicidialApiService.dialWithCustomer(bot.assignedAgent, '002');
          }
          break;
        case 'hangup_transfer':
          // Hangup transfer line
          const botHangup = this.activeBots.get(session.botId);
          if (botHangup && botHangup.assignedAgent) {
            await vicidialApiService.hangupTransfer(botHangup.assignedAgent);
          }
          break;
        case 'pause_agent':
          // Pause agent
          const botPause = this.activeBots.get(session.botId);
          if (botPause && botPause.assignedAgent) {
            await vicidialApiService.pauseAgent(botPause.assignedAgent);
          }
          break;
        case 'resume_agent':
          // Resume agent (make ready)
          const botResume = this.activeBots.get(session.botId);
          if (botResume && botResume.assignedAgent) {
            await vicidialApiService.resumeAgent(botResume.assignedAgent);
          }
          break;
        default:
          logger.warn(`Unknown call action: ${action}`);
      }
    } catch (error) {
      logger.error(`Failed to execute call action ${action}:`, error);
      throw error;
    }
  }

async transferCall(callId) {
    try {
      const session = this.callSessions.get(callId);
      if (!session) {
        throw new Error(`Session not found for call: ${callId}`);
      }

      const bot = this.activeBots.get(session.botId);
      if (!bot || !bot.assignedAgent) {
        throw new Error('Assigned agent not found for bot.');
      }

      // Use vicidialApiService to transfer call
      await vicidialApiService.blindTransfer(bot.assignedAgent, '002'); // Example transfer to a number or group

      // Update session status
      session.status = 'transferred';
      session.endTime = new Date();

      // Log call completion
      await this.logCallCompletion(callId, 'transferred');

      logger.info(`Call transferred: ${callId}`);
      return { success: true, action: 'transferred' };
    } catch (error) {
      logger.error('Failed to transfer call:', error);
      throw error;
    }
  }

async endCall(callId) {
    try {
      const session = this.callSessions.get(callId);
      if (!session) {
        throw new Error(`Session not found for call: ${callId}`);
      }

      const bot = this.activeBots.get(session.botId);
      if (!bot || !bot.assignedAgent) {
        throw new Error('Assigned agent not found for bot.');
      }

      // Use vicidialApiService to hang up
      await vicidialApiService.hangupCall(bot.assignedAgent);

      // Stop STT if active
      sttService.stopStreamingRecognition(callId);

      // Update session status
      session.status = 'ended';
      session.endTime = new Date();

      // Update bot statistics
      if (bot) {
        bot.activeCallsCount--;
        bot.totalCallsHandled++;
      }

      // Log call completion
      await this.logCallCompletion(callId, 'ended');

      // Clean up session
      this.callSessions.delete(callId);
      this.conversationStates.delete(callId);

      logger.info(`Call ended: ${callId}`);
      return { success: true, action: 'ended' };
    } catch (error) {
      logger.error('Failed to end call:', error);
      throw error;
    }
  }

async holdCall(callId) {
    try {
      const session = this.callSessions.get(callId);
      if (!session) {
        throw new Error(`Session not found for call: ${callId}`);
      }

      const bot = this.activeBots.get(session.botId);
      if (!bot || !bot.assignedAgent) {
        throw new Error('Assigned agent not found for bot.');
      }

      // Hold call using vicidialApiService
      await vicidialApiService.parkCustomer(bot.assignedAgent);

      // Update session status
      session.status = 'on_hold';

      logger.info(`Call put on hold: ${callId}`);
      return { success: true, action: 'hold' };
    } catch (error) {
      logger.error('Failed to hold call:', error);
      throw error;
    }
  }

  async collectInformation(callId) {
    // Placeholder for information collection logic
    logger.info(`Collecting information for call: ${callId}`);
    return { success: true, action: 'collect_info' };
  }

  /**
   * Complete call with disposition and make agent ready
   */
  async completeCallWithDisposition(callId, disposition = 'SALE') {
    try {
      const session = this.callSessions.get(callId);
      if (!session) {
        throw new Error(`Session not found for call: ${callId}`);
      }

      const bot = this.activeBots.get(session.botId);
      if (!bot || !bot.assignedAgent) {
        throw new Error('Assigned agent not found for bot.');
      }

      logger.info(`Completing call ${callId} with disposition ${disposition} for agent ${bot.assignedAgent}`);

      // Use the complete call flow from vicidialApiService
      const result = await vicidialApiService.completeCallFlow(bot.assignedAgent, disposition);

      // Stop STT if active
      sttService.stopStreamingRecognition(callId);

      // Update session status
      session.status = 'completed';
      session.endTime = new Date();
      session.disposition = disposition;

      // Update bot statistics
      if (bot) {
        bot.activeCallsCount--;
        bot.totalCallsHandled++;
      }

      // Log call completion
      await this.logCallCompletion(callId, 'completed');

      // Clean up session
      this.callSessions.delete(callId);
      this.conversationStates.delete(callId);

      logger.info(`Call completed successfully: ${callId} with disposition: ${disposition}`);
      return { 
        success: true, 
        action: 'completed', 
        disposition,
        apiResult: result
      };
    } catch (error) {
      logger.error('Failed to complete call with disposition:', error);
      throw error;
    }
  }

  /**
   * Make agent ready for next call
   */
  async makeAgentReady(botId) {
    try {
      const activeBot = this.activeBots.get(botId);
      if (!activeBot || !activeBot.assignedAgent) {
        throw new Error(`Bot ${botId} not found or no assigned agent`);
      }

      logger.info(`Making agent ${activeBot.assignedAgent} ready for next call`);
      
      // Use the force agent ready method to ensure agent is available
      const result = await vicidialApiService.forceAgentReady(activeBot.assignedAgent);
      
      logger.info(`Agent ${activeBot.assignedAgent} is now ready for next call`);
      return result;
    } catch (error) {
      logger.error(`Failed to make agent ready for bot ${botId}:`, error);
      throw error;
    }
  }

  async logCallCompletion(callId, action) {
    try {
      const session = this.callSessions.get(callId);
      if (!session) return;

      const callLog = {
        callId,
        botId: session.botId,
        startTime: session.startTime,
        endTime: session.endTime || new Date(),
        duration: (session.endTime || new Date()) - session.startTime,
        action,
        conversationHistory: session.conversationHistory,
        finalIntent: session.currentIntent,
        retryCount: session.retryCount
      };

      await createDocument(COLLECTIONS.CALL_LOGS, callLog);
      logger.info(`Call logged: ${callId}`);
    } catch (error) {
      logger.error('Failed to log call completion:', error);
    }
  }

  extractWelcomeMessage(script) {
    // Simple extraction - in production, this would be more sophisticated
    const lines = script.split('\n');
    const welcomeLine = lines.find(line => line.toLowerCase().includes('welcome') || line.toLowerCase().includes('hello'));
    return welcomeLine || "Hello! Thank you for calling. How can I help you today?";
  }

  getActiveBot(botId) {
    return this.activeBots.get(botId);
  }

  getAllActiveBots() {
    return Array.from(this.activeBots.values());
  }

  getCallSession(callId) {
    return this.callSessions.get(callId);
  }

  getAllCallSessions() {
    return Array.from(this.callSessions.values());
  }

  async cleanup() {
    // End all active calls
    for (const callId of this.callSessions.keys()) {
      await this.endCall(callId);
    }

    // Stop all active bots
    for (const botId of this.activeBots.keys()) {
      await this.stopBot(botId);
    }

    logger.info('Bot service cleanup completed');
  }
}

module.exports = new BotService();
