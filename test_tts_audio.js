#!/usr/bin/env node

/**
 * Quick TTS Audio Test
 * Tests Google Cloud TTS with correct Asterisk-compatible settings
 */

const fs = require('fs');
const path = require('path');

async function testTTSAudio() {
  console.log('🔍 Testing TTS Audio Generation for Asterisk Compatibility...\n');
  
  try {
    // Import Google Cloud TTS
    const { TextToSpeechClient } = require('@google-cloud/text-to-speech');
    const client = new TextToSpeechClient();
    
    console.log('✅ Google Cloud TTS client initialized');
    
    // Test script - keep it simple
    const testScript = "Hello. This is a test bot. Can you hear me clearly?";
    
    // CRITICAL: Asterisk-compatible audio configuration
    const request = {
      input: { text: testScript },
      voice: { 
        languageCode: 'en-US',
        name: 'en-US-Standard-A',
        ssmlGender: 'FEMALE'
      },
      audioConfig: {
        audioEncoding: 'LINEAR16',      // WAV format
        sampleRateHertz: 8000,         // ← CRITICAL: Must be 8000Hz for Asterisk
        // effectsProfileId: []         // No audio effects for compatibility
      }
    };
    
    console.log('🎙️ Generating TTS audio with Asterisk-compatible settings:');
    console.log('   • Sample Rate: 8000Hz (Asterisk standard)');
    console.log('   • Format: LINEAR16 (WAV)'); 
    console.log('   • Channels: Mono (default)');
    console.log('   • Text:', `"${testScript}"`);
    
    // Generate audio
    const [response] = await client.synthesizeSpeech(request);
    
    // Save audio file
    const outputDir = './audio_output';
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    const filename = `asterisk_compatible_test_${Date.now()}.wav`;
    const filePath = path.join(outputDir, filename);
    
    fs.writeFileSync(filePath, response.audioContent, 'binary');
    
    // Check file stats
    const stats = fs.statSync(filePath);
    console.log('\n✅ TTS Generation Successful!');
    console.log('📁 File Details:');
    console.log(`   • Path: ${filePath}`);
    console.log(`   • Size: ${stats.size} bytes (${(stats.size / 1024).toFixed(1)} KB)`);
    
    // Estimate duration (rough calculation for 8000Hz 16-bit mono)
    const estimatedDuration = stats.size / (8000 * 2); // 8000 samples/sec * 2 bytes/sample
    console.log(`   • Estimated Duration: ${estimatedDuration.toFixed(1)} seconds`);
    
    if (stats.size < 1000) {
      console.log('⚠️  WARNING: Audio file is very small - check if TTS worked properly');
    } else if (stats.size > 100000) {
      console.log('⚠️  WARNING: Audio file is large - might not be compressed properly');
    } else {
      console.log('✅ Audio file size looks appropriate');
    }
    
    console.log('\n🎯 NEXT STEPS:');
    console.log('1. Test this audio file in your bot');
    console.log('2. If you have ffmpeg, check format with:');
    console.log(`   ffprobe -v quiet -print_format json -show_streams "${filePath}"`);
    console.log('3. Upload to Asterisk and test playback manually');
    
    return filePath;
    
  } catch (error) {
    console.log('\n❌ TTS Test Failed!');
    console.log('Error:', error.message);
    
    if (error.message.includes('Could not load the default credentials')) {
      console.log('\n🔧 FIX NEEDED: Google Cloud Credentials');
      console.log('1. Check if credentials file exists:');
      console.log('   • Path: ./backend/config/voicebotai-39243-8dc1643e3e21.json');
      console.log('2. Check .env file has:');
      console.log('   • GOOGLE_APPLICATION_CREDENTIALS=./config/voicebotai-39243-8dc1643e3e21.json');
      console.log('3. Or set environment variable:');
      console.log('   • set GOOGLE_APPLICATION_CREDENTIALS=D:\\alphonic-bots\\backend\\config\\voicebotai-39243-8dc1643e3e21.json');
    } else if (error.message.includes('quota') || error.message.includes('billing')) {
      console.log('\n🔧 FIX NEEDED: Google Cloud Billing/Quota');
      console.log('1. Check Google Cloud Console for billing issues');
      console.log('2. Verify TTS API is enabled');
      console.log('3. Check quota limits');
    } else {
      console.log('\n🔧 DEBUGGING TIPS:');
      console.log('1. Run: npm install @google-cloud/text-to-speech');
      console.log('2. Check network connectivity');
      console.log('3. Verify Google Cloud project settings');
    }
    
    return null;
  }
}

// Test different audio formats for comparison
async function testMultipleFormats() {
  console.log('\n🧪 Testing Multiple Audio Formats for Comparison...\n');
  
  const formats = [
    { name: 'Asterisk Standard', encoding: 'LINEAR16', sampleRate: 8000 },
    { name: 'High Quality', encoding: 'LINEAR16', sampleRate: 44100 },
    { name: 'Phone Quality', encoding: 'MULAW', sampleRate: 8000 },
  ];
  
  for (const format of formats) {
    try {
      console.log(`🎵 Testing: ${format.name} (${format.encoding} @ ${format.sampleRate}Hz)`);
      
      const { TextToSpeechClient } = require('@google-cloud/text-to-speech');
      const client = new TextToSpeechClient();
      
      const request = {
        input: { text: "Testing audio format compatibility." },
        voice: { languageCode: 'en-US', name: 'en-US-Standard-A' },
        audioConfig: {
          audioEncoding: format.encoding,
          sampleRateHertz: format.sampleRate
        }
      };
      
      const [response] = await client.synthesizeSpeech(request);
      const filename = `format_test_${format.name.replace(/\s+/g, '_')}.wav`;
      const filePath = path.join('./audio_output', filename);
      
      fs.writeFileSync(filePath, response.audioContent, 'binary');
      const stats = fs.statSync(filePath);
      
      console.log(`   ✅ Generated: ${filename} (${stats.size} bytes)`);
      
    } catch (error) {
      console.log(`   ❌ Failed: ${error.message}`);
      break; // Stop if credentials fail
    }
  }
}

// Main execution
if (require.main === module) {
  testTTSAudio().then(audioFile => {
    if (audioFile) {
      // If basic test works, try multiple formats
      testMultipleFormats().catch(console.error);
    }
  }).catch(console.error);
}

module.exports = { testTTSAudio };
