const { TextToSpeechClient } = require('@google-cloud/text-to-speech');
const { SpeechClient } = require('@google-cloud/speech');
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const logger = require('../utils/logger');
const VoskWebSocketClient = require('ws');

/**
 * Enhanced Audio Bot Service
 * Integrates the fixed TTS audio format with STT and script architecture
 */
class EnhancedAudioBotService extends EventEmitter {
  constructor() {
    super();
    
    // Initialize Google Cloud clients
    this.ttsClient = new TextToSpeechClient();
    this.sttClient = new SpeechClient();
    
    // Audio configuration - ASTERISK OPTIMIZED
    this.audioConfig = {
      tts: {
        audioEncoding: 'LINEAR16',
        sampleRateHertz: 8000,        // ← CRITICAL: Asterisk requirement
        languageCode: 'en-US',
        ssmlGender: 'FEMALE'
      },
      stt: {
        encoding: 'LINEAR16',
        sampleRateHertz: 8000,        // ← CRITICAL: Match TTS format
        languageCode: 'en-US',
        enableAutomaticPunctuation: true,
        enableWordTimeOffsets: true,
        maxAlternatives: 3
      }
    };
    
    // Bot session management
    this.activeBotSessions = new Map();
    this.callInteractionStates = new Map();
    
    // Audio file management
    this.audioOutputDir = './audio_output';
    this.audioCacheDir = './audio_cache';
    this.ensureAudioDirectories();
    
    // Vosk WebSocket for real-time STT
    this.voskWsUrl = 'ws://localhost:2700';
    this.voskConnections = new Map();
    
    logger.info('[ENHANCED-BOT] Enhanced Audio Bot Service initialized');
  }

