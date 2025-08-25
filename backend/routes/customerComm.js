const express = require('express');
const router = express.Router();
const customerCommunicationService = require('../services/customerCommunicationService');
const logger = require('../utils/logger');

/**
 * @route   GET /api/customer-comm/sessions
 * @desc    Get all active communication sessions
 * @access  Private
 */
router.get('/sessions', async (req, res) => {
  try {
    const sessions = Array.from(customerCommunicationService.activeSessions.values());
    const sessionInfo = sessions.map(session => customerCommunicationService.getSessionInfo(session));
    
    res.json({
      success: true,
      sessions: sessionInfo,
      count: sessions.length
    });
  } catch (error) {
    logger.error('[CUSTOMER-COMM-API] Error getting sessions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve sessions'
    });
  }
});

/**
 * @route   GET /api/customer-comm/sessions/:sessionId
 * @desc    Get specific session details including conversation
 * @access  Private
 */
router.get('/sessions/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = customerCommunicationService.activeSessions.get(sessionId);
    
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }
    
    res.json({
      success: true,
      session: {
        ...customerCommunicationService.getSessionInfo(session),
        conversation: session.conversation
      }
    });
  } catch (error) {
    logger.error('[CUSTOMER-COMM-API] Error getting session:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve session'
    });
  }
});

/**
 * @route   POST /api/customer-comm/sessions/:sessionId/message
 * @desc    Send manual message from bot to customer
 * @access  Private
 */
router.post('/sessions/:sessionId/message', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { message, intent = 'manual' } = req.body;
    
    if (!message) {
      return res.status(400).json({
        success: false,
        error: 'Message text is required'
      });
    }
    
    const session = customerCommunicationService.activeSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }
    
    await customerCommunicationService.sendBotMessage(sessionId, message, intent);
    
    res.json({
      success: true,
      message: 'Message sent successfully'
    });
  } catch (error) {
    logger.error('[CUSTOMER-COMM-API] Error sending message:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send message'
    });
  }
});

/**
 * @route   POST /api/customer-comm/sessions/:sessionId/transfer
 * @desc    Transfer session to human agent
 * @access  Private
 */
router.post('/sessions/:sessionId/transfer', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const session = customerCommunicationService.activeSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }
    
    await customerCommunicationService.transferSessionToHuman(sessionId);
    
    res.json({
      success: true,
      message: 'Session transfer initiated'
    });
  } catch (error) {
    logger.error('[CUSTOMER-COMM-API] Error transferring session:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to transfer session'
    });
  }
});

/**
 * @route   DELETE /api/customer-comm/sessions/:sessionId
 * @desc    End/terminate a customer session
 * @access  Private
 */
router.delete('/sessions/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const session = customerCommunicationService.activeSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }
    
    // Close customer connection if exists
    const customerWs = customerCommunicationService.customerConnections.get(sessionId);
    if (customerWs) {
      customerWs.close(1000, 'Session terminated by admin');
    }
    
    // Update session status
    session.status = 'terminated';
    session.endTime = new Date();
    
    // Remove from active sessions
    customerCommunicationService.activeSessions.delete(sessionId);
    customerCommunicationService.customerConnections.delete(sessionId);
    
    // Broadcast to frontend
    customerCommunicationService.broadcastToFrontend({
      type: 'session_terminated',
      sessionId: sessionId
    });
    
    res.json({
      success: true,
      message: 'Session terminated successfully'
    });
  } catch (error) {
    logger.error('[CUSTOMER-COMM-API] Error terminating session:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to terminate session'
    });
  }
});

/**
 * @route   GET /api/customer-comm/statistics
 * @desc    Get communication service statistics
 * @access  Private
 */
router.get('/statistics', (req, res) => {
  try {
    const stats = customerCommunicationService.getStatistics();
    
    res.json({
      success: true,
      statistics: stats,
      timestamp: new Date()
    });
  } catch (error) {
    logger.error('[CUSTOMER-COMM-API] Error getting statistics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve statistics'
    });
  }
});

/**
 * @route   POST /api/customer-comm/simulate-customer
 * @desc    Create a simulated customer connection for testing
 * @access  Private
 */
router.post('/simulate-customer', async (req, res) => {
  try {
    const { name = 'Test Customer', phone = '+1234567890', message = 'Hello' } = req.body;
    
    // Create a test session
    const sessionId = customerCommunicationService.createNewSession().id;
    const session = customerCommunicationService.activeSessions.get(sessionId);
    
    // Update customer info
    session.customerInfo = {
      name: name,
      phone: phone,
      ip: req.ip,
      userAgent: req.headers['user-agent']
    };
    
    session.status = 'connected';
    
    // Send initial message
    if (message) {
      session.conversation.push({
        timestamp: new Date(),
        speaker: 'customer',
        message: message,
        type: 'text'
      });
      
      const botResponse = await customerCommunicationService.generateBotResponse(sessionId, message);
      await customerCommunicationService.sendBotMessage(sessionId, botResponse.text, botResponse.intent);
    }
    
    // Broadcast to frontend
    customerCommunicationService.broadcastToFrontend({
      type: 'new_session',
      session: customerCommunicationService.getSessionInfo(session)
    });
    
    res.json({
      success: true,
      sessionId: sessionId,
      message: 'Simulated customer session created',
      websocketUrl: `ws://localhost:${process.env.COMMUNICATION_WS_PORT || 8765}?type=customer&session=${sessionId}`
    });
  } catch (error) {
    logger.error('[CUSTOMER-COMM-API] Error creating simulated customer:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create simulated customer session'
    });
  }
});

/**
 * @route   GET /api/customer-comm/health
 * @desc    Health check for communication service
 * @access  Public
 */
router.get('/health', (req, res) => {
  try {
    const stats = customerCommunicationService.getStatistics();
    const isHealthy = customerCommunicationService.wss && 
                     customerCommunicationService.wss.readyState === 1;
    
    res.json({
      success: true,
      status: isHealthy ? 'healthy' : 'unhealthy',
      websocketPort: process.env.COMMUNICATION_WS_PORT || 8765,
      statistics: stats,
      timestamp: new Date()
    });
  } catch (error) {
    logger.error('[CUSTOMER-COMM-API] Health check failed:', error);
    res.status(500).json({
      success: false,
      status: 'unhealthy',
      error: error.message
    });
  }
});

module.exports = router;
