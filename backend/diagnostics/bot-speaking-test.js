const logger = require('../utils/logger');
const botService = require('../services/botService');
const ttsService = require('../services/ttsService');
const audioBridgeService = require('../services/audioBridgeService');
const botAssignmentService = require('../services/botAssignmentService');
const vicidialApiService = require('../services/vicidialApiService');
const sttService = require('../services/sttService');
const fs = require('fs');
const path = require('path');

/**
 * Comprehensive test to diagnose why bots are not speaking during calls
 */
class BotSpeakingDiagnostic {
  constructor() {
    this.testResults = {
      timestamp: new Date(),
      tests: [],
      summary: {
        passed: 0,
        failed: 0,
        warnings: 0
      }
    };
  }

  async runAllTests() {
    console.log('\n=== BOT SPEAKING DIAGNOSTIC TEST ===\n');
    
    try {
      // Test 1: Verify bot assignments and active status
      await this.testBotAssignments();
      
      // Test 2: Test TTS service functionality
      await this.testTTSService();
      
      // Test 3: Test audio bridge service
      await this.testAudioBridgeService();
      
      // Test 4: Test bot script extraction
      await this.testBotScriptExtraction();
      
      // Test 5: Test STT service connectivity
      await this.testSTTService();
      
      // Test 6: Test Vicidial API connectivity
      await this.testVicidialAPI();
      
      // Test 7: Simulate bot conversation flow
      await this.testBotConversationFlow();
      
      // Test 8: Test agent activation and readiness
      await this.testAgentReadiness();
      
      // Test 9: Test session timeout handling
      await this.testSessionTimeouts();
      
      // Test 10: Check audio file permissions and paths
      await this.testAudioFileHandling();
      
      // Generate final report
      this.generateReport();
      
    } catch (error) {
      logger.error('Diagnostic test failed:', error);
      this.addTestResult('CRITICAL_ERROR', false, `Diagnostic test crashed: ${error.message}`);
    }
    
    return this.testResults;
  }

  async testBotAssignments() {
    console.log('📋 Testing bot assignments...');
    
    try {
      // First, initialize Firebase if not already done
      const { initializeFirebase } = require('../config/firebase');
      try {
        initializeFirebase();
      } catch (e) {
        // Already initialized
      }
      
      // Initialize assignments from database
      await botAssignmentService.initializeAssignments();
      
      const assignments = Array.from(botAssignmentService.activeAssignments.values());
      
      if (assignments.length === 0) {
        this.addTestResult('BOT_ASSIGNMENTS', false, 'No active bot assignments found');
        return;
      }
      
      let activeAssignments = 0;
      for (const assignment of assignments) {
        if (assignment.agentLoginInfo && assignment.agentLoginInfo.active) {
          activeAssignments++;
          
          // Check if bot exists
          try {
            const bot = await botService.getBotById(assignment.botId);
            if (!bot) {
              this.addTestResult('BOT_ASSIGNMENT_VALIDATION', false, 
                `Bot ${assignment.botId} assigned to agent ${assignment.agentId} does not exist`);
            } else {
              // Check if bot has script
              if (!bot.script || bot.script.trim() === '') {
                this.addTestResult('BOT_SCRIPT_VALIDATION', false, 
                  `Bot ${assignment.botId} has no script configured`);
              }
            }
          } catch (error) {
            this.addTestResult('BOT_RETRIEVAL', false, 
              `Failed to retrieve bot ${assignment.botId}: ${error.message}`);
          }
        }
      }
      
      this.addTestResult('BOT_ASSIGNMENTS', activeAssignments > 0, 
        `Found ${activeAssignments} active bot assignments out of ${assignments.length} total`);
        
    } catch (error) {
      this.addTestResult('BOT_ASSIGNMENTS', false, `Error checking assignments: ${error.message}`);
    }
  }

