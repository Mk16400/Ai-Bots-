/**
 * COMPREHENSIVE BOT AUDIO TEST
 * This script creates a test bot with a proper script and triggers audio playback
 * Run this after backend is started to test bot audio functionality
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:5000';
const TEST_AGENT_ID = '8027'; // Target agent for testing

async function runComprehensiveBotAudioTest() {
    console.log('🚀 Starting Comprehensive Bot Audio Test...\n');
    
    try {
        // Step 1: Check backend health
        console.log('1️⃣ Checking backend health...');
        const healthResponse = await axios.get(`${BASE_URL}/api/health`);
        console.log('✅ Backend is healthy:', healthResponse.data);
        console.log('');

        // Step 2: Create a test bot with a comprehensive script
        console.log('2️⃣ Creating test bot with audio script...');
        const botData = {
            name: 'Audio Test Bot',
            description: 'Comprehensive bot for testing audio integration',
            voice: 'en-US-Standard-A',
            script: `Hello! This is your AI assistant speaking.
SAY: Thank you for calling. I can hear you clearly now.
PAUSE: 2000
SAY: This message should be audible through your Vicidial system.
PAUSE: 1000
SAY: Can you hear me clearly? Please respond yes or no.
LISTEN: 5000
SAY: Thank you for testing the bot audio system.`,
            ttsConfig: {
                speakingRate: 0.9,
                pitch: 0.0,
                volumeGainDb: 3.0
            },
            sttConfig: 'en-US-telephony',
            isActive: true,
            autoDialing: false
        };

        const createBotResponse = await axios.post(`${BASE_URL}/api/bots`, botData);
        const botId = createBotResponse.data.id || createBotResponse.data.botId;
        console.log(`✅ Test bot created with ID: ${botId}`);
        console.log('');

        // Step 3: Test TTS synthesis directly
        console.log('3️⃣ Testing TTS synthesis...');
        const ttsTestResponse = await axios.post(`${BASE_URL}/api/tts/synthesize`, {
            text: 'Hello! This is a test of the Text-to-Speech system for bot audio.',
            voiceConfig: {
                voice: 'en-US-Standard-A',
                speakingRate: 0.9,
                pitch: 0.0,
                volumeGainDb: 3.0,
                audioEncoding: 'LINEAR16'
            }
        });
        console.log('✅ TTS synthesis successful');
        console.log('');

        // Step 4: Assign bot to agent
        console.log(`4️⃣ Assigning bot to agent ${TEST_AGENT_ID}...`);
        const assignmentResponse = await axios.post(`${BASE_URL}/api/bots/${botId}/assign-with-activation`, {
            agentId: TEST_AGENT_ID,
            campaign: '001',
            autoLogin: true,
            forceReady: true
        });
        
        if (assignmentResponse.data.success) {
            console.log(`✅ Bot successfully assigned to agent ${TEST_AGENT_ID}`);
            console.log('Assignment details:', assignmentResponse.data);
        } else {
            console.log(`⚠️ Bot assignment had issues:`, assignmentResponse.data);
        }
        console.log('');

        // Step 5: Test bot audio directly
        console.log('5️⃣ Testing bot audio system...');
        const audioTestResponse = await axios.post(`${BASE_URL}/api/bots/${botId}/test-audio`, {
            agentId: TEST_AGENT_ID,
            testMessage: 'This is a direct audio test. Can you hear the bot speaking through Vicidial?'
        });
        console.log('✅ Bot audio test initiated:', audioTestResponse.data);
        console.log('');

        // Step 6: Check system status
        console.log('6️⃣ Checking bot activation status...');
        const statusResponse = await axios.get(`${BASE_URL}/api/bot-activation-status`);
        console.log('📊 System status:', JSON.stringify(statusResponse.data, null, 2));
        console.log('');

        // Step 7: Try to force agent to READY
        console.log(`7️⃣ Ensuring agent ${TEST_AGENT_ID} is READY...`);
        try {
            const readyResponse = await axios.post(`${BASE_URL}/api/force-agent-ready/${TEST_AGENT_ID}`);
            console.log('✅ Agent READY status:', readyResponse.data);
        } catch (readyError) {
            console.log('⚠️ Agent READY failed:', readyError.response?.data || readyError.message);
        }
        console.log('');

        // Step 8: Simulate a call scenario
        console.log('8️⃣ Simulating call bridge scenario...');
        const callSimulationResponse = await axios.post(`${BASE_URL}/api/simulate-call`, {
            agentId: TEST_AGENT_ID,
            botId: botId,
            customerPhone: '+1234567890'
        });
        console.log('📞 Call simulation:', callSimulationResponse.data);
        console.log('');

        // Step 9: Monitor for a few seconds
        console.log('9️⃣ Monitoring system for 30 seconds...');
        for (let i = 0; i < 6; i++) {
            await sleep(5000); // Wait 5 seconds
            try {
                const quickStatus = await axios.get(`${BASE_URL}/api/quick-diagnostic`);
                console.log(`📈 Status check ${i + 1}/6:`, quickStatus.data.diagnostic.overallHealth);
            } catch (statusError) {
                console.log(`❌ Status check ${i + 1}/6 failed`);
            }
        }

        console.log('\n🎉 COMPREHENSIVE BOT AUDIO TEST COMPLETED!');
        console.log('\n📋 NEXT STEPS:');
        console.log('1. Check the backend logs (server_out.log) for audio processing messages');
        console.log('2. Login to Vicidial as agent 8027 and wait for calls');
        console.log('3. When a call comes through, the bot should speak automatically');
        console.log('4. Look for "[VICIDIAL-BOT-AUDIO]" messages in the logs');
        console.log('\n🔧 TROUBLESHOOTING:');
        console.log('- Ensure Asterisk AMI is accessible on port 5038');
        console.log('- Check that agent 8027 is logged into Vicidial');
        console.log('- Verify TTS service is working (Google Cloud credentials)');
        console.log('- Make sure ffmpeg is installed for audio conversion');

    } catch (error) {
        console.error('❌ Test failed with error:', error.response?.data || error.message);
        
        if (error.response?.status === 404) {
            console.log('\n💡 POSSIBLE SOLUTIONS:');
            console.log('- Backend may not be running. Start it with: npm start');
            console.log('- Check if the backend is running on port 5000');
        } else if (error.response?.status === 500) {
            console.log('\n💡 POSSIBLE SOLUTIONS:');
            console.log('- Check backend logs for detailed error information');
            console.log('- Verify all environment variables are set correctly');
            console.log('- Ensure database/Firebase connection is working');
        }
        
        process.exit(1);
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Run the test
if (require.main === module) {
    runComprehensiveBotAudioTest();
}

module.exports = runComprehensiveBotAudioTest;
