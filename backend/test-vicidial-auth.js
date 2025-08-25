const vicidialService = require('./services/vicidialService');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

async function testVicidialAuthentication() {
    console.log('Testing Vicidial Authentication...\n');
    
    // Display current configuration
    console.log('Configuration:');
    console.log('VICIDIAL_ADMIN_URL:', process.env.VICIDIAL_ADMIN_URL);
    console.log('VICIDIAL_AGENT_URL:', process.env.VICIDIAL_AGENT_URL);
    console.log('VICIDIAL_ADMIN_USER:', process.env.VICIDIAL_ADMIN_USER);
    console.log('VICIDIAL_ADMIN_PASSWORD:', process.env.VICIDIAL_ADMIN_PASSWORD ? '***' : 'NOT SET');
    console.log('VICIDIAL_AGENT_USER:', process.env.VICIDIAL_AGENT_USER);
    console.log('VICIDIAL_AGENT_PASSWORD:', process.env.VICIDIAL_AGENT_PASSWORD ? '***' : 'NOT SET');
    console.log('MOCK_VICIDIAL:', process.env.MOCK_VICIDIAL);
    console.log('');

    // vicidialService is already an instance from the import

    // Test 1: Admin Login
    console.log('1. Testing Admin Login...');
    try {
        const adminResult = await vicidialService.loginAdmin();
        console.log('✅ Admin login successful:', adminResult);
    } catch (error) {
        console.log('❌ Admin login failed:', error.message);
        console.log('Error details:', error.response?.data || error.stack);
    }

    console.log('');

    // Test 2: Agent Login
    console.log('2. Testing Agent Login...');
    try {
        const agentResult = await vicidialService.loginAgent();
        console.log('✅ Agent login successful:', agentResult);
    } catch (error) {
        console.log('❌ Agent login failed:', error.message);
        console.log('Error details:', error.response?.data || error.stack);
    }

    console.log('');

    // Test 3: Get Campaigns (requires admin login)
    console.log('3. Testing Get Campaigns...');
    try {
        const campaigns = await vicidialService.getCampaigns();
        console.log('✅ Campaigns retrieved:', campaigns.length, 'campaigns found');
        if (campaigns.length > 0) {
            console.log('Sample campaign:', campaigns[0]);
        }
    } catch (error) {
        console.log('❌ Get campaigns failed:', error.message);
        console.log('Error details:', error.response?.data || error.stack);
    }

    console.log('');

    // Test 4: Get Agents (requires admin login)
    console.log('4. Testing Get Agents...');
    try {
        const agents = await vicidialService.getAgents();
        console.log('✅ Agents retrieved:', agents.length, 'agents found');
        if (agents.length > 0) {
            console.log('Sample agent:', agents[0]);
        }
    } catch (error) {
        console.log('❌ Get agents failed:', error.message);
        console.log('Error details:', error.response?.data || error.stack);
    }

    console.log('\nTest completed!');
}

// Run the test
testVicidialAuthentication().catch(console.error);