  async testTTSService() {
    console.log('🗣️ Testing TTS service...');
    
    try {
      // Initialize Firebase and Google Cloud first
      const { initializeFirebase } = require('../config/firebase');
      const { initializeGoogleCloud } = require('../config/googleCloud');
      
      try {
        initializeFirebase();
        initializeGoogleCloud();
      } catch (initError) {
        this.addTestResult('SERVICE_INITIALIZATION', false, `Failed to initialize services: ${initError.message}`);
        return;
      }
      
      // Test TTS initialization
      await ttsService.initialize();
      
      this.addTestResult('TTS_INITIALIZATION', true, 'TTS service initialized successfully');
      
      // Test audio generation
      const testText = "Hello, this is a test message from your bot.";
      const audioData = await ttsService.synthesizeSpeech(testText, {
        voice: 'en-US-Standard-A',
        speakingRate: 1.0,
        pitch: 0.0,
        includeAudioContent: true
      });
      
      if (audioData && (audioData.audioContent || audioData.filePath)) {
        const audioSize = audioData.audioContent ? audioData.audioContent.length : 'file-cached';
        this.addTestResult('TTS_GENERATION', true, 
          `TTS generated ${audioSize} bytes of audio for test message`);
        
        // Save test audio file for verification if audio content is available
        if (audioData.audioContent) {
          const testAudioPath = path.join(__dirname, '../temp', 'test-tts.wav');
          fs.writeFileSync(testAudioPath, audioData.audioContent);
          
          this.addTestResult('TTS_FILE_CREATION', true, 
            `Test audio saved to ${testAudioPath}`);
        } else if (audioData.filePath) {
          this.addTestResult('TTS_FILE_CREATION', true, 
            `Test audio cached at ${audioData.filePath}`);
        }
      } else {
        this.addTestResult('TTS_GENERATION', false, 'TTS failed to generate audio or audio content');
      }
      
    } catch (error) {
      this.addTestResult('TTS_SERVICE', false, `TTS test failed: ${error.message}`);
    }
  }

  async testAudioBridgeService() {
    console.log('🔊 Testing audio bridge service...');
    
    try {
      // Test if AMI connection is active
      if (audioBridgeService.ami && audioBridgeService.ami.connected) {
        this.addTestResult('AMI_CONNECTION', true, 'AMI connection is active');
      } else {
        this.addTestResult('AMI_CONNECTION', false, 'AMI connection not established');
      }
      
      // Test audio directory paths
      const audioDir = process.env.VICIDIAL_AUDIO_DIR || '/var/lib/asterisk/sounds';
      try {
        if (fs.existsSync(audioDir)) {
          const stats = fs.statSync(audioDir);
          if (stats.isDirectory()) {
            this.addTestResult('AUDIO_DIRECTORY', true, `Audio directory exists: ${audioDir}`);
          } else {
            this.addTestResult('AUDIO_DIRECTORY', false, `Audio path is not a directory: ${audioDir}`);
          }
        } else {
          this.addTestResult('AUDIO_DIRECTORY', false, `Audio directory does not exist: ${audioDir}`);
        }
      } catch (error) {
        this.addTestResult('AUDIO_DIRECTORY', false, `Cannot access audio directory: ${error.message}`);
      }
      
      // Test ffmpeg availability
      const { spawn } = require('child_process');
      try {
        const ffmpegTest = spawn('ffmpeg', ['-version']);
        ffmpegTest.on('close', (code) => {
          if (code === 0) {
            this.addTestResult('FFMPEG_AVAILABILITY', true, 'FFmpeg is available for audio conversion');
          } else {
            this.addTestResult('FFMPEG_AVAILABILITY', false, 'FFmpeg test returned error code');
          }
        });
        
        ffmpegTest.on('error', (error) => {
          this.addTestResult('FFMPEG_AVAILABILITY', false, `FFmpeg not available: ${error.message}`);
        });
      } catch (error) {
        this.addTestResult('FFMPEG_AVAILABILITY', false, `Cannot test FFmpeg: ${error.message}`);
      }
      
    } catch (error) {
      this.addTestResult('AUDIO_BRIDGE_SERVICE', false, `Audio bridge test failed: ${error.message}`);
    }
  }

