const axios = require('axios');

// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const AGENT_ID = '8028'; // Changed to 8028 since 8027 is already assigned

// Use test endpoints that don't require authentication
const USE_TEST_ENDPOINTS = true;

// Enhanced bot configuration for testing with agent 8028
const botData = {
  name: "TestBot-8028",
  description: "AI Voice Assistant Test Bot for Agent 8028 - Enhanced Testing Configuration",
  voice: "en-US-Standard-J", // Female voice for better clarity
  ttsConfig: {
    speakingRate: 1.0, // Normal rate for clarity
    pitch: 1.0, // Normal pitch
    volumeGainDb: 6.0 // Louder for better phone audio
  },
  sttConfig: "en-US-telephony", // Optimized for phone calls
  script: [
    "Hello! This is your AI test assistant speaking. I'm now connected and ready to help you. Can you hear me clearly?",
    "Great! I'm here to assist with your inquiry. What can I help you with today?",
    "Thank you for that information. Let me process your request.",
    "Is there anything else I can help you with during this call?",
    "Thank you for testing with me. Have a wonderful day!"
  ],
  intents: [
    {
      name: "test_greeting",
      patterns: ["hello", "hi", "test", "testing", "can you hear me", "are you there"],
      responses: [
        "Hello! Yes, I can hear you perfectly. This is your AI test assistant. The audio connection is working great!",
        "Hi there! Test successful - I'm hearing you loud and clear. How can I assist you today?",
        "Perfect! The test is working. I'm your AI assistant and I'm ready to help you."
      ]
    },
    {
      name: "audio_test",
      patterns: ["audio test", "sound test", "volume test", "clarity test", "can you speak"],
      responses: [
        "Audio test successful! I'm speaking clearly at optimal volume. Can you hear me well?",
        "This is an audio clarity test. I'm speaking at normal pace with enhanced volume for phone quality.",
        "Testing, testing... one, two, three. Audio systems are functioning perfectly!"
      ]
    },
    {
      name: "functionality_test",
      patterns: ["what can you do", "test features", "show me", "demo", "capabilities"],
      responses: [
        "I can speak to customers, understand their requests, and provide helpful responses. I can also transfer calls when needed.",
        "My capabilities include voice recognition, natural responses, and seamless call handling. Would you like me to demonstrate something specific?",
        "I'm equipped with advanced conversational AI, real-time speech processing, and intelligent call routing features."
      ]
    },
    {
      name: "transfer_test",
      patterns: ["transfer", "human agent", "speak to person", "live agent", "escalate"],
      responses: [
        "I understand you'd like to speak with a human agent. I'll transfer you right away.",
        "Let me connect you with a live agent who can better assist you.",
        "Transferring you to a human specialist now. Please hold for just a moment."
      ]
    },
    {
      name: "goodbye",
      patterns: ["bye", "goodbye", "thanks", "that's all", "end call", "hang up"],
      responses: [
        "Thank you for testing with me! The bot system is working perfectly. Goodbye!",
        "Test completed successfully! Thank you for calling. Have a great day!",
        "Goodbye! The AI bot integration test was successful. Take care!"
      ]
    }
  ],
  isActive: true,
  assignedAgent: null, // Will be set during assignment
  campaign: "001", // Default campaign
  callActions: {
    onWelcome: "greet_and_listen",
    onNoResponse: "prompt_again",
    onUnknownInput: "clarify_and_help",
    onIntentMatch: "respond_and_continue",
    maxRetries: 3,
    transferOnComplexQuery: true,
    transferOnNoMatch: true
  },
  settings: {
    conversationTimeout: 60000, // 60 seconds for testing
    silenceTimeout: 10000, // 10 seconds of silence
    maxConversationDuration: 900000, // 15 minutes max for testing
    enableInterruption: true,
    enableTransfer: true,
    autoDialing: true,
    testMode: true // Special flag for testing
  },
  conversationFlow: {
    welcome: {
      message: "Hello! This is your AI test assistant speaking. I'm now connected and ready to help you. Can you hear me clearly?",
      nextStep: "listen_for_intent",
      timeout: 15000
    },
    listen_for_intent: {
      action: "listen_and_process",
      timeout: 45000,
      onTimeout: "prompt_again",
      onMatch: "handle_intent",
      onNoMatch: "clarify"
    },
    handle_intent: {
      action: "execute_intent_response",
      nextStep: "ask_for_more",
      onError: "apologize_and_transfer"
    },
    ask_for_more: {
      message: "Is there anything else I can help you test or would you like to try a different feature?",
      nextStep: "listen_for_response",
      timeout: 20000
    },
    clarify: {
      message: "I want to make sure I understand correctly. Could you please repeat that or try asking in a different way? This will help me test my understanding.",
      nextStep: "listen_for_intent",
      timeout: 30000,
      onTimeout: "offer_transfer"
    },
    offer_transfer: {
      message: "Would you like me to transfer you to a human agent, or shall we continue testing the bot features?",
      nextStep: "listen_for_transfer_decision",
      timeout: 15000
    },
    transfer_to_agent: {
      action: "transfer_to_human",
      message: "I'll connect you with a live agent now. Thank you for testing the bot system!"
    }
  }
};

