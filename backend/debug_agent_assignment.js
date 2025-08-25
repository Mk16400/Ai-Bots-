const vicidialService = require('./services/vicidialService');
const botAssignmentService = require('./services/botAssignmentService');
const logger = require('./utils/logger');

async function debugAgentAssignment() {
  try {
    console.log('=== Debug Agent Assignment Issue ===');
    
    // Step 1: Test admin login
    console.log('\n1. Testing admin login...');
    const adminSessionId = `debug_admin_${Date.now()}`;
    
    try {
      const adminLoginResult = await vicidialService.loginAdmin(
        adminSessionId,
        process.env.VICIDIAL_ADMIN_USER,
        process.env.VICIDIAL_ADMIN_PASSWORD
      );
      console.log('✅ Admin login successful:', adminLoginResult);
    } catch (adminError) {
      console.error('❌ Admin login failed:', adminError.message);
      return;
    }

    // Step 2: Get agents from Vicidial
    console.log('\n2. Fetching agents from Vicidial...');
    try {
      const agents = await vicidialService.getAgents(adminSessionId);
      console.log(`✅ Found ${agents.length} agents in Vicidial:`);
      agents.forEach(agent => {
        console.log(`  - ${agent.id}: ${agent.name} (${agent.status}) - Active: ${agent.active}`);
      });
      
      // Check if agent 8024 exists
      const agent8024 = agents.find(a => a.id === '8024');
      if (agent8024) {
        console.log(`✅ Agent 8024 found: ${agent8024.name} - Active: ${agent8024.active}`);
      } else {
        console.log('❌ Agent 8024 not found in Vicidial agents list');
        console.log('Available agents:', agents.map(a => a.id).join(', '));
        return;
      }
    } catch (agentsError) {
      console.error('❌ Failed to get agents:', agentsError.message);
      return;
    }

    // Step 3: Get campaigns from Vicidial
    console.log('\n3. Fetching campaigns from Vicidial...');
    try {
      const campaigns = await vicidialService.getCampaigns(adminSessionId);
      console.log(`✅ Found ${campaigns.length} campaigns in Vicidial:`);
      campaigns.forEach(campaign => {
        console.log(`  - ${campaign.id}: ${campaign.name} - Active: ${campaign.active}`);
      });
      
      // Check if campaign 001 exists
      const campaign001 = campaigns.find(c => c.id === '001');
      if (campaign001) {
        console.log(`✅ Campaign 001 found: ${campaign001.name} - Active: ${campaign001.active}`);
      } else {
        console.log('❌ Campaign 001 not found in Vicidial campaigns list');
        console.log('Available campaigns:', campaigns.map(c => c.id).join(', '));
      }
    } catch (campaignsError) {
      console.error('❌ Failed to get campaigns:', campaignsError.message);
    }

    // Step 4: Test automated agent login
    console.log('\n4. Testing automated agent login for agent 8024...');
    try {
      const agentLoginResult = await vicidialService.autoLoginAgentForBot('8024', '001');
      console.log('✅ Agent automated login result:', agentLoginResult);
      
      // Check if the session was created
      const sessionInfo = vicidialService.getSessionInfo(agentLoginResult.sessionId);
      if (sessionInfo) {
        console.log('✅ Agent session created:', sessionInfo);
      } else {
        console.log('❌ Agent session not found after login');
      }
    } catch (loginError) {
      console.error('❌ Agent automated login failed:', loginError.message);
      console.error('Full error:', loginError);
    }

    // Step 5: Check if agent appears in campaign view after login
    console.log('\n5. Checking agents in campaign after login...');
    try {
      // Wait a moment for the agent to appear
      setTimeout(async () => {
        try {
          const agentsAfterLogin = await vicidialService.getAgents(adminSessionId);
          const agent8024AfterLogin = agentsAfterLogin.find(a => a.id === '8024');
          
          if (agent8024AfterLogin && agent8024AfterLogin.active) {
            console.log('✅ Agent 8024 now appears as active:', agent8024AfterLogin);
          } else {
            console.log('❌ Agent 8024 still not showing as active in campaign view');
            console.log('Current agent status:', agent8024AfterLogin);
          }
          
          // Clean up
          await vicidialService.cleanup();
        } catch (recheckError) {
          console.error('❌ Failed to recheck agents:', recheckError.message);
        }
      }, 5000);
      
    } catch (error) {
      console.error('❌ Error in final check:', error.message);
    }

  } catch (error) {
    console.error('❌ Debug failed:', error);
  }
}

// Run the debug
debugAgentAssignment().catch(console.error);
