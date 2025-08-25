const EventEmitter = require('events');
const SipBotService = require('./sipBotService');
const VicidialAgentUIService = require('./vicidialAgentUIService');
const logger = require('../utils/logger');
const botLogger = require('../utils/botLogger');

class IntegratedSipBotManager extends EventEmitter {
  constructor() {
    super();
    
    // Initialize services
    this.sipBot = new SipBotService();
    this.agentUI = new VicidialAgentUIService();
    
    // State management
    this.isInitialized = false;
    this.isRunning = false;
    this.conversationActive = false;
    this.currentBotConfig = null;
    
    // Audio services
    this.ttsService = null;
    this.sttService = null;
    
    // Bot conversation state
    this.conversationState = {
      sessionId: null,
      startTime: null,
      lastInteraction: null,
      messageCount: 0,
      botResponses: [],
      customerInputs: []
    };
    
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    // SIP Bot Events
    this.sipBot.on('sipReady', (data) => {
      logger.info('[INTEGRATED-BOT] SIP bot is ready and registered');
      this.emit('sipBotReady', data);
    });

    this.sipBot.on('incomingCall', (callInfo) => {
      logger.info('[INTEGRATED-BOT] Incoming call detected on SIP bot');
      this.handleIncomingCall(callInfo);
    });

    this.sipBot.on('callConnected', (callInfo) => {
      logger.info('[INTEGRATED-BOT] Call connected on SIP bot');
      this.handleCallConnected(callInfo);
    });

    this.sipBot.on('callDisconnected', (callInfo) => {
      logger.info('[INTEGRATED-BOT] Call disconnected on SIP bot');
      this.handleCallDisconnected(callInfo);
    });

    this.sipBot.on('transferRequest', (data) => {
      logger.info('[INTEGRATED-BOT] Transfer requested from bot conversation');
      this.handleTransferRequest(data);
    });

    // Agent UI Events
    this.agentUI.on('agentUIReady', () => {
      logger.info('[INTEGRATED-BOT] Agent UI is ready');
      this.emit('agentUIReady');
    });

    this.agentUI.on('agentLoggedIn', (data) => {
      logger.info('[INTEGRATED-BOT] Agent logged in to VICIdial');
      this.emit('agentLoggedIn', data);
    });

    this.agentUI.on('statusChanged', (data) => {
      logger.info(`[INTEGRATED-BOT] Agent status changed: ${data.previousStatus} → ${data.currentStatus}`);
      this.emit('agentStatusChanged', data);
    });

    this.agentUI.on('liveCallStarted', (data) => {
      logger.info('[INTEGRATED-BOT] Live call started in Agent UI');
      this.handleUICallStarted(data);
    });

    this.agentUI.on('liveCallEnded', (data) => {
      logger.info('[INTEGRATED-BOT] Live call ended in Agent UI');
      this.handleUICallEnded(data);
    });

    this.agentUI.on('transferInitiated', (data) => {
      logger.info('[INTEGRATED-BOT] Transfer initiated through Agent UI');
      this.handleTransferInitiated(data);
    });
  }

  async initialize() {
    try {
      logger.info('[INTEGRATED-BOT] Initializing Integrated SIP Bot Manager...');
      
      // Initialize TTS and STT services
      this.ttsService = require('./ttsService');
      this.sttService = require('./sttService');
      
      await this.ttsService.initialize();
      logger.info('[INTEGRATED-BOT] TTS service initialized');
      
      try {
        await this.sttService.initialize();
        logger.info('[INTEGRATED-BOT] STT service initialized');
      } catch (sttError) {
        logger.warn('[INTEGRATED-BOT] STT service initialization failed, continuing without real-time STT');
      }
      
      this.isInitialized = true;
      logger.info('[INTEGRATED-BOT] Integrated SIP Bot Manager initialized successfully');
      
      this.emit('initialized');
      return true;
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Failed to initialize:', error);
      throw error;
    }
  }

