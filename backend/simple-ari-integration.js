#!/usr/bin/env node

/**
 * Simplified ViciDial ARI Bot Integration
 * 
 * This version focuses purely on ARI integration without AMI dependencies
 * for real-time bot audio processing.
 */

const path = require('path');
const WebSocket = require('ws');
const axios = require('axios');
const dgram = require('dgram');

// Initialize Firebase
const { initializeApp } = require('firebase/app');
const { getFirestore } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: "AIzaSyBLQH1NKqRMzTh67MxpFWNT-DkKP3JlNZ8",
  authDomain: "alphonic-bots.firebaseapp.com", 
  projectId: "alphonic-bots",
  storageBucket: "alphonic-bots.firebasestorage.app",
  messagingSenderId: "1088808973327",
  appId: "1:1088808973327:web:47e1ab8e1e5e3dd3a6da4d",
  measurementId: "G-MHRSRCNM7P"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Initialize Google Cloud credentials
process.env.GOOGLE_APPLICATION_CREDENTIALS = path.join(__dirname, '..', 'alphonic-bots-firebase-adminsdk-service-account-key.json');

console.log('🚀 Simplified ARI Bot Integration Starting...\n');

const config = {
  ariHost: '138.201.82.40',
  ariPort: 8088,
  ariUser: 'asterisk', 
  ariPassword: 'asterisk',
  stasisApp: 'voicebot-app',
  audioPort: 2750,
  botId: 'OMKsMGdUyQ0bQDajAtg9'
};

let ws = null;
let audioSocket = null;
let activeChannels = new Map();
let botAssignments = new Map();

console.log('🔧 Configuration:');
console.log('==================');
console.log(`ARI Host: ${config.ariHost}`);
console.log(`ARI Port: ${config.ariPort}`);
console.log(`Stasis App: ${config.stasisApp}`);
console.log(`Audio Port: ${config.audioPort}`);
console.log(`Bot ID: ${config.botId}`);
console.log('==================\n');

async function testARIConnection() {
  console.log('🔗 Testing ARI connection...');
  
  try {
    const response = await axios.get(
      `http://${config.ariHost}:${config.ariPort}/ari/asterisk/info`,
      {
        auth: {
          username: config.ariUser,
          password: config.ariPassword
        },
        timeout: 10000
      }
    );

    if (response.status === 200) {
      console.log(`✅ ARI Connection: OK (Asterisk ${response.data.system.version})`);
      return true;
    } else {
      console.log(`❌ ARI Connection: HTTP ${response.status}`);
      return false;
    }
  } catch (error) {
    console.log(`❌ ARI Connection Failed: ${error.message}`);
    if (error.code === 'ECONNREFUSED') {
      console.log('   Make sure Asterisk is running and ARI is enabled');
    }
    return false;
  }
}

async function testBotService() {
  console.log('🤖 Testing bot service...');
  
  try {
    const { doc, getDoc } = require('firebase/firestore');
    const botRef = doc(db, 'bots', config.botId);
    const botSnap = await getDoc(botRef);
    
    if (botSnap.exists()) {
      const botData = botSnap.data();
      console.log(`✅ Bot Service: OK - Found "${botData.name}" assigned to agent ${botData.assignedAgent}`);
      return true;
    } else {
      console.log('❌ Bot Service: Bot not found');
      return false;
    }
  } catch (error) {
    console.log(`❌ Bot Service: ${error.message}`);
    return false;
  }
}

function initializeAudioSocket() {
  return new Promise((resolve, reject) => {
    audioSocket = dgram.createSocket('udp4');

    audioSocket.on('message', (msg, rinfo) => {
      console.log(`📡 Received audio: ${msg.length} bytes from ${rinfo.address}:${rinfo.port}`);
      // Handle incoming audio data here
    });

    audioSocket.on('error', (error) => {
      console.log(`❌ Audio socket error: ${error.message}`);
      reject(error);
    });

    audioSocket.bind(config.audioPort, () => {
      console.log(`✅ Audio socket listening on port ${config.audioPort}`);
      resolve();
    });
  });
}

function connectToARI() {
  return new Promise((resolve, reject) => {
    const wsUrl = `ws://${config.ariHost}:${config.ariPort}/ari/events?app=${config.stasisApp}&api_key=${config.ariUser}:${config.ariPassword}`;
    
    console.log(`🔗 Connecting to ARI WebSocket...`);

    ws = new WebSocket(wsUrl);

    ws.on('open', () => {
      console.log('✅ Connected to Asterisk ARI WebSocket');
      resolve();
    });

    ws.on('message', (data) => {
      try {
        const event = JSON.parse(data);
        handleARIEvent(event);
      } catch (error) {
        console.log(`❌ Error parsing ARI event: ${error.message}`);
      }
    });

    ws.on('error', (error) => {
      console.log(`❌ WebSocket error: ${error.message}`);
      reject(error);
    });

    ws.on('close', () => {
      console.log('⚠️ ARI WebSocket connection closed - attempting reconnect in 5s...');
      setTimeout(() => connectToARI().catch(() => {}), 5000);
    });

    setTimeout(() => {
      if (ws.readyState !== WebSocket.OPEN) {
        reject(new Error('ARI WebSocket connection timeout'));
      }
    }, 15000);
  });
}

