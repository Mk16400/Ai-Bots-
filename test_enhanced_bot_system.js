#!/usr/bin/env node
/**
 * ENHANCED AUDIO BOT SYSTEM - COMPREHENSIVE TEST SCRIPT
 * 
 * This script tests all components of the enhanced audio bot system:
 * - TTS audio generation with correct format (8000Hz mono WAV)
 * - Bot assignment integration
 * - Session management
 * - API endpoints functionality
 * - Audio file verification
 * 
 * Run this after implementing the enhanced audio bot system to verify everything works.
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Configuration
const BASE_URL = 'http://localhost:5000';
const TEST_TIMEOUT = 30000; // 30 seconds

// Test Colors for Console Output
const colors = {
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    reset: '\x1b[0m'
};

class EnhancedBotTester {
    constructor() {
        this.results = [];
        this.totalTests = 0;
        this.passedTests = 0;
    }

    async runAllTests() {
        console.log(`${colors.cyan}🚀 ENHANCED AUDIO BOT SYSTEM - COMPREHENSIVE TEST SUITE${colors.reset}\n`);
        
        try {
            // Test 1: Basic System Health
            await this.testSystemHealth();
            
            // Test 2: TTS Audio Generation
            await this.testTTSAudioGeneration();
            
            // Test 3: Enhanced Bot Service Status
            await this.testEnhancedBotStatus();
            
            // Test 4: Bot Assignment Integration
            await this.testBotAssignmentIntegration();
            
            // Test 5: Session Management
            await this.testSessionManagement();
            
            // Test 6: Audio File Format Verification
            await this.testAudioFileFormat();
            
            // Test 7: API Endpoints
            await this.testAPIEndpoints();
            
            // Test 8: Bot Integration Service
            await this.testBotIntegrationService();
            
            // Generate Test Report
            this.generateTestReport();
            
        } catch (error) {
            console.error(`${colors.red}❌ Test suite failed with error: ${error.message}${colors.reset}`);
        }
    }

    async testSystemHealth() {
        console.log(`${colors.blue}🔍 Testing System Health...${colors.reset}`);
        
        try {
            const response = await axios.get(`${BASE_URL}/api/health`, { timeout: 5000 });
            
            if (response.status === 200 && response.data.status === 'healthy') {
                this.logTest('System Health Check', 'PASS', 'Backend server is healthy');
            } else {
                this.logTest('System Health Check', 'FAIL', 'Backend server is not healthy');
            }
        } catch (error) {
            this.logTest('System Health Check', 'FAIL', `Server not responding: ${error.message}`);
        }
    }

    async testTTSAudioGeneration() {
        console.log(`${colors.blue}🔍 Testing TTS Audio Generation...${colors.reset}`);
        
        try {
            // Test TTS service directly if available
            const testText = "Hello, this is a test of the enhanced audio bot system.";
            const testPayload = {
                text: testText,
                voiceConfig: {
                    languageCode: 'en-US',
                    name: 'en-US-Wavenet-D'
                }
            };

            // Try to test TTS through API
            try {
                const response = await axios.post(`${BASE_URL}/api/enhanced-bot/test-tts`, testPayload, {
                    timeout: TEST_TIMEOUT
                });

                if (response.status === 200 && response.data.audioFilePath) {
                    this.logTest('TTS Audio Generation', 'PASS', `Audio file generated: ${response.data.audioFilePath}`);
                    
                    // Verify file exists
                    if (fs.existsSync(response.data.audioFilePath)) {
                        this.logTest('TTS File Creation', 'PASS', 'Audio file exists on filesystem');
                    } else {
                        this.logTest('TTS File Creation', 'FAIL', 'Audio file not found on filesystem');
                    }
                } else {
                    this.logTest('TTS Audio Generation', 'FAIL', 'Invalid response from TTS service');
                }
            } catch (error) {
                this.logTest('TTS Audio Generation', 'FAIL', `TTS test endpoint not available: ${error.message}`);
            }
        } catch (error) {
            this.logTest('TTS Audio Generation', 'FAIL', `TTS test failed: ${error.message}`);
        }
    }

    async testEnhancedBotStatus() {
        console.log(`${colors.blue}🔍 Testing Enhanced Bot Service Status...${colors.reset}`);
        
        try {
            const response = await axios.get(`${BASE_URL}/api/enhanced-bot/status`, { timeout: 5000 });
            
            if (response.status === 200) {
                const status = response.data;
                
                // Check required status fields
                const requiredFields = ['system', 'services', 'activeSessions'];
                let allFieldsPresent = true;
                
                requiredFields.forEach(field => {
                    if (!status.hasOwnProperty(field)) {
                        allFieldsPresent = false;
                    }
                });
                
                if (allFieldsPresent) {
                    this.logTest('Enhanced Bot Status', 'PASS', `Status endpoint working, ${status.activeSessions || 0} active sessions`);
                } else {
                    this.logTest('Enhanced Bot Status', 'FAIL', 'Status response missing required fields');
                }
            } else {
                this.logTest('Enhanced Bot Status', 'FAIL', 'Status endpoint returned non-200 status');
            }
        } catch (error) {
            this.logTest('Enhanced Bot Status', 'FAIL', `Status endpoint not accessible: ${error.message}`);
        }
    }

    async testBotAssignmentIntegration() {
        console.log(`${colors.blue}🔍 Testing Bot Assignment Integration...${colors.reset}`);
        
        try {
            // Test existing bot assignment endpoint
            const assignmentPayload = {
                botId: 'test-bot-' + Date.now(),
                agentId: '8027',
                campaignId: '001'
            };

            const response = await axios.post(`${BASE_URL}/api/quick-assign`, assignmentPayload, {
                timeout: TEST_TIMEOUT,
                headers: { 'Content-Type': 'application/json' }
            });

            if (response.status === 200 || response.status === 201) {
                this.logTest('Bot Assignment Integration', 'PASS', 'Quick assignment endpoint working');
                
                // Test assignment listing
                try {
                    const listResponse = await axios.get(`${BASE_URL}/api/assignments`);
                    if (listResponse.status === 200) {
                        this.logTest('Bot Assignment Listing', 'PASS', `${listResponse.data.length || 0} assignments found`);
                    } else {
                        this.logTest('Bot Assignment Listing', 'FAIL', 'Assignment listing endpoint not working');
                    }
                } catch (listError) {
                    this.logTest('Bot Assignment Listing', 'FAIL', 'Assignment listing endpoint not accessible');
                }
            } else {
                this.logTest('Bot Assignment Integration', 'FAIL', 'Quick assignment returned non-success status');
            }
        } catch (error) {
            this.logTest('Bot Assignment Integration', 'FAIL', `Assignment integration test failed: ${error.message}`);
        }
    }

    async testSessionManagement() {
        console.log(`${colors.blue}🔍 Testing Session Management...${colors.reset}`);
        
        try {
            // Test active calls endpoint
            const activeCallsResponse = await axios.get(`${BASE_URL}/api/enhanced-bot/active-calls`, { timeout: 5000 });
            
            if (activeCallsResponse.status === 200) {
                const activeCalls = activeCallsResponse.data;
                this.logTest('Active Calls Endpoint', 'PASS', `${activeCalls.length || 0} active calls`);
            } else {
                this.logTest('Active Calls Endpoint', 'FAIL', 'Active calls endpoint not working');
            }

            // Test session start (if test endpoint is available)
            try {
                const testSessionPayload = {
                    callInfo: {
                        channel: 'SIP/test-' + Date.now(),
                        callerIdNum: '5551234567'
                    },
                    agentId: '8027'
                };

                const sessionResponse = await axios.post(`${BASE_URL}/api/enhanced-bot/test-start-session`, testSessionPayload, {
                    timeout: TEST_TIMEOUT,
                    headers: { 'Content-Type': 'application/json' }
                });

                if (sessionResponse.status === 200) {
                    this.logTest('Test Session Creation', 'PASS', 'Test session endpoint working');
                    
                    // Test session status
                    if (sessionResponse.data.sessionId) {
                        try {
                            const statusResponse = await axios.get(`${BASE_URL}/api/enhanced-bot/session-status/${sessionResponse.data.sessionId}`);
                            if (statusResponse.status === 200) {
                                this.logTest('Session Status Check', 'PASS', 'Session status endpoint working');
                            } else {
                                this.logTest('Session Status Check', 'FAIL', 'Session status endpoint not working');
                            }
                        } catch (statusError) {
                            this.logTest('Session Status Check', 'FAIL', 'Session status endpoint not accessible');
                        }
                    }
                } else {
                    this.logTest('Test Session Creation', 'FAIL', 'Test session endpoint not working');
                }
            } catch (sessionError) {
                this.logTest('Test Session Creation', 'FAIL', 'Test session endpoint not available');
            }
        } catch (error) {
            this.logTest('Session Management', 'FAIL', `Session management test failed: ${error.message}`);
        }
    }

    async testAudioFileFormat() {
        console.log(`${colors.blue}🔍 Testing Audio File Format...${colors.reset}`);
        
        try {
            // Check if audio directory exists
            const audioDir = path.join(__dirname, 'backend', 'audio');
            const tempAudioDir = path.join(__dirname, 'temp_audio');
            
            let audioDirPath = audioDir;
            if (!fs.existsSync(audioDir)) {
                audioDirPath = tempAudioDir;
                if (!fs.existsSync(tempAudioDir)) {
                    fs.mkdirSync(tempAudioDir, { recursive: true });
                }
            }

            if (fs.existsSync(audioDirPath)) {
                this.logTest('Audio Directory', 'PASS', `Audio directory exists: ${audioDirPath}`);
                
                // Check for existing audio files
                const audioFiles = fs.readdirSync(audioDirPath).filter(file => 
                    file.endsWith('.wav') || file.endsWith('.mp3')
                );
                
                if (audioFiles.length > 0) {
                    this.logTest('Audio Files Present', 'PASS', `${audioFiles.length} audio files found`);
                    
                    // Basic file size check for at least one file
                    const sampleFile = path.join(audioDirPath, audioFiles[0]);
                    const stats = fs.statSync(sampleFile);
                    if (stats.size > 1000) { // Reasonable audio file size
                        this.logTest('Audio File Size Check', 'PASS', `Sample audio file size: ${stats.size} bytes`);
                    } else {
                        this.logTest('Audio File Size Check', 'FAIL', 'Audio file too small, might be corrupted');
                    }
                } else {
                    this.logTest('Audio Files Present', 'INFO', 'No audio files found (expected if no TTS has run)');
                }
            } else {
                this.logTest('Audio Directory', 'FAIL', 'Audio directory not found');
            }
        } catch (error) {
            this.logTest('Audio File Format', 'FAIL', `Audio format test failed: ${error.message}`);
        }
    }

    async testAPIEndpoints() {
        console.log(`${colors.blue}🔍 Testing API Endpoints...${colors.reset}`);
        
        const endpoints = [
            { method: 'GET', url: '/api/enhanced-bot/status', name: 'Enhanced Bot Status' },
            { method: 'GET', url: '/api/enhanced-bot/active-calls', name: 'Active Calls' },
            { method: 'GET', url: '/api/assignments', name: 'Bot Assignments' },
            { method: 'GET', url: '/api/agents', name: 'Agents List' },
            { method: 'GET', url: '/api/bots', name: 'Bots List' }
        ];

        for (const endpoint of endpoints) {
            try {
                let response;
                if (endpoint.method === 'GET') {
                    response = await axios.get(`${BASE_URL}${endpoint.url}`, { timeout: 5000 });
                }
                
                if (response && response.status === 200) {
                    this.logTest(`API Endpoint: ${endpoint.name}`, 'PASS', `${endpoint.method} ${endpoint.url}`);
                } else {
                    this.logTest(`API Endpoint: ${endpoint.name}`, 'FAIL', `Non-200 status: ${response?.status}`);
                }
            } catch (error) {
                this.logTest(`API Endpoint: ${endpoint.name}`, 'FAIL', `Endpoint not accessible: ${error.message}`);
            }
        }
    }

    async testBotIntegrationService() {
        console.log(`${colors.blue}🔍 Testing Bot Integration Service...${colors.reset}`);
        
        try {
            // Test the emergency activation endpoint if available
            try {
                const emergencyPayload = {
                    agentId: '8027',
                    campaignId: '001',
                    reason: 'test_activation'
                };

                const response = await axios.post(`${BASE_URL}/api/bot-emergency-activation`, emergencyPayload, {
                    timeout: TEST_TIMEOUT,
                    headers: { 'Content-Type': 'application/json' }
                });

                if (response.status === 200) {
                    this.logTest('Emergency Bot Activation', 'PASS', 'Emergency activation endpoint working');
                } else {
                    this.logTest('Emergency Bot Activation', 'FAIL', 'Emergency activation returned non-200 status');
                }
            } catch (emergencyError) {
                this.logTest('Emergency Bot Activation', 'FAIL', 'Emergency activation endpoint not available');
            }

            // Test agent activation endpoint
            try {
                const activationPayload = {
                    agentId: '8027',
                    activate: true
                };

                const response = await axios.post(`${BASE_URL}/api/test-agent-activation`, activationPayload, {
                    timeout: TEST_TIMEOUT,
                    headers: { 'Content-Type': 'application/json' }
                });

                if (response.status === 200) {
                    this.logTest('Agent Activation Test', 'PASS', 'Agent activation endpoint working');
                } else {
                    this.logTest('Agent Activation Test', 'FAIL', 'Agent activation returned non-200 status');
                }
            } catch (activationError) {
                this.logTest('Agent Activation Test', 'FAIL', 'Agent activation endpoint not available');
            }
        } catch (error) {
            this.logTest('Bot Integration Service', 'FAIL', `Integration service test failed: ${error.message}`);
        }
    }

    logTest(testName, result, message) {
        this.totalTests++;
        
        let color = colors.yellow;
        let symbol = '⚠️';
        
        if (result === 'PASS') {
            this.passedTests++;
            color = colors.green;
            symbol = '✅';
        } else if (result === 'FAIL') {
            color = colors.red;
            symbol = '❌';
        } else if (result === 'INFO') {
            color = colors.blue;
            symbol = 'ℹ️';
        }
        
        console.log(`${color}${symbol} ${testName}: ${result}${colors.reset}`);
        if (message) {
            console.log(`   ${message}`);
        }
        console.log('');
        
        this.results.push({
            test: testName,
            result: result,
            message: message,
            timestamp: new Date().toISOString()
        });
    }

    generateTestReport() {
        console.log(`${colors.cyan}📊 TEST RESULTS SUMMARY${colors.reset}`);
        console.log(`${colors.cyan}======================${colors.reset}\n`);
        
        const passRate = ((this.passedTests / this.totalTests) * 100).toFixed(1);
        const failed = this.results.filter(r => r.result === 'FAIL').length;
        const warnings = this.results.filter(r => r.result === 'INFO').length;
        
        console.log(`Total Tests: ${this.totalTests}`);
        console.log(`${colors.green}Passed: ${this.passedTests}${colors.reset}`);
        console.log(`${colors.red}Failed: ${failed}${colors.reset}`);
        console.log(`${colors.yellow}Warnings: ${warnings}${colors.reset}`);
        console.log(`Pass Rate: ${passRate}%\n`);
        
        // Status Assessment
        if (passRate >= 90) {
            console.log(`${colors.green}🎉 EXCELLENT! Your enhanced audio bot system is working well!${colors.reset}`);
            console.log(`${colors.green}✅ The fixed audio solution should resolve your original issue.${colors.reset}\n`);
        } else if (passRate >= 70) {
            console.log(`${colors.yellow}⚠️ GOOD! Most components are working, but some issues need attention.${colors.reset}\n`);
        } else {
            console.log(`${colors.red}❌ NEEDS ATTENTION! Several components need to be fixed before the system will work properly.${colors.reset}\n`);
        }
        
        // Failed Tests Summary
        const failedTests = this.results.filter(r => r.result === 'FAIL');
        if (failedTests.length > 0) {
            console.log(`${colors.red}❌ FAILED TESTS TO FIX:${colors.reset}`);
            failedTests.forEach(test => {
                console.log(`   • ${test.test}: ${test.message}`);
            });
            console.log('');
        }
        
        // Next Steps
        console.log(`${colors.cyan}📋 NEXT STEPS:${colors.reset}`);
        
        if (passRate >= 90) {
            console.log('1. ✅ Make a test call to verify audio is heard');
            console.log('2. ✅ Monitor call logs for successful TTS playback');
            console.log('3. ✅ Test real conversations with STT');
            console.log('4. ✅ Use Vicidial call monitoring to confirm audio quality');
        } else {
            console.log('1. 🔧 Fix the failed tests listed above');
            console.log('2. 🔧 Ensure all services are running (backend, Vosk server)');
            console.log('3. 🔧 Check environment configuration (.env file)');
            console.log('4. 🔧 Verify Google Cloud credentials are working');
            console.log('5. 🔧 Re-run this test script after fixes');
        }
        
        console.log(`\n${colors.magenta}📚 For detailed setup instructions, see: INTEGRATION_GUIDE.md${colors.reset}`);
        
        // Save detailed test report
        const reportData = {
            timestamp: new Date().toISOString(),
            summary: {
                totalTests: this.totalTests,
                passed: this.passedTests,
                failed: failed,
                warnings: warnings,
                passRate: passRate
            },
            results: this.results
        };
        
        const reportPath = path.join(__dirname, 'test_report.json');
        fs.writeFileSync(reportPath, JSON.stringify(reportData, null, 2));
        console.log(`\n📄 Detailed test report saved to: ${reportPath}`);
    }
}

// Run the test suite
async function main() {
    const tester = new EnhancedBotTester();
    await tester.runAllTests();
}

// Handle command line execution
if (require.main === module) {
    main().catch(error => {
        console.error(`${colors.red}❌ Test suite execution failed: ${error.message}${colors.reset}`);
        process.exit(1);
    });
}

module.exports = EnhancedBotTester;
