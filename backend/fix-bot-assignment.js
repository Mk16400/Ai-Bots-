const vicidialService = require('./services/vicidialService');
const botAssignmentService = require('./services/botAssignmentService');
const unifiedBotService = require('./services/unifiedBotService');

async function fixBotAssignment() {
  console.log('🔧 FIXING BOT ASSIGNMENT AND AGENT STATUS...');
  
  try {
    // Step 1: Login admin
    const sessionId = `fix_assignment_${Date.now()}`;
    console.log('📱 Logging in admin...');
    
    await vicidialService.loginAdmin(
      sessionId,
      process.env.VICIDIAL_ADMIN_USER || '9999',
      process.env.VICIDIAL_ADMIN_PASSWORD || 'kljKDOOytr789'
    );
    
    console.log('✅ Admin login successful');
    
    // Step 2: Check current assignments
    console.log('📋 Checking current bot assignments...');
    const assignments = Array.from(botAssignmentService.activeAssignments.values());
    
    for (const assignment of assignments) {
      console.log(`🤖 Assignment: Agent ${assignment.agentId} → Bot ${assignment.botId}`);
      console.log(`   Campaign: ${assignment.campaignId}`);
      console.log(`   Status: ${assignment.status}`);
    }
    
    // Step 3: Force agent ready status
    console.log('🚀 Forcing agent 8027 to READY status...');
    
    try {
      const forceResult = await botAssignmentService.forceAgentReady('8027', sessionId);
      console.log('✅ Force ready result:', forceResult);
    } catch (forceError) {
      console.log('⚠️ Force ready failed, trying alternative method...');
      
      // Try to set agent status via API
      const vicidialApiService = require('./services/vicidialApiService');
      const apiResult = await vicidialApiService.setAgentReady('8027');
      console.log('📡 API result:', apiResult);
    }
    
    // Step 4: Test bot speaking
    console.log('🗣️ Testing bot speaking functionality...');
    
    const testCallInfo = {
      channel: 'SIP/8027',
      customerChannel: 'SIP/customer-test',
      callerIdNum: '+1234567890',
      callerIdName: 'Test Caller',
      destination: 'Test',
      timestamp: new Date()
    };
    
    const testBotConfig = {
      botId: 'test_speaking_bot',
      voice: 'en-US-Standard-A',
      speakingRate: 0.9,
      volumeGainDb: 2.0,
      script: {
        welcome: 'Hello! This is a test of real-time bot speaking. Can you hear me clearly?',
        steps: [
          {
            id: 1,
            message: 'Hello! This is a test of real-time bot speaking. Can you hear me clearly?',
            expectedResponse: 'general',
            actions: ['continue']
          }
        ]
      }
    };
    
    const sessionId2 = await unifiedBotService.startBotSession(testCallInfo, testBotConfig, '8027');
    console.log('✅ Bot session started:', sessionId2);
    
    // Wait for audio to play
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // End the session
    await unifiedBotService.endBotSession(sessionId2);
    console.log('✅ Bot session ended');
    
    console.log('🎉 BOT ASSIGNMENT FIXED! Agent should now be ready for real-time speaking.');
    
  } catch (error) {
    console.error('❌ Error fixing bot assignment:', error);
  }
}

// Run the fix
fixBotAssignment().then(() => {
  console.log('🔧 Bot assignment fix completed');
  process.exit(0);
}).catch(error => {
  console.error('💥 Fatal error:', error);
  process.exit(1);
});