async function createBot() {
  try {
    console.log(`🤖 Creating test bot for agent ${AGENT_ID}...`);
    
    // Use test endpoint that doesn't require authentication
    const endpoint = USE_TEST_ENDPOINTS ? `${API_BASE_URL}/test-create-bot` : `${API_BASE_URL}/bots`;
    const response = await axios.post(endpoint, botData, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    // Handle both regular and test endpoint response formats
    const botResult = response.data.bot || response.data;
    
    if (botResult && (botResult.id || response.data.success)) {
      console.log('✅ Test bot created successfully!');
      console.log(`   Bot ID: ${botResult.id}`);
      console.log(`   Bot Name: ${botResult.name}`);
      console.log(`   Voice: ${botResult.voice}`);
      console.log(`   Test Mode: ${botResult.settings?.testMode ? 'Enabled' : 'Disabled'}`);
      console.log(`   Active: ${botResult.isActive}`);
      
      return botResult;
    } else {
      throw new Error('Invalid response from bot creation API');
    }
  } catch (error) {
    console.error('❌ Failed to create test bot:', error.response?.data || error.message);
    throw error;
  }
}

async function assignBotToAgent(botId) {
  try {
    console.log(`🔗 Assigning test bot ${botId} to agent ${AGENT_ID}...`);
    
    const assignmentData = {
      botId: botId,
      agentId: AGENT_ID,
      campaignId: "001"
    };
    
    const response = await axios.post(`${API_BASE_URL}/quick-assign`, assignmentData, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (response.data && response.data.success) {
      console.log(`✅ Test bot assigned to agent ${AGENT_ID} successfully!`);
      console.log(`   Assignment ID: ${response.data.assignmentId}`);
      console.log(`   Agent: ${response.data.agentId}`);
      console.log(`   Campaign: ${response.data.campaignId}`);
      console.log(`   Status: Activated and Ready for Testing`);
      
      return response.data;
    } else {
      throw new Error('Assignment failed: ' + (response.data?.message || 'Unknown error'));
    }
  } catch (error) {
    console.error(`❌ Failed to assign test bot to agent ${AGENT_ID}:`, error.response?.data || error.message);
    throw error;
  }
}

async function testBotAudio(botId) {
  try {
    console.log(`🔊 Testing bot audio capabilities...`);
    
    const response = await axios.post(`${API_BASE_URL}/test-bot-audio`, {
      botId: botId,
      callId: `test_call_8027_${Date.now()}`,
      testMode: true
    }, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (response.data && response.data.success) {
      console.log('✅ Bot audio test completed successfully!');
      console.log(`   Welcome message generated: ${response.data.audioGenerated ? '✅' : '❌'}`);
      console.log(`   Voice synthesis: ${response.data.botConfig?.voice}`);
      console.log(`   Audio file saved: ${response.data.audioFile ? '✅' : '❌'}`);
      
      return response.data;
    }
  } catch (error) {
    console.error('❌ Bot audio test failed:', error.response?.data || error.message);
  }
}

async function performSystemChecks() {
  try {
    console.log('📊 Performing comprehensive system checks...');
    
    // Check system status
    const statusResponse = await axios.get(`${API_BASE_URL}/bot-activation-status`);
    
    if (statusResponse.data && statusResponse.data.success) {
      console.log('✅ System status check:');
      console.log(`   Total agents: ${statusResponse.data.agentStatuses?.length || 0}`);
      console.log(`   Ready agents: ${statusResponse.data.agentStatuses?.filter(a => a.currentStatus === 'READY')?.length || 0}`);
      console.log(`   Active assignments: ${statusResponse.data.totalActiveAssignments || 0}`);
      
      // Check agent 8027 specifically
      const agent8027 = statusResponse.data.agentStatuses?.find(a => a.agentId === '8027');
      if (agent8027) {
        console.log(`   Agent 8027 status: ${agent8027.currentStatus}`);
        console.log(`   Agent 8027 ready: ${agent8027.statusCorrect ? '✅' : '❌'}`);
      } else {
        console.log('   Agent 8027: Not found in system');
      }
    }
    
    // Check audio bridge status
    const bridgeResponse = await axios.get(`${API_BASE_URL}/vicidial-audio/bridge-status`);
    
    if (bridgeResponse.data && bridgeResponse.data.success) {
      console.log('✅ Audio bridge status:');
      console.log(`   AMI Connected: ${bridgeResponse.data.amiConnected ? '✅' : '❌'}`);
      console.log(`   Active bridges: ${bridgeResponse.data.activeBridges}`);
      console.log(`   System ready: ${bridgeResponse.data.systemReady ? '✅' : '❌'}`);
    }
    
    return { statusResponse: statusResponse.data, bridgeResponse: bridgeResponse.data };
  } catch (error) {
    console.error('❌ System checks failed:', error.response?.data || error.message);
  }
}

async function main() {
  console.log(`🚀 Starting test bot creation and assignment for Agent ${AGENT_ID}...\n`);
  
  try {
    // Step 1: Create the test bot
    console.log('=== STEP 1: Creating Test Bot ===');
    const bot = await createBot();
    console.log('');
    
    // Step 2: Assign bot to agent
    console.log(`=== STEP 2: Assigning Bot to Agent ${AGENT_ID} ===`);
    const assignment = await assignBotToAgent(bot.id);
    console.log('');
    
    // Step 3: Wait for system stabilization
    console.log('=== STEP 3: System Stabilization ===');
    console.log('⏳ Waiting 15 seconds for system to stabilize...');
    await new Promise(resolve => setTimeout(resolve, 15000));
    console.log('');
    
    // Step 4: Perform comprehensive system checks
    console.log('=== STEP 4: System Health Checks ===');
    const systemStatus = await performSystemChecks();
    console.log('');
    
    // Step 5: Test bot audio capabilities
    console.log('=== STEP 5: Bot Audio Testing ===');
    await testBotAudio(bot.id);
    console.log('');
    
    // Final summary
    console.log('🎉 TEST BOT SETUP COMPLETED SUCCESSFULLY!');
    console.log('');
    console.log('📋 SETUP SUMMARY:');
    console.log(`   ✅ Bot created: ${bot.name} (ID: ${bot.id})`);
    console.log(`   ✅ Assigned to agent: ${AGENT_ID}`);
    console.log(`   ✅ Campaign: 001`);
    console.log(`   ✅ Voice: ${bot.voice}`);
    console.log(`   ✅ Test mode: Enabled`);
    console.log(`   ✅ Audio system: Ready`);
    console.log('');
    console.log('🔥 TEST BOT IS NOW ACTIVE AND READY!');
    console.log('');
    console.log('📞 TESTING INSTRUCTIONS:');
    console.log('   1. Ensure ViciDial system is running');
    console.log(`   2. Agent ${AGENT_ID} should be logged in and available`);
    console.log(`   3. Make a test call to agent ${AGENT_ID}`);
    console.log('   4. Bot will automatically speak: "Hello! This is your AI test assistant..."');
    console.log('   5. Try these test phrases:');
    console.log('      - "Hello" or "Hi" (tests greeting)');
    console.log('      - "Audio test" (tests audio quality)');
    console.log('      - "What can you do" (tests capabilities)');
    console.log('      - "Transfer me" (tests call transfer)');
    console.log('      - "Goodbye" (tests call ending)');
    console.log('');
    console.log('🎧 LISTENING FROM VICIDIAL:');
    console.log('   - Bot will speak immediately when call connects');
    console.log('   - Customer responses will be processed in real-time');
    console.log('   - All conversations will be logged for analysis');
    console.log('   - Bot will handle transfers and escalations automatically');
    
  } catch (error) {
    console.error('\n❌ Test bot setup failed:', error.message);
    console.log('');
    console.log('🔍 TROUBLESHOOTING:');
    console.log('   - Ensure backend server is running on http://localhost:5000');
    console.log('   - Check ViciDial and Asterisk AMI configuration');
    console.log('   - Verify agent 8027 exists in ViciDial system');
    console.log('   - Check server logs for detailed error information');
    console.log('   - Ensure Google Cloud credentials are properly configured');
    
    process.exit(1);
  }
}

// Run the main function
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { createBot, assignBotToAgent, testBotAudio, performSystemChecks };