  async testBotScriptExtraction() {
    console.log('📝 Testing bot script extraction...');
    
    try {
      // Get all bots and test script extraction
      const bots = await botService.getAllBots();
      
      if (bots.length === 0) {
        this.addTestResult('BOT_SCRIPT_EXTRACTION', false, 'No bots found to test');
        return;
      }
      
      let scriptsWithContent = 0;
      for (const bot of bots) {
        if (bot.script && bot.script.trim() !== '') {
          scriptsWithContent++;
          
          // Test welcome message extraction
          const welcomeMessage = botService.extractWelcomeMessage(bot.script);
          
          if (welcomeMessage && welcomeMessage !== "Hello! Thank you for calling. How can I help you today?") {
            this.addTestResult('WELCOME_MESSAGE_EXTRACTION', true, 
              `Bot ${bot.id || 'unknown'} extracted custom welcome: "${welcomeMessage}"`);
          } else {
            this.addTestResult('WELCOME_MESSAGE_EXTRACTION', 'warning', 
              `Bot ${bot.id || 'unknown'} using default welcome message`);
          }
        }
      }
      
      this.addTestResult('BOT_SCRIPT_EXTRACTION', scriptsWithContent > 0, 
        `${scriptsWithContent} of ${bots.length} bots have configured scripts`);
        
    } catch (error) {
      this.addTestResult('BOT_SCRIPT_EXTRACTION', false, `Script extraction test failed: ${error.message}`);
    }
  }

  async testSTTService() {
    console.log('🎤 Testing STT service...');
    
    try {
      // Test Vosk server connectivity
      const voskConnected = sttService.isConnected && sttService.isConnected();
      
      this.addTestResult('STT_VOSK_CONNECTION', voskConnected, 
        voskConnected ? 'Vosk STT server is connected' : 'Vosk STT server not connected');
      
      // Test STT configuration
      const sttConfig = process.env.VOSK_SERVER_URL || 'ws://localhost:2700';
      this.addTestResult('STT_CONFIGURATION', true, `STT configured for: ${sttConfig}`);
      
    } catch (error) {
      this.addTestResult('STT_SERVICE', false, `STT test failed: ${error.message}`);
    }
  }

  async testVicidialAPI() {
    console.log('📞 Testing Vicidial API connectivity...');
    
    try {
      // Test if we can get agent status for any active agents
      const assignments = Array.from(botAssignmentService.activeAssignments.values());
      
      if (assignments.length > 0) {
        const firstAgent = assignments[0].agentId;
        
        try {
          const agentStatus = await vicidialApiService.isAgentReady(firstAgent);
          
          this.addTestResult('VICIDIAL_API_CONNECTIVITY', true, 
            `Successfully checked agent ${firstAgent} status: ${agentStatus.status || 'unknown'}`);
        } catch (apiError) {
          this.addTestResult('VICIDIAL_API_CONNECTIVITY', false, 
            `Failed to check agent status: ${apiError.message}`);
        }
      } else {
        this.addTestResult('VICIDIAL_API_CONNECTIVITY', 'warning', 
          'No agents available to test API connectivity');
      }
      
    } catch (error) {
      this.addTestResult('VICIDIAL_API', false, `Vicidial API test failed: ${error.message}`);
    }
  }

