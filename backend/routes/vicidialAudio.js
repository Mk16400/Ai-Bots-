const express = require('express');
const router = express.Router();
const vicidialAudioBridge = require('../services/vicidialAudioBridge');
const ttsService = require('../services/ttsService');
const logger = require('../utils/logger');

/**
 * @route   GET /api/vicidial-audio/status
 * @desc    Get audio bridge status
 * @access  Public
 */
router.get('/status', (req, res) => {
  try {
    const status = vicidialAudioBridge.getStatus();
    
    res.json({
      success: true,
      status: status,
      message: 'Audio bridge status retrieved',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('[VICIDIAL-AUDIO-API] Status check failed:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * @route   POST /api/vicidial-audio/test/:agentId
 * @desc    Test audio injection for specific agent
 * @access  Private
 */
router.post('/test/:agentId', async (req, res) => {
  try {
    const { agentId } = req.params;
    const { message = 'Hello, this is a test message from your bot. Can you hear me clearly?' } = req.body;
    
    logger.info(`[VICIDIAL-AUDIO-API] Testing audio injection for agent ${agentId}`);
    
    const result = await vicidialAudioBridge.testAudioInjection(agentId, message);
    
    if (result.success) {
      res.json({
        success: true,
        message: 'Audio injection test successful',
        agentId: agentId,
        testMessage: message,
        result: result,
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
        agentId: agentId,
        timestamp: new Date().toISOString()
      });
    }
    
  } catch (error) {
    logger.error('[VICIDIAL-AUDIO-API] Audio test failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * @route   POST /api/vicidial-audio/inject
 * @desc    Inject custom audio into active call
 * @access  Private
 */
router.post('/inject', async (req, res) => {
  try {
    const { agentId, callId, message, voice = 'en-US-Journey-D' } = req.body;
    
    if (!agentId || !message) {
      return res.status(400).json({
        success: false,
        error: 'agentId and message are required'
      });
    }
    
    logger.info(`[VICIDIAL-AUDIO-API] Injecting custom audio for agent ${agentId}`);
    
    // Generate audio using TTS
    const audioData = await ttsService.synthesizeSpeech(message, {
      voice: voice,
      speed: 1.0,
      pitch: 0.0
    });
    
    if (!audioData || !audioData.audioContent) {
      throw new Error('Failed to generate audio');
    }
    
    // Inject audio into call
    const audioBuffer = Buffer.from(audioData.audioContent, 'binary');
    const result = await vicidialAudioBridge.injectBotAudioIntoCall(
      audioBuffer, 
      agentId, 
      callId || `custom_${Date.now()}`
    );
    
    if (result.success) {
      res.json({
        success: true,
        message: 'Audio successfully injected into call',
        agentId: agentId,
        callId: callId,
        injectedMessage: message,
        result: result,
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
        agentId: agentId,
        timestamp: new Date().toISOString()
      });
    }
    
  } catch (error) {
    logger.error('[VICIDIAL-AUDIO-API] Custom audio injection failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * @route   POST /api/vicidial-audio/setup-dialplan
 * @desc    Setup Asterisk dialplan for bot audio
 * @access  Private
 */
router.post('/setup-dialplan', async (req, res) => {
  try {
    logger.info('[VICIDIAL-AUDIO-API] Setting up Asterisk dialplan for bot audio');
    
    await vicidialAudioBridge.createBotAudioDialplan();
    
    res.json({
      success: true,
      message: 'Asterisk dialplan setup completed',
      note: 'If setup failed, you may need to manually add the dialplan to your Asterisk configuration',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[VICIDIAL-AUDIO-API] Dialplan setup failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * @route   GET /api/vicidial-audio/channels/:agentId
 * @desc    Get active channels for agent
 * @access  Private
 */
router.get('/channels/:agentId', async (req, res) => {
  try {
    const { agentId } = req.params;
    
    logger.info(`[VICIDIAL-AUDIO-API] Getting channels for agent ${agentId}`);
    
    const channels = await vicidialAudioBridge.findCallChannels(agentId, 'info_request');
    
    res.json({
      success: true,
      agentId: agentId,
      channels: channels,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[VICIDIAL-AUDIO-API] Failed to get channels:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * @route   GET /api/vicidial-audio/bridges
 * @desc    Get active audio bridges
 * @access  Private
 */
router.get('/bridges', (req, res) => {
  try {
    const bridges = Array.from(vicidialAudioBridge.activeBridges.entries()).map(([id, bridge]) => ({
      id: id,
      ...bridge
    }));
    
    res.json({
      success: true,
      bridges: bridges,
      count: bridges.length,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[VICIDIAL-AUDIO-API] Failed to get bridges:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * @route   POST /api/vicidial-audio/quick-test
 * @desc    Quick test with common agent IDs
 * @access  Public
 */
router.post('/quick-test', async (req, res) => {
  try {
    const testAgents = ['8025', '8026', '8027', '8001', '1000'];
    const testMessage = 'Hello, this is your AI bot speaking. If you can hear this message, the audio bridge is working correctly.';
    
    logger.info('[VICIDIAL-AUDIO-API] Running quick audio test on common agents');
    
    const results = [];
    
    for (const agentId of testAgents) {
      try {
        const result = await vicidialAudioBridge.testAudioInjection(agentId, testMessage);
        results.push({
          agentId: agentId,
          success: result.success,
          error: result.error || null
        });
        
        // Add small delay between tests
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error) {
        results.push({
          agentId: agentId,
          success: false,
          error: error.message
        });
      }
    }
    
    const successCount = results.filter(r => r.success).length;
    
    res.json({
      success: successCount > 0,
      message: `Audio test completed. ${successCount}/${testAgents.length} agents successful.`,
      results: results,
      testMessage: testMessage,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[VICIDIAL-AUDIO-API] Quick test failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * @route   GET /api/vicidial-audio/config
 * @desc    Get current audio bridge configuration
 * @access  Public
 */
router.get('/config', (req, res) => {
  try {
    const config = {
      asteriskHost: '138.201.82.40',
      asteriskPort: 5038,
      audioWebSocketPort: process.env.AUDIO_WS_PORT || 8766,
      audioDirectory: vicidialAudioBridge.audioDirectory,
      tempDirectory: vicidialAudioBridge.tempAudioDir,
      supportedMethods: [
        'Channel Originate',
        'Direct Playback', 
        'MixMonitor',
        'Local Channel Bridge'
      ],
      requirements: [
        'Asterisk Manager Interface access',
        'FFmpeg for audio conversion',
        'Write access to audio directories',
        'Proper Asterisk dialplan configuration'
      ]
    };
    
    res.json({
      success: true,
      config: config,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('[VICIDIAL-AUDIO-API] Config retrieval failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * @route   POST /api/vicidial-audio/diagnose
 * @desc    Diagnose audio bridge setup and connectivity
 * @access  Private
 */
router.post('/diagnose', async (req, res) => {
  try {
    logger.info('[VICIDIAL-AUDIO-API] Running audio bridge diagnostics');
    
    const diagnostics = {
      timestamp: new Date().toISOString(),
      checks: {}
    };
    
    // Check AMI connection
    diagnostics.checks.amiConnection = {
      status: vicidialAudioBridge.ami && vicidialAudioBridge.ami.connected ? 'OK' : 'FAILED',
      message: vicidialAudioBridge.ami ? 'AMI initialized' : 'AMI not initialized'
    };
    
    // Check audio directories
    try {
      const fs = require('fs').promises;
      await fs.access(vicidialAudioBridge.audioDirectory);
      diagnostics.checks.audioDirectory = {
        status: 'OK',
        path: vicidialAudioBridge.audioDirectory
      };
    } catch (error) {
      diagnostics.checks.audioDirectory = {
        status: 'FAILED',
        error: error.message
      };
    }
    
    // Check FFmpeg availability
    try {
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);
      
      await execAsync('ffmpeg -version');
      diagnostics.checks.ffmpeg = {
        status: 'OK',
        message: 'FFmpeg available'
      };
    } catch (error) {
      diagnostics.checks.ffmpeg = {
        status: 'FAILED',
        message: 'FFmpeg not found - required for audio conversion'
      };
    }
    
    // Check TTS service
    try {
      const testAudio = await ttsService.synthesizeSpeech('Test', { voice: 'en-US-Standard-A' });
      diagnostics.checks.ttsService = {
        status: testAudio ? 'OK' : 'FAILED',
        message: testAudio ? 'TTS service working' : 'TTS service not responding'
      };
    } catch (error) {
      diagnostics.checks.ttsService = {
        status: 'FAILED',
        error: error.message
      };
    }
    
    // Overall health
    const failedChecks = Object.values(diagnostics.checks).filter(check => check.status === 'FAILED');
    diagnostics.overallStatus = failedChecks.length === 0 ? 'HEALTHY' : 'ISSUES_FOUND';
    diagnostics.failedChecks = failedChecks.length;
    diagnostics.totalChecks = Object.keys(diagnostics.checks).length;
    
    res.json({
      success: true,
      diagnostics: diagnostics,
      recommendations: failedChecks.length > 0 ? [
        'Check Asterisk Manager Interface connectivity',
        'Ensure FFmpeg is installed and accessible',
        'Verify audio directory permissions',
        'Test TTS service configuration'
      ] : ['System appears healthy']
    });
    
  } catch (error) {
    logger.error('[VICIDIAL-AUDIO-API] Diagnostics failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;
