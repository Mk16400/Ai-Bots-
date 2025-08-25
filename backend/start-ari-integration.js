#!/usr/bin/env node

/**
 * ViciDial ARI Bot Integration Startup Script
 * 
 * This script initializes and starts the ARI integration for real-time
 * bot audio processing with ViciDial calls.
 */

const path = require('path');
const fs = require('fs');
const ARIBotIntegration = require('./ari-bot-integration');
const logger = require('./utils/logger');

// Initialize Firebase before starting ARI integration
const { initializeApp } = require('firebase/app');
const { getFirestore } = require('firebase/firestore');

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBLQH1NKqRMzTh67MxpFWNT-DkKP3JlNZ8",
  authDomain: "alphonic-bots.firebaseapp.com",
  projectId: "alphonic-bots",
  storageBucket: "alphonic-bots.firebasestorage.app",
  messagingSenderId: "1088808973327",
  appId: "1:1088808973327:web:47e1ab8e1e5e3dd3a6da4d",
  measurementId: "G-MHRSRCNM7P"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Initialize Google Cloud credentials for TTS
process.env.GOOGLE_APPLICATION_CREDENTIALS = path.join(__dirname, '..', 'alphonic-bots-firebase-adminsdk-service-account-key.json');

logger.info('✅ Firebase initialized for ARI integration');
logger.info('✅ Google Cloud credentials configured for TTS');

async function checkPrerequisites() {
  logger.info('🔍 Checking prerequisites...');
  
  const checks = [
    {
      name: 'Bot Service',
      check: async () => {
        try {
          const botService = require('./services/botService');
          const testBot = await botService.getBotById('OMKsMGdUyQ0bQDajAtg9');
          return testBot && testBot.assignedAgent === '8025';
        } catch (error) {
          return false;
        }
      }
    },
    {
      name: 'TTS Service',
      check: async () => {
        try {
          const ttsService = require('./services/ttsService');
          return typeof ttsService.synthesizeSpeech === 'function';
        } catch (error) {
          return false;
        }
      }
    },
    {
      name: 'Firebase Connection',
      check: async () => {
        try {
          const { initializeApp, getApps } = require('firebase/app');
          const { getFirestore } = require('firebase/firestore');
          return getApps().length > 0;
        } catch (error) {
          return false;
        }
      }
    }
  ];

  for (const { name, check } of checks) {
    try {
      const result = await check();
      if (result) {
        logger.info(`✅ ${name}: OK`);
      } else {
        logger.error(`❌ ${name}: FAILED`);
        return false;
      }
    } catch (error) {
      logger.error(`❌ ${name}: ERROR - ${error.message}`);
      return false;
    }
  }

  return true;
}

async function displayConfiguration() {
  logger.info('\n🔧 ARI Bot Integration Configuration:');
  logger.info('=====================================');
  logger.info(`ARI Host: ${process.env.ARI_HOST || '138.201.82.40'}`);
  logger.info(`ARI Port: ${process.env.ARI_PORT || '8088'}`);
  logger.info(`ARI User: ${process.env.ARI_USER || 'asterisk'}`);
  logger.info(`Stasis App: voicebot-app`);
  logger.info(`Audio Port: 2750 (UDP)`);
  logger.info(`Target Agent: 8025`);
  logger.info(`Bot ID: OMKsMGdUyQ0bQDajAtg9`);
  logger.info(`Bot Name: ViciDial Live Test Bot`);
  logger.info('=====================================\n');
}

async function testARIConnection() {
  logger.info('🔗 Testing ARI connection...');
  
  try {
    const axios = require('axios');
    const ariHost = process.env.ARI_HOST || '138.201.82.40';
    const ariPort = process.env.ARI_PORT || '8088';
    const ariUser = process.env.ARI_USER || 'asterisk';
    const ariPassword = process.env.ARI_PASSWORD || 'asterisk';

    const response = await axios.get(
      `http://${ariHost}:${ariPort}/ari/asterisk/info`,
      {
        auth: {
          username: ariUser,
          password: ariPassword
        },
        timeout: 5000
      }
    );

    if (response.status === 200) {
      logger.info(`✅ ARI Connection: OK (Asterisk ${response.data.system.version})`);
      return true;
    } else {
      logger.error(`❌ ARI Connection: HTTP ${response.status}`);
      return false;
    }
  } catch (error) {
    logger.error(`❌ ARI Connection: ${error.message}`);
    if (error.code === 'ECONNREFUSED') {
      logger.error('   Make sure Asterisk is running and ARI is enabled');
      logger.error('   Check /etc/asterisk/ari.conf and /etc/asterisk/http.conf');
    }
    return false;
  }
}

async function displayInstructions() {
  logger.info('\n📋 Testing Instructions:');
  logger.info('========================');
  logger.info('1. Ensure ViciDial is running and agent 8025 is available');
  logger.info('2. Add the Asterisk configuration from asterisk-config/extensions-ari.conf');
  logger.info('3. Reload Asterisk dialplan: asterisk -rx "dialplan reload"');
  logger.info('4. Make a test call to agent 8025');
  logger.info('5. The bot will answer with: "Hello! Welcome to our service..."');
  logger.info('6. Speak to test speech recognition and responses');
  logger.info('7. Say "speak to a person" to test transfer functionality');
  logger.info('========================\n');
}

async function startIntegration() {
  try {
    logger.info('🚀 Starting ViciDial ARI Bot Integration...\n');

    // Display configuration
    await displayConfiguration();

    // Check prerequisites
    const prerequisitesPassed = await checkPrerequisites();
    if (!prerequisitesPassed) {
      logger.error('❌ Prerequisites check failed. Please ensure all services are running.');
      process.exit(1);
    }

    // Test ARI connection
    const ariConnected = await testARIConnection();
    if (!ariConnected) {
      logger.error('❌ ARI connection failed. Please check Asterisk configuration.');
      process.exit(1);
    }

    // Display instructions
    await displayInstructions();

    // Initialize and start ARI integration
    const ariBotIntegration = new ARIBotIntegration();
    
    await ariBotIntegration.initialize();

    logger.info('🎉 ARI Bot Integration is now ACTIVE!');
    logger.info('📞 Ready to handle calls to agent 8025');
    logger.info('🎧 Real-time audio processing enabled');
    logger.info('🤖 ViciDial Live Test Bot is standing by');
    logger.info('\nPress Ctrl+C to stop the integration\n');

    // Keep the process running
    process.on('SIGINT', async () => {
      logger.info('\n🛑 Stopping ARI Bot Integration...');
      await ariBotIntegration.shutdown();
      logger.info('✅ ARI Bot Integration stopped successfully');
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      logger.info('\n🛑 Stopping ARI Bot Integration...');
      await ariBotIntegration.shutdown();
      logger.info('✅ ARI Bot Integration stopped successfully');
      process.exit(0);
    });

    // Prevent the process from exiting
    setInterval(() => {
      // Heartbeat to keep process alive
    }, 30000);

  } catch (error) {
    logger.error('💥 Failed to start ARI Bot Integration:', error);
    process.exit(1);
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

// Start the integration
startIntegration();
