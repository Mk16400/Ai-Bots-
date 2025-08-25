const logger = require('../utils/logger');

class MockVicidialService {
  constructor() {
    this.sessions = new Map();
    this.mockData = {
      campaigns: [
        { id: 'CAMPAIGN_001', name: 'Outbound Sales Campaign' },
        { id: 'CAMPAIGN_002', name: 'Customer Service Campaign' },
        { id: 'CAMPAIGN_003', name: 'Lead Generation Campaign' },
        { id: 'CAMPAIGN_004', name: 'Survey Campaign' }
      ],
      agents: [
        { id: '8001', name: 'Agent 8001', status: 'online' },
        { id: '8002', name: 'Agent 8002', status: 'offline' },
        { id: '8003', name: 'Agent 8003', status: 'online' },
        { id: '8004', name: 'Agent 8004', status: 'online' },
        { id: '8005', name: 'Agent 8005', status: 'offline' },
        { id: '8006', name: 'Agent 8006', status: 'online' },
        { id: '8007', name: 'Agent 8007', status: 'online' },
        { id: '8008', name: 'Agent 8008', status: 'offline' },
        { id: '8009', name: 'Agent 8009', status: 'online' },
        { id: '8010', name: 'Agent 8010', status: 'online' }
      ]
    };
  }

  async initializeBrowser(sessionId) {
    // Mock browser initialization
    logger.info(`Mock browser initialized for session: ${sessionId}`);
    return { mock: true };
  }

  async closeBrowser(sessionId) {
    try {
      if (this.sessions.has(sessionId)) {
        this.sessions.delete(sessionId);
        logger.info(`Mock browser closed for session: ${sessionId}`);
      }
    } catch (error) {
      logger.error('Failed to close mock browser:', error);
    }
  }

  async loginAdmin(sessionId, username, password) {
    try {
      // Use environment variables if username/password not provided
      const adminUsername = username || process.env.VICIDIAL_ADMIN_USER || '9999';
      const adminPassword = password || process.env.VICIDIAL_ADMIN_PASSWORD || 'hello123';
      
      // Mock admin login
      logger.info(`Mock admin login for session: ${sessionId}, username: ${adminUsername}`);
      
      // Simulate login validation - accept any credentials that match environment
      if ((adminUsername === process.env.VICIDIAL_ADMIN_USER || adminUsername === '9999') && 
          (adminPassword === process.env.VICIDIAL_ADMIN_PASSWORD || adminPassword === 'hello123')) {
        this.sessions.set(sessionId, {
          type: 'admin',
          username: adminUsername,
          loginTime: new Date()
        });

        return { 
          success: true, 
          sessionId, 
          userType: 'admin',
          message: 'Mock admin login successful' 
        };
      } else {
        throw new Error(`Invalid credentials. Expected: ${process.env.VICIDIAL_ADMIN_USER}/${process.env.VICIDIAL_ADMIN_PASSWORD}`);
      }
    } catch (error) {
      logger.error('Mock admin login failed:', error);
      throw error;
    }
  }

  async loginAgent(sessionId, username, password) {
    try {
      // Mock agent login
      logger.info(`Mock agent login for session: ${sessionId}`);
      
      // Simulate login validation for agents 8001-8030
      const agentNumber = parseInt(username);
      if (agentNumber >= 8001 && agentNumber <= 8030 && password === 'hello123') {
        const mockVicidialSessionId = `VICIDIAL_SESSION_${Date.now()}`;
        
        this.sessions.set(sessionId, {
          type: 'agent',
          username,
          loginTime: new Date(),
          vicidialSessionId: mockVicidialSessionId
        });

        return { 
          success: true, 
          sessionId, 
          vicidialSessionId: mockVicidialSessionId,
          userType: 'agent',
          message: 'Mock agent login successful' 
        };
      } else {
        throw new Error('Invalid agent credentials');
      }
    } catch (error) {
      logger.error('Mock agent login failed:', error);
      throw error;
    }
  }

  async getCampaigns(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'admin') {
        throw new Error('Invalid session or insufficient permissions');
      }

      logger.info(`Mock campaigns retrieved for session: ${sessionId}`);
      return [...this.mockData.campaigns];
    } catch (error) {
      logger.error('Failed to get mock campaigns:', error);
      throw error;
    }
  }

  async getAgents(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'admin') {
        throw new Error('Invalid session or insufficient permissions');
      }

      logger.info(`Mock agents retrieved for session: ${sessionId}`);
      return [...this.mockData.agents];
    } catch (error) {
      logger.error('Failed to get mock agents:', error);
      throw error;
    }
  }

  async performCallAction(sessionId, action, callId = null) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'agent') {
        throw new Error('Invalid session or insufficient permissions');
      }

      logger.info(`Mock call action '${action}' performed for session: ${sessionId}`);
      return { success: true, action, mock: true };
    } catch (error) {
      logger.error(`Failed to perform mock call action '${action}':`, error);
      throw error;
    }
  }

  async getCallStatus(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'agent') {
        throw new Error('Invalid session or insufficient permissions');
      }

      // Mock call status
      const mockStatus = {
        status: 'available',
        callerId: '',
        campaign: 'CAMPAIGN_001',
        mock: true
      };

      return mockStatus;
    } catch (error) {
      logger.error('Failed to get mock call status:', error);
      throw error;
    }
  }

  async getAgentStatus(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session) {
        throw new Error('Invalid session');
      }

      // Mock agent status - return READY for successful mock operations
      const mockStatus = {
        status: 'READY',
        agentId: session.username || '8001',
        campaign: 'CAMPAIGN_001',
        loginTime: session.loginTime,
        mock: true
      };

      logger.info(`Mock agent status retrieved: ${mockStatus.status}`);
      return mockStatus;
    } catch (error) {
      logger.error('Failed to get mock agent status:', error);
      throw error;
    }
  }

  async makeAgentReady(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session) {
        throw new Error('Invalid session');
      }

      logger.info(`Mock agent set to READY for session: ${sessionId}`);
      return { success: true, status: 'READY', mock: true };
    } catch (error) {
      logger.error('Failed to make mock agent ready:', error);
      throw error;
    }
  }

  async pauseAgent(sessionId, pauseCode = 'PAUSE') {
    try {
      const session = this.sessions.get(sessionId);
      if (!session) {
        throw new Error('Invalid session');
      }

      logger.info(`Mock agent paused with code: ${pauseCode}`);
      return { success: true, status: 'PAUSED', pauseCode, mock: true };
    } catch (error) {
      logger.error('Failed to pause mock agent:', error);
      throw error;
    }
  }

  async logoutAgent(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session) {
        throw new Error('Invalid session');
      }

      this.sessions.delete(sessionId);
      logger.info(`Mock agent logged out for session: ${sessionId}`);
      return { success: true, status: 'LOGGED_OUT', mock: true };
    } catch (error) {
      logger.error('Failed to logout mock agent:', error);
      throw error;
    }
  }

  async cleanup() {
    // Clean up all sessions
    this.sessions.clear();
    logger.info('Mock Vicidial service cleanup completed');
  }
}

module.exports = new MockVicidialService();
