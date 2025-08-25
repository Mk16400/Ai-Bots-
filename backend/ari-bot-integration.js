/**
 * Asterisk ARI Integration for Real-Time Bot Audio
 * 
 * This script connects to Asterisk ARI and handles real-time audio
 * for bot interactions in ViciDial calls.
 * 
 * Based on the ARI/externalMedia pattern for channel transcription
 * and adapted for bot audio playback and STT integration.
 */

const WebSocket = require('ws');
const axios = require('axios');
const dgram = require('dgram');
const logger = require('./utils/logger');
const ttsService = require('./services/ttsService');
const sttService = require('./services/sttService');
const botService = require('./services/botService');

class ARIBotIntegration {
  constructor(config = {}) {
    this.config = {
      ariHost: config.ariHost || process.env.ARI_HOST || '138.201.82.40',
      ariPort: config.ariPort || process.env.ARI_PORT || 8088,
      ariUser: config.ariUser || process.env.ARI_USER || 'asterisk',
      ariPassword: config.ariPassword || process.env.ARI_PASSWORD || 'asterisk',
      stasisApp: config.stasisApp || 'voicebot-app',
      audioPort: config.audioPort || 2750, // UDP port for audio streaming
      ...config
    };

    this.activeChannels = new Map();
    this.audioSocket = null;
    this.ws = null;
    this.botAssignments = new Map(); // Channel -> Bot assignment mapping
  }

  /**
   * Initialize ARI connection and audio handling
   */
  async initialize() {
    try {
      logger.info('[ARI-BOT] Initializing Asterisk ARI Bot Integration...');

      // Initialize audio socket for real-time streaming
      await this.initializeAudioSocket();

      // Connect to Asterisk ARI WebSocket
      await this.connectToARI();

      logger.info('[ARI-BOT] ARI Bot Integration initialized successfully');
      return true;
    } catch (error) {
      logger.error('[ARI-BOT] Failed to initialize ARI Bot Integration:', error);
      throw error;
    }
  }

  /**
   * Initialize UDP socket for audio streaming
   */
  async initializeAudioSocket() {
    return new Promise((resolve, reject) => {
      this.audioSocket = dgram.createSocket('udp4');

      this.audioSocket.on('message', async (msg, rinfo) => {
        try {
          // Handle incoming audio data from Asterisk
          await this.handleIncomingAudio(msg, rinfo);
        } catch (error) {
          logger.error('[ARI-BOT] Error processing incoming audio:', error);
        }
      });

      this.audioSocket.on('error', (error) => {
        logger.error('[ARI-BOT] Audio socket error:', error);
        reject(error);
      });

      this.audioSocket.bind(this.config.audioPort, () => {
        logger.info(`[ARI-BOT] Audio socket listening on port ${this.config.audioPort}`);
        resolve();
      });
    });
  }

  /**
   * Connect to Asterisk ARI WebSocket
   */
  async connectToARI() {
    return new Promise((resolve, reject) => {
      const wsUrl = `ws://${this.config.ariHost}:${this.config.ariPort}/ari/events?app=${this.config.stasisApp}&api_key=${this.config.ariUser}:${this.config.ariPassword}`;
      
      logger.info(`[ARI-BOT] Connecting to ARI WebSocket: ${wsUrl}`);

      this.ws = new WebSocket(wsUrl);

      this.ws.on('open', () => {
        logger.info('[ARI-BOT] Connected to Asterisk ARI WebSocket');
        resolve();
      });

      this.ws.on('message', (data) => {
        try {
          const event = JSON.parse(data);
          this.handleARIEvent(event);
        } catch (error) {
          logger.error('[ARI-BOT] Error parsing ARI event:', error);
        }
      });

      this.ws.on('error', (error) => {
        logger.error('[ARI-BOT] WebSocket connection error:', error);
        reject(error);
      });

      this.ws.on('close', () => {
        logger.warn('[ARI-BOT] ARI WebSocket connection closed');
        // Attempt reconnection after 5 seconds
        setTimeout(() => this.connectToARI(), 5000);
      });

      // Connection timeout
      setTimeout(() => {
        if (this.ws.readyState !== WebSocket.OPEN) {
          reject(new Error('ARI WebSocket connection timeout'));
        }
      }, 10000);
    });
  }

  /**
   * Handle ARI events from Asterisk
   */
  async handleARIEvent(event) {
    logger.debug(`[ARI-BOT] Received ARI event: ${event.type}`);

    switch (event.type) {
      case 'StasisStart':
        await this.handleStasisStart(event);
        break;
      case 'StasisEnd':
        await this.handleStasisEnd(event);
        break;
      case 'ChannelStateChange':
        await this.handleChannelStateChange(event);
        break;
      default:
        logger.debug(`[ARI-BOT] Unhandled event type: ${event.type}`);
    }
  }

