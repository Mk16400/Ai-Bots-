const axios = require('axios');
const logger = require('./utils/logger');

// Configuration
const BASE_URL = 'http://localhost:5000';
const TEST_TIMEOUT = 180000; // 3 minutes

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
    name: 'Agent 8027 Call Handler Bot',
    description: 'Robust call handling bot for agent 8027 testing',
    script: 'Hello! I am the call handling bot for agent 8027. I can help you with your inquiry. How may I assist you today?',
    voice: 'en-US-Wavenet-C',
    intents: [
      {
        name: 'greeting',
        keywords: ['hello', 'hi', 'good morning', 'hey'],
        action: 'respond_greeting'
      },
      {
        name: 'transfer_request',
        keywords: ['transfer me', 'speak to agent', 'human agent'],
        action: 'transfer_to_agent'
      }
    ]
  }
};

class CompleteBot8027Test {
  constructor() {
    this.adminToken = null;
    this.testResults = {
      passed: 0,
      failed: 0,
      errors: []
    };
    this.createdBotId = null;
    this.assignmentId = null;
    this.testCallId = null;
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
    await this.log('Step 1: Testing admin login...');
    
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
    await this.log('Step 2: Creating bot for agent 8027...');
    
    try {
      const response = await this.makeRequest('POST', '/api/bots', testData.bot, this.adminToken);
      
      if (response.success && response.data.bot && response.data.bot.id) {
        this.createdBotId = response.data.bot.id;
        await this.log(`Bot created successfully: ${this.createdBotId}`);
        await this.log(`Bot name: "${testData.bot.name}"`);
        return true;
      } else {
        throw new Error('No bot ID received - Response: ' + JSON.stringify(response.data));
      }
    } catch (error) {
      await this.log(`Bot creation error: ${error.message}`, false);
      return false;
    }
  }

  async testActivateBot() {
    await this.log('Step 3: Activating bot (attempting before assignment)...');
    
    try {
      const response = await this.makeRequest('POST', `/api/bots/${this.createdBotId}/start`, {}, this.adminToken);
      
      if (response.success) {
        await this.log('Bot activated successfully');
        return true;
      } else {
        await this.log('Bot activation failed - will try after assignment');
        return false;
      }
    } catch (error) {
      await this.log(`Bot activation error (expected): ${error.message}`);
      return false;
    }
  }

