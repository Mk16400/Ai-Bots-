const axios = require('axios');

const BASE_URL = 'http://localhost:5000';

async function testBasicServer() {
  console.log('🧪 Testing Basic Server Functionality...');
  
  try {
    // Test health endpoint
    console.log('\n📋 Testing Health Check...');
    const healthResponse = await axios.get(`${BASE_URL}/health`);
    console.log('✅ Health check successful:', healthResponse.data);
    
    // Test admin login
    console.log('\n👤 Testing Admin Login...');
    const adminLogin = await axios.post(`${BASE_URL}/api/auth/login`, {
      username: '9999',
      password: 'i6yhtrhgfh',
      userType: 'admin'
    });
    console.log('✅ Admin login successful:', adminLogin.data);
    
    const adminToken = adminLogin.data.token;
    
    // Test agent login
    console.log('\n🎧 Testing Agent Login...');
    const agentLogin = await axios.post(`${BASE_URL}/api/auth/login`, {
      username: '8001',
      password: 'hello123',
      userType: 'agent'
    });
    console.log('✅ Agent login successful:', agentLogin.data);
    
    // Test getting campaigns
    console.log('\n📋 Testing Get Campaigns...');
    const campaignsResponse = await axios.get(`${BASE_URL}/api/vicidial/campaigns`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log('✅ Get campaigns successful:', campaignsResponse.data);
    
    // Test getting agents
    console.log('\n👥 Testing Get Agents...');
    const agentsResponse = await axios.get(`${BASE_URL}/api/vicidial/agents`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log('✅ Get agents successful:', agentsResponse.data);
    
    // Test getting bots
    console.log('\n🤖 Testing Get Bots...');
    const botsResponse = await axios.get(`${BASE_URL}/api/bots`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log('✅ Get bots successful:', botsResponse.data);
    
    // Test creating a bot
    console.log('\n🛠️  Testing Create Bot...');
    const createBotResponse = await axios.post(`${BASE_URL}/api/bots`, {
      name: 'Test Bot',
      description: 'A test bot for server testing',
      voice: 'en-US-Standard-A',
      script: 'Hello! This is a test bot.',
      intents: [
        {
          name: 'greeting',
          keywords: ['hello', 'hi'],
          action: 'continue',
          response: 'Hello there!'
        }
      ]
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log('✅ Create bot successful:', createBotResponse.data);
    
    console.log('\n🎉 All basic server tests passed!');
    console.log('\n📝 Summary:');
    console.log('✅ Health check working');
    console.log('✅ Authentication working');
    console.log('✅ Mock Vicidial endpoints working');
    console.log('✅ Bot management endpoints working');
    console.log('\n🔧 Next Steps:');
    console.log('1. Configure Firebase credentials');
    console.log('2. Setup Google Cloud APIs');
    console.log('3. Fix Vicidial integration');
    console.log('4. Test full backend integration');
    
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
    
    if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Server is not running. Start it with:');
      console.log('node test_server.js');
    }
  }
}

testBasicServer();
