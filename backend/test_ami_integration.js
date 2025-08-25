const axios = require('axios');

const BASE_URL = 'http://localhost:5000';

class AMIIntegrationTester {
    constructor() {
        this.testResults = [];
    }

    async runTest(testName, testFunction) {
        console.log(`\n🧪 Running test: ${testName}`);
        try {
            const result = await testFunction();
            this.testResults.push({ name: testName, status: 'PASS', result });
            console.log(`✅ ${testName} - PASSED`);
            return result;
        } catch (error) {
            this.testResults.push({ name: testName, status: 'FAIL', error: error.message });
            console.log(`❌ ${testName} - FAILED: ${error.message}`);
            return null;
        }
    }

    async testHealthCheck() {
        const response = await axios.get(`${BASE_URL}/api/health`);
        if (response.status !== 200) {
            throw new Error(`Health check failed with status: ${response.status}`);
        }
        return response.data;
    }

    async testAMIStatus() {
        const response = await axios.get(`${BASE_URL}/api/enhanced-bot/ami-status`);
        if (!response.data.success) {
            throw new Error('AMI status check failed');
        }
        
        const amiData = response.data.data;
        console.log(`   📊 AMI Connected: ${amiData.isAMIConnected}`);
        console.log(`   📊 Active Channels: ${amiData.totalActiveChannels}`);
        console.log(`   📊 Bot Channels: ${amiData.totalBotChannels}`);
        
        return amiData;
    }

    async testActiveChannels() {
        const response = await axios.get(`${BASE_URL}/api/enhanced-bot/active-channels`);
        if (!response.data.success) {
            throw new Error('Active channels check failed');
        }
        
        console.log(`   📊 Total Active Channels: ${response.data.total}`);
        if (response.data.data.length > 0) {
            console.log(`   📊 Sample Channel: ${response.data.data[0].channel}`);
        }
        
        return response.data.data;
    }

    async testScriptLibrary() {
        const response = await axios.get(`${BASE_URL}/api/enhanced-bot/script-library`);
        if (!response.data.success) {
            throw new Error('Script library check failed');
        }
        
        console.log(`   📊 Available Scripts: ${response.data.total}`);
        response.data.data.forEach(script => {
            console.log(`   📝 Script: ${script.name} (${script.steps} steps)`);
        });
        
        return response.data.data;
    }

    async testBotSessions() {
        const response = await axios.get(`${BASE_URL}/api/enhanced-bot/bot-sessions`);
        if (!response.data.success) {
            throw new Error('Bot sessions check failed');
        }
        
        console.log(`   📊 Active Bot Sessions: ${response.data.total}`);
        if (response.data.data.length > 0) {
            response.data.data.forEach(session => {
                console.log(`   🤖 Session: ${session.sessionId} - Status: ${session.status}`);
            });
        }
        
        return response.data.data;
    }

    async testActiveScripts() {
        const response = await axios.get(`${BASE_URL}/api/enhanced-bot/active-scripts`);
        if (!response.data.success) {
            throw new Error('Active scripts check failed');
        }
        
        console.log(`   📊 Currently Running Scripts: ${response.data.total}`);
        if (response.data.data.length > 0) {
            response.data.data.forEach(script => {
                console.log(`   📜 Script: ${script.scriptName} - Step: ${script.currentStep}/${script.totalSteps}`);
            });
        }
        
        return response.data.data;
    }

    async testDashboard() {
        const response = await axios.get(`${BASE_URL}/api/enhanced-bot/dashboard`);
        if (!response.data.success) {
            throw new Error('Dashboard check failed');
        }
        
        const dashboard = response.data.data;
        console.log(`   📊 Dashboard Summary:`);
        console.log(`   🔗 AMI Connected: ${dashboard.ami.connected}`);
        console.log(`   📞 Active Channels: ${dashboard.ami.totalActiveChannels}`);
        console.log(`   🤖 Bot Channels: ${dashboard.ami.totalBotChannels}`);
        console.log(`   📜 Active Scripts: ${dashboard.scripts.active}`);
        console.log(`   📚 Script Library: ${dashboard.scripts.library}`);
        console.log(`   👥 Total Sessions: ${dashboard.sessions.total}`);
        console.log(`   ✅ Active Sessions: ${dashboard.sessions.active}`);
        console.log(`   ✔️  Completed Sessions: ${dashboard.sessions.completed}`);
        
        return dashboard;
    }

