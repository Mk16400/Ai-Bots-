const axios = require('axios');

const BASE_URL = 'http://localhost:5000';

// Test credentials
const adminCredentials = {
  username: '9999',
  password: 'i6yhtrhgfh',
  userType: 'admin'
};

const agentCredentials = {
  username: '8001',
  password: 'hello123',
  userType: 'agent'
};

let adminToken = null;
let agentToken = null;

// Helper function to make authenticated requests
const makeRequest = async (method, endpoint, data = null, token = null) => {
  try {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      headers: {}
    };

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    return response.data;
  } catch (error) {
    console.error(`Error in ${method} ${endpoint}:`, error.response?.data || error.message);
    throw error;
  }
};

// Test functions
const testHealthCheck = async () => {
  console.log('\n=== Testing Health Check ===');
  try {
    const response = await makeRequest('GET', '/health');
    console.log('✓ Health check passed:', response);
  } catch (error) {
    console.error('✗ Health check failed');
  }
};

const testAdminLogin = async () => {
  console.log('\n=== Testing Admin Login ===');
  try {
    const response = await makeRequest('POST', '/api/auth/login', adminCredentials);
    adminToken = response.token;
    console.log('✓ Admin login successful:', response.user);
    return true;
  } catch (error) {
    console.error('✗ Admin login failed');
    return false;
  }
};

const testAgentLogin = async () => {
  console.log('\n=== Testing Agent Login ===');
  try {
    const response = await makeRequest('POST', '/api/auth/login', agentCredentials);
    agentToken = response.token;
    console.log('✓ Agent login successful:', response.user);
    return true;
  } catch (error) {
    console.error('✗ Agent login failed');
    return false;
  }
};

const testGetCampaigns = async () => {
  console.log('\n=== Testing Get Campaigns ===');
  try {
    const response = await makeRequest('GET', '/api/vicidial/campaigns', null, adminToken);
    console.log('✓ Get campaigns successful:', response.campaigns);
  } catch (error) {
    console.error('✗ Get campaigns failed');
  }
};

const testGetAgents = async () => {
  console.log('\n=== Testing Get Agents ===');
  try {
    const response = await makeRequest('GET', '/api/vicidial/agents', null, adminToken);
    console.log('✓ Get agents successful:', response.agents);
  } catch (error) {
    console.error('✗ Get agents failed');
  }
};

const testCreateBot = async () => {
  console.log('\n=== Testing Create Bot ===');
  try {
    const botData = {
      name: 'Test Bot',
      description: 'A test bot for API testing',
      voice: 'en-US-Standard-A',
      script: 'Hello! Welcome to our service. How can I help you today?',
      intents: [
        {
          name: 'greeting',
          keywords: ['hello', 'hi', 'hey'],
          action: 'continue',
          response: 'Hello! How can I assist you?'
        },
        {
          name: 'goodbye',
          keywords: ['bye', 'goodbye', 'thank you'],
          action: 'end_call',
          response: 'Thank you for calling. Have a great day!'
        }
      ]
    };

    const response = await makeRequest('POST', '/api/bots', botData, adminToken);
    console.log('✓ Create bot successful:', response.bot);
    return response.bot.id;
  } catch (error) {
    console.error('✗ Create bot failed');
    return null;
  }
};

const testGetBots = async () => {
  console.log('\n=== Testing Get Bots ===');
  try {
    const response = await makeRequest('GET', '/api/bots', null, adminToken);
    console.log('✓ Get bots successful:', response.bots);
    return response.bots;
  } catch (error) {
    console.error('✗ Get bots failed');
    return [];
  }
};

const testAssignBotToAgent = async (botId, agentId) => {
  console.log('\n=== Testing Assign Bot to Agent ===');
  try {
    const response = await makeRequest('POST', `/api/bots/${botId}/assign`, 
      { agentId: agentId }, 
      adminToken
    );
    console.log('✓ Assign bot to agent successful:', response.assignment);
  } catch (error) {
    console.error('✗ Assign bot to agent failed');
  }
};

const testTTSVoices = async () => {
  console.log('\n=== Testing TTS Voices ===');
  try {
    const response = await makeRequest('GET', '/api/tts/voices', null, adminToken);
    console.log('✓ Get TTS voices successful:', response.presets.slice(0, 3)); // Show first 3 only
  } catch (error) {
    console.error('✗ Get TTS voices failed');
  }
};

const testTTSSynthesize = async () => {
  console.log('\n=== Testing TTS Synthesize ===');
  try {
    const response = await makeRequest('POST', '/api/tts/test', 
      { voice: 'en-US-Standard-A' }, 
      adminToken
    );
    console.log('✓ TTS synthesize successful - audio length:', response.audioData.audio.length);
  } catch (error) {
    console.error('✗ TTS synthesize failed');
  }
};

const testVicidialConnection = async () => {
  console.log('\n=== Testing Vicidial Connection ===');
  try {
    const response = await makeRequest('GET', '/api/vicidial/test-connection', null, adminToken);
    console.log('✓ Vicidial connection test successful:', response.message);
  } catch (error) {
    console.error('✗ Vicidial connection test failed');
  }
};

// Main test function
const runTests = async () => {
  console.log('🚀 Starting API Tests...');
  
  // Basic tests
  await testHealthCheck();
  
  // Authentication tests
  const adminLoginSuccess = await testAdminLogin();
  const agentLoginSuccess = await testAgentLogin();
  
  if (!adminLoginSuccess) {
    console.error('❌ Admin login failed - skipping admin-only tests');
    return;
  }
  
  // Vicidial tests
  await testVicidialConnection();
  await testGetCampaigns();
  await testGetAgents();
  
  // Bot management tests
  const botId = await testCreateBot();
  const bots = await testGetBots();
  
  if (botId && bots.length > 0) {
    // Try to assign bot to the first available agent
    const agents = await makeRequest('GET', '/api/vicidial/agents', null, adminToken);
    if (agents.success && agents.agents.length > 0) {
      await testAssignBotToAgent(botId, agents.agents[0].id);
    }
  }
  
  // TTS tests
  await testTTSVoices();
  await testTTSSynthesize();
  
  console.log('\n🎉 API Tests completed!');
};

// Run tests if this file is executed directly
if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = {
  runTests,
  testHealthCheck,
  testAdminLogin,
  testAgentLogin,
  testGetCampaigns,
  testGetAgents,
  testCreateBot,
  testGetBots,
  testAssignBotToAgent,
  testTTSVoices,
  testTTSSynthesize,
  testVicidialConnection
};
