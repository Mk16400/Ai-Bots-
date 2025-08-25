const logger = require('../utils/logger');
const audioBridgeService = require('../services/audioBridgeService');
const ttsService = require('../services/ttsService');
const fs = require('fs').promises;
const path = require('path');

class AudioBridgeTester {
  constructor() {
    this.testResults = {};
  }

  async runCompleteAudioTest() {
    console.log('='.repeat(60));
    console.log('🔊 AUDIO BRIDGE COMPREHENSIVE TEST');
    console.log('='.repeat(60));

    try {
      // Test 1: TTS Service
      await this.testTTSService();
      
      // Test 2: Audio Bridge Service
      await this.testAudioBridgeService();
      
      // Test 3: File System Operations
      await this.testFileSystemOperations();
      
      // Test 4: Audio Conversion
      await this.testAudioConversion();
      
      // Test 5: AMI Connection
      await this.testAMIConnection();
      
      // Test 6: Channel Detection
      await this.testChannelDetection();
      
      // Test 7: Full Audio Pipeline
      await this.testFullAudioPipeline();

      // Generate Report
      this.generateTestReport();
      
    } catch (error) {
      logger.error('Audio bridge test failed:', error);
      console.log('❌ TEST FAILED:', error.message);
    }
  }

  async testTTSService() {
    console.log('\n🎤 Testing TTS Service...');
    
    try {
      const testText = "Hello, this is a test message from the bot audio system.";
      
      const audioData = await ttsService.synthesizeSpeech(testText, {
        voice: 'en-US-Standard-A',
        speakingRate: 1.0
      });
      
      if (audioData && audioData.audio) {
        console.log('✅ TTS Service: Audio generated successfully');
        console.log(`   Audio size: ${audioData.audio.length} bytes`);
        console.log(`   MIME type: ${audioData.mimeType}`);
        
        this.testResults.tts = {
          status: 'PASS',
          audioSize: audioData.audio.length,
          mimeType: audioData.mimeType
        };
      } else {
        throw new Error('TTS returned invalid audio data');
      }
      
    } catch (error) {
      console.log('❌ TTS Service failed:', error.message);
      this.testResults.tts = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async testAudioBridgeService() {
    console.log('\n🔗 Testing Audio Bridge Service...');
    
    try {
      // Check if audio bridge service is properly initialized
      if (!audioBridgeService) {
        throw new Error('Audio bridge service not initialized');
      }
      
      // Check if AMI is connected
      if (!audioBridgeService.ami) {
        console.log('⚠️  AMI not initialized - this may cause issues');
      } else {
        console.log('✅ AMI connection available');
      }
      
      // Check audio directory
      const audioDir = audioBridgeService.audioDirectory;
      const dirExists = await fs.access(audioDir).then(() => true).catch(() => false);
      
      if (dirExists) {
        console.log(`✅ Audio directory exists: ${audioDir}`);
      } else {
        console.log(`❌ Audio directory missing: ${audioDir}`);
      }
      
      this.testResults.audioBridge = {
        status: 'PASS',
        amiConnected: !!audioBridgeService.ami,
        audioDirExists: dirExists
      };
      
    } catch (error) {
      console.log('❌ Audio Bridge Service failed:', error.message);
      this.testResults.audioBridge = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async testFileSystemOperations() {
    console.log('\n📁 Testing File System Operations...');
    
    try {
      const testDir = path.join(__dirname, '../audio_output/test');
      const testFile = path.join(testDir, 'test_audio.wav');
      
      // Create test directory
      await fs.mkdir(testDir, { recursive: true });
      console.log('✅ Test directory created');
      
      // Create test audio file
      const testAudioBuffer = Buffer.from('test audio data');
      await fs.writeFile(testFile, testAudioBuffer);
      console.log('✅ Test audio file created');
      
      // Read test file
      const readBuffer = await fs.readFile(testFile);
      console.log(`✅ Test file read: ${readBuffer.length} bytes`);
      
      // Clean up
      await fs.unlink(testFile);
      await fs.rmdir(testDir);
      console.log('✅ Test files cleaned up');
      
      this.testResults.fileSystem = {
        status: 'PASS',
        operations: ['create', 'write', 'read', 'delete']
      };
      
    } catch (error) {
      console.log('❌ File System Operations failed:', error.message);
      this.testResults.fileSystem = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async testAudioConversion() {
    console.log('\n🔄 Testing Audio Conversion...');
    
    try {
      // Generate test audio
      const testText = "Testing audio conversion functionality.";
      const audioData = await ttsService.synthesizeSpeech(testText);
      
      // Test WAV conversion
      const wavBuffer = await audioBridgeService.convertToWAV(
        audioData.audio, 
        audioData.mimeType
      );
      
      console.log(`✅ WAV conversion successful: ${wavBuffer.length} bytes`);
      
      // Test telephony format conversion
      const testFilePath = path.join(__dirname, '../audio_output/test_conversion.wav');
      await fs.writeFile(testFilePath, wavBuffer);
      
      const telephonyBuffer = await audioBridgeService.convertToTelephonyFormat(testFilePath);
      console.log(`✅ Telephony conversion successful: ${telephonyBuffer.length} bytes`);
      
      // Clean up
      await fs.unlink(testFilePath);
      
      this.testResults.audioConversion = {
        status: 'PASS',
        wavSize: wavBuffer.length,
        telephonySize: telephonyBuffer.length
      };
      
    } catch (error) {
      console.log('❌ Audio Conversion failed:', error.message);
      this.testResults.audioConversion = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async testAMIConnection() {
    console.log('\n📞 Testing AMI Connection...');
    
    try {
      if (!audioBridgeService.ami) {
        throw new Error('AMI not initialized');
      }
      
      // Test AMI status command
      const statusCommand = {
        Action: 'Status',
        ActionID: `test_${Date.now()}`
      };
      
      const amiResponse = await new Promise((resolve, reject) => {
        audioBridgeService.ami.action(statusCommand, (error, response) => {
          if (error) {
            reject(error);
          } else {
            resolve(response);
          }
        });
      });
      
      console.log('✅ AMI connection successful');
      console.log(`   Response length: ${amiResponse ? amiResponse.length : 0} characters`);
      
      this.testResults.ami = {
        status: 'PASS',
        responseReceived: !!amiResponse
      };
      
    } catch (error) {
      console.log('❌ AMI Connection failed:', error.message);
      this.testResults.ami = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async testChannelDetection() {
    console.log('\n🔍 Testing Channel Detection...');
    
    try {
      const testAgentId = '8001'; // Use your test agent ID
      const testCallId = `test_call_${Date.now()}`;
      
      const channelName = await audioBridgeService.findActiveChannel(testAgentId, testCallId);
      
      if (channelName) {
        console.log(`✅ Channel detection successful: ${channelName}`);
        this.testResults.channelDetection = {
          status: 'PASS',
          detectedChannel: channelName
        };
      } else {
        console.log('⚠️  No active channel found (this may be normal if no calls are active)');
        this.testResults.channelDetection = {
          status: 'WARNING',
          message: 'No active channel found'
        };
      }
      
    } catch (error) {
      console.log('❌ Channel Detection failed:', error.message);
      this.testResults.channelDetection = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async testFullAudioPipeline() {
    console.log('\n🎯 Testing Full Audio Pipeline...');
    
    try {
      const testCallId = `pipeline_test_${Date.now()}`;
      const testAgentId = '8001'; // Use your test agent ID
      const testSessionId = 'test_session_123';
      
      // Generate test audio
      const testText = "This is a test of the complete audio pipeline from TTS to phone call.";
      const audioData = await ttsService.synthesizeSpeech(testText);
      
      console.log('✅ TTS audio generated');
      
      // Test audio bridge (without actual call)
      const playbackResult = await audioBridgeService.playAudioToCall(
        testCallId,
        audioData,
        testAgentId,
        testSessionId
      );
      
      if (playbackResult.success) {
        console.log(`✅ Audio pipeline successful via ${playbackResult.method}`);
        console.log(`   Audio file: ${playbackResult.audioFile}`);
        
        this.testResults.fullPipeline = {
          status: 'PASS',
          method: playbackResult.method,
          audioFile: playbackResult.audioFile
        };
      } else {
        console.log('⚠️  Audio pipeline completed but with warnings');
        console.log(`   Method: ${playbackResult.method}`);
        console.log(`   Error: ${playbackResult.error}`);
        
        this.testResults.fullPipeline = {
          status: 'WARNING',
          method: playbackResult.method,
          error: playbackResult.error
        };
      }
      
    } catch (error) {
      console.log('❌ Full Audio Pipeline failed:', error.message);
      this.testResults.fullPipeline = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  generateTestReport() {
    console.log('\n' + '='.repeat(60));
    console.log('📊 AUDIO BRIDGE TEST REPORT');
    console.log('='.repeat(60));
    
    const totalTests = Object.keys(this.testResults).length;
    const passedTests = Object.values(this.testResults).filter(r => r.status === 'PASS').length;
    const failedTests = Object.values(this.testResults).filter(r => r.status === 'FAIL').length;
    const warningTests = Object.values(this.testResults).filter(r => r.status === 'WARNING').length;
    
    console.log(`\n📈 Test Summary:`);
    console.log(`   Total Tests: ${totalTests}`);
    console.log(`   ✅ Passed: ${passedTests}`);
    console.log(`   ⚠️  Warnings: ${warningTests}`);
    console.log(`   ❌ Failed: ${failedTests}`);
    
    console.log(`\n📋 Detailed Results:`);
    
    for (const [testName, result] of Object.entries(this.testResults)) {
      const statusIcon = result.status === 'PASS' ? '✅' : result.status === 'WARNING' ? '⚠️' : '❌';
      console.log(`   ${statusIcon} ${testName}: ${result.status}`);
      
      if (result.error) {
        console.log(`      Error: ${result.error}`);
      }
      
      if (result.message) {
        console.log(`      Message: ${result.message}`);
      }
    }
    
    // Recommendations
    console.log(`\n💡 Recommendations:`);
    
    if (failedTests > 0) {
      console.log(`   • Fix failed tests before deploying to production`);
    }
    
    if (warningTests > 0) {
      console.log(`   • Review warnings and ensure they don't affect functionality`);
    }
    
    if (this.testResults.ami?.status === 'FAIL') {
      console.log(`   • Check Asterisk AMI configuration and connectivity`);
    }
    
    if (this.testResults.tts?.status === 'FAIL') {
      console.log(`   • Verify Google Cloud TTS credentials and configuration`);
    }
    
    if (this.testResults.fullPipeline?.status === 'FAIL') {
      console.log(`   • Review audio bridge implementation and channel detection`);
    }
    
    console.log(`\n🎯 Next Steps:`);
    console.log(`   • Run this test after making any configuration changes`);
    console.log(`   • Monitor logs during actual bot calls`);
    console.log(`   • Verify audio playback in real call scenarios`);
    
    console.log('\n' + '='.repeat(60));
  }
}

// Run the test if this file is executed directly
if (require.main === module) {
  const tester = new AudioBridgeTester();
  tester.runCompleteAudioTest().catch(console.error);
}

module.exports = AudioBridgeTester; 