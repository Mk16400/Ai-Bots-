#!/usr/bin/env node

/**
 * Mock ViciDial ARI Bot Integration
 * 
 * This simulates the real-time bot audio processing for testing purposes
 * when the actual Asterisk server is not accessible.
 */

const path = require('path');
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

console.log('🎭 Mock ARI Bot Integration Starting...\n');

const config = {
  botId: 'OMKsMGdUyQ0bQDajAtg9',
  audioPort: 2750
};

let audioSocket = null;
let simulationInterval = null;

console.log('🔧 Mock Configuration:');
console.log('=======================');
console.log('Mode: SIMULATION');
console.log(`Audio Port: ${config.audioPort}`);
console.log(`Bot ID: ${config.botId}`);
console.log('Target Agent: 8025');
console.log('=======================\n');

async function testBotService() {
  console.log('🤖 Testing bot service...');
  
  try {
    const { doc, getDoc } = require('firebase/firestore');
    const botRef = doc(db, 'bots', config.botId);
    const botSnap = await getDoc(botRef);
    
    if (botSnap.exists()) {
      const botData = botSnap.data();
      console.log(`✅ Bot Service: OK`);
      console.log(`   Bot Name: "${botData.name}"`);
      console.log(`   Assigned Agent: ${botData.assignedAgent}`);
      console.log(`   Voice: ${botData.voice}`);
      console.log(`   Script Lines: ${botData.script?.length || 0}`);
      if (botData.script && botData.script.length > 0) {
        console.log(`   First Message: "${botData.script[0].substring(0, 60)}..."`);
      }
      return botData;
    } else {
      console.log('❌ Bot Service: Bot not found');
      return null;
    }
  } catch (error) {
    console.log(`❌ Bot Service: ${error.message}`);
    return null;
  }
}

