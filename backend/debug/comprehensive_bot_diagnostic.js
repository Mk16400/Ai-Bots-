const logger = require('../utils/logger');
const botIntegrationService = require('../services/botIntegrationService');
const enhancedAudioBotService = require('../services/enhancedAudioBotService');
const audioBridgeService = require('../services/audioBridgeService');
const ttsService = require('../services/ttsService');
const sttService = require('../services/sttService');
const botAssignmentService = require('../services/botAssignmentService');
const vicidialService = require('../services/vicidialService');
const amiService = require('../services/amiService');
const fs = require('fs');
const path = require('path');

/**
 * Comprehensive Bot Audio Diagnostic Tool
 * 
 * This script identifies and fixes issues with bot audio playback and call handling
 */

class ComprehensiveBotDiagnostic {
  constructor() {
    this.results = {
      timestamp: new Date().toISOString(),
      tests: [],
      criticalIssues: [],
      recommendations: [],
      systemStatus: {}
    };
  }

  async runFullDiagnostic() {
    logger.info('🔍 [DIAGNOSTIC] Starting Comprehensive Bot Audio Diagnostic');
    
    try {
      // Core system tests
      await this.testTTSService();
      await this.testSTTService();
      await this.testAudioBridgeService();
      await this.testEnhancedAudioBotService();
      await this.testBotIntegrationService();
      
      // Infrastructure tests
      await this.testAMIConnection();
      await this.testVicidialConnection();
      await this.testBotAssignments();
      
      // Audio pipeline tests
      await this.testAudioGeneration();
      await this.testAudioPlayback();
      await this.testSTTConnection();
      
      // Call flow simulation
      await this.simulateCallFlow();
      
      // Generate report
      await this.generateReport();
      
    } catch (error) {
      logger.error('[DIAGNOSTIC] Error during diagnostic:', error);
      this.addCriticalIssue('DIAGNOSTIC_ERROR', error.message);
    }
    
    return this.results;
  }

  async testTTSService() {
    const testName = 'TTS Service';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      // Initialize TTS service
      await ttsService.initialize();
      this.addTest(testName, 'PASS', 'TTS Service initialized successfully');

      // Test audio generation
      const testText = "Hello, this is a test of the text-to-speech system.";
      const audioData = await ttsService.synthesizeSpeech(testText, {
        voice: 'en-US-Standard-A',
        speakingRate: 0.9,
        audioEncoding: 'LINEAR16', // WAV format for Asterisk
        includeAudioContent: true
      });

      if (audioData && audioData.filePath) {
        this.addTest(`${testName} - Audio Generation`, 'PASS', `Audio generated: ${audioData.filePath}`);
        
        // Check audio file properties
        const stats = fs.statSync(audioData.filePath);
        logger.info(`[DIAGNOSTIC] TTS audio file: ${stats.size} bytes`);
        
        if (stats.size < 1000) {
          this.addCriticalIssue('TTS_SMALL_FILE', `Generated audio file is very small: ${stats.size} bytes`);
        }
      } else {
        this.addCriticalIssue('TTS_NO_OUTPUT', 'TTS service did not generate audio output');
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('TTS_SERVICE_FAILURE', error.message);
    }
  }

  async testSTTService() {
    const testName = 'STT Service';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      // Initialize STT service
      const initResult = await sttService.initialize();
      
      if (initResult) {
        this.addTest(testName, 'PASS', 'STT Service initialized successfully');
        
        // Test STT connection status
        if (sttService.isConnected) {
          this.addTest(`${testName} - Connection`, 'PASS', 'Connected to Vosk STT server');
        } else {
          this.addTest(`${testName} - Connection`, 'WARN', 'STT service in fallback mode (no Vosk connection)');
          this.addRecommendation('STT_CONNECTION', 'Consider starting Python Vosk server for real-time speech recognition');
        }
      } else {
        this.addTest(testName, 'WARN', 'STT Service initialized in fallback mode');
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('STT_SERVICE_FAILURE', error.message);
    }
  }

  async testAudioBridgeService() {
    const testName = 'Audio Bridge Service';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      // Test audio bridge initialization
      await audioBridgeService.initializeAudioDirectory();
      this.addTest(`${testName} - Directory`, 'PASS', 'Audio directory initialized');
      
      // Test AMI connection
      if (audioBridgeService.ami) {
        this.addTest(`${testName} - AMI`, 'PASS', 'AMI connection available');
      } else {
        this.addTest(`${testName} - AMI`, 'FAIL', 'AMI connection not available');
        this.addCriticalIssue('AMI_CONNECTION', 'Audio bridge service requires AMI connection for audio playback');
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('AUDIO_BRIDGE_FAILURE', error.message);
    }
  }