  async testBotConversationFlow() {
    console.log('💬 Testing bot conversation flow simulation...');
    
    try {
      // Simulate the conversation flow without actual call
      const testCallId = `test_call_${Date.now()}`;
      const assignments = Array.from(botAssignmentService.activeAssignments.values());
      
      if (assignments.length === 0) {
        this.addTestResult('BOT_CONVERSATION_FLOW', false, 'No bot assignments for flow test');
        return;
      }
      
      const assignment = assignments[0];
      const bot = await botService.getBotById(assignment.botId);
      
      if (!bot) {
        this.addTestResult('BOT_CONVERSATION_FLOW', false, 'Cannot retrieve bot for flow test');
        return;
      }
      
      // Test welcome message extraction and TTS generation
      const welcomeMessage = botService.extractWelcomeMessage(bot.script);
      
      if (welcomeMessage) {
        // Test TTS generation for welcome message
        const audioData = await ttsService.synthesizeSpeech(welcomeMessage, {
          voice: bot.voice || 'en-US-Standard-A',
          ...bot.ttsConfig
        });
        
        if (audioData && audioData.length > 0) {
          this.addTestResult('BOT_CONVERSATION_FLOW', true, 
            `Conversation flow test successful: generated ${audioData.length} bytes for welcome message`);
        } else {
          this.addTestResult('BOT_CONVERSATION_FLOW', false, 
            'Conversation flow failed: no audio generated for welcome message');
        }
      } else {
        this.addTestResult('BOT_CONVERSATION_FLOW', false, 
          'Conversation flow failed: no welcome message extracted');
      }
      
    } catch (error) {
      this.addTestResult('BOT_CONVERSATION_FLOW', false, 
        `Conversation flow test failed: ${error.message}`);
    }
  }

  async testAgentReadiness() {
    console.log('👤 Testing agent readiness...');
    
    try {
      const assignments = Array.from(botAssignmentService.activeAssignments.values());
      
      if (assignments.length === 0) {
        this.addTestResult('AGENT_READINESS', false, 'No agents to test readiness');
        return;
      }
      
      let readyAgents = 0;
      for (const assignment of assignments) {
        try {
          const readyResult = await vicidialApiService.isAgentReady(assignment.agentId);
          
          if (readyResult.success && readyResult.isReady) {
            readyAgents++;
          }
          
          this.addTestResult('AGENT_STATUS_CHECK', readyResult.success, 
            `Agent ${assignment.agentId}: ${readyResult.status || 'unknown'}`);
            
        } catch (error) {
          this.addTestResult('AGENT_STATUS_CHECK', false, 
            `Failed to check agent ${assignment.agentId}: ${error.message}`);
        }
      }
      
      this.addTestResult('AGENT_READINESS', readyAgents > 0, 
        `${readyAgents} of ${assignments.length} agents are ready`);
        
    } catch (error) {
      this.addTestResult('AGENT_READINESS', false, `Agent readiness test failed: ${error.message}`);
    }
  }

  async testSessionTimeouts() {
    console.log('⏱️ Testing session timeout configurations...');
    
    try {
      const bots = await botService.getAllBots();
      
      let properlyConfigured = 0;
      for (const bot of bots) {
        const settings = bot.settings || {};
        
        const conversationTimeout = settings.conversationTimeout || 30000;
        const silenceTimeout = settings.silenceTimeout || 5000;
        const maxDuration = settings.maxConversationDuration || 300000;
        
        if (conversationTimeout > 0 && silenceTimeout > 0 && maxDuration > 0) {
          properlyConfigured++;
        }
        
        // Check for reasonable timeout values
        if (conversationTimeout < 10000) {
          this.addTestResult('TIMEOUT_CONFIGURATION', 'warning', 
            `Bot ${bot.id || 'unknown'} has very short conversation timeout: ${conversationTimeout}ms`);
        }
        
        if (silenceTimeout < 2000) {
          this.addTestResult('TIMEOUT_CONFIGURATION', 'warning', 
            `Bot ${bot.id || 'unknown'} has very short silence timeout: ${silenceTimeout}ms`);
        }
      }
      
      this.addTestResult('SESSION_TIMEOUTS', properlyConfigured > 0, 
        `${properlyConfigured} of ${bots.length} bots have timeout configurations`);
        
    } catch (error) {
      this.addTestResult('SESSION_TIMEOUTS', false, `Timeout test failed: ${error.message}`);
    }
  }

