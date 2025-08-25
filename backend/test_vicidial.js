require('dotenv').config();
const { v4: uuidv4 } = require('uuid');
const vicidialService = require('./services/vicidialService');

async function testVicidial() {
  console.log('📞 Testing Vicidial Integration...');
  console.log('Admin URL:', process.env.VICIDIAL_ADMIN_URL);
  console.log('Agent URL:', process.env.VICIDIAL_AGENT_URL);
  
  const adminSessionId = uuidv4();
  const agentSessionId = uuidv4();
  
  try {
    // Test admin login
    console.log('\n👤 Testing Admin Login...');
    const adminLogin = await vicidialService.loginAdmin(
      adminSessionId,
      process.env.VICIDIAL_ADMIN_USER,
      process.env.VICIDIAL_ADMIN_PASSWORD
    );
    
    if (adminLogin.success) {
      console.log('✅ Admin login successful');
      console.log('  Session ID:', adminLogin.sessionId);
      console.log('  User Type:', adminLogin.userType);
      
      // Test getting campaigns
      console.log('\n📋 Testing Campaign Retrieval...');
      try {
        const campaigns = await vicidialService.getCampaigns(adminSessionId);
        console.log(`✅ Found ${campaigns.length} campaigns`);
        
        if (campaigns.length > 0) {
          console.log('📋 Available campaigns:');
          campaigns.slice(0, 5).forEach(campaign => {
            console.log(`  • ${campaign.id}: ${campaign.name}`);
          });
        }
      } catch (campaignError) {
        console.error('❌ Failed to get campaigns:', campaignError.message);
      }
      
      // Test getting agents
      console.log('\n👥 Testing Agent Retrieval...');
      try {
        const agents = await vicidialService.getAgents(adminSessionId);
        console.log(`✅ Found ${agents.length} agents`);
        
        if (agents.length > 0) {
          console.log('📋 Available agents:');
          agents.slice(0, 5).forEach(agent => {
            console.log(`  • ${agent.id}: ${agent.name} (${agent.status})`);
          });
        }
      } catch (agentError) {
        console.error('❌ Failed to get agents:', agentError.message);
      }
      
    } else {
      console.error('❌ Admin login failed');
    }
    
    // Test agent login
    console.log('\n🎧 Testing Agent Login...');
    try {
      const agentLogin = await vicidialService.loginAgent(
        agentSessionId,
        '8001', // First agent
        'hello123'
      );
      
      if (agentLogin.success) {
        console.log('✅ Agent login successful');
        console.log('  Session ID:', agentLogin.sessionId);
        console.log('  Vicidial Session ID:', agentLogin.vicidialSessionId);
        console.log('  User Type:', agentLogin.userType);
        
        // Test getting call status
        console.log('\n📊 Testing Call Status...');
        try {
          const callStatus = await vicidialService.getCallStatus(agentSessionId);
          console.log('✅ Call status retrieved:', callStatus);
        } catch (statusError) {
          console.log('⚠️  Call status test (expected to fail without active call):', statusError.message);
        }
        
      } else {
        console.error('❌ Agent login failed');
      }
    } catch (agentError) {
      console.error('❌ Agent login error:', agentError.message);
    }
    
    console.log('\n🎉 Vicidial test completed!');
    
  } catch (error) {
    console.error('❌ Vicidial test failed:', error.message);
    
    if (error.message.includes('ECONNREFUSED')) {
      console.log('\n💡 This error usually means:');
      console.log('1. The Vicidial server is not accessible');
      console.log('2. Check if the URLs are correct in .env file');
      console.log('3. Verify network connectivity');
    }
    
    if (error.message.includes('Login failed')) {
      console.log('\n💡 This error usually means:');
      console.log('1. Invalid credentials');
      console.log('2. Check VICIDIAL_ADMIN_USER and VICIDIAL_ADMIN_PASSWORD');
      console.log('3. Verify agent credentials (8001-8030 with password hello123)');
    }
    
    if (error.message.includes('timeout')) {
      console.log('\n💡 This error usually means:');
      console.log('1. The request is taking too long');
      console.log('2. The server might be overloaded');
      console.log('3. Network latency issues');
    }
    
  } finally {
    // Clean up sessions
    console.log('\n🧹 Cleaning up sessions...');
    try {
      await vicidialService.closeBrowser(adminSessionId);
      await vicidialService.closeBrowser(agentSessionId);
      console.log('✅ Sessions cleaned up');
    } catch (cleanupError) {
      console.log('⚠️  Session cleanup error:', cleanupError.message);
    }
  }
}

testVicidial();
