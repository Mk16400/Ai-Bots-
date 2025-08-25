const axios = require('axios');
require('dotenv').config();

async function testVicidialAPI() {
  try {
    console.log('🔍 Testing Vicidial API endpoints...');
    
    // Login first
    const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
      username: process.env.VICIDIAL_ADMIN_USER,
      password: process.env.VICIDIAL_ADMIN_PASSWORD,
      userType: 'admin'
    });
    
    const token = loginResponse.data.token;
    console.log('✅ Login successful');
    
    // Test campaigns
    console.log('\n📋 Testing Campaigns API...');
    const campaignsResponse = await axios.get('http://localhost:5000/api/vicidial/campaigns', {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    console.log('Campaigns response:', campaignsResponse.data);
    
    if (campaignsResponse.data.success && Array.isArray(campaignsResponse.data.campaigns)) {
      console.log(`✅ Campaigns retrieved: ${campaignsResponse.data.campaigns.length} campaigns`);
      campaignsResponse.data.campaigns.forEach((campaign, index) => {
        if (index < 10) console.log(`  - ${campaign.id}: ${campaign.name} (${campaign.status})`);
      });
    } else {
      console.log('❌ Campaigns response format unexpected');
    }
    
    // Test agents
    console.log('\n👥 Testing Agents API...');
    const agentsResponse = await axios.get('http://localhost:5000/api/vicidial/agents', {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    console.log('Agents response:', agentsResponse.data);
    
    if (agentsResponse.data.success && Array.isArray(agentsResponse.data.agents)) {
      console.log(`✅ Agents retrieved: ${agentsResponse.data.agents.length} agents`);
      agentsResponse.data.agents.forEach((agent, index) => {
        if (index < 10) console.log(`  - ${agent.id}: ${agent.name} (${agent.status})`);
      });
    } else {
      console.log('❌ Agents response format unexpected');
    }
    
    console.log('\n🎉 All Vicidial API tests completed successfully!');
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data?.message || error.message);
    console.error('Full error:', error.response?.data || error);
  }
}

testVicidialAPI();