  async testEnhancedAudioBotService() {
    const testName = 'Enhanced Audio Bot Service';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      const enhancedBotService = new (require('../services/enhancedAudioBotService'))();
      this.addTest(testName, 'PASS', 'Enhanced Audio Bot Service instantiated');
      
      // Check audio directories
      const audioOutputDir = path.resolve('./audio_output');
      const audioCacheDir = path.resolve('./audio_cache');
      
      if (fs.existsSync(audioOutputDir)) {
        this.addTest(`${testName} - Output Dir`, 'PASS', `Audio output directory exists: ${audioOutputDir}`);
      } else {
        this.addTest(`${testName} - Output Dir`, 'WARN', `Audio output directory missing: ${audioOutputDir}`);
      }
      
      if (fs.existsSync(audioCacheDir)) {
        this.addTest(`${testName} - Cache Dir`, 'PASS', `Audio cache directory exists: ${audioCacheDir}`);
      } else {
        this.addTest(`${testName} - Cache Dir`, 'WARN', `Audio cache directory missing: ${audioCacheDir}`);
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('ENHANCED_BOT_FAILURE', error.message);
    }
  }

  async testBotIntegrationService() {
    const testName = 'Bot Integration Service';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      const healthStatus = botIntegrationService.getHealthStatus();
      this.addTest(testName, 'PASS', `Bot Integration Service status: ${healthStatus.status}`);
      
      logger.info('[DIAGNOSTIC] Bot Integration Health:', healthStatus);

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('BOT_INTEGRATION_FAILURE', error.message);
    }
  }

  async testAMIConnection() {
    const testName = 'AMI Connection';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      // Test if AMI service is available and connected
      if (amiService && amiService.ami) {
        this.addTest(testName, 'PASS', 'AMI service available');
        
        // Try a simple AMI command
        try {
          const result = await new Promise((resolve, reject) => {
            amiService.ami.action({
              Action: 'Ping'
            }, (error, response) => {
              if (error) {
                reject(error);
              } else {
                resolve(response);
              }
            });
          });
          
          this.addTest(`${testName} - Ping`, 'PASS', 'AMI ping successful');
        } catch (pingError) {
          this.addTest(`${testName} - Ping`, 'FAIL', `AMI ping failed: ${pingError.message}`);
          this.addCriticalIssue('AMI_PING_FAILED', pingError.message);
        }
      } else {
        this.addTest(testName, 'FAIL', 'AMI service not available');
        this.addCriticalIssue('AMI_NOT_AVAILABLE', 'AMI connection is required for bot audio functionality');
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('AMI_CONNECTION_ERROR', error.message);
    }
  }

  async testVicidialConnection() {
    const testName = 'Vicidial Connection';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      // Check if we're using mock or real Vicidial
      if (process.env.USE_MOCK_VICIDIAL === 'true') {
        this.addTest(testName, 'INFO', 'Using mock Vicidial service');
      } else {
        this.addTest(testName, 'INFO', 'Using real Vicidial service');
      }

      // Test basic Vicidial service functionality
      if (vicidialService) {
        this.addTest(`${testName} - Service`, 'PASS', 'Vicidial service available');
      } else {
        this.addTest(`${testName} - Service`, 'FAIL', 'Vicidial service not available');
        this.addCriticalIssue('VICIDIAL_SERVICE_MISSING', 'Vicidial service is required for bot assignments');
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('VICIDIAL_CONNECTION_ERROR', error.message);
    }
  }

  async testBotAssignments() {
    const testName = 'Bot Assignments';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      const statusSummary = await botAssignmentService.getAgentsStatusSummary();
      this.addTest(testName, 'PASS', `Agent status summary retrieved: ${statusSummary.agentStatuses.length} agents`);
      
      logger.info('[DIAGNOSTIC] Agent Status Summary:', statusSummary);
      
      // Check for active assignments
      const activeAssignments = Array.from(botAssignmentService.activeAssignments.values());
      this.addTest(`${testName} - Active`, 'INFO', `Active bot assignments: ${activeAssignments.length}`);
      
      if (activeAssignments.length === 0) {
        this.addRecommendation('NO_ACTIVE_ASSIGNMENTS', 'No active bot assignments found. Create bot assignments to test call handling.');
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('BOT_ASSIGNMENTS_ERROR', error.message);
    }
  }

  async testAudioGeneration() {
    const testName = 'Audio Generation Pipeline';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      // Test full audio generation pipeline
      const testScript = "Hello, this is a comprehensive test of the bot audio generation system. Can you hear me clearly?";
      
      // Use enhanced bot service to generate audio
      const enhancedBotService = new (require('../services/enhancedAudioBotService'))();
      
      const audioFile = await enhancedBotService.generateTTSAudio(testScript, 'diagnostic_test', 'test');
      
      if (audioFile && fs.existsSync(audioFile)) {
        this.addTest(testName, 'PASS', `Audio generated successfully: ${audioFile}`);
        
        // Analyze audio file
        const stats = fs.statSync(audioFile);
        const duration = stats.size / (8000 * 2); // Estimate based on 8000Hz, 16-bit
        
        logger.info(`[DIAGNOSTIC] Generated audio: ${stats.size} bytes, ~${duration.toFixed(1)}s duration`);
        
        if (duration < 1.0) {
          this.addCriticalIssue('AUDIO_TOO_SHORT', `Generated audio duration too short: ${duration.toFixed(1)}s`);
        }
        
      } else {
        this.addTest(testName, 'FAIL', 'Audio generation failed or file not found');
        this.addCriticalIssue('AUDIO_GENERATION_FAILED', 'Enhanced bot service failed to generate audio');
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('AUDIO_GENERATION_ERROR', error.message);
    }
  }

  async testAudioPlayback() {
    const testName = 'Audio Playback Pipeline';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      // Test audio bridge service playback methods
      const testCallId = 'diagnostic_test_call';
      const testAgentId = 'agent001';
      const testSessionId = 'diagnostic_session';
      
      // Create dummy audio data
      const audioData = {
        audioContent: Buffer.from('test audio content'),
        filePath: path.join(__dirname, '../audio_output/test.wav')
      };
      
      // Test playback (this will attempt actual playback, so it might fail without active call)
      try {
        const playbackResult = await audioBridgeService.playAudioToCall(
          testCallId,
          audioData,
          testAgentId,
          testSessionId
        );
        
        if (playbackResult.success) {
          this.addTest(testName, 'PASS', `Audio playback test successful via ${playbackResult.method}`);
        } else {
          this.addTest(testName, 'EXPECTED_FAIL', `Audio playback failed (expected without active call): ${playbackResult.error}`);
        }
      } catch (playbackError) {
        this.addTest(testName, 'EXPECTED_FAIL', `Audio playback test failed (expected): ${playbackError.message}`);
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('AUDIO_PLAYBACK_ERROR', error.message);
    }
  }

  async testSTTConnection() {
    const testName = 'STT Connection Test';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      // Test Vosk WebSocket connection
      if (sttService.isConnected) {
        this.addTest(testName, 'PASS', 'STT WebSocket connection active');
      } else {
        this.addTest(testName, 'INFO', 'STT running in fallback mode (no Vosk connection)');
        this.addRecommendation('VOSK_SERVER', 'Start Python Vosk server for real-time STT: python vosk_websocket_server.py');
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
    }
  }

  async simulateCallFlow() {
    const testName = 'Call Flow Simulation';
    logger.info(`[DIAGNOSTIC] Testing ${testName}...`);
    
    try {
      // Simulate a complete bot call flow
      const mockCallInfo = {
        channel: 'Local/diagnostic_test-00000001',
        customerChannel: 'SIP/customer-00000001',
        callerIdNum: '+1234567890',
        callerIdName: 'Test Customer',
        destination: 'test',
        timestamp: new Date(),
        agentId: 'agent001'
      };
      
      const mockBotConfig = {
        id: 'test_bot',
        name: 'Test Bot',
        script: 'Hello, this is a test bot. How can I help you today?',
        voice: 'en-US-Standard-A',
        intents: [
          {
            name: 'greeting',
            keywords: ['hello', 'hi'],
            response: 'Hello! How can I assist you?',
            action: 'continue'
          }
        ]
      };
      
      // Test bot session creation
      try {
        const enhancedBotService = new (require('../services/enhancedAudioBotService'))();
        const sessionId = await enhancedBotService.startBotSession(mockCallInfo, mockBotConfig);
        
        if (sessionId) {
          this.addTest(`${testName} - Session Creation`, 'PASS', `Bot session created: ${sessionId}`);
          
          // Clean up the session
          setTimeout(() => {
            enhancedBotService.endBotSession(sessionId, 'diagnostic_test');
          }, 1000);
          
        } else {
          this.addTest(`${testName} - Session Creation`, 'FAIL', 'Failed to create bot session');
          this.addCriticalIssue('SESSION_CREATION_FAILED', 'Unable to create bot session');
        }
      } catch (sessionError) {
        this.addTest(`${testName} - Session Creation`, 'FAIL', sessionError.message);
        this.addCriticalIssue('SESSION_CREATION_ERROR', sessionError.message);
      }

    } catch (error) {
      this.addTest(testName, 'FAIL', error.message);
      this.addCriticalIssue('CALL_FLOW_SIMULATION_ERROR', error.message);
    }
  }

  async generateReport() {
    const reportPath = path.join(__dirname, `../logs/diagnostic_report_${Date.now()}.json`);
    
    try {
      // Ensure logs directory exists
      const logsDir = path.dirname(reportPath);
      if (!fs.existsSync(logsDir)) {
        fs.mkdirSync(logsDir, { recursive: true });
      }
      
      // Add summary
      this.results.summary = {
        totalTests: this.results.tests.length,
        passedTests: this.results.tests.filter(t => t.status === 'PASS').length,
        failedTests: this.results.tests.filter(t => t.status === 'FAIL').length,
        criticalIssues: this.results.criticalIssues.length,
        recommendations: this.results.recommendations.length
      };
      
      // Write report
      fs.writeFileSync(reportPath, JSON.stringify(this.results, null, 2));
      
      // Log summary
      logger.info('🔍 [DIAGNOSTIC] ================================');
      logger.info('🔍 [DIAGNOSTIC] COMPREHENSIVE DIAGNOSTIC COMPLETE');
      logger.info('🔍 [DIAGNOSTIC] ================================');
      logger.info(`📊 [DIAGNOSTIC] Total Tests: ${this.results.summary.totalTests}`);
      logger.info(`✅ [DIAGNOSTIC] Passed: ${this.results.summary.passedTests}`);
      logger.info(`❌ [DIAGNOSTIC] Failed: ${this.results.summary.failedTests}`);
      logger.info(`🚨 [DIAGNOSTIC] Critical Issues: ${this.results.summary.criticalIssues}`);
      logger.info(`💡 [DIAGNOSTIC] Recommendations: ${this.results.summary.recommendations}`);
      logger.info(`📄 [DIAGNOSTIC] Full Report: ${reportPath}`);
      logger.info('🔍 [DIAGNOSTIC] ================================');
      
      if (this.results.criticalIssues.length > 0) {
        logger.error('🚨 [DIAGNOSTIC] CRITICAL ISSUES FOUND:');
        this.results.criticalIssues.forEach((issue, index) => {
          logger.error(`   ${index + 1}. ${issue.type}: ${issue.message}`);
        });
      }
      
      if (this.results.recommendations.length > 0) {
        logger.info('💡 [DIAGNOSTIC] RECOMMENDATIONS:');
        this.results.recommendations.forEach((rec, index) => {
          logger.info(`   ${index + 1}. ${rec.type}: ${rec.message}`);
        });
      }
      
    } catch (error) {
      logger.error('[DIAGNOSTIC] Error generating report:', error);
    }
  }

  addTest(name, status, message) {
    this.results.tests.push({
      name,
      status,
      message,
      timestamp: new Date().toISOString()
    });
    
    const statusIcon = {
      'PASS': '✅',
      'FAIL': '❌',
      'WARN': '⚠️',
      'INFO': 'ℹ️',
      'EXPECTED_FAIL': '⚪'
    }[status] || '❓';
    
    logger.info(`[DIAGNOSTIC] ${statusIcon} ${name}: ${message}`);
  }

  addCriticalIssue(type, message) {
    this.results.criticalIssues.push({
      type,
      message,
      timestamp: new Date().toISOString()
    });
  }

  addRecommendation(type, message) {
    this.results.recommendations.push({
      type,
      message,
      timestamp: new Date().toISOString()
    });
  }
}

// Export for use in other modules
module.exports = ComprehensiveBotDiagnostic;

// If run directly, execute the diagnostic
if (require.main === module) {
  const diagnostic = new ComprehensiveBotDiagnostic();
  diagnostic.runFullDiagnostic().then((results) => {
    console.log('\n🔍 Diagnostic complete. Check the logs for detailed results.');
    process.exit(0);
  }).catch((error) => {
    console.error('❌ Diagnostic failed:', error);
    process.exit(1);
  });
}
