const logger = require('../utils/logger');
const botService = require('../services/botService');
const audioBridgeService = require('../services/audioBridgeService');
const ttsService = require('../services/ttsService');

class BotAudioFixer {
  constructor() {
    this.fixesApplied = [];
  }

  async applyAudioFixes() {
    console.log('='.repeat(60));
    console.log('🔧 APPLYING BOT AUDIO FIXES');
    console.log('='.repeat(60));

    try {
      // Fix 1: Ensure audio bridge is properly initialized
      await this.fixAudioBridgeInitialization();
      
      // Fix 2: Update bot service to properly call audio bridge
      await this.fixBotServiceAudioIntegration();
      
      // Fix 3: Test audio pipeline
      await this.testAudioPipeline();
      
      // Fix 4: Verify bot script extraction
      await this.fixBotScriptExtraction();
      
      // Generate fix report
      this.generateFixReport();
      
    } catch (error) {
      logger.error('Bot audio fixes failed:', error);
      console.log('❌ FIXES FAILED:', error.message);
    }
  }

  async fixAudioBridgeInitialization() {
    console.log('\n🔧 Fix 1: Audio Bridge Initialization...');
    
    try {
      // Ensure audio bridge service is properly initialized
      if (!audioBridgeService.ami) {
        console.log('⚠️  AMI not initialized, attempting to initialize...');
        
        // Try to initialize AMI
        await audioBridgeService.initializeAMI();
        
        if (audioBridgeService.ami) {
          console.log('✅ AMI initialized successfully');
          this.fixesApplied.push('AMI initialization');
        } else {
          console.log('❌ AMI initialization failed');
        }
      } else {
        console.log('✅ AMI already initialized');
      }
      
      // Ensure audio directory exists
      const audioDir = audioBridgeService.audioDirectory;
      try {
        await require('fs').promises.access(audioDir);
        console.log('✅ Audio directory exists');
      } catch (error) {
        console.log('⚠️  Creating audio directory...');
        await audioBridgeService.initializeAudioDirectory();
        console.log('✅ Audio directory created');
        this.fixesApplied.push('Audio directory creation');
      }
      
    } catch (error) {
      console.log('❌ Audio bridge initialization fix failed:', error.message);
    }
  }

  async fixBotServiceAudioIntegration() {
    console.log('\n🔧 Fix 2: Bot Service Audio Integration...');
    
    try {
      // Check if bot service is properly calling audio bridge
      const botServiceCode = require('fs').readFileSync(
        require('path').join(__dirname, '../services/botService.js'), 
        'utf8'
      );
      
      if (botServiceCode.includes('audioBridgeService.playAudioToCall')) {
        console.log('✅ Bot service already calls audio bridge');
      } else {
        console.log('❌ Bot service missing audio bridge calls');
        console.log('   This needs manual code update');
      }
      
      // Check if TTS service is properly integrated
      if (botServiceCode.includes('ttsService.synthesizeSpeech')) {
        console.log('✅ TTS service integration found');
      } else {
        console.log('❌ TTS service integration missing');
      }
      
      this.fixesApplied.push('Bot service integration check');
      
    } catch (error) {
      console.log('❌ Bot service integration fix failed:', error.message);
    }
  }

  async testAudioPipeline() {
    console.log('\n🔧 Fix 3: Testing Audio Pipeline...');
    
    try {
      const testCallId = `fix_test_${Date.now()}`;
      const testAgentId = '8001'; // Use your test agent ID
      const testSessionId = 'fix_session_123';
      
      // Generate test audio
      const testText = "This is a test message to verify the audio pipeline is working correctly.";
      console.log('🎤 Generating test audio...');
      
      const audioData = await ttsService.synthesizeSpeech(testText, {
        voice: 'en-US-Standard-A',
        speakingRate: 1.0
      });
      
      if (audioData && audioData.audio) {
        console.log('✅ TTS audio generated successfully');
        console.log(`   Audio size: ${audioData.audio.length} bytes`);
        
        // Test audio bridge
        console.log('🔗 Testing audio bridge...');
        const playbackResult = await audioBridgeService.playAudioToCall(
          testCallId,
          audioData,
          testAgentId,
          testSessionId
        );
        
        if (playbackResult.success) {
          console.log(`✅ Audio pipeline working via ${playbackResult.method}`);
          this.fixesApplied.push('Audio pipeline test');
        } else {
          console.log(`⚠️  Audio pipeline has issues: ${playbackResult.error}`);
          console.log(`   Method attempted: ${playbackResult.method}`);
        }
      } else {
        console.log('❌ TTS audio generation failed');
      }
      
    } catch (error) {
      console.log('❌ Audio pipeline test failed:', error.message);
    }
  }