  async startIntegratedBot(botConfig = null) {
    try {
      logger.info('[INTEGRATED-BOT] Starting integrated SIP bot system...');
      
      if (!this.isInitialized) {
        await this.initialize();
      }
      
      this.currentBotConfig = botConfig || {
        name: 'Default SIP Bot',
        voice: 'en-US-Standard-A',
        welcomeMessage: "Hello! Thank you for calling. I'm your virtual assistant. How can I help you today?",
        script: [
          "Hello! Thank you for calling. How can I help you today?",
          "I understand. Let me assist you with that.",
          "Is there anything else I can help you with?",
          "Thank you for calling. Have a great day!"
        ]
      };
      
      // Start SIP bot first
      logger.info('[INTEGRATED-BOT] Starting SIP bot service...');
      await this.sipBot.startSipBot();
      
      // Wait a moment for SIP registration to complete
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Start Agent UI automation
      logger.info('[INTEGRATED-BOT] Starting Agent UI automation...');
      await this.agentUI.startAgentUI();
      
      // Wait for login to complete
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Set agent to READY status
      logger.info('[INTEGRATED-BOT] Setting agent to READY status...');
      const readyResult = await this.agentUI.setAgentReady();
      
      if (readyResult.success) {
        logger.info('[INTEGRATED-BOT] Agent is READY - bot can now receive calls');
      } else {
        logger.warn('[INTEGRATED-BOT] Failed to set agent READY, but continuing...');
      }
      
      this.isRunning = true;
      logger.info('[INTEGRATED-BOT] Integrated SIP bot system is running and ready for calls');
      
      this.emit('systemReady', {
        sipBotReady: this.sipBot.isReady(),
        agentUIReady: this.agentUI.isLoggedIn(),
        agentStatus: this.agentUI.agentStatus,
        botConfig: this.currentBotConfig,
        timestamp: new Date()
      });
      
      return true;
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Failed to start integrated bot system:', error);
      this.isRunning = false;
      throw error;
    }
  }

  handleIncomingCall(callInfo) {
    try {
      logger.info('[INTEGRATED-BOT] Processing incoming call...');
      
      // Initialize conversation state
      this.conversationState = {
        sessionId: callInfo.callId,
        startTime: callInfo.timestamp,
        lastInteraction: callInfo.timestamp,
        messageCount: 0,
        botResponses: [],
        customerInputs: [],
        sipCallInfo: callInfo
      };
      
      this.emit('callIncoming', {
        sessionId: this.conversationState.sessionId,
        callInfo: callInfo,
        timestamp: new Date()
      });
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error handling incoming call:', error);
    }
  }

  handleCallConnected(callInfo) {
    try {
      logger.info('[INTEGRATED-BOT] Call connected - starting bot conversation');
      
      this.conversationActive = true;
      
      if (this.conversationState) {
        this.conversationState.connectedTime = callInfo.connectedAt;
      }
      
      // Start conversation with welcome message
      setTimeout(() => {
        this.playBotMessage(this.currentBotConfig.welcomeMessage || 
          "Hello! Thank you for calling. I'm your virtual assistant. How can I help you today?");
      }, 1000);
      
      this.emit('conversationStarted', {
        sessionId: this.conversationState?.sessionId,
        callInfo: callInfo,
        timestamp: new Date()
      });
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error handling connected call:', error);
    }
  }

  handleCallDisconnected(callInfo) {
    try {
      logger.info('[INTEGRATED-BOT] Call disconnected - ending conversation');
      
      this.conversationActive = false;
      
      if (this.conversationState) {
        this.conversationState.endTime = callInfo.disconnectedAt;
        this.conversationState.duration = callInfo.duration;
      }
      
      this.emit('conversationEnded', {
        sessionId: this.conversationState?.sessionId,
        callInfo: callInfo,
        conversationSummary: {
          duration: callInfo.duration,
          messageCount: this.conversationState?.messageCount || 0,
          botResponses: this.conversationState?.botResponses || [],
          customerInputs: this.conversationState?.customerInputs || []
        },
        timestamp: new Date()
      });
      
      // Reset conversation state
      this.conversationState = null;
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error handling disconnected call:', error);
    }
  }

