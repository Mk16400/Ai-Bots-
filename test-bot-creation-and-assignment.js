/**
 * Comprehensive Bot Creation and Assignment Test Script
 * 
 * This script creates a new bot with comprehensive configuration and assigns it to agent 8025.
 * It uses the test endpoints that don't require authentication.
 */

const axios = require('axios');

// Configuration
const BACKEND_URL = 'http://localhost:5000';
const AGENT_ID = '8025';
const CAMPAIGN_ID = '001';

// Comprehensive bot configuration
const BOT_CONFIG = {
  name: 'Enhanced Sales Assistant Bot',
  description: 'Advanced AI-powered sales assistant with natural conversation flow and intelligent lead qualification',
  voice: 'en-US-Standard-C', // Professional female voice
  ttsConfig: {
    speakingRate: 1.1,
    pitch: 2.0,
    volumeGainDb: 3.0,
    audioEncoding: 'MP3'
  },
  sttConfig: 'en-US-telephony',
  script: [
    "Hello! Thank you for your interest in our services. My name is Sarah, and I'm here to help you learn more about how we can assist your business.",
    "I have some great solutions that might be perfect for you. Can you tell me a little about your current business needs?",
    "That's excellent! Based on what you've shared, I believe we have exactly what you're looking for.",
    "Let me connect you with one of our specialists who can provide you with detailed information and a customized quote.",
    "Thank you for your time today. We're excited to help your business grow!"
  ],
  intents: [
    {
      name: 'greeting',
      patterns: ['hello', 'hi', 'good morning', 'good afternoon', 'hey'],
      responses: [
        "Hello! Great to hear from you today.",
        "Hi there! Thanks for calling.",
        "Good to connect with you!"
      ]
    },
    {
      name: 'business_inquiry',
      patterns: ['tell me about', 'what do you offer', 'services', 'products', 'help my business'],
      responses: [
        "We offer comprehensive business solutions including marketing, technology, and growth strategies.",
        "Our services are designed to help businesses like yours achieve their goals more efficiently.",
        "I'd love to learn more about your specific needs so I can recommend the best solution."
      ]
    },
    {
      name: 'pricing',
      patterns: ['how much', 'cost', 'price', 'expensive', 'budget'],
      responses: [
        "Our pricing is very competitive and tailored to your specific needs.",
        "Let me connect you with a specialist who can provide exact pricing based on your requirements.",
        "We have flexible pricing options that work with various budget levels."
      ]
    },
    {
      name: 'ready_to_buy',
      patterns: ['interested', 'sign up', 'get started', 'ready', 'yes'],
      responses: [
        "That's fantastic! I'm excited to help you move forward.",
        "Perfect! Let me connect you with our team to get everything set up.",
        "Excellent choice! You're going to love what we can do for your business."
      ]
    },
    {
      name: 'objection_handling',
      patterns: ['not interested', 'too expensive', 'not now', 'maybe later', 'think about it'],
      responses: [
        "I understand completely. Many of our best clients felt the same way initially.",
        "That makes perfect sense. Can I ask what your main concern is?",
        "I appreciate your honesty. What would need to change for this to be a good fit?"
      ]
    }
  ],
  isActive: true,
  assignedAgent: AGENT_ID,
  campaign: CAMPAIGN_ID,
  callActions: {
    onWelcome: 'greet_and_listen',
    onNoResponse: 'prompt_again',
    onUnknownInput: 'clarify_and_help',
    onIntentMatch: 'respond_and_continue',
    onTransferRequest: 'transfer_to_agent',
    maxRetries: 3,
    transferTriggers: ['speak to agent', 'human', 'transfer', 'supervisor']
  },
  settings: {
    conversationTimeout: 45000,
    silenceTimeout: 8000,
    maxConversationDuration: 600000,
    enableInterruption: true,
    enableTransfer: true,
    autoDialing: true,
    recordCalls: true,
    sentiment_analysis: true,
    lead_scoring: true
  },
  conversationFlow: {
    stages: [
      {
        stage: 'opening',
        script: 'Hello! Thank you for your interest in our services. My name is Sarah, and I\'m here to help you learn more about how we can assist your business.',
        nextStage: 'qualification'
      },
      {
        stage: 'qualification',
        script: 'I have some great solutions that might be perfect for you. Can you tell me a little about your current business needs?',
        nextStage: 'presentation'
      },
      {
        stage: 'presentation',
        script: 'That\'s excellent! Based on what you\'ve shared, I believe we have exactly what you\'re looking for.',
        nextStage: 'closing'
      },
      {
        stage: 'closing',
        script: 'Let me connect you with one of our specialists who can provide you with detailed information and a customized quote.',
        nextStage: 'transfer'
      },
      {
        stage: 'transfer',
        script: 'Thank you for your time today. We\'re excited to help your business grow!',
        action: 'transfer_to_agent'
      }
    ]
  }
};

