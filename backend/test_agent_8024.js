require('dotenv').config();
const vicidialService = require('./services/vicidialService');

async function testAgent8024() {
  console.log('=== Testing Agent 8024 Assignment Issue ===\n');
  
  try {
    // Step 1: Admin Login
    console.log('1. Logging in as admin...');
    const adminSessionId = `test_admin_${Date.now()}`;
    
    const adminResult = await vicidialService.loginAdmin(
      adminSessionId,
      process.env.VICIDIAL_ADMIN_USER,
      process.env.VICIDIAL_ADMIN_PASSWORD
    );
    console.log('✅ Admin login successful');
    
    // Step 2: Get all agents
    console.log('\n2. Fetching all agents from Vicidial...');
    const agents = await vicidialService.getAgents(adminSessionId);
    console.log(`Found ${agents.length} agents total`);
    
    // Find agent 8024
    const agent8024 = agents.find(a => a.id === '8024' || a.userId === '8024');
    if (agent8024) {
      console.log('✅ Agent 8024 found:');
      console.log(`   Name: ${agent8024.name || agent8024.fullName}`);
      console.log(`   ID: ${agent8024.id}`);
      console.log(`   Status: ${agent8024.status}`);
      console.log(`   Active: ${agent8024.active}`);
      console.log(`   User Type: ${agent8024.userType}`);
      console.log(`   Level: ${agent8024.level}`);
    } else {
      console.log('❌ Agent 8024 not found in agents list');
      console.log('Available agent IDs:', agents.slice(0, 10).map(a => a.id).join(', '));
      return;
    }
    
    // Step 3: Get all campaigns
    console.log('\n3. Fetching campaigns...');
    const campaigns = await vicidialService.getCampaigns(adminSessionId);
    console.log(`Found ${campaigns.length} campaigns`);
    
    const campaign001 = campaigns.find(c => c.id === '001');
    if (campaign001) {
      console.log('✅ Campaign 001 found:');
      console.log(`   Name: ${campaign001.name}`);
      console.log(`   Active: ${campaign001.active}`);
    } else {
      console.log('❌ Campaign 001 not found');
      console.log('Available campaigns:', campaigns.slice(0, 5).map(c => `${c.id}: ${c.name}`).join(', '));
    }
    
    // Step 4: Attempt automated agent login
    console.log('\n4. Testing automated agent login for 8024...');
    try {
      const loginResult = await vicidialService.autoLoginAgentForBot('8024', '001');
      console.log('✅ Agent automated login successful:');
      console.log(`   Session ID: ${loginResult.sessionId}`);
      console.log(`   Agent ID: ${loginResult.agentId}`);
      console.log(`   Campaign: ${loginResult.campaignId}`);
      
      // Step 5: Wait and check if agent shows up in campaign
      console.log('\n5. Waiting 3 seconds then checking agent status...');
      
      setTimeout(async () => {
        try {
          const updatedAgents = await vicidialService.getAgents(adminSessionId);
          const updatedAgent8024 = updatedAgents.find(a => a.id === '8024' || a.userId === '8024');
          
          if (updatedAgent8024) {
            console.log('✅ Agent 8024 status after login:');
            console.log(`   Active: ${updatedAgent8024.active}`);
            console.log(`   Status: ${updatedAgent8024.status}`);
            
            if (updatedAgent8024.active) {
              console.log('\n🎉 SUCCESS: Agent 8024 is now active and should appear in campaign view!');
            } else {
              console.log('\n⚠️  ISSUE: Agent 8024 logged in but not showing as active in campaign');
              console.log('This might be why the agent doesn\'t appear in the campaign view.');
            }
          }
          
          // Cleanup
          await vicidialService.cleanup();
          process.exit(0);
        } catch (error) {
          console.error('❌ Error checking final status:', error.message);
          process.exit(1);
        }
      }, 3000);
      
    } catch (loginError) {
      console.error('❌ Automated agent login failed:', loginError.message);
      
      // Try manual agent login instead
      console.log('\n4b. Trying manual agent login...');
      try {
        const manualLoginResult = await vicidialService.loginAgent('8024', '8024', 'password');
        console.log('✅ Manual agent login successful:', manualLoginResult);
      } catch (manualError) {
        console.error('❌ Manual agent login also failed:', manualError.message);
      }
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack:', error.stack);
    process.exit(1);
  }
}

// Run the test
testAgent8024();