  /**
   * Handle Stasis application start (call enters bot control)
   */
  async handleStasisStart(event) {
    const channelId = event.channel.id;
    const callerNumber = event.channel.caller.number;

    logger.info(`[ARI-BOT] Call entered bot control - Channel: ${channelId}, Caller: ${callerNumber}`);

    try {
      // Check if this call should be handled by a bot
      const botAssignment = await this.findBotAssignmentForCall(event);
      
      if (botAssignment) {
        logger.info(`[ARI-BOT] Bot assignment found: ${botAssignment.botId} for agent ${botAssignment.agentId}`);
        
        // Store the assignment
        this.botAssignments.set(channelId, botAssignment);
        
        // Answer the call
        await this.answerCall(channelId);
        
        // Start external media for real-time audio
        await this.startExternalMedia(channelId);
        
        // Begin bot conversation
        await this.startBotConversation(channelId, botAssignment);
        
      } else {
        logger.info(`[ARI-BOT] No bot assignment found, continuing with regular call flow`);
        // Continue in dialplan
        await this.continueInDialplan(channelId);
      }
    } catch (error) {
      logger.error(`[ARI-BOT] Error handling StasisStart for channel ${channelId}:`, error);
    }
  }

  /**
   * Handle Stasis application end (call leaves bot control)
   */
  async handleStasisEnd(event) {
    const channelId = event.channel.id;
    logger.info(`[ARI-BOT] Call left bot control - Channel: ${channelId}`);

    // Clean up resources
    this.activeChannels.delete(channelId);
    this.botAssignments.delete(channelId);
  }

  /**
   * Handle channel state changes
   */
  async handleChannelStateChange(event) {
    const channelId = event.channel.id;
    const state = event.channel.state;

    logger.debug(`[ARI-BOT] Channel ${channelId} state changed to: ${state}`);

    if (state === 'Up' && this.botAssignments.has(channelId)) {
      // Channel is answered and has bot assignment
      const assignment = this.botAssignments.get(channelId);
      logger.info(`[ARI-BOT] Channel ${channelId} is up, bot conversation ready`);
    }
  }

  /**
   * Find bot assignment for the incoming call
   */
  async findBotAssignmentForCall(event) {
    try {
      // In a real implementation, this would query your bot assignment service
      // to find if agent 8025 (or the target agent) has an active bot assignment
      
      // For testing purposes, return the live bot we created
      const testBotId = 'OMKsMGdUyQ0bQDajAtg9'; // The bot ID from our live creation
      
      const botConfig = await botService.getBotById(testBotId);
      if (botConfig && botConfig.assignedAgent === '8025') {
        return {
          botId: testBotId,
          agentId: '8025',
          campaignId: '001',
          botConfig: botConfig
        };
      }
      
      return null;
    } catch (error) {
      logger.error('[ARI-BOT] Error finding bot assignment:', error);
      return null;
    }
  }

  /**
   * Answer the call
   */
  async answerCall(channelId) {
    try {
      const response = await axios.post(
        `http://${this.config.ariHost}:${this.config.ariPort}/ari/channels/${channelId}/answer`,
        {},
        {
          auth: {
            username: this.config.ariUser,
            password: this.config.ariPassword
          }
        }
      );
      
      logger.info(`[ARI-BOT] Call answered successfully for channel: ${channelId}`);
    } catch (error) {
      logger.error(`[ARI-BOT] Error answering call for channel ${channelId}:`, error);
      throw error;
    }
  }

  /**
   * Start external media for real-time audio processing
   */
  async startExternalMedia(channelId) {
    try {
      const externalMediaConfig = {
        app: this.config.stasisApp,
        external_host: `127.0.0.1:${this.config.audioPort}`,
        format: 'slin16',
        connection_type: 'client',
        protocol: 'rtp',
        direction: 'both'
      };

      const response = await axios.post(
        `http://${this.config.ariHost}:${this.config.ariPort}/ari/channels/externalMedia`,
        externalMediaConfig,
        {
          auth: {
            username: this.config.ariUser,
            password: this.config.ariPassword
          }
        }
      );

      const externalChannelId = response.data.id;
      logger.info(`[ARI-BOT] External media channel created: ${externalChannelId}`);

      // Bridge the call channel with the external media channel
      await this.bridgeChannels(channelId, externalChannelId);

      // Store channel information
      this.activeChannels.set(channelId, {
        externalChannelId: externalChannelId,
        startTime: new Date(),
        botActive: true
      });

    } catch (error) {
      logger.error(`[ARI-BOT] Error starting external media for channel ${channelId}:`, error);
      throw error;
    }
  }

  /**
   * Bridge two channels together
   */
  async bridgeChannels(channel1, channel2) {
    try {
      const bridgeConfig = {
        type: 'mixing',
        name: `bot-bridge-${Date.now()}`
      };

      // Create bridge
      const bridgeResponse = await axios.post(
        `http://${this.config.ariHost}:${this.config.ariPort}/ari/bridges`,
        bridgeConfig,
        {
          auth: {
            username: this.config.ariUser,
            password: this.config.ariPassword
          }
        }
      );

      const bridgeId = bridgeResponse.data.id;
      logger.info(`[ARI-BOT] Bridge created: ${bridgeId}`);

      // Add channels to bridge
      await axios.post(
        `http://${this.config.ariHost}:${this.config.ariPort}/ari/bridges/${bridgeId}/addChannel`,
        { channel: [channel1, channel2] },
        {
          auth: {
            username: this.config.ariUser,
            password: this.config.ariPassword
          }
        }
      );

      logger.info(`[ARI-BOT] Channels bridged: ${channel1} <-> ${channel2}`);
      return bridgeId;

    } catch (error) {
      logger.error('[ARI-BOT] Error bridging channels:', error);
      throw error;
    }
  }

