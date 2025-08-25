const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const botService = require('../services/botService');
const logger = require('../utils/logger');

// Use mock service if configured
const vicidialService = process.env.USE_MOCK_VICIDIAL === 'true' 
  ? require('../services/mockVicidialService')
  : require('../services/vicidialService');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticate);

// Get all agents (proxy to vicidial service)
router.get('/', requireAdmin, async (req, res) => {
  try {
    const agents = await vicidialService.getAgents(req.user.sessionId);
    
    res.json({
      success: true,
      agents: agents
    });
  } catch (error) {
    logger.error('Failed to get agents:', error);
    res.status(500).json({
      error: 'Failed to retrieve agents',
      message: error.message
    });
  }
});

// Get agent by ID
router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const agents = await vicidialService.getAgents(req.user.sessionId);
    const agent = agents.find(a => a.id === req.params.id);
    
    if (!agent) {
      return res.status(404).json({
        error: 'Agent not found',
        message: 'Agent with the specified ID does not exist'
      });
    }

    res.json({
      success: true,
      agent: agent
    });
  } catch (error) {
    logger.error('Failed to get agent:', error);
    res.status(500).json({
      error: 'Failed to retrieve agent',
      message: error.message
    });
  }
});

// Get agents summary with bot assignments
router.get('/summary/stats', requireAdmin, async (req, res) => {
  try {
    const agents = await vicidialService.getAgents(req.user.sessionId);
    const bots = await botService.getAllBots();
    
    // Create a map of assigned bots per agent
    const agentBotMap = {};
    bots.forEach(bot => {
      if (bot.assignedAgent) {
        if (!agentBotMap[bot.assignedAgent]) {
          agentBotMap[bot.assignedAgent] = [];
        }
        agentBotMap[bot.assignedAgent].push({
          id: bot.id,
          name: bot.name,
          isActive: bot.isActive
        });
      }
    });
    
    const summary = {
      totalAgents: agents.length,
      agents: agents.map(agent => ({
        id: agent.id,
        name: agent.name,
        status: agent.status,
        assignedBots: agentBotMap[agent.id] || [],
        botCount: agentBotMap[agent.id] ? agentBotMap[agent.id].length : 0
      }))
    };
    
    res.json({
      success: true,
      summary: summary
    });
  } catch (error) {
    logger.error('Failed to get agents summary:', error);
    res.status(500).json({
      error: 'Failed to retrieve agents summary',
      message: error.message
    });
  }
});

// Get bots assigned to a specific agent
router.get('/:id/bots', requireAdmin, async (req, res) => {
  try {
    const agentId = req.params.id;
    const bots = await botService.getAllBots();
    
    const assignedBots = bots.filter(bot => bot.assignedAgent === agentId);
    
    res.json({
      success: true,
      agentId: agentId,
      assignedBots: assignedBots
    });
  } catch (error) {
    logger.error('Failed to get agent bots:', error);
    res.status(500).json({
      error: 'Failed to retrieve agent bots',
      message: error.message
    });
  }
});

// Get available agents (not assigned to any bot)
router.get('/available/list', requireAdmin, async (req, res) => {
  try {
    const agents = await vicidialService.getAgents(req.user.sessionId);
    const bots = await botService.getAllBots();
    
    // Get list of assigned agent IDs
    const assignedAgentIds = [...new Set(bots.map(bot => bot.assignedAgent).filter(id => id))];
    
    // Filter available agents
    const availableAgents = agents.filter(agent => !assignedAgentIds.includes(agent.id));
    
    res.json({
      success: true,
      availableAgents: availableAgents,
      totalAvailable: availableAgents.length,
      totalAgents: agents.length
    });
  } catch (error) {
    logger.error('Failed to get available agents:', error);
    res.status(500).json({
      error: 'Failed to retrieve available agents',
      message: error.message
    });
  }
});

module.exports = router;