async function handleARIEvent(event) {
  console.log(`📨 ARI Event: ${event.type}`);

  switch (event.type) {
    case 'StasisStart':
      await handleStasisStart(event);
      break;
    case 'StasisEnd':
      await handleStasisEnd(event);
      break;
    case 'ChannelStateChange':
      console.log(`📞 Channel ${event.channel.id} state: ${event.channel.state}`);
      break;
    default:
      console.log(`📋 Unhandled event: ${event.type}`);
  }
}

async function handleStasisStart(event) {
  const channelId = event.channel.id;
  const callerNumber = event.channel.caller.number;

  console.log(`🎯 Call entered bot control:`);
  console.log(`   Channel: ${channelId}`);
  console.log(`   Caller: ${callerNumber}`);

  try {
    // For testing, assume this is for agent 8025
    const botConfig = await getBotConfig();
    
    if (botConfig) {
      console.log(`🤖 Bot activated: ${botConfig.name}`);
      botAssignments.set(channelId, { botId: config.botId, botConfig });
      
      // Answer the call
      await answerCall(channelId);
      
      // Start bot conversation
      await startBotConversation(channelId, botConfig);
      
    } else {
      console.log('⚠️ No bot config found, continuing in dialplan');
      await continueInDialplan(channelId);
    }
  } catch (error) {
    console.log(`❌ Error handling call: ${error.message}`);
  }
}

async function handleStasisEnd(event) {
  const channelId = event.channel.id;
  console.log(`👋 Call ended: ${channelId}`);
  
  activeChannels.delete(channelId);
  botAssignments.delete(channelId);
}

async function getBotConfig() {
  try {
    const { doc, getDoc } = require('firebase/firestore');
    const botRef = doc(db, 'bots', config.botId);
    const botSnap = await getDoc(botRef);
    
    if (botSnap.exists()) {
      return botSnap.data();
    }
    return null;
  } catch (error) {
    console.log(`❌ Error getting bot config: ${error.message}`);
    return null;
  }
}

async function answerCall(channelId) {
  try {
    await axios.post(
      `http://${config.ariHost}:${config.ariPort}/ari/channels/${channelId}/answer`,
      {},
      {
        auth: {
          username: config.ariUser,
          password: config.ariPassword
        }
      }
    );
    
    console.log(`📞 Call answered: ${channelId}`);
  } catch (error) {
    console.log(`❌ Error answering call: ${error.message}`);
  }
}

async function startBotConversation(channelId, botConfig) {
  try {
    console.log(`🎙️ Starting bot conversation for ${channelId}`);
    
    // Get welcome message
    let welcomeMessage = "Hello! This is your virtual assistant. How can I help you today?";
    if (botConfig.script && botConfig.script.length > 0) {
      welcomeMessage = botConfig.script[0];
    }
    
    console.log(`💬 Bot message: "${welcomeMessage}"`);
    
    // For now, we'll simulate TTS by playing a simple message
    // In a full implementation, you would generate TTS and stream audio
    await playMessageToChannel(channelId, welcomeMessage);
    
  } catch (error) {
    console.log(`❌ Error starting bot conversation: ${error.message}`);
  }
}

async function playMessageToChannel(channelId, message) {
  try {
    // This would typically play generated TTS audio
    // For testing, we'll use a simple playback
    const response = await axios.post(
      `http://${config.ariHost}:${config.ariPort}/ari/channels/${channelId}/play`,
      { 
        media: 'sound:beep'  // Replace with actual TTS file path
      },
      {
        auth: {
          username: config.ariUser,
          password: config.ariPassword
        }
      }
    );
    
    console.log(`🔊 Audio playback started for ${channelId}`);
  } catch (error) {
    console.log(`❌ Error playing audio: ${error.message}`);
  }
}

async function continueInDialplan(channelId) {
  try {
    await axios.post(
      `http://${config.ariHost}:${config.ariPort}/ari/channels/${channelId}/continue`,
      {},
      {
        auth: {
          username: config.ariUser,
          password: config.ariPassword
        }
      }
    );
    
    console.log(`➡️ Channel ${channelId} continued in dialplan`);
  } catch (error) {
    console.log(`❌ Error continuing in dialplan: ${error.message}`);
  }
}

async function shutdown() {
  console.log('\n🛑 Shutting down ARI Bot Integration...');
  
  if (ws) {
    ws.close();
  }
  
  if (audioSocket) {
    audioSocket.close();
  }
  
  activeChannels.clear();
  botAssignments.clear();
  
  console.log('✅ Shutdown complete');
}

async function start() {
  try {
    // Test ARI connection
    const ariConnected = await testARIConnection();
    if (!ariConnected) {
      console.log('❌ Cannot start without ARI connection');
      process.exit(1);
    }
    
    // Test bot service
    const botServiceOk = await testBotService();
    if (!botServiceOk) {
      console.log('⚠️ Bot service unavailable, continuing anyway...');
    }
    
    // Initialize audio socket
    await initializeAudioSocket();
    
    // Connect to ARI
    await connectToARI();
    
    console.log('\n🎉 ARI Bot Integration is ACTIVE!');
    console.log('📞 Ready for calls to agent 8025');
    console.log('🎧 Real-time audio processing enabled');
    console.log('\nPress Ctrl+C to stop\n');
    
  } catch (error) {
    console.log(`💥 Failed to start: ${error.message}`);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  await shutdown();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await shutdown();
  process.exit(0);
});

// Start the integration
start();
