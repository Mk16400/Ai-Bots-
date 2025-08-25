require('dotenv').config();
const vicidialApiService = require('./services/vicidialApiService');
const vicidialService = require('./services/vicidialService');
const botAssignmentService = require('./services/botAssignmentService');
const logger = require('./utils/logger');

async function diagnoseBotStatusIssue() {
    console.log('🔍 DIAGNOSING BOT ASSIGNMENT STATUS ISSUE');
    console.log('==========================================\n');

    const testAgentId = '8027'; // Use your actual agent ID
    const testCampaignId = '001';
    
    try {
        console.log('📋 Step 1: Direct API Status Check');
        console.log('-----------------------------------');
        
        // Check current status via API
        const currentStatus = await vicidialApiService.getAgentStatus(testAgentId);
        console.log(`Current API Status for ${testAgentId}:`, currentStatus);
        
        console.log('\n📋 Step 2: Direct API Ready Call');
        console.log('----------------------------------');
        
        // Try the direct API call (same as your successful curl)
        const apiResult = await vicidialApiService.setAgentReady(testAgentId);
        console.log(`Direct API Ready Result:`, apiResult);
        
        console.log('\n📋 Step 3: Simulating Bot Assignment Flow');
        console.log('------------------------------------------');
        
        // Create a mock admin session ID
        const mockSessionId = `diagnostic_${Date.now()}`;
        
        try {
            // Login admin first to get proper session
            console.log('Logging in admin...');
            const adminLogin = await vicidialService.loginAdmin(
                mockSessionId,
                process.env.VICIDIAL_ADMIN_USER,
                process.env.VICIDIAL_ADMIN_PASSWORD
            );
            console.log('Admin login result:', adminLogin.success ? '✅ Success' : '❌ Failed');
            
            if (adminLogin.success) {
                console.log('Getting agents list...');
                const agents = await vicidialService.getAgents(mockSessionId);
                console.log(`Found ${agents.length} agents`);
                
                const targetAgent = agents.find(a => a.id === testAgentId || a.userId === testAgentId);
                if (targetAgent) {
                    console.log(`Target agent found:`, targetAgent);
                } else {
                    console.log(`❌ Target agent ${testAgentId} not found in list`);
                    console.log('Available agents:', agents.map(a => a.id || a.userId));
                }
            }
            
        } catch (adminError) {
            console.log('Admin login/agent check failed:', adminError.message);
        }
        
        console.log('\n📋 Step 4: Testing Bot Auto-Login');
        console.log('----------------------------------');
        
        // Test the auto-login flow that happens during bot assignment
        try {
            const autoLoginResult = await vicidialService.autoLoginAgentForBot(
                testAgentId, 
                testCampaignId, 
                process.env.VICIDIAL_AGENT_PASSWORD
            );
            console.log('Auto-login result:', autoLoginResult);
            
            if (autoLoginResult.success) {
                console.log('✅ Auto-login successful');
                
                // Wait a moment after login
                console.log('Waiting 3 seconds after login...');
                await new Promise(resolve => setTimeout(resolve, 3000));
                
                // Try to set status via Puppeteer session
                console.log('Testing Puppeteer status change...');
                try {
                    const puppeteerResult = await vicidialService.setAgentStatus(
                        autoLoginResult.sessionId, 
                        'READY'
                    );
                    console.log('Puppeteer status result:', puppeteerResult);
                } catch (puppeteerError) {
                    console.log('Puppeteer method failed:', puppeteerError.message);
                }
                
                // Now try API method after Puppeteer login
                console.log('Testing API method after Puppeteer login...');
                const apiAfterLogin = await vicidialApiService.setAgentReady(testAgentId);
                console.log('API after Puppeteer login:', apiAfterLogin);
                
            } else {
                console.log('❌ Auto-login failed:', autoLoginResult.message);
            }
            
        } catch (loginError) {
            console.log('Auto-login error:', loginError.message);
        }
        
        console.log('\n📋 Step 5: Testing Timing of API Calls');
        console.log('--------------------------------------');
        
        // Test multiple API calls with delays
        const timingTests = [1000, 3000, 5000]; // 1s, 3s, 5s delays
        
        for (const delay of timingTests) {
            console.log(`Testing API call with ${delay}ms delay...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            
            const timedResult = await vicidialApiService.setAgentReady(testAgentId);
            console.log(`Delay ${delay}ms result:`, timedResult.success ? '✅ Success' : '❌ Failed', 
                       `- Response: ${timedResult.response}`);
        }
        
        console.log('\n📋 Step 6: Final Status Check');
        console.log('-----------------------------');
        
        const finalStatus = await vicidialApiService.getAgentStatus(testAgentId);
        console.log(`Final status for ${testAgentId}:`, finalStatus);
        
        console.log('\n🎯 DIAGNOSIS SUMMARY');
        console.log('====================');
        console.log('✅ API Connection: Working');
        console.log('✅ Direct API Call: Should work (matches your curl)');
        console.log('❓ Bot Assignment Flow: Testing completed above');
        console.log('❓ Timing Issues: Check the delay test results');
        console.log('❓ Session Conflicts: Look for conflicts between Puppeteer and API');
        
        console.log('\n💡 RECOMMENDATIONS:');
        console.log('1. If API calls work but status doesn\'t change: Check agent is actually logged in');
        console.log('2. If timing delays help: Add delays in bot assignment flow');
        console.log('3. If Puppeteer conflicts with API: Use only API method');
        console.log('4. If agent not found: Check agent ID format and active status');
        
    } catch (error) {
        console.error('❌ Diagnosis failed:', error);
        logger.error('Diagnosis error:', error);
    } finally {
        // Cleanup
        try {
            await vicidialService.cleanup();
        } catch (cleanupError) {
            console.log('Cleanup error (non-critical):', cleanupError.message);
        }
    }
}

// Run the diagnosis
diagnoseBotStatusIssue().then(() => {
    console.log('\n🏁 Diagnosis completed.');
    process.exit(0);
}).catch((error) => {
    console.error('💥 Diagnosis crashed:', error);
    process.exit(1);
});
