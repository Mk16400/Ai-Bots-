const axios = require('axios');

// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const TEST_CREDENTIALS = {
  admin: {
    username: '9999',
    password: 'kljKDOOytr789',
    userType: 'admin'
  }
};

async function loginAdmin() {
  try {
    console.log('🔐 Logging in as admin...');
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

async function createTestBot(adminToken) {
  try {
    console.log('\n🤖 Creating test bot...');
    
    const botData = {
      name: 'Test Auto-Dialing Bot',
      description: 'Bot for testing auto-dialing functionality',
      voice: 'en-US-Standard-A',
      script: 'Hello! Welcome to our service. How can I help you today?',
      intents: [
        {
          name: 'greeting',
          keywords: ['hello', 'hi', 'hey'],
          response: 'Hello! How can I assist you?',
          action: 'continue'
        },
        {
          name: 'goodbye',
          keywords: ['bye', 'goodbye', 'thanks'],
          response: 'Thank you for calling. Have a great day!',
          action: 'end_call'
        }
      ],
      callActions: {
        onWelcome: 'continue',
        onNoResponse: 'repeat',
        onUnknownInput: 'clarify',
        maxRetries: 3
      }
    };
    
    const response = await axios.post(
      `${API_BASE_URL}/bots`,
      botData,
      {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    if (response.data.success) {
      console.log('✅ Test bot created successfully');
      console.log(`   Bot ID: ${response.data.bot.id}`);
      return response.data.bot.id;
    } else {
      console.log('❌ Bot creation failed');
      return null;
    }
  } catch (error) {
    console.error('❌ Bot creation error:', error.response?.data?.message || error.message);
    return null;
  }
}

async function assignBotToAgent(adminToken, botId, agentId, campaign = '001') {
  try {
    console.log(`\n👤 Assigning bot ${botId} to agent ${agentId}...`);
    
    const response = await axios.post(
      `${API_BASE_URL}/bots/${botId}/assign-agent`,
      {
        agentId,
        campaign
      },
      {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    if (response.data.success) {
      console.log('✅ Bot assigned to agent successfully');
      console.log(`   Agent ID: ${response.data.agentId}`);
      console.log(`   Campaign: ${response.data.campaign}`);
      return true;
    } else {
      console.log('❌ Bot assignment failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Bot assignment error:', error.response?.data?.message || error.message);
    return false;
  }
}

async function startBotDialing(adminToken, botId) {
  try {
    console.log(`\n🎯 Starting bot ${botId} with auto-dialing...`);
    
    const response = await axios.post(
      `${API_BASE_URL}/bots/${botId}/start-dialing`,
      {},
      {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    if (response.data.success) {
      console.log('✅ Bot started with auto-dialing successfully');
      console.log(`   Status: ${response.data.status}`);
      console.log(`   Agent ID: ${response.data.agentId}`);
      console.log(`   Vicidial Session ID: ${response.data.vicidialSessionId}`);
      return true;
    } else {
      console.log('❌ Bot start failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Bot start error:', error.response?.data?.message || error.message);
    return false;
  }
}

async function checkBotDialingStatus(adminToken, botId) {
  try {
    console.log(`\n📊 Checking dialing status for bot ${botId}...`);
    
    const response = await axios.get(
      `${API_BASE_URL}/bots/${botId}/dialing-status`,
      {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      }
    );
    
    if (response.data.success) {
      console.log('✅ Bot status retrieved successfully');
      console.log(`   Status: ${response.data.status}`);
      console.log(`   Agent ID: ${response.data.agentId}`);
      console.log(`   Vicidial Session ID: ${response.data.vicidialSessionId}`);
      console.log(`   Auto-dialing Active: ${response.data.autoDialingActive}`);
      console.log(`   Active Calls: ${response.data.activeCallsCount}`);
      console.log(`   Total Calls Handled: ${response.data.totalCallsHandled}`);
      console.log(`   Total Dial Attempts: ${response.data.totalDialAttempts}`);
      console.log(`   Start Time: ${response.data.startTime}`);
      if (response.data.lastDialAttempt) {
        console.log(`   Last Dial Attempt: ${response.data.lastDialAttempt}`);
      }
      return response.data;
    } else {
      console.log('❌ Status check failed');
      return null;
    }
  } catch (error) {
    console.error('❌ Status check error:', error.response?.data?.message || error.message);
    return null;
  }
}

async function stopBot(adminToken, botId) {
  try {
    console.log(`\n⏹️  Stopping bot ${botId}...`);
    
    const response = await axios.post(
      `${API_BASE_URL}/bots/${botId}/stop`,
      {},
      {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    if (response.data.success) {
      console.log('✅ Bot stopped successfully');
      return true;
    } else {
      console.log('❌ Bot stop failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Bot stop error:', error.response?.data?.message || error.message);
    return false;
  }
}

async function runBotAssignmentTest() {
  console.log('🚀 Starting Bot Assignment and Auto-Dialing Test\n');
  console.log('Test scenario:');
  console.log('1. Login as admin');
  console.log('2. Create a test bot');
  console.log('3. Assign bot to agent 8027 (campaign 001)');
  console.log('4. Start bot with auto-dialing');
  console.log('5. Monitor dialing status');
  console.log('6. Stop bot');
  console.log('─'.repeat(50));
  
  // Step 1: Login as admin
  const adminToken = await loginAdmin();
  if (!adminToken) {
    console.log('\n❌ Test failed: Could not login as admin');
    return;
  }
  
  // Step 2: Create test bot
  const botId = await createTestBot(adminToken);
  if (!botId) {
    console.log('\n❌ Test failed: Could not create test bot');
    return;
  }
  
  // Step 3: Assign bot to agent
  const agentId = '8027';
  const campaign = '001';
  const assigned = await assignBotToAgent(adminToken, botId, agentId, campaign);
  if (!assigned) {
    console.log('\n❌ Test failed: Could not assign bot to agent');
    return;
  }
  
  // Step 4: Start bot with auto-dialing
  const started = await startBotDialing(adminToken, botId);
  if (!started) {
    console.log('\n❌ Test failed: Could not start bot with auto-dialing');
    return;
  }
  
  // Step 5: Monitor status for a while
  console.log('\n⏱️  Monitoring bot status for 30 seconds...');
  for (let i = 0; i < 6; i++) {
    await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
    await checkBotDialingStatus(adminToken, botId);
  }
  
  // Step 6: Stop bot
  await stopBot(adminToken, botId);
  
  console.log('\n✨ Bot Assignment and Auto-Dialing Test completed!');
}

// Handle command line arguments
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`
Usage: node test_bot_assignment.js [options]

Options:
  --help, -h    Show this help message
  
Test Description:
  This script tests the bot assignment and auto-dialing functionality.
  It will:
  1. Login as admin
  2. Create a test bot
  3. Assign the bot to agent 8027 (campaign 001)
  4. Start the bot with auto-dialing
  5. Monitor the bot's dialing status
  6. Stop the bot
  
  The test uses the same agent credentials as the previous tests:
  - Agent: 8027
  - Campaign: 001
  - Password: hello123 (from environment)
`);
  process.exit(0);
}

// Run the test
if (require.main === module) {
  runBotAssignmentTest().catch(console.error);
}

module.exports = {
  loginAdmin,
  createTestBot,
  assignBotToAgent,
  startBotDialing,
  checkBotDialingStatus,
  stopBot,
  runBotAssignmentTest
};
