const VicidialApiService = require('./services/vicidialApiService');
const logger = require('./utils/logger');
const { initializeFirebase } = require('./config/firebase');

// Initialize Firebase before using any services
try {
    initializeFirebase();
    console.log('✅ Firebase initialized successfully');
} catch (error) {
    console.warn('⚠️ Firebase initialization failed, some features may not work:', error.message);
}

// Test configuration
const testConfig = {
    agentId: '8027',
    testDescription: 'API-Only Agent Status Test'
};

async function runApiOnlyTest() {
    console.log('🚀 STARTING API-ONLY AGENT STATUS TEST');
    console.log('=====================================');
    console.log(`Testing Agent: ${testConfig.agentId}`);
    console.log('');
    
    const vicidialApiService = VicidialApiService;
    
    try {
        // Step 1: Test API connectivity
        console.log('📋 Step 1: Test API Connectivity');
        console.log('-------------------------------');
        const connectionTest = await vicidialApiService.testConnection();
        console.log('API Connection:', connectionTest.success ? '✅ Success' : '❌ Failed');
        if (!connectionTest.success) {
            console.log('Connection error:', connectionTest.error);
        }
        
        // Step 2: Get initial agent status
        console.log('\n📋 Step 2: Check Initial Agent Status');
        console.log('------------------------------------');
        const initialStatus = await vicidialApiService.getAgentStatus(testConfig.agentId);
        console.log('Initial Status Result:', initialStatus);
        
        // Step 3: Try to set agent to READY
        console.log('\n📋 Step 3: Attempt to Set Agent READY');
        console.log('------------------------------------');
        const setReadyResult = await vicidialApiService.setAgentReady(testConfig.agentId);
        console.log('Set Ready Result:', setReadyResult);
        
        // Step 4: Wait and verify status change
        console.log('\n📋 Step 4: Verify Status Change');
        console.log('------------------------------');
        await sleep(3000); // Wait 3 seconds
        
        const verifyStatus = await vicidialApiService.getAgentStatus(testConfig.agentId);
        console.log('Status after API call:', verifyStatus);
        
        // Step 5: Try alternative method - resumeAgent
        console.log('\n📋 Step 5: Try Alternative Method - Resume Agent');
        console.log('-----------------------------------------------');
        const resumeResult = await vicidialApiService.resumeAgent(testConfig.agentId);
        console.log('Resume Agent Result:', resumeResult);
        
        // Step 6: Final status check
        console.log('\n📋 Step 6: Final Status Check');
        console.log('-----------------------------');
        await sleep(2000);
        
        const finalStatus = await vicidialApiService.getAgentStatus(testConfig.agentId);
        console.log('Final Status:', finalStatus);
        
        // Step 7: Try force agent ready method
        console.log('\n📋 Step 7: Try Force Agent Ready Method');
        console.log('--------------------------------------');
        const forceReadyResult = await vicidialApiService.forceAgentReady(testConfig.agentId);
        console.log('Force Ready Result:', forceReadyResult);
        
        // Step 8: Final verification
        console.log('\n📋 Step 8: Final Verification');
        console.log('----------------------------');
        await sleep(2000);
        
        const absoluteFinalStatus = await vicidialApiService.getAgentStatus(testConfig.agentId);
        console.log('Absolute Final Status:', absoluteFinalStatus);
        
        // Summary
        console.log('\n🎯 TEST SUMMARY');
        console.log('===============');
        console.log(`${connectionTest.success ? '✅' : '❌'} API Connectivity: ${connectionTest.success ? 'Success' : 'Failed'}`);
        console.log(`${initialStatus.success ? '✅' : '❌'} Initial Status Check: ${initialStatus.success ? initialStatus.status : 'Failed'}`);
        console.log(`${setReadyResult.success ? '✅' : '❌'} Set Ready API Call: ${setReadyResult.success ? 'Success' : 'Failed'}`);
        console.log(`${resumeResult.success ? '✅' : '❌'} Resume Agent Call: ${resumeResult.success ? 'Success' : 'Failed'}`);
        console.log(`${forceReadyResult.success ? '✅' : '❌'} Force Ready Call: ${forceReadyResult.success ? 'Success' : 'Failed'}`);
        console.log(`${absoluteFinalStatus.success ? '✅' : '❌'} Final Agent Status: ${absoluteFinalStatus.success ? absoluteFinalStatus.status : 'Failed'}`);
        
        // Key findings
        console.log('\n🔍 KEY FINDINGS');
        console.log('===============');
        if (initialStatus.success && initialStatus.status) {
            console.log(`• Agent ${testConfig.agentId} initial status: ${initialStatus.status}`);
        }
        if (absoluteFinalStatus.success && absoluteFinalStatus.status) {
            console.log(`• Agent ${testConfig.agentId} final status: ${absoluteFinalStatus.status}`);
        }
        
        // Status change analysis
        if (initialStatus.success && absoluteFinalStatus.success) {
            const statusChanged = initialStatus.status !== absoluteFinalStatus.status;
            console.log(`• Status changed during test: ${statusChanged ? '✅ Yes' : '❌ No'}`);
            if (statusChanged) {
                console.log(`  - From: ${initialStatus.status} -> To: ${absoluteFinalStatus.status}`);
            }
        }
        
        // Check if agent became READY
        const isReady = absoluteFinalStatus.success && absoluteFinalStatus.status === 'READY';
        console.log(`• Agent is READY after all attempts: ${isReady ? '✅ Yes' : '❌ No'}`);
        
        if (!isReady && absoluteFinalStatus.success) {
            console.log(`  - Current status: ${absoluteFinalStatus.status}`);
        }
        
    } catch (error) {
        console.error('❌ Test failed with error:', error.message);
        console.error('Stack trace:', error.stack);
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Run the test
runApiOnlyTest()
    .then(() => {
        console.log('\n🏁 API-Only Test completed');
        process.exit(0);
    })
    .catch((error) => {
        console.error('💥 API Test crashed:', error);
        process.exit(1);
    });
