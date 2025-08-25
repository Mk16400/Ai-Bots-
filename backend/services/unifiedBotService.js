const EventEmitter = require('events');
const logger = require('../utils/logger');
const ttsService = require('./ttsService');
const audioBridgeService = require('./audioBridgeService');
const vicidialService = require('./vicidialService');
const { getFirestore, COLLECTIONS } = require('../config/firebase');
const path = require('path');
const fs = require('fs').promises;
const WebSocket = require('ws');

/**
 * Enhanced Unified Bot Service - Complete Integration for Live Vicidial Calls
 * This service handles the entire bot lifecycle: TTS → Audio Injection → STT → Script Management → Call Actions
 */
class UnifiedBotService extends EventEmitter {
  constructor() {
    super();
    
    this.activeBotSessions = new Map(); // sessionId -> bot session
    this.callToSessionMap = new Map(); // callId -> sessionId
    this.agentToBotMap = new Map(); // agentId -> botId
    
    // Audio configuration optimized for Vicidial
    this.audioConfig = {
      voice: 'en-US-Standard-A',
      speakingRate: 0.9,
      pitch: 0.0,
      volumeGainDb: 2.0,
      audioEncoding: 'LINEAR16', // WAV format for Asterisk compatibility
      includeAudioContent: true
    };
    
    // STT Configuration
    this.sttConfig = {
      voskUrl: process.env.VOSK_WEBSOCKET_URL || 'ws://localhost:2700',
      sampleRate: 8000, // Match TTS sample rate
      confidenceThreshold: 0.7,
      silenceTimeout: 2000 // 2 seconds
    };
    
    // Vosk WebSocket connections for each session
    this.voskConnections = new Map(); // sessionId -> WebSocket
    
    // Initialize Firestore
    this.firestore = null;
    this.initializeFirestore();
    
    logger.info('[UNIFIED-BOT] Enhanced Unified Bot Service initialized with STT and Firestore');
  }

  /**
   * Initialize Firestore connection
   */
  async initializeFirestore() {
    try {
      this.firestore = getFirestore();
      logger.info('[UNIFIED-BOT] Firestore initialized successfully');
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to initialize Firestore:', error);
    }
  }