function initializeAudioSocket() {
  return new Promise((resolve, reject) => {
    audioSocket = dgram.createSocket('udp4');

    audioSocket.on('message', (msg, rinfo) => {
      console.log(`📡 Received audio: ${msg.length} bytes from ${rinfo.address}:${rinfo.port}`);
      // In real implementation, this would process incoming audio for STT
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

function simulateIncomingCall() {
  const mockChannelId = `mock-channel-${Date.now()}`;
  const callerNumber = '555-123-4567';
  
  console.log('\n🎯 SIMULATING INCOMING CALL:');
  console.log('============================');
  console.log(`📞 Channel: ${mockChannelId}`);
  console.log(`📱 Caller: ${callerNumber}`);
  console.log(`🎯 Target: Agent 8025`);
  console.log('============================');
  
  return { channelId: mockChannelId, callerNumber };
}

async function simulateBotActivation(callInfo, botConfig) {
  const { channelId, callerNumber } = callInfo;
  
  console.log(`\n🤖 BOT ACTIVATION SEQUENCE:`);
  console.log('=============================');
  console.log(`✅ Bot "${botConfig.name}" activated`);
  console.log(`📞 Answering call from ${callerNumber}`);
  
  // Simulate call answering delay
  await new Promise(resolve => setTimeout(resolve, 1000));
  console.log(`✅ Call answered on channel ${channelId}`);
  
  // Simulate audio bridge setup
  await new Promise(resolve => setTimeout(resolve, 500));
  console.log(`✅ Audio bridge established`);
  console.log(`🎧 Real-time audio processing active`);
  
  return true;
}

async function simulateBotConversation(callInfo, botConfig) {
  const { channelId } = callInfo;
  
  console.log(`\n🎙️ BOT CONVERSATION SIMULATION:`);
  console.log('================================');
  
  if (botConfig.script && botConfig.script.length > 0) {
    const welcomeMessage = botConfig.script[0];
    console.log(`🗣️ Bot says: "${welcomeMessage}"`);
    console.log(`🎵 TTS Voice: ${botConfig.voice} (WaveNet)`);
    console.log(`🔊 Audio Config: WAV/8kHz/Telephony-optimized`);
    
    // Simulate TTS generation
    await new Promise(resolve => setTimeout(resolve, 1500));
    console.log(`✅ TTS audio generated and playing to caller`);
    
    // Simulate conversation flow
    await new Promise(resolve => setTimeout(resolve, 2000));
    console.log(`👂 Listening for caller response...`);
    
    // Simulate caller responses and bot reactions
    const mockResponses = [
      { caller: "[Caller speaks: 'Hello, yes I'm interested']", bot: "Great! I'm here to help you learn about our offerings. Can I get your name?" },
      { caller: "[Caller speaks: 'My name is John']", bot: "Nice to meet you, John! Let me tell you about our services..." },
      { caller: "[Caller speaks: 'Can I speak to a person?']", bot: "Of course! Let me transfer you to one of our specialists." }
    ];
    
    for (const exchange of mockResponses) {
      await new Promise(resolve => setTimeout(resolve, 3000));
      console.log(`📞 ${exchange.caller}`);
      console.log(`🔍 STT processed speech -> Intent recognition`);
      
      await new Promise(resolve => setTimeout(resolve, 1000));
      console.log(`🤖 Bot responds: "${exchange.bot}"`);
      console.log(`🔊 Playing TTS response...`);
      
      if (exchange.caller.includes('speak to a person')) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        console.log(`📞 Initiating transfer to human agent...`);
        console.log(`✅ Transfer completed - Bot conversation ended`);
        break;
      }
    }
  }
}

async function simulateCallFlow() {
  // Simulate incoming call
  const callInfo = simulateIncomingCall();
  
  // Get bot configuration
  const botConfig = await testBotService();
  if (!botConfig) {
    console.log('❌ Cannot simulate without bot configuration');
    return;
  }
  
  // Simulate bot activation
  await simulateBotActivation(callInfo, botConfig);
  
  // Simulate bot conversation
  await simulateBotConversation(callInfo, botConfig);
  
  console.log('\n🎉 CALL SIMULATION COMPLETED');
  console.log('=============================');
  console.log('✅ Real-time audio processing demonstrated');
  console.log('✅ Bot conversation flow completed');
  console.log('✅ Transfer to human agent successful');
  console.log('=============================\n');
}

async function startContinuousSimulation() {
  console.log('🔄 Starting continuous call simulation...');
  console.log('   (New simulated call every 30 seconds)');
  console.log('   Press Ctrl+C to stop\n');
  
  // Run first simulation immediately
  await simulateCallFlow();
  
  // Then run every 30 seconds
  simulationInterval = setInterval(async () => {
    console.log('\n📞 --- NEW SIMULATED CALL ---\n');
    await simulateCallFlow();
  }, 30000);
}

async function shutdown() {
  console.log('\n🛑 Shutting down Mock ARI Integration...');
  
  if (simulationInterval) {
    clearInterval(simulationInterval);
  }
  
  if (audioSocket) {
    audioSocket.close();
  }
  
  console.log('✅ Mock shutdown complete');
}

async function start() {
  try {
    console.log('🧪 This is a MOCK/SIMULATION of the ARI Bot Integration');
    console.log('🎯 Demonstrates real-time audio processing capabilities');
    console.log('📞 Shows how calls to agent 8025 would be handled\n');
    
    // Test bot service
    const botConfig = await testBotService();
    if (!botConfig) {
      console.log('❌ Cannot start without bot configuration');
      process.exit(1);
    }
    
    // Initialize audio socket (for demonstration)
    await initializeAudioSocket();
    
    console.log('\n🎉 Mock ARI Bot Integration is ACTIVE!');
    console.log('📞 Simulating calls to agent 8025');
    console.log('🎧 Demonstrating real-time audio processing');
    console.log('🤖 Using ViciDial Live Test Bot\n');
    
    // Start simulation
    await startContinuousSimulation();
    
  } catch (error) {
    console.log(`💥 Failed to start mock: ${error.message}`);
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

// Start the mock integration
start();
