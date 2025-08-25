const logger = require('../utils/logger');
const Bot = require('../models/Bot');
const ttsService = require('../services/ttsService');
const audioBridgeService = require('../services/audioBridgeService');
const vicidialService = require('../services/vicidialService');
const AMIClient = require('../services/AMIClient');
const fs = require('fs').promises;
const path = require('path');

class BotAudioDiagnostic {
  constructor() {
    this.diagnosticResults = {};
  }

  /**
   * Comprehensive diagnostic for bot audio issues
   */
  async runFullDiagnostic(botId, agentId) {
    console.log('='.repeat(60));
    console.log('🔍 STARTING BOT AUDIO DIAGNOSTIC');
    console.log('='.repeat(60));

    this.diagnosticResults = {
      botId,
      agentId,
      timestamp: new Date().toISOString(),
      tests: {}
    };

    try {
      // Test 1: Bot Script Content
      await this.testBotScript(botId);
      
      // Test 2: TTS Service
      await this.testTTSService(botId);
      
      // Test 3: Audio Bridge Service
      await this.testAudioBridgeService(botId, agentId);
      
      // Test 4: Vicidial Connection
      await this.testVicidialConnection(agentId);
      
      // Test 5: File System Permissions
      await this.testFileSystemPermissions();
      
      // Test 6: Environment Configuration
      await this.testEnvironmentConfig();
      
      // Test 7: AMI Connectivity
      await this.testAMIConnectivity();

      // Generate Report
      this.generateDiagnosticReport();
      
    } catch (error) {
      logger.error('Diagnostic failed:', error);
      console.log('❌ DIAGNOSTIC FAILED:', error.message);
    }
  }

  /**
   * Test 1: Check bot script content
   */
  async testBotScript(botId) {
    console.log('\n📝 Testing Bot Script Content...');
    
    try {
      const bot = await Bot.findById(botId);
      
      if (!bot) {
        this.diagnosticResults.tests.botScript = {
          status: 'FAILED',
          error: 'Bot not found in database',
          recommendation: 'Verify the bot ID exists in your database'
        };
        console.log('❌ Bot not found');
        return;
      }

      console.log(`✅ Bot found: ${bot.name}`);
      console.log(`   Script length: ${bot.script ? bot.script.length : 0} characters`);

      if (!bot.script || bot.script.trim().length === 0) {
        this.diagnosticResults.tests.botScript = {
          status: 'FAILED',
          error: 'Bot script is empty or undefined',
          recommendation: 'Add content to the bot script in your database or admin interface'
        };
        console.log('❌ Bot script is empty');
        return;
      }

      // Extract welcome message (same logic as botService)
      const lines = bot.script.split('\n');
      const welcomeLine = lines.find(line => 
        line.toLowerCase().includes('welcome') || 
        line.toLowerCase().includes('hello') ||
        line.toLowerCase().includes('greeting')
      );

      const welcomeMessage = welcomeLine || lines[0] || 'Hello, I am your assistant bot.';
      
      console.log(`   Welcome message: "${welcomeMessage}"`);
      console.log(`   Total script lines: ${lines.length}`);

      this.diagnosticResults.tests.botScript = {
        status: 'PASSED',
        scriptLength: bot.script.length,
        welcomeMessage: welcomeMessage,
        totalLines: lines.length
      };

    } catch (error) {
      this.diagnosticResults.tests.botScript = {
        status: 'ERROR',
        error: error.message
      };
      console.log('❌ Error testing bot script:', error.message);
    }
  }

