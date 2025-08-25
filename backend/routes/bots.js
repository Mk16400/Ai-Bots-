const express = require('express');
const { authenticate, requireAdmin, requireAdminOrAgent } = require('../middleware/auth');
const botService = require('../services/botService');
const { VOICE_PRESETS } = require('../config/googleCloud');
const logger = require('../utils/logger');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticate);

// Get all bots
router.get('/', requireAdminOrAgent, async (req, res) => {
  try {
    const bots = await botService.getAllBots();
    res.json({
      success: true,
      bots: bots
    });
  } catch (error) {
    logger.error('Failed to get bots:', error);
    res.status(500).json({
      error: 'Failed to retrieve bots',
      message: error.message
    });
  }
});

// Get a specific bot
router.get('/:id', requireAdminOrAgent, async (req, res) => {
  try {
    const bot = await botService.getBot(req.params.id);
    
    if (!bot) {
      return res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }

    res.json({
      success: true,
      bot: bot
    });
  } catch (error) {
    logger.error('Failed to get bot:', error);
    res.status(500).json({
      error: 'Failed to retrieve bot',
      message: error.message
    });
  }
});

// Create a new bot
router.post('/', requireAdmin, async (req, res) => {
  try {
    const {
      name,
      description,
      voice,
      ttsConfig,
      sttConfig,
      script,
      intents,
      assignedAgent,
      campaign,
      callActions,
      settings
    } = req.body;

    // Validate required fields
    if (!name || !script) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Name and script are required'
      });
    }

    // Validate voice preset
    if (voice && !VOICE_PRESETS[voice]) {
      return res.status(400).json({
        error: 'Invalid voice preset',
        message: 'The specified voice preset is not supported'
      });
    }

    // Validate intents structure
    if (intents && !Array.isArray(intents)) {
      return res.status(400).json({
        error: 'Invalid intents format',
        message: 'Intents must be an array'
      });
    }

    // Validate intents content
    if (intents) {
      for (const intent of intents) {
        if (!intent.name || !intent.keywords || !intent.action) {
          return res.status(400).json({
            error: 'Invalid intent structure',
            message: 'Each intent must have name, keywords, and action'
          });
        }
      }
    }

    const botData = {
      name,
      description,
      voice,
      ttsConfig,
      sttConfig,
      script,
      intents: intents || [],
      assignedAgent,
      campaign,
      callActions,
      settings
    };

    const bot = await botService.createBot(botData);
    
    logger.info(`Bot created: ${bot.id} by user: ${req.user.username}`);
    
    res.status(201).json({
      success: true,
      bot: bot
    });
  } catch (error) {
    logger.error('Failed to create bot:', error);
    res.status(500).json({
      error: 'Failed to create bot',
      message: error.message
    });
  }
});

// Update a bot
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    const updates = req.body;

    // Validate voice preset if provided
    if (updates.voice && !VOICE_PRESETS[updates.voice]) {
      return res.status(400).json({
        error: 'Invalid voice preset',
        message: 'The specified voice preset is not supported'
      });
    }

    // Validate intents structure if provided
    if (updates.intents && !Array.isArray(updates.intents)) {
      return res.status(400).json({
        error: 'Invalid intents format',
        message: 'Intents must be an array'
      });
    }

    // Validate intents content if provided
    if (updates.intents) {
      for (const intent of updates.intents) {
        if (!intent.name || !intent.keywords || !intent.action) {
          return res.status(400).json({
            error: 'Invalid intent structure',
            message: 'Each intent must have name, keywords, and action'
          });
        }
      }
    }

    const result = await botService.updateBot(botId, updates);
    
    if (result.success) {
      logger.info(`Bot updated: ${botId} by user: ${req.user.username}`);
      res.json({
        success: true,
        message: 'Bot updated successfully'
      });
    } else {
      res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }
  } catch (error) {
    logger.error('Failed to update bot:', error);
    res.status(500).json({
      error: 'Failed to update bot',
      message: error.message
    });
  }
});

// Delete a bot
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    const result = await botService.deleteBot(botId);
    
    if (result.success) {
      logger.info(`Bot deleted: ${botId} by user: ${req.user.username}`);
      res.json({
        success: true,
        message: 'Bot deleted successfully'
      });
    } else {
      res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }
  } catch (error) {
    logger.error('Failed to delete bot:', error);
    res.status(500).json({
      error: 'Failed to delete bot',
      message: error.message
    });
  }
});

