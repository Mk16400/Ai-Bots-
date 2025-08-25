const axios = require('axios');
const logger = require('./utils/logger');

// Configuration
const API_BASE_URL = process.env.API_BASE_URL || 'http://127.0.0.1:3000';
const ADMIN_USERNAME = process.env.VICIDIAL_ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.VICIDIAL_ADMIN_PASSWORD || 'admin123';

async function getAdminToken() {
  try {
    const response = await axios.post(`${API_BASE_URL}/api/auth/login`, {
      username: ADMIN_USERNAME,
      password: ADMIN_PASSWORD
    });
    
    if (response.data.success && response.data.token) {
      return response.data.token;
    } else {
      throw new Error('Failed to get admin token');
    }
  } catch (error) {
    console.error('❌ Failed to get admin token:', error.response?.data || error.message);
    throw error;
  }
}

async function testCompleteBotAssignment() {
  console.log('🧪 Testing Complete Bot Assignment Flow...\n');
  
  try {
    // Step 1: Get admin token
    console.log('1️⃣ Getting admin token...');
    const adminToken = await getAdminToken();
    console.log('✅ Admin token obtained\n');
    
    // Step 2: Get available bots
    console.log('2️⃣ Getting available bots...');
    const botsResponse = await axios.get(`${API_BASE_URL}/api/bots`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    
    if (!botsResponse.data.success || !botsResponse.data.bots.length) {
      console.log('❌ No bots available for testing');
      return;
    }
    
    const testBot = botsResponse.data.bots[0];
    console.log(`✅ Found bot: ${testBot.id} (${testBot.name})\n`);
    
    // Step 3: Test agent assignment (this should trigger the API call)
    console.log('3️⃣ Testing bot assignment to agent 8027...');
    console.log(`   📞 Assigning bot ${testBot.id} to agent 8027...`);
    
    const assignResponse = await axios.post(
      `${API_BASE_URL}/api/bots/${testBot.id}/assign-agent`,
      {
        agentId: '8027',
        campaign: '001'
      },
      {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    console.log('   📋 Assignment response:', assignResponse.data);
    
    if (assignResponse.data.success) {
      console.log('✅ Bot assignment successful!');
      console.log(`   📝 Bot ID: ${assignResponse.data.assignment.botId}`);
      console.log(`   📝 Agent ID: ${assignResponse.data.assignment.agentId}`);
      console.log(`   📝 Campaign: ${assignResponse.data.assignment.campaign}`);
      console.log(`   📝 Bot Started: ${assignResponse.data.botStarted}`);
      
      // Step 4: Check bot status
      console.log('\n4️⃣ Checking bot status...');
      const statusResponse = await axios.get(`${API_BASE_URL}/api/bots/${testBot.id}`, {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      
      if (statusResponse.data.success) {
        const bot = statusResponse.data.bot;
        console.log('   📋 Bot Status:');
        console.log(`      • Status: ${bot.status}`);
        console.log(`      • Is Active: ${bot.isActive}`);
        console.log(`      • Assigned Agent: ${bot.assignedAgent}`);
        console.log(`      • Campaign: ${bot.campaign}`);
        console.log(`      • Vicidial Session: ${bot.vicidialSessionId || 'None'}`);
      }
      
    } else {
      console.log('❌ Bot assignment failed');
      console.log(`   📝 Error: ${assignResponse.data.message || 'Unknown error'}`);
    }
    
    console.log('\n🎉 Complete bot assignment test finished!');
    console.log('\n📋 Summary:');
    console.log('   • If assignment was successful, the setAgentReady API should have been called');
    console.log('   • Check your backend logs for the API call details');
    console.log('   • The agent should now be in READY state in Vicidial');
    
  } catch (error) {
    console.error('❌ Test failed with error:', error.response?.data || error.message);
    logger.error('Complete bot assignment test failed:', error);
  }
}

// Run the test
testCompleteBotAssignment().then(() => {
  console.log('\n🏁 Test script finished.');
  process.exit(0);
}).catch((error) => {
  console.error('💥 Test script crashed:', error);
  process.exit(1);
}); 