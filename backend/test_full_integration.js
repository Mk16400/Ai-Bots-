#!/usr/bin/env node

/**
 * Full Stack Integration Test
 * 
 * Tests the complete integration between backend automation and API endpoints
 * that the frontend uses to fetch campaigns and agents data.
 */

require('dotenv').config();
const axios = require('axios');
const jwt = require('jsonwebtoken');
const logger = require('./utils/logger');

class FullStackIntegrationTester {
  constructor() {
    this.baseURL = 'http://localhost:5000';
    this.testResults = {};
    this.authToken = null;
  }

  // Create a test JWT token
  createTestToken(userType = 'admin') {
    const payload = {
      sessionId: `integration-test-${Date.now()}`,
      username: userType === 'admin' ? process.env.VICIDIAL_ADMIN_USER : '8001',
      userType,
      vicidialSessionId: `vicidial-${Date.now()}`,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 hours
    };
    
    return jwt.sign(payload, process.env.JWT_SECRET);
  }

  async runAllTests() {
    console.log('\n🚀 Starting Full Stack Integration Tests\n');
    console.log('=' .repeat(60));
    
    const startTime = Date.now();

    try {
      // Test 1: Server Health Check
      await this.testServerHealth();

      // Test 2: Authentication Setup
      if (this.testResults.serverHealth?.success) {
        await this.testAuthSetup();
      }

      // Test 3: Vicidial Campaigns API
      if (this.testResults.authSetup?.success) {
        await this.testVicidialCampaignsAPI();
      }

      // Test 4: Vicidial Agents API
      if (this.testResults.authSetup?.success) {
        await this.testVicidialAgentsAPI();
      }

      // Test 5: Vicidial Users API
      if (this.testResults.authSetup?.success) {
        await this.testVicidialUsersAPI();
      }

      // Test 6: Frontend Integration
      await this.testFrontendEndpoints();

    } catch (error) {
      logger.error('Integration test suite failed:', error);
      this.testResults.general = {
        success: false,
        error: error.message
      };
    }

    const endTime = Date.now();
    this.generateReport(endTime - startTime);
  }

  async testServerHealth() {
    console.log('🏥 Testing Server Health...');
    
    try {
      const response = await axios.get(`${this.baseURL}/api/health`, {
        timeout: 5000
      });
      
      this.testResults.serverHealth = {
        success: response.status === 200,
        status: response.status,
        data: response.data
      };
      
      console.log(`   ✓ Server is running on port 5000`);
      console.log(`   ✓ Health check status: ${response.status}`);
      
    } catch (error) {
      console.log(`   ✗ Server health check failed: ${error.message}`);
      this.testResults.serverHealth = {
        success: false,
        error: error.message
      };
    }
  }

  async testAuthSetup() {
    console.log('\n🔐 Testing Authentication Setup...');
    
    try {
      // Create a test token
      this.authToken = this.createTestToken('admin');
      
      this.testResults.authSetup = {
        success: true,
        tokenCreated: !!this.authToken,
        tokenLength: this.authToken.length
      };
      
      console.log(`   ✓ JWT token created successfully`);
      console.log(`   ✓ Token length: ${this.authToken.length} characters`);
      
    } catch (error) {
      console.log(`   ✗ Authentication setup failed: ${error.message}`);
      this.testResults.authSetup = {
        success: false,
        error: error.message
      };
    }
  }

