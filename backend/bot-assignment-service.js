const axios = require('axios');
const express = require('express');
const cors = require('cors');

// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const TEST_CREDENTIALS = {
  admin: {
    username: '9999',
    password: 'kljKDOOytr789',
    userType: 'admin'
  }
};

class BotAssignmentService {
  constructor() {
    this.adminToken = null;
    this.tokenExpiry = null;
  }

  async getAdminToken() {
    // Check if we have a valid token
    if (this.adminToken && this.tokenExpiry && Date.now() < this.tokenExpiry) {
      return this.adminToken;
    }

    try {
      console.log('🔐 Getting admin token...');
      const response = await axios.post(`${API_BASE_URL}/auth/login`, TEST_CREDENTIALS.admin);
      
      if (response.data.success) {
        this.adminToken = response.data.token;
        // Token expires in 1 hour (assuming standard JWT expiry)
        this.tokenExpiry = Date.now() + (60 * 60 * 1000);
        console.log('✅ Admin token obtained');
        return this.adminToken;
      } else {
        console.log('❌ Admin login failed');
        return null;
      }
    } catch (error) {
      console.error('❌ Admin login error:', error.response?.data?.message || error.message);
      return null;
    }
  }

  async createBot(botConfig = {}) {
    const adminToken = await this.getAdminToken();
    if (!adminToken) throw new Error('Failed to get admin token');

    try {
      console.log('🤖 Creating active bot with call handling capabilities...');
      
      const defaultBotData = {
        name: 'Active Call Handler Bot',
        description: 'Advanced bot with active call handling, transfer, and disposition capabilities',
        voice: 'en-US-Standard-A',
        script: 'Hello! Welcome to our service. I\'m your AI assistant and I\'m ready to help you. How can I assist you today?',
        isActive: true, // Ensure bot starts ACTIVE
        intents: [
          {
            name: 'greeting',
            keywords: ['hello', 'hi', 'hey', 'good morning', 'good afternoon'],
            response: 'Hello! Thank you for calling. I\'m here to help you. What can I do for you today?',
            action: 'continue'
          },
          {
            name: 'transfer_request',
            keywords: ['transfer', 'agent', 'human', 'representative', 'speak to someone'],
            response: 'I understand you\'d like to speak with a human agent. Let me transfer you right away.',
            action: 'transfer_to_agent'
          },
          {
            name: 'goodbye',
            keywords: ['bye', 'goodbye', 'thanks', 'thank you', 'done', 'finished'],
            response: 'Thank you for calling! I\'m disposing this call as completed. Have a great day!',
            action: 'dispose_call'
          },
          {
            name: 'help_request',
            keywords: ['help', 'support', 'problem', 'issue', 'question'],
            response: 'I\'m here to help! Please tell me more about what you need assistance with.',
            action: 'continue'
          },
          {
            name: 'not_interested',
            keywords: ['not interested', 'no thank you', 'remove me', 'don\'t call'],
            response: 'I understand. I\'ll mark you as not interested and remove you from our calling list.',
            action: 'dispose_call_dni'
          }
        ],
        callActions: {
          onWelcome: 'greet_and_continue',
          onNoResponse: 'repeat_with_transfer_option',
          onUnknownInput: 'clarify_or_transfer',
          onTransferRequest: 'immediate_transfer',
          onDisposeRequest: 'end_call_with_disposition',
          maxRetries: 2,
          transferTimeout: 30000,
          autoTransferOnTimeout: true
        },
        settings: {
          autoAnswer: true,
          transferOnTimeout: true,
          timeoutDuration: 30000,
          maxConcurrentCalls: 3,
          enableCallDisposition: true,
          enableCallTransfer: true
        }
      };

      // Merge with provided config
      const botData = { ...defaultBotData, ...botConfig };
      
      const response = await axios.post(
        `${API_BASE_URL}/bots`,
        botData,
        {
          headers: {
            'Authorization': `Bearer ${adminToken}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (response.data.success) {
        console.log('✅ Bot created successfully');
        console.log(`   Bot ID: ${response.data.bot.id}`);
        return {
          success: true,
          botId: response.data.bot.id,
          bot: response.data.bot
        };
      } else {
        console.log('❌ Bot creation failed');
        return { success: false, error: 'Bot creation failed' };
      }
    } catch (error) {
      console.error('❌ Bot creation error:', error.response?.data?.message || error.message);
      return { 
        success: false, 
        error: error.response?.data?.message || error.message 
      };
    }
  }

  async assignBotToAgent(botId, agentId, campaign = '001') {
    const adminToken = await this.getAdminToken();
    if (!adminToken) throw new Error('Failed to get admin token');

    try {
      console.log(`👤 Assigning bot ${botId} to agent ${agentId}...`);
      
      const response = await axios.post(
        `${API_BASE_URL}/bots/${botId}/assign-agent`,
        {
          agentId,
          campaign
        },
        {
          headers: {
            'Authorization': `Bearer ${adminToken}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (response.data.success) {
        console.log('✅ Bot assigned to agent successfully');
        return {
          success: true,
          agentId: response.data.agentId,
          campaign: response.data.campaign
        };
      } else {
        console.log('❌ Bot assignment failed');
        return { success: false, error: 'Bot assignment failed' };
      }
    } catch (error) {
      console.error('❌ Bot assignment error:', error.response?.data?.message || error.message);
      return { 
        success: false, 
        error: error.response?.data?.message || error.message 
      };
    }
  }

  async startBotDialing(botId) {
    const adminToken = await this.getAdminToken();
    if (!adminToken) throw new Error('Failed to get admin token');

    try {
      console.log(`🎯 Starting bot ${botId} with auto-dialing...`);
      
      const response = await axios.post(
        `${API_BASE_URL}/bots/${botId}/start-dialing`,
        {},
        {
          headers: {
            'Authorization': `Bearer ${adminToken}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (response.data.success) {
        console.log('✅ Bot started with auto-dialing successfully');
        return {
          success: true,
          status: response.data.status,
          agentId: response.data.agentId,
          vicidialSessionId: response.data.vicidialSessionId
        };
      } else {
        console.log('❌ Bot start failed');
        return { success: false, error: 'Bot start failed' };
      }
    } catch (error) {
      console.error('❌ Bot start error:', error.response?.data?.message || error.message);
      return { 
        success: false, 
        error: error.response?.data?.message || error.message 
      };
    }
  }

  async getBotDialingStatus(botId) {
    const adminToken = await this.getAdminToken();
    if (!adminToken) throw new Error('Failed to get admin token');

    try {
      const response = await axios.get(
        `${API_BASE_URL}/bots/${botId}/dialing-status`,
        {
          headers: {
            'Authorization': `Bearer ${adminToken}`
          }
        }
      );
      
      if (response.data.success) {
        return {
          success: true,
          status: response.data.status,
          agentId: response.data.agentId,
          vicidialSessionId: response.data.vicidialSessionId,
          autoDialingActive: response.data.autoDialingActive,
          activeCallsCount: response.data.activeCallsCount,
          totalCallsHandled: response.data.totalCallsHandled,
          totalDialAttempts: response.data.totalDialAttempts,
          startTime: response.data.startTime,
          lastDialAttempt: response.data.lastDialAttempt
        };
      } else {
        return { success: false, error: 'Status check failed' };
      }
    } catch (error) {
      console.error('❌ Status check error:', error.response?.data?.message || error.message);
      return { 
        success: false, 
        error: error.response?.data?.message || error.message 
      };
    }
  }

  async stopBot(botId) {
    const adminToken = await this.getAdminToken();
    if (!adminToken) throw new Error('Failed to get admin token');

    try {
      console.log(`⏹️  Stopping bot ${botId}...`);
      
      const response = await axios.post(
        `${API_BASE_URL}/bots/${botId}/stop`,
        {},
        {
          headers: {
            'Authorization': `Bearer ${adminToken}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (response.data.success) {
        console.log('✅ Bot stopped successfully');
        return { success: true };
      } else {
        console.log('❌ Bot stop failed');
        return { success: false, error: 'Bot stop failed' };
      }
    } catch (error) {
      console.error('❌ Bot stop error:', error.response?.data?.message || error.message);
      return { 
        success: false, 
        error: error.response?.data?.message || error.message 
      };
    }
  }

  // Handle call transfer based on user intent
  async transferCall(botId, agentId, transferReason = 'user_request') {
    const adminToken = await this.getAdminToken();
    if (!adminToken) throw new Error('Failed to get admin token');

    try {
      console.log(`📞 Transferring call from bot ${botId} to agent ${agentId}...`);
      
      const response = await axios.post(
        `${API_BASE_URL}/vicidial/call-action`,
        {
          action: 'transfer',
          botId,
          agentId,
          transferReason,
          transferType: 'warm_transfer'
        },
        {
          headers: {
            'Authorization': `Bearer ${adminToken}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (response.data.success) {
        console.log('✅ Call transferred successfully');
        return {
          success: true,
          transferId: response.data.transferId,
          status: 'transferred'
        };
      } else {
        console.log('❌ Call transfer failed');
        return { success: false, error: 'Call transfer failed' };
      }
    } catch (error) {
      console.error('❌ Call transfer error:', error.response?.data?.message || error.message);
      return { 
        success: false, 
        error: error.response?.data?.message || error.message 
      };
    }
  }

  // Handle call disposition based on user intent
  async disposeCall(botId, disposition, notes = '') {
    const adminToken = await this.getAdminToken();
    if (!adminToken) throw new Error('Failed to get admin token');

    try {
      console.log(`📋 Disposing call for bot ${botId} with disposition: ${disposition}...`);
      
      const response = await axios.post(
        `${API_BASE_URL}/vicidial/call-action`,
        {
          action: 'disposition',
          botId,
          disposition,
          notes,
          timestamp: new Date().toISOString()
        },
        {
          headers: {
            'Authorization': `Bearer ${adminToken}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (response.data.success) {
        console.log('✅ Call disposed successfully');
        return {
          success: true,
          dispositionId: response.data.dispositionId,
          status: 'disposed'
        };
      } else {
        console.log('❌ Call disposition failed');
        return { success: false, error: 'Call disposition failed' };
      }
    } catch (error) {
      console.error('❌ Call disposition error:', error.response?.data?.message || error.message);
      return { 
        success: false, 
        error: error.response?.data?.message || error.message 
      };
    }
  }

  // Process user intent and take appropriate action
  async processUserIntent(botId, userInput, agentId) {
    try {
      console.log(`🧠 Processing user intent for bot ${botId}: "${userInput}"`);
      
      const input = userInput.toLowerCase();
      
      // Check for transfer keywords
      const transferKeywords = ['transfer', 'agent', 'human', 'representative', 'speak to someone'];
      if (transferKeywords.some(keyword => input.includes(keyword))) {
        console.log('🔄 User requested transfer');
        return await this.transferCall(botId, agentId, 'user_request');
      }
      
      // Check for disposition keywords
      const goodbyeKeywords = ['bye', 'goodbye', 'thanks', 'thank you', 'done', 'finished'];
      if (goodbyeKeywords.some(keyword => input.includes(keyword))) {
        console.log('👋 User indicated call completion');
        return await this.disposeCall(botId, 'COMPLETED', 'Customer satisfied and ended call');
      }
      
      // Check for not interested
      const notInterestedKeywords = ['not interested', 'no thank you', 'remove me', 'don\'t call'];
      if (notInterestedKeywords.some(keyword => input.includes(keyword))) {
        console.log('🚫 User not interested');
        return await this.disposeCall(botId, 'DNI', 'Do Not Interest - Customer not interested');
      }
      
      // Continue conversation for other inputs
      return {
        success: true,
        action: 'continue',
        response: 'I understand. Please tell me more about how I can help you.'
      };
      
    } catch (error) {
      console.error('❌ Intent processing error:', error.message);
      return { 
        success: false, 
        error: error.message 
      };
    }
  }

  // Complete workflow for creating and assigning bot to any agent
  async createAndAssignBot(agentId, campaign = '001', botConfig = {}) {
    try {
      console.log(`🚀 Starting bot creation and assignment for agent ${agentId}`);
      
      // Step 1: Create bot
      const createResult = await this.createBot(botConfig);
      if (!createResult.success) {
        return { 
          success: false, 
          error: 'Failed to create bot: ' + createResult.error,
          step: 'create_bot'
        };
      }

      const botId = createResult.botId;

      // Step 2: Assign bot to agent
      const assignResult = await this.assignBotToAgent(botId, agentId, campaign);
      if (!assignResult.success) {
        return { 
          success: false, 
          error: 'Failed to assign bot to agent: ' + assignResult.error,
          step: 'assign_bot',
          botId
        };
      }

      // Step 3: Start bot dialing
      const startResult = await this.startBotDialing(botId);
      if (!startResult.success) {
        return { 
          success: false, 
          error: 'Failed to start bot dialing: ' + startResult.error,
          step: 'start_dialing',
          botId
        };
      }

      console.log(`✨ Bot successfully created and assigned to agent ${agentId}`);
      return {
        success: true,
        botId,
        agentId,
        campaign,
        status: startResult.status,
        vicidialSessionId: startResult.vicidialSessionId
      };

    } catch (error) {
      console.error('❌ Complete workflow error:', error.message);
      return { 
        success: false, 
        error: error.message,
        step: 'workflow_error'
      };
    }
  }
}

// Create Express app for API endpoints
const app = express();
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true
}));
app.use(express.json());

const botService = new BotAssignmentService();

// API Endpoints

// Create and assign bot to agent (main endpoint for frontend)
app.post('/api/bot/create-and-assign', async (req, res) => {
  try {
    const { agentId, campaign, botConfig } = req.body;
    
    if (!agentId) {
      return res.status(400).json({
        success: false,
        error: 'Agent ID is required'
      });
    }

    const result = await botService.createAndAssignBot(agentId, campaign, botConfig);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get bot status
app.get('/api/bot/:botId/status', async (req, res) => {
  try {
    const { botId } = req.params;
    const result = await botService.getBotDialingStatus(botId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Stop bot
app.post('/api/bot/:botId/stop', async (req, res) => {
  try {
    const { botId } = req.params;
    const result = await botService.stopBot(botId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Transfer call to agent
app.post('/api/bot/:botId/transfer', async (req, res) => {
  try {
    const { botId } = req.params;
    const { agentId, transferReason } = req.body;
    
    if (!agentId) {
      return res.status(400).json({
        success: false,
        error: 'Agent ID is required for transfer'
      });
    }
    
    const result = await botService.transferCall(botId, agentId, transferReason);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Dispose call with specific disposition
app.post('/api/bot/:botId/dispose', async (req, res) => {
  try {
    const { botId } = req.params;
    const { disposition, notes } = req.body;
    
    if (!disposition) {
      return res.status(400).json({
        success: false,
        error: 'Disposition is required'
      });
    }
    
    const result = await botService.disposeCall(botId, disposition, notes);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Process user intent and take action
app.post('/api/bot/:botId/process-intent', async (req, res) => {
  try {
    const { botId } = req.params;
    const { userInput, agentId } = req.body;
    
    if (!userInput) {
      return res.status(400).json({
        success: false,
        error: 'User input is required'
      });
    }
    
    const result = await botService.processUserIntent(botId, userInput, agentId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Create bot only
app.post('/api/bot/create', async (req, res) => {
  try {
    const { botConfig } = req.body;
    const result = await botService.createBot(botConfig);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Assign existing bot to agent
app.post('/api/bot/:botId/assign', async (req, res) => {
  try {
    const { botId } = req.params;
    const { agentId, campaign } = req.body;
    
    if (!agentId) {
      return res.status(400).json({
        success: false,
        error: 'Agent ID is required'
      });
    }

    const result = await botService.assignBotToAgent(botId, agentId, campaign);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Start bot dialing
app.post('/api/bot/:botId/start', async (req, res) => {
  try {
    const { botId } = req.params;
    const result = await botService.startBotDialing(botId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Bot Assignment Service is running',
    timestamp: new Date().toISOString()
  });
});

const PORT = process.env.PORT || 3001;

// Start server if this file is run directly
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Bot Assignment Service running on port ${PORT}`);
    console.log(`📖 Available endpoints:`);
    console.log(`   POST /api/bot/create-and-assign - Create and assign bot to agent`);
    console.log(`   GET  /api/bot/:botId/status - Get bot status`);
    console.log(`   POST /api/bot/:botId/stop - Stop bot`);
    console.log(`   POST /api/bot/create - Create bot only`);
    console.log(`   POST /api/bot/:botId/assign - Assign existing bot to agent`);
    console.log(`   POST /api/bot/:botId/start - Start bot dialing`);
    console.log(`   GET  /api/health - Health check`);
  });
}

module.exports = {
  BotAssignmentService,
  app
};
