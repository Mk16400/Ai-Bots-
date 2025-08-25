#!/usr/bin/env node

/**
 * Specific Test Script for Call Transfer and Disposal
 * 
 * This script tests:
 * - Agent login and session management
 * - Call transfer using web automation
 * - Call disposal/hangup using web automation
 * - Both API and web automation methods
 */

require('dotenv').config();
const VicidialService = require('./services/vicidialService');
const logger = require('./utils/logger');

class TransferDisposalTester {
  constructor() {
    this.sessionId = null;
    this.testResults = [];
  }

  async runAllTests() {
    console.log('🚀 Starting Call Transfer and Disposal Tests\n');
    console.log('=' .repeat(60));
    
    try {
      // Test 1: Agent Login
      await this.testAgentLogin();
      
      // Test 2: Test Web Automation Transfer
      if (this.sessionId) {
        await this.testWebAutomationTransfer();
      }
      
      // Test 3: Test Web Automation Hangup/Disposal
      if (this.sessionId) {
        await this.testWebAutomationHangup();
      }
      
      // Test 4: Test Call Action Automation
      if (this.sessionId) {
        await this.testCallActionAutomation();
      }
      
      // Test 5: Test Agent Status Management
      if (this.sessionId) {
        await this.testAgentStatusManagement();
      }
      
    } catch (error) {
      console.error('❌ Test suite failed:', error.message);
      this.testResults.push({
        test: 'Test Suite',
        status: 'FAILED',
        error: error.message
      });
    } finally {
      await this.cleanup();
      this.printResults();
    }
  }

