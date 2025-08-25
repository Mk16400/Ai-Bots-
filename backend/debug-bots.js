const express = require('express');
const cors = require('cors');
require('dotenv').config();

// Import Firebase config and services
const { initializeFirebase, createDocument, getDocuments, COLLECTIONS } = require('./config/firebase');
const logger = require('./utils/logger');

// Initialize Firebase
console.log('Initializing Firebase...');
initializeFirebase();

const testBotAPI = async () => {
  try {
    console.log('\n=== Testing Bot API ===');
    
    // First, let's see if we can fetch existing bots
    console.log('Fetching existing bots...');
    const existingBots = await getDocuments(COLLECTIONS.BOTS);
    console.log('Existing bots:', existingBots.length);
    console.log('Bot data:', JSON.stringify(existingBots, null, 2));

    // If no bots exist, create some sample data
    if (existingBots.length === 0) {
      console.log('\nNo existing bots found. Creating sample bots...');
      
      const sampleBots = [
        {
          name: 'Customer Support Bot',
          description: 'Handles customer inquiries and support requests',
          voice: 'en-US-Wavenet-D',
          ttsConfig: {
            speakingRate: 1.0,
            pitch: 0.0,
            volumeGainDb: 0.0
          },
          sttConfig: 'en-US-telephony',
          script: 'Hello! Thank you for calling our customer support. How can I help you today?',
          intents: [
            {
              name: 'greeting',
              keywords: ['hello', 'hi', 'good morning', 'good afternoon'],
              action: 'continue',
              response: 'Hello! How can I assist you today?'
            },
            {
              name: 'billing_inquiry',
              keywords: ['bill', 'billing', 'payment', 'charge'],
              action: 'collect_info',
              response: 'I can help you with billing inquiries. Can you please provide your account number?'
            }
          ],
          isActive: false,
          assignedAgent: null,
          campaign: null,
          callActions: {
            onWelcome: 'continue',
            onNoResponse: 'repeat',
            onUnknownInput: 'clarify',
            onIntentMatch: 'execute',
            maxRetries: 3
          },
          settings: {
            conversationTimeout: 30000,
            silenceTimeout: 5000,
            maxConversationDuration: 300000,
            enableInterruption: true
          }
        },
        {
          name: 'Sales Bot',
          description: 'Handles sales inquiries and lead qualification',
          voice: 'en-US-Wavenet-F',
          ttsConfig: {
            speakingRate: 1.1,
            pitch: 0.2,
            volumeGainDb: 0.0
          },
          sttConfig: 'en-US-telephony',
          script: 'Hello! Thank you for your interest in our products. How can I help you today?',
          intents: [
            {
              name: 'product_inquiry',
              keywords: ['product', 'service', 'price', 'cost'],
              action: 'collect_info',
              response: 'I would be happy to tell you about our products. What specific information are you looking for?'
            }
          ],
          isActive: true,
          assignedAgent: 'agent001',
          campaign: 'sales_campaign_2025',
          callActions: {
            onWelcome: 'continue',
            onNoResponse: 'repeat',
            onUnknownInput: 'clarify',
            onIntentMatch: 'execute',
            maxRetries: 3
          },
          settings: {
            conversationTimeout: 45000,
            silenceTimeout: 7000,
            maxConversationDuration: 600000,
            enableInterruption: true
          }
        }
      ];

      for (const bot of sampleBots) {
        const botId = await createDocument(COLLECTIONS.BOTS, bot);
        console.log(`Created bot: ${bot.name} with ID: ${botId}`);
      }

      console.log('\nSample bots created successfully!');
      
      // Fetch again to confirm
      const newBots = await getDocuments(COLLECTIONS.BOTS);
      console.log('New bots count:', newBots.length);
    }

    console.log('\n=== Bot API Test Complete ===');
    
  } catch (error) {
    console.error('Error testing bot API:', error);
  }
};

const testBackendConnection = async () => {
  console.log('\n=== Testing Backend Connection ===');
  
  const app = express();
  app.use(cors());
  app.use(express.json());

  // Health check endpoint
  app.get('/health', (req, res) => {
    res.json({
      status: 'OK',
      timestamp: new Date().toISOString(),
      service: 'debug-backend'
    });
  });

  // Simple bot endpoint without auth for testing
  app.get('/api/bots/test', async (req, res) => {
    try {
      const bots = await getDocuments(COLLECTIONS.BOTS);
      res.json({
        success: true,
        message: 'Bots fetched successfully',
        count: bots.length,
        bots: bots
      });
    } catch (error) {
      console.error('Error in test endpoint:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  const server = app.listen(5001, () => {
    console.log('Debug server running on http://localhost:5001');
    console.log('Test the bot endpoint: http://localhost:5001/api/bots/test');
    console.log('Press Ctrl+C to stop the server');
  });

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log('\nShutting down debug server...');
    server.close(() => {
      console.log('Debug server stopped.');
      process.exit(0);
    });
  });
};

// Run the tests
const main = async () => {
  try {
    await testBotAPI();
    await testBackendConnection();
  } catch (error) {
    console.error('Main error:', error);
    process.exit(1);
  }
};

main();
