const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const botAssignmentService = require('../services/botAssignmentService');
const vicidialService = require('../services/vicidialService');
const logger = require('../utils/logger');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticate);

// Get all bot assignments
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { status, botId, agentId } = req.query;
    const filters = {};
    
    if (status) filters.status = status;
    if (botId) filters.botId = botId;
    if (agentId) filters.agentId = agentId;

    const assignments = await botAssignmentService.getAssignments(filters);
    
    res.json({
      success: true,
      assignments,
      total: assignments.length
    });
  } catch (error) {
    logger.error('Failed to get bot assignments:', error);
    res.status(500).json({
      error: 'Failed to retrieve bot assignments',
      message: error.message
    });
  }
});

// Get agents status summary (must be before /:assignmentId)
router.get('/status-summary', requireAdmin, async (req, res) => {
  try {
    const result = await botAssignmentService.getAgentsStatusSummary();
    
    res.json({
      success: true,
      message: 'Agent status summary retrieved successfully',
      ...result
    });
  } catch (error) {
    logger.error('Failed to get agent status summary:', error);
    res.status(500).json({
      error: 'Failed to retrieve agent status summary',
      message: error.message
    });
  }
});

// Get current dialer level for a campaign (must be before /:assignmentId)
router.get('/dialer-level/:campaignId', requireAdmin, async (req, res) => {
  try {
    const { campaignId } = req.params;
    
    const result = await botAssignmentService.getDialerLevel(campaignId);
    
    res.json({
      success: true,
      campaignId,
      dialerLevel: result || 0,
      lastUpdated: null
    });
  } catch (error) {
    logger.error('Failed to get dialer level:', error);
    res.status(500).json({
      error: 'Failed to get dialer level',
      message: error.message
    });
  }
});

// Get specific bot assignment
router.get('/:assignmentId', async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const assignment = await botAssignmentService.getAssignmentById(assignmentId);
    
    if (!assignment) {
      return res.status(404).json({
        error: 'Assignment not found',
        message: `No assignment found with ID: ${assignmentId}`
      });
    }
    
    res.json({
      success: true,
      assignment
    });
  } catch (error) {
    logger.error('Failed to get bot assignment:', error);
    res.status(500).json({
      error: 'Failed to retrieve bot assignment',
      message: error.message
    });
  }
});

// Assign bot to agent
router.post('/assign', requireAdmin, async (req, res) => {
  try {
    const { botId, agentId, campaignId, agentPassword } = req.body;
    
    if (!botId || !agentId || !campaignId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'botId, agentId, and campaignId are required'
      });
    }

    const result = await botAssignmentService.assignBotToAgent(
      botId, 
      agentId, 
      campaignId, 
      req.user.sessionId,
      agentPassword
    );
    
    res.status(201).json({
      success: true,
      message: 'Bot assigned to agent successfully',
      ...result
    });
  } catch (error) {
    logger.error('Failed to assign bot to agent:', error);
    res.status(500).json({
      error: 'Failed to assign bot to agent',
      message: error.message
    });
  }
});

// Unassign bot from agent
router.post('/unassign/:assignmentId', requireAdmin, async (req, res) => {
  try {
    const { assignmentId } = req.params;
    
    const result = await botAssignmentService.unassignBot(assignmentId);
    
    res.json({
      success: true,
      message: 'Bot unassigned successfully',
      ...result
    });
  } catch (error) {
    logger.error('Failed to unassign bot:', error);
    res.status(500).json({
      error: 'Failed to unassign bot',
      message: error.message
    });
  }
});

// Handle agent call actions (accept, reject, transfer)
router.post('/call-action', async (req, res) => {
  try {
    const { callId, action } = req.body;
    const agentId = req.user.agentId || req.user.userId; // Get from authenticated user
    
    if (!callId || !action) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'callId and action are required'
      });
    }

    const validActions = ['accept', 'reject', 'transfer_to_bot', 'transfer_to_agent'];
    if (!validActions.includes(action)) {
      return res.status(400).json({
        error: 'Invalid action',
        message: `Action must be one of: ${validActions.join(', ')}`
      });
    }

    const result = await botAssignmentService.handleAgentCallAction(
      callId, 
      action, 
      agentId, 
      req.user.sessionId
    );
    
    res.json({
      success: true,
      message: `Call ${action} performed successfully`,
      ...result
    });
  } catch (error) {
    logger.error('Failed to perform call action:', error);
    res.status(500).json({
      error: 'Failed to perform call action',
      message: error.message
    });
  }
});