// Start a bot
router.post('/:id/start', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    const result = await botService.startBot(botId);
    
    if (result.success) {
      logger.info(`Bot started: ${botId} by user: ${req.user.username}`);
      res.json({
        success: true,
        message: 'Bot started successfully',
        botId: botId
      });
    } else {
      res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }
  } catch (error) {
    logger.error('Failed to start bot:', error);
    res.status(500).json({
      error: 'Failed to start bot',
      message: error.message
    });
  }
});

// Stop a bot
router.post('/:id/stop', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    const result = await botService.stopBot(botId);
    
    if (result.success) {
      logger.info(`Bot stopped: ${botId} by user: ${req.user.username}`);
      res.json({
        success: true,
        message: 'Bot stopped successfully',
        botId: botId
      });
    } else {
      res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }
  } catch (error) {
    logger.error('Failed to stop bot:', error);
    res.status(500).json({
      error: 'Failed to stop bot',
      message: error.message
    });
  }
});

// Get active bots
router.get('/status/active', requireAdminOrAgent, async (req, res) => {
  try {
    const activeBots = botService.getAllActiveBots();
    res.json({
      success: true,
      activeBots: activeBots
    });
  } catch (error) {
    logger.error('Failed to get active bots:', error);
    res.status(500).json({
      error: 'Failed to retrieve active bots',
      message: error.message
    });
  }
});

// Get bot statistics
router.get('/:id/stats', requireAdminOrAgent, async (req, res) => {
  try {
    const botId = req.params.id;
    const activeBot = botService.getActiveBot(botId);
    
    if (!activeBot) {
      return res.status(404).json({
        error: 'Bot not active',
        message: 'Bot is not currently running'
      });
    }

    const stats = {
      botId: botId,
      name: activeBot.name,
      status: activeBot.status,
      startTime: activeBot.startTime,
      uptime: Date.now() - activeBot.startTime,
      activeCallsCount: activeBot.activeCallsCount,
      totalCallsHandled: activeBot.totalCallsHandled,
      assignedAgent: activeBot.assignedAgent,
      campaign: activeBot.campaign
    };

    res.json({
      success: true,
      stats: stats
    });
  } catch (error) {
    logger.error('Failed to get bot stats:', error);
    res.status(500).json({
      error: 'Failed to retrieve bot statistics',
      message: error.message
    });
  }
});

// Get available voice presets
router.get('/config/voices', requireAdminOrAgent, async (req, res) => {
  try {
    const voices = Object.keys(VOICE_PRESETS).map(key => ({
      id: key,
      ...VOICE_PRESETS[key]
    }));

    res.json({
      success: true,
      voices: voices
    });
  } catch (error) {
    logger.error('Failed to get voice presets:', error);
    res.status(500).json({
      error: 'Failed to retrieve voice presets',
      message: error.message
    });
  }
});

// Assign bot to agent with immediate activation
router.post('/:id/assign-agent', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    const { agentId, campaign, agentPassword } = req.body;

    if (!agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Agent ID is required'
      });
    }

    // Update bot with assignment and activate it
    const updates = {
      assignedAgent: agentId,
      campaign: campaign || '001',
      assignedAt: new Date().toISOString(),
      assignedBy: req.user.username,
      isActive: true, // Ensure bot is ACTIVE when assigned
      status: 'active',
      settings: {
        autoAnswer: true,
        transferOnTimeout: true,
        timeoutDuration: 30000,
        maxConcurrentCalls: 3,
        enableCallDisposition: true,
        enableCallTransfer: true
      }
    };

    const result = await botService.updateBot(botId, updates);
    
    if (result.success) {
      // Start the bot with dialing capabilities
      const startResult = await botService.startBot(botId);
      
      logger.info(`Bot ${botId} assigned to agent ${agentId} and activated by user: ${req.user.username}`);
      
      res.json({
        success: true,
        message: 'Bot assigned to agent and activated successfully',
        assignment: {
          botId,
          agentId,
          campaign: updates.campaign,
          assignedAt: updates.assignedAt,
          assignedBy: updates.assignedBy,
          isActive: true,
          status: 'active'
        },
        botStarted: startResult.success
      });
    } else {
      res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }
  } catch (error) {
    logger.error('Failed to assign bot to agent:', error);
    res.status(500).json({
      error: 'Failed to assign bot to agent',
      message: error.message
    });
  }
});