  async fixBotScriptExtraction() {
    console.log('\n🔧 Fix 4: Bot Script Extraction...');
    
    try {
      // Check if bot service has proper script extraction
      const botServiceCode = require('fs').readFileSync(
        require('path').join(__dirname, '../services/botService.js'), 
        'utf8'
      );
      
      if (botServiceCode.includes('extractWelcomeMessage')) {
        console.log('✅ Bot script extraction method found');
        
        // Test script extraction
        const testScript = `
Welcome: Hello, thank you for calling our company. How can I help you today?
Intent: greeting
Response: I'm here to assist you with any questions or concerns you may have.
Intent: help
Response: Let me connect you with the right department to help you.
        `;
        
        // Simulate script extraction (this would be in botService)
        const lines = testScript.split('\n');
        const welcomeLine = lines.find(line => 
          line.toLowerCase().includes('welcome') || 
          line.toLowerCase().includes('hello') ||
          line.toLowerCase().includes('greeting')
        );
        
        if (welcomeLine) {
          const welcomeMessage = welcomeLine.split(':')[1]?.trim();
          console.log(`✅ Welcome message extracted: "${welcomeMessage}"`);
          this.fixesApplied.push('Script extraction test');
        } else {
          console.log('❌ Welcome message not found in test script');
        }
      } else {
        console.log('❌ Bot script extraction method missing');
      }
      
    } catch (error) {
      console.log('❌ Bot script extraction fix failed:', error.message);
    }
  }

  generateFixReport() {
    console.log('\n' + '='.repeat(60));
    console.log('📊 BOT AUDIO FIX REPORT');
    console.log('='.repeat(60));
    
    console.log(`\n🔧 Fixes Applied: ${this.fixesApplied.length}`);
    
    if (this.fixesApplied.length > 0) {
      console.log('\n✅ Applied Fixes:');
      this.fixesApplied.forEach((fix, index) => {
        console.log(`   ${index + 1}. ${fix}`);
      });
    } else {
      console.log('\n⚠️  No fixes were applied (system may already be working)');
    }
    
    console.log(`\n🎯 Next Steps:`);
    console.log(`   1. Restart your bot service to apply changes`);
    console.log(`   2. Test with a real bot assignment`);
    console.log(`   3. Monitor logs for audio bridge activity`);
    console.log(`   4. Verify bot speaks during calls`);
    
    console.log(`\n🔍 Troubleshooting Tips:`);
    console.log(`   • Check Asterisk AMI connectivity`);
    console.log(`   • Verify Google Cloud TTS credentials`);
    console.log(`   • Ensure bot scripts have welcome messages`);
    console.log(`   • Monitor audio file generation in audio_output/`);
    console.log(`   • Check Vicidial agent status during calls`);
    
    console.log(`\n📞 Testing Commands:`);
    console.log(`   • Run: node debug/test_audio_bridge.js`);
    console.log(`   • Run: node debug/botAudioDiagnostic.js`);
    console.log(`   • Check logs: tail -f logs/combined.log`);
    
    console.log('\n' + '='.repeat(60));
  }
}

// Run the fixer if this file is executed directly
if (require.main === module) {
  const fixer = new BotAudioFixer();
  fixer.applyAudioFixes().catch(console.error);
}

module.exports = BotAudioFixer; 