  handleUICallStarted(data) {
    try {
      logger.info('[INTEGRATED-BOT] UI detected live call - syncing with SIP bot');
      
      // This event comes from Agent UI monitoring
      // The call is already handled by SIP bot, just log for coordination
      
      this.emit('uiCallDetected', {
        uiCallInfo: data.callInfo,
        timer: data.timer,
        timestamp: new Date()
      });
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error handling UI call start:', error);
    }
  }

  handleUICallEnded(data) {
    try {
      logger.info('[INTEGRATED-BOT] UI detected call end');
      
      this.emit('uiCallEnded', {
        uiCallInfo: data.callInfo,
        timestamp: new Date()
      });
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error handling UI call end:', error);
    }
  }

  async handleTransferRequest(data) {
    try {
      logger.info('[INTEGRATED-BOT] Processing transfer request from bot');
      
      // Use Agent UI to perform the transfer
      const transferResult = await this.agentUI.performTransfer('AGENT', '1001'); // Default to extension 1001
      
      if (transferResult.success) {
        logger.info('[INTEGRATED-BOT] Transfer initiated successfully');
        
        // Stop bot conversation
        this.conversationActive = false;
        
        this.emit('transferCompleted', {
          sessionId: this.conversationState?.sessionId,
          transferInfo: transferResult,
          customerRequest: data.customerText,
          timestamp: new Date()
        });
      } else {
        logger.error('[INTEGRATED-BOT] Transfer failed:', transferResult.error);
        
        // Continue bot conversation with error message
        await this.playBotMessage("I'm sorry, I'm unable to transfer you right now. Let me continue to help you.");
      }
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error handling transfer request:', error);
    }
  }

  handleTransferInitiated(data) {
    try {
      logger.info('[INTEGRATED-BOT] Transfer initiated through UI');
      
      this.emit('transferInProgress', {
        transferInfo: data,
        timestamp: new Date()
      });
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error handling transfer initiation:', error);
    }
  }

  async playBotMessage(message, voice = null) {
    try {
      if (!this.conversationActive) {
        return;
      }
      
      logger.info(`[INTEGRATED-BOT] Playing bot message: "${message}"`);
      
      // Generate TTS audio
      const audioData = await this.ttsService.synthesizeSpeech(message, {
        voice: voice || this.currentBotConfig?.voice || 'en-US-Standard-A',
        speakingRate: 1.0,
        audioEncoding: 'LINEAR16',
        sampleRateHertz: 8000
      });
      
      // Send audio to SIP bot for playback
      await this.sipBot.playSipAudio(audioData);
      
      // Record bot response
      if (this.conversationState) {
        this.conversationState.botResponses.push({
          message: message,
          timestamp: new Date(),
          voice: voice || this.currentBotConfig?.voice
        });
        this.conversationState.messageCount++;
        this.conversationState.lastInteraction = new Date();
      }
      
      this.emit('botMessagePlayed', {
        message: message,
        sessionId: this.conversationState?.sessionId,
        timestamp: new Date()
      });
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error playing bot message:', error);
    }
  }

  async processCustomerInput(customerText) {
    try {
      if (!this.conversationActive) {
        return;
      }
      
      logger.info(`[INTEGRATED-BOT] Processing customer input: "${customerText}"`);
      
      // Record customer input
      if (this.conversationState) {
        this.conversationState.customerInputs.push({
          text: customerText,
          timestamp: new Date()
        });
        this.conversationState.lastInteraction = new Date();
      }
      
      // Generate bot response based on input
      let botResponse = this.generateBotResponse(customerText);
      
      // Special handling for transfer requests
      if (customerText.toLowerCase().includes('transfer') || 
          customerText.toLowerCase().includes('human') ||
          customerText.toLowerCase().includes('agent')) {
        botResponse = "I'll transfer you to a human agent right away. Please hold on.";
        
        // Trigger transfer after playing message
        setTimeout(() => {
          this.handleTransferRequest({ customerText, timestamp: new Date() });
        }, 3000);
      }
      
      // Play bot response
      await this.playBotMessage(botResponse);
      
      this.emit('customerInputProcessed', {
        customerInput: customerText,
        botResponse: botResponse,
        sessionId: this.conversationState?.sessionId,
        timestamp: new Date()
      });
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error processing customer input:', error);
    }
  }

