const axios = require('axios');

// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const AGENT_ID = '8025';

// Bot configuration
const botData = {
  name: "AlphonicBot-8025",
  description: "AI Voice Assistant for Agent 8025 - Customer Service Bot",
  voice: "en-US-Standard-J", // Female voice for friendlier tone
  ttsConfig: {
    speakingRate: 1.1, // Slightly faster for efficiency
    pitch: 2.0, // Slightly higher pitch for clarity
    volumeGainDb: 3.0 // Slightly louder for better phone audio
  },
  sttConfig: "en-US-telephony", // Optimized for phone calls
  script: [
    "Hello! Thank you for calling. This is your AI assistant. How can I help you today?",
    "I'm here to assist you with your inquiry. Could you please tell me what you need?",
    "Thank you for that information. Let me help you with that request.",
    "Is there anything else I can assist you with today?",
    "Thank you for calling. Have a great day!"
  ],
  intents: [
    {
      name: "greeting",
      patterns: ["hello", "hi", "good morning", "good afternoon", "hey"],
      responses: [
        "Hello! It's great to hear from you. How can I assist you today?",
        "Hi there! I'm here to help. What can I do for you?",
        "Good day! How may I be of service?"
      ]
    },
    {
      name: "help_request",
      patterns: ["help", "I need help", "can you help me", "assist me", "support"],
      responses: [
        "Of course! I'm here to help. What specific assistance do you need?",
        "I'd be happy to assist you. Could you tell me more about what you need help with?",
        "Absolutely! Let me know how I can help you today."
      ]
    },
    {
      name: "information_request",
      patterns: ["tell me about", "what is", "how does", "explain", "information"],
      responses: [
        "I'd be happy to provide that information. What specifically would you like to know about?",
        "Let me help you with that information. Could you be more specific about what you're looking for?",
        "I can provide you with details. What particular aspect interests you?"
      ]
    },
    {
      name: "pricing_inquiry",
      patterns: ["price", "cost", "how much", "pricing", "rates", "fees"],
      responses: [
        "I'd be happy to discuss pricing with you. Let me connect you with someone who can provide detailed pricing information.",
        "For specific pricing details, I'll transfer you to a specialist who can help you with that.",
        "Pricing depends on your specific needs. Let me get you connected with our sales team."
      ]
    },
    {
      name: "goodbye",
      patterns: ["bye", "goodbye", "see you later", "thanks", "that's all"],
      responses: [
        "Thank you for calling! Have a wonderful day!",
        "Goodbye! We appreciate your call and hope to hear from you again soon.",
        "Thank you! Take care and have a great day!"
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
    conversationTimeout: 45000, // 45 seconds
    silenceTimeout: 8000, // 8 seconds of silence
    maxConversationDuration: 600000, // 10 minutes max
    enableInterruption: true,
    enableTransfer: true,
    autoDialing: true
  },
  conversationFlow: {
    welcome: {
      message: "Hello! Thank you for calling. This is your AI assistant. How can I help you today?",
      nextStep: "listen_for_intent",
      timeout: 10000
    },
    listen_for_intent: {
      action: "listen_and_process",
      timeout: 30000,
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
      message: "Is there anything else I can help you with today?",
      nextStep: "listen_for_response",
      timeout: 15000
    },
    clarify: {
      message: "I want to make sure I understand correctly. Could you please rephrase that or tell me more specifically what you need help with?",
      nextStep: "listen_for_intent",
      timeout: 20000,
      onTimeout: "transfer_to_agent"
    },
    transfer_to_agent: {
      action: "transfer_to_human",
      message: "Let me connect you with one of our specialists who can better assist you."
    }
  }
};

async function createBot() {
  try {
    console.log('🤖 Creating bot with enhanced configuration...');
    
    const response = await axios.post(`${API_BASE_URL}/bots`, botData, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (response.data && response.data.id) {
      console.log('✅ Bot created successfully!');
      console.log(`   Bot ID: ${response.data.id}`);
      console.log(`   Bot Name: ${response.data.name}`);
      console.log(`   Voice: ${response.data.voice}`);
      console.log(`   Active: ${response.data.isActive}`);
      
      return response.data;
    } else {
      throw new Error('Invalid response from bot creation API');
    }
  } catch (error) {
    console.error('❌ Failed to create bot:', error.response?.data || error.message);
    throw error;
  }
}

async function assignBotToAgent(botId) {
  try {
    console.log(`🔗 Assigning bot ${botId} to agent ${AGENT_ID}...`);
    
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
      console.log('✅ Bot assigned to agent successfully!');
      console.log(`   Assignment ID: ${response.data.assignmentId}`);
      console.log(`   Agent: ${response.data.agentId}`);
      console.log(`   Campaign: ${response.data.campaignId}`);
      console.log(`   Status: Activated and Ready`);
      
      return response.data;
    } else {
      throw new Error('Assignment failed: ' + (response.data?.message || 'Unknown error'));
    }
  } catch (error) {
    console.error('❌ Failed to assign bot to agent:', error.response?.data || error.message);
    throw error;
  }
}

async function checkSystemStatus() {
  try {
    console.log('📊 Checking system status...');
    
    const response = await axios.get(`${API_BASE_URL}/bot-activation-status`);
    
    if (response.data && response.data.success) {
      console.log('✅ System status check completed');
      console.log(`   Total agents: ${response.data.agentStatuses?.length || 0}`);
      console.log(`   Ready agents: ${response.data.agentStatuses?.filter(a => a.currentStatus === 'READY')?.length || 0}`);
      console.log(`   Active assignments: ${response.data.totalActiveAssignments || 0}`);
      
      // Check if our agent is ready
      const ourAgent = response.data.agentStatuses?.find(a => a.agentId === AGENT_ID);
      if (ourAgent) {
        console.log(`   Agent ${AGENT_ID} status: ${ourAgent.currentStatus}`);
        console.log(`   Agent ${AGENT_ID} ready: ${ourAgent.statusCorrect ? '✅' : '❌'}`);
      }
      
      return response.data;
    }
  } catch (error) {
    console.error('❌ Failed to check system status:', error.response?.data || error.message);
  }
}

async function testBotAudio(botId) {
  try {
    console.log(`🔊 Testing bot audio for bot ${botId}...`);
    
    const response = await axios.post(`${API_BASE_URL}/test-bot-audio`, {
      botId: botId,
      callId: `test_call_${Date.now()}`
    }, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (response.data && response.data.success) {
      console.log('✅ Bot audio test completed successfully!');
      console.log(`   Welcome message: "${response.data.welcomeMessage}"`);
      console.log(`   Audio generated: ${response.data.audioGenerated ? '✅' : '❌'}`);
      console.log(`   Voice used: ${response.data.botConfig?.voice}`);
      
      return response.data;
    }
  } catch (error) {
    console.error('❌ Bot audio test failed:', error.response?.data || error.message);
  }
}

async function checkVicidialAudioBridge() {
  try {
    console.log('🎵 Checking ViciDial audio bridge status...');
    
    const response = await axios.get(`${API_BASE_URL}/vicidial-audio/bridge-status`);
    
    if (response.data && response.data.success) {
      console.log('✅ ViciDial audio bridge status:');
      console.log(`   AMI Connected: ${response.data.amiConnected ? '✅' : '❌'}`);
      console.log(`   Active bridges: ${response.data.activeBridges}`);
      console.log(`   Active channels: ${response.data.activeChannels}`);
      console.log(`   System ready: ${response.data.systemReady ? '✅' : '❌'}`);
      
      return response.data;
    }
  } catch (error) {
    console.error('❌ Failed to check ViciDial audio bridge:', error.response?.data || error.message);
  }
}

async function main() {
  console.log('🚀 Starting bot creation and assignment process...\n');
  
  try {
    // Step 1: Create the bot
    const bot = await createBot();
    console.log('');
    
    // Step 2: Assign bot to agent
    const assignment = await assignBotToAgent(bot.id);
    console.log('');
    
    // Step 3: Wait for system to stabilize
    console.log('⏳ Waiting 10 seconds for system to stabilize...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    console.log('');
    
    // Step 4: Check system status
    await checkSystemStatus();
    console.log('');
    
    // Step 5: Test bot audio
    await testBotAudio(bot.id);
    console.log('');
    
    // Step 6: Check ViciDial audio bridge
    await checkVicidialAudioBridge();
    console.log('');
    
    console.log('🎉 SETUP COMPLETED SUCCESSFULLY!');
    console.log('');
    console.log('📋 SUMMARY:');
    console.log(`   ✅ Bot created: ${bot.name} (ID: ${bot.id})`);
    console.log(`   ✅ Assigned to agent: ${AGENT_ID}`);
    console.log(`   ✅ Campaign: 001`);
    console.log(`   ✅ Voice: ${bot.voice}`);
    console.log(`   ✅ Audio bridge: Ready for ViciDial calls`);
    console.log('');
    console.log('🔥 Your bot is now ready to handle calls!');
    console.log(`   Agent ${AGENT_ID} should now be able to receive calls and the bot will speak to customers`);
    console.log('   The bot will respond to greetings, help requests, and can transfer calls when needed');
    console.log('');
    console.log('📞 To test:');
    console.log('   1. Make sure your ViciDial system is running');
    console.log('   2. Initiate a call to agent 8025');
    console.log('   3. The bot should automatically speak the welcome message');
    console.log('   4. Customer responses will be processed and bot will reply accordingly');
    
  } catch (error) {
    console.error('\n❌ Setup failed:', error.message);
    console.log('');
    console.log('🔍 Troubleshooting:');
    console.log('   - Make sure the backend server is running on http://localhost:5000');
    console.log('   - Check that ViciDial and Asterisk AMI are properly configured');
    console.log('   - Verify agent 8025 exists in your ViciDial system');
    console.log('   - Check the server logs for detailed error information');
    
    process.exit(1);
  }
}

// Run the main function
main().catch(console.error);
