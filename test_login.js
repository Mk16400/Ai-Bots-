#!/usr/bin/env node
/**
 * LOGIN TEST SCRIPT
 * Tests the login functionality with your credentials: 9999 / kljKDOOytr789
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:5000';

// Test Colors
const colors = {
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    reset: '\x1b[0m'
};

async function testLogin() {
    console.log(`${colors.blue}🔐 TESTING LOGIN CREDENTIALS${colors.reset}`);
    console.log(`${colors.blue}================================${colors.reset}\n`);
    
    // Test credentials
    const credentials = {
        username: '9999',
        password: 'kljKDOOytr789',
        userType: 'admin'
    };
    
    console.log(`Testing admin login with:`);
    console.log(`  Username: ${credentials.username}`);
    console.log(`  Password: ${credentials.password}`);
    console.log(`  User Type: ${credentials.userType}\n`);
    
    try {
        // First check if server is running
        console.log(`${colors.blue}1. Checking if backend server is running...${colors.reset}`);
        
        try {
            const healthResponse = await axios.get(`${BASE_URL}/api/health`, { timeout: 5000 });
            console.log(`${colors.green}✅ Backend server is running${colors.reset}`);
        } catch (error) {
            console.log(`${colors.red}❌ Backend server is not running${colors.reset}`);
            console.log(`${colors.yellow}Please start the backend server first:${colors.reset}`);
            console.log(`${colors.yellow}  > Double-click: start_backend.bat${colors.reset}`);
            console.log(`${colors.yellow}  > Or run: cd backend && npm start${colors.reset}\n`);
            return;
        }
        
        // Test login
        console.log(`${colors.blue}2. Testing login...${colors.reset}`);
        
        const response = await axios.post(`${BASE_URL}/api/auth/login`, credentials, {
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.status === 200 && response.data.success) {
            console.log(`${colors.green}✅ LOGIN SUCCESSFUL!${colors.reset}\n`);
            
            console.log(`${colors.green}Login Response:${colors.reset}`);
            console.log(`  User: ${response.data.user.username}`);
            console.log(`  Type: ${response.data.user.userType}`);
            console.log(`  Session ID: ${response.data.user.sessionId}`);
            console.log(`  Token: ${response.data.token ? 'Generated ✅' : 'Not generated ❌'}\n`);
            
            if (response.data.warning) {
                console.log(`${colors.yellow}⚠️ Warning: ${response.data.warning}${colors.reset}\n`);
            }
            
            // Test token verification
            console.log(`${colors.blue}3. Testing token verification...${colors.reset}`);
            
            try {
                const verifyResponse = await axios.get(`${BASE_URL}/api/auth/verify`, {
                    headers: {
                        'Authorization': `Bearer ${response.data.token}`
                    }
                });
                
                if (verifyResponse.status === 200) {
                    console.log(`${colors.green}✅ Token verification successful${colors.reset}\n`);
                } else {
                    console.log(`${colors.red}❌ Token verification failed${colors.reset}\n`);
                }
            } catch (verifyError) {
                console.log(`${colors.red}❌ Token verification failed: ${verifyError.message}${colors.reset}\n`);
            }
            
            console.log(`${colors.green}🎉 YOUR CREDENTIALS ARE WORKING CORRECTLY!${colors.reset}`);
            console.log(`${colors.green}You can now login to the frontend with:${colors.reset}`);
            console.log(`${colors.green}  Username: 9999${colors.reset}`);
            console.log(`${colors.green}  Password: kljKDOOytr789${colors.reset}`);
            console.log(`${colors.green}  User Type: Admin${colors.reset}\n`);
            
        } else {
            console.log(`${colors.red}❌ LOGIN FAILED${colors.reset}`);
            console.log(`Response:`, response.data);
        }
        
    } catch (error) {
        console.log(`${colors.red}❌ LOGIN FAILED${colors.reset}\n`);
        
        if (error.response) {
            console.log(`Status: ${error.response.status}`);
            console.log(`Error: ${error.response.data?.message || error.response.data?.error || 'Unknown error'}`);
            
            if (error.response.status === 401) {
                console.log(`\n${colors.yellow}💡 TROUBLESHOOTING:${colors.reset}`);
                console.log(`1. Check if you're using the real Vicidial service (not mock)`);
                console.log(`2. Verify the Vicidial server is accessible`);
                console.log(`3. Check the credentials in the .env file`);
                console.log(`4. Make sure the Vicidial admin panel is working`);
            }
        } else if (error.code === 'ECONNREFUSED') {
            console.log(`${colors.red}Connection refused - backend server is not running${colors.reset}`);
            console.log(`${colors.yellow}Start the backend server first:${colors.reset}`);
            console.log(`${colors.yellow}  > Double-click: start_backend.bat${colors.reset}`);
        } else {
            console.log(`Network error: ${error.message}`);
        }
    }
}

// Test agent login as well
async function testAgentLogin() {
    console.log(`\n${colors.blue}🔐 TESTING AGENT LOGIN${colors.reset}`);
    console.log(`${colors.blue}=======================${colors.reset}\n`);
    
    const agentCredentials = {
        username: '8027',  // Using your agent ID
        password: 'hello123',  // Default agent password from .env
        userType: 'agent'
    };
    
    console.log(`Testing agent login with:`);
    console.log(`  Username: ${agentCredentials.username}`);
    console.log(`  Password: ${agentCredentials.password}`);
    console.log(`  User Type: ${agentCredentials.userType}\n`);
    
    try {
        const response = await axios.post(`${BASE_URL}/api/auth/login`, agentCredentials, {
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.status === 200 && response.data.success) {
            console.log(`${colors.green}✅ AGENT LOGIN SUCCESSFUL!${colors.reset}\n`);
            console.log(`Agent Login Response:`);
            console.log(`  User: ${response.data.user.username}`);
            console.log(`  Type: ${response.data.user.userType}`);
            console.log(`  Campaign: ${response.data.user.campaignId || 'Not specified'}`);
        } else {
            console.log(`${colors.red}❌ AGENT LOGIN FAILED${colors.reset}`);
        }
    } catch (error) {
        console.log(`${colors.red}❌ AGENT LOGIN FAILED: ${error.message}${colors.reset}`);
    }
}

async function main() {
    await testLogin();
    await testAgentLogin();
    
    console.log(`\n${colors.blue}📚 NEXT STEPS:${colors.reset}`);
    console.log(`1. If login works, try accessing the frontend again`);
    console.log(`2. If login fails, check the backend logs for more details`);
    console.log(`3. Make sure your frontend is pointing to http://localhost:5000`);
    console.log(`4. Check browser console for any CORS or network errors\n`);
}

if (require.main === module) {
    main().catch(error => {
        console.error(`${colors.red}Test failed: ${error.message}${colors.reset}`);
    });
}