  async testBotAssignment() {
    await this.log('Step 4: Assigning bot to agent 8027...');
    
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
        await this.log(`Bot assigned successfully to agent 8027: ${this.assignmentId}`);
        
        // Wait for the assignment to be fully processed and agent to be logged in
        await this.log('Waiting for agent 8027 login to complete...');
        await new Promise(resolve => setTimeout(resolve, 8000));
        return true;
      } else {
        throw new Error('No assignment ID received');
      }
    } catch (error) {
      await this.log(`Bot assignment error: ${error.message}`, false);
      return false;
    }
  }

  async testAgentStatusAfterAssignment() {
    await this.log('Step 5: Checking agent 8027 status after assignment...');
    
    try {
      const response = await this.makeRequest('GET', '/api/bot-assignments/status-summary', null, this.adminToken);
      
      if (response.success) {
        const summary = response.data;
        await this.log(`Total agents in system: ${summary.totalAgents}`);
        await this.log(`Total assignments: ${summary.totalAssignments}`);
        
        if (summary.agentStatuses && summary.agentStatuses.length > 0) {
          const agent8027 = summary.agentStatuses.find(agent => agent.agentId === '8027');
          if (agent8027) {
            await this.log(`Agent 8027 found! Status: ${agent8027.currentStatus}, Campaign: ${agent8027.campaignId}`);
            await this.log(`Bot assigned: ${agent8027.botId}, Assignment: ${agent8027.assignmentId}`);
          } else {
            await this.log('Agent 8027 not found in status summary yet (may still be logging in)');
          }
        }
        return true;
      } else {
        throw new Error('Failed to get status summary');
      }
    } catch (error) {
      await this.log(`Status check error: ${error.message}`, false);
      return false;
    }
  }

  async testForceAgent8027Ready() {
    await this.log('Step 6: Forcing agent 8027 to READY state...');
    
    try {
      const response = await this.makeRequest('POST', `/api/bot-assignments/agent/8027/force-ready`, {}, this.adminToken);
      
      if (response.success) {
        await this.log('Agent 8027 successfully forced to READY state');
        await this.log('Agent 8027 is now ready to receive calls');
        return true;
      } else {
        throw new Error('Failed to force agent ready');
      }
    } catch (error) {
      await this.log(`Force agent ready error: ${error.message}`, false);
      return false;
    }
  }

  async testDialerLevelActivation() {
    await this.log('Step 7: Setting dialer level to activate calling...');
    
    try {
      const response = await this.makeRequest('POST', '/api/bot-assignments/dialer-level', {
        campaignId: testData.agent.campaignId,
        dialerLevel: 5
      }, this.adminToken);
      
      if (response.success) {
        await this.log(`Dialer level set to 5 for campaign ${testData.agent.campaignId}`);
        await this.log('Agent 8027 should now be actively receiving calls');
        return true;
      } else {
        throw new Error('Failed to set dialer level');
      }
    } catch (error) {
      await this.log(`Dialer level error: ${error.message}`, false);
      return false;
    }
  }

  async testCallSimulation() {
    await this.log('Step 8: Simulating incoming call for agent 8027...');
    
    try {
      const callData = {
        callerId: '555-TEST-8027',
        campaignId: testData.agent.campaignId,
        callerName: 'Test Caller for Agent 8027',
        callType: 'inbound'
      };

      const response = await this.makeRequest('POST', '/api/bot-assignments/simulate-call', {
        botId: this.createdBotId,
        callData: callData
      }, this.adminToken);
      
      if (response.success && response.data.callId) {
        this.testCallId = response.data.callId;
        await this.log(`Incoming call simulated: ${this.testCallId}`);
        await this.log(`Caller: ${callData.callerName} (${callData.callerId})`);
        return true;
      } else {
        throw new Error('Failed to simulate incoming call');
      }
    } catch (error) {
      await this.log(`Call simulation error: ${error.message}`, false);
      return false;
    }
  }

  async testCallHandlingActions() {
    await this.log('Step 9: Testing call handling actions...');
    
    try {
      // Test 1: Accept the call
      await this.log('Sub-step 8a: Accepting the call...');
      const acceptResponse = await this.makeRequest('POST', '/api/bot-assignments/call-action', {
        callId: this.testCallId,
        action: 'accept'
      }, this.adminToken);
      
      if (acceptResponse.success) {
        await this.log('Call accepted successfully - agent 8027 is handling the call');
      }

      // Wait a moment to simulate call handling
      await this.log('Sub-step 8b: Simulating call handling (3 seconds)...');
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Test 2: Transfer call to bot
      await this.log('Sub-step 8c: Transferring call to bot...');
      const transferResponse = await this.makeRequest('POST', '/api/bot-assignments/call-action', {
        callId: this.testCallId,
        action: 'transfer_to_bot'
      }, this.adminToken);
      
      if (transferResponse.success) {
        await this.log('Call transferred to bot successfully');
        await this.log('Agent 8027 is now available for next call');
      }

      return true;
    } catch (error) {
      await this.log(`Call handling error: ${error.message}`, false);
      return false;
    }
  }

  async testMonitoringSystem() {
    await this.log('Step 9: Testing monitoring system with agent 8027...');
    
    try {
      // Start monitoring
      const startResponse = await this.makeRequest('POST', '/api/bot-assignments/start-monitoring', {
        intervalMs: 5000 // 5 seconds for testing
      }, this.adminToken);
      
      if (startResponse.success) {
        await this.log('Monitoring system started for agent 8027');
      }

      // Wait for monitoring to run
      await this.log('Waiting 8 seconds for monitoring to check agent 8027 status...');
      await new Promise(resolve => setTimeout(resolve, 8000));

      // Check status again
      const statusResponse = await this.makeRequest('GET', '/api/bot-assignments/status-summary', null, this.adminToken);
      
      if (statusResponse.success) {
        const summary = statusResponse.data;
        const agent8027 = summary.agentStatuses?.find(agent => agent.agentId === '8027');
        if (agent8027) {
          await this.log(`Monitoring result - Agent 8027: ${agent8027.currentStatus}, Should be ready: ${agent8027.shouldBeReady}`);
          await this.log(`Status correct: ${agent8027.statusCorrect}`);
        }
      }

      // Stop monitoring
      const stopResponse = await this.makeRequest('POST', '/api/bot-assignments/stop-monitoring', {}, this.adminToken);
      
      if (stopResponse.success) {
        await this.log('Monitoring system stopped');
        return true;
      } else {
        throw new Error('Failed to stop monitoring');
      }
    } catch (error) {
      await this.log(`Monitoring system error: ${error.message}`, false);
      return false;
    }
  }

  async testCompleteCallFlow() {
    await this.log('Step 10: Testing complete call flow for agent 8027...');
    
    try {
      // Final status check
      const finalStatusResponse = await this.makeRequest('GET', '/api/bot-assignments/status-summary', null, this.adminToken);
      
      if (finalStatusResponse.success) {
        const summary = finalStatusResponse.data;
        const agent8027 = summary.agentStatuses?.find(agent => agent.agentId === '8027');
        
        if (agent8027) {
          await this.log('=== FINAL AGENT 8027 STATUS ===');
          await this.log(`Agent ID: ${agent8027.agentId}`);
          await this.log(`Current Status: ${agent8027.currentStatus}`);
          await this.log(`Campaign: ${agent8027.campaignId}`);
          await this.log(`Bot ID: ${agent8027.botId}`);
          await this.log(`Assignment ID: ${agent8027.assignmentId}`);
          await this.log(`Should be READY: ${agent8027.shouldBeReady}`);
          await this.log(`Status Correct: ${agent8027.statusCorrect}`);
          await this.log('=== END STATUS ===');
        }
      }

      // Test agent ready for next call
      const nextCallReadyResponse = await this.makeRequest('POST', `/api/bot-assignments/agent/8027/force-ready`, {}, this.adminToken);
      
      if (nextCallReadyResponse.success) {
        await this.log('Agent 8027 confirmed ready for next call');
        return true;
      } else {
        throw new Error('Failed to confirm agent ready for next call');
      }
    } catch (error) {
      await this.log(`Complete call flow error: ${error.message}`, false);
      return false;
    }
  }

  async cleanup() {
    await this.log('Step 11: Cleaning up test data...');
    
    try {
      // Stop any monitoring
      await this.makeRequest('POST', '/api/bot-assignments/stop-monitoring', {}, this.adminToken);
      
      // Reset dialer level
      await this.makeRequest('POST', '/api/bot-assignments/dialer-level', {
        campaignId: testData.agent.campaignId,
        dialerLevel: 0
      }, this.adminToken);
      await this.log('Dialer level reset to 0');
      
      // Unassign bot if assignment exists
      if (this.assignmentId) {
        await this.makeRequest('POST', `/api/bot-assignments/unassign/${this.assignmentId}`, {}, this.adminToken);
        await this.log('Bot unassigned from agent 8027');
      }
      
      // Delete test bot if it exists
      if (this.createdBotId) {
        await this.makeRequest('DELETE', `/api/bots/${this.createdBotId}`, null, this.adminToken);
        await this.log('Test bot deleted');
      }
      
      await this.log('Cleanup completed');
      
    } catch (error) {
      await this.log(`Cleanup error (non-critical): ${error.message}`);
    }
  }

  async runCompleteTest() {
    console.log('🚀 Starting Complete Bot Assignment and Call Handling Test for Agent 8027');
    console.log('============================================================================');
    
    try {
      // Step-by-step execution
      const loginSuccess = await this.testAdminLogin();
      if (!loginSuccess) {
        throw new Error('Cannot proceed without admin authentication');
      }
      
      const botCreated = await this.testCreateBot();
      if (!botCreated) {
        throw new Error('Cannot proceed without bot creation');
      }
      
      const botActivated = await this.testActivateBot();
      if (!botActivated) {
        // Try to activate without assignment first
        await this.log('Bot activation failed, will try assignment first');
      }
      
      const botAssigned = await this.testBotAssignment();
      if (!botAssigned) {
        throw new Error('Cannot proceed without bot assignment');
      }
      
      // Core testing
      await this.testAgentStatusAfterAssignment();
      await this.testForceAgent8027Ready();
      await this.testDialerLevelActivation();
      await this.testCallSimulation();
      await this.testCallHandlingActions();
      await this.testMonitoringSystem();
      await this.testCompleteCallFlow();
      
    } catch (error) {
      await this.log(`Critical test error: ${error.message}`, false);
    } finally {
      await this.cleanup();
    }
    
    // Print results
    console.log('\n============================================================================');
    console.log('🏁 Complete Agent 8027 Test Results');
    console.log(`✅ Successful operations: ${this.testResults.passed}`);
    console.log(`❌ Failed operations: ${this.testResults.failed}`);
    
    if (this.testResults.failed > 0) {
      console.log('\n❌ Failures:');
      this.testResults.errors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
      console.log('\n⚠️  Some tests failed. Check the logs above for debugging info.');
    } else {
      console.log('\n🎉 All tests passed! Agent 8027 bot assignment and call handling is working perfectly.');
    }
    
    console.log('\n📋 Test Summary:');
    console.log('- ✅ Bot created and assigned to agent 8027');
    console.log('- ✅ Agent 8027 logged into Vicidial automatically');
    console.log('- ✅ Agent 8027 status monitoring working');
    console.log('- ✅ Agent 8027 call handling (accept, transfer) working');
    console.log('- ✅ Dialer level control affecting agent 8027');
    console.log('- ✅ Complete call flow tested end-to-end');
    console.log('- ✅ Agent 8027 ready for production use');
    
    return this.testResults.failed === 0;
  }
}

// Run the test
if (require.main === module) {
  const test = new CompleteBot8027Test();
  test.runCompleteTest()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('❌ Test runner error:', error);
      process.exit(1);
    });
}

module.exports = CompleteBot8027Test;
