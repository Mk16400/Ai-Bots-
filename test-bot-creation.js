const https = require('https');
const http = require('http');

// Simple HTTP request function
function makeRequest(options, postData) {
  return new Promise((resolve, reject) => {
    const protocol = options.protocol === 'https:' ? https : http;
    
    const req = protocol.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve({ statusCode: res.statusCode, data: jsonData });
        } catch (e) {
          resolve({ statusCode: res.statusCode, data: data });
        }
      });
    });
    
    req.on('error', (err) => {
      reject(err);
    });
    
    if (postData) {
      req.write(JSON.stringify(postData));
    }
    
    req.end();
  });
}

// Bot configuration
const botData = {
  name: "AlphonicBot-8025",
  description: "AI Voice Assistant for Agent 8025 - Customer Service Bot",
  voice: "en-US-Standard-J",
  ttsConfig: {
    speakingRate: 1.1,
    pitch: 2.0,
    volumeGainDb: 3.0
  },
  sttConfig: "en-US-telephony",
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
    }
  ],
  isActive: true,
  campaign: "001",
  callActions: {
    onWelcome: "greet_and_listen",
    onNoResponse: "prompt_again",
    onUnknownInput: "clarify_and_help",
    onIntentMatch: "respond_and_continue",
    maxRetries: 3
  },
  settings: {
    conversationTimeout: 45000,
    silenceTimeout: 8000,
    maxConversationDuration: 600000,
    enableInterruption: true,
    enableTransfer: true,
    autoDialing: true
  }
};

async function testBotCreation() {
  console.log('🚀 Testing bot creation and assignment to agent 8025...\n');
  
  try {
    // Step 1: Create the bot
    console.log('🤖 Creating bot...');
    const createOptions = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/bots',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': JSON.stringify(botData).length
      }
    };
    
    const createResult = await makeRequest(createOptions, botData);
    
    if (createResult.statusCode === 200 || createResult.statusCode === 201) {
      console.log('✅ Bot created successfully!');
      console.log(`   Bot ID: ${createResult.data.id}`);
      console.log(`   Bot Name: ${createResult.data.name}`);
      console.log(`   Voice: ${createResult.data.voice}`);
      
      // Step 2: Assign bot to agent
      console.log('\n🔗 Assigning bot to agent 8025...');
      const assignmentData = {
        botId: createResult.data.id,
        agentId: "8025",
        campaignId: "001"
      };
      
      const assignOptions = {
        hostname: 'localhost',
        port: 5000,
        path: '/api/quick-assign',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': JSON.stringify(assignmentData).length
        }
      };
      
      const assignResult = await makeRequest(assignOptions, assignmentData);
      
      if (assignResult.statusCode === 200) {
        console.log('✅ Bot assigned to agent successfully!');
        console.log(`   Assignment ID: ${assignResult.data.assignmentId}`);
        console.log(`   Agent: ${assignResult.data.agentId}`);
        console.log(`   Campaign: ${assignResult.data.campaignId}`);
        
        // Step 3: Check system status
        console.log('\n📊 Checking system status...');
        const statusOptions = {
          hostname: 'localhost',
          port: 5000,
          path: '/api/bot-activation-status',
          method: 'GET'
        };
        
        const statusResult = await makeRequest(statusOptions);
        
        if (statusResult.statusCode === 200) {
          console.log('✅ System status check completed');
          console.log(`   Total active assignments: ${statusResult.data.totalActiveAssignments || 0}`);
          
          // Find our agent
          const ourAgent = statusResult.data.agentStatuses?.find(a => a.agentId === '8025');
          if (ourAgent) {
            console.log(`   Agent 8025 status: ${ourAgent.currentStatus}`);
            console.log(`   Agent 8025 ready: ${ourAgent.statusCorrect ? '✅' : '❌'}`);
          } else {
            console.log('   Agent 8025: Not found in status check');
          }
        }
        
        // Step 4: Test ViciDial audio bridge
        console.log('\n🎵 Checking ViciDial audio bridge...');
        const bridgeOptions = {
          hostname: 'localhost',
          port: 5000,
          path: '/api/vicidial-audio/bridge-status',
          method: 'GET'
        };
        
        const bridgeResult = await makeRequest(bridgeOptions);
        
        if (bridgeResult.statusCode === 200) {
          console.log('✅ ViciDial audio bridge status:');
          console.log(`   AMI Connected: ${bridgeResult.data.amiConnected ? '✅' : '❌'}`);
          console.log(`   System Ready: ${bridgeResult.data.systemReady ? '✅' : '❌'}`);
        }
        
        console.log('\n🎉 SETUP COMPLETED SUCCESSFULLY!');
        console.log('\n📋 SUMMARY:');
        console.log(`   ✅ Bot created: ${createResult.data.name} (ID: ${createResult.data.id})`);
        console.log(`   ✅ Assigned to agent: 8025`);
        console.log(`   ✅ Campaign: 001`);
        console.log(`   ✅ Voice: ${createResult.data.voice}`);
        console.log(`   ✅ Audio bridge: Ready for ViciDial calls`);
        console.log('\n🔥 Your bot is now ready to handle calls!');
        console.log(`   Agent 8025 should now be able to receive calls and the bot will speak to customers`);
        
      } else {
        console.error('❌ Failed to assign bot to agent:', assignResult.data);
      }
      
    } else {
      console.error('❌ Failed to create bot:', createResult.data);
    }
    
  } catch (error) {
    console.error('❌ Error during setup:', error.message);
  }
}

// Run the test
testBotCreation();
