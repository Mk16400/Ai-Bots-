const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const logger = require('../utils/logger');

// Use mock service if configured
const vicidialService = process.env.USE_MOCK_VICIDIAL === 'true' 
  ? require('../services/mockVicidialService')
  : require('../services/vicidialService');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticate);

// Get all campaigns from Vicidial
router.get('/campaigns', requireAdmin, async (req, res) => {
  try {
    // First, ensure we have an active session
    let sessionId = req.user.sessionId;
    
    try {
      // Try to get campaigns with existing session
      const campaigns = await vicidialService.getCampaigns(sessionId);
      
      res.json({
        success: true,
        campaigns: campaigns
      });
    } catch (sessionError) {
      // If session is invalid, try to login first
      logger.info('Session invalid, attempting to login first');
      
      await vicidialService.loginAdmin(
        sessionId,
        process.env.VICIDIAL_ADMIN_USER,
        process.env.VICIDIAL_ADMIN_PASSWORD
      );
      
      // Now try to get campaigns again
      const campaigns = await vicidialService.getCampaigns(sessionId);
      
      res.json({
        success: true,
        campaigns: campaigns
      });
    }
  } catch (error) {
    logger.error('Failed to get campaigns:', error);
    res.status(500).json({
      error: 'Failed to retrieve campaigns',
      message: error.message
    });
  }
});

// Get all agents from Vicidial
router.get('/agents', requireAdmin, async (req, res) => {
  try {
    // First, ensure we have an active session
    let sessionId = req.user.sessionId;
    
    try {
      // Try to get agents with existing session
      const agents = await vicidialService.getAgents(sessionId);
      
      res.json({
        success: true,
        agents: agents
      });
    } catch (sessionError) {
      // If session is invalid, try to login first
      logger.info('Session invalid, attempting to login first');
      
      await vicidialService.loginAdmin(
        sessionId,
        process.env.VICIDIAL_ADMIN_USER,
        process.env.VICIDIAL_ADMIN_PASSWORD
      );
      
      // Now try to get agents again
      const agents = await vicidialService.getAgents(sessionId);
      
      res.json({
        success: true,
        agents: agents
      });
    }
  } catch (error) {
    logger.error('Failed to get agents:', error);
    res.status(500).json({
      error: 'Failed to retrieve agents',
      message: error.message
    });
  }
});

// Get all users from Vicidial (alias for agents but with better naming)
router.get('/users', requireAdmin, async (req, res) => {
  try {
    // First, ensure we have an active session
    let sessionId = req.user.sessionId;
    
    try {
      // Try to get agents/users with existing session
      const users = await vicidialService.getAgents(sessionId);
      
      res.json({
        success: true,
        users: users,
        totalUsers: users.length,
        adminUsers: users.filter(u => u.isAdmin).length,
        agentUsers: users.filter(u => !u.isAdmin).length
      });
    } catch (sessionError) {
      // If session is invalid, try to login first
      logger.info('Session invalid, attempting to login first');
      
      await vicidialService.loginAdmin(
        sessionId,
        process.env.VICIDIAL_ADMIN_USER,
        process.env.VICIDIAL_ADMIN_PASSWORD
      );
      
      // Now try to get users again
      const users = await vicidialService.getAgents(sessionId);
      
      res.json({
        success: true,
        users: users,
        totalUsers: users.length,
        adminUsers: users.filter(u => u.isAdmin).length,
        agentUsers: users.filter(u => !u.isAdmin).length
      });
    }
  } catch (error) {
    logger.error('Failed to get users:', error);
    res.status(500).json({
      error: 'Failed to retrieve users',
      message: error.message
    });
  }
});

// Get call status for an agent session
router.get('/call-status', async (req, res) => {
  try {
    const callStatus = await vicidialService.getCallStatus(req.user.sessionId);
    
    res.json({
      success: true,
      callStatus: callStatus
    });
  } catch (error) {
    logger.error('Failed to get call status:', error);
    res.status(500).json({
      error: 'Failed to retrieve call status',
      message: error.message
    });
  }
});

// Perform call action (answer, hangup, transfer, etc.)
router.post('/call-action', async (req, res) => {
  try {
    const { action, callId } = req.body;
    
    if (!action) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Action is required'
      });
    }

    const validActions = ['answer', 'hangup', 'transfer', 'hold', 'park'];
    if (!validActions.includes(action)) {
      return res.status(400).json({
        error: 'Invalid action',
        message: `Action must be one of: ${validActions.join(', ')}`
      });
    }

    const result = await vicidialService.performCallAction(req.user.sessionId, action, callId);
    
    res.json({
      success: true,
      result: result
    });
  } catch (error) {
    logger.error('Failed to perform call action:', error);
    res.status(500).json({
      error: 'Failed to perform call action',
      message: error.message
    });
  }
});

// Test Vicidial connection
router.get('/test-connection', requireAdmin, async (req, res) => {
  try {
    // Try to get campaigns to test connection
    const campaigns = await vicidialService.getCampaigns(req.user.sessionId);
    
    res.json({
      success: true,
      message: 'Vicidial connection successful',
      campaignsCount: campaigns.length
    });
  } catch (error) {
    logger.error('Vicidial connection test failed:', error);
    res.status(500).json({
      error: 'Vicidial connection failed',
      message: error.message
    });
  }
});

// Test agent login automation
router.post('/test-agent-login', requireAdmin, async (req, res) => {
  try {
    const { agentId, password, campaign } = req.body;
    
    // Use provided credentials or defaults
    const testAgentId = agentId || '8027';
    const testPassword = password || 'hello123';
    const testCampaign = campaign || '001';
    
    logger.info(`Testing agent login automation for agent ${testAgentId}, campaign ${testCampaign}`);
    
    // Create a test session ID
    const testSessionId = `test_agent_${testAgentId}_${Date.now()}`;
    
    // Attempt agent login
    const loginResult = await vicidialService.loginAgent(testSessionId, testAgentId, testPassword, testCampaign);
    
    if (loginResult.success) {
      // Close the test session after successful login
      setTimeout(() => {
        vicidialService.closeBrowser(testSessionId);
      }, 5000); // Close after 5 seconds
      
      res.json({
        success: true,
        message: 'Agent login automation test successful',
        loginResult: {
          agentId: loginResult.agentId,
          campaignId: loginResult.campaignId,
          sessionId: loginResult.sessionId,
          warning: loginResult.warning
        }
      });
    } else {
      res.status(500).json({
        error: 'Agent login test failed',
        message: 'Could not complete agent login automation'
      });
    }
  } catch (error) {
    logger.error('Agent login test failed:', error);
    res.status(500).json({
      error: 'Agent login test failed',
      message: error.message
    });
  }
});

// Get session information
router.get('/session-info', async (req, res) => {
  try {
    res.json({
      success: true,
      sessionInfo: {
        sessionId: req.user.sessionId,
        username: req.user.username,
        userType: req.user.userType,
        vicidialSessionId: req.user.vicidialSessionId,
        campaignId: req.user.campaignId
      }
    });
  } catch (error) {
    logger.error('Failed to get session info:', error);
    res.status(500).json({
      error: 'Failed to retrieve session information',
      message: error.message
    });
  }
});

module.exports = router;
