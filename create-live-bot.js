/**
 * Create Live Bot for ViciDial Real-Time Audio Testing
 * 
 * This script creates a production-ready bot and assigns it to agent 8025
 * for immediate ViciDial testing with real-time audio playback.
 */

const axios = require('axios');

const BACKEND_URL = 'http://localhost:5000';
const AGENT_ID = '8025';
const CAMPAIGN_ID = '001';

// Production bot configuration optimized for ViciDial
const LIVE_BOT_CONFIG = {
  name: 'ViciDial Live Test Bot',
  description: 'Live bot for real-time ViciDial audio testing with agent 8025',
  voice: 'en-US-Wavenet-C', // Premium female voice for better quality
  ttsConfig: {
    speakingRate: 0.9, // Slower for telephony clarity
    pitch: 0.0, // Natural pitch
    volumeGainDb: 6.0, // Boosted volume for phone calls
    audioEncoding: 'LINEAR16' // WAV format for Asterisk compatibility
  },
  sttConfig: 'en-US-telephony', // Optimized for phone calls
  script: [
    "Hello! This is Sarah from our customer service team. I'm calling to follow up on your recent inquiry about our services.",
    "I have some exciting information that I think you'll find very valuable for your business.",
    "Are you available for just a couple of minutes to discuss how we can help you save time and increase your revenue?",
    "Perfect! Let me share some details about our exclusive offer that's available for a limited time.",
    "Thank you for your time! Let me connect you with one of our specialists who can provide you with a customized solution."
  ],
  intents: [
    {
      name: 'affirmative_response',
      patterns: ['yes', 'sure', 'okay', 'alright', 'go ahead', 'tell me more', 'interested'],
      responses: [
        "Excellent! I'm so glad you're interested.",
        "That's wonderful! Let me share the details with you.",
        "Perfect! You're going to love what we have to offer."
      ]
    },
    {
      name: 'negative_response',
      patterns: ['no', 'not interested', 'not now', 'busy', 'call back later', 'remove me'],
      responses: [
        "I completely understand. Would there be a better time to call you back?",
        "No problem at all. Is there a more convenient time for you?",
        "I appreciate your honesty. When would be a good time to reach out again?"
      ]
    },
    {
      name: 'question_about_service',
      patterns: ['what is it', 'tell me about', 'what do you offer', 'what service', 'details'],
      responses: [
        "Great question! We provide comprehensive business solutions that help companies increase their efficiency.",
        "I'd be happy to explain. Our service helps businesses streamline their operations and boost revenue.",
        "Excellent question! We specialize in helping businesses like yours achieve their growth goals."
      ]
    },
    {
      name: 'price_inquiry',
      patterns: ['how much', 'cost', 'price', 'expensive', 'fee', 'payment'],
      responses: [
        "Our pricing is very competitive and based on your specific needs. Let me connect you with a specialist.",
        "Great question about pricing! Our rates are customized to provide the best value for your situation.",
        "I'd love to discuss pricing with you. Let me get you connected with someone who can provide exact numbers."
      ]
    },
    {
      name: 'transfer_request',
      patterns: ['speak to manager', 'supervisor', 'human', 'person', 'representative'],
      responses: [
        "Absolutely! Let me connect you with one of our senior representatives right away.",
        "Of course! I'll transfer you to a specialist who can assist you further.",
        "No problem! Let me get you connected with the right person immediately."
      ]
    }
  ],
  isActive: true,
  assignedAgent: AGENT_ID,
  campaign: CAMPAIGN_ID,
  callActions: {
    onWelcome: 'play_greeting_and_listen',
    onNoResponse: 'repeat_with_prompt',
    onUnknownInput: 'clarify_and_continue',
    onIntentMatch: 'respond_and_advance',
    onTransferRequest: 'immediate_transfer',
    maxRetries: 2,
    transferTriggers: ['speak to manager', 'supervisor', 'human', 'person', 'representative', 'agent'],
    silenceTimeout: 5000, // 5 seconds
    responseTimeout: 8000 // 8 seconds
  },
  settings: {
    conversationTimeout: 30000, // 30 seconds for quick testing
    silenceTimeout: 5000, // 5 seconds
    maxConversationDuration: 180000, // 3 minutes max
    enableInterruption: true,
    enableTransfer: true,
    autoDialing: true,
    recordCalls: true,
    realTimeAudio: true, // Enable real-time audio processing
    vicidialIntegration: true, // Enable ViciDial integration
    asteriskCompatible: true // Enable Asterisk ARI compatibility
  },
  // ViciDial specific configuration
  vicidialConfig: {
    agentId: AGENT_ID,
    campaignId: CAMPAIGN_ID,
    autoAnswer: true,
    enableAudioBridge: true,
    audioFormat: 'wav', // Asterisk compatible
    sampleRate: 8000, // Telephony standard
    channels: 1, // Mono
    enableARI: true, // Enable Asterisk ARI integration
    stasisApp: 'voicebot-app' // Stasis application name
  }
};