  /**
   * Test 2: TTS Service functionality
   */
  async testTTSService(botId) {
    console.log('\n🔊 Testing TTS Service...');
    
    try {
      const testText = 'Hello, this is a test of the text to speech service.';
      console.log(`   Testing with text: "${testText}"`);
      
      const startTime = Date.now();
      const audioResult = await ttsService.synthesizeSpeech(testText);
      const duration = Date.now() - startTime;
      
      if (!audioResult || !audioResult.audio) {
        this.diagnosticResults.tests.tts = {
          status: 'FAILED',
          error: 'TTS service returned no audio data',
          recommendation: 'Check Google Cloud TTS configuration and credentials'
        };
        console.log('❌ TTS service returned no audio');
        return;
      }

      console.log(`✅ TTS synthesis successful`);
      console.log(`   Audio size: ${audioResult.audio.length} bytes`);
      console.log(`   MIME type: ${audioResult.mimeType}`);
      console.log(`   Duration: ${duration}ms`);

      // Save test audio file
      const testAudioPath = path.join(__dirname, '../audio_output', `tts_test_${Date.now()}.wav`);
      await fs.writeFile(testAudioPath, audioResult.audio);
      console.log(`   Test audio saved: ${testAudioPath}`);

      this.diagnosticResults.tests.tts = {
        status: 'PASSED',
        audioSize: audioResult.audio.length,
        mimeType: audioResult.mimeType,
        synthesisTime: duration,
        testAudioPath: testAudioPath
      };

    } catch (error) {
      this.diagnosticResults.tests.tts = {
        status: 'ERROR',
        error: error.message,
        recommendation: 'Check Google Cloud TTS service configuration, credentials, and network connectivity'
      };
      console.log('❌ TTS service error:', error.message);
    }
  }

  /**
   * Test 3: Audio Bridge Service
   */
  async testAudioBridgeService(botId, agentId) {
    console.log('\n🌉 Testing Audio Bridge Service...');
    
    try {
      // Test audio directory
      const audioDir = path.join(__dirname, '../audio_output');
      const dirExists = await fs.access(audioDir).then(() => true).catch(() => false);
      
      if (!dirExists) {
        console.log('❌ Audio output directory does not exist');
        this.diagnosticResults.tests.audioBridge = {
          status: 'FAILED',
          error: 'Audio output directory missing',
          recommendation: 'Create audio output directory and ensure write permissions'
        };
        return;
      }

      console.log('✅ Audio output directory exists');

      // Test with mock audio data
      const mockAudioData = {
        audio: Buffer.from('mock audio data'),
        mimeType: 'audio/wav'
      };

      const testCallId = `test_call_${Date.now()}`;
      
      console.log(`   Testing playAudioToCall with call ID: ${testCallId}`);
      
      const result = await audioBridgeService.playAudioToCall(
        testCallId, 
        mockAudioData, 
        agentId, 
        'test_session'
      );

      console.log(`   Audio bridge result:`, result);

      this.diagnosticResults.tests.audioBridge = {
        status: result.success ? 'PASSED' : 'FAILED',
        method: result.method,
        audioFile: result.audioFile,
        result: result
      };

      if (!result.success) {
        console.log('❌ Audio bridge playback failed');
      } else {
        console.log('✅ Audio bridge test completed');
      }

    } catch (error) {
      this.diagnosticResults.tests.audioBridge = {
        status: 'ERROR',
        error: error.message
      };
      console.log('❌ Audio bridge error:', error.message);
    }
  }

  /**
   * Test 4: Vicidial Connection
   */
  async testVicidialConnection(agentId) {
    console.log('\n📞 Testing Vicidial Connection...');
    
    try {
      // Test basic connection
      const loginResult = await vicidialService.loginAgent(agentId, 'test_password');
      
      if (loginResult.success) {
        console.log('✅ Vicidial connection successful');
        console.log(`   Session ID: ${loginResult.sessionId}`);
        
        this.diagnosticResults.tests.vicidial = {
          status: 'PASSED',
          sessionId: loginResult.sessionId,
          loginSuccess: true
        };
      } else {
        console.log('❌ Vicidial connection failed');
        this.diagnosticResults.tests.vicidial = {
          status: 'FAILED',
          error: loginResult.error || 'Login failed',
          recommendation: 'Check Vicidial server configuration and agent credentials'
        };
      }

    } catch (error) {
      this.diagnosticResults.tests.vicidial = {
        status: 'ERROR',
        error: error.message,
        recommendation: 'Check network connectivity to Vicidial server'
      };
      console.log('❌ Vicidial connection error:', error.message);
    }
  }

