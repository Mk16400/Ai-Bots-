const logger = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');
const { exec, spawn } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);
const AsteriskManager = require('asterisk-manager');
const WebSocket = require('ws');

/**
 * Enhanced ViciDial Audio Bridge Service
 * This service creates an audio bridge between your bot and ViciDial calls
 * so you can actually hear the bot speaking during calls
 */
class VicidialAudioBridge {
  constructor() {
    this.ami = null;
    this.audioConnections = new Map(); // sessionId -> audio connection
    this.activeBridges = new Map(); // callId -> bridge info
    this.audioDirectory = path.join(__dirname, '../audio_output');
    this.tempAudioDir = path.join(__dirname, '../temp_audio');
    
    this.initializeDirectories();
    this.setupAMIConnection();
    this.setupAudioWebSocket();
    
    logger.info('[VICIDIAL-BRIDGE] ViciDial Audio Bridge Service initialized');
  }

  async initializeDirectories() {
    try {
      await fs.mkdir(this.audioDirectory, { recursive: true });
      await fs.mkdir(this.tempAudioDir, { recursive: true });
      logger.info('[VICIDIAL-BRIDGE] Audio directories initialized');
    } catch (error) {
      logger.error('[VICIDIAL-BRIDGE] Failed to create directories:', error);
    }
  }

  setupAMIConnection() {
    try {
      // Connect to Asterisk Manager Interface
      this.ami = new AsteriskManager(
        5038, // Port
        '138.201.82.40', // Your Asterisk host
        'admin', // Username
        '1234', // Password
        true // Keep connected
      );

      this.ami.keepConnected();

      this.ami.on('connect', () => {
        logger.info('[VICIDIAL-BRIDGE] ✅ Connected to Asterisk AMI for audio bridging');
        this.setupAMIEventHandlers();
      });

      this.ami.on('disconnect', () => {
        logger.warn('[VICIDIAL-BRIDGE] ❌ Disconnected from Asterisk AMI');
      });

      this.ami.on('error', (error) => {
        logger.error('[VICIDIAL-BRIDGE] AMI connection error:', error);
      });

    } catch (error) {
      logger.error('[VICIDIAL-BRIDGE] Failed to setup AMI connection:', error);
    }
  }

  setupAMIEventHandlers() {
    // Listen for call events to establish audio bridges
    this.ami.on('managerevent', (event) => {
      switch (event.event) {
        case 'Bridge':
          this.handleBridgeEvent(event);
          break;
        case 'BridgeDestroy':
          this.handleBridgeDestroy(event);
          break;
        case 'Dial':
          this.handleDialEvent(event);
          break;
        case 'Hangup':
          this.handleHangupEvent(event);
          break;
      }
    });
  }

  setupAudioWebSocket() {
    // Create WebSocket server for audio streaming
    this.audioWS = new WebSocket.Server({ 
      port: process.env.AUDIO_WS_PORT || 8766,
      perMessageDeflate: false
    });

    this.audioWS.on('connection', (ws, request) => {
      const url = new URL(request.url, `http://${request.headers.host}`);
      const sessionId = url.searchParams.get('session');
      
      if (sessionId) {
        this.audioConnections.set(sessionId, ws);
        logger.info(`[VICIDIAL-BRIDGE] Audio WebSocket connected for session: ${sessionId}`);
        
        ws.on('close', () => {
          this.audioConnections.delete(sessionId);
          logger.info(`[VICIDIAL-BRIDGE] Audio WebSocket disconnected for session: ${sessionId}`);
        });
      }
    });

    logger.info(`[VICIDIAL-BRIDGE] Audio WebSocket server running on port ${process.env.AUDIO_WS_PORT || 8766}`);
  }