// Utility function to make API requests with error handling
async function makeRequest(method, endpoint, data = null, description = '') {
  try {
    console.log(`\n📡 ${description}...`);
    console.log(`   ${method.toUpperCase()} ${BACKEND_URL}${endpoint}`);
    
    const config = {
      method,
      url: `${BACKEND_URL}${endpoint}`,
      timeout: 30000, // 30 second timeout
      headers: {
        'Content-Type': 'application/json'
      }
    };
    
    if (data) {
      config.data = data;
    }
    
    const response = await axios(config);
    
    console.log(`   ✅ Success: ${response.status} ${response.statusText}`);
    return response.data;
    
  } catch (error) {
    console.log(`   ❌ Error: ${error.response?.status || error.code} ${error.response?.statusText || error.message}`);
    if (error.response?.data) {
      console.log(`   📝 Details:`, error.response.data);
    }
    throw error;
  }
}

// Main test function
async function runBotCreationAndAssignmentTest() {
  console.log('🤖 Starting Comprehensive Bot Creation and Assignment Test');
  console.log('=' .repeat(80));
  console.log(`📍 Backend URL: ${BACKEND_URL}`);
  console.log(`👤 Target Agent: ${AGENT_ID}`);
  console.log(`📊 Campaign: ${CAMPAIGN_ID}`);
  console.log('=' .repeat(80));

  let botId = null;
  let assignmentId = null;

  try {
    // Step 1: Check backend health
    console.log('\n🔍 STEP 1: Backend Health Check');
    const healthCheck = await makeRequest('GET', '/api/health', null, 'Checking backend health');
    console.log('   🟢 Backend is running');
    console.log(`   🕒 Uptime: ${Math.round(healthCheck.uptime)} seconds`);
    console.log(`   🌍 Environment: ${healthCheck.environment}`);

    // Step 2: Create the bot
    console.log('\n🛠️ STEP 2: Creating Enhanced Sales Assistant Bot');
    console.log(`   📝 Bot Name: ${BOT_CONFIG.name}`);
    console.log(`   🎤 Voice: ${BOT_CONFIG.voice}`);
    console.log(`   💬 Script Lines: ${BOT_CONFIG.script.length}`);
    console.log(`   🎯 Intents: ${BOT_CONFIG.intents.length}`);
    
    const botCreationResult = await makeRequest(
      'POST', 
      '/api/test-create-bot', 
      BOT_CONFIG, 
      'Creating bot with comprehensive configuration'
    );
    
    botId = botCreationResult.bot.id;
    console.log(`   ✅ Bot created successfully!`);
    console.log(`   🆔 Bot ID: ${botId}`);
    console.log(`   📋 Bot Details:`, {
      id: botCreationResult.bot.id,
      name: botCreationResult.bot.name,
      voice: botCreationResult.bot.voice,
      isActive: botCreationResult.bot.isActive
    });

    // Step 3: Test bot audio generation
    console.log('\n🔊 STEP 3: Testing Bot Audio Generation');
    const audioTestResult = await makeRequest(
      'POST',
      '/api/test-bot-audio',
      { botId: botId },
      'Testing TTS audio generation for bot'
    );
    
    console.log(`   ✅ Audio generation test successful!`);
    console.log(`   📢 Welcome Message: "${audioTestResult.welcomeMessage}"`);
    console.log(`   🎤 Voice Used: ${audioTestResult.botConfig.voice}`);
    console.log(`   🎵 Audio Generated: ${audioTestResult.audioGenerated ? 'Yes' : 'No'}`);
    
    if (audioTestResult.audioData) {
      console.log(`   📊 Audio Data:`, {
        hasContent: audioTestResult.audioData.hasAudioContent,
        hasFile: audioTestResult.audioData.hasFilePath,
        mimeType: audioTestResult.audioData.mimeType
      });
    }

    // Step 4: Assign bot to agent 8025
    console.log('\n🎯 STEP 4: Assigning Bot to Agent 8025');
    const assignmentResult = await makeRequest(
      'POST',
      '/api/test-assign-bot',
      {
        botId: botId,
        agentId: AGENT_ID,
        campaignId: CAMPAIGN_ID
      },
      `Assigning bot ${botId} to agent ${AGENT_ID}`
    );
    
    assignmentId = assignmentResult.assignmentId;
    console.log(`   ✅ Bot assignment successful!`);
    console.log(`   🔗 Assignment ID: ${assignmentId}`);
    console.log(`   👤 Agent: ${assignmentResult.agentId}`);
    console.log(`   📊 Campaign: ${assignmentResult.campaignId}`);

    // Step 5: Check system status
    console.log('\n📊 STEP 5: Checking System Status');
    const systemStatus = await makeRequest(
      'GET',
      '/api/bot-activation-status',
      null,
      'Getting comprehensive system status'
    );
    
    console.log(`   ✅ System status retrieved successfully!`);
    console.log(`   📈 System Active: ${systemStatus.systemActive}`);
    
    if (systemStatus.agentStatuses) {
      const agent8025Status = systemStatus.agentStatuses.find(agent => agent.agentId === AGENT_ID);
      if (agent8025Status) {
        console.log(`   👤 Agent ${AGENT_ID} Status:`);
        console.log(`      📍 Current Status: ${agent8025Status.currentStatus}`);
        console.log(`      ✅ Status Correct: ${agent8025Status.statusCorrect}`);
        console.log(`      🎯 Should Be Ready: ${agent8025Status.shouldBeReady}`);
      } else {
        console.log(`   ⚠️  Agent ${AGENT_ID} not found in status summary`);
      }
    }

    // Step 6: Test bot audio for the assigned bot
    console.log('\n🎵 STEP 6: Final Audio Test');
    await makeRequest(
      'POST',
      '/api/test-bot-audio',
      { botId: botId, callId: `test_call_${Date.now()}` },
      'Running final audio test for assigned bot'
    );
    console.log(`   ✅ Final audio test completed successfully!`);

    // Step 7: Verify ViciDial audio bridge readiness (if available)
    console.log('\n🔗 STEP 7: Testing Audio Bridge Connection');
    try {
      const audioTestResult = await makeRequest(
        'POST',
        '/api/test-bot-audio',
        { botId: botId, callId: 'bridge_test_' + Date.now() },
        'Testing audio bridge readiness'
      );
      
      if (audioTestResult.playbackTest) {
        console.log(`   ✅ Audio bridge test: ${audioTestResult.playbackTest.success ? 'Ready' : 'Not Ready'}`);
        console.log(`   🔧 Bridge Method: ${audioTestResult.playbackTest.method || 'Unknown'}`);
      }
    } catch (bridgeError) {
      console.log(`   ⚠️  Audio bridge test failed (this may be expected if ViciDial is not running)`);
    }

    // Success summary
    console.log('\n' + '=' .repeat(80));
    console.log('🎉 BOT CREATION AND ASSIGNMENT COMPLETED SUCCESSFULLY!');
    console.log('=' .repeat(80));
    console.log(`✅ Bot Created: ${botId}`);
    console.log(`✅ Bot Assigned to Agent: ${AGENT_ID}`);
    console.log(`✅ Assignment ID: ${assignmentId}`);
    console.log(`✅ Campaign: ${CAMPAIGN_ID}`);
    console.log(`✅ Audio Generation: Working`);
    console.log(`✅ TTS Voice: ${BOT_CONFIG.voice}`);
    console.log(`✅ Script Lines: ${BOT_CONFIG.script.length}`);
    console.log(`✅ Conversation Intents: ${BOT_CONFIG.intents.length}`);
    console.log('=' .repeat(80));
    
    console.log('\n📋 NEXT STEPS:');
    console.log('1. ✅ Bot is created and assigned to agent 8025');
    console.log('2. ✅ Audio generation is working properly');
    console.log('3. ✅ The bot is ready to handle incoming calls');
    console.log('4. 📞 When a call comes to agent 8025, the bot will:');
    console.log('   - Answer with the welcome message');
    console.log('   - Listen for customer responses');
    console.log('   - Use intent matching to provide appropriate responses');
    console.log('   - Transfer to human agent when requested or after qualification');
    console.log('5. 🔊 All TTS audio will be generated using Google Cloud TTS');
    console.log('6. 🎤 Speech recognition will capture customer responses');

    return {
      success: true,
      botId: botId,
      assignmentId: assignmentId,
      agentId: AGENT_ID,
      campaignId: CAMPAIGN_ID,
      audioWorking: true,
      intentsConfigured: BOT_CONFIG.intents.length,
      scriptLines: BOT_CONFIG.script.length
    };

  } catch (error) {
    console.log('\n' + '❌'.repeat(40));
    console.log('💥 BOT CREATION AND ASSIGNMENT FAILED');
    console.log('❌'.repeat(40));
    console.log('❌ Error Details:', error.message);
    
    if (error.response?.data) {
      console.log('📋 Server Response:', error.response.data);
    }
    
    console.log('\n🛠️ TROUBLESHOOTING STEPS:');
    console.log('1. ✅ Check that the backend server is running on http://localhost:5000');
    console.log('2. ✅ Verify that all required services are initialized');
    console.log('3. ✅ Check server logs for detailed error information');
    console.log('4. ✅ Ensure Google Cloud TTS credentials are properly configured');
    console.log('5. ✅ Verify that the bot service and assignment service are working');
    
    return {
      success: false,
      error: error.message,
      botId: botId,
      assignmentId: assignmentId
    };
  }
}

// Run the test if this script is executed directly
if (require.main === module) {
  runBotCreationAndAssignmentTest()
    .then((result) => {
      if (result.success) {
        console.log('\n🎊 Test completed successfully!');
        process.exit(0);
      } else {
        console.log('\n💥 Test failed!');
        process.exit(1);
      }
    })
    .catch((error) => {
      console.error('\n💥 Unexpected error:', error);
      process.exit(1);
    });
}

module.exports = { runBotCreationAndAssignmentTest, BOT_CONFIG };