  async testAudioFileHandling() {
    console.log('📁 Testing audio file handling...');
    
    try {
      // Create temp directory if it doesn't exist
      const tempDir = path.join(__dirname, '../temp');
      if (!fs.existsSync(tempDir)) {
        try {
          fs.mkdirSync(tempDir, { recursive: true });
          this.addTestResult('TEMP_DIRECTORY', true, 'Created temp directory for audio files');
        } catch (error) {
          this.addTestResult('TEMP_DIRECTORY', false, `Cannot create temp directory: ${error.message}`);
          return;
        }
      } else {
        this.addTestResult('TEMP_DIRECTORY', true, 'Temp directory exists');
      }
      
      // Test file permissions
      const testFilePath = path.join(tempDir, `test_${Date.now()}.txt`);
      try {
        fs.writeFileSync(testFilePath, 'test');
        fs.unlinkSync(testFilePath);
        this.addTestResult('FILE_PERMISSIONS', true, 'File write/delete permissions OK');
      } catch (error) {
        this.addTestResult('FILE_PERMISSIONS', false, `File permissions issue: ${error.message}`);
      }
      
      // Check disk space (simplified check)
      try {
        const stats = fs.statSync(tempDir);
        this.addTestResult('DISK_SPACE', true, 'Temp directory accessible for file operations');
      } catch (error) {
        this.addTestResult('DISK_SPACE', false, `Cannot access temp directory: ${error.message}`);
      }
      
    } catch (error) {
      this.addTestResult('AUDIO_FILE_HANDLING', false, `Audio file test failed: ${error.message}`);
    }
  }

  addTestResult(testName, passed, message) {
    const result = {
      test: testName,
      passed: passed === true,
      warning: passed === 'warning',
      message,
      timestamp: new Date()
    };
    
    this.testResults.tests.push(result);
    
    if (passed === true) {
      this.testResults.summary.passed++;
      console.log(`✅ ${testName}: ${message}`);
    } else if (passed === 'warning') {
      this.testResults.summary.warnings++;
      console.log(`⚠️ ${testName}: ${message}`);
    } else {
      this.testResults.summary.failed++;
      console.log(`❌ ${testName}: ${message}`);
    }
  }

  generateReport() {
    console.log('\n=== DIAGNOSTIC REPORT ===');
    console.log(`✅ Passed: ${this.testResults.summary.passed}`);
    console.log(`❌ Failed: ${this.testResults.summary.failed}`);
    console.log(`⚠️ Warnings: ${this.testResults.summary.warnings}`);
    
    const totalTests = this.testResults.summary.passed + 
                      this.testResults.summary.failed + 
                      this.testResults.summary.warnings;
    
    console.log(`📊 Success Rate: ${Math.round((this.testResults.summary.passed / totalTests) * 100)}%`);
    
    // Critical failures that would prevent bot speaking
    const criticalFailures = this.testResults.tests.filter(test => 
      !test.passed && !test.warning && 
      ['TTS_GENERATION', 'BOT_ASSIGNMENTS', 'AMI_CONNECTION', 'BOT_CONVERSATION_FLOW'].includes(test.test)
    );
    
    if (criticalFailures.length > 0) {
      console.log('\n🚨 CRITICAL ISSUES FOUND:');
      criticalFailures.forEach(failure => {
        console.log(`   - ${failure.test}: ${failure.message}`);
      });
    }
    
    // Save detailed report
    const reportPath = path.join(__dirname, `bot-diagnostic-report-${Date.now()}.json`);
    fs.writeFileSync(reportPath, JSON.stringify(this.testResults, null, 2));
    console.log(`\n📋 Detailed report saved to: ${reportPath}`);
    
    return this.testResults;
  }
}

// Export for use in API or standalone execution
module.exports = BotSpeakingDiagnostic;

// Run if called directly
if (require.main === module) {
  const diagnostic = new BotSpeakingDiagnostic();
  diagnostic.runAllTests().then(() => {
    console.log('\n✅ Diagnostic complete');
    process.exit(0);
  }).catch(error => {
    console.error('\n❌ Diagnostic failed:', error);
    process.exit(1);
  });
}
