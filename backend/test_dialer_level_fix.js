const axios = require('axios');
require('dotenv').config();

// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const TEST_CAMPAIGN_ID = '001';
const TEST_AGENT_ID = '8024'; // Your agent ID that's having issues

// Test credentials - use your actual credentials
const ADMIN_CREDENTIALS = {
  username: process.env.VICIDIAL_ADMIN_USER || 'admin',
  password: process.env.VICIDIAL_ADMIN_PASSWORD || 'admin123',
  userType: 'admin'
};

class DialerLevelTester {
  constructor() {
    this.adminToken = null;
    this.testResults = [];
  }

  async log(message, isError = false) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}`;
    
    if (isError) {
      console.error('❌', logMessage);
    } else {
      console.log('✅', logMessage);
    }
    
    this.testResults.push({
      timestamp,
      message,
      isError
    });
  }

  async loginAdmin() {
    try {
      await this.log('Testing admin login...');
      
      const response = await axios.post(`${API_BASE_URL}/auth/login`, ADMIN_CREDENTIALS);
      
      if (response.data.success) {
        this.adminToken = response.data.token;
        await this.log(`Admin login successful. Token received.`);
        return true;
      } else {
        await this.log('Admin login failed: ' + response.data.message, true);
        return false;
      }
    } catch (error) {
      await this.log(`Admin login error: ${error.response?.data?.message || error.message}`, true);
      return false;
    }
  }

  async getAuthHeaders() {
    return {
      'Authorization': `Bearer ${this.adminToken}`,
      'Content-Type': 'application/json'
    };
  }

  async testCurrentStatus() {
    try {
      await this.log('\\n=== TESTING CURRENT STATUS ===');
      
      // Get current agent status summary
      const statusResponse = await axios.get(
        `${API_BASE_URL}/bot-assignments/status-summary`,
        { headers: await this.getAuthHeaders() }
      );
      
      if (statusResponse.data.success) {
        await this.log(`Status summary retrieved successfully`);
        await this.log(`Total agents: ${statusResponse.data.totalAgents}`);
        await this.log(`Total assignments: ${statusResponse.data.totalAssignments}`);
        
        const agentStatus = statusResponse.data.agentStatuses.find(
          status => status.agentId === TEST_AGENT_ID
        );
        
        if (agentStatus) {
          await this.log(`Agent ${TEST_AGENT_ID} current status: ${agentStatus.currentStatus}`);
          await this.log(`Agent should be ready: ${agentStatus.shouldBeReady}`);
          await this.log(`Status correct: ${agentStatus.statusCorrect}`);
          await this.log(`Current dialer level: ${agentStatus.dialerLevel}`);
          
          if (!agentStatus.statusCorrect) {
            await this.log(`🚨 ISSUE DETECTED: Agent ${TEST_AGENT_ID} status is incorrect!`, true);
          }
        } else {
          await this.log(`Agent ${TEST_AGENT_ID} not found in active assignments`, true);
        }
        
        return statusResponse.data;
      } else {
        await this.log('Failed to get status summary', true);
        return null;
      }
    } catch (error) {
      await this.log(`Status summary error: ${error.response?.data?.message || error.message}`, true);
      return null;
    }
  }

  async testDialerLevelIncrease() {
    try {
      await this.log('\\n=== TESTING DIALER LEVEL INCREASE ===');
      
      // Set dialer level to 3
      const dialerResponse = await axios.post(
        `${API_BASE_URL}/bot-assignments/dialer-level`,
        {
          campaignId: TEST_CAMPAIGN_ID,
          dialerLevel: 3
        },
        { headers: await this.getAuthHeaders() }
      );
      
      if (dialerResponse.data.success) {
        await this.log(`Dialer level set to 3 for campaign ${TEST_CAMPAIGN_ID}`);
        await this.log(`Affected agents: ${dialerResponse.data.affectedAgents}`);
        
        // Log status changes
        if (dialerResponse.data.statusChanges && dialerResponse.data.statusChanges.length > 0) {
          for (const change of dialerResponse.data.statusChanges) {
            if (change.success) {
              await this.log(`Agent ${change.agentId}: ${change.previousStatus} -> ${change.newStatus}`);
            } else {
              await this.log(`Agent ${change.agentId}: Status change failed - ${change.message || change.error}`, true);
            }
          }
        }
        
        return dialerResponse.data;
      } else {
        await this.log('Failed to set dialer level', true);
        return null;
      }
    } catch (error) {
      await this.log(`Dialer level error: ${error.response?.data?.message || error.message}`, true);
      return null;
    }
  }

  async testForceAgentReady() {
    try {
      await this.log('\\n=== TESTING FORCE AGENT READY ===');
      
      // Force agent to ready state
      const forceResponse = await axios.post(
        `${API_BASE_URL}/bot-assignments/agent/${TEST_AGENT_ID}/force-ready`,
        {},
        { headers: await this.getAuthHeaders() }
      );
      
      if (forceResponse.data.success) {
        await this.log(`Agent ${TEST_AGENT_ID} successfully forced to READY state`);
        await this.log(`New status: ${forceResponse.data.status}`);
        return forceResponse.data;
      } else {
        await this.log(`Failed to force agent ${TEST_AGENT_ID} to READY`, true);
        return null;
      }
    } catch (error) {
      await this.log(`Force ready error: ${error.response?.data?.message || error.message}`, true);
      return null;
    }
  }

  async testMonitoring() {
    try {
      await this.log('\\n=== TESTING MONITORING SYSTEM ===');
      
      // Start monitoring
      const startResponse = await axios.post(
        `${API_BASE_URL}/bot-assignments/start-monitoring`,
        { intervalMs: 15000 }, // Check every 15 seconds for testing
        { headers: await this.getAuthHeaders() }
      );
      
      if (startResponse.data.success) {
        await this.log('Dialer level monitoring started (15 second interval)');
        
        // Wait 20 seconds to let monitoring run
        await this.log('Waiting 20 seconds for monitoring to run...');
        await new Promise(resolve => setTimeout(resolve, 20000));
        
        // Check status again
        await this.testCurrentStatus();
        
        // Stop monitoring
        const stopResponse = await axios.post(
          `${API_BASE_URL}/bot-assignments/stop-monitoring`,
          {},
          { headers: await this.getAuthHeaders() }
        );
        
        if (stopResponse.data.success) {
          await this.log('Dialer level monitoring stopped');
        }
        
        return true;
      } else {
        await this.log('Failed to start monitoring', true);
        return false;
      }
    } catch (error) {
      await this.log(`Monitoring error: ${error.response?.data?.message || error.message}`, true);
      return false;
    }
  }

  async testDialerLevelDecrease() {
    try {
      await this.log('\\n=== TESTING DIALER LEVEL DECREASE ===');
      
      // Set dialer level to 0 to test pause functionality
      const dialerResponse = await axios.post(
        `${API_BASE_URL}/bot-assignments/dialer-level`,
        {
          campaignId: TEST_CAMPAIGN_ID,
          dialerLevel: 0
        },
        { headers: await this.getAuthHeaders() }
      );
      
      if (dialerResponse.data.success) {
        await this.log(`Dialer level set to 0 for campaign ${TEST_CAMPAIGN_ID}`);
        await this.log('Agents should now be in PAUSED state');
        
        // Wait a moment then check status
        await new Promise(resolve => setTimeout(resolve, 3000));
        await this.testCurrentStatus();
        
        return dialerResponse.data;
      } else {
        await this.log('Failed to set dialer level to 0', true);
        return null;
      }
    } catch (error) {
      await this.log(`Dialer level decrease error: ${error.response?.data?.message || error.message}`, true);
      return null;
    }
  }

  async runFullTest() {
    console.log('🚀 Starting Dialer Level and Agent Status Test');
    console.log('='.repeat(60));
    
    try {
      // Step 1: Login
      const loginSuccess = await this.loginAdmin();
      if (!loginSuccess) {
        console.log('❌ Test failed: Could not login as admin');
        return;
      }

      // Step 2: Check current status
      await this.testCurrentStatus();

      // Step 3: Test dialer level increase (should make agents READY)
      await this.testDialerLevelIncrease();
      
      // Wait a moment for changes to take effect
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Step 4: Check status after increase
      await this.testCurrentStatus();

      // Step 5: Test force agent ready (if still not working)
      await this.testForceAgentReady();

      // Step 6: Test monitoring system
      await this.testMonitoring();

      // Step 7: Test dialer level decrease (should make agents PAUSED)
      await this.testDialerLevelDecrease();

      // Step 8: Final status check
      await this.testCurrentStatus();

      // Step 9: Reset to normal operation
      await this.log('\\n=== RESETTING TO NORMAL OPERATION ===');
      await axios.post(
        `${API_BASE_URL}/bot-assignments/dialer-level`,
        {
          campaignId: TEST_CAMPAIGN_ID,
          dialerLevel: 3 // Set back to active level
        },
        { headers: await this.getAuthHeaders() }
      );
      await this.log('Dialer level reset to 3 for normal operation');

    } catch (error) {
      await this.log(`Test error: ${error.message}`, true);
    }

    console.log('\\n' + '='.repeat(60));
    console.log('🏁 Test completed');
    
    const errorCount = this.testResults.filter(r => r.isError).length;
    const successCount = this.testResults.filter(r => !r.isError).length;
    
    console.log(`✅ Successful operations: ${successCount}`);
    console.log(`❌ Failed operations: ${errorCount}`);
    
    if (errorCount === 0) {
      console.log('\\n🎉 ALL TESTS PASSED! Your dialer level integration should now work correctly.');
    } else {
      console.log('\\n⚠️  Some tests failed. Check the logs above for issues to resolve.');
    }
  }
}

// Handle command line arguments
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`
Usage: node test_dialer_level_fix.js [options]

Options:
  --help, -h    Show this help message
  
Environment Variables:
  VICIDIAL_ADMIN_USER       - Admin username (default: admin)
  VICIDIAL_ADMIN_PASSWORD   - Admin password (default: admin123)

Test Description:
  This script tests the new dialer level functionality that should fix the issue
  where agents remain in PAUSE state when dialer level is increased.
  
  The test will:
  1. Check current agent status
  2. Increase dialer level (agents should go to READY)
  3. Force agent to READY if needed
  4. Test the monitoring system
  5. Decrease dialer level (agents should go to PAUSED)
  6. Reset dialer level for normal operation
  
  Make sure your backend server is running on http://localhost:5000
`);
  process.exit(0);
}

// Run the test
if (require.main === module) {
  const tester = new DialerLevelTester();
  tester.runFullTest().catch(console.error);
}

module.exports = DialerLevelTester;
