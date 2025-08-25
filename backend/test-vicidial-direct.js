const axios = require('axios');
const https = require('https');

// Load environment variables
require('dotenv').config();

console.log('Testing Vicidial Direct Connection...');
console.log('VICIDIAL_ADMIN_URL:', process.env.VICIDIAL_ADMIN_URL);
console.log('VICIDIAL_ADMIN_USER:', process.env.VICIDIAL_ADMIN_USER);
console.log('VICIDIAL_ADMIN_PASSWORD:', process.env.VICIDIAL_ADMIN_PASSWORD ? 'SET' : 'NOT SET');

// Create HTTP client with basic auth
const createHttpClient = (baseURL, username, password) => {
    const auth = Buffer.from(`${username}:${password}`).toString('base64');
    
    return axios.create({
        baseURL: baseURL,
        timeout: 30000,
        headers: {
            'Authorization': `Basic ${auth}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate'
        },
        httpsAgent: new https.Agent({
            rejectUnauthorized: false
        })
    });
};

async function testVicidialConnection() {
    try {
        console.log('\n=== Testing Vicidial Admin Connection ===');
        
        const adminClient = createHttpClient(
            process.env.VICIDIAL_ADMIN_URL,
            process.env.VICIDIAL_ADMIN_USER,
            process.env.VICIDIAL_ADMIN_PASSWORD
        );
        
        console.log('Making request to admin.php...');
        const response = await adminClient.get('/admin.php');
        
        console.log('Status:', response.status);
        console.log('Status Text:', response.statusText);
        console.log('Headers:', response.headers);
        console.log('Response length:', response.data.length);
        
        // Check if response contains expected content
        if (response.data.includes('VICIDIAL') || response.data.includes('Admin')) {
            console.log('✅ SUCCESS: Admin page loaded successfully');
            
            // Look for specific content indicators
            if (response.data.includes('Login')) {
                console.log('⚠️  WARNING: Response contains "Login" - might need form authentication');
            }
            if (response.data.includes('Administrator')) {
                console.log('✅ SUCCESS: Administrator interface detected');
            }
        } else {
            console.log('⚠️  WARNING: Response does not contain expected Vicidial content');
        }
        
        // Show first 500 characters of response
        console.log('\nFirst 500 characters of response:');
        console.log(response.data.substring(0, 500));
        
        return true;
        
    } catch (error) {
        console.error('❌ ERROR:', error.message);
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Status Text:', error.response.statusText);
            console.error('Headers:', error.response.headers);
        }
        if (error.code) {
            console.error('Error Code:', error.code);
        }
        return false;
    }
}

async function testAgentConnection() {
    try {
        console.log('\n=== Testing Vicidial Agent Connection ===');
        
        const agentClient = createHttpClient(
            process.env.VICIDIAL_AGENT_URL,
            process.env.VICIDIAL_ADMIN_USER,
            process.env.VICIDIAL_ADMIN_PASSWORD
        );
        
        console.log('Making request to agent interface...');
        const response = await agentClient.get('/');
        
        console.log('Status:', response.status);
        console.log('Status Text:', response.statusText);
        console.log('Response length:', response.data.length);
        
        // Check if response contains expected content
        if (response.data.includes('VICIDIAL') || response.data.includes('Agent')) {
            console.log('✅ SUCCESS: Agent interface loaded successfully');
        } else {
            console.log('⚠️  WARNING: Response does not contain expected Vicidial content');
        }
        
        // Show first 500 characters of response
        console.log('\nFirst 500 characters of response:');
        console.log(response.data.substring(0, 500));
        
        return true;
        
    } catch (error) {
        console.error('❌ ERROR:', error.message);
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Status Text:', error.response.statusText);
        }
        if (error.code) {
            console.error('Error Code:', error.code);
        }
        return false;
    }
}

// Main test function
async function main() {
    console.log('Starting Vicidial Direct Connection Tests...\n');
    
    const adminResult = await testVicidialConnection();
    const agentResult = await testAgentConnection();
    
    console.log('\n=== TEST RESULTS ===');
    console.log('Admin Connection:', adminResult ? '✅ SUCCESS' : '❌ FAILED');
    console.log('Agent Connection:', agentResult ? '✅ SUCCESS' : '❌ FAILED');
    
    if (adminResult && agentResult) {
        console.log('\n🎉 All connections successful! Vicidial is accessible.');
    } else {
        console.log('\n❌ Some connections failed. Check network and credentials.');
    }
}

// Run the tests
main().catch(console.error);
