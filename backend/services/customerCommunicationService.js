const WebSocket = require('ws');
const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const ttsService = require('./ttsService');
const sttService = require('./sttService');
const { v4: uuidv4 } = require('uuid');

class CustomerCommunicationService extends EventEmitter {
  constructor() {
    super();
    this.activeSessions = new Map(); // sessionId -> SessionData
    this.frontendConnections = new Set(); // WebSocket connections for monitoring
    this.customerConnections = new Map(); // sessionId -> customer WebSocket
    this.botResponses = new Map(); // Cache for bot responses
    
    this.setupWebSocketServer();
    this.initializeBotPersonality();
    
    logger.info('[CUSTOMER-COMM] Customer Communication Service initialized');
  }

  setupWebSocketServer() {
    // WebSocket server for frontend monitoring and customer communication
    this.wss = new WebSocket.Server({ 
      port: process.env.COMMUNICATION_WS_PORT || 8765,
      verifyClient: (info) => {
        // Basic verification - could be enhanced with auth
        return true;
      }
    });

    this.wss.on('connection', (ws, request) => {
      const url = new URL(request.url, `http://${request.headers.host}`);
      const clientType = url.searchParams.get('type');
      const sessionId = url.searchParams.get('session');

      logger.info(`[CUSTOMER-COMM] New WebSocket connection - Type: ${clientType}, Session: ${sessionId}`);

      if (clientType === 'frontend') {
        this.handleFrontendConnection(ws);
      } else if (clientType === 'customer') {
        this.handleCustomerConnection(ws, sessionId);
      } else {
        ws.close(1000, 'Invalid client type');
      }
    });

    logger.info(`[CUSTOMER-COMM] WebSocket server running on port ${process.env.COMMUNICATION_WS_PORT || 8765}`);
  }