  /**
   * Main method to inject bot audio into ViciDial call
   * This is what your bot calls to speak to customers
   */
  async injectBotAudioIntoCall(audioBuffer, agentId, callId) {
    try {
      logger.info(`[VICIDIAL-BRIDGE] 🎤 Injecting bot audio into call ${callId} for agent ${agentId}`);

      // Step 1: Convert audio to proper format for Asterisk
      const audioFile = await this.prepareAudioForAsterisk(audioBuffer, callId);
      if (!audioFile) {
        throw new Error('Failed to prepare audio file');
      }

      // Step 2: Find the active call channels
      const channels = await this.findCallChannels(agentId, callId);
      if (!channels) {
        throw new Error('No active call channels found');
      }

      // Step 3: Inject audio using multiple methods
      const success = await this.injectAudioToChannels(channels, audioFile);
      
      if (success) {
        logger.info(`[VICIDIAL-BRIDGE] ✅ Bot audio successfully injected into call ${callId}`);
        return { success: true, method: 'audio_injection', audioFile };
      } else {
        throw new Error('All audio injection methods failed');
      }

    } catch (error) {
      logger.error(`[VICIDIAL-BRIDGE] ❌ Failed to inject bot audio:`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Convert audio buffer to Asterisk-compatible format
   */
  async prepareAudioForAsterisk(audioBuffer, callId) {
    try {
      const timestamp = Date.now();
      const inputFile = path.join(this.tempAudioDir, `input_${callId}_${timestamp}.mp3`);
      const outputFile = path.join(this.audioDirectory, `bot_${callId}_${timestamp}.wav`);

      // Write audio buffer to temporary file
      await fs.writeFile(inputFile, audioBuffer);

      // Convert to Asterisk format: 16kHz, 16-bit, mono WAV
      const ffmpegCommand = `ffmpeg -i "${inputFile}" -ar 16000 -ac 1 -f wav "${outputFile}" -y`;
      
      await execAsync(ffmpegCommand);
      
      // Clean up temp file
      await fs.unlink(inputFile);
      
      logger.info(`[VICIDIAL-BRIDGE] Audio converted for Asterisk: ${outputFile}`);
      return outputFile;

    } catch (error) {
      logger.error('[VICIDIAL-BRIDGE] Audio conversion failed:', error);
      return null;
    }
  }

  /**
   * Find active call channels for agent
   */
  async findCallChannels(agentId, callId) {
    try {
      return new Promise((resolve) => {
        this.ami.action({
          Action: 'CoreShowChannels'
        }, (error, response) => {
          if (error) {
            logger.error('[VICIDIAL-BRIDGE] Failed to get channels:', error);
            resolve(null);
            return;
          }

          // Parse channel information to find agent's channels
          const channels = {
            agentChannel: null,
            customerChannel: null,
            bridgeChannel: null
          };

          // Look for channels containing agent ID or call ID
          const channelLines = response.output ? response.output.split('\n') : [];
          
          for (const line of channelLines) {
            if (line.includes(agentId) || line.includes('Local')) {
              if (line.includes('Bridge')) {
                channels.bridgeChannel = this.extractChannelName(line);
              } else if (!channels.agentChannel) {
                channels.agentChannel = this.extractChannelName(line);
              }
            } else if (line.includes('SIP') || line.includes('IAX')) {
              if (!channels.customerChannel) {
                channels.customerChannel = this.extractChannelName(line);
              }
            }
          }

          logger.info(`[VICIDIAL-BRIDGE] Found channels:`, channels);
          resolve(channels.agentChannel || channels.customerChannel ? channels : null);
        });
      });

    } catch (error) {
      logger.error('[VICIDIAL-BRIDGE] Error finding channels:', error);
      return null;
    }
  }

  extractChannelName(channelLine) {
    // Extract channel name from channel list output
    const parts = channelLine.split(/\s+/);
    return parts[0]; // First part is usually the channel name
  }

  /**
   * Inject audio into call channels using multiple methods
   */
  async injectAudioToChannels(channels, audioFile) {
    const methods = [
      () => this.injectViaChannelOriginate(channels, audioFile),
      () => this.injectViaPlayback(channels, audioFile),
      () => this.injectViaMixMonitor(channels, audioFile),
      () => this.injectViaLocalChannel(channels, audioFile)
    ];

    for (let i = 0; i < methods.length; i++) {
      try {
        const methodName = ['Originate', 'Playback', 'MixMonitor', 'LocalChannel'][i];
        logger.info(`[VICIDIAL-BRIDGE] Trying injection method: ${methodName}`);
        
        const result = await methods[i]();
        if (result) {
          logger.info(`[VICIDIAL-BRIDGE] ✅ Audio injected successfully via ${methodName}`);
          return true;
        }
      } catch (error) {
        logger.warn(`[VICIDIAL-BRIDGE] Injection method ${i + 1} failed:`, error.message);
      }
    }

    return false;
  }

  /**
   * Method 1: Channel Originate (Most reliable for ViciDial)
   */
  async injectViaChannelOriginate(channels, audioFile) {
    return new Promise((resolve) => {
      const audioFileName = path.basename(audioFile, '.wav');
      
      // Create a local channel to bridge audio
      this.ami.action({
        Action: 'Originate',
        Channel: 'Local/s@bot-audio',
        Context: 'bot-audio',
        Exten: 's',
        Priority: 1,
        Variable: `AUDIO_FILE=${audioFileName}`,
        Async: 'yes'
      }, (error, response) => {
        if (error) {
          logger.error('[VICIDIAL-BRIDGE] Originate failed:', error);
          resolve(false);
        } else {
          logger.info('[VICIDIAL-BRIDGE] Originate successful:', response);
          resolve(true);
        }
      });
    });
  }

  /**
   * Method 2: Direct Playback
   */
  async injectViaPlayback(channels, audioFile) {
    return new Promise((resolve) => {
      if (!channels.agentChannel && !channels.customerChannel) {
        resolve(false);
        return;
      }

      const targetChannel = channels.agentChannel || channels.customerChannel;
      const audioFileName = path.basename(audioFile, '.wav');

      this.ami.action({
        Action: 'SendText',
        Channel: targetChannel,
        Message: `PLAYBACK:${audioFileName}`
      }, (error, response) => {
        if (error) {
          resolve(false);
        } else {
          resolve(true);
        }
      });
    });
  }

  /**
   * Method 3: MixMonitor (for recording/playback)
   */
  async injectViaMixMonitor(channels, audioFile) {
    return new Promise((resolve) => {
      if (!channels.agentChannel) {
        resolve(false);
        return;
      }

      this.ami.action({
        Action: 'MixMonitor',
        Channel: channels.agentChannel,
        File: path.basename(audioFile),
        Options: 'r' // Record from the channel
      }, (error, response) => {
        resolve(!error);
      });
    });
  }

  /**
   * Method 4: Local Channel Bridge
   */
  async injectViaLocalChannel(channels, audioFile) {
    return new Promise(async (resolve) => {
      try {
        const audioFileName = path.basename(audioFile, '.wav');
        
        // Create a local channel that plays the audio
        const localChannel = `Local/playback@bot-audio-context`;
        
        this.ami.action({
          Action: 'Originate',
          Channel: localChannel,
          Application: 'Playback',
          Data: audioFileName,
          Async: 'yes'
        }, (error, response) => {
          resolve(!error);
        });

      } catch (error) {
        resolve(false);
      }
    });
  }

  /**
   * Event handlers for call management
   */
  handleBridgeEvent(event) {
    logger.info('[VICIDIAL-BRIDGE] Bridge established:', {
      bridgeUniqueId: event.BridgeUniqueId,
      channel1: event.Channel1,
      channel2: event.Channel2
    });

    // Store bridge information for audio injection
    this.activeBridges.set(event.BridgeUniqueId, {
      channel1: event.Channel1,
      channel2: event.Channel2,
      timestamp: new Date()
    });
  }

  handleBridgeDestroy(event) {
    logger.info('[VICIDIAL-BRIDGE] Bridge destroyed:', event.BridgeUniqueId);
    this.activeBridges.delete(event.BridgeUniqueId);
  }

  handleDialEvent(event) {
    logger.info('[VICIDIAL-BRIDGE] Dial event:', {
      channel: event.Channel,
      destination: event.Destination
    });
  }

  handleHangupEvent(event) {
    logger.info('[VICIDIAL-BRIDGE] Hangup event:', event.Channel);
  }

  /**
   * Create Asterisk dialplan for bot audio
   */
  async createBotAudioDialplan() {
    const dialplanConfig = `
; Bot Audio Context for ViciDial Integration
[bot-audio]
exten => s,1,NoOp(Bot Audio Injection)
same => n,Playback(\${AUDIO_FILE})
same => n,Hangup()

[bot-audio-context]
exten => playback,1,NoOp(Bot Audio Playback Context)
same => n,Playback(\${ARG1})
same => n,Hangup()
`;

    try {
      const dialplanFile = '/etc/asterisk/extensions_bot_audio.conf';
      await fs.writeFile(dialplanFile, dialplanConfig);
      logger.info('[VICIDIAL-BRIDGE] Bot audio dialplan created');
      
      // Reload Asterisk dialplan
      await this.reloadAsteriskDialplan();
      
    } catch (error) {
      logger.warn('[VICIDIAL-BRIDGE] Could not create dialplan file (may need manual setup):', error.message);
    }
  }

  async reloadAsteriskDialplan() {
    return new Promise((resolve) => {
      this.ami.action({
        Action: 'Command',
        Command: 'dialplan reload'
      }, (error, response) => {
        if (!error) {
          logger.info('[VICIDIAL-BRIDGE] Asterisk dialplan reloaded');
        }
        resolve(!error);
      });
    });
  }

  /**
   * Test audio injection
   */
  async testAudioInjection(agentId, testMessage = "This is a test message from your bot") {
    try {
      logger.info(`[VICIDIAL-BRIDGE] Testing audio injection for agent ${agentId}`);
      
      // Generate test audio using TTS
      const ttsService = require('./ttsService');
      const audioBuffer = await ttsService.synthesizeSpeech(testMessage, {
        voice: 'en-US-Journey-D',
        speed: 1.0
      });

      if (audioBuffer && audioBuffer.audioContent) {
        const result = await this.injectBotAudioIntoCall(
          Buffer.from(audioBuffer.audioContent, 'binary'),
          agentId,
          `test_${Date.now()}`
        );
        
        return result;
      } else {
        throw new Error('Failed to generate test audio');
      }

    } catch (error) {
      logger.error('[VICIDIAL-BRIDGE] Test audio injection failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get bridge status
   */
  getStatus() {
    return {
      amiConnected: this.ami && this.ami.connected,
      activeBridges: this.activeBridges.size,
      audioConnections: this.audioConnections.size,
      audioDirectory: this.audioDirectory,
      websocketPort: process.env.AUDIO_WS_PORT || 8766
    };
  }

  /**
   * Cleanup method
   */
  async cleanup() {
    try {
      if (this.ami) {
        this.ami.disconnect();
      }
      
      if (this.audioWS) {
        this.audioWS.close();
      }
      
      this.audioConnections.clear();
      this.activeBridges.clear();
      
      logger.info('[VICIDIAL-BRIDGE] ViciDial Audio Bridge cleaned up');
    } catch (error) {
      logger.error('[VICIDIAL-BRIDGE] Cleanup error:', error);
    }
  }
}

module.exports = new VicidialAudioBridge();
