const express = require('express');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

// Use mock service if configured
const vicidialService = process.env.USE_MOCK_VICIDIAL === 'true' 
  ? require('../services/mockVicidialService')
  : require('../services/vicidialService');

const router = express.Router();

// Login route - handles both admin and agent login
router.post('/login', async (req, res) => {
  try {
    const { username, password, userType, campaign } = req.body;

    if (!username || !password || !userType) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Username, password, and userType are required'
      });
    }

    const sessionId = uuidv4();
    let loginResult;

    if (userType === 'admin') {
      loginResult = await vicidialService.loginAdmin(sessionId, username, password);
    } else if (userType === 'agent') {
      // For agents, we can optionally pass a campaign ID
      const campaignId = campaign || '001'; // Default to campaign 001
      loginResult = await vicidialService.loginAgent(sessionId, username, password, campaignId);
    } else {
      return res.status(400).json({
        error: 'Invalid user type',
        message: 'userType must be either "admin" or "agent"'
      });
    }

    if (loginResult.success) {
      // Generate JWT token
      const token = jwt.sign(
        { 
          sessionId, 
          username, 
          userType,
          vicidialSessionId: loginResult.vicidialSessionId,
          campaignId: loginResult.campaignId
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
      );

      logger.info(`User logged in: ${username} (${userType})${loginResult.campaignId ? ` - Campaign: ${loginResult.campaignId}` : ''}`);

      const response = {
        success: true,
        token,
        user: {
          username,
          userType,
          sessionId,
          vicidialSessionId: loginResult.vicidialSessionId
        },
        vicidialSession: {
          sessionId: loginResult.vicidialSessionId || sessionId,
          userType: loginResult.userType,
          loginTime: new Date()
        }
      };

      // Add campaign info for agents
      if (userType === 'agent' && loginResult.campaignId) {
        response.user.campaignId = loginResult.campaignId;
        response.vicidialSession.campaignId = loginResult.campaignId;
      }

      // Add warning if login verification was uncertain
      if (loginResult.warning) {
        response.warning = loginResult.warning;
      }

      res.json(response);
    } else {
      res.status(401).json({
        error: 'Login failed',
        message: 'Invalid credentials'
      });
    }
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      error: 'Login failed',
      message: error.message
    });
  }
});

// Logout route
router.post('/logout', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      await vicidialService.closeBrowser(decoded.sessionId);
      logger.info(`User logged out: ${decoded.username}`);
    }

    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    logger.error('Logout error:', error);
    res.status(500).json({
      error: 'Logout failed',
      message: error.message
    });
  }
});

// Verify token route
router.get('/verify', (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        error: 'No token provided',
        message: 'Authorization token is required'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    res.json({
      success: true,
      user: {
        username: decoded.username,
        userType: decoded.userType,
        sessionId: decoded.sessionId,
        vicidialSessionId: decoded.vicidialSessionId
      }
    });
  } catch (error) {
    logger.error('Token verification error:', error);
    res.status(401).json({
      error: 'Invalid token',
      message: 'Token is invalid or expired'
    });
  }
});

module.exports = router;
