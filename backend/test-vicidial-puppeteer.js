const VicidialService = require('./services/vicidialService');
require('dotenv').config();

console.log('Testing Puppeteer-based Vicidial Service...');
console.log('VICIDIAL_ADMIN_URL:', process.env.VICIDIAL_ADMIN_URL);
console.log('VICIDIAL_AGENT_URL:', process.env.VICIDIAL_AGENT_URL);
console.log('VICIDIAL_ADMIN_USER:', process.env.VICIDIAL_ADMIN_USER);
console.log('VICIDIAL_ADMIN_PASSWORD:', process.env.VICIDIAL_ADMIN_PASSWORD ? 'SET' : 'NOT SET');

async function testVicidialService() {
    const vicidialService = VicidialService;
    
    try {
        console.log('\n=== Testing Admin Login ===');
        const adminLoginResult = await vicidialService.loginAdmin();
        console.log('Admin Login Result:', adminLoginResult);
        
        if (adminLoginResult.success) {
            console.log('✅ Admin login successful');
            
            console.log('\n=== Testing Get Campaigns ===');
            const campaigns = await vicidialService.getCampaigns();
            console.log('Campaigns found:', campaigns.length);
            
            if (campaigns.length > 0) {
                console.log('✅ Campaigns retrieved successfully');
                console.log('Sample campaigns:');
                campaigns.slice(0, 3).forEach((campaign, index) => {
                    console.log(`  ${index + 1}. ${campaign.name} (ID: ${campaign.id})`);
                });
            } else {
                console.log('⚠️  No campaigns found');
            }
            
            console.log('\n=== Testing Get Agents ===');
            const agents = await vicidialService.getAgents();
            console.log('Agents found:', agents.length);
            
            if (agents.length > 0) {
                console.log('✅ Agents retrieved successfully');
                console.log('Sample agents:');
                agents.slice(0, 5).forEach((agent, index) => {
                    console.log(`  ${index + 1}. ${agent.name} (ID: ${agent.id}) - Status: ${agent.status}`);
                });
            } else {
                console.log('⚠️  No agents found');
            }
        } else {
            console.log('❌ Admin login failed:', adminLoginResult.error);
        }
        
        console.log('\n=== Testing Agent Login ===');
        const agentLoginResult = await vicidialService.loginAgent('test_agent', 'test_password');
        console.log('Agent Login Result:', agentLoginResult);
        
        if (agentLoginResult.success) {
            console.log('✅ Agent login successful');
            
            console.log('\n=== Testing Call Status ===');
            const callStatus = await vicidialService.getCallStatus('test_agent');
            console.log('Call Status:', callStatus);
        } else {
            console.log('⚠️  Agent login failed (expected if test_agent doesn\'t exist):', agentLoginResult.error);
        }
        
    } catch (error) {
        console.error('❌ Test failed with error:', error);
        console.error('Stack trace:', error.stack);
    } finally {
        console.log('\n=== Cleanup ===');
        await vicidialService.cleanup();
        console.log('VicidialService cleaned up');
    }
}

async function testPerformanceAndStability() {
    console.log('\n=== Performance and Stability Test ===');
    
    const vicidialService = VicidialService;
    const startTime = Date.now();
    
    try {
        // Test multiple rapid calls
        console.log('Testing multiple rapid calls...');
        
        const promises = [];
        for (let i = 0; i < 3; i++) {
            promises.push(vicidialService.getCampaigns());
        }
        
        const results = await Promise.all(promises);
        console.log('All parallel calls completed');
        
        results.forEach((campaigns, index) => {
            console.log(`Call ${index + 1}: ${campaigns.length} campaigns`);
        });
        
        const endTime = Date.now();
        console.log(`Performance test completed in ${endTime - startTime}ms`);
        
    } catch (error) {
        console.error('❌ Performance test failed:', error);
    } finally {
        await vicidialService.cleanup();
    }
}

async function main() {
    console.log('Starting Puppeteer-based Vicidial Service Tests...\n');
    
    try {
        await testVicidialService();
        await testPerformanceAndStability();
        
        console.log('\n🎉 All tests completed!');
        
    } catch (error) {
        console.error('❌ Test suite failed:', error);
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
    console.log('\nReceived SIGINT, cleaning up...');
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\nReceived SIGTERM, cleaning up...');
    process.exit(0);
});

// Run the tests
main().catch(console.error);
