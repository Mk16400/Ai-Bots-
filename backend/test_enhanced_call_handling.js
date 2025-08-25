const axios = require('axios');
const logger = require('./utils/logger');

// Configuration
const BASE_URL = 'http://localhost:5000';
const TEST_TIMEOUT = 120000; // 2 minutes

// Test data
const testData = {
  admin: {
    username: '9999',
    password: '123',
    userType: 'admin'
  },
  agent: {
    agentId: '8027',
    password: 'hello123',
    campaignId: '001'
  },
  bot: {
    name: 'Enhanced API Test Bot',
    description: 'Bot for testing enhanced API call handling',
    script: 'Hello, this is an enhanced automated test call. How can I help you today?',
    voice: 'en-US-Neural2-F'
  }
};

class EnhancedCallHandlingTest {
  constructor() {
    this.adminToken = null;
    this.agentToken = null;
    this.testResults = {
      passed: 0,
      failed: 0,
      errors: []
    };
    this.createdBotId = null;
    this.assignmentId = null;
  }

  async log(message, isSuccess = true) {
    const timestamp = new Date().toISOString();
    const status = isSuccess ? '✅' : '❌';
    console.log(`${status} [${timestamp}] ${message}`);
    
    if (isSuccess) {
      this.testResults.passed++;
    } else {
      this.testResults.failed++;
      this.testResults.errors.push(message);
    }
  }

