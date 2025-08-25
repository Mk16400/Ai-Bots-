const axios = require('axios');
require('dotenv').config();

const API_BASE_URL = 'http://localhost:5000/api';
const ADMIN_CREDENTIALS = {
  username: process.env.VICIDIAL_ADMIN_USER || 'admin',
  password: process.env.VICIDIAL_ADMIN_PASSWORD || 'admin123',
  userType: 'admin'
};

async function checkAvailableAgents() {
  try {
    console.log('🔍 Checking Available Agents in Vicidial');
    console.log('='.repeat(50));
    
    // Login as admin
    const loginResponse = await axios.post(`${API_BASE_URL}/auth/login`, ADMIN_CREDENTIALS);
    
    if (!loginResponse.data.success) {
      console.log('❌ Admin login failed');
      return;
    }
    
    const adminToken = loginResponse.data.token;
    console.log('✅ Admin login successful');
    
    // Get available agents
    const agentsResponse = await axios.get(`${API_BASE_URL}/bot-assignments/agents/available`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (agentsResponse.data.success) {
      console.log(`\\n📋 Found ${agentsResponse.data.total} available agents:`);
      console.log('='.repeat(50));
      
      for (const agent of agentsResponse.data.agents) {
        console.log(`🔹 Agent ID: ${agent.id || agent.userId}`);
        console.log(`   Name: ${agent.name || agent.fullName}`);
        console.log(`   Active: ${agent.active ? '✅' : '❌'}`);
        console.log(`   Type: ${agent.userType || 'agent'}`);
        console.log(`   Group: ${agent.group || 'N/A'}`);
        console.log('   ---');
      }
      
      console.log(`\\n💡 To test with a real agent, use one of the IDs above in your test.`);
      console.log(`💡 If no agents appear, make sure agents are created in your Vicidial admin panel.`);
      
    } else {
      console.log('❌ Failed to get agents:', agentsResponse.data.message);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data?.message || error.message);
  }
}

checkAvailableAgents().catch(console.error);
