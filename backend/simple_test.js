const axios = require('axios');

async function testServerConnectivity() {
    console.log('Testing server connectivity...');
    
    try {
        // Test basic connectivity
        const response = await axios.get('http://localhost:5000/api/health', {
            timeout: 5000
        });
        console.log('✅ Server is reachable');
        console.log('Response:', response.data);
        return true;
    } catch (error) {
        if (error.code === 'ECONNREFUSED') {
            console.log('❌ Server is not running or not accessible on port 5000');
        } else if (error.code === 'ETIMEDOUT') {
            console.log('❌ Server connection timed out');
        } else {
            console.log('❌ Error connecting to server:', error.message);
        }
        return false;
    }
}

// Run the test
testServerConnectivity();