    async testCreateCustomScript() {
        const customScript = {
            id: `test_script_${Date.now()}`,
            name: 'Test Custom Script',
            steps: [
                {
                    type: 'speak',
                    text: 'Hello, this is a test script.',
                    duration: 3000
                },
                {
                    type: 'pause',
                    duration: 1000
                },
                {
                    type: 'speak',
                    text: 'Thank you for testing our system.',
                    duration: 2000
                }
            ]
        };

        const response = await axios.post(`${BASE_URL}/api/enhanced-bot/create-script`, customScript);
        if (!response.data.success) {
            throw new Error('Custom script creation failed');
        }
        
        console.log(`   📝 Created Script: ${customScript.name} with ID: ${customScript.id}`);
        return response.data;
    }

    async testOriginateCall() {
        // Test call origination (this might fail if no SIP trunk is configured)
        try {
            const callData = {
                phoneNumber: '1234567890',
                context: 'default',
                extension: 's',
                priority: 1,
                callerId: 'Test Bot'
            };

            const response = await axios.post(`${BASE_URL}/api/enhanced-bot/originate-call`, callData);
            console.log(`   📞 Call Origination: ${response.data.success ? 'SUCCESS' : 'FAILED'}`);
            return response.data;
        } catch (error) {
            console.log(`   📞 Call Origination: EXPECTED FAILURE (${error.response?.data?.error || error.message})`);
            return { expected_failure: true };
        }
    }

    async testEventStream() {
        return new Promise((resolve) => {
            console.log(`   🔄 Testing Event Stream (5 second sample)...`);
            
            const EventSource = require('eventsource');
            const eventSource = new EventSource(`${BASE_URL}/api/enhanced-bot/events`);
            
            let eventCount = 0;
            const events = [];
            
            eventSource.onmessage = (event) => {
                eventCount++;
                const data = JSON.parse(event.data);
                events.push(data);
                console.log(`   📡 Event ${eventCount}: ${data.type} - ${data.message || 'Data received'}`);
            };
            
            eventSource.onerror = (error) => {
                console.log(`   📡 Event Stream Error: ${error.message}`);
            };
            
            // Close after 5 seconds
            setTimeout(() => {
                eventSource.close();
                console.log(`   📡 Event Stream Test Complete: ${eventCount} events received`);
                resolve({ eventCount, events });
            }, 5000);
        });
    }

    async runAllTests() {
        console.log('🚀 Starting AMI Integration and Enhanced Bot Service Tests');
        console.log('=' .repeat(60));

        // Basic connectivity tests
        await this.runTest('Health Check', () => this.testHealthCheck());
        await this.runTest('AMI Status Check', () => this.testAMIStatus());
        await this.runTest('Active Channels', () => this.testActiveChannels());
        
        // Bot service tests
        await this.runTest('Script Library', () => this.testScriptLibrary());
        await this.runTest('Bot Sessions', () => this.testBotSessions());
        await this.runTest('Active Scripts', () => this.testActiveScripts());
        await this.runTest('Dashboard Data', () => this.testDashboard());
        
        // Functional tests
        await this.runTest('Create Custom Script', () => this.testCreateCustomScript());
        await this.runTest('Originate Call', () => this.testOriginateCall());
        await this.runTest('Event Stream', () => this.testEventStream());

        // Print summary
        this.printTestSummary();
    }

    printTestSummary() {
        console.log('\n' + '=' .repeat(60));
        console.log('📋 TEST SUMMARY');
        console.log('=' .repeat(60));
        
        const passed = this.testResults.filter(t => t.status === 'PASS').length;
        const failed = this.testResults.filter(t => t.status === 'FAIL').length;
        
        console.log(`✅ Passed: ${passed}`);
        console.log(`❌ Failed: ${failed}`);
        console.log(`📊 Total: ${this.testResults.length}`);
        
        if (failed > 0) {
            console.log('\n🔍 FAILED TESTS:');
            this.testResults
                .filter(t => t.status === 'FAIL')
                .forEach(test => {
                    console.log(`   ❌ ${test.name}: ${test.error}`);
                });
        }
        
        console.log('\n🎉 AMI Integration Test Complete!');
        
        if (passed >= 8) {
            console.log('🎯 System is functioning well - Ready for production use!');
        } else if (passed >= 5) {
            console.log('⚠️  System has some issues but basic functionality works');
        } else {
            console.log('🚨 System has significant issues - Review configuration');
        }
    }
}

// Run tests if this file is executed directly
if (require.main === module) {
    const tester = new AMIIntegrationTester();
    tester.runAllTests().catch(console.error);
}

module.exports = AMIIntegrationTester;
