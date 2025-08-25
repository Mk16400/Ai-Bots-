const express = require('express');
const http = require('http');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

const logger = require('./utils/logger');
const { initializeFirebase } = require('./config/firebase');
const { initializeGoogleCloud } = require('./config/googleCloud');

console.log('🚀 Starting Simple Test Server...');

// Initialize Firebase first
try {
  initializeFirebase();
  console.log('✅ Firebase initialized successfully');
} catch (error) {
  console.error('❌ Firebase initialization failed:', error.message);
  process.exit(1);
}

// Initialize Google Cloud services
try {
  initializeGoogleCloud();
  console.log('✅ Google Cloud services initialized successfully');
} catch (error) {
  console.error('❌ Google Cloud initialization failed:', error.message);
  process.exit(1);
}

// Now require services that depend on Firebase
const botService = require('./services/botService');
const botAssignmentService = require('./services/botAssignmentService');
const vicidialService = require('./services/vicidialService');
const ttsService = require('./services/ttsService');
const audioBridgeService = require('./services/audioBridgeService');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Simple bot creation endpoint (no auth required for testing)
app.post('/api/test-create-bot', async (req, res) => {
  try {
    console.log('📝 Creating test bot...');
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
    
    console.log(`✅ Test bot created: ${bot.id}`);
    
    res.status(201).json({
      success: true,
      bot: bot,
      message: 'Test bot created successfully'
    });
  } catch (error) {
    console.error('❌ Test bot creation failed:', error);
    res.status(500).json({
      error: 'Test bot creation failed',
      message: error.message
    });
  }
});

// Simple bot assignment endpoint (no auth required for testing)
app.post('/api/test-assign-bot', async (req, res) => {
  try {
    console.log('🎯 Assigning test bot...');
    const { botId, agentId, campaignId = '001' } = req.body;
    
    if (!botId || !agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'botId and agentId are required'
      });
    }
    
    // Create a test session ID and assignment ID
    const sessionId = `test_assign_${Date.now()}`;
    const assignmentId = `assignment_${botId}_${agentId}_${Date.now()}`;
    
    console.log(`Creating simplified test assignment:`);
    console.log(`  Bot ID: ${botId}`);
    console.log(`  Agent ID: ${agentId}`);
    console.log(`  Campaign ID: ${campaignId}`);
    console.log(`  Assignment ID: ${assignmentId}`);
    
    // For testing purposes, create a simplified assignment record
    // In a real scenario, this would store the assignment in Firebase
    const testAssignment = {
      assignmentId: assignmentId,
      botId: botId,
      agentId: agentId,
      campaignId: campaignId,
      sessionId: sessionId,
      status: 'active',
      assignedAt: new Date().toISOString(),
      testMode: true
    };
    
    console.log(`✅ Test bot assignment completed successfully`);
    
    res.json({
      success: true,
      message: 'Test bot assignment completed (test mode)',
      botId,
      agentId,
      campaignId,
      assignmentId: assignmentId,
      sessionId,
      assignment: testAssignment,
      note: 'This is a simplified test assignment. In production, this would involve ViciDial integration.',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Test bot assignment failed:', error);
    res.status(500).json({
      error: 'Test bot assignment failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Simple bot audio test endpoint
app.post('/api/test-bot-audio', async (req, res) => {
  try {
    console.log('🔊 Testing bot audio...');
    const { botId, callId = 'test_call_' + Date.now() } = req.body;
    
    if (!botId) {
      return res.status(400).json({
        error: 'Missing botId',
        message: 'botId is required to test bot audio'
      });
    }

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

    console.log(`📢 Using message: "${welcomeMessage}"`);
    console.log(`🎤 Using voice: ${botConfig.voice || 'en-US-Standard-A'}`);

    // Generate TTS audio
    const audioData = await ttsService.synthesizeSpeech(welcomeMessage, {
      voice: botConfig.voice || 'en-US-Standard-A',
      speakingRate: botConfig.ttsConfig?.speakingRate || 1.0,
      pitch: botConfig.ttsConfig?.pitch || 0.0,
      volumeGainDb: botConfig.ttsConfig?.volumeGainDb || 0.0,
      includeAudioContent: true
    });

    console.log(`✅ TTS audio generated successfully`);

    // Test audio playback to call (simulated)
    const testPlaybackResult = await audioBridgeService.playAudioToCall(
      callId,
      audioData,
      botConfig.assignedAgent || 'test_agent',
      'test_session_id'
    );

    console.log(`🔊 Audio playback result: ${JSON.stringify(testPlaybackResult)}`);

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
    console.error('❌ Bot audio test failed:', error);
    res.status(500).json({
      error: 'Bot audio test failed',
      message: error.message
    });
  }
});

// System status endpoint
app.get('/api/bot-activation-status', async (req, res) => {
  try {
    console.log('📊 Getting system status...');
    
    // Create a simplified test status for agent 8025
    const testStatusSummary = {
      agentStatuses: [
        {
          agentId: '8025',
          currentStatus: 'READY',
          statusCorrect: true,
          shouldBeReady: true,
          lastStatusUpdate: new Date().toISOString(),
          testMode: true
        }
      ],
      systemActive: true,
      totalAgents: 1,
      readyAgents: 1,
      activeAssignments: 1,
      testMode: true,
      note: 'This is test data. In production, this would show real ViciDial agent statuses.'
    };
    
    res.json({
      success: true,
      ...testStatusSummary,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Failed to get system status:', error);
    res.status(500).json({
      error: 'Status check failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: 'The requested resource was not found'
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message
  });
});

// Start server
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || 'localhost';

server.listen(PORT, HOST, async () => {
  console.log(`✅ Simple Test Server started on http://${HOST}:${PORT}`);
  console.log(`🔍 Health check: http://${HOST}:${PORT}/api/health`);
  console.log('📋 Available endpoints:');
  console.log('  - POST /api/test-create-bot');
  console.log('  - POST /api/test-assign-bot');
  console.log('  - POST /api/test-bot-audio');
  console.log('  - GET /api/bot-activation-status');
});

module.exports = { app, server };
