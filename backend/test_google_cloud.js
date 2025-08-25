require('dotenv').config();
const { initializeGoogleCloud, getTTSClient, getSTTClient, VOICE_PRESETS } = require('./config/googleCloud');

async function testGoogleCloud() {
  console.log('☁️  Testing Google Cloud APIs...');
  console.log('Project ID:', process.env.GOOGLE_CLOUD_PROJECT_ID);
  
  try {
    // Initialize Google Cloud
    initializeGoogleCloud();
    console.log('✅ Google Cloud initialized successfully');
    
    // Test TTS
    console.log('\n🔊 Testing Text-to-Speech...');
    const ttsClient = getTTSClient();
    
    const ttsRequest = {
      input: { text: 'Hello, this is a test of Google Cloud Text-to-Speech API' },
      voice: {
        languageCode: 'en-US',
        name: 'en-US-Standard-A',
        ssmlGender: 'MALE'
      },
      audioConfig: {
        audioEncoding: 'MP3'
      }
    };
    
    const [ttsResponse] = await ttsClient.synthesizeSpeech(ttsRequest);
    console.log('✅ TTS test successful - Audio length:', ttsResponse.audioContent.length, 'bytes');
    
    // Test STT
    console.log('\n🎤 Testing Speech-to-Text...');
    const sttClient = getSTTClient();
    
    // Create a simple audio buffer for testing (this is just a placeholder)
    const audioBytes = Buffer.from('dummy audio data');
    
    const sttRequest = {
      audio: {
        content: audioBytes.toString('base64')
      },
      config: {
        encoding: 'LINEAR16',
        sampleRateHertz: 16000,
        languageCode: 'en-US'
      }
    };
    
    try {
      const [sttResponse] = await sttClient.recognize(sttRequest);
      console.log('✅ STT API accessible (dummy data test)');
    } catch (sttError) {
      if (sttError.message.includes('Invalid audio content')) {
        console.log('✅ STT API accessible (expected error with dummy data)');
      } else {
        throw sttError;
      }
    }
    
    // Test voice listing
    console.log('\n🎵 Testing Voice Listing...');
    const [voicesResponse] = await ttsClient.listVoices({});
    console.log(`✅ Found ${voicesResponse.voices.length} available voices`);
    
    // Show some example voices
    const exampleVoices = voicesResponse.voices.slice(0, 5);
    console.log('📋 Example voices:');
    exampleVoices.forEach(voice => {
      console.log(`  • ${voice.name} (${voice.languageCodes[0]}) - ${voice.ssmlGender}`);
    });
    
    console.log('\n📋 Configured voice presets:');
    Object.keys(VOICE_PRESETS).slice(0, 5).forEach(key => {
      const preset = VOICE_PRESETS[key];
      console.log(`  • ${key}: ${preset.description}`);
    });
    
    console.log('\n🎉 Google Cloud test completed successfully!');
    
  } catch (error) {
    console.error('❌ Google Cloud test failed:', error.message);
    
    if (error.message.includes('PERMISSION_DENIED')) {
      console.log('\n💡 This error usually means:');
      console.log('1. The APIs are not enabled for your project');
      console.log('2. Go to https://console.cloud.google.com/project/alphonic-67177');
      console.log('3. Enable Cloud Text-to-Speech API and Cloud Speech-to-Text API');
    }
    
    if (error.message.includes('private_key')) {
      console.log('\n💡 This error usually means:');
      console.log('1. You need to use the actual service account key');
      console.log('2. Replace the dummy key in config/service-account-key.json');
    }
    
    if (error.message.includes('PROJECT_ID')) {
      console.log('\n💡 This error usually means:');
      console.log('1. Check your GOOGLE_CLOUD_PROJECT_ID in .env file');
      console.log('2. Make sure it matches your project ID: alphonic-67177');
    }
    
    process.exit(1);
  }
}

testGoogleCloud();