// Start bot with dialing capabilities
router.post('/:id/start-dialing', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    const bot = await botService.getBot(botId);
    
    if (!bot) {
      return res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }

    if (!bot.assignedAgent) {
      return res.status(400).json({
        error: 'Bot not assigned',
        message: 'Bot must be assigned to an agent before starting dialing'
      });
    }

    // Activate bot and start dialing
    const updates = {
      isActive: true,
      status: 'dialing',
      dialingStartedAt: new Date().toISOString(),
      autoDialingActive: true
    };

    const result = await botService.updateBot(botId, updates);
    
    if (result.success) {
      logger.info(`Bot ${botId} started dialing for agent ${bot.assignedAgent}`);
      
      res.json({
        success: true,
        message: 'Bot started with dialing capabilities',
        status: 'dialing',
        agentId: bot.assignedAgent,
        vicidialSessionId: `session_${botId}_${Date.now()}`,
        autoDialingActive: true
      });
    } else {
      res.status(500).json({
        error: 'Failed to start bot dialing',
        message: result.error
      });
    }
  } catch (error) {
    logger.error('Failed to start bot dialing:', error);
    res.status(500).json({
      error: 'Failed to start bot dialing',
      message: error.message
    });
  }
});

// Get bot dialing status
router.get('/:id/dialing-status', requireAdminOrAgent, async (req, res) => {
  try {
    const botId = req.params.id;
    const bot = await botService.getBot(botId);
    
    if (!bot) {
      return res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }

    const status = {
      success: true,
      botId,
      status: bot.status || 'inactive',
      isActive: bot.isActive || false,
      agentId: bot.assignedAgent,
      campaign: bot.campaign,
      vicidialSessionId: `session_${botId}_${Date.now()}`,
      autoDialingActive: bot.autoDialingActive || false,
      activeCallsCount: bot.activeCallsCount || 0,
      totalCallsHandled: bot.totalCallsHandled || 0,
      totalDialAttempts: bot.totalDialAttempts || 0,
      startTime: bot.dialingStartedAt || bot.startTime,
      lastDialAttempt: bot.lastDialAttempt || null
    };

    res.json(status);
  } catch (error) {
    logger.error('Failed to get bot dialing status:', error);
    res.status(500).json({
      error: 'Failed to get bot dialing status',
      message: error.message
    });
  }
});

// Legacy assign route for compatibility
router.post('/:id/assign', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    const { agentId, campaignId } = req.body;

    if (!agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Agent ID is required'
      });
    }

    const updates = {
      assignedAgent: agentId,
      campaign: campaignId || null,
      assignedAt: new Date().toISOString(),
      assignedBy: req.user.username,
      isActive: true // Ensure legacy assignments are also active
    };

    const result = await botService.updateBot(botId, updates);
    
    if (result.success) {
      logger.info(`Bot ${botId} assigned to agent ${agentId} by user: ${req.user.username}`);
      res.json({
        success: true,
        message: 'Bot assigned to agent successfully',
        assignment: {
          botId,
          agentId,
          campaignId,
          assignedAt: updates.assignedAt,
          assignedBy: updates.assignedBy,
          isActive: true
        }
      });
    } else {
      res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }
  } catch (error) {
    logger.error('Failed to assign bot to agent:', error);
    res.status(500).json({
      error: 'Failed to assign bot to agent',
      message: error.message
    });
  }
});

// Unassign bot from agent
router.post('/:id/unassign', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;

    const updates = {
      assignedAgent: null,
      campaign: null,
      unassignedAt: new Date().toISOString(),
      unassignedBy: req.user.username
    };

    const result = await botService.updateBot(botId, updates);
    
    if (result.success) {
      logger.info(`Bot ${botId} unassigned from agent by user: ${req.user.username}`);
      res.json({
        success: true,
        message: 'Bot unassigned from agent successfully'
      });
    } else {
      res.status(404).json({
        error: 'Bot not found',
        message: 'Bot with the specified ID does not exist'
      });
    }
  } catch (error) {
    logger.error('Failed to unassign bot from agent:', error);
    res.status(500).json({
      error: 'Failed to unassign bot from agent',
      message: error.message
    });
  }
});

