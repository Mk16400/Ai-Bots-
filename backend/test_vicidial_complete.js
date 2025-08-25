const vicidialService = require('./services/vicidialService');
require('dotenv').config();

async function testVicidialComplete() {
    console.log('=== Testing Complete Vicidial Integration ===\n');
    
    try {
        // Test 1: Admin Login
        console.log('1. Testing Admin Login...');
        const adminUser = process.env.VICIDIAL_ADMIN_USER || '6666';
        const adminPass = process.env.VICIDIAL_ADMIN_PASS || 'donottell';
        
const adminSession = await vicidialService.loginAdmin(adminUser, adminPass);
        if (adminSession) {
            console.log('✓ Admin login successful');
            console.log('Session ID:', adminSession.substring(0, 20) + '...');
        } else {
            console.log('✗ Admin login failed');
            return;
        }
        
        // Test 2: Get Campaigns
        console.log('\n2. Testing Get Campaigns...');
const campaigns = await vicidialService.getCampaigns(adminSession);
        console.log('Campaigns retrieved:', campaigns.length);
        campaigns.forEach((campaign, index) => {
            console.log(`  ${index + 1}. ID: ${campaign.id}, Name: ${campaign.name}, Active: ${campaign.active}`);
        });
        
        // Test 3: Get Agents
        console.log('\n3. Testing Get Agents...');
const agents = await vicidialService.getAgents(adminSession);
        console.log('Agents retrieved:', agents.length);
        agents.slice(0, 5).forEach((agent, index) => {
            console.log(`  ${index + 1}. ID: ${agent.id}, Name: ${agent.name}, Status: ${agent.status}`);
        });
        if (agents.length > 5) {
            console.log(`  ... and ${agents.length - 5} more agents`);
        }
        
        // Test 4: Agent Login (if we have an agent to test)
        if (agents.length > 0) {
            console.log('\n4. Testing Agent Login...');
            const testAgent = agents.find(a => a.id && a.id.length >= 3) || agents[0];
            if (testAgent) {
                try {
const agentSession = await vicidialService.loginAgent(testAgent.id, '1234');
                    if (agentSession) {
                        console.log('✓ Agent login successful for agent:', testAgent.id);
                        console.log('Agent session ID:', agentSession.substring(0, 20) + '...');
                    } else {
                        console.log('✗ Agent login failed for agent:', testAgent.id);
                    }
                } catch (error) {
                    console.log('✗ Agent login error:', error.message);
                }
            }
        }
        
        // Test 5: Close Browser Session
        console.log('\n5. Testing Session Cleanup...');
await vicidialService.closeBrowser(adminSession);
        console.log('✓ Browser session closed');
        
        console.log('\n=== Test Summary ===');
        console.log(`✓ Admin login: SUCCESS`);
        console.log(`✓ Campaigns retrieved: ${campaigns.length}`);
        console.log(`✓ Agents retrieved: ${agents.length}`);
        console.log(`✓ Session cleanup: SUCCESS`);
        console.log('\n🎉 All core Vicidial integration tests passed!');
        
    } catch (error) {
        console.error('Test failed:', error);
        console.error('Stack:', error.stack);
    }
}

testVicidialComplete();
