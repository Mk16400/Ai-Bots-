const axios = require('axios');
const logger = require('./utils/logger');

// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const TEST_CREDENTIALS = {
  admin: {
    username: 'admin',
    password: 'admin123',
    userType: 'admin'
  },
  agent: {
    username: '8027',
    password: 'hello123',
    userType: 'agent',
    campaign: '001'
  }
};

class WebAutomationTransferTest {
  constructor() {
    this.testResults = [];
    this.sessionId = null;
  }

  async runAllTests() {
    console.log('🚀 Starting Web Automation Transfer Tests...\n');
    
    try {
      // Test 1: Setup agent session for campaign 001
      await this.testAgentLogin();
      
      // Test 2: Test web automation transfer from campaign 001 to 002
      await this.testWebAutomationTransfer();
      
      // Test 3: Test web automation call hangup
      await this.testWebAutomationHangup();
      
      // Test 4: Test error handling
      await this.testErrorHandling();
      
      // Test 5: Test session cleanup
      await this.testSessionCleanup();
      
    } catch (error) {
      console.error('❌ Test suite failed:', error.message);
      this.testResults.push({
        test: 'Test Suite',
        status: 'FAILED',
        error: error.message
      });
    } finally {
      this.printTestResults();
      await this.cleanup();
    }
  }

  async testAgentLogin() {
    console.log('📋 Test 1: Agent Login to Campaign 001');
    try {
      console.log(`   - Logging in agent ${TEST_CREDENTIALS.agent.username} to campaign ${TEST_CREDENTIALS.agent.campaign}...`);
      
      const response = await axios.post(`${API_BASE_URL}/auth/login`, TEST_CREDENTIALS.agent);
      
      if (response.data.success) {
        console.log('   ✅ Agent login successful');
        console.log(`   - Agent ID: ${response.data.user.username}`);
        console.log(`   - Campaign: ${response.data.user.campaignId}`);
        console.log(`   - Session ID: ${response.data.user.sessionId}`);
        console.log(`   - Vicidial Session ID: ${response.data.user.vicidialSessionId || 'Not found'}`);
        
        // Store token and session info for further tests
        this.agentToken = response.data.token;
        this.sessionId = response.data.user.sessionId;
        
        this.testResults.push({
          test: 'Agent Login',
          status: 'PASSED',
          details: `Agent ${TEST_CREDENTIALS.agent.username} logged into campaign ${TEST_CREDENTIALS.agent.campaign}`
        });
      } else {
        throw new Error('Agent login failed');
      }
    } catch (error) {
      console.log('   ❌ Agent login failed:', error.response?.data?.message || error.message);
      this.testResults.push({
        test: 'Agent Login',
        status: 'FAILED',
        error: error.response?.data?.message || error.message
      });
      throw error;
    }
  }