// Simulate incoming call for testing (development only)
router.post('/simulate-call', requireAdmin, async (req, res) => {
  try {
    const { botId, callData } = req.body;
    
    if (!botId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'botId is required'
      });
    }

    // Generate a test call ID
    const callId = `test_call_${Date.now()}`;
    
    const mockCallData = {
      callerId: '555-0123',
      campaignId: 'TEST_CAMPAIGN',
      callerName: 'Test Caller',
      ...callData
    };

    const result = await botAssignmentService.handleIncomingCallForBot(
      callId, 
      botId, 
      mockCallData, 
      req.user.sessionId
    );
    
    res.json({
      success: true,
      message: 'Call simulation initiated',
      callId,
      ...result
    });
  } catch (error) {
    logger.error('Failed to simulate call:', error);
    res.status(500).json({
      error: 'Failed to simulate call',
      message: error.message
    });
  }
});

// Get available agents for assignment
router.get('/agents/available', requireAdmin, async (req, res) => {
  try {
    let sessionId = req.user.sessionId;
    
    try {
      const agents = await vicidialService.getAgents(sessionId);
      
      // Filter for active agents only
      const availableAgents = agents.filter(agent => agent.active);
      
      res.json({
        success: true,
        agents: availableAgents,
        total: availableAgents.length
      });
    } catch (sessionError) {
      // If session is invalid, try to login first
      logger.info('Session invalid, attempting to login first');
      
      await vicidialService.loginAdmin(
        sessionId,
        process.env.VICIDIAL_ADMIN_USER,
        process.env.VICIDIAL_ADMIN_PASSWORD
      );
      
      const agents = await vicidialService.getAgents(sessionId);
      const availableAgents = agents.filter(agent => agent.active);
      
      res.json({
        success: true,
        agents: availableAgents,
        total: availableAgents.length
      });
    }
  } catch (error) {
    logger.error('Failed to get available agents:', error);
    res.status(500).json({
      error: 'Failed to retrieve available agents',
      message: error.message
    });
  }
});

// Get available campaigns for assignment
router.get('/campaigns/available', requireAdmin, async (req, res) => {
  try {
    let sessionId = req.user.sessionId;
    
    try {
      const campaigns = await vicidialService.getCampaigns(sessionId);
      
      // Filter for active campaigns only
      const availableCampaigns = campaigns.filter(campaign => campaign.active);
      
      res.json({
        success: true,
        campaigns: availableCampaigns,
        total: availableCampaigns.length
      });
    } catch (sessionError) {
      // If session is invalid, try to login first
      logger.info('Session invalid, attempting to login first');
      
      await vicidialService.loginAdmin(
        sessionId,
        process.env.VICIDIAL_ADMIN_USER,
        process.env.VICIDIAL_ADMIN_PASSWORD
      );
      
      const campaigns = await vicidialService.getCampaigns(sessionId);
      const availableCampaigns = campaigns.filter(campaign => campaign.active);
      
      res.json({
        success: true,
        campaigns: availableCampaigns,
        total: availableCampaigns.length
      });
    }
  } catch (error) {
    logger.error('Failed to get available campaigns:', error);
    res.status(500).json({
      error: 'Failed to retrieve available campaigns',
      message: error.message
    });
  }
});

// Get assignment statistics
router.get('/statistics/:assignmentId', async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const assignment = await botAssignmentService.getAssignmentById(assignmentId);
    
    if (!assignment) {
      return res.status(404).json({
        error: 'Assignment not found',
        message: `No assignment found with ID: ${assignmentId}`
      });
    }
    
    res.json({
      success: true,
      statistics: assignment.statistics,
      assignmentId,
      botId: assignment.botId,
      agentId: assignment.agentId
    });
  } catch (error) {
    logger.error('Failed to get assignment statistics:', error);
    res.status(500).json({
      error: 'Failed to retrieve assignment statistics',
      message: error.message
    });
  }
});

// Update assignment settings
router.put('/:assignmentId/settings', requireAdmin, async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const { callHandlingSettings } = req.body;
    
    if (!callHandlingSettings) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'callHandlingSettings is required'
      });
    }

    const assignment = await botAssignmentService.getAssignmentById(assignmentId);
    if (!assignment) {
      return res.status(404).json({
        error: 'Assignment not found',
        message: `No assignment found with ID: ${assignmentId}`
      });
    }

    // Update the assignment settings
    const updatedSettings = {
      ...assignment.callHandlingSettings,
      ...callHandlingSettings
    };

    await botAssignmentService.updateAssignmentSettings(assignmentId, {
      callHandlingSettings: updatedSettings
    });
    
    res.json({
      success: true,
      message: 'Assignment settings updated successfully',
      assignmentId,
      callHandlingSettings: updatedSettings
    });
  } catch (error) {
    logger.error('Failed to update assignment settings:', error);
    res.status(500).json({
      error: 'Failed to update assignment settings',
      message: error.message
    });
  }
});

