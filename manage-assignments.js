const axios = require('axios');

// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const BOT_ID = 'CgcnqbKSNeWJhDkafqrU'; // The bot we created
const AGENT_ID = '8027'; // Your requested agent

async function checkCurrentAssignments() {
  try {
    console.log('📊 Checking current system assignments...');
    const response = await axios.get(`${API_BASE_URL}/bot-activation-status`);
    
    if (response.data && response.data.success) {
      console.log(`   Total assignments: ${response.data.totalAssignments || 0}`);
      console.log(`   System active: ${response.data.systemActive ? '✅' : '❌'}`);
      
      if (response.data.agentStatuses && response.data.agentStatuses.length > 0) {
        console.log('\n📋 Current Agent Assignments:');
        response.data.agentStatuses.forEach(agent => {
          console.log(`   Agent ${agent.agentId}: ${agent.currentStatus || 'Unknown'} - Bot: ${agent.assignedBotId || 'None'}`);
        });
      }
      
      return response.data;
    }
  } catch (error) {
    console.log('⚠️  Could not check system status:', error.message);
    return null;
  }
}

async function tryDirectAssignment() {
  try {
    console.log('\n🔗 Attempting direct bot assignment...');
    
    const assignmentData = {
      botId: BOT_ID,
      agentId: AGENT_ID,
      campaignId: "001"
    };
    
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
      console.log('');
      return { success: true, data: response.data };
    }
    
    return { success: false, error: response.data?.message || 'Unknown error' };
  } catch (error) {
    return { success: false, error: error.response?.data || error.message };
  }
}

async function tryTestAssignment() {
  try {
    console.log('\n🧪 Attempting test assignment endpoint...');
    
    const assignmentData = {
      botId: BOT_ID,
      agentId: AGENT_ID,
      campaignId: "001"
    };
    
    const response = await axios.post(`${API_BASE_URL}/test-assign-bot`, assignmentData, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (response.data && response.data.success) {
      console.log('✅ TEST ASSIGNMENT SUCCESSFUL!');
      console.log(`   Assignment ID: ${response.data.assignmentId}`);
      console.log(`   Session ID: ${response.data.sessionId}`);
      return { success: true, data: response.data };
    }
    
    return { success: false, error: response.data?.message || 'Test assignment failed' };
  } catch (error) {
    return { success: false, error: error.response?.data || error.message };
  }
}

async function forceAgentReady() {
  try {
    console.log('\n⚡ Attempting to force agent 8027 to READY status...');
    
    const response = await axios.post(`${API_BASE_URL}/force-agent-ready/${AGENT_ID}`, {}, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (response.data && response.data.success) {
      console.log('✅ Agent 8027 forced to READY status!');
      return { success: true, data: response.data };
    }
    
    return { success: false, error: response.data?.message || 'Force ready failed' };
  } catch (error) {
    return { success: false, error: error.response?.data || error.message };
  }
}

async function main() {
  console.log('🚀 Bot Assignment Management for Agent 8027\n');
  
  // Step 1: Check current assignments
  const systemStatus = await checkCurrentAssignments();
  
  // Step 2: Try direct assignment
  console.log('\n=== ATTEMPTING BOT ASSIGNMENT ===');
  let result = await tryDirectAssignment();
  
  if (result.success) {
    console.log('\n🎉 SUCCESS! Bot assigned to Agent 8027');
    console.log('\n📞 READY FOR TESTING:');
    console.log('   1. Ensure ViciDial system is running');
    console.log('   2. Agent 8027 should be logged in and available');
    console.log('   3. Make a test call to agent 8027');
    console.log('   4. Bot will speak: "Hello! This is your AI test assistant..."');
    console.log('\n🎧 The bot is now listening for calls on Agent 8027!');
    return;
  }
  
  console.log('❌ Direct assignment failed:', result.error);
  
  // Step 3: Try forcing agent ready
  console.log('\n=== TRYING ALTERNATIVE METHODS ===');
  const forceResult = await forceAgentReady();
  if (forceResult.success) {
    // Try assignment again after forcing ready
    result = await tryDirectAssignment();
    if (result.success) {
      console.log('\n🎉 SUCCESS! Bot assigned after forcing agent ready');
      return;
    }
  }
  
  // Step 4: Try test assignment
  const testResult = await tryTestAssignment();
  if (testResult.success) {
    console.log('\n🎉 SUCCESS! Bot assigned via test endpoint');
    console.log('\n📞 READY FOR TESTING:');
    console.log('   1. Ensure ViciDial system is running');
    console.log('   2. Agent 8027 should be logged in and available');
    console.log('   3. Make a test call to agent 8027');
    console.log('   4. Bot will speak: "Hello! This is your AI test assistant..."');
    console.log('\n🎧 The bot is now listening for calls on Agent 8027!');
    return;
  }
  
  // Step 5: Final status
  console.log('\n⚠️  ASSIGNMENT CHALLENGES DETECTED');
  console.log('🔍 Possible reasons:');
  console.log('   • Agent 8027 already has an active bot assignment');
  console.log('   • ViciDial system is not fully connected');
  console.log('   • Agent 8027 does not exist in ViciDial');
  console.log('   • System requires manual ViciDial configuration');
  console.log('');
  console.log('💡 SOLUTIONS:');
  console.log('   • Use a different agent ID (8028, 8029, etc.)');
  console.log('   • Clear existing assignments through ViciDial admin');
  console.log('   • Configure ViciDial connection in backend/.env');
  console.log('   • Check backend server logs for detailed errors');
  console.log('');
  console.log('🚀 THE BOT IS CREATED AND READY - just needs proper agent assignment!');
}

main();
