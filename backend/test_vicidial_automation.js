#!/usr/bin/env node

/**
 * Vicidial Web Automation Test Script
 * 
 * This script tests the complete Vicidial web automation functionality including:
 * - Admin login and authentication
 * - Campaigns retrieval
 * - Agents retrieval
 * - Error handling and cleanup
 */

require('dotenv').config();
const jwt = require('jsonwebtoken');

// Import services
const vicidialService = process.env.USE_MOCK_VICIDIAL === 'true' 
  ? require('./services/mockVicidialService')
  : require('./services/vicidialService');

const logger = require('./utils/logger');

class VicidialTester {
  constructor() {
    this.testResults = {};
    this.sessionId = null;
  }

  // Create a test JWT token for authentication
  createTestToken(userType = 'admin') {
    const payload = {
      sessionId: `test-session-${Date.now()}`,
      username: userType === 'admin' ? process.env.VICIDIAL_ADMIN_USER : '8001',
      userType,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 hours
    };
    
    this.sessionId = payload.sessionId;
    return jwt.sign(payload, process.env.JWT_SECRET);
  }

  async runAllTests() {
    console.log('\n🚀 Starting Vicidial Web Automation Tests\n');
    console.log('=' .repeat(60));
    
    const startTime = Date.now();

    try {
      // Test 1: Environment Configuration
      await this.testEnvironmentConfig();

      // Test 2: Admin Login
      if (this.testResults.envConfig?.success) {
        await this.testAdminLogin();
      }

      // Test 3: Get Campaigns
      if (this.testResults.adminLogin?.success) {
        await this.testGetCampaigns();
      }

      // Test 4: Get Agents
      if (this.testResults.adminLogin?.success) {
        await this.testGetAgents();
      }

      // Test 5: Browser Management
      await this.testBrowserManagement();

      // Test 6: Error Handling
      await this.testErrorHandling();

    } catch (error) {
      logger.error('Test suite failed:', error);
      this.testResults.general = {
        success: false,
        error: error.message
      };
    } finally {
      await this.cleanup();
    }

    const endTime = Date.now();
    this.generateReport(endTime - startTime);
  }

  async testEnvironmentConfig() {
console.log('📋 Testing Environment Configuration...');
    
    // Ensure firewall validation is successful first
    console.log('⛽ Validating Firewall Access...');
    
    const sessionId = this.createTestToken('admin');
    try {
      await vicidialService.loginAdmin(sessionId, process.env.VICIDIAL_ADMIN_USER, process.env.VICIDIAL_ADMIN_PASSWORD);
      console.log('   ✓ Firewall validated and admin login available');
    } catch (error) {
      logger.error('Firewall validation or admin login failed:', error);
      this.testResults.envConfig = {
        success: false,
        error: error.message
      };
      return;
    }

    // Proceed with other environment tests
    try {
      const requiredEnvVars = [
        'VICIDIAL_ADMIN_URL',
        'VICIDIAL_AGENT_URL', 
        'VICIDIAL_ADMIN_USER',
        'VICIDIAL_ADMIN_PASSWORD',
        'JWT_SECRET'
      ];

      const missingVars = [];
      const presentVars = [];

      requiredEnvVars.forEach(varName => {
        if (process.env[varName]) {
          presentVars.push(varName);
        } else {
          missingVars.push(varName);
        }
      });

      const isMockMode = process.env.USE_MOCK_VICIDIAL === 'true';

      this.testResults.envConfig = {
        success: missingVars.length === 0,
        presentVars,
        missingVars,
        isMockMode,
        config: {
          adminUrl: process.env.VICIDIAL_ADMIN_URL,
          agentUrl: process.env.VICIDIAL_AGENT_URL,
          adminUser: process.env.VICIDIAL_ADMIN_USER
        }
      };

      console.log(`   ✓ Mock mode: ${isMockMode ? 'ENABLED' : 'DISABLED'}`);
      console.log(`   ✓ Present variables: ${presentVars.length}/${requiredEnvVars.length}`);
      
      if (missingVars.length > 0) {
        console.log(`   ✗ Missing variables: ${missingVars.join(', ')}`);
      }

    } catch (error) {
      logger.error('Environment config test failed:', error);
      this.testResults.envConfig = {
        success: false,
        error: error.message
      };
    }
  }