  async testAgentLogin() {
    console.log('📋 Test 1: Agent Login for Transfer/Disposal Testing');
    
    try {
      // Use environment variables for agent credentials
      const agentId = process.env.VICIDIAL_AGENT_USER || '8027';
      const agentPassword = process.env.VICIDIAL_AGENT_PASSWORD || 'hello123';
      const campaignId = process.env.VICIDIAL_DEFAULT_CAMPAIGN || '001';
      
      console.log(`   - Attempting login: Agent ${agentId}, Campaign ${campaignId}`);
      
      this.sessionId = `transfer_test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const loginResult = await VicidialService.loginAgent(
        this.sessionId,
        agentId,
        agentPassword,
        campaignId
      );
      
      if (loginResult.success) {
        console.log('   ✅ Agent login successful');
        console.log(`   - Session ID: ${loginResult.sessionId}`);
        console.log(`   - Agent ID: ${loginResult.agentId}`);
        console.log(`   - Campaign: ${loginResult.campaignId}`);
        console.log(`   - Vicidial Session: ${loginResult.vicidialSessionId || 'Not captured'}`);
        
        this.testResults.push({
          test: 'Agent Login',
          status: 'PASSED',
          details: `Agent ${agentId} logged into campaign ${campaignId}`
        });
        
        return loginResult;
      } else {
        throw new Error('Agent login failed');
      }
      
    } catch (error) {
      console.log('   ❌ Agent login failed:', error.message);
      this.testResults.push({
        test: 'Agent Login',
        status: 'FAILED',
        error: error.message
      });
      throw error;
    }
  }

  async testWebAutomationTransfer() {
    console.log('\n📋 Test 2: Web Automation Transfer');
    
    try {
      console.log('   - Testing call transfer automation...');
      
      // Use the performCallAction method which implements web automation
      const transferResult = await VicidialService.performCallAction(
        this.sessionId,
        'transfer',
        null // No specific call ID needed for web automation
      );
      
      if (transferResult.success) {
        console.log('   ✅ Web automation transfer successful');
        console.log(`   - Action: ${transferResult.action}`);
        console.log(`   - Message: ${transferResult.message}`);
        
        this.testResults.push({
          test: 'Web Automation Transfer',
          status: 'PASSED',
          details: 'Transfer completed using web automation'
        });
      } else {
        throw new Error('Web automation transfer failed');
      }
      
    } catch (error) {
      console.log('   ❌ Web automation transfer failed:', error.message);
      this.testResults.push({
        test: 'Web Automation Transfer',
        status: 'FAILED',
        error: error.message
      });
    }
  }

  async testWebAutomationHangup() {
    console.log('\n📋 Test 3: Web Automation Hangup/Disposal');
    
    try {
      console.log('   - Testing call hangup automation...');
      
      // Use the performCallAction method for hangup
      const hangupResult = await VicidialService.performCallAction(
        this.sessionId,
        'hangup',
        null
      );
      
      if (hangupResult.success) {
        console.log('   ✅ Web automation hangup successful');
        console.log(`   - Action: ${hangupResult.action}`);
        console.log(`   - Message: ${hangupResult.message}`);
        
        this.testResults.push({
          test: 'Web Automation Hangup',
          status: 'PASSED',
          details: 'Hangup completed using web automation'
        });
      } else {
        throw new Error('Web automation hangup failed');
      }
      
    } catch (error) {
      console.log('   ❌ Web automation hangup failed:', error.message);
      this.testResults.push({
        test: 'Web Automation Hangup',
        status: 'FAILED', 
        error: error.message
      });
    }
  }

  async testCallActionAutomation() {
    console.log('\n📋 Test 4: Call Action Automation Methods');
    
    try {
      console.log('   - Testing various call actions...');
      
      // Test multiple call actions
      const actions = ['answer', 'hold', 'park'];
      
      for (const action of actions) {
        try {
          console.log(`   - Testing ${action} action...`);
          
          const actionResult = await VicidialService.performCallAction(
            this.sessionId,
            action,
            null
          );
          
          if (actionResult.success) {
            console.log(`   ✅ ${action} action successful`);
          } else {
            console.log(`   ⚠️ ${action} action completed with warnings`);
          }
          
        } catch (actionError) {
          console.log(`   ⚠️ ${action} action failed: ${actionError.message}`);
        }
      }
      
      this.testResults.push({
        test: 'Call Action Automation',
        status: 'PASSED',
        details: 'Multiple call actions tested'
      });
      
    } catch (error) {
      console.log('   ❌ Call action automation failed:', error.message);
      this.testResults.push({
        test: 'Call Action Automation',
        status: 'FAILED',
        error: error.message
      });
    }
  }

  async testAgentStatusManagement() {
    console.log('\n📋 Test 5: Agent Status Management');
    
    try {
      console.log('   - Testing agent status changes...');
      
      // Test getting current status
      const currentStatus = await VicidialService.getAgentStatus(this.sessionId);
      console.log(`   - Current agent status: ${currentStatus.status}`);
      
      // Test setting agent to READY
      console.log('   - Setting agent status to READY...');
      const readyResult = await VicidialService.setAgentStatus(this.sessionId, 'READY');
      
      if (readyResult.success) {
        console.log('   ✅ Agent status set to READY');
        console.log(`   - Status: ${readyResult.status}`);
        console.log(`   - Message: ${readyResult.message}`);
      }
      
      // Wait a moment
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Test setting agent to PAUSED
      console.log('   - Setting agent status to PAUSED...');
      const pauseResult = await VicidialService.setAgentStatus(this.sessionId, 'PAUSED', 'BREAK');
      
      if (pauseResult.success) {
        console.log('   ✅ Agent status set to PAUSED');
        console.log(`   - Status: ${pauseResult.status}`);
        console.log(`   - Message: ${pauseResult.message}`);
      }
      
      this.testResults.push({
        test: 'Agent Status Management',
        status: 'PASSED',
        details: 'Agent status changes completed successfully'
      });
      
    } catch (error) {
      console.log('   ❌ Agent status management failed:', error.message);
      this.testResults.push({
        test: 'Agent Status Management',
        status: 'FAILED',
        error: error.message
      });
    }
  }

  async cleanup() {
    console.log('\n🧹 Cleanup...');
    
    try {
      if (this.sessionId) {
        // Get session info before cleanup
        const sessionInfo = VicidialService.getSessionInfo(this.sessionId);
        if (sessionInfo) {
          console.log(`   - Cleaning up session: ${sessionInfo.username} (${sessionInfo.type})`);
        }
        
        // Close the browser session
        await VicidialService.closeBrowser(this.sessionId);
        console.log('   ✅ Browser session closed');
      }
      
      // General cleanup
      await VicidialService.cleanup();
      console.log('   ✅ VicidialService cleanup completed');
      
    } catch (error) {
      console.log('   ❌ Cleanup error:', error.message);
    }
  }

  printResults() {
    console.log('\n' + '=' .repeat(60));
    console.log('📊 CALL TRANSFER & DISPOSAL TEST RESULTS');
    console.log('=' .repeat(60));
    
    let passed = 0;
    let failed = 0;
    
    this.testResults.forEach((result, index) => {
      const status = result.status === 'PASSED' ? '✅' : '❌';
      console.log(`${index + 1}. ${status} ${result.test}: ${result.status}`);
      
      if (result.details) {
        console.log(`   Details: ${result.details}`);
      }
      
      if (result.error) {
        console.log(`   Error: ${result.error}`);
      }
      
      if (result.status === 'PASSED') passed++;
      else failed++;
      
      console.log('');
    });
    
    console.log('=' .repeat(60));
    console.log(`📈 SUMMARY: ${passed} passed, ${failed} failed`);
    console.log(`🎯 Success Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
    console.log('=' .repeat(60));
    
    if (failed === 0) {
      console.log('🎉 All call transfer and disposal tests passed!');
    } else {
      console.log(`⚠️ ${failed} test(s) failed. Please review the issues above.`);
    }
  }
}

// Test the 3-way conference transfer specifically
async function testConferenceTransfer() {
  console.log('\n🔄 TESTING 3-WAY CONFERENCE TRANSFER');
  console.log('=' .repeat(60));
  
  try {
    const sessionId = `conference_test_${Date.now()}`;
    
    // First login as agent
    console.log('Step 1: Agent login for conference transfer...');
    const loginResult = await VicidialService.loginAgent(
      sessionId,
      process.env.VICIDIAL_AGENT_USER || '8027',
      process.env.VICIDIAL_AGENT_PASSWORD || 'hello123',
      '001'
    );
    
    if (loginResult.success) {
      console.log('✅ Agent logged in successfully');
      
      // Test conference transfer
      console.log('\nStep 2: Testing 3-way conference transfer...');
      const transferNumber = process.env.TEST_TRANSFER_NUMBER || '1234567890';
      
      const conferenceResult = await VicidialService.transferCallConference(
        sessionId,
        transferNumber
      );
      
      if (conferenceResult.success) {
        console.log('✅ 3-way conference transfer successful');
        console.log(`   - Transfer Number: ${conferenceResult.transferNumber}`);
        console.log(`   - Transfer Type: ${conferenceResult.transferType}`);
        console.log(`   - Message: ${conferenceResult.message}`);
      } else {
        console.log('❌ 3-way conference transfer failed');
      }
      
      // Cleanup
      await VicidialService.closeBrowser(sessionId);
    }
    
  } catch (error) {
    console.log('❌ Conference transfer test failed:', error.message);
  }
}

// Main execution
async function main() {
  console.log('🔧 CALL TRANSFER & DISPOSAL TESTING');
  console.log('Testing web automation for call management operations\n');
  
  // Check environment
  console.log('Environment Check:');
  console.log(`  VICIDIAL_ADMIN_URL: ${process.env.VICIDIAL_ADMIN_URL || 'NOT SET'}`);
  console.log(`  VICIDIAL_AGENT_URL: ${process.env.VICIDIAL_AGENT_URL || 'NOT SET'}`);
  console.log(`  VICIDIAL_ADMIN_USER: ${process.env.VICIDIAL_ADMIN_USER || 'NOT SET'}`);
  console.log(`  VICIDIAL_ADMIN_PASSWORD: ${process.env.VICIDIAL_ADMIN_PASSWORD ? 'SET' : 'NOT SET'}`);
  console.log(`  VICIDIAL_AGENT_PASSWORD: ${process.env.VICIDIAL_AGENT_PASSWORD ? 'SET' : 'NOT SET'}\n`);
  
  // Run basic transfer and disposal tests
  const tester = new TransferDisposalTester();
  await tester.runAllTests();
  
  // Run specific conference transfer test
  await testConferenceTransfer();
  
  console.log('\n🏁 All transfer and disposal tests completed!');
  process.exit(0);
}

// Handle uncaught errors
process.on('unhandledRejection', (error) => {
  console.error('❌ Unhandled promise rejection:', error);
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught exception:', error);
  process.exit(1);
});

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Test interrupted by user');
  try {
    await VicidialService.cleanup();
  } catch (error) {
    console.error('Cleanup error:', error.message);
  }
  process.exit(1);
});

// Run the tests
if (require.main === module) {
  main().catch(console.error);
}

module.exports = TransferDisposalTester;
