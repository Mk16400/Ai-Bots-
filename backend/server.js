const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bodyParser = require('body-parser');
const path = require('path');
require('dotenv').config();

const logger = require('./utils/logger');
const botLogger = require('./utils/botLogger'); // Enhanced bot-focused logger
const { initializeFirebase } = require('./config/firebase');
const { initializeGoogleCloud } = require('./config/googleCloud');
const AsteriskManager = require('asterisk-manager');

// Import routes
const authRoutes = require('./routes/auth');
const botRoutes = require('./routes/bots');
const vicidialRoutes = require('./routes/vicidial');
const ttsRoutes = require('./routes/tts');
const sttRoutes = require('./routes/stt');
const campaignRoutes = require('./routes/campaigns');
const agentRoutes = require('./routes/agents');
const botAssignmentRoutes = require('./routes/botAssignments');
const debugRoutes = require('./routes/debug');
const enhancedBotRoutes = require('./routes/enhancedBot');
const customerCommRoutes = require('./routes/customerComm');
const vicidialAudioRoutes = require('./routes/vicidialAudio');
const botAudioRoutes = require('./routes/botAudio');
const integratedSipBotRoutes = require('./routes/integratedSipBot');

// Import socket handlers
const socketHandlers = require('./sockets/socketHandlers');

// Import services for bot activation
const botAssignmentService = require('./services/botAssignmentService');
// Conditionally import mock or real Vicidial service based on environment
const vicidialService = process.env.USE_MOCK_VICIDIAL === 'true' ? 
  require('./services/mockVicidialService') : 
  require('./services/vicidialService');

// Log which Vicidial service is being used
console.log(`[VICIDIAL-SERVICE] Using ${process.env.USE_MOCK_VICIDIAL === 'true' ? 'MOCK' : 'REAL'} Vicidial service`);
const vicidialApiService = require('./services/vicidialApiService');
const botService = require('./services/botService');
const audioBridgeService = require('./services/audioBridgeService');
const amiService = require('./services/amiService');
const enhancedBotService = require('./services/enhancedBotService');
// Import the new enhanced audio bot integration (legacy - kept for compatibility)
// const botIntegrationService = require('./services/botIntegrationService');
// const voskWebSocketServer = require('./services/voskWebSocketServer');
const sttService = require('./services/sttService');
const ttsService = require('./services/ttsService');
const vicidialAudioBridge = require('./services/vicidialAudioBridge');
const VicidialLiveAudioService = require('./services/vicidialLiveAudioService');

// Import the new Unified Bot Service
const unifiedBotService = require('./services/unifiedBotService');

// Initialize Vicidial Live Audio Service for bot monitoring
const vicidialLiveAudioService = new VicidialLiveAudioService();

// Configure AMI - COMPLETELY SILENT, ONLY BOT DIAGNOSTICS
console.log('🔧 [SYSTEM] Initializing AMI for call bridging (logs suppressed)...');
const ami = new AsteriskManager(
  5038, // Port
  '138.201.82.40', // Host
  'admin', // Username
  '1234', // Password
  true // Reconnect option
);

ami.keepConnected();

// COMPLETELY SILENT AMI - NO EVENT LOGS, ONLY PROCESSING
ami.on('managerevent', (evt) => {
  // Process events silently for call handling
  if (evt.event === 'Dial') {
    prepareBotForCall(evt);
  }
  
  if (evt.event === 'Bridge') {
    handleBotAudioBridge(evt);
  }
  
  // NO OTHER LOGGING - Focus on bot speaking diagnostics only
});

// Minimal connection status - only failures
ami.on('connect', () => {
  // Silent connection - no logs
});

ami.on('disconnect', () => {
  // Only log if critical
  if (process.env.AMI_DEBUG === 'true') {
    console.log('❌ [AMI-CRITICAL] Disconnected from Asterisk AMI');
  }
});

ami.on('error', (err) => {
  console.log('🚨 [AMI-ERROR] Connection error:', err.message);
});

// Initialize Express app
const app = express();
const server = http.createServer(app);