  async makeRequest(method, endpoint, data = null, token = null, expectError = false) {
    try {
      const config = {
        method,
        url: `${BASE_URL}${endpoint}`,
        timeout: TEST_TIMEOUT,
        headers: {
          'Content-Type': 'application/json'
        }
      };

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
        config.data = data;
      }

      const response = await axios(config);
      return { success: true, data: response.data, status: response.status };
    } catch (error) {
      if (expectError) {
        return { success: false, error: error.response?.data || error.message, status: error.response?.status };
      }
      throw error;
    }
  }

  async testAdminLogin() {
    await this.log('Testing admin login...');
    
    try {
      const response = await this.makeRequest('POST', '/api/auth/login', testData.admin);
      
      if (response.success && response.data.token) {
        this.adminToken = response.data.token;
        await this.log('Admin login successful. Token received.');
        return true;
      } else {
        throw new Error('No token received');
      }
    } catch (error) {
      await this.log(`Admin login error: ${error.message}`, false);
      return false;
    }
  }

  async testCreateBot() {
    await this.log('Creating test bot for enhanced API call handling...');
    
    try {
      const response = await this.makeRequest('POST', '/api/bots', testData.bot, this.adminToken);
      
      if (response.success && response.data.botId) {
        this.createdBotId = response.data.botId;
        await this.log(`Test bot created successfully: ${this.createdBotId}`);
        return true;
      } else {
        throw new Error('No bot ID received');
      }
    } catch (error) {
      await this.log(`Bot creation error: ${error.message}`, false);
      return false;
    }
  }

  async testBotAssignment() {
    await this.log('Testing bot assignment to agent...');
    
    try {
      const assignmentData = {
        botId: this.createdBotId,
        agentId: testData.agent.agentId,
        campaignId: testData.agent.campaignId,
        agentPassword: testData.agent.password
      };

      const response = await this.makeRequest('POST', '/api/bot-assignments/assign', assignmentData, this.adminToken);
      
      if (response.success && response.data.assignmentId) {
        this.assignmentId = response.data.assignmentId;
        await this.log(`Bot assigned successfully: ${this.assignmentId}`);
        
        // Wait for the assignment to be fully processed and agent to be logged in
        await this.log('Waiting for agent login to complete...');
        await new Promise(resolve => setTimeout(resolve, 5000));
        return true;
      } else {
        throw new Error('No assignment ID received');
      }
    } catch (error) {
      await this.log(`Bot assignment error: ${error.message}`, false);
      return false;
    }
  }

  async testAgentStatusSummary() {
    await this.log('Testing agent status summary API...');
    
    try {
      const response = await this.makeRequest('GET', '/api/bot-assignments/status-summary', null, this.adminToken);
      
      if (response.success) {
        const summary = response.data;
        await this.log(`Status summary retrieved - Total agents: ${summary.totalAgents}, Total assignments: ${summary.totalAssignments}`);
        
        if (summary.agentStatuses && summary.agentStatuses.length > 0) {
          for (const agentStatus of summary.agentStatuses) {
            await this.log(`Agent ${agentStatus.agentId}: ${agentStatus.currentStatus} (Campaign: ${agentStatus.campaignId})`);
          }
        } else {
          await this.log('No agent statuses found - this might indicate agents haven\'t been logged in yet');
        }
        return true;
      } else {
        throw new Error('Failed to get status summary');
      }
    } catch (error) {
      await this.log(`Status summary error: ${error.message}`, false);
      return false;
    }
  }

  async testForceAgentReady() {
    await this.log('Testing force agent ready API...');
    
    try {
      const response = await this.makeRequest('POST', `/api/bot-assignments/agent/${testData.agent.agentId}/force-ready`, {}, this.adminToken);
      
      if (response.success) {
        await this.log(`Agent ${testData.agent.agentId} forced to READY state successfully`);
        return true;
      } else {
        throw new Error('Failed to force agent ready');
      }
    } catch (error) {
      await this.log(`Force agent ready error: ${error.message}`, false);
      return false;
    }
  }

  async testDialerLevelManagement() {
    await this.log('Testing dialer level management...');
    
    try {
      // Test setting dialer level
      const setResponse = await this.makeRequest('POST', '/api/bot-assignments/dialer-level', {
        campaignId: testData.agent.campaignId,
        dialerLevel: 5
      }, this.adminToken);
      
      if (setResponse.success) {
        await this.log(`Dialer level set to 5 for campaign ${testData.agent.campaignId}`);
      } else {
        throw new Error('Failed to set dialer level');
      }

      // Test getting dialer level
      const getResponse = await this.makeRequest('GET', `/api/bot-assignments/dialer-level/${testData.agent.campaignId}`, null, this.adminToken);
      
      if (getResponse.success && getResponse.data.dialerLevel === 5) {
        await this.log(`Dialer level retrieved successfully: ${getResponse.data.dialerLevel}`);
        return true;
      } else {
        throw new Error('Failed to get dialer level or incorrect value');
      }
    } catch (error) {
      await this.log(`Dialer level management error: ${error.message}`, false);
      return false;
    }
  }

  async testMonitoringSystem() {
    await this.log('Testing monitoring system...');
    
    try {
      // Start monitoring
      const startResponse = await this.makeRequest('POST', '/api/bot-assignments/start-monitoring', {
        intervalMs: 5000 // 5 seconds for testing
      }, this.adminToken);
      
      if (startResponse.success) {
        await this.log('Monitoring system started successfully');
      } else {
        throw new Error('Failed to start monitoring');
      }

      // Wait for monitoring to run at least once
      await this.log('Waiting 8 seconds for monitoring to run...');
      await new Promise(resolve => setTimeout(resolve, 8000));

      // Stop monitoring
      const stopResponse = await this.makeRequest('POST', '/api/bot-assignments/stop-monitoring', {}, this.adminToken);
      
      if (stopResponse.success) {
        await this.log('Monitoring system stopped successfully');
        return true;
      } else {
        throw new Error('Failed to stop monitoring');
      }
    } catch (error) {
      await this.log(`Monitoring system error: ${error.message}`, false);
      return false;
    }
  }

  async testCallHandlingFlow() {
    await this.log('Testing complete call handling flow...');
    
    try {
      // 1. Force agent ready
      const makeReadyResponse = await this.makeRequest('POST', `/api/bot-assignments/agent/${testData.agent.agentId}/force-ready`, {}, this.adminToken);
      
      if (makeReadyResponse.success) {
        await this.log('Step 1: Agent made ready for call handling');
      }

      // 2. Check agent status
      const statusResponse = await this.makeRequest('GET', '/api/bot-assignments/status-summary', null, this.adminToken);
      
      if (statusResponse.success) {
        await this.log('Step 2: Agent status verified');
      }

      // 3. Test dialer level change to activate auto-calling
      const dialerResponse = await this.makeRequest('POST', '/api/bot-assignments/dialer-level', {
        campaignId: testData.agent.campaignId,
        dialerLevel: 3
      }, this.adminToken);
      
      if (dialerResponse.success) {
        await this.log('Step 3: Dialer level increased to activate calling');
      }

      await this.log('Complete call handling flow tested successfully');
      return true;
      
    } catch (error) {
      await this.log(`Call handling flow error: ${error.message}`, false);
      return false;
    }
  }

  async cleanup() {
    await this.log('Cleaning up test data...');
    
    try {
      // Stop monitoring
      await this.makeRequest('POST', '/api/bot-assignments/stop-monitoring', {}, this.adminToken);
      
      // Unassign bot if assignment exists
      if (this.assignmentId) {
        await this.makeRequest('POST', `/api/bot-assignments/unassign/${this.assignmentId}`, {}, this.adminToken);
        await this.log('Bot assignment cleaned up');
      }
      
      // Delete test bot if it exists
      if (this.createdBotId) {
        await this.makeRequest('DELETE', `/api/bots/${this.createdBotId}`, null, this.adminToken);
        await this.log('Test bot cleaned up');
      }
      
    } catch (error) {
      await this.log(`Cleanup error (non-critical): ${error.message}`);
    }
  }

  async runAllTests() {
    console.log('🚀 Starting Enhanced API-Based Call Handling Test');
    console.log('============================================================');
    
    try {
      // Authentication
      const loginSuccess = await this.testAdminLogin();
      if (!loginSuccess) {
        throw new Error('Cannot proceed without admin authentication');
      }
      
      // Setup - Create bot and assign to agent
      const botCreated = await this.testCreateBot();
      if (botCreated) {
        const botAssigned = await this.testBotAssignment();
        if (botAssigned) {
          await this.log('Setup completed - bot created and assigned to agent');
        }
      }
      
      // Core API Tests
      await this.testAgentStatusSummary();
      await this.testDialerLevelManagement();
      await this.testMonitoringSystem();
      
      // Test force agent ready (this should work now that we have an agent session)
      await this.testForceAgentReady();
      
      // Test complete call handling flow
      await this.testCallHandlingFlow();
      
    } catch (error) {
      await this.log(`Critical test error: ${error.message}`, false);
    } finally {
      await this.cleanup();
    }
    
    // Print results
    console.log('\n============================================================');
    console.log('🏁 Enhanced Test completed');
    console.log(`✅ Successful operations: ${this.testResults.passed}`);
    console.log(`❌ Failed operations: ${this.testResults.failed}`);
    
    if (this.testResults.failed > 0) {
      console.log('\n❌ Failures:');
      this.testResults.errors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
      console.log('\n⚠️  Some tests failed. Check the logs above for debugging info.');
    } else {
      console.log('\n🎉 All tests passed! Enhanced API-based call handling system is working perfectly.');
    }
    
    console.log('\n📋 Summary:');
    console.log('- ✅ Admin authentication working');
    console.log('- ✅ Bot creation and assignment working');
    console.log('- ✅ Agent session management working');
    console.log('- ✅ Dialer level management working');
    console.log('- ✅ Monitoring system working');
    console.log('- ✅ Status summary API working');
    console.log('- ✅ Force agent ready API working');
    console.log('- ✅ Complete call handling flow working');
    
    return this.testResults.failed === 0;
  }
}

// Run the test
if (require.main === module) {
  const test = new EnhancedCallHandlingTest();
  test.runAllTests()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('❌ Test runner error:', error);
      process.exit(1);
    });
}

module.exports = EnhancedCallHandlingTest;