  async testAdminLogin() {
    console.log('\n🔐 Testing Admin Login...');
    
    try {
      const loginStart = Date.now();
      
      const result = await vicidialService.loginAdmin(
        this.sessionId,
        process.env.VICIDIAL_ADMIN_USER,
        process.env.VICIDIAL_ADMIN_PASSWORD
      );

      const loginTime = Date.now() - loginStart;

      this.testResults.adminLogin = {
        success: true,
        result,
        loginTime,
        sessionId: this.sessionId
      };

      console.log(`   ✓ Login successful in ${loginTime}ms`);
      console.log(`   ✓ Session ID: ${this.sessionId}`);
      console.log(`   ✓ User type: ${result.userType}`);

    } catch (error) {
      logger.error('Admin login test failed:', error);
      this.testResults.adminLogin = {
        success: false,
        error: error.message,
        sessionId: this.sessionId
      };
      console.log(`   ✗ Login failed: ${error.message}`);
    }
  }

  async testGetCampaigns() {
    console.log('\n📋 Testing Campaign Retrieval...');
    
    try {
      const campaignStart = Date.now();
      
      const campaigns = await vicidialService.getCampaigns(this.sessionId);
      const retrievalTime = Date.now() - campaignStart;

      this.testResults.campaigns = {
        success: true,
        count: campaigns.length,
        retrievalTime,
        campaigns: campaigns.slice(0, 5), // Store first 5 for report
        sampleCampaign: campaigns[0] || null
      };

      console.log(`   ✓ Retrieved ${campaigns.length} campaigns in ${retrievalTime}ms`);
      
      if (campaigns.length > 0) {
        console.log(`   ✓ Sample campaign: ${campaigns[0].id} - ${campaigns[0].name}`);
        campaigns.forEach((campaign, index) => {
          if (index < 3) { // Show first 3
            console.log(`     - ${campaign.id}: ${campaign.name} (${campaign.status || campaign.active ? 'Active' : 'Inactive'})`);
          }
        });
        if (campaigns.length > 3) {
          console.log(`     ... and ${campaigns.length - 3} more`);
        }
      }

    } catch (error) {
      logger.error('Campaign retrieval test failed:', error);
      this.testResults.campaigns = {
        success: false,
        error: error.message
      };
      console.log(`   ✗ Campaign retrieval failed: ${error.message}`);
    }
  }

  async testGetAgents() {
    console.log('\n👥 Testing Agent Retrieval...');
    
    try {
      const agentStart = Date.now();
      
      const agents = await vicidialService.getAgents(this.sessionId);
      const retrievalTime = Date.now() - agentStart;

      this.testResults.agents = {
        success: true,
        count: agents.length,
        retrievalTime,
        agents: agents.slice(0, 5), // Store first 5 for report
        sampleAgent: agents[0] || null
      };

      console.log(`   ✓ Retrieved ${agents.length} agents in ${retrievalTime}ms`);
      
      if (agents.length > 0) {
        console.log(`   ✓ Sample agent: ${agents[0].id} - ${agents[0].name}`);
        agents.forEach((agent, index) => {
          if (index < 3) { // Show first 3
            console.log(`     - ${agent.id}: ${agent.name} (${agent.status || (agent.active ? 'Active' : 'Inactive')})`);
          }
        });
        if (agents.length > 3) {
          console.log(`     ... and ${agents.length - 3} more`);
        }
      }

    } catch (error) {
      logger.error('Agent retrieval test failed:', error);
      this.testResults.agents = {
        success: false,
        error: error.message
      };
      console.log(`   ✗ Agent retrieval failed: ${error.message}`);
    }
  }

  async testBrowserManagement() {
    console.log('\n🌐 Testing Browser Management...');
    
    try {
      // Test session info
      if (typeof vicidialService.getSessionInfo === 'function') {
        const sessionInfo = vicidialService.getSessionInfo(this.sessionId);
        
        this.testResults.browserManagement = {
          success: true,
          sessionInfo,
          hasSessionInfo: !!sessionInfo
        };

        console.log(`   ✓ Session info available: ${!!sessionInfo}`);
        if (sessionInfo) {
          console.log(`   ✓ Session type: ${sessionInfo.type}`);
          console.log(`   ✓ Username: ${sessionInfo.username}`);
          console.log(`   ✓ Login time: ${sessionInfo.loginTime}`);
        }
      } else {
        this.testResults.browserManagement = {
          success: true,
          note: 'Session info method not available in mock mode'
        };
        console.log(`   ✓ Mock mode - session info not applicable`);
      }

    } catch (error) {
      logger.error('Browser management test failed:', error);
      this.testResults.browserManagement = {
        success: false,
        error: error.message
      };
      console.log(`   ✗ Browser management test failed: ${error.message}`);
    }
  }