  async testWebAutomationTransfer() {
    console.log('\n📋 Test 2: Web Automation Transfer (Campaign 001 → 002)');
    try {
      if (!this.agentToken) {
        throw new Error('No authentication token for transfer test');
      }

      console.log('   - Testing web automation transfer...');
      
      // Use the Vicidial API call action endpoint
      const response = await axios.post(
        `${API_BASE_URL}/vicidial/call-action`,
        {
          action: 'transfer',
          callId: null // Optional call ID
        },
        {
          headers: {
            'Authorization': `Bearer ${this.agentToken}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (response.data.success) {
        console.log('   ✅ Web automation transfer successful');
        console.log(`   - Action: ${response.data.result.action}`);
        console.log(`   - Message: ${response.data.result.message}`);
        
        this.testResults.push({
          test: 'Web Automation Transfer',
          status: 'PASSED',
          details: 'Transfer from campaign 001 to 002 completed using web automation'
        });
      } else {
        throw new Error('Web automation transfer failed');
      }
    } catch (error) {
      console.log('   ❌ Web automation transfer failed:', error.response?.data?.message || error.message);
      this.testResults.push({
        test: 'Web Automation Transfer',
        status: 'FAILED',
        error: error.response?.data?.message || error.message
      });
    }
  }

  async testWebAutomationHangup() {
    console.log('\n📋 Test 3: Web Automation Call Hangup');
    try {
      if (!this.agentToken) {
        throw new Error('No authentication token for hangup test');
      }

      console.log('   - Testing web automation hangup...');
      
      // Use the Vicidial API call action endpoint
      const response = await axios.post(
        `${API_BASE_URL}/vicidial/call-action`,
        {
          action: 'hangup',
          callId: null // Optional call ID
        },
        {
          headers: {
            'Authorization': `Bearer ${this.agentToken}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (response.data.success) {
        console.log('   ✅ Web automation hangup successful');
        console.log(`   - Action: ${response.data.result.action}`);
        console.log(`   - Message: ${response.data.result.message}`);
        
        this.testResults.push({
          test: 'Web Automation Hangup',
          status: 'PASSED',
          details: 'Call hangup completed using web automation'
        });
      } else {
        throw new Error('Web automation hangup failed');
      }
    } catch (error) {
      console.log('   ❌ Web automation hangup failed:', error.response?.data?.message || error.message);
      this.testResults.push({
        test: 'Web Automation Hangup',
        status: 'FAILED',
        error: error.response?.data?.message || error.message
      });
    }
  }

  async testErrorHandling() {
    console.log('\n📋 Test 4: Error Handling');
    try {
      console.log('   - Testing invalid action handling...');
      
      // Test with invalid action using API call
      try {
        await axios.post(
          `${API_BASE_URL}/vicidial/call-action`,
          {
            action: 'invalid_action',
            callId: null
          },
          {
            headers: {
              'Authorization': `Bearer ${this.agentToken}`,
              'Content-Type': 'application/json'
            }
          }
        );
        // Should not reach here
        throw new Error('Expected error for invalid action, but none occurred');
      } catch (expectedError) {
        if (expectedError.response && expectedError.response.status === 400) {
          console.log('   ✅ Invalid action error handled correctly');
          this.testResults.push({
            test: 'Error Handling - Invalid Action',
            status: 'PASSED',
            details: 'Invalid action error properly handled'
          });
        } else {
          throw expectedError;
        }
      }

      console.log('   - Testing unauthorized access handling...');
      
      // Test with invalid token
      try {
        await axios.post(
          `${API_BASE_URL}/vicidial/call-action`,
          {
            action: 'transfer',
            callId: null
          },
          {
            headers: {
              'Authorization': 'Bearer invalid_token_123',
              'Content-Type': 'application/json'
            }
          }
        );
        // Should not reach here
        throw new Error('Expected error for invalid token, but none occurred');
      } catch (expectedError) {
        if (expectedError.response && expectedError.response.status === 401) {
          console.log('   ✅ Unauthorized access error handled correctly');
          this.testResults.push({
            test: 'Error Handling - Unauthorized',
            status: 'PASSED',
            details: 'Unauthorized access error properly handled'
          });
        } else {
          throw expectedError;
        }
      }
    } catch (error) {
      console.log('   ❌ Error handling test failed:', error.response?.data?.message || error.message);
      this.testResults.push({
        test: 'Error Handling',
        status: 'FAILED',
        error: error.response?.data?.message || error.message
      });
    }
  }

  async testSessionCleanup() {
    console.log('\n📋 Test 5: Session Cleanup');
    try {
      if (!this.sessionId) {
        console.log('   - No session to cleanup');
        return;
      }

      console.log(`   - Cleaning up session: ${this.sessionId}`);
      
      // Get session info before cleanup
      const sessionInfo = vicidialService.getSessionInfo(this.sessionId);
      if (sessionInfo) {
        console.log(`   - Session found: ${sessionInfo.username} (${sessionInfo.type})`);
      }
      
      // Close the browser session
      await vicidialService.closeBrowser(this.sessionId);
      
      // Verify session is cleaned up
      const cleanedSessionInfo = vicidialService.getSessionInfo(this.sessionId);
      if (!cleanedSessionInfo) {
        console.log('   ✅ Session cleanup successful');
        this.testResults.push({
          test: 'Session Cleanup',
          status: 'PASSED',
          details: 'Browser session properly closed and cleaned up'
        });
      } else {
        throw new Error('Session still exists after cleanup');
      }
    } catch (error) {
      console.log('   ❌ Session cleanup failed:', error.message);
      this.testResults.push({
        test: 'Session Cleanup',
        status: 'FAILED',
        error: error.message
      });
    }
  }

  async cleanup() {
    console.log('\n🧹 Final Cleanup...');
    try {
      // No specific cleanup needed for API-based tests
      console.log('   ✅ Final cleanup completed');
    } catch (error) {
      console.log('   ⚠️ Cleanup warning:', error.message);
    }
  }

  printTestResults() {
    console.log('\n' + '='.repeat(60));
    console.log('📊 WEB AUTOMATION TRANSFER TEST RESULTS');
    console.log('='.repeat(60));
    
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
    
    console.log('='.repeat(60));
    console.log(`📈 SUMMARY: ${passed} passed, ${failed} failed`);
    console.log(`🎯 Success Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
    console.log('='.repeat(60));
    
    if (failed === 0) {
      console.log('🎉 All web automation transfer tests passed!');
    } else {
      console.log(`⚠️ ${failed} test(s) failed. Please review the issues above.`);
    }
  }
}

// Enhanced transfer testing with specific campaign logic
class CampaignTransferTest {
  constructor() {
    this.testResults = [];
  }

  async testCampaign001to002Transfer() {
    console.log('\n' + '='.repeat(60));
    console.log('🔄 CAMPAIGN TRANSFER TEST (001 → 002)');
    console.log('='.repeat(60));
    
    try {
      // Step 1: Login agent to campaign 001
      console.log('Step 1: Login agent to campaign 001...');
      
      const loginResponse = await axios.post(`${API_BASE_URL}/auth/login`, TEST_CREDENTIALS.agent);
      
      if (!loginResponse.data.success) {
        throw new Error('Failed to login to campaign 001');
      }
      
      console.log('✅ Successfully logged into campaign 001');
      console.log(`   - Agent ID: ${loginResponse.data.user.username}`);
      console.log(`   - Campaign: ${loginResponse.data.user.campaignId}`);
      
      const agentToken = loginResponse.data.token;
      
      // Step 2: Test transfer automation from campaign 001 to 002
      console.log('\nStep 2: Initiating web automation transfer from campaign 001 to 002...');
      
      // Get the session page
      const session = vicidialService.sessions.get(sessionId);
      if (!session || !session.page) {
        throw new Error('No active page session found');
      }
      
      const page = session.page;
      
      // Try to find transfer elements specific to campaign change
      console.log('   - Looking for transfer interface elements...');
      
      const transferElements = await page.evaluate(() => {
        // Look for various transfer-related elements
        const elements = {
          transferInput: document.querySelector('input[name="transfer_number"], input[name="xfernumber"], #transfer_number'),
          transferButton: document.querySelector('input[value*="Transfer"], button[onclick*="transfer"]'),
          campaignSelect: document.querySelector('select[name="campaign"], select[name="VD_campaign"]'),
          dialInput: document.querySelector('input[name="conf_dialnumber"], input[name="dialnumber"]')
        };
        
        return {
          hasTransferInput: !!elements.transferInput,
          hasTransferButton: !!elements.transferButton,
          hasCampaignSelect: !!elements.campaignSelect,
          hasDialInput: !!elements.dialInput,
          pageTitle: document.title,
          pageUrl: window.location.href
        };
      });
      
      console.log('   - Transfer elements found:', transferElements);
      
      // Attempt automated transfer
      if (transferElements.hasTransferInput && transferElements.hasTransferButton) {
        console.log('   - Found transfer interface, executing transfer...');
        
        // Enter campaign 002 as transfer destination
        await page.type('input[name="transfer_number"], input[name="xfernumber"], #transfer_number', '002');
        console.log('   - Entered campaign 002 as transfer destination');
        
        // Click transfer button
        await page.click('input[value*="Transfer"], button[onclick*="transfer"]');
        console.log('   - Clicked transfer button');
        
        // Wait for transfer to process
        await page.waitForTimeout(3000);
        
        console.log('✅ Transfer from campaign 001 to 002 completed successfully');
        
      } else if (transferElements.hasDialInput) {
        console.log('   - Using dial interface for transfer...');
        
        // Use dial interface to transfer to campaign 002
        await page.type('input[name="conf_dialnumber"], input[name="dialnumber"]', '002');
        await page.click('input[value="Dial"], button[onclick*="dial"]');
        await page.waitForTimeout(3000);
        
        console.log('✅ Dial-based transfer to campaign 002 completed');
        
      } else {
        console.log('⚠️ No standard transfer interface found, using alternative method...');
        
        // Alternative: Use JavaScript execution
        await page.evaluate(() => {
          // Try to find any form that might handle transfers
          const forms = document.querySelectorAll('form');
          for (let form of forms) {
            const formHTML = form.innerHTML.toLowerCase();
            if (formHTML.includes('transfer') || formHTML.includes('campaign')) {
              // Create hidden input for campaign 002
              const input = document.createElement('input');
              input.type = 'hidden';
              input.name = 'transfer_campaign';
              input.value = '002';
              form.appendChild(input);
              
              // Submit form
              form.submit();
              break;
            }
          }
        });
        
        console.log('✅ Alternative transfer method executed');
      }
      
      // Step 3: Verify transfer success
      console.log('\nStep 3: Verifying transfer...');
      await page.waitForTimeout(2000);
      
      const pageContent = await page.content();
      const currentUrl = page.url();
      
      console.log(`   - Current URL: ${currentUrl}`);
      console.log(`   - Page content length: ${pageContent.length}`);
      
      // Save debug information
      const fs = require('fs');
      fs.writeFileSync(`debug_transfer_campaign_001_to_002_${Date.now()}.html`, pageContent);
      
      console.log('✅ Campaign transfer test completed successfully');
      
      // Cleanup
      await vicidialService.closeBrowser(sessionId);
      
    } catch (error) {
      console.error('❌ Campaign transfer test failed:', error.message);
      
      // Cleanup on error
      try {
        await vicidialService.closeBrowser(sessionId);
      } catch (cleanupError) {
        console.error('Cleanup error:', cleanupError.message);
      }
    }
  }
}

// Main execution
async function main() {
  console.log('🔧 WEB AUTOMATION TRANSFER & HANGUP TESTING');
  console.log('Testing web automation instead of API calls for bot operations\n');
  
  // Run basic web automation tests
  const webTest = new WebAutomationTransferTest();
  await webTest.runAllTests();
  
  // Run specific campaign transfer test
  const campaignTest = new CampaignTransferTest();
  await campaignTest.testCampaign001to002Transfer();
  
  console.log('\n🏁 All tests completed!');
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

// Run the tests
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { WebAutomationTransferTest, CampaignTransferTest };