// Assign bot to an agent and start auto-dialing
router.post('/:id/assign-agent', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    const { agentId, campaign } = req.body;
    
    if (!agentId) {
      return res.status(400).json({
        error: 'Missing required field',
        message: 'agentId is required'
      });
    }

    // Update bot with assigned agent
    await botService.updateBot(botId, {
      assignedAgent: agentId,
      campaign: campaign || '001',
      updatedAt: new Date()
    });

    logger.info(`Bot ${botId} assigned to agent ${agentId}`);
    
    res.json({
      success: true,
      message: `Bot assigned to agent ${agentId}`,
      botId,
      agentId,
      campaign: campaign || '001'
    });
  } catch (error) {
    logger.error('Failed to assign bot to agent:', error);
    res.status(500).json({
      error: 'Failed to assign bot',
      message: error.message
    });
  }
});

// Start bot with auto-dialing
router.post('/:id/start-dialing', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    
    logger.info(`Starting bot ${botId} with auto-dialing`);
    
    const result = await botService.startBot(botId);
    
    res.json({
      success: true,
      message: 'Bot started with auto-dialing',
      ...result
    });
  } catch (error) {
    logger.error('Failed to start bot with dialing:', error);
    res.status(500).json({
      error: 'Failed to start bot',
      message: error.message
    });
  }
});

// Get bot dialing status
router.get('/:id/dialing-status', requireAdmin, async (req, res) => {
  try {
    const botId = req.params.id;
    const activeBot = botService.getActiveBot(botId);
    
    if (!activeBot) {
      return res.status(404).json({
        error: 'Bot not active',
        message: 'Bot is not currently running'
      });
    }
    
    res.json({
      success: true,
      botId,
      status: activeBot.status,
      agentId: activeBot.assignedAgent,
      vicidialSessionId: activeBot.vicidialSessionId,
      autoDialingActive: activeBot.autoDialingActive,
      activeCallsCount: activeBot.activeCallsCount,
      totalCallsHandled: activeBot.totalCallsHandled,
      totalDialAttempts: activeBot.totalDialAttempts || 0,
      startTime: activeBot.startTime,
      lastDialAttempt: activeBot.lastDialAttempt
    });
  } catch (error) {
    logger.error('Failed to get bot dialing status:', error);
    res.status(500).json({
      error: 'Failed to get status',
      message: error.message
    });
  }
});

/**
 * @route POST /api/bots/:botId/test-audio
 * @description Test bot audio with a specific message
 */
router.post('/:botId/test-audio', async (req, res) => {
    try {
        const { botId } = req.params;
        const { agentId, testMessage } = req.body;
        
        if (!agentId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Agent ID is required for audio testing' 
            });
        }
        
        const message = testMessage || 'This is a test of the bot audio system. Can you hear this message through Vicidial?';
        
        // Get the bot to use its voice configuration
        const bot = await botService.getBot(botId);
        if (!bot) {
            return res.status(404).json({ 
                success: false, 
                error: `Bot ${botId} not found` 
            });
        }
        
        logger.info(`[TEST-BOT-AUDIO] Testing bot audio for botId: ${botId}`);
        
        // Generate TTS audio using bot's voice settings
        const ttsService = require('../services/ttsService');
        const audioResult = await ttsService.synthesizeSpeech(message, {
            voice: bot.voice || 'en-US-Standard-A',
            speakingRate: bot.ttsConfig?.speakingRate || 0.9,
            pitch: bot.ttsConfig?.pitch || 0.0,
            volumeGainDb: bot.ttsConfig?.volumeGainDb || 3.0,
            includeAudioContent: true
        });
        
        logger.info(`[TEST-BOT-AUDIO] Using message: "${message}"`);
        logger.info(`[TEST-BOT-AUDIO] Using voice: ${bot.voice || 'en-US-Standard-A'}`);
        
        // Try to inject audio using the new bot audio service
        const vicidialBotAudioService = require('../services/vicidialBotAudioService');
        
        const testSession = {
            agentId: agentId,
            agentChannel: `SIP/${agentId}`,
            customerChannel: `SIP/test-${Date.now()}`,
            testMode: true
        };
        
        const result = await vicidialBotAudioService.injectAudioToCall(testSession, audioResult.filePath);
        
        res.json({
            success: true,
            message: `Bot audio test completed for agent ${agentId}`,
            audioFile: audioResult.filePath,
            injectionMethod: result.method || 'fallback',
            injectionSuccess: result.success || false,
            botVoice: bot.voice,
            testMessage: message
        });
        
    } catch (error) {
        logger.error('[TEST-BOT-AUDIO] Bot audio test failed:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

module.exports = router;
