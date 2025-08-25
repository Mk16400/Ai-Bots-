const axios = require('axios');

const SERVICE_URL = 'http://localhost:3001/api';

async function testService() {
  console.log('🧪 Testing Bot Assignment Service...\n');
  
  try {
    // Test 1: Health check
    console.log('1️⃣ Testing health check...');
    const healthResponse = await axios.get(`${SERVICE_URL}/health`);
    console.log('✅ Health check passed:', healthResponse.data.message);
    console.log(`   Timestamp: ${healthResponse.data.timestamp}\n`);
    
    // Test 2: Create and assign bot for different agents
    const testAgents = ['8027', '8028', '8029'];
    
    for (const agentId of testAgents) {
      console.log(`2️⃣ Testing bot creation and assignment for agent ${agentId}...`);
      
      try {
        const createResponse = await axios.post(`${SERVICE_URL}/bot/create-and-assign`, {
          agentId: agentId,
          campaign: '001',
          botConfig: {
            name: `Test Bot for Agent ${agentId}`,
            description: `Testing bot for agent ${agentId}`,
            script: `Hello! This is a test bot for agent ${agentId}. How can I help you?`
          }
        });
        
        if (createResponse.data.success) {
          console.log(`✅ Bot successfully created and assigned to agent ${agentId}`);
          console.log(`   Bot ID: ${createResponse.data.botId}`);
          console.log(`   Vicidial Session: ${createResponse.data.vicidialSessionId}`);
          console.log(`   Status: ${createResponse.data.status}\n`);
          
          // Test 3: Get bot status
          console.log(`3️⃣ Testing status check for bot ${createResponse.data.botId}...`);
          const statusResponse = await axios.get(`${SERVICE_URL}/bot/${createResponse.data.botId}/status`);
          
          if (statusResponse.data.success) {
            console.log('✅ Status check passed');
            console.log(`   Auto-dialing active: ${statusResponse.data.autoDialingActive}`);
            console.log(`   Active calls: ${statusResponse.data.activeCallsCount}`);
            console.log(`   Total calls handled: ${statusResponse.data.totalCallsHandled}\n`);
          } else {
            console.log('❌ Status check failed:', statusResponse.data.error);
          }
          
          // Test 4: Stop bot
          console.log(`4️⃣ Testing bot stop for bot ${createResponse.data.botId}...`);
          const stopResponse = await axios.post(`${SERVICE_URL}/bot/${createResponse.data.botId}/stop`);
          
          if (stopResponse.data.success) {
            console.log('✅ Bot stopped successfully\n');
          } else {
            console.log('❌ Bot stop failed:', stopResponse.data.error);
          }
          
        } else {
          console.log(`❌ Bot creation failed for agent ${agentId}:`, createResponse.data.error);
          console.log(`   Failed at step: ${createResponse.data.step}\n`);
        }
        
      } catch (error) {
        console.log(`❌ Error testing agent ${agentId}:`, error.response?.data?.error || error.message);
        console.log(`   Status: ${error.response?.status}\n`);
      }
      
      // Wait a moment between tests
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    console.log('🎉 Service testing completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.log('💡 Make sure the bot assignment service is running on port 3001');
    }
  }
}

// Run the test
testService().catch(console.error);