// Force agent to READY state
router.post('/agent/:agentId/force-ready', requireAdmin, async (req, res) => {
  try {
    const { agentId } = req.params;
    
    if (!agentId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'agentId is required'
      });
    }

    const result = await botAssignmentService.forceAgentReady(
      agentId,
      req.user.sessionId
    );
    
    res.json({
      success: true,
      message: `Agent ${agentId} forced to READY state`,
      ...result
    });
  } catch (error) {
    logger.error('Failed to force agent ready:', error);
    res.status(500).json({
      error: 'Failed to force agent ready',
      message: error.message
    });
  }
});

// Start dialer level monitoring
router.post('/start-monitoring', requireAdmin, async (req, res) => {
  try {
    const { intervalMs = 30000 } = req.body;
    
    const result = await botAssignmentService.startDialerLevelMonitoring(intervalMs);
    
    res.json({
      success: true,
      message: `Dialer level monitoring started with ${intervalMs}ms interval`,
      ...result
    });
  } catch (error) {
    logger.error('Failed to start monitoring:', error);
    res.status(500).json({
      error: 'Failed to start monitoring',
      message: error.message
    });
  }
});

// Stop dialer level monitoring
router.post('/stop-monitoring', requireAdmin, async (req, res) => {
  try {
    const result = await botAssignmentService.stopDialerLevelMonitoring();
    
    res.json({
      success: true,
      message: 'Dialer level monitoring stopped',
      ...result
    });
  } catch (error) {
    logger.error('Failed to stop monitoring:', error);
    res.status(500).json({
      error: 'Failed to stop monitoring',
      message: error.message
    });
  }
});

// Set dialer level for a campaign
router.post('/dialer-level', requireAdmin, async (req, res) => {
  try {
    const { campaignId, dialerLevel } = req.body;
    
    if (!campaignId || dialerLevel === undefined) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'campaignId and dialerLevel are required'
      });
    }

    if (typeof dialerLevel !== 'number' || dialerLevel < 0 || dialerLevel > 10) {
      return res.status(400).json({
        error: 'Invalid dialer level',
        message: 'dialerLevel must be a number between 0 and 10'
      });
    }

    const result = await botAssignmentService.setDialerLevel(
      campaignId,
      dialerLevel,
      req.user.sessionId
    );
    
    res.json({
      success: true,
      message: `Dialer level set to ${dialerLevel} for campaign ${campaignId}`,
      ...result
    });
  } catch (error) {
    logger.error('Failed to set dialer level:', error);
    res.status(500).json({
      error: 'Failed to set dialer level',
      message: error.message
    });
  }
});

// Get current dialer level for a campaign
router.get('/dialer-level/:campaignId', async (req, res) => {
  try {
    const { campaignId } = req.params;
    
    const dialerLevel = botAssignmentService.getDialerLevel(campaignId);
    
    res.json({
      success: true,
      campaignId,
      dialerLevel
    });
  } catch (error) {
    logger.error('Failed to get dialer level:', error);
    res.status(500).json({
      error: 'Failed to get dialer level',
      message: error.message
    });
  }
});

// Force agent to ready state
router.post('/agent/:agentId/force-ready', requireAdmin, async (req, res) => {
  try {
    const { agentId } = req.params;
    
    const result = await botAssignmentService.forceAgentReady(
      agentId,
      req.user.sessionId
    );
    
    res.json({
      success: true,
      message: `Agent ${agentId} forced to READY state`,
      ...result
    });
  } catch (error) {
    logger.error('Failed to force agent ready:', error);
    res.status(500).json({
      error: 'Failed to force agent ready',
      message: error.message
    });
  }
});

// Get agent status summary for all assigned agents
router.get('/status-summary', requireAdmin, async (req, res) => {
  try {
    const summary = await botAssignmentService.getAgentsStatusSummary();
    
    res.json({
      success: true,
      ...summary
    });
  } catch (error) {
    logger.error('Failed to get agents status summary:', error);
    res.status(500).json({
      error: 'Failed to get agents status summary',
      message: error.message
    });
  }
});

// Start dialer level monitoring
router.post('/start-monitoring', requireAdmin, async (req, res) => {
  try {
    const { intervalMs = 30000 } = req.body;
    
    await botAssignmentService.startDialerLevelMonitoring(intervalMs);
    
    res.json({
      success: true,
      message: `Dialer level monitoring started with ${intervalMs}ms interval`
    });
  } catch (error) {
    logger.error('Failed to start monitoring:', error);
    res.status(500).json({
      error: 'Failed to start monitoring',
      message: error.message
    });
  }
});

// Stop dialer level monitoring
router.post('/stop-monitoring', requireAdmin, async (req, res) => {
  try {
    botAssignmentService.stopDialerLevelMonitoring();
    
    res.json({
      success: true,
      message: 'Dialer level monitoring stopped'
    });
  } catch (error) {
    logger.error('Failed to stop monitoring:', error);
    res.status(500).json({
      error: 'Failed to stop monitoring',
      message: error.message
    });
  }
});

module.exports = router;
