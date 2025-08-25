const textToSpeech = require('@google-cloud/text-to-speech');
const speech = require('@google-cloud/speech');
const logger = require('../utils/logger');

let ttsClient = null;
let sttClient = null;

const initializeGoogleCloud = () => {
  try {
    // Initialize Text-to-Speech client
    ttsClient = new textToSpeech.TextToSpeechClient({
      projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
      keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS
    });

    // Initialize Speech-to-Text client
    sttClient = new speech.SpeechClient({
      projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
      keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS
    });

    logger.info('Google Cloud services initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize Google Cloud services:', error);
    throw error;
  }
};

const getTTSClient = () => {
  if (!ttsClient) {
    throw new Error('TTS client not initialized. Call initializeGoogleCloud first.');
  }
  return ttsClient;
};

const getSTTClient = () => {
  if (!sttClient) {
    throw new Error('STT client not initialized. Call initializeGoogleCloud first.');
  }
  return sttClient;
};

// Voice configuration presets
const VOICE_PRESETS = {
  'en-US-Standard-A': {
    languageCode: 'en-US',
    name: 'en-US-Standard-A',
    ssmlGender: 'MALE',
    description: 'US English - Standard Male Voice'
  },
  'en-US-Standard-B': {
    languageCode: 'en-US',
    name: 'en-US-Standard-B',
    ssmlGender: 'MALE',
    description: 'US English - Standard Male Voice 2'
  },
  'en-US-Standard-C': {
    languageCode: 'en-US',
    name: 'en-US-Standard-C',
    ssmlGender: 'FEMALE',
    description: 'US English - Standard Female Voice'
  },
  'en-US-Standard-D': {
    languageCode: 'en-US',
    name: 'en-US-Standard-D',
    ssmlGender: 'MALE',
    description: 'US English - Standard Male Voice 3'
  },
  'en-US-Standard-E': {
    languageCode: 'en-US',
    name: 'en-US-Standard-E',
    ssmlGender: 'FEMALE',
    description: 'US English - Standard Female Voice 2'
  },
  'en-US-Wavenet-A': {
    languageCode: 'en-US',
    name: 'en-US-Wavenet-A',
    ssmlGender: 'MALE',
    description: 'US English - WaveNet Male Voice (Premium)'
  },
  'en-US-Wavenet-B': {
    languageCode: 'en-US',
    name: 'en-US-Wavenet-B',
    ssmlGender: 'MALE',
    description: 'US English - WaveNet Male Voice 2 (Premium)'
  },
  'en-US-Wavenet-C': {
    languageCode: 'en-US',
    name: 'en-US-Wavenet-C',
    ssmlGender: 'FEMALE',
    description: 'US English - WaveNet Female Voice (Premium)'
  },
  'en-US-Wavenet-D': {
    languageCode: 'en-US',
    name: 'en-US-Wavenet-D',
    ssmlGender: 'MALE',
    description: 'US English - WaveNet Male Voice 3 (Premium)'
  },
  'en-US-Wavenet-E': {
    languageCode: 'en-US',
    name: 'en-US-Wavenet-E',
    ssmlGender: 'FEMALE',
    description: 'US English - WaveNet Female Voice 2 (Premium)'
  }
};

// STT configuration presets
const STT_CONFIGS = {
  'en-US-telephony': {
    languageCode: 'en-US',
    model: 'phone_call',
    useEnhanced: true,
    description: 'US English - Optimized for telephony'
  },
  'en-US-default': {
    languageCode: 'en-US',
    model: 'default',
    useEnhanced: true,
    description: 'US English - Default model'
  },
  'en-US-video': {
    languageCode: 'en-US',
    model: 'video',
    useEnhanced: true,
    description: 'US English - Optimized for video'
  }
};

// Audio encoding formats
const AUDIO_ENCODINGS = {
  LINEAR16: 'LINEAR16',
  MP3: 'MP3',
  OGG_OPUS: 'OGG_OPUS',
  MULAW: 'MULAW',
  ALAW: 'ALAW'
};

module.exports = {
  initializeGoogleCloud,
  getTTSClient,
  getSTTClient,
  VOICE_PRESETS,
  STT_CONFIGS,
  AUDIO_ENCODINGS
};