  generateBotResponse(customerText) {
    try {
      const input = customerText.toLowerCase();
      
      // Simple response logic (can be enhanced with AI/ML)
      if (input.includes('hello') || input.includes('hi')) {
        return "Hello! Thank you for calling. How can I assist you today?";
      } else if (input.includes('help')) {
        return "I'm here to help you. Could you please tell me more about what you need assistance with?";
      } else if (input.includes('account')) {
        return "I can help you with your account. Can you please provide your account number or tell me what specific account issue you're having?";
      } else if (input.includes('billing') || input.includes('payment')) {
        return "I can assist you with billing questions. What specific billing information do you need?";
      } else if (input.includes('support') || input.includes('technical')) {
        return "I understand you need technical support. Can you describe the issue you're experiencing?";
      } else if (input.includes('price') || input.includes('cost')) {
        return "I'd be happy to discuss pricing with you. What product or service are you interested in?";
      } else if (input.includes('thank')) {
        return "You're very welcome! Is there anything else I can help you with today?";
      } else if (input.includes('bye') || input.includes('goodbye')) {
        return "Thank you for calling! Have a wonderful day!";
      } else {
        return "I understand. Let me help you with that. Could you provide more details so I can better assist you?";
      }
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error generating bot response:', error);
      return "I apologize, but I'm having trouble processing that. Could you please repeat your request?";
    }
  }

  async stopIntegratedBot() {
    try {
      logger.info('[INTEGRATED-BOT] Stopping integrated SIP bot system...');
      
      this.isRunning = false;
      this.conversationActive = false;
      
      // Stop SIP bot
      try {
        await this.sipBot.stopSipBot();
        logger.info('[INTEGRATED-BOT] SIP bot stopped');
      } catch (sipError) {
        logger.warn('[INTEGRATED-BOT] Error stopping SIP bot:', sipError.message);
      }
      
      // Stop Agent UI
      try {
        await this.agentUI.stopAgentUI();
        logger.info('[INTEGRATED-BOT] Agent UI stopped');
      } catch (uiError) {
        logger.warn('[INTEGRATED-BOT] Error stopping Agent UI:', uiError.message);
      }
      
      // Reset state
      this.conversationState = null;
      this.currentBotConfig = null;
      
      logger.info('[INTEGRATED-BOT] Integrated SIP bot system stopped');
      
      this.emit('systemStopped', { timestamp: new Date() });
      
    } catch (error) {
      logger.error('[INTEGRATED-BOT] Error stopping integrated bot system:', error);
      throw error;
    }
  }

  // Status and utility methods
  getSystemStatus() {
    return {
      isInitialized: this.isInitialized,
      isRunning: this.isRunning,
      conversationActive: this.conversationActive,
      sipBotStatus: this.sipBot.getStatus(),
      agentUIStatus: this.agentUI.getStatus(),
      conversationState: this.conversationState,
      currentBotConfig: this.currentBotConfig,
      timestamp: new Date()
    };
  }

  isSystemReady() {
    return this.isRunning && 
           this.sipBot.isReady() && 
           this.agentUI.isLoggedIn();
  }

  hasActiveCall() {
    return this.conversationActive || 
           this.sipBot.getCurrentCall() || 
           this.agentUI.hasActiveCall();
  }

  getConversationSummary() {
    return this.conversationState ? {
      sessionId: this.conversationState.sessionId,
      startTime: this.conversationState.startTime,
      duration: this.conversationState.endTime ? 
                this.conversationState.endTime - this.conversationState.startTime : 
                Date.now() - this.conversationState.startTime,
      messageCount: this.conversationState.messageCount,
      botResponseCount: this.conversationState.botResponses.length,
      customerInputCount: this.conversationState.customerInputs.length,
      lastInteraction: this.conversationState.lastInteraction
    } : null;
  }
}

module.exports = IntegratedSipBotManager;