  async testErrorHandling() {
    console.log('\n⚠️  Testing Error Handling...');
    
    try {
      // Test invalid session
      let errorCaught = false;
      try {
        await vicidialService.getCampaigns('invalid-session-id');
      } catch (error) {
        errorCaught = true;
        console.log(`   ✓ Invalid session error caught: ${error.message}`);
      }

      this.testResults.errorHandling = {
        success: errorCaught,
        invalidSessionHandled: errorCaught
      };

      if (!errorCaught) {
        console.log(`   ✗ Invalid session error not properly handled`);
      }

    } catch (error) {
      logger.error('Error handling test failed:', error);
      this.testResults.errorHandling = {
        success: false,
        error: error.message
      };
      console.log(`   ✗ Error handling test failed: ${error.message}`);
    }
  }

  async cleanup() {
    console.log('\n🧹 Cleaning up...');
    
    try {
      if (typeof vicidialService.cleanup === 'function') {
        await vicidialService.cleanup();
        console.log('   ✓ Service cleanup completed');
      }

      if (typeof vicidialService.closeBrowser === 'function' && this.sessionId) {
        await vicidialService.closeBrowser(this.sessionId);
        console.log('   ✓ Browser session closed');
      }

    } catch (error) {
      logger.error('Cleanup failed:', error);
      console.log(`   ✗ Cleanup failed: ${error.message}`);
    }
  }

  generateReport(totalTime) {
    console.log('\n' + '=' .repeat(60));
    console.log('📊 TEST RESULTS SUMMARY');
    console.log('=' .repeat(60));

    const tests = [
      { name: 'Environment Config', key: 'envConfig' },
      { name: 'Admin Login', key: 'adminLogin' },
      { name: 'Campaign Retrieval', key: 'campaigns' },
      { name: 'Agent Retrieval', key: 'agents' },
      { name: 'Browser Management', key: 'browserManagement' },
      { name: 'Error Handling', key: 'errorHandling' }
    ];

    let passedTests = 0;
    let totalTests = tests.length;

    tests.forEach(test => {
      const result = this.testResults[test.key];
      const status = result?.success ? '✅ PASS' : '❌ FAIL';
      const details = result?.success ? '' : ` (${result?.error || 'Unknown error'})`;
      
      console.log(`${test.name.padEnd(20)} : ${status}${details}`);
      
      if (result?.success) passedTests++;
    });

    console.log('\n' + '-' .repeat(60));
    console.log(`Total Tests: ${totalTests}`);
    console.log(`Passed: ${passedTests}`);
    console.log(`Failed: ${totalTests - passedTests}`);
    console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);
    console.log(`Total Time: ${totalTime}ms`);

    // Detailed Results
    console.log('\n📋 DETAILED RESULTS:');
    console.log('-' .repeat(60));

    if (this.testResults.envConfig) {
      console.log(`Environment: ${this.testResults.envConfig.isMockMode ? 'Mock Mode' : 'Live Mode'}`);
    }

    if (this.testResults.campaigns?.success) {
      console.log(`Campaigns Found: ${this.testResults.campaigns.count}`);
      console.log(`Campaign Retrieval Time: ${this.testResults.campaigns.retrievalTime}ms`);
    }

    if (this.testResults.agents?.success) {
      console.log(`Agents Found: ${this.testResults.agents.count}`);
      console.log(`Agent Retrieval Time: ${this.testResults.agents.retrievalTime}ms`);
    }

    if (this.testResults.adminLogin?.success) {
      console.log(`Login Time: ${this.testResults.adminLogin.loginTime}ms`);
    }

    // Recommendations
    console.log('\n💡 RECOMMENDATIONS:');
    console.log('-' .repeat(60));

    if (this.testResults.envConfig?.isMockMode) {
      console.log('• You are running in mock mode - switch to live mode to test actual Vicidial');
    }

    if (!this.testResults.adminLogin?.success) {
      console.log('• Check your Vicidial admin credentials and URL configuration');
    }

    if (this.testResults.campaigns?.count === 0) {
      console.log('• No campaigns found - verify your Vicidial setup has campaigns configured');
    }

    if (this.testResults.agents?.count === 0) {
      console.log('• No agents found - verify your Vicidial setup has agents/users configured');
    }

    const overallSuccess = passedTests === totalTests;
    console.log(`\n🎯 OVERALL RESULT: ${overallSuccess ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}`);
    console.log('=' .repeat(60));

    return overallSuccess;
  }
}

// Main execution
async function main() {
  const tester = new VicidialTester();
  
  try {
    const success = await tester.runAllTests();
    process.exit(success ? 0 : 1);
  } catch (error) {
    console.error('Test execution failed:', error);
    process.exit(1);
  }
}

// Handle process signals
process.on('SIGINT', async () => {
  console.log('\n🛑 Test interrupted by user');
  if (typeof vicidialService.cleanup === 'function') {
    await vicidialService.cleanup();
  }
  process.exit(1);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Test terminated');
  if (typeof vicidialService.cleanup === 'function') {
    await vicidialService.cleanup();
  }
  process.exit(1);
});

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = VicidialTester;
