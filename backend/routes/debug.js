const express = require('express');
const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');
const BotSpeakingDiagnostic = require('../diagnostics/bot-speaking-test');

const router = express.Router();

// Debug endpoint to check authentication status
router.get('/auth-status', (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.json({
        success: false,
        message: 'No token provided',
        hasAuthHeader: !!req.headers.authorization,
        headers: {
          authorization: req.headers.authorization ? 'Present' : 'Missing'
        }
      });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      res.json({
        success: true,
        message: 'Token is valid',
        tokenPresent: true,
        decoded: {
          sessionId: decoded.sessionId,
          username: decoded.username,
          userType: decoded.userType,
          exp: new Date(decoded.exp * 1000).toISOString()
        }
      });
    } catch (jwtError) {
      res.json({
        success: false,
        message: 'Invalid token',
        tokenPresent: true,
        error: jwtError.message,
        jwtSecret: process.env.JWT_SECRET ? 'Present' : 'Missing'
      });
    }
  } catch (error) {
    logger.error('Debug auth status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Debug endpoint to check environment variables
router.get('/env-status', (req, res) => {
  res.json({
    NODE_ENV: process.env.NODE_ENV || 'Not set',
    JWT_SECRET: process.env.JWT_SECRET ? 'Present' : 'Missing',
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || 'Not set',
    PORT: process.env.PORT || 'Not set',
    VICIDIAL_ADMIN_URL: process.env.VICIDIAL_ADMIN_URL ? 'Present' : 'Missing',
    USE_MOCK_VICIDIAL: process.env.USE_MOCK_VICIDIAL || 'Not set'
  });
});

// Debug endpoint to run comprehensive bot speaking diagnostic
router.get('/bot-speaking-diagnostic', async (req, res) => {
  try {
    logger.info('[DEBUG] Running bot speaking diagnostic...');
    
    const diagnostic = new BotSpeakingDiagnostic();
    const results = await diagnostic.runAllTests();
    
    // Determine overall status
    const overallStatus = results.summary.failed === 0 ? 'HEALTHY' : 
                         results.summary.failed <= 2 ? 'WARNING' : 'CRITICAL';
    
    res.json({
      success: true,
      overallStatus,
      timestamp: results.timestamp,
      summary: results.summary,
      tests: results.tests,
      message: `Bot diagnostic completed: ${results.summary.passed} passed, ${results.summary.failed} failed, ${results.summary.warnings} warnings`
    });
    
  } catch (error) {
    logger.error('Bot speaking diagnostic failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Bot diagnostic test failed to run'
    });
  }
});

// Debug endpoint for quick bot status check
router.get('/bot-status-quick', async (req, res) => {
  try {
    const botService = require('../services/botService');
    const botAssignmentService = require('../services/botAssignmentService');
    const ttsService = require('../services/ttsService');
    const audioBridgeService = require('../services/audioBridgeService');
    
    const activeBots = botService.getAllActiveBots();
    const assignments = Array.from(botAssignmentService.activeAssignments.values());
    const ttsInitialized = !!ttsService.client;
    const amiConnected = audioBridgeService.ami && audioBridgeService.ami.connected;
    
    const quickStatus = {
      activeBots: activeBots.length,
      activeAssignments: assignments.length,
      ttsInitialized,
      amiConnected,
      overallHealth: activeBots.length > 0 && assignments.length > 0 && ttsInitialized && amiConnected ? 'HEALTHY' : 'ISSUES_DETECTED'
    };
    
    res.json({
      success: true,
      ...quickStatus,
      details: {
        activeBotIds: activeBots.map(bot => bot.id || 'unknown'),
        assignmentAgents: assignments.map(a => a.agentId),
        timestamp: new Date()
      }
    });
    
  } catch (error) {
    logger.error('Quick bot status check failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      overallHealth: 'ERROR'
    });
  }
});

module.exports = router;