  handleFrontendConnection(ws) {
    this.frontendConnections.add(ws);
    
    // Send current active sessions to new frontend connection
    ws.send(JSON.stringify({
      type: 'sessions_update',
      sessions: Array.from(this.activeSessions.values()).map(session => ({
        id: session.id,
        customerInfo: session.customerInfo,
        status: session.status,
        startTime: session.startTime,
        lastActivity: session.lastActivity,
        messageCount: session.conversation.length
      }))
    }));

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data);
        await this.handleFrontendMessage(ws, message);
      } catch (error) {
        logger.error('[CUSTOMER-COMM] Error handling frontend message:', error);
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
      }
    });

    ws.on('close', () => {
      this.frontendConnections.delete(ws);
      logger.info('[CUSTOMER-COMM] Frontend connection closed');
    });

    logger.info('[CUSTOMER-COMM] Frontend monitoring connection established');
  }

  handleCustomerConnection(ws, sessionId) {
    if (!sessionId) {
      sessionId = uuidv4();
    }

    // Create or get session
    let session = this.activeSessions.get(sessionId);
    if (!session) {
      session = this.createNewSession(sessionId);
    }

    this.customerConnections.set(sessionId, ws);
    session.status = 'connected';
    session.lastActivity = new Date();

    // Send initial greeting
    this.sendBotGreeting(sessionId);

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data);
        await this.handleCustomerMessage(sessionId, message);
      } catch (error) {
        logger.error('[CUSTOMER-COMM] Error handling customer message:', error);
      }
    });

    ws.on('close', () => {
      this.customerConnections.delete(sessionId);
      if (session) {
        session.status = 'disconnected';
        session.endTime = new Date();
      }
      this.broadcastToFrontend({ type: 'session_ended', sessionId });
      logger.info(`[CUSTOMER-COMM] Customer session ${sessionId} ended`);
    });

    this.broadcastToFrontend({ type: 'new_session', session: this.getSessionInfo(session) });
    logger.info(`[CUSTOMER-COMM] Customer session ${sessionId} established`);
  }

  createNewSession(sessionId) {
    const session = {
      id: sessionId,
      status: 'initializing',
      startTime: new Date(),
      lastActivity: new Date(),
      customerInfo: {
        ip: null,
        userAgent: null,
        phone: null
      },
      conversation: [],
      botContext: {
        currentIntent: 'greeting',
        userProfile: {},
        transferRequested: false,
        interactionCount: 0
      }
    };

    this.activeSessions.set(sessionId, session);
    return session;
  }

  async sendBotGreeting(sessionId) {
    const greetingMessage = this.getBotResponse('greeting');
    await this.sendBotMessage(sessionId, greetingMessage, 'greeting');
  }

  async handleCustomerMessage(sessionId, message) {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      logger.error(`[CUSTOMER-COMM] Session ${sessionId} not found`);
      return;
    }

    session.lastActivity = new Date();
    session.botContext.interactionCount++;

    // Process different message types
    switch (message.type) {
      case 'audio':
        await this.processCustomerAudio(sessionId, message.data);
        break;
      case 'text':
        await this.processCustomerText(sessionId, message.text);
        break;
      case 'metadata':
        this.updateCustomerMetadata(sessionId, message.metadata);
        break;
    }
  }

  async processCustomerAudio(sessionId, audioData) {
    const session = this.activeSessions.get(sessionId);
    
    try {
      // Convert audio to text using STT service
      const customerText = await sttService.convertSpeechToText(audioData);
      
      if (customerText) {
        // Add to conversation log
        session.conversation.push({
          timestamp: new Date(),
          speaker: 'customer',
          message: customerText,
          type: 'speech'
        });

        // Process the customer's speech and generate bot response
        const botResponse = await this.generateBotResponse(sessionId, customerText);
        await this.sendBotMessage(sessionId, botResponse.text, botResponse.intent);

        // Broadcast to frontend for live monitoring
        this.broadcastToFrontend({
          type: 'conversation_update',
          sessionId: sessionId,
          message: {
            timestamp: new Date(),
            speaker: 'customer',
            message: customerText,
            type: 'speech'
          }
        });
      }
    } catch (error) {
      logger.error('[CUSTOMER-COMM] Error processing customer audio:', error);
    }
  }

  async processCustomerText(sessionId, text) {
    const session = this.activeSessions.get(sessionId);
    
    session.conversation.push({
      timestamp: new Date(),
      speaker: 'customer',
      message: text,
      type: 'text'
    });

    const botResponse = await this.generateBotResponse(sessionId, text);
    await this.sendBotMessage(sessionId, botResponse.text, botResponse.intent);

    this.broadcastToFrontend({
      type: 'conversation_update',
      sessionId: sessionId,
      message: {
        timestamp: new Date(),
        speaker: 'customer',
        message: text,
        type: 'text'
      }
    });
  }

  async generateBotResponse(sessionId, customerMessage) {
    const session = this.activeSessions.get(sessionId);
    const context = session.botContext;

    // Simple intent detection (can be enhanced with NLP)
    const intent = this.detectIntent(customerMessage.toLowerCase());
    context.currentIntent = intent;

    // Generate appropriate response based on intent and context
    let responseText = '';
    
    switch (intent) {
      case 'greeting':
        responseText = this.getBotResponse('greeting');
        break;
      case 'product_inquiry':
        responseText = this.getBotResponse('product_info');
        break;
      case 'pricing':
        responseText = this.getBotResponse('pricing');
        break;
      case 'transfer_request':
        context.transferRequested = true;
        responseText = this.getBotResponse('transfer');
        break;
      case 'objection':
        responseText = this.getBotResponse('objection_handling');
        break;
      case 'goodbye':
        responseText = this.getBotResponse('goodbye');
        break;
      default:
        responseText = this.getBotResponse('default');
    }

    // Personalize response if we have customer info
    responseText = this.personalizeResponse(responseText, session);

    return {
      text: responseText,
      intent: intent
    };
  }

  async sendBotMessage(sessionId, message, intent = 'response') {
    const session = this.activeSessions.get(sessionId);
    const customerWs = this.customerConnections.get(sessionId);

    if (!customerWs || !session) {
      return;
    }

    try {
      // Generate audio using TTS service
      const audioBuffer = await ttsService.generateSpeech(message, {
        voice: 'en-US-Journey-D',
        speed: 1.0,
        pitch: 0.0
      });

      // Add to conversation log
      session.conversation.push({
        timestamp: new Date(),
        speaker: 'bot',
        message: message,
        type: 'speech',
        intent: intent
      });

      // Send to customer
      customerWs.send(JSON.stringify({
        type: 'bot_response',
        text: message,
        audio: audioBuffer.toString('base64'),
        intent: intent,
        timestamp: new Date()
      }));

      // Broadcast to frontend for monitoring
      this.broadcastToFrontend({
        type: 'conversation_update',
        sessionId: sessionId,
        message: {
          timestamp: new Date(),
          speaker: 'bot',
          message: message,
          type: 'speech',
          intent: intent
        }
      });

      logger.info(`[CUSTOMER-COMM] Bot message sent to session ${sessionId}: ${message.substring(0, 50)}...`);

    } catch (error) {
      logger.error('[CUSTOMER-COMM] Error sending bot message:', error);
    }
  }

  detectIntent(message) {
    const intents = {
      greeting: ['hello', 'hi', 'hey', 'good morning', 'good afternoon'],
      product_inquiry: ['product', 'service', 'what do you', 'tell me about', 'information'],
      pricing: ['price', 'cost', 'how much', 'expensive', 'cheap', 'afford'],
      transfer_request: ['human', 'agent', 'transfer', 'speak to someone', 'representative'],
      objection: ['not interested', 'no thanks', 'too expensive', 'think about it', 'maybe later'],
      goodbye: ['goodbye', 'bye', 'thank you', 'thanks', 'have a good day']
    };

    for (const [intent, keywords] of Object.entries(intents)) {
      if (keywords.some(keyword => message.includes(keyword))) {
        return intent;
      }
    }

    return 'default';
  }

  initializeBotPersonality() {
    this.botResponses = {
      greeting: [
        "Hello! I'm Sarah from Alphonic Solutions. How are you doing today?",
        "Hi there! This is Sarah calling from Alphonic. I hope I'm catching you at a good time?",
        "Good day! Sarah here from Alphonic Solutions. How has your day been so far?"
      ],
      product_info: [
        "I'm calling about our innovative business solutions that can help streamline your operations and increase efficiency. Would you like to hear more about what we offer?",
        "We specialize in cutting-edge technology solutions that have helped businesses like yours increase productivity by up to 40%. Are you currently looking for ways to optimize your business processes?",
        "Our platform offers comprehensive automation tools that can save your business both time and money. What challenges are you currently facing in your day-to-day operations?"
      ],
      pricing: [
        "Our solutions are designed to provide excellent ROI. The investment typically pays for itself within the first 3-6 months. Would you like me to explain how this works for your specific situation?",
        "We offer flexible pricing options to fit different business needs. The exact cost depends on your requirements, but I can provide a quick estimate. What size is your business?",
        "Our pricing is very competitive, and we offer payment plans to make it accessible. More importantly, most clients see cost savings within the first quarter. Shall we discuss your specific needs?"
      ],
      transfer: [
        "I completely understand you'd like to speak with someone else. Let me connect you with one of our senior consultants who can provide more detailed information. Please hold for just a moment.",
        "Of course! I'll transfer you to one of our specialists who can better assist with your specific questions. One moment please.",
        "No problem at all. Let me get you connected with our team lead who has more authority to discuss custom solutions. Please stay on the line."
      ],
      objection_handling: [
        "I completely understand your position. Many of our best clients felt the same way initially. Would you be open to hearing about just one quick benefit that might change your perspective?",
        "That's a fair point, and I appreciate your honesty. What if I could show you how other companies in your industry overcame similar concerns? Would that be helpful?",
        "I respect that, and I don't want to pressure you. Could I ask what your biggest concern is so I can address it directly?"
      ],
      goodbye: [
        "Thank you so much for your time today! Have a wonderful rest of your day.",
        "I appreciate you taking the time to speak with me. Take care!",
        "Thanks for the conversation! If you ever have questions in the future, don't hesitate to reach out. Have a great day!"
      ],
      default: [
        "That's interesting. Could you tell me more about that?",
        "I see. How does that relate to your current business operations?",
        "That makes sense. What would be the ideal solution for you?",
        "I understand. What's most important to you when considering new business tools?"
      ]
    };
  }

  getBotResponse(intent) {
    const responses = this.botResponses[intent] || this.botResponses['default'];
    return responses[Math.floor(Math.random() * responses.length)];
  }

  personalizeResponse(response, session) {
    // Add personalization based on session data
    if (session.customerInfo.name) {
      response = response.replace(/Hello!/g, `Hello ${session.customerInfo.name}!`);
    }
    return response;
  }

  updateCustomerMetadata(sessionId, metadata) {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      Object.assign(session.customerInfo, metadata);
      this.broadcastToFrontend({
        type: 'session_update',
        sessionId: sessionId,
        session: this.getSessionInfo(session)
      });
    }
  }

  async handleFrontendMessage(ws, message) {
    switch (message.type) {
      case 'get_sessions':
        ws.send(JSON.stringify({
          type: 'sessions_list',
          sessions: Array.from(this.activeSessions.values()).map(s => this.getSessionInfo(s))
        }));
        break;
        
      case 'get_conversation':
        const session = this.activeSessions.get(message.sessionId);
        if (session) {
          ws.send(JSON.stringify({
            type: 'conversation_data',
            sessionId: message.sessionId,
            conversation: session.conversation
          }));
        }
        break;

      case 'manual_response':
        // Allow frontend to send manual bot responses
        if (message.sessionId && message.text) {
          await this.sendBotMessage(message.sessionId, message.text, 'manual');
        }
        break;

      case 'transfer_session':
        // Handle session transfer to human agent
        await this.transferSessionToHuman(message.sessionId);
        break;
    }
  }

  async transferSessionToHuman(sessionId) {
    const session = this.activeSessions.get(sessionId);
    const customerWs = this.customerConnections.get(sessionId);

    if (session && customerWs) {
      session.status = 'transferred';
      session.botContext.transferRequested = true;

      // Notify customer
      customerWs.send(JSON.stringify({
        type: 'transfer_initiated',
        message: 'Please hold while I connect you with a human agent.',
        timestamp: new Date()
      }));

      // Notify frontend
      this.broadcastToFrontend({
        type: 'session_transferred',
        sessionId: sessionId,
        timestamp: new Date()
      });

      logger.info(`[CUSTOMER-COMM] Session ${sessionId} transferred to human agent`);
    }
  }

  broadcastToFrontend(message) {
    const messageStr = JSON.stringify(message);
    this.frontendConnections.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(messageStr);
      }
    });
  }

  getSessionInfo(session) {
    return {
      id: session.id,
      status: session.status,
      startTime: session.startTime,
      endTime: session.endTime,
      lastActivity: session.lastActivity,
      customerInfo: session.customerInfo,
      messageCount: session.conversation.length,
      currentIntent: session.botContext.currentIntent,
      interactionCount: session.botContext.interactionCount,
      transferRequested: session.botContext.transferRequested
    };
  }

  // Cleanup method
  cleanup() {
    this.activeSessions.clear();
    this.customerConnections.clear();
    this.frontendConnections.clear();
    if (this.wss) {
      this.wss.close();
    }
  }

  // Get active session statistics
  getStatistics() {
    const activeSessions = Array.from(this.activeSessions.values());
    return {
      totalSessions: activeSessions.length,
      activeSessions: activeSessions.filter(s => s.status === 'connected').length,
      transferredSessions: activeSessions.filter(s => s.status === 'transferred').length,
      averageInteractions: activeSessions.reduce((sum, s) => sum + s.botContext.interactionCount, 0) / activeSessions.length || 0,
      frontendConnections: this.frontendConnections.size
    };
  }
}

module.exports = new CustomerCommunicationService();