  async testVicidialCampaignsAPI() {
    console.log('\n📋 Testing Vicidial Campaigns API...');
    
    try {
      const startTime = Date.now();
      
      const response = await axios.get(`${this.baseURL}/api/vicidial/campaigns`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
      
      const responseTime = Date.now() - startTime;
      const campaigns = response.data.campaigns || [];
      
      this.testResults.campaignsAPI = {
        success: response.status === 200,
        status: response.status,
        campaignsCount: campaigns.length,
        responseTime,
        campaigns: campaigns.slice(0, 3), // Store first 3 for report
        sampleCampaign: campaigns[0] || null
      };
      
      console.log(`   ✓ API responded with status: ${response.status}`);
      console.log(`   ✓ Retrieved ${campaigns.length} campaigns in ${responseTime}ms`);
      
      if (campaigns.length > 0) {
        console.log(`   ✓ Sample campaign: ${campaigns[0].id} - ${campaigns[0].name}`);
        campaigns.slice(0, 3).forEach((campaign, index) => {
          console.log(`     - ${campaign.id}: ${campaign.name} (${campaign.status})`);
        });
      }
      
    } catch (error) {
      console.log(`   ✗ Campaigns API test failed: ${error.message}`);
      this.testResults.campaignsAPI = {
        success: false,
        error: error.message,
        status: error.response?.status || 'No response'
      };
    }
  }

  async testVicidialAgentsAPI() {
    console.log('\n👥 Testing Vicidial Agents API...');
    
    try {
      const startTime = Date.now();
      
      const response = await axios.get(`${this.baseURL}/api/vicidial/agents`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
      
      const responseTime = Date.now() - startTime;
      const agents = response.data.agents || [];
      
      this.testResults.agentsAPI = {
        success: response.status === 200,
        status: response.status,
        agentsCount: agents.length,
        responseTime,
        agents: agents.slice(0, 3), // Store first 3 for report
        sampleAgent: agents[0] || null
      };
      
      console.log(`   ✓ API responded with status: ${response.status}`);
      console.log(`   ✓ Retrieved ${agents.length} agents in ${responseTime}ms`);
      
      if (agents.length > 0) {
        console.log(`   ✓ Sample agent: ${agents[0].id} - ${agents[0].name}`);
        agents.slice(0, 3).forEach((agent, index) => {
          console.log(`     - ${agent.id}: ${agent.name} (${agent.group})`);
        });
      } else {
        console.log(`   ℹ No agents configured in the system`);
      }
      
    } catch (error) {
      console.log(`   ✗ Agents API test failed: ${error.message}`);
      this.testResults.agentsAPI = {
        success: false,
        error: error.message,
        status: error.response?.status || 'No response'
      };
    }
  }

  async testVicidialUsersAPI() {
    console.log('\n👤 Testing Vicidial Users API...');
    
    try {
      const startTime = Date.now();
      
      const response = await axios.get(`${this.baseURL}/api/vicidial/users`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
      
      const responseTime = Date.now() - startTime;
      const data = response.data;
      const users = data.users || [];
      
      this.testResults.usersAPI = {
        success: response.status === 200,
        status: response.status,
        usersCount: data.totalUsers || users.length,
        adminUsers: data.adminUsers || 0,
        agentUsers: data.agentUsers || 0,
        responseTime,
        users: users.slice(0, 5), // Store first 5 for report
        sampleUser: users[0] || null
      };
      
      console.log(`   ✓ API responded with status: ${response.status}`);
      console.log(`   ✓ Retrieved ${users.length} users in ${responseTime}ms`);
      console.log(`   ✓ Total: ${data.totalUsers}, Admins: ${data.adminUsers}, Agents: ${data.agentUsers}`);
      
      if (users.length > 0) {
        console.log(`   ✓ Sample user: ${users[0].id} - ${users[0].fullName || users[0].name}`);
        users.slice(0, 3).forEach((user, index) => {
          const userType = user.isAdmin ? 'Admin' : 'Agent';
          console.log(`     - ${user.id}: ${user.fullName || user.name} (${userType}, Level ${user.level})`);
        });
        if (users.length > 3) {
          console.log(`     ... and ${users.length - 3} more users`);
        }
      } else {
        console.log(`   ℹ No users found in the system`);
      }
      
    } catch (error) {
      console.log(`   ✗ Users API test failed: ${error.message}`);
      this.testResults.usersAPI = {
        success: false,
        error: error.message,
        status: error.response?.status || 'No response'
      };
    }
  }

  async testFrontendEndpoints() {
    console.log('\n🌐 Testing Frontend Integration Endpoints...');
    
    try {
      // Test CORS headers
      const corsResponse = await axios.options(`${this.baseURL}/api/vicidial/campaigns`, {
        headers: {
          'Origin': 'http://localhost:3000',
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'Content-Type,Authorization'
        }
      });
      
      this.testResults.frontend = {
        success: true,
        corsEnabled: corsResponse.headers['access-control-allow-origin'] !== undefined,
        corsOrigin: corsResponse.headers['access-control-allow-origin'],
        corsStatus: corsResponse.status
      };
      
      console.log(`   ✓ CORS preflight check successful`);
      console.log(`   ✓ CORS headers present: ${!!corsResponse.headers['access-control-allow-origin']}`);
      
    } catch (error) {
      console.log(`   ✗ Frontend integration test failed: ${error.message}`);
      this.testResults.frontend = {
        success: false,
        error: error.message
      };
    }
  }

  generateReport(totalTime) {
    console.log('\n' + '=' .repeat(60));
    console.log('📊 INTEGRATION TEST RESULTS SUMMARY');
    console.log('=' .repeat(60));

    const tests = [
      { name: 'Server Health', key: 'serverHealth' },
      { name: 'Authentication Setup', key: 'authSetup' },
      { name: 'Campaigns API', key: 'campaignsAPI' },
      { name: 'Agents API', key: 'agentsAPI' },
      { name: 'Users API', key: 'usersAPI' },
      { name: 'Frontend Integration', key: 'frontend' }
    ];

    let passedTests = 0;
    let totalTests = tests.length;

    tests.forEach(test => {
      const result = this.testResults[test.key];
      const status = result?.success ? '✅ PASS' : '❌ FAIL';
      const details = result?.success ? '' : ` (${result?.error || 'Unknown error'})`;
      
      console.log(`${test.name.padEnd(25)} : ${status}${details}`);
      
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

    if (this.testResults.serverHealth) {
      console.log(`Server Status: ${this.testResults.serverHealth.success ? 'Running' : 'Failed'}`);
    }

    if (this.testResults.campaignsAPI?.success) {
      console.log(`Campaigns Found: ${this.testResults.campaignsAPI.campaignsCount}`);
      console.log(`Campaigns API Response Time: ${this.testResults.campaignsAPI.responseTime}ms`);
    }

    if (this.testResults.agentsAPI?.success) {
      console.log(`Agents Found: ${this.testResults.agentsAPI.agentsCount}`);
      console.log(`Agents API Response Time: ${this.testResults.agentsAPI.responseTime}ms`);
    }

    if (this.testResults.usersAPI?.success) {
      console.log(`Users Found: ${this.testResults.usersAPI.usersCount}`);
      console.log(`Admin Users: ${this.testResults.usersAPI.adminUsers}`);
      console.log(`Agent Users: ${this.testResults.usersAPI.agentUsers}`);
      console.log(`Users API Response Time: ${this.testResults.usersAPI.responseTime}ms`);
    }

    // Recommendations
    console.log('\n💡 RECOMMENDATIONS:');
    console.log('-' .repeat(60));

    if (!this.testResults.serverHealth?.success) {
      console.log('• Ensure the backend server is running on port 5000');
    }

    if (this.testResults.campaignsAPI?.campaignsCount === 0) {
      console.log('• No campaigns found - verify Vicidial automation is working');
    }

    if (this.testResults.agentsAPI?.agentsCount === 0) {
      console.log('• No agents found - this may be normal if no agents are configured');
    }

    if (!this.testResults.frontend?.success) {
      console.log('• Check CORS configuration for frontend integration');
    }

    const overallSuccess = passedTests === totalTests;
    console.log(`\n🎯 OVERALL RESULT: ${overallSuccess ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}`);
    console.log('=' .repeat(60));

    return overallSuccess;
  }
}

// Main execution
async function main() {
  const tester = new FullStackIntegrationTester();
  
  try {
    const success = await tester.runAllTests();
    process.exit(success ? 0 : 1);
  } catch (error) {
    console.error('Integration test execution failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = FullStackIntegrationTester;