  ensureAudioDirectories() {
    [this.audioOutputDir, this.audioCacheDir].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        logger.info(`[ENHANCED-BOT] Created directory: ${dir}`);
      }
    });
  }

  /**
   * Start a bot session for a call
   */
  async startBotSession(callInfo, botConfig) {
    try {
      logger.info(`[ENHANCED-BOT] Starting bot session for call ${callInfo.channel}`);
      
      const sessionId = this.generateSessionId(callInfo);
      
      const botSession = {
        sessionId,
        callInfo,
        botConfig,
        startTime: new Date(),
        currentState: 'initializing',
        conversationHistory: [],
        audioFiles: [],
        sttStream: null,
        voskConnection: null,
        interactionState: {
          awaitingResponse: false,
          currentScript: botConfig.script || 'Hello, how can I help you today?',
          scriptPosition: 0,
          responseTimeout: null
        }
      };
      
      this.activeBotSessions.set(sessionId, botSession);
      
      // Initialize audio services for this session
      await this.initializeBotAudio(botSession);
      
      // Start the conversation
      await this.startConversation(botSession);
      
      logger.info(`[ENHANCED-BOT] Bot session started: ${sessionId}`);
      return sessionId;
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error starting bot session:', error);
      throw error;
    }
  }

  /**
   * Initialize audio services for bot session
   */
  async initializeBotAudio(botSession) {
    try {
      logger.info(`[ENHANCED-BOT] Initializing audio for session ${botSession.sessionId}`);
      
      // Generate welcome audio with correct format
      const welcomeText = this.extractScriptText(botSession.botConfig.script);
      const audioFile = await this.generateTTSAudio(welcomeText, botSession.sessionId);
      
      if (audioFile) {
        botSession.audioFiles.push({
          type: 'welcome',
          text: welcomeText,
          filePath: audioFile,
          generated: new Date()
        });
        
        logger.info(`[ENHANCED-BOT] Welcome audio generated: ${audioFile}`);
      }
      
      // Initialize Vosk WebSocket for real-time STT
      await this.initializeVoskConnection(botSession);
      
      botSession.currentState = 'audio_ready';
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error initializing bot audio:', error);
      botSession.currentState = 'audio_error';
    }
  }

  /**
   * Generate TTS audio with Asterisk-compatible format
   */
  async generateTTSAudio(text, sessionId, intent = 'general') {
    try {
      logger.info(`[ENHANCED-BOT] Generating TTS for session ${sessionId}: "${text}"`);
      
      // Clean and prepare text
      const cleanText = this.cleanTextForTTS(text);
      
      if (!cleanText || cleanText.trim().length === 0) {
        logger.warn(`[ENHANCED-BOT] Empty text for TTS, skipping`);
        return null;
      }
      
      // Configure TTS request with ASTERISK-OPTIMIZED settings
      const request = {
        input: { text: cleanText },
        voice: {
          languageCode: this.audioConfig.tts.languageCode,
          name: 'en-US-Standard-A',
          ssmlGender: this.audioConfig.tts.ssmlGender
        },
        audioConfig: {
          audioEncoding: this.audioConfig.tts.audioEncoding,
          sampleRateHertz: this.audioConfig.tts.sampleRateHertz,  // 8000Hz for Asterisk
          // No audio effects - keep it simple for compatibility
        }
      };
      
      // Generate audio
      const [response] = await this.ttsClient.synthesizeSpeech(request);
      
      // Save to file with descriptive name
      const timestamp = Date.now();
      const filename = `bot_${sessionId}_${intent}_${timestamp}.wav`;
      const filePath = path.join(this.audioOutputDir, filename);
      
      fs.writeFileSync(filePath, response.audioContent, 'binary');
      
      // Log file details for debugging
      const stats = fs.statSync(filePath);
      const estimatedDuration = stats.size / (8000 * 2); // 8000Hz * 2 bytes/sample
      
      logger.info(`[ENHANCED-BOT] TTS audio generated:`);
      logger.info(`  • File: ${filename}`);
      logger.info(`  • Size: ${stats.size} bytes (${(stats.size / 1024).toFixed(1)} KB)`);
      logger.info(`  • Estimated duration: ${estimatedDuration.toFixed(1)}s`);
      logger.info(`  • Format: 8000Hz mono WAV (Asterisk compatible)`);
      
      return filePath;
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] TTS generation failed:', error);
      return null;
    }
  }

  /**
   * Initialize Vosk WebSocket connection for real-time STT
   */
  async initializeVoskConnection(botSession) {
    return new Promise((resolve, reject) => {
      try {
        logger.info(`[ENHANCED-BOT] Connecting to Vosk STT for session ${botSession.sessionId}`);
        
        const ws = new VoskWebSocketClient(this.voskWsUrl);
        
        ws.on('open', () => {
          logger.info(`[ENHANCED-BOT] Vosk WebSocket connected for session ${botSession.sessionId}`);
          
          // Configure Vosk for 8000Hz mono audio (matching TTS)
          ws.send(JSON.stringify({
            config: {
              sample_rate: 8000,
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
          logger.error(`[ENHANCED-BOT] Vosk WebSocket error for ${botSession.sessionId}:`, error);
          reject(error);
        });
        
        ws.on('close', () => {
          logger.info(`[ENHANCED-BOT] Vosk WebSocket closed for session ${botSession.sessionId}`);
          this.voskConnections.delete(botSession.sessionId);
        });
        
      } catch (error) {
        logger.error('[ENHANCED-BOT] Error initializing Vosk connection:', error);
        reject(error);
      }
    });
  }

  /**
   * Handle Vosk STT results
   */
  handleVoskSTTResult(botSession, result) {
    try {
      if (result.text && result.text.trim().length > 0) {
        logger.info(`[ENHANCED-BOT] STT Result for ${botSession.sessionId}: "${result.text}"`);
        
        // Add to conversation history
        botSession.conversationHistory.push({
          type: 'customer',
          text: result.text,
          timestamp: new Date(),
          confidence: result.conf || 0
        });
        
        // Process customer input and generate response
        this.processCustomerInput(botSession, result.text);
      } else if (result.partial) {
        // Handle partial results for real-time feedback
        logger.debug(`[ENHANCED-BOT] Partial STT for ${botSession.sessionId}: "${result.partial}"`);
        this.emit('stt_partial', {
          sessionId: botSession.sessionId,
          partial: result.partial
        });
      }
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error handling STT result:', error);
    }
  }

  /**
   * Process customer input and generate appropriate response
   */
  async processCustomerInput(botSession, customerText) {
    try {
      logger.info(`[ENHANCED-BOT] Processing customer input for ${botSession.sessionId}: "${customerText}"`);
      
      // Simple intent detection (can be enhanced with NLP)
      const intent = this.detectIntent(customerText, botSession.botConfig.intents || []);
      
      let responseText;
      let responseAction = 'continue';
      
      if (intent) {
        logger.info(`[ENHANCED-BOT] Intent detected: ${intent.name}`);
        responseText = intent.response || "I understand your request.";
        responseAction = intent.action || 'continue';
      } else {
        // Default response or script continuation
        responseText = this.getDefaultResponse(customerText, botSession);
      }
      
      // Generate and play response
      await this.generateAndPlayResponse(botSession, responseText, intent?.name || 'default');
      
      // Handle action
      await this.handleResponseAction(botSession, responseAction);
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error processing customer input:', error);
    }
  }

  /**
   * Detect intent from customer text
   */
  detectIntent(text, intents) {
    const lowerText = text.toLowerCase();
    
    return intents.find(intent => {
      return intent.keywords && intent.keywords.some(keyword => 
        lowerText.includes(keyword.toLowerCase())
      );
    });
  }

  /**
   * Get default response when no intent is matched
   */
  getDefaultResponse(customerText, botSession) {
    // Simple responses based on common patterns
    const lowerText = customerText.toLowerCase();
    
    if (lowerText.includes('hello') || lowerText.includes('hi')) {
      return "Hello! How can I help you today?";
    } else if (lowerText.includes('bye') || lowerText.includes('goodbye')) {
      return "Thank you for your time. Have a great day!";
    } else if (lowerText.includes('help')) {
      return "I'm here to help you. What would you like to know?";
    } else if (lowerText.includes('yes') || lowerText.includes('yeah')) {
      return "Great! Let me continue helping you.";
    } else if (lowerText.includes('no')) {
      return "I understand. Is there anything else I can help you with?";
    } else {
      return "I see. Could you tell me more about what you're looking for?";
    }
  }

  /**
   * Generate and play response audio
   */
  async generateAndPlayResponse(botSession, responseText, intent = 'response') {
    try {
      logger.info(`[ENHANCED-BOT] Generating response for ${botSession.sessionId}: "${responseText}"`);
      
      // Generate TTS audio
      const audioFile = await this.generateTTSAudio(responseText, botSession.sessionId, intent);
      
      if (audioFile) {
        // Add to session audio files
        botSession.audioFiles.push({
          type: 'response',
          intent: intent,
          text: responseText,
          filePath: audioFile,
          generated: new Date()
        });
        
        // Add to conversation history
        botSession.conversationHistory.push({
          type: 'bot',
          text: responseText,
          intent: intent,
          audioFile: audioFile,
          timestamp: new Date()
        });
        
        // Play audio through AMI/Asterisk
        await this.playAudioToCall(botSession, audioFile);
        
        logger.info(`[ENHANCED-BOT] Response played for session ${botSession.sessionId}`);
      }
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error generating and playing response:', error);
    }
  }

  /**
   * Play audio file to call through Asterisk - ROBUST IMPLEMENTATION
   */
  async playAudioToCall(botSession, audioFilePath) {
    try {
      logger.info(`[ENHANCED-BOT] 🎵 Playing audio to call ${botSession.callInfo.channel}`);
      
      // Use the audioBridgeService for robust audio playback
      const audioBridgeService = require('./audioBridgeService');
      
      // Prepare audio data object
      const audioData = {
        filePath: audioFilePath,
        audioContent: require('fs').readFileSync(audioFilePath)
      };
      
      // Extract agent information from call info
      const agentId = this.extractAgentIdFromCall(botSession.callInfo);
      const callId = botSession.callInfo.customerChannel || botSession.callInfo.channel;
      
      logger.info(`[ENHANCED-BOT] Audio playback details:`);
      logger.info(`  • Call ID: ${callId}`);
      logger.info(`  • Agent ID: ${agentId}`);
      logger.info(`  • Audio file: ${audioFilePath}`);
      
      // Use audioBridgeService for reliable playback
      const playbackResult = await audioBridgeService.playAudioToCall(
        callId,
        audioData,
        agentId,
        botSession.sessionId
      );
      
      if (playbackResult.success) {
        logger.info(`[ENHANCED-BOT] ✅ Audio played successfully via ${playbackResult.method}`);
        
        this.emit('audio_played', {
          sessionId: botSession.sessionId,
          audioFile: audioFilePath,
          channel: callId,
          method: playbackResult.method,
          success: true
        });
      } else {
        logger.error(`[ENHANCED-BOT] ❌ Audio playback failed:`, playbackResult.error);
        
        this.emit('audio_failed', {
          sessionId: botSession.sessionId,
          audioFile: audioFilePath,
          channel: callId,
          error: playbackResult.error
        });
      }
      
      return playbackResult;
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error playing audio to call:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Start conversation with welcome message
   */
  async startConversation(botSession) {
    try {
      logger.info(`[ENHANCED-BOT] Starting proactive conversation for session ${botSession.sessionId}`);
      
      botSession.currentState = 'active';
      
      // CRITICAL FIX: Always speak first, don't wait for customer input
      logger.info(`[ENHANCED-BOT] 🗣️ Proactively speaking welcome message`);
      
      // Play welcome message if available
      const welcomeAudio = botSession.audioFiles.find(audio => audio.type === 'welcome');
      if (welcomeAudio) {
        await this.playAudioToCall(botSession, welcomeAudio.filePath);
        logger.info(`[ENHANCED-BOT] ✅ Welcome message played proactively`);
      } else {
        // Generate and play default welcome message
        const defaultWelcome = "Hello! Thank you for calling. How can I help you today?";
        logger.info(`[ENHANCED-BOT] 🗣️ Playing default welcome message: "${defaultWelcome}"`);
        
        // Generate TTS for default message
        const audioData = await this.ttsClient.synthesizeSpeech({
          input: { text: defaultWelcome },
          voice: { languageCode: 'en-US', ssmlGender: 'FEMALE' },
          audioConfig: {
            audioEncoding: 'LINEAR16',
            sampleRateHertz: 8000,
            effectsProfileId: ['telephony-class-application']
          }
        });
        
        // Save and play the audio
        const audioPath = path.join(this.audioOutputDir, `welcome_${Date.now()}.wav`);
        await fs.writeFile(audioPath, audioData.audioContent, 'binary');
        await this.playAudioToCall(botSession, audioPath);
        logger.info(`[ENHANCED-BOT] ✅ Default welcome message played proactively`);
      }
      
      // Set up response timeout after speaking
      botSession.interactionState.awaitingResponse = true;
      botSession.interactionState.responseTimeout = setTimeout(() => {
        this.handleResponseTimeout(botSession);
      }, 30000); // 30 second timeout
      
      // Mark that bot has spoken first
      botSession.botHasSpokenFirst = true;
      botSession.conversationStarted = new Date();
      
      logger.info(`[ENHANCED-BOT] ✅ Proactive conversation started, now listening for customer response`);
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error starting proactive conversation:', error);
    }
  }

  /**
   * Handle response timeout
   */
  async handleResponseTimeout(botSession) {
    try {
      logger.info(`[ENHANCED-BOT] Response timeout for session ${botSession.sessionId}`);
      
      const timeoutResponse = "I'm sorry, I didn't hear a response. Is there anything I can help you with?";
      await this.generateAndPlayResponse(botSession, timeoutResponse, 'timeout');
      
      // Give one more chance
      botSession.interactionState.responseTimeout = setTimeout(() => {
        this.endBotSession(botSession.sessionId, 'timeout');
      }, 15000); // 15 second final timeout
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error handling response timeout:', error);
    }
  }

  /**
   * Handle response actions
   */
  async handleResponseAction(botSession, action) {
    try {
      switch (action) {
        case 'continue':
          // Continue conversation, wait for next input
          botSession.interactionState.awaitingResponse = true;
          break;
          
        case 'transfer':
          logger.info(`[ENHANCED-BOT] Transferring call for session ${botSession.sessionId}`);
          await this.transferCall(botSession);
          break;
          
        case 'end':
          logger.info(`[ENHANCED-BOT] Ending conversation for session ${botSession.sessionId}`);
          await this.endBotSession(botSession.sessionId, 'completed');
          break;
          
        default:
          botSession.interactionState.awaitingResponse = true;
      }
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error handling response action:', error);
    }
  }

  /**
   * Transfer call to human agent
   */
  async transferCall(botSession) {
    try {
      const transferMessage = "Let me transfer you to one of our agents who can better assist you.";
      await this.generateAndPlayResponse(botSession, transferMessage, 'transfer');
      
      // Implement actual transfer logic here
      // This would involve AMI commands to transfer the call
      
      this.endBotSession(botSession.sessionId, 'transferred');
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error transferring call:', error);
    }
  }

  /**
   * End bot session
   */
  async endBotSession(sessionId, reason = 'normal') {
    try {
      logger.info(`[ENHANCED-BOT] Ending bot session ${sessionId}, reason: ${reason}`);
      
      const botSession = this.activeBotSessions.get(sessionId);
      if (!botSession) {
        logger.warn(`[ENHANCED-BOT] Session ${sessionId} not found`);
        return;
      }
      
      // Clear timeouts
      if (botSession.interactionState.responseTimeout) {
        clearTimeout(botSession.interactionState.responseTimeout);
      }
      
      // Close Vosk connection
      const voskConnection = this.voskConnections.get(sessionId);
      if (voskConnection) {
        voskConnection.close();
      }
      
      // Save session summary
      await this.saveSessionSummary(botSession, reason);
      
      // Remove from active sessions
      this.activeBotSessions.delete(sessionId);
      this.voskConnections.delete(sessionId);
      
      // Emit session ended event
      this.emit('session_ended', {
        sessionId,
        reason,
        duration: Date.now() - botSession.startTime.getTime(),
        conversationHistory: botSession.conversationHistory
      });
      
      logger.info(`[ENHANCED-BOT] Bot session ${sessionId} ended successfully`);
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error ending bot session:', error);
    }
  }

  /**
   * Save session summary for analysis
   */
  async saveSessionSummary(botSession, endReason) {
    try {
      const summary = {
        sessionId: botSession.sessionId,
        callInfo: botSession.callInfo,
        botConfig: {
          name: botSession.botConfig.name,
          voice: botSession.botConfig.voice
        },
        startTime: botSession.startTime,
        endTime: new Date(),
        duration: Date.now() - botSession.startTime.getTime(),
        endReason: endReason,
        conversationTurns: botSession.conversationHistory.length,
        audioFilesGenerated: botSession.audioFiles.length,
        conversationHistory: botSession.conversationHistory
      };
      
      // Save to file or database
      const summaryPath = path.join(this.audioCacheDir, `session_${botSession.sessionId}_summary.json`);
      fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
      
      logger.info(`[ENHANCED-BOT] Session summary saved: ${summaryPath}`);
      
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error saving session summary:', error);
    }
  }

  // ========================================
  // UTILITY METHODS
  // ========================================

  generateSessionId(callInfo) {
    return `bot_session_${callInfo.channel}_${Date.now()}`;
  }

  extractScriptText(script) {
    if (typeof script === 'string') {
      return script;
    } else if (typeof script === 'object' && script.text) {
      return script.text;
    }
    return 'Hello, how can I help you today?';
  }

  cleanTextForTTS(text) {
    return text
      .replace(/[^\w\s.,!?-]/g, '') // Remove special characters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  convertToAsteriskPath(filePath) {
    // Convert full path to Asterisk-compatible format
    const filename = path.basename(filePath, '.wav');
    return filename; // Asterisk expects just the filename without extension
  }

  /**
   * Extract agent ID from call information
   */
  extractAgentIdFromCall(callInfo) {
    // Try multiple approaches to get agent ID
    if (callInfo.agentId) {
      return callInfo.agentId;
    }
    
    // Extract from channel name patterns
    if (callInfo.channel) {
      // Pattern: SIP/agentId-...
      const sipMatch = callInfo.channel.match(/SIP\/(\w+)-/);
      if (sipMatch) {
        return sipMatch[1];
      }
      
      // Pattern: Agent/agentId
      const agentMatch = callInfo.channel.match(/Agent\/(\w+)/);
      if (agentMatch) {
        return agentMatch[1];
      }
    }
    
    // Fallback to generic agent ID
    return 'agent001';
  }

  /**
   * Process audio stream from call (for STT)
   */
  processAudioStream(sessionId, audioBuffer) {
    try {
      const voskConnection = this.voskConnections.get(sessionId);
      if (voskConnection && voskConnection.readyState === VoskWebSocketClient.OPEN) {
        voskConnection.send(audioBuffer);
      }
    } catch (error) {
      logger.error('[ENHANCED-BOT] Error processing audio stream:', error);
    }
  }

  /**
   * Get session status
   */
  getSessionStatus(sessionId) {
    const session = this.activeBotSessions.get(sessionId);
    if (!session) {
      return null;
    }
    
    return {
      sessionId: session.sessionId,
      currentState: session.currentState,
      startTime: session.startTime,
      conversationTurns: session.conversationHistory.length,
      awaitingResponse: session.interactionState.awaitingResponse,
      audioFilesGenerated: session.audioFiles.length
    };
  }

  /**
   * Get all active sessions
   */
  getActiveSessions() {
    const sessions = {};
    this.activeBotSessions.forEach((session, sessionId) => {
      sessions[sessionId] = this.getSessionStatus(sessionId);
    });
    return sessions;
  }
}

module.exports = EnhancedAudioBotService;
