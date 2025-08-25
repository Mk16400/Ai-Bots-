const express = require('express');
const router = express.Router();
const botIntegrationService = require('../services/botIntegrationService');
const logger = require('../utils/logger');

// Get health status of the enhanced bot system
router.get('/status', (req, res) => {
  try {
    const status = botIntegrationService.getHealthStatus();
    res.json({
      success: true,
      ...status,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('[API-ENHANCED] Error getting status:', error);
    res.status(500).json({ error: 'Failed to get status', message: error.message });
  }
});

// Get all active bot calls
router.get('/active-calls', (req, res) => {
  try {
    const activeCalls = botIntegrationService.getActiveBotCalls();
    res.json({
      success: true,
      activeCalls: activeCalls,
      count: Object.keys(activeCalls).length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('[API-ENHANCED] Error getting active calls:', error);
    res.status(500).json({ error: 'Failed to get active calls', message: error.message });
  }
});

// Get status of a specific bot session
router.get('/session-status/:channel', (req, res) => {
  try {
    const { channel } = req.params;
    const status = botIntegrationService.getBotSessionStatus(channel);
    
    if (status) {
      res.json({ success: true, ...status, timestamp: new Date().toISOString() });
    } else {
      res.status(404).json({ error: 'Not found', message: `No active session found for channel ${channel}` });
    }
  } catch (error) {
    logger.error(`[API-ENHANCED] Error getting session status for ${req.params.channel}:`, error);
    res.status(500).json({ error: 'Failed to get session status', message: error.message });
  }
});

// Manually end a bot session
router.post('/end-session/:channel', async (req, res) => {
  try {
    const { channel } = req.params;
    const { reason = 'manual_termination' } = req.body;

    const result = await botIntegrationService.endBotSession(channel, reason);
    
    if (result) {
      res.json({ success: true, message: 'Bot session ended successfully' });
    } else {
      res.status(404).json({ error: 'Not found', message: `No active session found for channel ${channel}` });
    }
  } catch (error) {
    logger.error(`[API-ENHANCED] Error ending session for ${req.params.channel}:`, error);
    res.status(500).json({ error: 'Failed to end session', message: error.message });
  }
});

// Test TTS generation with correct format (for debugging)
router.post('/test-tts', async (req, res) => {
  try {
    const { text, voiceConfig } = req.body;
    
    if (!text) {
      return res.status(400).json({ error: 'Missing required field', message: 'text is required' });
    }
    
    const ttsService = require('../services/ttsService');
    const audioFilePath = await ttsService.synthesizeSpeech(text, voiceConfig);
    
    res.json({
      success: true,
      message: 'TTS audio generated successfully',
      audioFilePath: audioFilePath,
      text: text
    });
    
  } catch (error) {
    logger.error('[API-ENHANCED] Error generating TTS:', error);
    res.status(500).json({ error: 'Failed to generate TTS', message: error.message });
  }
});

// Test starting a bot session manually (for debugging)
router.post('/test-start-session', async (req, res) => {
  try {
    const { callInfo, agentId } = req.body;

    if (!callInfo || !agentId) {
      return res.status(400).json({ error: 'Missing required fields', message: 'callInfo and agentId are required' });
    }

    const sessionId = await botIntegrationService.handleBotCall(callInfo, agentId);

    if (sessionId) {
      res.json({
        success: true,
        message: 'Test bot session started successfully',
        sessionId: sessionId
      });
    } else {
      res.status(500).json({ error: 'Failed to start test session', message: 'Check server logs for details' });
    }

  } catch (error) {
    logger.error('[API-ENHANCED] Error starting test session:', error);
    res.status(500).json({ error: 'Failed to start test session', message: error.message });
  }
});

// Original enhanced bot routes continue below...
const enhancedBotService = require('../services/enhancedBotService');
const amiService = require('../services/amiService');

// Get all active scripts
router.get('/active-scripts', async (req, res) => {
    try {
        const activeScripts = enhancedBotService.getActiveScripts();
        res.json({
            success: true,
            data: activeScripts,
            total: activeScripts.length
        });
    } catch (error) {
        logger.error('[API] Error getting active scripts:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get all bot sessions
router.get('/bot-sessions', async (req, res) => {
    try {
        const botSessions = enhancedBotService.getBotSessions();
        res.json({
            success: true,
            data: botSessions,
            total: botSessions.length
        });
    } catch (error) {
        logger.error('[API] Error getting bot sessions:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get script library
router.get('/script-library', async (req, res) => {
    try {
        const scriptLibrary = enhancedBotService.getScriptLibrary();
        res.json({
            success: true,
            data: scriptLibrary,
            total: scriptLibrary.length
        });
    } catch (error) {
        logger.error('[API] Error getting script library:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Create a custom script
router.post('/create-script', async (req, res) => {
    try {
        const { id, name, steps } = req.body;

        if (!id || !name || !steps || !Array.isArray(steps)) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: id, name, steps'
            });
        }

        const result = await enhancedBotService.createCustomScript({
            id,
            name,
            steps
        });

        res.json(result);
    } catch (error) {
        logger.error('[API] Error creating custom script:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Force complete a script
router.post('/force-complete/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const result = await enhancedBotService.forceCompleteScript(sessionId);
        res.json(result);
    } catch (error) {
        logger.error('[API] Error force completing script:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get AMI connection status and statistics
router.get('/ami-status', async (req, res) => {
    try {
        const stats = amiService.getActiveCallStats();
        res.json({
            success: true,
            data: {
                ...stats,
                timestamp: new Date()
            }
        });
    } catch (error) {
        logger.error('[API] Error getting AMI status:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get all active channels
router.get('/active-channels', async (req, res) => {
    try {
        const activeChannels = amiService.getAllActiveChannels();
        res.json({
            success: true,
            data: activeChannels,
            total: activeChannels.length
        });
    } catch (error) {
        logger.error('[API] Error getting active channels:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get specific channel data
router.get('/channel/:channelId', async (req, res) => {
    try {
        const { channelId } = req.params;
        const channelData = amiService.getChannelData(channelId);
        
        if (!channelData) {
            return res.status(404).json({
                success: false,
                error: 'Channel not found'
            });
        }

        res.json({
            success: true,
            data: channelData
        });
    } catch (error) {
        logger.error('[API] Error getting channel data:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Originate a call through AMI
router.post('/originate-call', async (req, res) => {
    try {
        const { phoneNumber, context, extension, priority, callerId } = req.body;

        if (!phoneNumber || !context || !extension) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: phoneNumber, context, extension'
            });
        }

        const result = await amiService.originateCall(
            phoneNumber,
            context,
            extension,
            priority || 1,
            callerId
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('[API] Error originating call:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Hangup a channel
router.post('/hangup/:channelId', async (req, res) => {
    try {
        const { channelId } = req.params;
        const result = await amiService.hangupChannel(channelId);
        
        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('[API] Error hanging up channel:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Send DTMF to a channel
router.post('/send-dtmf', async (req, res) => {
    try {
        const { channelId, digit } = req.body;

        if (!channelId || !digit) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: channelId, digit'
            });
        }

        const result = await amiService.sendDTMF(channelId, digit);
        
        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('[API] Error sending DTMF:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Play audio to a channel
router.post('/play-audio', async (req, res) => {
    try {
        const { channelId, audioFile } = req.body;

        if (!channelId || !audioFile) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: channelId, audioFile'
            });
        }

        const result = await amiService.playAudioToChannel(channelId, audioFile);
        
        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('[API] Error playing audio:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get real-time dashboard data
router.get('/dashboard', async (req, res) => {
    try {
        const amiStats = amiService.getActiveCallStats();
        const activeScripts = enhancedBotService.getActiveScripts();
        const botSessions = enhancedBotService.getBotSessions();
        const scriptLibrary = enhancedBotService.getScriptLibrary();

        const dashboard = {
            ami: {
                connected: amiStats.isAMIConnected,
                totalActiveChannels: amiStats.totalActiveChannels,
                totalBotChannels: amiStats.totalBotChannels,
                activeChannels: amiStats.activeChannels,
                botChannels: amiStats.botChannels
            },
            scripts: {
                active: activeScripts.length,
                library: scriptLibrary.length,
                activeDetails: activeScripts
            },
            sessions: {
                total: botSessions.length,
                active: botSessions.filter(s => s.status === 'active').length,
                completed: botSessions.filter(s => s.status === 'completed').length,
                details: botSessions
            },
            timestamp: new Date()
        };

        res.json({
            success: true,
            data: dashboard
        });
    } catch (error) {
        logger.error('[API] Error getting dashboard data:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// WebSocket endpoint for real-time updates
router.get('/events', (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
    });

    // Send initial connection message
    res.write(`data: ${JSON.stringify({ type: 'connected', message: 'Connected to AMI events' })}\n\n`);

    // Listen for AMI events
    const handleAMIEvent = (eventData) => {
        res.write(`data: ${JSON.stringify({ type: 'ami_event', data: eventData })}\n\n`);
    };

    const handleBotEvent = (eventData) => {
        res.write(`data: ${JSON.stringify({ type: 'bot_event', data: eventData })}\n\n`);
    };

    // Subscribe to events
    amiService.on('call_dial', handleAMIEvent);
    amiService.on('call_hangup', handleAMIEvent);
    amiService.on('channel_bridge', handleAMIEvent);
    amiService.on('bot_script_start', handleBotEvent);
    
    enhancedBotService.on('script_completed', handleBotEvent);
    enhancedBotService.on('session_hangup', handleBotEvent);

    // Handle client disconnect
    req.on('close', () => {
        amiService.off('call_dial', handleAMIEvent);
        amiService.off('call_hangup', handleAMIEvent);
        amiService.off('channel_bridge', handleAMIEvent);
        amiService.off('bot_script_start', handleBotEvent);
        
        enhancedBotService.off('script_completed', handleBotEvent);
        enhancedBotService.off('session_hangup', handleBotEvent);
    });
});

module.exports = router;