  /**
   * Test 5: File System Permissions
   */
  async testFileSystemPermissions() {
    console.log('\n📁 Testing File System Permissions...');
    
    try {
      const audioDir = path.join(__dirname, '../audio_output');
      
      // Test write permissions
      const testFile = path.join(audioDir, `permission_test_${Date.now()}.txt`);
      await fs.writeFile(testFile, 'permission test');
      await fs.unlink(testFile);
      
      console.log('✅ File system write permissions OK');
      
      this.diagnosticResults.tests.fileSystem = {
        status: 'PASSED',
        audioDirectory: audioDir,
        writePermissions: true
      };

    } catch (error) {
      this.diagnosticResults.tests.fileSystem = {
        status: 'FAILED',
        error: error.message,
        recommendation: 'Ensure the application has write permissions to the audio output directory'
      };
      console.log('❌ File system permission error:', error.message);
    }
  }

  /**
   * Test 6: Environment Configuration
   */
  async testEnvironmentConfig() {
    console.log('\n⚙️  Testing Environment Configuration...');
    
    const requiredEnvVars = [
      'GOOGLE_CLOUD_TTS_KEY_FILE',
      'VICIDIAL_API_URL',
      'VICIDIAL_API_USER',
      'VICIDIAL_API_PASS'
    ];

    const optionalEnvVars = [
      'ASTERISK_HOST',
      'ASTERISK_PORT',
      'ASTERISK_USER',
      'ASTERISK_PASS',
      'VICIDIAL_AUDIO_DIR'
    ];

    const envStatus = {
      required: {},
      optional: {}
    };

    // Check required environment variables
    for (const envVar of requiredEnvVars) {
      const value = process.env[envVar];
      envStatus.required[envVar] = {
        present: !!value,
        value: value ? '[REDACTED]' : undefined
      };
      
      if (value) {
        console.log(`✅ ${envVar}: configured`);
      } else {
        console.log(`❌ ${envVar}: missing`);
      }
    }

    // Check optional environment variables
    for (const envVar of optionalEnvVars) {
      const value = process.env[envVar];
      envStatus.optional[envVar] = {
        present: !!value,
        value: value ? '[REDACTED]' : undefined
      };
      
      if (value) {
        console.log(`ℹ️  ${envVar}: configured`);
      } else {
        console.log(`⚠️  ${envVar}: not configured (optional)`);
      }
    }

    const allRequiredPresent = Object.values(envStatus.required).every(env => env.present);
    
    this.diagnosticResults.tests.environment = {
      status: allRequiredPresent ? 'PASSED' : 'FAILED',
      required: envStatus.required,
      optional: envStatus.optional,
      recommendation: allRequiredPresent ? null : 'Configure missing required environment variables'
    };
  }

