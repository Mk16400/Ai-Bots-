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
    name: 'API Test Bot',
    description: 'Bot for testing API call handling',
    script: 'Hello, this is an automated test call. How can I help you today?',
    voice: 'en-US-Neural2-F'
  }
};

class CallHandlingAPITest {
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
          await this.log('No agent statuses found - this might be expected if no agents are logged in');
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
        intervalMs: 10000 // 10 seconds for testing
      }, this.adminToken);
      
      if (startResponse.success) {
        await this.log('Monitoring system started successfully');
      } else {
        throw new Error('Failed to start monitoring');
      }

      // Wait for monitoring to run at least once
      await this.log('Waiting 15 seconds for monitoring to run...');
      await new Promise(resolve => setTimeout(resolve, 15000));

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

  async runAllTests() {
    console.log('🚀 Starting Comprehensive API-Based Call Handling Test');
    console.log('============================================================');
    
    try {
      // Authentication
      const loginSuccess = await this.testAdminLogin();
      if (!loginSuccess) {
        throw new Error('Cannot proceed without admin authentication');
      }
      
      // Core API Tests
      await this.testAgentStatusSummary();
      await this.testForceAgentReady();
      await this.testDialerLevelManagement();
      await this.testMonitoringSystem();
      
    } catch (error) {
      await this.log(`Critical test error: ${error.message}`, false);
    }
    
    // Print results
    console.log('\n============================================================');
    console.log('🏁 Test completed');
    console.log(`✅ Successful operations: ${this.testResults.passed}`);
    console.log(`❌ Failed operations: ${this.testResults.failed}`);
    
    if (this.testResults.failed > 0) {
      console.log('\n❌ Failures:');
      this.testResults.errors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
      console.log('\n⚠️  Some tests failed. Check the logs above for issues to resolve.');
    } else {
      console.log('\n🎉 All tests passed! API-based call handling system is working perfectly.');
    }
    
    return this.testResults.failed === 0;
  }
}

// Run the test
if (require.main === module) {
  const test = new CallHandlingAPITest();
  test.runAllTests()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('❌ Test runner error:', error);
      process.exit(1);
    });
}

module.exports = CallHandlingAPITest;