async function createLiveBotForViciDial() {
  console.log('🤖 Creating Live Bot for ViciDial Real-Time Audio Testing');
  console.log('=' .repeat(70));
  console.log(`📍 Target Agent: ${AGENT_ID}`);
  console.log(`📞 Campaign: ${CAMPAIGN_ID}`);
  console.log(`🎤 Voice: ${LIVE_BOT_CONFIG.voice}`);
  console.log('=' .repeat(70));

  try {
    // Step 1: Create the live bot
    console.log('\n🛠️ STEP 1: Creating Live Bot');
    const createResponse = await axios.post(`${BACKEND_URL}/api/test-create-bot`, LIVE_BOT_CONFIG, {
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' }
    });

    const botId = createResponse.data.bot.id;
    console.log(`✅ Live bot created successfully!`);
    console.log(`🆔 Bot ID: ${botId}`);
    console.log(`📝 Bot Name: ${createResponse.data.bot.name}`);

    // Step 2: Test audio generation
    console.log('\n🔊 STEP 2: Testing Real-Time Audio');
    const audioResponse = await axios.post(`${BACKEND_URL}/api/test-bot-audio`, {
      botId: botId,
      callId: `live_test_${Date.now()}`
    }, {
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' }
    });

    console.log(`✅ Audio generation successful!`);
    console.log(`📢 Sample Message: "${audioResponse.data.welcomeMessage}"`);
    console.log(`🎵 Audio Format: ${audioResponse.data.audioData.mimeType}`);
    console.log(`🔊 Audio File: ${audioResponse.data.audioData.hasFilePath ? 'Generated' : 'No file'}`);

    // Step 3: Assign bot to agent 8025
    console.log('\n🎯 STEP 3: Assigning Bot to Agent 8025');
    const assignResponse = await axios.post(`${BACKEND_URL}/api/test-assign-bot`, {
      botId: botId,
      agentId: AGENT_ID,
      campaignId: CAMPAIGN_ID
    }, {
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' }
    });

    const assignmentId = assignResponse.data.assignmentId;
    console.log(`✅ Bot assigned to agent 8025!`);
    console.log(`🔗 Assignment ID: ${assignmentId}`);

    // Step 4: Verify system status
    console.log('\n📊 STEP 4: Verifying System Status');
    const statusResponse = await axios.get(`${BACKEND_URL}/api/bot-activation-status`, {
      timeout: 30000
    });

    console.log(`✅ System status verified!`);
    console.log(`📈 System Active: ${statusResponse.data.systemActive}`);

    // Step 5: Final configuration summary
    console.log('\n' + '=' .repeat(70));
    console.log('🎉 LIVE BOT READY FOR VICIDIAL TESTING!');
    console.log('=' .repeat(70));
    console.log(`✅ Bot ID: ${botId}`);
    console.log(`✅ Agent ID: ${AGENT_ID}`);
    console.log(`✅ Campaign ID: ${CAMPAIGN_ID}`);
    console.log(`✅ Assignment ID: ${assignmentId}`);
    console.log(`✅ Voice: ${LIVE_BOT_CONFIG.voice} (Premium WaveNet)`);
    console.log(`✅ Audio Format: WAV (Asterisk compatible)`);
    console.log(`✅ Sample Rate: 8kHz (Telephony standard)`);
    console.log('=' .repeat(70));

    console.log('\n📞 TESTING INSTRUCTIONS:');
    console.log('1. 🔧 Ensure ViciDial is running and agent 8025 is logged in');
    console.log('2. 📱 Make a test call to agent 8025');
    console.log('3. 🎧 The bot will automatically answer with the greeting');
    console.log('4. 🗣️ Speak responses to test the conversation flow');
    console.log('5. 🎤 Try saying: "yes", "tell me more", "not interested", "pricing"');
    console.log('6. 👤 Say "speak to a person" to test transfer functionality');

    console.log('\n🔊 EXPECTED AUDIO SEQUENCE:');
    console.log('1. "Hello! This is Sarah from our customer service team..."');
    console.log('2. Bot will wait for your response');
    console.log('3. Based on your input, bot will provide appropriate response');
    console.log('4. Conversation will continue through the configured flow');

    console.log('\n⚙️ REAL-TIME AUDIO CONFIGURATION:');
    console.log('• Voice: Premium WaveNet female voice');
    console.log('• Format: 8kHz WAV (telephony optimized)');
    console.log('• Volume: Boosted 6dB for clear phone audio');
    console.log('• Speed: 0.9x (slightly slower for clarity)');
    console.log('• Timeout: 5 seconds silence, 8 seconds response');

    return {
      success: true,
      botId: botId,
      assignmentId: assignmentId,
      agentId: AGENT_ID,
      campaignId: CAMPAIGN_ID,
      instructions: 'Bot is ready for live ViciDial testing'
    };

  } catch (error) {
    console.log('\n' + '❌'.repeat(35));
    console.log('💥 LIVE BOT CREATION FAILED');
    console.log('❌'.repeat(35));
    console.log(`❌ Error: ${error.message}`);
    
    if (error.response?.data) {
      console.log('📋 Server Response:', JSON.stringify(error.response.data, null, 2));
    }

    console.log('\n🛠️ TROUBLESHOOTING:');
    console.log('1. ✅ Ensure backend server is running on port 5000');
    console.log('2. ✅ Check ViciDial server connectivity');
    console.log('3. ✅ Verify Google Cloud TTS credentials');
    console.log('4. ✅ Confirm agent 8025 exists in ViciDial');

    return {
      success: false,
      error: error.message
    };
  }
}

// Run if called directly
if (require.main === module) {
  createLiveBotForViciDial()
    .then((result) => {
      if (result.success) {
        console.log('\n🎊 Live bot ready for ViciDial testing!');
        process.exit(0);
      } else {
        console.log('\n💥 Failed to create live bot!');
        process.exit(1);
      }
    })
    .catch((error) => {
      console.error('\n💥 Unexpected error:', error.message);
      process.exit(1);
    });
}

module.exports = { createLiveBotForViciDial, LIVE_BOT_CONFIG };
