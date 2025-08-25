// Simple diagnostic script to test Vicidial bot integration issues
const { spawn } = require('child_process');

async function runDiagnostic() {
    console.log('='.repeat(80));
    console.log('VICIDIAL BOT INTEGRATION DIAGNOSTIC');
    console.log('='.repeat(80));
    
    // Test 1: API Connection
    console.log('\n1. Testing API Connection...');
    try {
        const result = await runNodeCommand('require("./backend/services/vicidialApiService").testConnection().then(console.log).catch(console.error)');
        console.log('✅ API Connection Test Completed');
    } catch (error) {
        console.log('❌ API Connection Test Failed:', error.message);
    }
    
    // Test 2: Set Agent Ready
    console.log('\n2. Testing Set Agent Ready...');
    try {
        const result = await runNodeCommand('require("./backend/services/vicidialApiService").setAgentReady("8027").then(console.log).catch(console.error)');
        console.log('✅ Set Agent Ready Test Completed');
    } catch (error) {
        console.log('❌ Set Agent Ready Test Failed:', error.message);
    }
    
    // Test 3: Force Agent Ready  
    console.log('\n3. Testing Force Agent Ready...');
    try {
        const result = await runNodeCommand('require("./backend/services/vicidialApiService").forceAgentReady("8027").then(console.log).catch(console.error)');
        console.log('✅ Force Agent Ready Test Completed');
    } catch (error) {
        console.log('❌ Force Agent Ready Test Failed:', error.message);
    }
    
    // Test 4: Direct API Call
    console.log('\n4. Testing Direct API Call...');
    try {
        const result = await runNodeCommand(`
            const axios = require('./backend/node_modules/axios');
            axios.get('https://allegientlead.dialerhosting.com/agc/api.php?source=DIAGNOSTIC&user=9999&pass=kljKDOOytr789&agent_user=8027&function=external_pause&value=RESUME')
                .then(res => console.log('Direct API Result:', res.data))
                .catch(err => console.error('Direct API Error:', err.message));
        `);
        console.log('✅ Direct API Call Test Completed');
    } catch (error) {
        console.log('❌ Direct API Call Test Failed:', error.message);
    }
    
    // Test 5: Agent Status Check
    console.log('\n5. Testing Agent Status Check...');
    try {
        const result = await runNodeCommand('require("./backend/services/vicidialApiService").getAgentStatus("8027").then(console.log).catch(console.error)');
        console.log('✅ Agent Status Check Test Completed');
    } catch (error) {
        console.log('❌ Agent Status Check Test Failed:', error.message);
    }
    
    // Test 6: Backend API Test
    console.log('\n6. Testing Backend API...');
    try {
        const result = await runNodeCommand(`
            const axios = require('./backend/node_modules/axios');
            axios.post('http://localhost:5000/api/test-agent-ready/8027')
                .then(res => console.log('Backend API Result:', res.data))
                .catch(err => console.error('Backend API Error:', err.response ? err.response.data : err.message));
        `);
        console.log('✅ Backend API Test Completed');
    } catch (error) {
        console.log('❌ Backend API Test Failed:', error.message);
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('DIAGNOSTIC COMPLETED');
    console.log('='.repeat(80));
}

function runNodeCommand(command) {
    return new Promise((resolve, reject) => {
        const nodeProcess = spawn('node', ['-e', command], {
            cwd: process.cwd(),
            stdio: 'inherit'
        });
        
        nodeProcess.on('close', (code) => {
            if (code === 0) {
                resolve();
            } else {
                reject(new Error(`Process exited with code ${code}`));
            }
        });
        
        nodeProcess.on('error', (error) => {
            reject(error);
        });
    });
}

// Run the diagnostic
runDiagnostic().catch(console.error);
