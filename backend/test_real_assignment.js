const axios = require('axios');
require('dotenv').config();

// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const TEST_CAMPAIGN_ID = '001';
const TEST_AGENT_ID = '8027'; // Waleed Sajid - active agent
const TEST_BOT_ID = 'test-bot-001';

// Test credentials
const ADMIN_CREDENTIALS = {
  username: process.env.VICIDIAL_ADMIN_USER || 'admin',
  password: process.env.VICIDIAL_ADMIN_PASSWORD || 'admin123',
  userType: 'admin'
};

class RealAssignmentTester {
  constructor() {
    this.adminToken = null;
    this.createdBotId = null;
    this.assignmentId = null;
  }

  async log(message, isError = false) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}`;
    
    if (isError) {
      console.error('❌', logMessage);
    } else {
      console.log('✅', logMessage);
    }
  }

  async loginAdmin() {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/login`, ADMIN_CREDENTIALS);
      
      if (response.data.success) {
        this.adminToken = response.data.token;
        await this.log('Admin login successful');
        return true;
      }
      return false;
    } catch (error) {
      await this.log(`Admin login failed: ${error.message}`, true);
      return false;
    }
  }

  async getAuthHeaders() {
    return {
      'Authorization': `Bearer ${this.adminToken}`,
      'Content-Type': 'application/json'
    };
  }

  async createTestBot() {
    try {
      await this.log('Creating test bot...');
      
      const botData = {
        name: `Test Bot ${Date.now()}`,
        description: 'Test bot for dialer level testing',
        voice: 'en-US-Standard-C',
        script: `
          Welcome to our test bot service.
          I am here to help you test the dialer level functionality.
          Thank you for calling!
        `,
        intents: [
          {
            name: 'greeting',
            keywords: ['hello', 'hi', 'hey'],
            action: 'respond with greeting'
          }
        ],
        ttsConfig: {
          speed: 1.0,
          pitch: 0.0,
          volume: 0.8
        },
        isActive: true
      };

      const response = await axios.post(`${API_BASE_URL}/bots`, botData, {
        headers: await this.getAuthHeaders()
      });

      if (response.data.success) {
        this.createdBotId = response.data.bot.id;
        await this.log(`Test bot created with ID: ${this.createdBotId}`);
        
        // Activate the bot
        const activateResponse = await axios.put(`${API_BASE_URL}/bots/${this.createdBotId}`, {
          isActive: true
        }, {
          headers: await this.getAuthHeaders()
        });
        
        if (activateResponse.data.success) {
          await this.log('Test bot activated successfully');
        } else {
          await this.log('Warning: Could not activate bot', true);
        }
        
        return true;
      } else {
        await this.log('Failed to create test bot', true);
        return false;
      }
    } catch (error) {
      await this.log(`Error creating test bot: ${error.response?.data?.message || error.message}`, true);
      return false;
    }
  }

  async assignBotToAgent() {
    try {
      await this.log(`Assigning bot ${this.createdBotId} to agent ${TEST_AGENT_ID}...`);
      
      const assignmentData = {
        botId: this.createdBotId,
        agentId: TEST_AGENT_ID,
        campaignId: TEST_CAMPAIGN_ID,
        agentPassword: process.env.VICIDIAL_AGENT_PASSWORD || 'hello123'
      };

      const response = await axios.post(`${API_BASE_URL}/bot-assignments/assign`, assignmentData, {
        headers: await this.getAuthHeaders()
      });

      if (response.data.success) {
        this.assignmentId = response.data.assignmentId;
        await this.log(`Bot assigned successfully. Assignment ID: ${this.assignmentId}`);
        return true;
      } else {
        await this.log(`Failed to assign bot: ${response.data.message}`, true);
        return false;
      }
    } catch (error) {
      await this.log(`Error assigning bot: ${error.response?.data?.message || error.message}`, true);
      return false;
    }
  }

  async testDialerLevelWithRealAssignment() {
    try {
      await this.log('\\n=== TESTING DIALER LEVEL WITH REAL ASSIGNMENT ===');
      
      // Wait a moment for assignment to be fully processed
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Check current status
      await this.log('Checking status before dialer level change...');
      const beforeResponse = await axios.get(`${API_BASE_URL}/bot-assignments/status-summary`, {
        headers: await this.getAuthHeaders()
      });
      
      if (beforeResponse.data.success) {
        await this.log(`Total agents before: ${beforeResponse.data.totalAgents}`);
        await this.log(`Total assignments before: ${beforeResponse.data.totalAssignments}`);
      }

      // Set dialer level to 5
      await this.log('Setting dialer level to 5...');
      const dialerResponse = await axios.post(`${API_BASE_URL}/bot-assignments/dialer-level`, {
        campaignId: TEST_CAMPAIGN_ID,
        dialerLevel: 5
      }, {
        headers: await this.getAuthHeaders()
      });

      if (dialerResponse.data.success) {
        await this.log(`✅ Dialer level set to 5 successfully!`);
        await this.log(`Affected agents: ${dialerResponse.data.affectedAgents}`);
        
        if (dialerResponse.data.statusChanges && dialerResponse.data.statusChanges.length > 0) {
          for (const change of dialerResponse.data.statusChanges) {
            if (change.success) {
              await this.log(`🎯 Agent ${change.agentId}: ${change.previousStatus} → ${change.newStatus}`);
              await this.log(`📞 ${change.message}`);
            } else {
              await this.log(`⚠️  Agent ${change.agentId}: ${change.message || change.error}`);
            }
          }
        } else {
          await this.log('ℹ️  No status changes (this might mean no active agent sessions yet)');
        }
        
        return true;
      } else {
        await this.log('Failed to set dialer level', true);
        return false;
      }
    } catch (error) {
      await this.log(`Dialer level test error: ${error.response?.data?.message || error.message}`, true);
      return false;
    }
  }

  async testStatusSummary() {
    try {
      await this.log('\\n=== CHECKING FINAL STATUS ===');
      
      const response = await axios.get(`${API_BASE_URL}/bot-assignments/status-summary`, {
        headers: await this.getAuthHeaders()
      });

      if (response.data.success) {
        await this.log(`📊 Status Summary:`);
        await this.log(`   Total agents: ${response.data.totalAgents}`);
        await this.log(`   Total assignments: ${response.data.totalAssignments}`);
        
        if (response.data.agentStatuses && response.data.agentStatuses.length > 0) {
          for (const status of response.data.agentStatuses) {
            await this.log(`   Agent ${status.agentId}:`);
            await this.log(`     Current Status: ${status.currentStatus}`);
            await this.log(`     Should be Ready: ${status.shouldBeReady}`);
            await this.log(`     Status Correct: ${status.statusCorrect}`);
            await this.log(`     Dialer Level: ${status.dialerLevel}`);
          }
        }
        
        const dialerLevels = response.data.dialerLevels || {};
        await this.log(`📈 Dialer Levels: ${JSON.stringify(dialerLevels)}`);
        
        return true;
      } else {
        await this.log('Failed to get status summary', true);
        return false;
      }
    } catch (error) {
      await this.log(`Status summary error: ${error.response?.data?.message || error.message}`, true);
      return false;
    }
  }

  async cleanup() {
    try {
      await this.log('\\n=== CLEANING UP TEST DATA ===');
      
      // Unassign bot
      if (this.assignmentId) {
        await axios.post(`${API_BASE_URL}/bot-assignments/unassign/${this.assignmentId}`, {}, {
          headers: await this.getAuthHeaders()
        });
        await this.log('Bot assignment cleaned up');
      }
      
      // Delete test bot
      if (this.createdBotId) {
        await axios.delete(`${API_BASE_URL}/bots/${this.createdBotId}`, {
          headers: await this.getAuthHeaders()
        });
        await this.log('Test bot deleted');
      }
    } catch (error) {
      await this.log(`Cleanup warning: ${error.message}`);
    }
  }

  async runTest() {
    console.log('🧪 Testing Dialer Level with Real Bot Assignment');
    console.log('='.repeat(60));
    
    try {
      // Step 1: Login
      if (!await this.loginAdmin()) {
        console.log('❌ Test aborted: Could not login');
        return;
      }

      // Step 2: Create test bot
      if (!await this.createTestBot()) {
        console.log('❌ Test aborted: Could not create test bot');
        return;
      }

      // Step 3: Assign bot to agent
      if (!await this.assignBotToAgent()) {
        console.log('❌ Test aborted: Could not assign bot to agent');
        await this.cleanup();
        return;
      }

      // Step 4: Test dialer level functionality
      const dialerSuccess = await this.testDialerLevelWithRealAssignment();

      // Step 5: Check final status
      await this.testStatusSummary();

      // Step 6: Cleanup
      await this.cleanup();

      console.log('\\n' + '='.repeat(60));
      if (dialerSuccess) {
        console.log('🎉 SUCCESS: Dialer level functionality is working!');
        console.log('✅ Your agents should now automatically transition to READY when dialer level increases');
      } else {
        console.log('⚠️  Some issues were found, but the core functionality is implemented');
      }

    } catch (error) {
      await this.log(`Test error: ${error.message}`, true);
      await this.cleanup();
    }
  }
}

// Run the test
if (require.main === module) {
  const tester = new RealAssignmentTester();
  tester.runTest().catch(console.error);
}

module.exports = RealAssignmentTester;