  /**
   * Test 7: AMI Connectivity
   */
  async testAMIConnectivity() {
    console.log('\n📡 Testing AMI Connectivity...');
    
    try {
      // AMI configuration
      const amiConfig = {
        host: process.env.ASTERISK_HOST || '138.201.82.40',
        port: parseInt(process.env.ASTERISK_PORT) || 5038,
        username: process.env.ASTERISK_USER || 'admin',
        password: process.env.ASTERISK_PASS || '1234'
      };
      
      console.log(`   Connecting to AMI: ${amiConfig.host}:${amiConfig.port}`);
      console.log(`   Username: ${amiConfig.username}`);
      
      const amiClient = new AMIClient(amiConfig);
      
      // Test connection with timeout
      const connectionTimeout = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('AMI connection timeout')), 10000)
      );
      
      const connectionTest = amiClient.connect().then(() => {
        console.log('✅ AMI connection established');
        
        // Test a simple command
        return amiClient.sendCommand('CoreShowChannels', {});
      }).then((response) => {
        console.log('✅ AMI command test successful');
        console.log(`   Response: ${JSON.stringify(response).substring(0, 100)}...`);
        
        // Disconnect
        amiClient.disconnect();
        
        return {
          status: 'PASSED',
          host: amiConfig.host,
          port: amiConfig.port,
          username: amiConfig.username,
          commandTest: true,
          response: response
        };
      });
      
      const result = await Promise.race([connectionTest, connectionTimeout]);
      
      this.diagnosticResults.tests.ami = result;
      
    } catch (error) {
      console.log('❌ AMI connectivity failed:', error.message);
      
      let recommendation = 'Check AMI configuration and network connectivity';
      
      if (error.message.includes('timeout')) {
        recommendation = 'AMI connection timed out. Check if Asterisk AMI is enabled and accessible on the specified host/port';
      } else if (error.message.includes('ECONNREFUSED')) {
        recommendation = 'Connection refused. Ensure Asterisk is running and AMI is enabled in manager.conf';
      } else if (error.message.includes('Authentication')) {
        recommendation = 'AMI authentication failed. Check username and password in manager.conf';
      }
      
      this.diagnosticResults.tests.ami = {
        status: 'FAILED',
        error: error.message,
        recommendation: recommendation,
        host: process.env.ASTERISK_HOST || '138.201.82.40',
        port: parseInt(process.env.ASTERISK_PORT) || 5038,
        username: process.env.ASTERISK_USER || 'admin'
      };
    }
  }

  /**
   * Generate comprehensive diagnostic report
   */
  generateDiagnosticReport() {
    console.log('\n' + '='.repeat(60));
    console.log('📋 DIAGNOSTIC REPORT');
    console.log('='.repeat(60));

    const testResults = this.diagnosticResults.tests;
    const passedTests = Object.values(testResults).filter(test => test.status === 'PASSED').length;
    const totalTests = Object.keys(testResults).length;

    console.log(`Overall Status: ${passedTests}/${totalTests} tests passed`);
    console.log(`Bot ID: ${this.diagnosticResults.botId}`);
    console.log(`Agent ID: ${this.diagnosticResults.agentId}`);
    console.log(`Timestamp: ${this.diagnosticResults.timestamp}`);

    console.log('\n🔍 Detailed Results:');
    
    for (const [testName, result] of Object.entries(testResults)) {
      const statusIcon = result.status === 'PASSED' ? '✅' : 
                        result.status === 'FAILED' ? '❌' : '⚠️';
      
      console.log(`\n${statusIcon} ${testName.toUpperCase()}: ${result.status}`);
      
      if (result.error) {
        console.log(`   Error: ${result.error}`);
      }
      
      if (result.recommendation) {
        console.log(`   💡 Recommendation: ${result.recommendation}`);
      }
    }

    // Critical Issues Summary
    const criticalIssues = Object.entries(testResults)
      .filter(([_, result]) => result.status === 'FAILED')
      .map(([testName, result]) => ({ test: testName, error: result.error, recommendation: result.recommendation }));

    if (criticalIssues.length > 0) {
      console.log('\n🚨 CRITICAL ISSUES TO FIX:');
      criticalIssues.forEach((issue, index) => {
        console.log(`\n${index + 1}. ${issue.test.toUpperCase()}`);
        console.log(`   Problem: ${issue.error}`);
        console.log(`   Solution: ${issue.recommendation}`);
      });
    } else {
      console.log('\n✅ No critical issues found!');
    }

    // Save diagnostic report to file
    this.saveDiagnosticReport();
  }

  /**
   * Save diagnostic report to file
   */
  async saveDiagnosticReport() {
    try {
      const reportPath = path.join(__dirname, `bot_audio_diagnostic_${Date.now()}.json`);
      await fs.writeFile(reportPath, JSON.stringify(this.diagnosticResults, null, 2));
      console.log(`\n💾 Diagnostic report saved: ${reportPath}`);
    } catch (error) {
      console.log('⚠️  Could not save diagnostic report:', error.message);
    }
  }
}

// CLI interface for running diagnostics
if (require.main === module) {
  const diagnostic = new BotAudioDiagnostic();
  
  const botId = process.argv[2];
  const agentId = process.argv[3];
  
  if (!botId || !agentId) {
    console.log('Usage: node botAudioDiagnostic.js <botId> <agentId>');
    console.log('Example: node botAudioDiagnostic.js 507f1f77bcf86cd799439011 1001');
    process.exit(1);
  }
  
  diagnostic.runFullDiagnostic(botId, agentId)
    .then(() => {
      console.log('\n🏁 Diagnostic completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Diagnostic failed:', error);
      process.exit(1);
    });
}

module.exports = BotAudioDiagnostic;
