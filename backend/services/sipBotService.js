const EventEmitter = require('events');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const botLogger = require('../utils/botLogger');

class SipBotService extends EventEmitter {
  constructor() {
    super();
    this.sipProcess = null;
    this.isRegistered = false;
    this.currentCall = null;
    this.audioHandler = null;
    this.sipConfig = {
      sipId: process.env.SIP_BOT_ID || '8001',
      sipPassword: process.env.SIP_BOT_PASSWORD || 'hello123',
      vicidialIp: process.env.VICIDIAL_IP || '138.201.82.40',
      sipPort: process.env.SIP_PORT || '5060'
    };
    
    // Audio configuration for VICIdial compatibility
    this.audioConfig = {
      codec: 'PCMU/8000', // ulaw codec required by VICIdial
      clockRate: 8000,
      channels: 1,
      autoAnswer: true,
      jitterBuffer: 'small'
    };
    
    this.setupDirectories();
  }

  setupDirectories() {
    // Create directories for SIP configuration and audio
    this.configDir = path.join(__dirname, '../sip_config');
    this.audioDir = path.join(__dirname, '../sip_audio');
    
    [this.configDir, this.audioDir].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        logger.info(`[SIP-BOT] Created directory: ${dir}`);
      }
    });
  }

  generateSipConfig() {
    const configPath = path.join(this.configDir, 'pjsua.cfg');
    
    const configContent = `
# PJSUA Configuration for VICIdial Bot
--id sip:${this.sipConfig.sipId}@${this.sipConfig.vicidialIp}
--registrar sip:${this.sipConfig.vicidialIp}:${this.sipConfig.sipPort}
--realm *
--username ${this.sipConfig.sipId}
--password ${this.sipConfig.sipPassword}

# Audio settings optimized for VICIdial
--auto-answer 200
--add-codec PCMU/8000
--clock-rate ${this.audioConfig.clockRate}
--no-tcp
--no-udp-ipv6

# Audio device configuration
--capture-dev 1
--playback-dev 1
--ec-tail 256
--quality 5

# Network settings
--rtp-port 4000-4100
--use-ice
--ice-no-rtcp

# Logging (minimal for production)
--log-level 2
--app-log-level 2

# Auto-answer and call handling
--duration 3600
--max-calls 1
`.trim();

    fs.writeFileSync(configPath, configContent);
    logger.info(`[SIP-BOT] SIP configuration generated: ${configPath}`);
    return configPath;
  }

  async startSipBot() {
    try {
      logger.info('[SIP-BOT] Starting SIP bot service...');
      
      // Generate fresh configuration
      const configPath = this.generateSipConfig();
      
      // Start PJSUA process
      this.sipProcess = spawn('pjsua', [
        '--config-file', configPath,
        '--null-audio', // Use null audio device initially
        '--auto-answer', '200'
      ], {
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: this.configDir
      });

      this.setupSipProcessHandlers();
      
      // Wait for SIP registration
      await this.waitForRegistration();
      
      logger.info('[SIP-BOT] SIP bot started and registered successfully');
      this.emit('sipReady', {
        sipId: this.sipConfig.sipId,
        registeredAt: new Date(),
        config: this.sipConfig
      });
      
      return true;
      
    } catch (error) {
      logger.error('[SIP-BOT] Failed to start SIP bot:', error);
      throw error;
    }
  }

  setupSipProcessHandlers() {
    if (!this.sipProcess) return;

    this.sipProcess.stdout.on('data', (data) => {
      const output = data.toString();
      this.processSipOutput(output);
    });

    this.sipProcess.stderr.on('data', (data) => {
      const error = data.toString();
      logger.warn('[SIP-BOT-ERROR]', error.trim());
    });

    this.sipProcess.on('close', (code) => {
      logger.info(`[SIP-BOT] SIP process exited with code ${code}`);
      this.isRegistered = false;
      this.sipProcess = null;
      this.emit('sipDisconnected', { code, timestamp: new Date() });
    });

    this.sipProcess.on('error', (error) => {
      logger.error('[SIP-BOT] SIP process error:', error);
      this.emit('sipError', error);
    });
  }

  processSipOutput(output) {
    const lines = output.split('\n').filter(line => line.trim());
    
    lines.forEach(line => {
      const trimmedLine = line.trim();
      
      // Registration success
      if (trimmedLine.includes('Registration complete') || 
          trimmedLine.includes('Registration successful')) {
        this.isRegistered = true;
        logger.info('[SIP-BOT] SIP registration successful');
        this.emit('sipRegistered');
      }
      
      // Incoming call detection
      if (trimmedLine.includes('Incoming call from') || 
          trimmedLine.includes('Call state changed')) {
        this.handleIncomingCall(trimmedLine);
      }
      
      // Call connected
      if (trimmedLine.includes('Call connected') || 
          trimmedLine.includes('Media session active')) {
        this.handleCallConnected(trimmedLine);
      }
      
      // Call disconnected
      if (trimmedLine.includes('Call disconnected') || 
          trimmedLine.includes('Call terminated')) {
        this.handleCallDisconnected(trimmedLine);
      }
      
      // Log important SIP events
      if (trimmedLine.includes('SIP/2.0') || 
          trimmedLine.includes('INVITE') || 
          trimmedLine.includes('BYE')) {
        botLogger.system(`[SIP-EVENT] ${trimmedLine}`);
      }
    });
  }

  async waitForRegistration(timeout = 30000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('SIP registration timeout'));
      }, timeout);

      const onRegistered = () => {
        clearTimeout(timer);
        this.removeListener('sipError', onError);
        resolve();
      };

      const onError = (error) => {
        clearTimeout(timer);
        this.removeListener('sipRegistered', onRegistered);
        reject(error);
      };

      this.once('sipRegistered', onRegistered);
      this.once('sipError', onError);
    });
  }

  handleIncomingCall(logLine) {
    try {
      logger.info('[SIP-BOT] Incoming call detected');
      
      // Extract call information
      const callInfo = {
        timestamp: new Date(),
        callId: this.generateCallId(),
        status: 'incoming',
        logLine: logLine
      };
      
      this.currentCall = callInfo;
      this.emit('incomingCall', callInfo);
      
      // Auto-answer the call (already configured in PJSUA)
      logger.info('[SIP-BOT] Auto-answering incoming call');
      
    } catch (error) {
      logger.error('[SIP-BOT] Error handling incoming call:', error);
    }
  }

  handleCallConnected(logLine) {
    try {
      logger.info('[SIP-BOT] Call connected - starting bot conversation');
      
      if (this.currentCall) {
        this.currentCall.status = 'connected';
        this.currentCall.connectedAt = new Date();
      }
      
      this.emit('callConnected', {
        callId: this.currentCall?.callId,
        connectedAt: new Date(),
        logLine: logLine
      });
      
      // Start bot audio conversation
      this.startBotConversation();
      
    } catch (error) {
      logger.error('[SIP-BOT] Error handling connected call:', error);
    }
  }

  handleCallDisconnected(logLine) {
    try {
      logger.info('[SIP-BOT] Call disconnected');
      
      if (this.currentCall) {
        this.currentCall.status = 'disconnected';
        this.currentCall.disconnectedAt = new Date();
        this.currentCall.duration = this.currentCall.disconnectedAt - this.currentCall.connectedAt;
      }
      
      this.emit('callDisconnected', {
        callId: this.currentCall?.callId,
        disconnectedAt: new Date(),
        duration: this.currentCall?.duration,
        logLine: logLine
      });
      
      // Stop bot conversation
      this.stopBotConversation();
      
      // Reset current call
      this.currentCall = null;
      
    } catch (error) {
      logger.error('[SIP-BOT] Error handling disconnected call:', error);
    }
  }

  startBotConversation() {
    try {
      logger.info('[SIP-BOT] Starting bot conversation with TTS/STT');
      
      // Initialize audio handler for real-time processing
      this.audioHandler = {
        ttsActive: false,
        sttActive: true,
        conversationStarted: new Date()
      };
      
      // Start with welcome message
      this.playWelcomeMessage();
      
      // Start listening for customer speech
      this.startSpeechRecognition();
      
    } catch (error) {
      logger.error('[SIP-BOT] Error starting bot conversation:', error);
    }
  }

  async playWelcomeMessage() {
    try {
      const welcomeText = "Hello! Thank you for calling. I'm your virtual assistant. How can I help you today?";
      
      // Generate TTS audio
      const ttsService = require('./ttsService');
      const audioData = await ttsService.synthesizeSpeech(welcomeText, {
        voice: 'en-US-Standard-A',
        speakingRate: 1.0,
        audioEncoding: 'LINEAR16', // Raw PCM for SIP
        sampleRateHertz: 8000 // 8kHz for ulaw
      });
      
      // Play audio through SIP (this would need audio device integration)
      await this.playSipAudio(audioData);
      
      logger.info('[SIP-BOT] Welcome message played');
      
    } catch (error) {
      logger.error('[SIP-BOT] Error playing welcome message:', error);
    }
  }

  async playSipAudio(audioData) {
    // This would integrate with virtual audio devices
    // For now, we'll use PJSUA's audio capabilities
    
    if (audioData.filePath && fs.existsSync(audioData.filePath)) {
      // Convert to ulaw format for SIP
      const ulawPath = await this.convertToUlaw(audioData.filePath);
      
      // Send audio command to PJSUA
      if (this.sipProcess && !this.sipProcess.killed) {
        this.sipProcess.stdin.write(`play ${ulawPath}\n`);
        logger.info('[SIP-BOT] Audio sent to SIP channel');
      }
    }
  }

  async convertToUlaw(inputPath) {
    const outputPath = path.join(this.audioDir, `ulaw_${Date.now()}.wav`);
    
    return new Promise((resolve, reject) => {
      // Use sox to convert to ulaw format
      const sox = spawn('sox', [
        inputPath,
        '-r', '8000',    // 8kHz sample rate
        '-c', '1',       // mono
        '-e', 'mu-law',  // ulaw encoding
        outputPath
      ]);
      
      sox.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error(`Sox conversion failed with code ${code}`));
        }
      });
      
      sox.on('error', reject);
    });
  }

  startSpeechRecognition() {
    try {
      logger.info('[SIP-BOT] Starting speech recognition');
      
      // This would capture audio from SIP and send to STT
      // For now, we'll simulate the process
      
      this.audioHandler.sttActive = true;
      
      // Set up periodic check for customer speech
      this.speechCheckInterval = setInterval(() => {
        if (this.audioHandler.sttActive) {
          this.processSpeechInput();
        }
      }, 1000);
      
    } catch (error) {
      logger.error('[SIP-BOT] Error starting speech recognition:', error);
    }
  }

  async processSpeechInput() {
    // This would process real audio input from SIP
    // For demonstration, we'll simulate customer responses
    
    try {
      const sttService = require('./sttService');
      
      // In real implementation, this would be audio from SIP channel
      // const audioFromSip = await this.capturesipAudio();
      // const transcription = await sttService.transcribeAudio(audioFromSip);
      
      // For now, simulate customer saying "Hello"
      if (Math.random() < 0.1) { // 10% chance each second
        const simulatedResponse = "Hello, I need help with my account";
        await this.processBotResponse(simulatedResponse);
      }
      
    } catch (error) {
      logger.error('[SIP-BOT] Error processing speech input:', error);
    }
  }

  async processBotResponse(customerText) {
    try {
      logger.info(`[SIP-BOT] Customer said: "${customerText}"`);
      
      // Generate bot response based on customer input
      let botResponse = "I understand. Let me help you with that.";
      
      if (customerText.toLowerCase().includes('hello')) {
        botResponse = "Hello! Thank you for calling. What can I help you with today?";
      } else if (customerText.toLowerCase().includes('account')) {
        botResponse = "I can help you with your account. Can you please provide your account number?";
      } else if (customerText.toLowerCase().includes('transfer')) {
        botResponse = "I'll transfer you to a human agent right away. Please hold.";
        // Trigger transfer process
        this.emit('transferRequest', { customerText, timestamp: new Date() });
        return;
      }
      
      // Generate and play TTS response
      const ttsService = require('./ttsService');
      const audioData = await ttsService.synthesizeSpeech(botResponse, {
        voice: 'en-US-Standard-A',
        speakingRate: 1.0,
        audioEncoding: 'LINEAR16',
        sampleRateHertz: 8000
      });
      
      await this.playSipAudio(audioData);
      
      logger.info(`[SIP-BOT] Bot responded: "${botResponse}"`);
      
    } catch (error) {
      logger.error('[SIP-BOT] Error processing bot response:', error);
    }
  }

  stopBotConversation() {
    try {
      logger.info('[SIP-BOT] Stopping bot conversation');
      
      if (this.speechCheckInterval) {
        clearInterval(this.speechCheckInterval);
        this.speechCheckInterval = null;
      }
      
      if (this.audioHandler) {
        this.audioHandler.sttActive = false;
        this.audioHandler.ttsActive = false;
      }
      
    } catch (error) {
      logger.error('[SIP-BOT] Error stopping bot conversation:', error);
    }
  }

  async stopSipBot() {
    try {
      logger.info('[SIP-BOT] Stopping SIP bot service...');
      
      // Stop conversation if active
      this.stopBotConversation();
      
      // Terminate SIP process
      if (this.sipProcess && !this.sipProcess.killed) {
        this.sipProcess.stdin.write('q\n'); // Quit command for PJSUA
        
        // Give it time to quit gracefully
        setTimeout(() => {
          if (this.sipProcess && !this.sipProcess.killed) {
            this.sipProcess.kill('SIGTERM');
          }
        }, 3000);
      }
      
      this.isRegistered = false;
      this.currentCall = null;
      
      logger.info('[SIP-BOT] SIP bot stopped');
      
    } catch (error) {
      logger.error('[SIP-BOT] Error stopping SIP bot:', error);
      throw error;
    }
  }

  generateCallId() {
    return `sip_call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Status methods
  getStatus() {
    return {
      isRegistered: this.isRegistered,
      currentCall: this.currentCall,
      sipConfig: this.sipConfig,
      audioConfig: this.audioConfig,
      processRunning: this.sipProcess && !this.sipProcess.killed
    };
  }

  isReady() {
    return this.isRegistered && this.sipProcess && !this.sipProcess.killed;
  }

  getCurrentCall() {
    return this.currentCall;
  }
}

module.exports = SipBotService;