// Initialize Socket.io
const io = socketIo(server, {
  cors: {
    origin: process.env.NODE_ENV === 'production' ? false : ["http://localhost:3000", "http://localhost:3001"],
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? false : ["http://localhost:3000", "http://localhost:3001"],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', limiter);
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Initialize Firebase and Google Cloud
initializeFirebase();
initializeGoogleCloud();

// ========================================
// BOT AUDIO HANDLING FUNCTIONS
// ========================================

// Prepare bot for incoming call - ENHANCED VERSION
const prepareBotForCall = async (evt) => {
  try {
    logger.info(`[BOT-PREPARE] Preparing bot for call - Channel: ${evt.channel}`);
    
    // Store call information for bot interaction
    const callInfo = {
      channel: evt.channel,
      callerIdNum: evt.calleridnum,
      callerIdName: evt.calleridname,
      destination: evt.destination,
      timestamp: new Date(),
      botReady: false
    };
    
    // Check if this call should be handled by a bot
    const botAssignment = await checkForActiveBotAssignment(evt);
    
    if (botAssignment) {
      logger.info(`[BOT-PREPARE] Found active bot assignment: ${botAssignment.assignmentId} for channel ${evt.channel}`);
      
      // Store call info for bridge handling
      global.pendingBotCalls = global.pendingBotCalls || new Map();
      global.pendingBotCalls.set(evt.channel, {
        callInfo,
        botAssignment,
        prepared: true,
        timestamp: new Date()
      });
      
      logger.info(`[BOT-PREPARE] Bot call prepared and waiting for bridge event`);
    } else {
      logger.info(`[BOT-PREPARE] No active bot assignment found for call ${evt.channel}`);
    }
    
  } catch (error) {
    logger.error('[BOT-PREPARE] Error preparing bot for call:', error);
  }
};

// Handle bot audio bridge establishment - ENHANCED VERSION
const handleBotAudioBridge = async (evt) => {
  try {
    logger.info(`[BOT-BRIDGE] Handling bot audio bridge - Channel1: ${evt.channel1}, Channel2: ${evt.channel2}`);
    
    // Check if we have pending bot calls for either channel
    global.pendingBotCalls = global.pendingBotCalls || new Map();
    
    const channels = [evt.channel1, evt.channel2];
    let pendingBotCall = null;
    let botChannel = null;
    let customerChannel = null;
    
    for (const channel of channels) {
      if (global.pendingBotCalls.has(channel)) {
        pendingBotCall = global.pendingBotCalls.get(channel);
        botChannel = channel;
        customerChannel = channels.find(ch => ch !== channel);
        break;
      }
    }
    
    if (pendingBotCall) {
      logger.info(`[BOT-BRIDGE] Bot bridge detected! Bot channel: ${botChannel}, Customer: ${customerChannel}`);
      
      // Use Unified Bot Service to start enhanced bot session
      try {
        const sessionId = await unifiedBotService.startBotSession(
          {
            ...pendingBotCall.callInfo,
            customerChannel: customerChannel,
            botChannel: botChannel
          },
          {
            botId: pendingBotCall.botAssignment.botId,
            voice: 'en-US-Standard-A',
            speakingRate: 0.9,
            volumeGainDb: 2.0
          },
          pendingBotCall.botAssignment.agentId
        );
        
        if (sessionId) {
          logger.info(`[BOT-BRIDGE] ✅ Enhanced bot session started successfully: ${sessionId}`);
          
          // Clean up pending call
          global.pendingBotCalls.delete(botChannel);
          
          // Emit event for monitoring
          amiService.emit('enhanced_bot_session_started', {
            sessionId,
            botChannel,
            customerChannel,
            assignmentId: pendingBotCall.botAssignment.assignmentId
          });
        } else {
          logger.error(`[BOT-BRIDGE] ❌ Failed to start enhanced bot session`);
        }
        
      } catch (botError) {
        logger.error('[BOT-BRIDGE] Error starting enhanced bot session:', botError);
      }
    } else {
      logger.debug(`[BOT-BRIDGE] Regular bridge, no bot interaction needed`);
    }
    
  } catch (error) {
    logger.error('[BOT-BRIDGE] Error handling bot audio bridge:', error);
  }
};

// Check for active bot assignment that should handle this call - ENHANCED VERSION
const checkForActiveBotAssignment = async (evt) => {
  try {
    // Get all active bot assignments
    const assignments = Array.from(botAssignmentService.activeAssignments.values());
    
    // Look for agent assignment that matches this call context
    const relevantAssignment = assignments.find(assignment => {
      return assignment.agentLoginInfo && 
             assignment.agentLoginInfo.active &&
             assignment.botId; // Ensure there's an actual bot assigned
    });
    
    if (relevantAssignment) {
      logger.info(`[BOT-CHECK] Found active bot assignment:`);
      logger.info(`  • Assignment ID: ${relevantAssignment.assignmentId}`);
      logger.info(`  • Agent ID: ${relevantAssignment.agentId}`);
      logger.info(`  • Bot ID: ${relevantAssignment.botId}`);
      logger.info(`  • Campaign: ${relevantAssignment.campaignId}`);
      
      return relevantAssignment;
    }
    
    logger.debug(`[BOT-CHECK] No active bot assignments found. Available: ${assignments.length}`);
    return null;
  } catch (error) {
    logger.error('[BOT-CHECK] Error checking for active bot assignment:', error);
    return null;
  }
};

// Prepare bot resources for the call
const prepareBotResources = async (callInfo) => {
  try {
    logger.info(`[BOT-RESOURCES] Preparing bot resources for channel ${callInfo.channel}`);
    
    // Initialize TTS service if needed
    const ttsService = require('./services/ttsService');
    await ttsService.initialize();
    
    // Prepare audio cache
    await audioBridgeService.initializeAudioDirectory();
    
    // Mark call as bot-ready
    callInfo.botReady = true;
    callInfo.resourcesPrepared = new Date();
    
    logger.info(`[BOT-RESOURCES] Bot resources prepared for channel ${callInfo.channel}`);
    
  } catch (error) {
    logger.error('[BOT-RESOURCES] Error preparing bot resources:', error);
    throw error;
  }
};

// Identify bridge channels (bot vs customer)
const identifyBridgeChannels = async (evt) => {
  try {
    const bridgeInfo = {
      channel1: evt.channel1,
      channel2: evt.channel2,
      hasBotChannel: false,
      botChannel: null,
      customerChannel: null,
      timestamp: new Date()
    };
    
    // Check if either channel is associated with an active bot assignment
    const assignments = Array.from(botAssignmentService.activeAssignments.values());
    
    for (const assignment of assignments) {
      if (assignment.agentLoginInfo && assignment.agentLoginInfo.active) {
        // Check if this bridge involves the agent's channel
        // This logic may need adjustment based on your Vicidial setup
        if (evt.channel1.includes(assignment.agentId) || evt.channel2.includes(assignment.agentId)) {
          bridgeInfo.hasBotChannel = true;
          bridgeInfo.botChannel = evt.channel1.includes(assignment.agentId) ? evt.channel1 : evt.channel2;
          bridgeInfo.customerChannel = bridgeInfo.botChannel === evt.channel1 ? evt.channel2 : evt.channel1;
          bridgeInfo.assignment = assignment;
          break;
        }
      }
    }
    
    return bridgeInfo;
    
  } catch (error) {
    logger.error('[BOT-BRIDGE-ID] Error identifying bridge channels:', error);
    return {
      channel1: evt.channel1,
      channel2: evt.channel2,
      hasBotChannel: false,
      error: error.message
    };
  }
};

// Start bot audio interaction
const startBotAudioInteraction = async (bridgeInfo) => {
  try {
    logger.info(`[BOT-AUDIO] Starting proactive bot audio interaction`);
    logger.info(`[BOT-AUDIO] Bot Channel: ${bridgeInfo.botChannel}`);
    logger.info(`[BOT-AUDIO] Customer Channel: ${bridgeInfo.customerChannel}`);
    
    if (!bridgeInfo.assignment || !bridgeInfo.assignment.botId) {
      throw new Error('No bot assignment found for audio interaction');
    }
    
    // Get bot configuration
    const botService = require('./services/botService');
    const botConfig = await botService.getBotById(bridgeInfo.assignment.botId);
    
    if (!botConfig) {
      throw new Error(`Bot configuration not found for ID: ${bridgeInfo.assignment.botId}`);
    }
    
    logger.info(`[BOT-AUDIO] Using bot: ${botConfig.name || botConfig.id}`);
    
    // CRITICAL FIX: Generate welcome message audio - extract from script
    let welcomeMessage = "Hello, I'm your virtual assistant. How can I help you today?";
    
    if (botConfig.script) {
      if (typeof botConfig.script === 'string') {
        // If script is a string, use the first line or entire string
        const lines = botConfig.script.split('\n').filter(line => line.trim());
        welcomeMessage = lines[0] || welcomeMessage;
      } else if (Array.isArray(botConfig.script)) {
        // If script is an array, use the first element
        welcomeMessage = botConfig.script[0] || welcomeMessage;
      } else if (botConfig.script.welcome) {
        // If script has a welcome property
        welcomeMessage = botConfig.script.welcome;
      }
    }
    
    logger.info(`[BOT-AUDIO] 🗣️ Proactively speaking: "${welcomeMessage}"`);
    
    // Use TTS to generate audio
    const ttsService = require('./services/ttsService');
    const audioData = await ttsService.synthesizeSpeech(welcomeMessage, {
      voice: botConfig.voice || 'en-US-Standard-A',
      speed: botConfig.speechSpeed || 1.0
    });
    
    // CRITICAL: Play audio to customer channel immediately (proactive speaking)
    const playbackResult = await audioBridgeService.playAudioToCall(
      bridgeInfo.customerChannel,
      audioData,
      bridgeInfo.assignment.agentId,
      bridgeInfo.assignment.agentLoginInfo.sessionId
    );
    
    if (playbackResult.success) {
      logger.info(`[BOT-AUDIO] ✅ Welcome message played proactively via ${playbackResult.method}`);
      
      // Start listening for customer response after speaking
      await startListeningForCustomerResponse(bridgeInfo);
    } else {
      logger.error(`[BOT-AUDIO] ❌ Failed to play welcome message proactively`);
    }
    
  } catch (error) {
    logger.error('[BOT-AUDIO] Error starting proactive bot audio interaction:', error);
  }
};

// Start listening for customer response
const startListeningForCustomerResponse = async (bridgeInfo) => {
  try {
    logger.info(`[BOT-LISTEN] Starting to listen for customer response on ${bridgeInfo.customerChannel}`);
    
    // This would integrate with STT (Speech-to-Text) service
    const sttService = require('./services/sttService');
    
    // Set up audio capture from customer channel
    // This is a placeholder - actual implementation depends on your telephony setup
    amiService.on('audio_data', async (audioEvent) => {
      if (audioEvent.channel === bridgeInfo.customerChannel) {
        try {
          // Convert audio to text
          const transcription = await sttService.transcribeAudio(audioEvent.audioData);
          
          if (transcription && transcription.text) {
            logger.info(`[BOT-LISTEN] Customer said: ${transcription.text}`);
            
            // Process customer response and generate bot reply
            await processBotResponse(bridgeInfo, transcription.text);
          }
          
        } catch (sttError) {
          logger.error('[BOT-LISTEN] STT processing error:', sttError);
        }
      }
    });
    
  } catch (error) {
    logger.error('[BOT-LISTEN] Error setting up customer response listener:', error);
  }
};

// Process bot response to customer
const processBotResponse = async (bridgeInfo, customerMessage) => {
  try {
    logger.info(`[BOT-RESPONSE] Processing customer message: "${customerMessage}"`);
    
    // Get bot configuration
    const botService = require('./services/botService');
    const botConfig = await botService.getBotById(bridgeInfo.assignment.botId);
    
    // Generate bot response (this could use AI/ML or predefined responses)
    let botResponse = "I understand. Let me help you with that.";
    
    // Simple keyword-based responses (you can enhance this with AI)
    if (customerMessage.toLowerCase().includes('hello') || customerMessage.toLowerCase().includes('hi')) {
      botResponse = "Hello! Thank you for calling. How can I assist you today?";
    } else if (customerMessage.toLowerCase().includes('help')) {
      botResponse = "I'm here to help you. Could you please tell me more about what you need assistance with?";
    } else if (customerMessage.toLowerCase().includes('price') || customerMessage.toLowerCase().includes('cost')) {
      botResponse = "I'd be happy to discuss pricing with you. Let me get that information for you.";
    }
    
    // Use TTS to generate response audio
    const ttsService = require('./services/ttsService');
    const responseAudio = await ttsService.synthesizeSpeech(botResponse, {
      voice: botConfig.voice || 'en-US-Standard-A',
      speed: botConfig.speechSpeed || 1.0
    });
    
    // Play response to customer
    const playbackResult = await audioBridgeService.playAudioToCall(
      bridgeInfo.customerChannel,
      responseAudio,
      bridgeInfo.assignment.agentId,
      bridgeInfo.assignment.agentLoginInfo.sessionId
    );
    
    if (playbackResult.success) {
      logger.info(`[BOT-RESPONSE] Bot response played: "${botResponse}"`);
    } else {
      logger.error(`[BOT-RESPONSE] Failed to play bot response`);
    }
    
  } catch (error) {
    logger.error('[BOT-RESPONSE] Error processing bot response:', error);
  }
};

// ========================================
// BOT ACTIVATION SYSTEM - INTEGRATED
// ========================================

// Use enhanced bot logger for all bot activation events
const botActivationLogger = {
  debug: (message, data = null) => {
    botLogger.system(message, data);
  },
  error: (message, error) => {
    botLogger.error(message, error);
  },
  warn: (message, data = null) => {
    botLogger.warning(message, data);
  }
};

// Real-time agent monitoring and auto-correction system
let agentMonitoringInterval = null;

const startAgentMonitoring = () => {
  if (agentMonitoringInterval) {
    clearInterval(agentMonitoringInterval);
  }
  
  botActivationLogger.debug('Starting real-time agent monitoring (every 10 seconds)');
  
  agentMonitoringInterval = setInterval(async () => {
    try {
      const statusSummary = await botAssignmentService.getAgentsStatusSummary();
      
      // Check each agent and auto-correct if needed
      for (const agentStatus of statusSummary.agentStatuses) {
        if (!agentStatus.statusCorrect && agentStatus.shouldBeReady) {
          botActivationLogger.warn(`DETECTED ISSUE: Agent ${agentStatus.agentId} should be READY but is ${agentStatus.currentStatus}`);
          
          // Auto-correct the agent status
          try {
            const sessionId = `auto_correct_${Date.now()}`;
            
            // Get the agent session from assignment service
            const assignments = Array.from(botAssignmentService.activeAssignments.values());
            const agentAssignment = assignments.find(a => a.agentId === agentStatus.agentId);
            
            if (agentAssignment && agentAssignment.agentLoginInfo && agentAssignment.agentLoginInfo.sessionId) {
              botActivationLogger.debug(`AUTO-CORRECTING: Agent ${agentStatus.agentId} to READY status`);
              
              const correctionResult = await aggressiveAgentActivation(
                agentStatus.agentId, 
                agentAssignment.agentLoginInfo.sessionId
              );
              
              if (correctionResult.success) {
                botActivationLogger.debug(`✅ AUTO-CORRECTION SUCCESS: Agent ${agentStatus.agentId} corrected to READY`);
              } else {
                botActivationLogger.error(`❌ AUTO-CORRECTION FAILED: Agent ${agentStatus.agentId} could not be corrected`);
              }
            } else {
              botActivationLogger.warn(`No session info available for auto-correction of agent ${agentStatus.agentId}`);
            }
          } catch (correctionError) {
            botActivationLogger.error(`Error during auto-correction for agent ${agentStatus.agentId}:`, correctionError);
          }
        }
      }
      
      // Log summary every minute (6 intervals)
      if (Date.now() % 60000 < 10000) {
        const readyAgents = statusSummary.agentStatuses.filter(a => a.currentStatus === 'READY').length;
        const totalAgents = statusSummary.agentStatuses.length;
        botActivationLogger.debug(`MONITORING SUMMARY: ${readyAgents}/${totalAgents} agents are READY`);
      }
      
    } catch (monitorError) {
      botActivationLogger.warn('Error during agent monitoring:', monitorError.message);
    }
  }, 10000); // Check every 10 seconds
};

const stopAgentMonitoring = () => {
  if (agentMonitoringInterval) {
    clearInterval(agentMonitoringInterval);
    agentMonitoringInterval = null;
    botActivationLogger.debug('Agent monitoring stopped');
  }
};

// Start Python Vosk WebSocket server
let pythonVoskProcess = null;

const startPythonVoskServer = () => {
  return new Promise((resolve) => {
    try {
      const { spawn } = require('child_process');
      const path = require('path');
      
      botActivationLogger.debug('Starting Python Vosk WebSocket server...');
      
      // Check if Python executable exists
      const pythonPath = process.platform === 'win32' ? 'C:\\Users\\hasee\\AppData\\Local\\Programs\\Python\\Python310\\python.exe' : 'python';
      
      // Check if Python file exists
      const pythonFile = path.join(__dirname, 'start-vosk-server.py');
      if (!require('fs').existsSync(pythonFile)) {
        botActivationLogger.warn('Python Vosk server file not found, skipping STT service');
        resolve(); // Don't crash, just continue
        return;
      }
      
      // Check if Python executable exists
      if (!require('fs').existsSync(pythonPath)) {
        botActivationLogger.warn('Python executable not found, skipping STT service');
        resolve(); // Don't crash, just continue
        return;
      }
      
      // Start the Python server process with detached mode to keep it running
      pythonVoskProcess = spawn(pythonPath, ['start-vosk-server.py'], {
        cwd: __dirname,
        stdio: ['pipe', 'pipe', 'pipe'],
        detached: false, // Keep attached to manage it properly
        windowsHide: true // Hide console window on Windows
      });
      
      let serverReady = false;
      let resolvePromise = false;
      
      pythonVoskProcess.stdout.on('data', (data) => {
        const output = data.toString();
        
        // Log Python server output with prefix (but filter out Vosk model loading logs)
        output.split('\n').filter(line => line.trim()).forEach(line => {
          if (line.includes('LOG (VoskAPI')) {
            // These are normal Vosk model loading messages, log them as debug
            botActivationLogger.debug(`[PYTHON-VOSK-MODEL] ${line}`);
          } else {
            botActivationLogger.debug(`[PYTHON-VOSK] ${line}`);
          }
        });
        
        // Check for multiple ready indicators
        if ((output.includes('[READY]') || output.includes('Server running!') || output.includes('ws://localhost:2700')) && !serverReady) {
          serverReady = true;
          if (!resolvePromise) {
            resolvePromise = true;
            botActivationLogger.debug('Python Vosk WebSocket server is ready and running');
            resolve();
          }
        }
      });
      
      pythonVoskProcess.stderr.on('data', (data) => {
        const error = data.toString();
        // Filter out normal Vosk model loading stderr messages
        if (error.includes('LOG (VoskAPI')) {
          botActivationLogger.debug(`[PYTHON-VOSK-MODEL] ${error.trim()}`);
        } else {
          botActivationLogger.warn(`[PYTHON-VOSK-ERROR] ${error.trim()}`);
        }
      });
      
      pythonVoskProcess.on('close', (code) => {
        if (code !== 0) {
          botActivationLogger.warn(`Python Vosk server exited unexpectedly with code ${code} - this is normal if STT is not needed`);
        } else {
          botActivationLogger.debug(`Python Vosk server shut down cleanly`);
        }
        pythonVoskProcess = null;
      });
      
      pythonVoskProcess.on('error', (error) => {
        botActivationLogger.warn('Failed to start Python Vosk server:', error.message);
        if (!resolvePromise) {
          resolvePromise = true;
          botActivationLogger.warn('Python Vosk server failed to start, but continuing without it');
          resolve(); // Don't crash the server, just continue without STT
        }
      });
      
      // Add process error handling
      pythonVoskProcess.on('exit', (code) => {
        if (code !== 0) {
          botActivationLogger.warn(`Python Vosk server exited with code ${code} - this is normal if STT is not needed`);
        }
        pythonVoskProcess = null;
      });
      
      // Add spawn error handling
      pythonVoskProcess.on('spawn', () => {
        botActivationLogger.debug('Python Vosk server process spawned successfully');
      });
      
      // Timeout after 60 seconds if server doesn't become ready (Vosk model loading can take time)
      setTimeout(() => {
        if (!serverReady && !resolvePromise) {
          resolvePromise = true;
          botActivationLogger.warn('Python Vosk server startup timeout, but continuing without it');
          resolve(); // Don't crash the server, just continue without STT
        }
      }, 60000);
      
    } catch (error) {
      botActivationLogger.warn('Error starting Python Vosk server:', error.message);
      botActivationLogger.warn('Continuing without STT service - this is not critical');
      resolve(); // Don't crash, just continue without STT
    }
  });
};

// Initialize bot activation system
const initializeBotActivationSystem = async () => {
  try {
    botActivationLogger.debug('Initializing Bot Activation System...');
    
    // CRITICAL: Initialize bot assignments from database
    try {
      await botAssignmentService.initializeAssignments();
      botActivationLogger.debug('Bot assignments loaded from database successfully');
    } catch (assignmentError) {
      botActivationLogger.error('Failed to load bot assignments from database:', assignmentError.message);
    }
    
    // Start dialer level monitoring
    await botAssignmentService.startDialerLevelMonitoring(30000);
    botActivationLogger.debug('Dialer level monitoring started with 30s interval');
    
    // Start real-time agent monitoring
    startAgentMonitoring();
    botActivationLogger.debug('Real-time agent monitoring started');
    
    // Start Python Vosk WebSocket server (NON-CRITICAL - don't crash if it fails)
    try {
      // Start Python server in background - don't wait for it
      startPythonVoskServer().catch(error => {
        botActivationLogger.warn('Python Vosk server failed to start, but continuing without it:', error.message);
      });
      botActivationLogger.debug('Python Vosk WebSocket server startup initiated (non-blocking)');
    } catch (pythonError) {
      botActivationLogger.warn('Python Vosk server startup error, but continuing without it:', pythonError.message);
    }
    
    // Initialize TTS and STT services
    try {
      await ttsService.initialize();
      botActivationLogger.debug('TTS service initialized');
    } catch (ttsError) {
      botActivationLogger.warn('TTS service initialization failed:', ttsError.message);
    }
    
    // Wait a moment for Python server to be fully ready before connecting STT
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    try {
      await sttService.initialize();
      botActivationLogger.debug('STT service initialized');
    } catch (sttError) {
      botActivationLogger.warn('STT service initialization failed:', sttError.message);
    }
    
    // Log system status
    const statusSummary = await botAssignmentService.getAgentsStatusSummary();
    botActivationLogger.debug('Initial system status', statusSummary);
    
    botActivationLogger.debug('Bot Activation System initialized successfully');
  } catch (error) {
    botActivationLogger.error('Failed to initialize Bot Activation System', error);
  }
};

// Robust agent READY activation utility
const robustAgentReady = async (agentId, agentSessionId, maxAttempts = 5) => {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    botActivationLogger.debug(`robustAgentReady: Attempt ${attempt} for agent ${agentId}`);
    // 1. Try direct API call to set agent to READY
    try {
      const directApiResult = await vicidialApiService.setAgentReady(agentId);
      if (directApiResult.success) {
        await new Promise(res => setTimeout(res, 2000));
        let status = await vicidialService.getAgentStatus(agentSessionId);
        if (status.status === 'READY') {
          botActivationLogger.debug(`robustAgentReady: Agent ${agentId} READY via direct API on attempt ${attempt}`);
          return { success: true, method: 'direct_api', attempt };
        }
      }
    } catch (e) {
      botActivationLogger.warn(`robustAgentReady: Direct API failed for agent ${agentId} on attempt ${attempt}: ${e.message}`);
    }

    // 2. Try API resume (fallback)
    try {
      const apiResult = await vicidialApiService.resumeAgent(agentId);
      await new Promise(res => setTimeout(res, 2000));
      let status = await vicidialService.getAgentStatus(agentSessionId);
      if (status.status === 'READY') {
        botActivationLogger.debug(`robustAgentReady: Agent ${agentId} READY via API on attempt ${attempt}`);
        return { success: true, method: 'api', attempt };
      }
    } catch (e) {
      botActivationLogger.warn(`robustAgentReady: API resume failed for agent ${agentId} on attempt ${attempt}: ${e.message}`);
    }

    // 3. Try Puppeteer UI
    try {
      const session = vicidialService.sessions.get(agentSessionId);
      if (session && session.page) {
        await session.page.evaluate(() => {
          const readyBtn = document.querySelector('input[value="READY"], button[value="READY"], .ready-btn');
          if (readyBtn) readyBtn.click();
          if (typeof SetStatus === 'function') SetStatus('READY');
          if (typeof change_status === 'function') change_status('READY');
        });
        await new Promise(res => setTimeout(res, 2000));
        let status = await vicidialService.getAgentStatus(agentSessionId);
        if (status.status === 'READY') {
          botActivationLogger.debug(`robustAgentReady: Agent ${agentId} READY via Puppeteer on attempt ${attempt}`);
          return { success: true, method: 'puppeteer', attempt };
        }
      }
    } catch (e) {
      botActivationLogger.warn(`robustAgentReady: Puppeteer UI failed for agent ${agentId} on attempt ${attempt}: ${e.message}`);
    }

    // 4. Reload and retry
    try {
      const session = vicidialService.sessions.get(agentSessionId);
      if (session && session.page) {
        await session.page.reload({ waitUntil: 'networkidle2' });
        botActivationLogger.debug(`robustAgentReady: Reloaded page for agent ${agentId} on attempt ${attempt}`);
      }
    } catch (e) {
      botActivationLogger.warn(`robustAgentReady: Reload failed for agent ${agentId} on attempt ${attempt}: ${e.message}`);
    }
  }
  botActivationLogger.error(`robustAgentReady: Failed to set agent ${agentId} to READY after ${maxAttempts} attempts`);
  return { success: false, message: 'Failed to set agent to READY after all attempts' };
};

// Update aggressiveAgentActivation to use robustAgentReady
const aggressiveAgentActivation = async (agentId, agentSessionId, attempts = 0) => {
  const maxAttempts = 5;
  try {
    botActivationLogger.debug(`Aggressive activation attempt ${attempts + 1}/${maxAttempts} for agent ${agentId}`);
    // Use robustAgentReady utility
    const result = await robustAgentReady(agentId, agentSessionId, maxAttempts);
    if (result.success) {
      botActivationLogger.debug(`Aggressive activation SUCCESS: Agent ${agentId} is READY via ${result.method}`);
      return { success: true, method: result.method, status: 'READY' };
    }
    // If we've tried multiple times and it's still not working, try again
    if (attempts < maxAttempts - 1) {
      botActivationLogger.warn(`Agent ${agentId} still not READY, retrying in 3 seconds... (attempt ${attempts + 1}/${maxAttempts})`);
      await new Promise(resolve => setTimeout(resolve, 3000));
      return await aggressiveAgentActivation(agentId, agentSessionId, attempts + 1);
    }
    // Final failure
    botActivationLogger.error(`FAILED: Could not activate agent ${agentId} after ${maxAttempts} attempts`);
    return { success: false, method: 'all_failed', attempts: maxAttempts };
  } catch (error) {
    botActivationLogger.error(`Aggressive activation failed for agent ${agentId}:`, error);
    return { success: false, error: error.message };
  }
};

// Utility: Ensure agent is READY using API, with retries
const ensureAgentReady = async (agentId, maxAttempts = 3) => {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    botActivationLogger.debug(`ensureAgentReady: Attempt ${attempt} for agent ${agentId}`);
    
    // Try direct API call first
    const directResult = await vicidialApiService.setAgentReady(agentId);
    if (directResult.success) {
      botActivationLogger.debug(`ensureAgentReady: Direct API call successful for agent ${agentId} on attempt ${attempt}`);
    } else {
      botActivationLogger.warn(`ensureAgentReady: Direct API call failed for agent ${agentId} on attempt ${attempt}: ${directResult.response}`);
    }
    
    // Fallback to resumeAgent
    const resumeResult = await vicidialApiService.resumeAgent(agentId);
    if (!resumeResult.success) {
      botActivationLogger.warn(`ensureAgentReady: API resume failed for agent ${agentId} on attempt ${attempt}: ${resumeResult.error}`);
      await new Promise(res => setTimeout(res, 2000));
      continue;
    }
    await new Promise(res => setTimeout(res, 2000));
    // Try to get status via API or fallback to UI
    let status = 'UNKNOWN';
    try {
      // Try API first if available
      if (vicidialApiService.getAgentStatus) {
        const apiStatus = await vicidialApiService.getAgentStatus(agentId);
        if (apiStatus && apiStatus.status) status = apiStatus.status;
      }
    } catch (e) {
      botActivationLogger.warn(`ensureAgentReady: API status check failed for agent ${agentId}: ${e.message}`);
    }
    // Fallback: try Puppeteer UI if available
    if (status === 'UNKNOWN' && vicidialService.getAgentStatusByUi) {
      try {
        const uiStatus = await vicidialService.getAgentStatusByUi(agentId);
        if (uiStatus && uiStatus.status) status = uiStatus.status;
      } catch (e) {
        botActivationLogger.warn(`ensureAgentReady: UI status check failed for agent ${agentId}: ${e.message}`);
      }
    }
    if (status === 'READY') {
      botActivationLogger.debug(`ensureAgentReady: Agent ${agentId} is READY after ${attempt} attempt(s)`);
      return { success: true, status };
    }
    botActivationLogger.warn(`ensureAgentReady: Agent ${agentId} is still ${status} after attempt ${attempt}`);
    await new Promise(res => setTimeout(res, 2000));
  }
  botActivationLogger.error(`ensureAgentReady: Failed to set agent ${agentId} to READY after ${maxAttempts} attempts`);
  return { success: false, status: 'PAUSED' };
};

// Patch assignBotWithActivation to always ensure agent is READY after assignment
const assignBotWithActivation = async (botId, agentId, campaignId, sessionId, agentPassword) => {
  try {
    botActivationLogger.debug(`Starting ENHANCED bot assignment: Bot ${botId} to Agent ${agentId} in Campaign ${campaignId}`);
    // Step 1: Assign bot to agent
    const assignmentResult = await botAssignmentService.assignBotToAgent(
      botId, agentId, campaignId, sessionId, agentPassword
    );
    if (!assignmentResult.success) {
      throw new Error(`Assignment failed: ${assignmentResult.message}`);
    }
    botActivationLogger.debug('Bot assignment successful', {
      assignmentId: assignmentResult.assignmentId,
      agentId: assignmentResult.agentId,
      campaignId: assignmentResult.campaignId
    });
    // Step 2: Call API to set agent to READY state immediately after assignment
    botActivationLogger.debug(`Calling API to set agent ${agentId} to READY state`);
    try {
      const apiResult = await vicidialApiService.setAgentReady(agentId);
      if (apiResult.success) {
        botActivationLogger.debug(`API call successful: Agent ${agentId} set to READY state`);
      } else {
        botActivationLogger.warn(`API call failed for agent ${agentId}: ${apiResult.response}`);
      }
    } catch (apiError) {
      botActivationLogger.error(`Error calling API for agent ${agentId}:`, apiError);
    }

    // Step 3: Ensure agent is READY using existing methods
    const readyResult = await ensureAgentReady(agentId);
    if (!readyResult.success) {
      botActivationLogger.error(`Agent ${agentId} could not be set to READY after assignment`);
      throw new Error(`Agent ${agentId} could not be set to READY after assignment`);
    }
    botActivationLogger.debug(`Agent ${agentId} is READY after assignment`);
    
    // Step 4: Set dialer level to ensure activation
    try {
      botActivationLogger.debug(`Setting dialer level to 2 for campaign ${campaignId}`);
      await botAssignmentService.setDialerLevel(campaignId, 2, sessionId);
      botActivationLogger.debug('Dialer level set to 2 successfully');
    } catch (dialerError) {
      botActivationLogger.error('Error setting dialer level', dialerError);
    }
    
    // Step 5: Initialize unified bot service for this assignment
    try {
      botActivationLogger.debug(`Initializing unified bot service for bot ${botId}`);
      
      // The unified bot service is already running and will handle this bot
      botActivationLogger.debug(`Unified bot service ready for bot ${botId}`);
      
    } catch (botServiceError) {
      botActivationLogger.warn(`Failed to initialize unified bot service for bot ${botId}:`, botServiceError.message);
    }
    
    // Step 6: Final comprehensive status check
    try {
      let agentSessionId = null;
      if (assignmentResult.assignment && assignmentResult.assignment.agentLoginInfo) {
        agentSessionId = assignmentResult.assignment.agentLoginInfo.sessionId;
        const finalStatus = await vicidialService.getAgentStatus(agentSessionId);
        botActivationLogger.debug(`FINAL AGENT STATUS: ${finalStatus.status}`);
        if (finalStatus.status === 'READY') {
          botActivationLogger.debug(`✅ SUCCESS: Agent ${agentId} is READY and can receive calls`);
        } else {
          botActivationLogger.error(`❌ FAILURE: Agent ${agentId} is still ${finalStatus.status} - calls will not be received`);
        }
      }
      const finalSummary = await botAssignmentService.getAgentsStatusSummary();
      botActivationLogger.debug('Final system status after assignment', finalSummary);
    } catch (finalCheckError) {
      botActivationLogger.error('Error during final status check', finalCheckError);
    }
    
    return assignmentResult;
    
  } catch (error) {
    botActivationLogger.error('Enhanced bot assignment with aggressive activation failed', error);
    throw error;
  }
};

// Force agent to ready status
const forceAgentReady = async (agentId, sessionId) => {
  try {
    botActivationLogger.debug(`Forcing agent ${agentId} to READY status`);
    
    const result = await botAssignmentService.forceAgentReady(agentId, sessionId);
    
    if (result.success) {
      botActivationLogger.debug(`Agent ${agentId} successfully forced to READY`);
    } else {
      botActivationLogger.warn(`Failed to force agent ${agentId} to READY`, result);
    }
    
    return result;
  } catch (error) {
    botActivationLogger.error(`Error forcing agent ${agentId} to READY`, error);
    throw error;
  }
};

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/bots', botRoutes);
app.use('/api/vicidial', vicidialRoutes);
app.use('/api/tts', ttsRoutes);
app.use('/api/stt', sttRoutes);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/bot-assignments', botAssignmentRoutes);
app.use('/api/debug', debugRoutes);
app.use('/api/enhanced-bot', enhancedBotRoutes);
app.use('/api/customer-comm', customerCommRoutes);
app.use('/api/vicidial-audio', vicidialAudioRoutes);
app.use('/api/bot-audio', botAudioRoutes);
app.use('/api/integrated-sip-bot', integratedSipBotRoutes);
app.use('/api/bot-integration', require('./routes/botIntegration'));

// Bot audio test endpoint to verify TTS and audio generation
app.post('/api/test-bot-audio', async (req, res) => {
  try {
    const { botId, callId = 'test_call_' + Date.now() } = req.body;
    
    if (!botId) {
      return res.status(400).json({
        error: 'Missing botId',
        message: 'botId is required to test bot audio'
      });
    }

    logger.info(`[TEST-BOT-AUDIO] Testing bot audio for botId: ${botId}`);

    // Get bot configuration
    const botConfig = await botService.getBotById(botId);
    if (!botConfig) {
      return res.status(404).json({
        error: 'Bot not found',
        message: `Bot with ID ${botId} not found`
      });
    }

    // Extract welcome message from script
    let welcomeMessage = "Hello, I'm your virtual assistant. How can I help you today?";
    
    if (botConfig.script) {
      if (typeof botConfig.script === 'string') {
        const lines = botConfig.script.split('\n').filter(line => line.trim());
        welcomeMessage = lines[0] || welcomeMessage;
      } else if (Array.isArray(botConfig.script)) {
        welcomeMessage = botConfig.script[0] || welcomeMessage;
      } else if (botConfig.script.welcome) {
        welcomeMessage = botConfig.script.welcome;
      }
    }

    logger.info(`[TEST-BOT-AUDIO] Using message: "${welcomeMessage}"`);
    logger.info(`[TEST-BOT-AUDIO] Using voice: ${botConfig.voice || 'en-US-Standard-A'}`);

    // Generate TTS audio
    const audioData = await ttsService.synthesizeSpeech(welcomeMessage, {
      voice: botConfig.voice || 'en-US-Standard-A',
      speakingRate: botConfig.ttsConfig?.speakingRate || 1.0,
      pitch: botConfig.ttsConfig?.pitch || 0.0,
      volumeGainDb: botConfig.ttsConfig?.volumeGainDb || 0.0,
      includeAudioContent: true
    });

    logger.info(`[TEST-BOT-AUDIO] TTS audio generated successfully`);
    logger.info(`[TEST-BOT-AUDIO] Audio data keys: ${Object.keys(audioData)}`);

    // Test audio playback to call (simulated)
    const testPlaybackResult = await audioBridgeService.playAudioToCall(
      callId,
      audioData,
      botConfig.assignedAgent || 'test_agent',
      'test_session_id'
    );

    logger.info(`[TEST-BOT-AUDIO] Audio playback result: ${JSON.stringify(testPlaybackResult)}`);

    res.json({
      success: true,
      message: 'Bot audio test completed',
      botConfig: {
        id: botId,
        name: botConfig.name,
        voice: botConfig.voice,
        assignedAgent: botConfig.assignedAgent
      },
      welcomeMessage,
      audioGenerated: !!audioData,
      audioData: {
        hasAudioContent: !!audioData.audioContent,
        hasFilePath: !!audioData.filePath,
        mimeType: audioData.mimeType,
        keys: Object.keys(audioData)
      },
      playbackTest: testPlaybackResult,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('[TEST-BOT-AUDIO] Bot audio test failed:', error);
    res.status(500).json({
      error: 'Bot audio test failed',
      message: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Test bot assignment endpoint (no auth required for testing)
app.post('/api/test-assign-bot', async (req, res) => {
  try {
    const { botId, agentId, campaignId = '001' } = req.body;
    
    if (!botId || !agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'botId and agentId are required'
      });
    }
    
    logger.info(`Test bot assignment: Bot ${botId} to Agent ${agentId}`);
    
    // Create a test session ID
    const sessionId = `test_assign_${Date.now()}`;
    
    // Perform the assignment using the enhanced assignment function
    const result = await assignBotWithActivation(
      botId, 
      agentId, 
      campaignId, 
      sessionId, 
      process.env.VICIDIAL_AGENT_PASSWORD || 'hello123'
    );
    
    logger.info(`Test bot assignment completed successfully`);
    
    res.json({
      success: true,
      message: 'Test bot assignment completed',
      botId,
      agentId,
      campaignId,
      assignmentId: result.assignmentId,
      sessionId,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Test bot assignment failed:', error);
    res.status(500).json({
      error: 'Test bot assignment failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Test bot creation endpoint (no auth required for testing)
app.post('/api/test-create-bot', async (req, res) => {
  try {
    const botData = req.body;
    
    // Set defaults if not provided
    const fullBotData = {
      name: botData.name || 'Test Bot',
      description: botData.description || 'Test Bot Created for Testing',
      voice: botData.voice || 'en-US-Standard-J',
      ttsConfig: botData.ttsConfig || {
        speakingRate: 1.1,
        pitch: 2.0,
        volumeGainDb: 3.0
      },
      sttConfig: botData.sttConfig || 'en-US-telephony',
      script: botData.script || ['Hello! I am a test bot. How can I help you?'],
      intents: botData.intents || [],
      isActive: botData.isActive !== undefined ? botData.isActive : true,
      assignedAgent: botData.assignedAgent || null,
      campaign: botData.campaign || '001',
      callActions: botData.callActions || {
        onWelcome: 'greet_and_listen',
        onNoResponse: 'prompt_again',
        onUnknownInput: 'clarify_and_help',
        onIntentMatch: 'respond_and_continue',
        maxRetries: 3
      },
      settings: botData.settings || {
        conversationTimeout: 45000,
        silenceTimeout: 8000,
        maxConversationDuration: 600000,
        enableInterruption: true,
        enableTransfer: true,
        autoDialing: true
      }
    };

    const bot = await botService.createBot(fullBotData);
    
    logger.info(`Test bot created: ${bot.id}`);
    
    res.status(201).json({
      success: true,
      bot: bot,
      message: 'Test bot created successfully'
    });
  } catch (error) {
    logger.error('Test bot creation failed:', error);
    res.status(500).json({
      error: 'Test bot creation failed',
      message: error.message
    });
  }
});

// Voice testing endpoint (no auth required for testing)
app.post('/api/test-voice', async (req, res) => {
  try {
    const { text, voice } = req.body;
    
    if (!text || !voice) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Text and voice are required'
      });
    }

    const voiceConfig = {
      voice: voice,
      speakingRate: 1.0,
      pitch: 0.0,
      volumeGainDb: 0.0,
      audioEncoding: 'MP3', // Use MP3 for web compatibility
      includeAudioContent: true // Request audio data in response
    };

    const audioData = await ttsService.synthesizeSpeech(text, voiceConfig);
    
    // Save audio file for immediate playback
    const fs = require('fs');
    const audioDir = path.join(__dirname, 'audio_output');
    
    // Ensure directory exists
    if (!fs.existsSync(audioDir)) {
      fs.mkdirSync(audioDir, { recursive: true });
    }
    
    const audioPath = path.join(audioDir, 'sample.mp3');
    
    // Use audio data directly if available, otherwise read from cached file
    if (audioData.audioContent) {
      fs.writeFileSync(audioPath, audioData.audioContent, 'binary');
    } else if (audioData.filePath && fs.existsSync(audioData.filePath)) {
      fs.copyFileSync(audioData.filePath, audioPath);
    }
    
    res.json({
      success: true,
      message: 'Voice test successful',
      audioPath: '/audio/sample.mp3',
      audioData: audioData.audioBase64 ? {
        base64: audioData.audioBase64,
        mimeType: audioData.mimeType || 'audio/mpeg'
      } : null,
      voice: {
        name: voice,
        config: voiceConfig
      }
    });
  } catch (error) {
    logger.error('Voice test failed:', error);
    res.status(500).json({
      error: 'Voice test failed',
      message: error.message
    });
  }
});

// Serve audio files
app.use('/audio', express.static(path.join(__dirname, 'audio_output')));

// ========================================
// ENHANCED BOT ASSIGNMENT ENDPOINTS
// ========================================

// Enhanced bot assignment with automatic activation
app.post('/api/bots/:botId/assign-with-activation', async (req, res) => {
  try {
    const { botId } = req.params;
    const { agentId, campaignId = '001', agentPassword } = req.body;
    
    botActivationLogger.debug(`Received assignment request: Bot ${botId} to Agent ${agentId}`);
    
    if (!agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'agentId is required'
      });
    }
    
    // Create a session ID for this request
    const sessionId = `enhanced_assign_${Date.now()}`;
    
    // Login admin first to get session
    try {
      botActivationLogger.debug('Logging in admin for enhanced assignment');
      await vicidialService.loginAdmin(
        sessionId,
        process.env.VICIDIAL_ADMIN_USER,
        process.env.VICIDIAL_ADMIN_PASSWORD
      );
      botActivationLogger.debug('Admin login successful for enhanced assignment');
    } catch (loginError) {
      botActivationLogger.error('Admin login failed for enhanced assignment', loginError);
      return res.status(500).json({
        error: 'Authentication failed',
        message: 'Unable to authenticate with Vicidial system'
      });
    }
    
    // Perform enhanced assignment with activation
    const result = await assignBotWithActivation(botId, agentId, campaignId, sessionId, agentPassword);
    
    botActivationLogger.debug('Enhanced assignment completed successfully', {
      botId,
      agentId,
      campaignId,
      assignmentId: result.assignmentId
    });
    
    res.json({
      success: true,
      message: 'Bot assigned and activated successfully',
      ...result,
      debug: {
        timestamp: new Date().toISOString(),
        sessionId,
        activationApplied: true
      }
    });
    
  } catch (error) {
    botActivationLogger.error('Enhanced bot assignment failed', error);
    res.status(500).json({
      error: 'Assignment failed',
      message: error.message,
      debug: {
        timestamp: new Date().toISOString(),
        errorType: error.constructor.name
      }
    });
  }
});

// Quick assign endpoint (simplified version)
app.post('/api/quick-assign', async (req, res) => {
  try {
    const { botId, agentId, campaignId = '001' } = req.body;
    
    botActivationLogger.debug(`Quick assign request: Bot ${botId} to Agent ${agentId}`);
    
    if (!botId || !agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'botId and agentId are required'
      });
    }
    
    const sessionId = `quick_assign_${Date.now()}`;
    
    // Login admin
    try {
      await vicidialService.loginAdmin(
        sessionId,
        process.env.VICIDIAL_ADMIN_USER,
        process.env.VICIDIAL_ADMIN_PASSWORD
      );
      botActivationLogger.debug('Admin login successful for quick assign');
    } catch (loginError) {
      botActivationLogger.error('Admin login failed for quick assign', loginError);
      return res.status(500).json({
        error: 'Authentication failed',
        message: 'Unable to authenticate with Vicidial system'
      });
    }
    
    // Perform assignment with activation
    const result = await assignBotWithActivation(
      botId, 
      agentId, 
      campaignId, 
      sessionId, 
      process.env.VICIDIAL_AGENT_PASSWORD || 'hello123'
    );
    
    botActivationLogger.debug('Quick assignment completed successfully');
    
    res.json({
      success: true,
      message: 'Bot quickly assigned and activated',
      botId,
      agentId,
      campaignId,
      assignmentId: result.assignmentId,
      activated: true,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    botActivationLogger.error('Quick assign failed', error);
    res.status(500).json({
      error: 'Quick assign failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Force agent ready endpoint
app.post('/api/force-agent-ready/:agentId', async (req, res) => {
  try {
    const { agentId } = req.params;
    const sessionId = `force_ready_${Date.now()}`;
    
    botActivationLogger.debug(`Force ready request for agent ${agentId}`);
    
    const result = await forceAgentReady(agentId, sessionId);
    
    res.json({
      success: true,
      message: `Agent ${agentId} forced to READY`,
      ...result,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    botActivationLogger.error(`Force ready failed for agent ${req.params.agentId}`, error);
    res.status(500).json({
      error: 'Force ready failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Get system status endpoint
app.get('/api/bot-activation-status', async (req, res) => {
  try {
    botActivationLogger.debug('System status requested');
    
    const statusSummary = await botAssignmentService.getAgentsStatusSummary();
    
    res.json({
      success: true,
      ...statusSummary,
      timestamp: new Date().toISOString(),
      systemActive: true
    });
    
  } catch (error) {
    botActivationLogger.error('Failed to get system status', error);
    res.status(500).json({
      error: 'Status check failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Get unified bot service status endpoint
app.get('/api/unified-bot-status', async (req, res) => {
  try {
    botActivationLogger.debug('Unified bot service status requested');
    
    const unifiedBotStatus = unifiedBotService.getStatus();
    
    res.json({
      success: true,
      unifiedBotService: unifiedBotStatus,
      timestamp: new Date().toISOString(),
      systemActive: true
    });
    
  } catch (error) {
    botActivationLogger.error('Failed to get unified bot service status', error);
    res.status(500).json({
      error: 'Unified bot status check failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Set dialer level endpoint
app.post('/api/set-dialer-level', async (req, res) => {
  try {
    const { campaignId = '001', dialerLevel = 2 } = req.body;
    const sessionId = `dialer_level_${Date.now()}`;
    
    botActivationLogger.debug(`Setting dialer level ${dialerLevel} for campaign ${campaignId}`);
    
    const result = await botAssignmentService.setDialerLevel(campaignId, dialerLevel, sessionId);
    
    res.json({
      success: true,
      message: `Dialer level set to ${dialerLevel}`,
      ...result,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    botActivationLogger.error('Failed to set dialer level', error);
    res.status(500).json({
      error: 'Dialer level setting failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// DEBUG ENDPOINTS FOR IMMEDIATE AGENT ACTIVATION

// Emergency activate ALL agents
app.post('/api/emergency-activate-all', async (req, res) => {
  try {
    botActivationLogger.debug('EMERGENCY: Activating ALL agents immediately');
    
    const statusSummary = await botAssignmentService.getAgentsStatusSummary();
    const results = [];
    
    for (const agentStatus of statusSummary.agentStatuses) {
      try {
        botActivationLogger.debug(`Emergency activating agent ${agentStatus.agentId}`);
        
        // Get agent assignment
        const assignments = Array.from(botAssignmentService.activeAssignments.values());
        const agentAssignment = assignments.find(a => a.agentId === agentStatus.agentId);
        
        if (agentAssignment && agentAssignment.agentLoginInfo) {
          const activationResult = await aggressiveAgentActivation(
            agentStatus.agentId,
            agentAssignment.agentLoginInfo.sessionId
          );
          
          results.push({
            agentId: agentStatus.agentId,
            success: activationResult.success,
            method: activationResult.method,
            previousStatus: agentStatus.currentStatus
          });
        } else {
          results.push({
            agentId: agentStatus.agentId,
            success: false,
            error: 'No session info available'
          });
        }
      } catch (agentError) {
        results.push({
          agentId: agentStatus.agentId,
          success: false,
          error: agentError.message
        });
      }
    }
    
    botActivationLogger.debug('Emergency activation completed', results);
    
    res.json({
      success: true,
      message: 'Emergency activation completed',
      results,
      totalAgents: results.length,
      successfulActivations: results.filter(r => r.success).length,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    botActivationLogger.error('Emergency activation failed', error);
    res.status(500).json({
      error: 'Emergency activation failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Aggressive activate specific agent
app.post('/api/aggressive-activate/:agentId', async (req, res) => {
  try {
    const { agentId } = req.params;
    botActivationLogger.debug(`AGGRESSIVE ACTIVATION requested for agent ${agentId}`);
    
    // Find agent assignment
    const assignments = Array.from(botAssignmentService.activeAssignments.values());
    const agentAssignment = assignments.find(a => a.agentId === agentId);
    
    if (!agentAssignment || !agentAssignment.agentLoginInfo) {
      return res.status(404).json({
        error: 'Agent not found or not logged in',
        message: `Agent ${agentId} is not assigned or has no active session`
      });
    }
    
    const activationResult = await aggressiveAgentActivation(
      agentId,
      agentAssignment.agentLoginInfo.sessionId
    );
    
    if (activationResult.success) {
      botActivationLogger.debug(`Aggressive activation SUCCESS for agent ${agentId}`);
      res.json({
        success: true,
        message: `Agent ${agentId} aggressively activated`,
        method: activationResult.method,
        agentId,
        timestamp: new Date().toISOString()
      });
    } else {
      botActivationLogger.error(`Aggressive activation FAILED for agent ${agentId}`);
      res.status(500).json({
        error: 'Aggressive activation failed',
        message: `Could not activate agent ${agentId}`,
        details: activationResult,
        timestamp: new Date().toISOString()
      });
    }
    
  } catch (error) {
    botActivationLogger.error(`Aggressive activation error for agent ${req.params.agentId}`, error);
    res.status(500).json({
      error: 'Activation error',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Simulate call endpoint
app.post('/api/simulate-call', async (req, res) => {
  try {
    const { agentId, botId, customerPhone } = req.body;
    
    if (!agentId || !botId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'agentId and botId are required'
      });
    }
    
    logger.info(`[SIMULATE-CALL] Simulating call for agent ${agentId} with bot ${botId}`);
    
    // Use the new bot audio service to simulate the call
    const vicidialBotAudioService = require('./services/vicidialBotAudioService');
    
    // Get bot information
    const bot = await botService.getBot(botId);
    if (!bot) {
      return res.status(404).json({ 
        success: false, 
        error: `Bot ${botId} not found` 
      });
    }
    
    // Create simulated session
    const simulatedSession = {
      agentId: agentId,
      agentChannel: `SIP/${agentId}`,
      customerChannel: `SIP/customer-${customerPhone || Date.now()}`,
      assignment: {
        botId: botId,
        agentId: agentId,
        campaign: '001'
      },
      simulationId: `sim_${Date.now()}`
    };
    
    // Register the bot agent
    vicidialBotAudioService.registerBotAgent(agentId, simulatedSession.agentChannel, simulatedSession.assignment);
    
    // Start bot interaction
    const bridgeEvent = {
      event: 'Bridge',
      channel1: simulatedSession.agentChannel,
      channel2: simulatedSession.customerChannel,
      uniqueid1: `agent_${agentId}_${Date.now()}`,
      uniqueid2: `customer_${Date.now()}`
    };
    
    // Start the bot interaction asynchronously
    setTimeout(() => {
      vicidialBotAudioService.startBotInteraction(simulatedSession, bridgeEvent);
    }, 1000);
    
    res.json({
      success: true,
      message: `Call simulated for agent ${agentId} with bot ${botId}`,
      simulation: {
        simulationId: simulatedSession.simulationId,
        agentId,
        botId,
        customerPhone: customerPhone || 'auto-generated',
        agentChannel: simulatedSession.agentChannel,
        customerChannel: simulatedSession.customerChannel
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[SIMULATE-CALL] Call simulation failed:', error);
    res.status(500).json({
      error: 'Call simulation failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Test endpoint for agent ready API
app.post('/api/test-agent-ready/:agentId', async (req, res) => {
  try {
    const { agentId } = req.params;
    botActivationLogger.debug(`Testing agent ready API for agent ${agentId}`);
    
    const result = await vicidialApiService.setAgentReady(agentId);
    
    res.json({
      success: result.success,
      message: result.success ? `Agent ${agentId} API call successful` : `Agent ${agentId} API call failed`,
      response: result.response,
      timestamp: new Date().toISOString(),
      agentId
    });
    
  } catch (error) {
    botActivationLogger.error(`Test agent ready API failed for agent ${req.params.agentId}`, error);
    res.status(500).json({
      error: 'Test API call failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Test unified bot service endpoint
app.post('/api/test-unified-bot', async (req, res) => {
  try {
    const { message, voice = 'en-US-Standard-A' } = req.body;
    
    if (!message) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'message is required'
      });
    }
    
    botActivationLogger.debug('Testing unified bot service with message:', message);
    
    // Create a test call info
    const testCallInfo = {
      channel: 'test_channel_' + Date.now(),
      callId: 'test_call_' + Date.now(),
      callerId: '+1234567890',
      destination: '+0987654321'
    };
    
    // Create a test bot config
    const testBotConfig = {
      botId: 'test_bot',
      voice: voice,
      speakingRate: 0.9,
      volumeGainDb: 2.0,
      script: {
        welcome: message,
        steps: [
          {
            id: 1,
            message: message,
            expectedResponse: "general",
            actions: ["continue"]
          }
        ]
      }
    };
    
    // Start a test bot session
    const sessionId = await unifiedBotService.startBotSession(testCallInfo, testBotConfig, 'test_agent');
    
    // Clean up the test session after 5 seconds
    setTimeout(() => {
      unifiedBotService.endBotSession(sessionId);
    }, 5000);
    
    res.json({
      success: true,
      message: 'Unified bot service test completed successfully',
      sessionId: sessionId,
      testData: {
        message: message,
        voice: voice,
        callInfo: testCallInfo,
        botConfig: testBotConfig
      },
      note: 'Test session will auto-cleanup in 5 seconds',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    botActivationLogger.error('Unified bot service test failed:', error);
    res.status(500).json({
      error: 'Unified bot service test failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// CRITICAL: Manual Enhanced Bot Session Trigger (for testing and backup)
app.post('/api/trigger-enhanced-bot-session', async (req, res) => {
  try {
    const { callChannel, customerChannel, agentId } = req.body;
    
    if (!callChannel || !agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'callChannel and agentId are required'
      });
    }
    
    logger.info(`[MANUAL-BOT-TRIGGER] Manual enhanced bot session trigger requested`);
    logger.info(`  • Call Channel: ${callChannel}`);
    logger.info(`  • Customer Channel: ${customerChannel || 'Auto-detect'}`);
    logger.info(`  • Agent ID: ${agentId}`);
    
    // Create call info object
    const callInfo = {
      channel: callChannel,
      customerChannel: customerChannel || callChannel.replace('Local', 'SIP'),
      callerIdNum: 'Test Caller',
      callerIdName: 'Manual Trigger',
      destination: 'Test',
      timestamp: new Date(),
      manualTrigger: true
    };
    
    // Start enhanced bot session directly using unified bot service
    const sessionId = await unifiedBotService.startBotSession(callInfo, {
      botId: 'manual_trigger_bot',
      voice: 'en-US-Standard-A',
      speakingRate: 0.9,
      volumeGainDb: 2.0
    }, agentId);
    
    if (sessionId) {
      logger.info(`[MANUAL-BOT-TRIGGER] ✅ Enhanced bot session started: ${sessionId}`);
      
      res.json({
        success: true,
        message: 'Enhanced bot session started successfully',
        sessionId: sessionId,
        callInfo: callInfo,
        agentId: agentId,
        timestamp: new Date().toISOString(),
        manuallyTriggered: true
      });
    } else {
      logger.error(`[MANUAL-BOT-TRIGGER] ❌ Failed to start enhanced bot session`);
      
      res.status(500).json({
        error: 'Session start failed',
        message: 'Enhanced bot session could not be started',
        callInfo: callInfo,
        agentId: agentId,
        timestamp: new Date().toISOString()
      });
    }
    
  } catch (error) {
    logger.error('[MANUAL-BOT-TRIGGER] Error in manual bot session trigger:', error);
    res.status(500).json({
      error: 'Manual trigger failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// ========================================
// VICIDIAL LIVE AUDIO SERVICE ENDPOINTS
// ========================================

// Get live audio service status
app.get('/api/vicidial-live-audio/status', async (req, res) => {
  try {
    const status = vicidialLiveAudioService.getHealthStatus();
    
    res.json({
      success: true,
      status: status,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[LIVE-AUDIO-API] Failed to get live audio status:', error);
    res.status(500).json({
      error: 'Status check failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Get active bot calls with monitoring status
app.get('/api/vicidial-live-audio/active-calls', async (req, res) => {
  try {
    const activeCalls = vicidialLiveAudioService.getActiveBotCallsWithMonitoring();
    
    res.json({
      success: true,
      activeCalls: activeCalls,
      totalCalls: Object.keys(activeCalls).length,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[LIVE-AUDIO-API] Failed to get active calls:', error);
    res.status(500).json({
      error: 'Active calls check failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Manual trigger for bot live audio (for testing)
app.post('/api/vicidial-live-audio/trigger-bot-audio', async (req, res) => {
  try {
    const { channel1, channel2, agentId, botId } = req.body;
    
    if (!channel1 || !channel2 || !agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'channel1, channel2, and agentId are required'
      });
    }
    
    logger.info(`[LIVE-AUDIO-API] Manual bot audio trigger requested`);
    logger.info(`  • Channel1: ${channel1}`);
    logger.info(`  • Channel2: ${channel2}`);
    logger.info(`  • Agent ID: ${agentId}`);
    
    // Create a mock bridge event
    const bridgeEvent = {
      event: 'Bridge',
      channel1: channel1,
      channel2: channel2,
      timestamp: new Date()
    };
    
    // Find or create bot call info
    const botCallInfo = {
      assignment: {
        agentId: agentId,
        botId: botId || 'test_bot',
        campaignId: '001'
      },
      agentChannel: channel1,
      customerChannel: channel2
    };
    
    // Manually trigger bot audio bridge setup
    await vicidialLiveAudioService.setupBotAudioBridge(bridgeEvent, botCallInfo);
    
    res.json({
      success: true,
      message: 'Bot audio bridge triggered successfully',
      bridgeInfo: {
        channel1,
        channel2,
        agentId,
        botId: botId || 'test_bot'
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[LIVE-AUDIO-API] Manual bot audio trigger failed:', error);
    res.status(500).json({
      error: 'Bot audio trigger failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Test live monitoring integration
app.post('/api/vicidial-live-audio/test-monitoring', async (req, res) => {
  try {
    const { sessionId } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({
        error: 'Missing sessionId',
        message: 'sessionId is required to test monitoring'
      });
    }
    
    logger.info(`[LIVE-AUDIO-API] Testing monitoring for session: ${sessionId}`);
    
    // Get session info from active calls
    const activeCalls = vicidialLiveAudioService.getActiveBotCallsWithMonitoring();
    const sessionCall = activeCalls[sessionId];
    
    if (!sessionCall) {
      return res.status(404).json({
        error: 'Session not found',
        message: `No active bot call found for session ${sessionId}`
      });
    }
    
    // Test monitoring enhancement
    const testResult = {
      sessionId: sessionId,
      monitoringStatus: sessionCall.isMonitored ? 'ACTIVE' : 'INACTIVE',
      bridgeStatus: sessionCall.bridgeStatus,
      audioMixed: sessionCall.audioMixed,
      monitoringEnabled: sessionCall.monitoringEnabled,
      channels: {
        agent: sessionCall.agentChannel,
        customer: sessionCall.customerChannel
      }
    };
    
    res.json({
      success: true,
      message: 'Monitoring test completed',
      testResult: testResult,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[LIVE-AUDIO-API] Monitoring test failed:', error);
    res.status(500).json({
      error: 'Monitoring test failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Enable live monitoring for existing call
app.post('/api/vicidial-live-audio/enable-monitoring/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    logger.info(`[LIVE-AUDIO-API] Enabling monitoring for session: ${sessionId}`);
    
    // Get session from active calls
    const activeCalls = vicidialLiveAudioService.activeBotCalls;
    const botCall = activeCalls.get(sessionId);
    
    if (!botCall) {
      return res.status(404).json({
        error: 'Session not found',
        message: `No active bot call found for session ${sessionId}`
      });
    }
    
    // Enable monitoring
    await vicidialLiveAudioService.enableLiveMonitoring(botCall);
    
    res.json({
      success: true,
      message: `Live monitoring enabled for session ${sessionId}`,
      sessionId: sessionId,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error(`[LIVE-AUDIO-API] Failed to enable monitoring for session ${req.params.sessionId}:`, error);
    res.status(500).json({
      error: 'Enable monitoring failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// ========================================
// COMPREHENSIVE DIAGNOSTIC ENDPOINTS
// ========================================
app.get('/api/diagnostic/comprehensive', async (req, res) => {
  try {
    logger.info('[DIAGNOSTIC-API] Starting comprehensive bot diagnostic...');
    
    const ComprehensiveBotDiagnostic = require('./debug/comprehensive_bot_diagnostic');
    const diagnostic = new ComprehensiveBotDiagnostic();
    
    const results = await diagnostic.runFullDiagnostic();
    
    res.json({
      success: true,
      diagnostic: results,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[DIAGNOSTIC-API] Comprehensive diagnostic failed:', error);
    res.status(500).json({
      error: 'Diagnostic failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Quick diagnostic for immediate issues
app.get('/api/diagnostic/quick', async (req, res) => {
  try {
    logger.info('[DIAGNOSTIC-API] Running quick diagnostic...');
    
    const quickResults = {
      timestamp: new Date().toISOString(),
      services: {},
      criticalIssues: [],
      recommendations: []
    };
    
    // Check TTS Service
    try {
      await ttsService.initialize();
      quickResults.services.tts = { status: 'OK', message: 'TTS service initialized' };
    } catch (ttsError) {
      quickResults.services.tts = { status: 'ERROR', message: ttsError.message };
      quickResults.criticalIssues.push('TTS service not available');
    }
    
    // Check STT Service
    try {
      const sttConnected = await sttService.initialize();
      quickResults.services.stt = {
        status: sttConnected ? 'OK' : 'FALLBACK',
        message: sttConnected ? 'STT connected to Vosk server' : 'STT in fallback mode'
      };
      if (!sttConnected) {
        quickResults.recommendations.push('Start Python Vosk server for real-time STT');
      }
    } catch (sttError) {
      quickResults.services.stt = { status: 'ERROR', message: sttError.message };
    }
    
    // Check Bot Assignments
    try {
      const statusSummary = await botAssignmentService.getAgentsStatusSummary();
      quickResults.services.botAssignments = {
        status: 'OK',
        agentCount: statusSummary.agentStatuses.length,
        readyAgents: statusSummary.agentStatuses.filter(a => a.currentStatus === 'READY').length
      };
    } catch (assignmentError) {
      quickResults.services.botAssignments = { status: 'ERROR', message: assignmentError.message };
    }
    
    // Check AMI Connection
    if (audioBridgeService.ami) {
      quickResults.services.ami = { status: 'OK', message: 'AMI connection available' };
    } else {
      quickResults.services.ami = { status: 'ERROR', message: 'AMI connection not available' };
      quickResults.criticalIssues.push('AMI connection required for audio playback');
    }
    
    // Overall health assessment
    const errorCount = Object.values(quickResults.services).filter(s => s.status === 'ERROR').length;
    quickResults.overallHealth = errorCount === 0 ? 'HEALTHY' : errorCount < 2 ? 'DEGRADED' : 'CRITICAL';
    
    res.json({
      success: true,
      diagnostic: quickResults,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[DIAGNOSTIC-API] Quick diagnostic failed:', error);
    res.status(500).json({
      error: 'Quick diagnostic failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Real-time status with auto-fix
app.get('/api/status-with-autofix', async (req, res) => {
  try {
    botActivationLogger.debug('Status check with auto-fix requested');
    
    const statusSummary = await botAssignmentService.getAgentsStatusSummary();
    const fixes = [];
    
    // Auto-fix any incorrect statuses
    for (const agentStatus of statusSummary.agentStatuses) {
      if (!agentStatus.statusCorrect && agentStatus.shouldBeReady) {
        botActivationLogger.debug(`Auto-fixing agent ${agentStatus.agentId}`);
        
        try {
          const assignments = Array.from(botAssignmentService.activeAssignments.values());
          const agentAssignment = assignments.find(a => a.agentId === agentStatus.agentId);
          
          if (agentAssignment && agentAssignment.agentLoginInfo) {
            const fixResult = await aggressiveAgentActivation(
              agentStatus.agentId,
              agentAssignment.agentLoginInfo.sessionId
            );
            
            fixes.push({
              agentId: agentStatus.agentId,
              fixed: fixResult.success,
              method: fixResult.method
            });
          }
        } catch (fixError) {
          fixes.push({
            agentId: agentStatus.agentId,
            fixed: false,
            error: fixError.message
          });
        }
      }
    }
    
    // Get updated status after fixes
    const updatedStatus = await botAssignmentService.getAgentsStatusSummary();
    
    res.json({
      success: true,
      ...updatedStatus,
      autoFixes: fixes,
      fixesApplied: fixes.length,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    botActivationLogger.error('Status with auto-fix failed', error);
    res.status(500).json({
      error: 'Status check failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Health check endpoints
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    services: {
      vicidial: process.env.USE_MOCK_VICIDIAL === 'true' ? 'mock' : 'live',
      googleCloud: process.env.USE_MOCK_GOOGLE_CLOUD === 'true' ? 'mock' : 'live'
    }
  });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  logger.info(`New client connected: ${socket.id}`);
  
  // Register socket handlers
  socketHandlers.registerHandlers(socket, io);
  
  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: 'The requested resource was not found'
  });
});

// Start server
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || 'localhost';
server.listen(PORT, HOST, async () => {
  logger.info(`Alphonic Bots Backend Server started on http://${HOST}:${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`Health check: http://${HOST}:${PORT}/api/health`);
  
  // Initialize bot activation system
  botActivationLogger.debug('Server started, initializing Bot Activation System...');
  await initializeBotActivationSystem();
  
  // Log available enhanced endpoints
  botActivationLogger.debug('Enhanced Bot Assignment Endpoints Available:');
  botActivationLogger.debug('- POST /api/quick-assign (for quick bot assignment)');
  botActivationLogger.debug('- POST /api/bots/:botId/assign-with-activation (for detailed assignment)');
  botActivationLogger.debug('- POST /api/force-agent-ready/:agentId (to force agent READY)');
  botActivationLogger.debug('- GET /api/bot-activation-status (to check system status)');
  botActivationLogger.debug('- POST /api/set-dialer-level (to set dialer level)');
  botActivationLogger.debug('- POST /api/test-agent-ready/:agentId (to test API integration)');
  
  // Log unified bot service endpoints
  botActivationLogger.debug('Unified Bot Service Endpoints Available:');
  botActivationLogger.debug('- GET /api/unified-bot-status (to check unified bot service status)');
  botActivationLogger.debug('- POST /api/test-unified-bot (to test unified bot service)');
  botActivationLogger.debug('- All /api/bot-integration/* endpoints (for complete bot management)');
  
  botActivationLogger.debug('=== BOT ACTIVATION SYSTEM + UNIFIED BOT SERVICE READY ===');
});

// Graceful shutdown with bot activation system cleanup
const gracefulShutdown = async (signal) => {
  logger.info(`${signal} received, shutting down gracefully`);
  
  try {
    // Cleanup bot activation system
    botActivationLogger.debug('Cleaning up Bot Activation System...');
    
    // Stop agent monitoring
    stopAgentMonitoring();
    
    // Kill Python Vosk server process if running
    if (pythonVoskProcess) {
      botActivationLogger.debug('Terminating Python Vosk server...');
      pythonVoskProcess.kill('SIGTERM');
      pythonVoskProcess = null;
    }
    
    // Cleanup STT service
    try {
      await sttService.cleanup();
      botActivationLogger.debug('STT service cleanup completed');
    } catch (sttError) {
      botActivationLogger.warn('STT service cleanup failed:', sttError.message);
    }
    
    await botAssignmentService.cleanup();
    await vicidialService.cleanup();
    await audioBridgeService.cleanup();
    botActivationLogger.debug('Bot Activation System cleanup completed');
  } catch (cleanupError) {
    botActivationLogger.error('Error during cleanup', cleanupError);
  }
  
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  botActivationLogger.error('Uncaught Exception', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason, promise) => {
  botActivationLogger.error('Unhandled Rejection at Promise', { reason, promise });
  gracefulShutdown('UNHANDLED_REJECTION');
});

module.exports = { app, server, io };
