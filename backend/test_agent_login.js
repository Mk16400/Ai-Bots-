const axios = require('axios');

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

async function testAdminLogin() {
  try {
    console.log('Testing admin login...');
    const response = await axios.post(`${API_BASE_URL}/auth/login`, TEST_CREDENTIALS.admin);
    
    if (response.data.success) {
      console.log('✅ Admin login successful');
      return response.data.token;
    } else {
      console.log('❌ Admin login failed');
      return null;
    }
  } catch (error) {
    console.error('❌ Admin login error:', error.response?.data?.message || error.message);
    return null;
  }
}

async function testAgentLogin() {
  try {
    console.log('\nTesting agent login...');
    const response = await axios.post(`${API_BASE_URL}/auth/login`, TEST_CREDENTIALS.agent);
    
    if (response.data.success) {
      console.log('✅ Agent login successful');
      console.log(`   Agent ID: ${response.data.user.username}`);
      console.log(`   Campaign: ${response.data.user.campaignId}`);
      console.log(`   Session ID: ${response.data.user.sessionId}`);
      console.log(`   Vicidial Session ID: ${response.data.user.vicidialSessionId || 'Not found'}`);
      
      if (response.data.warning) {
        console.log(`⚠️  Warning: ${response.data.warning}`);
      }
      
      return response.data.token;
    } else {
      console.log('❌ Agent login failed');
      return null;
    }
  } catch (error) {
    console.error('❌ Agent login error:', error.response?.data?.message || error.message);
    return null;
  }
}

async function testAgentLoginAutomation(adminToken) {
  try {
    console.log('\nTesting agent login automation via API...');
    
    const response = await axios.post(
      `${API_BASE_URL}/vicidial/test-agent-login`,
      {
        agentId: '8027',
        password: 'hello123',
        campaign: '001'
      },
      {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    if (response.data.success) {
      console.log('✅ Agent login automation test successful');
      console.log(`   Agent ID: ${response.data.loginResult.agentId}`);
      console.log(`   Campaign: ${response.data.loginResult.campaignId}`);
      console.log(`   Test Session ID: ${response.data.loginResult.sessionId}`);
      console.log(`   Vicidial Session ID: ${response.data.loginResult.vicidialSessionId || 'Not found'}`);
      
      if (response.data.loginResult.warning) {
        console.log(`⚠️  Warning: ${response.data.loginResult.warning}`);
      }
    } else {
      console.log('❌ Agent login automation test failed');
    }
  } catch (error) {
    console.error('❌ Agent login automation error:', error.response?.data?.message || error.message);
  }
}

async function runTests() {
  console.log('🚀 Starting Vicidial Agent Login Tests\n');
  console.log('Using credentials provided:');
  console.log(`   Link: https://allegientlead.dialerhosting.com:81/validatefirewall.php`);
  console.log(`   Agent: 8027`);
  console.log(`   Campaign: 001`);
  console.log(`   Password: hello123\n`);
  
  // Test admin login first
  const adminToken = await testAdminLogin();
  
  if (adminToken) {
    // Test agent login automation via API
    await testAgentLoginAutomation(adminToken);
  }
  
  // Test direct agent login
  await testAgentLogin();
  
  console.log('\n✨ Tests completed!');
}

// Handle command line arguments
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`
Usage: node test_agent_login.js [options]

Options:
  --help, -h    Show this help message
  
Environment Variables:
  You can also set these environment variables to override defaults:
  - VICIDIAL_AGENT_USER=8027
  - VICIDIAL_AGENT_PASSWORD=hello123
  - VICIDIAL_DEFAULT_CAMPAIGN=001

Test Description:
  This script tests the agent login automation functionality for Vicidial.
  It will:
  1. Test admin login to get authentication token
  2. Use admin token to test agent login automation via API
  3. Test direct agent login through auth endpoint
  
  The script uses the provided credentials:
  - Link: https://allegientlead.dialerhosting.com:81/validatefirewall.php
  - Agent: 8027
  - Campaign: 001
  - Password: hello123
`);
  process.exit(0);
}

// Run the tests
if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = {
  testAdminLogin,
  testAgentLogin,
  testAgentLoginAutomation,
  runTests
};