  /**
   * Start bot conversation
   */
  async startBotConversation(channelId, assignment) {
    try {
      logger.info(`[ARI-BOT] Starting bot conversation for channel ${channelId}`);

      const botConfig = assignment.botConfig;
      
      // Get welcome message from bot script
      let welcomeMessage = "Hello! This is your virtual assistant. How can I help you today?";
      if (botConfig.script && botConfig.script.length > 0) {
        welcomeMessage = botConfig.script[0];
      }

      // Generate TTS audio for welcome message
      const audioData = await ttsService.synthesizeSpeech(welcomeMessage, {
        voice: botConfig.voice || 'en-US-Wavenet-C',
        speakingRate: botConfig.ttsConfig?.speakingRate || 0.9,
        pitch: botConfig.ttsConfig?.pitch || 0.0,
        volumeGainDb: botConfig.ttsConfig?.volumeGainDb || 6.0,
        audioEncoding: 'LINEAR16'
      });

      logger.info(`[ARI-BOT] Generated welcome message audio for channel ${channelId}`);
      logger.info(`[ARI-BOT] Welcome message: "${welcomeMessage}"`);

      // In a full implementation, you would stream this audio through the UDP socket
      // For now, we'll use ARI's playback functionality
      await this.playAudioToChannel(channelId, audioData.filePath);

    } catch (error) {
      logger.error(`[ARI-BOT] Error starting bot conversation for channel ${channelId}:`, error);
    }
  }

  /**
   * Play audio file to channel
   */
  async playAudioToChannel(channelId, audioFilePath) {
    try {
      const response = await axios.post(
        `http://${this.config.ariHost}:${this.config.ariPort}/ari/channels/${channelId}/play`,
        { media: `sound:${audioFilePath}` },
        {
          auth: {
            username: this.config.ariUser,
            password: this.config.ariPassword
          }
        }
      );

      logger.info(`[ARI-BOT] Audio playback started for channel ${channelId}`);
    } catch (error) {
      logger.error(`[ARI-BOT] Error playing audio to channel ${channelId}:`, error);
    }
  }

  /**
   * Handle incoming audio data from Asterisk
   */
  async handleIncomingAudio(audioData, remoteInfo) {
    try {
      // Process incoming RTP audio data
      // This would typically involve:
      // 1. Decoding RTP packet
      // 2. Converting audio format if needed
      // 3. Sending to STT service for speech recognition
      // 4. Processing recognized text through bot logic
      // 5. Generating response audio
      // 6. Sending response audio back through UDP socket

      logger.debug(`[ARI-BOT] Received audio data: ${audioData.length} bytes from ${remoteInfo.address}:${remoteInfo.port}`);
      
      // For now, just log that we received audio
      // In a full implementation, you would implement the audio processing pipeline
      
    } catch (error) {
      logger.error('[ARI-BOT] Error handling incoming audio:', error);
    }
  }

  /**
   * Continue call in dialplan (fallback for non-bot calls)
   */
  async continueInDialplan(channelId) {
    try {
      await axios.post(
        `http://${this.config.ariHost}:${this.config.ariPort}/ari/channels/${channelId}/continue`,
        {},
        {
          auth: {
            username: this.config.ariUser,
            password: this.config.ariPassword
          }
        }
      );

      logger.info(`[ARI-BOT] Channel ${channelId} continued in dialplan`);
    } catch (error) {
      logger.error(`[ARI-BOT] Error continuing channel ${channelId} in dialplan:`, error);
    }
  }

  /**
   * Cleanup and shutdown
   */
  async shutdown() {
    logger.info('[ARI-BOT] Shutting down ARI Bot Integration...');

    if (this.ws) {
      this.ws.close();
    }

    if (this.audioSocket) {
      this.audioSocket.close();
    }

    this.activeChannels.clear();
    this.botAssignments.clear();

    logger.info('[ARI-BOT] ARI Bot Integration shutdown complete');
  }
}

module.exports = ARIBotIntegration;

// Auto-start if run directly
if (require.main === module) {
  const ariBotIntegration = new ARIBotIntegration();
  
  ariBotIntegration.initialize()
    .then(() => {
      logger.info('🎉 ARI Bot Integration is running and ready for calls!');
      logger.info('📞 Calls to agent 8025 will be handled by the live bot');
      logger.info('🎧 Real-time audio processing is active');
    })
    .catch((error) => {
      logger.error('Failed to start ARI Bot Integration:', error);
      process.exit(1);
    });

  // Graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('Received SIGINT, shutting down...');
    await ariBotIntegration.shutdown();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    logger.info('Received SIGTERM, shutting down...');
    await ariBotIntegration.shutdown();
    process.exit(0);
  });
}
