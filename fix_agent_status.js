// Agent status verification and fix script
const vicidialApiService = require('./backend/services/vicidialApiService');

async function testAgentStatusEndpoints() {
    console.log('='.repeat(80));
    console.log('AGENT STATUS ENDPOINT TESTING');
    console.log('='.repeat(80));
    
    const agentId = '8027';
    const testEndpoints = [
        'user_status',
        'agent_status', 
        'real_time_report',
        'check_phone_number',
        'external_status'
    ];
    
    console.log(`\nTesting different endpoints for agent ${agentId}...\n`);
    
    for (const endpoint of testEndpoints) {
        try {
            console.log(`Testing endpoint: ${endpoint}`);
            const url = vicidialApiService.buildApiUrl(agentId, endpoint, {});
            console.log(`URL: ${url}`);
            
            const axios = require('./backend/node_modules/axios');
            const response = await axios.get(url, { timeout: 10000 });
            
            console.log(`Response: ${response.data}`);
            console.log(`Status: ${response.status}`);
            console.log('-'.repeat(40));
            
        } catch (error) {
            console.log(`Error with ${endpoint}: ${error.message}`);
            console.log('-'.repeat(40));
        }
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('ROOT CAUSE ANALYSIS');
    console.log('='.repeat(80));
    
    // The real issue might be that the agent is not logged in
    console.log('\nPossible causes:');
    console.log('1. Agent 8027 is not currently logged into Vicidial');
    console.log('2. Agent needs to be logged in through browser/UI first');
    console.log('3. API calls work but agent is not actually in session');
    
    console.log('\nTesting agent login status...');
    
    // Try to get logged in agents
    try {
        const realTimeUrl = vicidialApiService.buildApiUrl('', 'real_time_report', { format: 'json' });
        console.log(`Real-time report URL: ${realTimeUrl}`);
        
        const axios = require('./backend/node_modules/axios');
        const rtResponse = await axios.get(realTimeUrl, { timeout: 15000 });
        console.log('Real-time report response:', rtResponse.data);
        
    } catch (error) {
        console.log('Real-time report error:', error.message);
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('SOLUTION RECOMMENDATIONS');
    console.log('='.repeat(80));
    
    console.log('\n1. IMMEDIATE FIX:');
    console.log('   - Agent must be logged into Vicidial through the web interface');
    console.log('   - Or use Puppeteer to login the agent first');
    
    console.log('\n2. VERIFICATION:');
    console.log('   - Check if agent appears in real-time report');
    console.log('   - Verify agent session is active in Vicidial admin');
    
    console.log('\n3. INTEGRATION FIX:');
    console.log('   - Always login agent via Puppeteer before API calls');
    console.log('   - Maintain active session throughout bot operation');
    
    console.log('\n' + '='.repeat(80));
}

// Run the test
testAgentStatusEndpoints().catch(console.error);