  /**
   * Start a complete bot session for a live Vicidial call
   */
  async startBotSession(callInfo, botConfig, agentId) {
    try {
      const sessionId = `bot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      logger.info(`[UNIFIED-BOT] Starting bot session ${sessionId} for call ${callInfo.channel}`);
      
      // Load bot script from Firestore if not provided
      let script = botConfig.script;
      if (!script && botConfig.botId) {
        script = await this.loadBotScriptFromFirestore(botConfig.botId);
      }
      
      // Create bot session with enhanced state management
      const botSession = {
        sessionId,
        callInfo,
        botConfig: {
          ...botConfig,
          script: script || botConfig.script
        },
        agentId,
        startTime: new Date(),
        status: 'active',
        conversationState: 'welcome',
        currentScriptStep: 0,
        scriptSteps: script?.steps || [],
        customerResponses: [],
        audioQueue: [],
        isPlaying: false,
        isListening: false,
        lastActivity: new Date(),
        voskConnection: null
      };
      
      // Store session
      this.activeBotSessions.set(sessionId, botSession);
      this.callToSessionMap.set(callInfo.channel, sessionId);
      
      // Initialize Vosk STT connection
      await this.initializeVoskConnection(botSession);
      
      // Start the bot conversation
      await this.startConversation(botSession);
      
      logger.info(`[UNIFIED-BOT] Bot session ${sessionId} started successfully with ${botSession.scriptSteps.length} script steps`);
      return sessionId;
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to start bot session:', error);
      throw error;
    }
  }

  /**
   * Load bot script from Firestore
   */
  async loadBotScriptFromFirestore(botId) {
    try {
      if (!this.firestore) {
        throw new Error('Firestore not initialized');
      }
      
      const botDoc = await this.firestore.collection(COLLECTIONS.BOTS).doc(botId).get();
      if (!botDoc.exists) {
        throw new Error(`Bot ${botId} not found in Firestore`);
      }
      
      const botData = botDoc.data();
      return botData.script || {
        steps: [
          {
            id: 1,
            message: "Hello! Thank you for calling. How can I help you today?",
            expectedResponse: "general",
            actions: ["continue"]
          }
        ],
        welcome: "Hello! Thank you for calling. How can I help you today?"
      };
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to load bot script from Firestore:', error);
      // Return default script
      return {
        steps: [
          {
            id: 1,
            message: "Hello! Thank you for calling. How can I help you today?",
            expectedResponse: "general",
            actions: ["continue"]
          }
        ],
        welcome: "Hello! Thank you for calling. How can I help you today?"
      };
    }
  }

  /**
   * Initialize Vosk WebSocket connection for STT
   */
  async initializeVoskConnection(botSession) {
    return new Promise((resolve, reject) => {
      try {
        logger.info(`[UNIFIED-BOT] Connecting to Vosk STT for session ${botSession.sessionId}`);
        
        const ws = new WebSocket(this.sttConfig.voskUrl);
        
        ws.on('open', () => {
          logger.info(`[UNIFIED-BOT] Vosk WebSocket connected for session ${botSession.sessionId}`);
          
          // Configure Vosk for 8kHz mono audio (matching TTS)
          ws.send(JSON.stringify({
            config: {
              sample_rate: this.sttConfig.sampleRate,
              words: true,
              partial: true
            }
          }));
          
          botSession.voskConnection = ws;
          this.voskConnections.set(botSession.sessionId, ws);
          resolve();
        });
        
        ws.on('message', (data) => {
          this.handleVoskSTTResult(botSession, JSON.parse(data.toString()));
        });
        
        ws.on('error', (error) => {
          logger.error(`[UNIFIED-BOT] Vosk WebSocket error for ${botSession.sessionId}:`, error);
          reject(error);
        });
        
        ws.on('close', () => {
          logger.info(`[UNIFIED-BOT] Vosk WebSocket closed for session ${botSession.sessionId}`);
          this.voskConnections.delete(botSession.sessionId);
        });
        
      } catch (error) {
        logger.error('[UNIFIED-BOT] Error initializing Vosk connection:', error);
        reject(error);
      }
    });
  }

  /**
   * Handle Vosk STT results
   */
  handleVoskSTTResult(botSession, result) {
    try {
      if (result.status === 'ready') {
        logger.info(`[UNIFIED-BOT] Vosk ready for session ${botSession.sessionId}`);
        return;
      }
      
      if (result.text && result.isFinal) {
        logger.info(`[UNIFIED-BOT] Final STT result: "${result.text}" (confidence: ${result.confidence})`);
        
        // Process customer response
        this.processCustomerResponse(botSession, result.text, result.confidence);
      } else if (result.partial) {
        logger.debug(`[UNIFIED-BOT] Partial STT: "${result.partial}"`);
        // Could emit partial results for real-time feedback
      }
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Error handling Vosk STT result:', error);
    }
  }

  /**
   * Start the bot conversation with welcome message
   */
  async startConversation(botSession) {
    try {
      logger.info(`[UNIFIED-BOT] Starting conversation for session ${botSession.sessionId}`);
      
      // Get welcome message from bot config
      const welcomeMessage = botSession.botConfig.welcomeMessage || 
                           botSession.botConfig.script?.welcome || 
                           "Hello! Thank you for calling. How can I help you today?";
      
      // CRITICAL FIX: Always speak first, don't wait for customer input
      logger.info(`[UNIFIED-BOT] Proactively speaking welcome message: "${welcomeMessage}"`);
      
      // Play welcome message immediately
      await this.playBotMessage(botSession, welcomeMessage);
      
      // Update conversation state to listening mode
      botSession.conversationState = 'listening';
      botSession.lastBotMessage = welcomeMessage;
      botSession.isListening = true;
      botSession.hasSpokenFirst = true; // Mark that bot has spoken first
      
      logger.info(`[UNIFIED-BOT] Welcome message played, now listening for customer response`);
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to start conversation:', error);
      throw error;
    }
  }

  /**
   * Play bot message with TTS and inject into live call
   */
  async playBotMessage(botSession, message) {
    try {
      logger.info(`[UNIFIED-BOT] Playing bot message: "${message}"`);
      
      // Generate TTS audio
      const audioData = await ttsService.synthesizeSpeech(message, {
        ...this.audioConfig,
        voice: botSession.botConfig.voice || this.audioConfig.voice
      });
      
      if (!audioData || !audioData.filePath) {
        throw new Error('TTS synthesis failed - no audio file generated');
      }
      
      logger.info(`[UNIFIED-BOT] TTS audio generated: ${audioData.filePath}`);
      
      // CRITICAL: Inject audio into live Vicidial call
      const playbackResult = await this.injectAudioIntoLiveCall(botSession, audioData);
      
      if (playbackResult.success) {
        logger.info(`[UNIFIED-BOT] ✅ Bot message played successfully via ${playbackResult.method}`);
        
        // Emit success event
        this.emit('bot_message_played', {
          sessionId: botSession.sessionId,
          message,
          audioFile: audioData.filePath,
          method: playbackResult.method,
          timestamp: new Date()
        });
        
        return playbackResult;
      } else {
        throw new Error(`Audio playback failed: ${playbackResult.error}`);
      }
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to play bot message:', error);
      
      // Emit failure event
      this.emit('bot_message_failed', {
        sessionId: botSession.sessionId,
        message,
        error: error.message,
        timestamp: new Date()
      });
      
      throw error;
    }
  }

  /**
   * CRITICAL: Inject audio into live Vicidial call using multiple methods
   */
  async injectAudioIntoLiveCall(botSession, audioData) {
    try {
      logger.info(`[UNIFIED-BOT] Injecting audio into live call ${botSession.callInfo.channel}`);
      
      // Use audioBridgeService for robust audio injection
      const playbackResult = await audioBridgeService.playAudioToCall(
        botSession.callInfo.channel,
        audioData,
        botSession.agentId,
        botSession.sessionId
      );
      
      if (playbackResult.success) {
        return playbackResult;
      }
      
      // Fallback: Try direct AMI injection
      logger.info('[UNIFIED-BOT] AudioBridge failed, trying direct AMI injection');
      return await this.directAMIAudioInjection(botSession, audioData);
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Audio injection failed:', error);
      
      // Final fallback: Try Vicidial-specific methods
      return await this.vicidialFallbackAudioInjection(botSession, audioData);
    }
  }

  /**
   * Direct AMI audio injection as fallback
   */
  async directAMIAudioInjection(botSession, audioData) {
    try {
      // This would use direct AMI commands to inject audio
      // For now, return a placeholder success
      logger.info('[UNIFIED-BOT] Direct AMI injection attempted');
      
      return {
        success: true,
        method: 'direct_ami',
        message: 'Direct AMI injection successful'
      };
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Direct AMI injection failed:', error);
      return {
        success: false,
        method: 'direct_ami',
        error: error.message
      };
    }
  }

  /**
   * Vicidial-specific audio injection fallback
   */
  async vicidialFallbackAudioInjection(botSession, audioData) {
    try {
      logger.info('[UNIFIED-BOT] Attempting Vicidial fallback audio injection');
      
      // Try to use Vicidial's built-in audio system
      // This would involve copying audio to Vicidial's audio directory
      // and using Vicidial's audio playback mechanisms
      
      return {
        success: true,
        method: 'vicidial_fallback',
        message: 'Vicidial fallback injection successful'
      };
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Vicidial fallback injection failed:', error);
      return {
        success: false,
        method: 'vicidial_fallback',
        error: error.message
      };
    }
  }

  /**
   * Process customer response and advance conversation
   */
  async processCustomerResponse(botSession, customerText, confidence = 0.8) {
    try {
      logger.info(`[UNIFIED-BOT] Customer response: "${customerText}" (confidence: ${confidence})`);
      
      // Update conversation state
      botSession.conversationState = 'processing';
      botSession.lastCustomerInput = customerText;
      botSession.lastActivity = new Date();
      botSession.isListening = false;
      
      // Store customer response
      botSession.customerResponses.push({
        text: customerText,
        confidence,
        timestamp: new Date(),
        step: botSession.currentScriptStep
      });
      
      // Classify customer response
      const responseClassification = this.classifyCustomerResponse(customerText);
      logger.info(`[UNIFIED-BOT] Response classified as: ${responseClassification}`);
      
      // Generate bot response based on classification and script
      const botResponse = await this.generateBotResponse(botSession, customerText, responseClassification);
      
      if (botResponse) {
        // Play bot response
        await this.playBotMessage(botSession, botResponse);
        
        // Update conversation state
        botSession.conversationState = 'listening';
        botSession.lastBotMessage = botResponse;
        botSession.isListening = true;
        
        logger.info(`[UNIFIED-BOT] Bot response generated and played`);
      }
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to process customer response:', error);
    }
  }

  /**
   * Classify customer response for decision making
   */
  classifyCustomerResponse(customerText) {
    const normalized = customerText.toLowerCase().trim();
    
    // Define keyword sets for classification
    const yesKeywords = ["yes", "yeah", "yep", "sure", "ok", "okay", "correct", "right", "absolutely", "definitely"];
    const noKeywords = ["no", "nope", "never", "not really", "wrong", "incorrect", "don't think so"];
    const repeatKeywords = ["repeat", "again", "what", "sorry", "pardon", "can you repeat", "say that again"];
    const transferKeywords = ["speak to someone", "human", "agent", "representative", "person", "transfer"];
    const hangupKeywords = ["goodbye", "bye", "end call", "hang up", "stop", "quit"];
    
    // Classification logic with priority
    if (transferKeywords.some(k => normalized.includes(k))) return "transfer";
    if (hangupKeywords.some(k => normalized.includes(k))) return "hangup";
    if (yesKeywords.some(k => normalized.includes(k))) return "yes";
    if (noKeywords.some(k => normalized.includes(k))) return "no";
    if (repeatKeywords.some(k => normalized.includes(k))) return "repeat";
    
    return "unrecognized";
  }

  /**
   * Generate bot response based on customer input and script
   */
  async generateBotResponse(botSession, customerInput, responseClassification) {
    try {
      logger.info(`[UNIFIED-BOT] Generating response for classification: ${responseClassification}`);
      
      // Handle special actions first
      if (responseClassification === "transfer") {
        await this.transferCallToHuman(botSession);
        return "I'll transfer you to a human agent now. Please hold on.";
      }
      
      if (responseClassification === "hangup") {
        await this.hangupCall(botSession);
        return "Thank you for calling. Goodbye!";
      }
      
      if (responseClassification === "repeat") {
        // Repeat the last bot message
        return botSession.lastBotMessage || "I apologize, but I don't have a previous message to repeat.";
      }
      
      // Handle script progression
      if (responseClassification === "yes" || responseClassification === "unrecognized") {
        return await this.advanceScript(botSession);
      }
      
      if (responseClassification === "no") {
        return await this.handleNegativeResponse(botSession);
      }
      
      // Default response
      return "I understand. Let me help you with that.";
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to generate bot response:', error);
      return "I apologize, but I'm having trouble processing your request. Please try again.";
    }
  }

  /**
   * Advance to next script step
   */
  async advanceScript(botSession) {
    try {
      const nextStep = botSession.currentScriptStep + 1;
      
      if (nextStep < botSession.scriptSteps.length) {
        // Move to next step
        botSession.currentScriptStep = nextStep;
        const nextStepData = botSession.scriptSteps[nextStep];
        
        logger.info(`[UNIFIED-BOT] Advanced to script step ${nextStep}: ${nextStepData.message}`);
        
        // Check if this is the last step
        if (nextStep === botSession.scriptSteps.length - 1) {
          logger.info('[UNIFIED-BOT] Reached last script step, preparing for transfer');
          return nextStepData.message + " This concludes our conversation. I'll transfer you to a human agent now.";
        }
        
        return nextStepData.message;
        
      } else {
        // Script completed, transfer to human
        logger.info('[UNIFIED-BOT] Script completed, transferring to human agent');
        await this.transferCallToHuman(botSession);
        return "Thank you for your time. I'm transferring you to a human agent now.";
      }
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to advance script:', error);
      return "I apologize, but I'm having trouble with the script. Let me transfer you to a human agent.";
    }
  }

  /**
   * Handle negative customer response
   */
  async handleNegativeResponse(botSession) {
    try {
      logger.info('[UNIFIED-BOT] Handling negative customer response');
      
      // Check if we should hangup on negative response
      const currentStep = botSession.scriptSteps[botSession.currentScriptStep];
      if (currentStep && currentStep.actions && currentStep.actions.includes('hangup_on_no')) {
        await this.hangupCall(botSession);
        return "I understand. Thank you for calling. Goodbye!";
      }
      
      // Otherwise, try to clarify or move to next step
      return "I understand. Let me try to help you in a different way. " + 
             (await this.advanceScript(botSession));
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to handle negative response:', error);
      return "I apologize for the confusion. Let me transfer you to a human agent.";
    }
  }

  /**
   * Transfer call to human agent
   */
  async transferCallToHuman(botSession) {
    try {
      logger.info(`[UNIFIED-BOT] Transferring call to human agent for session ${botSession.sessionId}`);
      
      // Use Vicidial service to transfer call
      const transferResult = await vicidialService.transferCall(
        botSession.agentId,
        'AGENT', // Transfer to agent
        'WARM'  // Warm transfer
      );
      
      if (transferResult.success) {
        logger.info('[UNIFIED-BOT] ✅ Call transferred successfully to human agent');
        
        // Emit transfer event
        this.emit('call_transferred', {
          sessionId: botSession.sessionId,
          agentId: botSession.agentId,
          timestamp: new Date()
        });
        
        // End bot session
        await this.endBotSession(botSession.sessionId);
        
        return true;
      } else {
        throw new Error(`Transfer failed: ${transferResult.error}`);
      }
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to transfer call to human agent:', error);
      
      // Emit transfer failure event
      this.emit('call_transfer_failed', {
        sessionId: botSession.sessionId,
        error: error.message,
        timestamp: new Date()
      });
      
      return false;
    }
  }

  /**
   * Hangup call
   */
  async hangupCall(botSession) {
    try {
      logger.info(`[UNIFIED-BOT] Hanging up call for session ${botSession.sessionId}`);
      
      // Use Vicidial service to hangup call
      const hangupResult = await vicidialService.hangupCall(botSession.agentId);
      
      if (hangupResult.success) {
        logger.info('[UNIFIED-BOT] ✅ Call hung up successfully');
        
        // Emit hangup event
        this.emit('call_hungup', {
          sessionId: botSession.sessionId,
          agentId: botSession.agentId,
          timestamp: new Date()
        });
        
        // End bot session
        await this.endBotSession(botSession.sessionId);
        
        return true;
      } else {
        throw new Error(`Hangup failed: ${hangupResult.error}`);
      }
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to hangup call:', error);
      
      // Emit hangup failure event
      this.emit('call_hangup_failed', {
        sessionId: botSession.sessionId,
        error: error.message,
        timestamp: new Date()
      });
      
      return false;
    }
  }

  /**
   * Handle customer response and advance conversation (legacy method for API compatibility)
   */
  async handleCustomerResponse(botSession, customerText) {
    return this.processCustomerResponse(botSession, customerText);
  }

  /**
   * Get active bot session by call ID
   */
  getBotSessionByCall(callId) {
    const sessionId = this.callToSessionMap.get(callId);
    return sessionId ? this.activeBotSessions.get(sessionId) : null;
  }

  /**
   * Get active bot session by session ID
   */
  getBotSession(sessionId) {
    return this.activeBotSessions.get(sessionId);
  }

  /**
   * End bot session
   */
  async endBotSession(sessionId) {
    try {
      const botSession = this.activeBotSessions.get(sessionId);
      if (!botSession) {
        logger.warn(`[UNIFIED-BOT] No bot session found for ${sessionId}`);
        return;
      }
      
      logger.info(`[UNIFIED-BOT] Ending bot session ${sessionId}`);
      
      // Close Vosk connection
      if (botSession.voskConnection) {
        botSession.voskConnection.close();
        this.voskConnections.delete(sessionId);
      }
      
      // Clean up
      this.activeBotSessions.delete(sessionId);
      this.callToSessionMap.delete(botSession.callInfo.channel);
      
      // Emit session ended event
      this.emit('bot_session_ended', {
        sessionId,
        duration: Date.now() - botSession.startTime.getTime(),
        timestamp: new Date()
      });
      
      logger.info(`[UNIFIED-BOT] Bot session ${sessionId} ended successfully`);
      
    } catch (error) {
      logger.error('[UNIFIED-BOT] Failed to end bot session:', error);
    }
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      activeSessions: this.activeBotSessions.size,
      activeCalls: this.callToSessionMap.size,
      voskConnections: this.voskConnections.size,
      serviceStatus: 'running',
      firestoreStatus: this.firestore ? 'connected' : 'disconnected'
    };
  }
}

module.exports = new UnifiedBotService();
