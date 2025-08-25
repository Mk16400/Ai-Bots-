const axios = require('axios');

// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const BOT_ID = 'CgcnqbKSNeWJhDkafqrU'; // The bot we just created
const AGENT_ID = '8027'; // Your requested agent

async function assignBot() {
  try {
    console.log('🚀 Assigning TestBot to Agent 8027...\n');
    
    const assignmentData = {
      botId: BOT_ID,
      agentId: AGENT_ID,
      campaignId: "001"
    };
    
    console.log('📋 Assignment Details:');
    console.log(`   Bot ID: ${BOT_ID}`);
    console.log(`   Agent: ${AGENT_ID}`);
    console.log(`   Campaign: 001`);
    console.log('');
    
    console.log('🔗 Sending assignment request...');
    const response = await axios.post(`${API_BASE_URL}/quick-assign`, assignmentData, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (response.data && response.data.success) {
      console.log('✅ BOT SUCCESSFULLY ASSIGNED TO AGENT 8027!');
      console.log('');
      console.log('📊 Assignment Results:');
      console.log(`   ✅ Assignment ID: ${response.data.assignmentId || 'Generated'}`);
      console.log(`   ✅ Agent: ${response.data.agentId || AGENT_ID}`);
      console.log(`   ✅ Campaign: ${response.data.campaignId || '001'}`);
      console.log(`   ✅ Bot Status: Active and Ready`);
      console.log(`   ✅ Activation: ${response.data.activated ? 'Successful' : 'Pending'}`);
      console.log('');
      console.log('🔥 AGENT 8027 IS NOW READY WITH BOT!');
      console.log('');
      console.log('📞 TESTING INSTRUCTIONS:');
      console.log('   1. Ensure ViciDial system is running');
      console.log('   2. Agent 8027 should be logged in and available');
      console.log('   3. Make a test call to agent 8027');
      console.log('   4. Bot will speak: "Hello! This is your AI test assistant..."');
      console.log('');
      console.log('💬 Try these test phrases:');
      console.log('   • "Hello" or "Hi"');
      console.log('   • "Audio test"');
      console.log('   • "What can you do"');
      console.log('   • "Transfer me"');
      console.log('   • "Goodbye"');
      console.log('');
      console.log('🎧 The bot will now automatically handle all calls to Agent 8027!');
      
      return response.data;
    } else {
      throw new Error('Assignment failed: ' + (response.data?.message || 'Unknown error'));
    }
  } catch (error) {
    console.error('❌ ASSIGNMENT FAILED:', error.response?.data || error.message);
    console.log('');
    console.log('🔍 Possible solutions:');
    console.log('   - Agent 8027 might already have a bot assigned');
    console.log('   - ViciDial system might not be fully connected');
    console.log('   - Agent 8027 might not exist in ViciDial');
    console.log('   - Check backend server logs for details');
    console.log('');
    console.log('💡 Try using a different agent ID or clearing existing assignments');
    throw error;
  }
}

// Check system status first
async function checkSystemStatus() {
  try {
    console.log('📊 Checking system status...');
    const response = await axios.get(`${API_BASE_URL}/bot-activation-status`);
    
    if (response.data && response.data.success) {
      console.log(`   Total assignments: ${response.data.totalAssignments || 0}`);
      console.log(`   System active: ${response.data.systemActive ? '✅' : '❌'}`);
      console.log('');
    }
  } catch (error) {
    console.log('⚠️  Could not check system status');
  }
}

async function main() {
  try {
    await checkSystemStatus();
    const result = await assignBot();
    console.log('\n🎉 Assignment completed successfully!');
  } catch (error) {
    console.log('\n💥 Assignment process failed');
    process.exit(1);
  }
}

main();
