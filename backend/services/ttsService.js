const { getTTSClient, VOICE_PRESETS, AUDIO_ENCODINGS } = require('../config/googleCloud');
const logger = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');

class TTSService {
  constructor() {
    this.audioCache = new Map();
    this.cacheDir = path.join(__dirname, '../audio_cache');
    this.isInitialized = false;
    this.initializeCache();
  }

  async initialize() {
    if (this.isInitialized) {
      return true;
    }

    try {
      // Test TTS client connection
      const client = getTTSClient();
      
      // Try a simple list voices request to validate connection
      await client.listVoices({});
      
      this.isInitialized = true;
      logger.info('TTS Service initialized successfully');
      return true;
    } catch (error) {
      logger.error('Failed to initialize TTS Service:', error);
      throw error;
    }
  }

  async initializeCache() {
    try {
      await fs.mkdir(this.cacheDir, { recursive: true });
      logger.info('TTS audio cache directory initialized');
    } catch (error) {
      logger.error('Failed to initialize TTS cache directory:', error);
    }
  }

  async synthesizeSpeech(text, voiceConfig = {}) {
    try {
      const client = getTTSClient();
      
      // Default voice configuration optimized for telephony
      const defaultConfig = {
        voice: 'en-US-Standard-A',
        speakingRate: 0.9, // Slightly slower for better telephony clarity
        pitch: 0.0,
        volumeGainDb: 2.0, // Boost volume for phone calls
        audioEncoding: AUDIO_ENCODINGS.LINEAR16 // Use WAV for better Asterisk compatibility
      };

      const config = { ...defaultConfig, ...voiceConfig };
      const voicePreset = VOICE_PRESETS[config.voice];
      
      if (!voicePreset) {
        throw new Error(`Invalid voice preset: ${config.voice}`);
      }

      // Create cache key
      const cacheKey = this.generateCacheKey(text, config);
      
      // Check cache first
      if (this.audioCache.has(cacheKey)) {
        logger.info('TTS audio served from cache');
        const cachedData = this.audioCache.get(cacheKey);
        
        // For cached data, also include audio content if requested
        if (config.includeAudioContent && cachedData.filePath) {
          try {
            const audioContent = await fs.readFile(cachedData.filePath);
            return {
              ...cachedData,
              audioContent: audioContent,
              audioBase64: audioContent.toString('base64')
            };
          } catch (readError) {
            logger.warn('Could not read cached audio file, regenerating:', readError);
          }
        }
        
        return cachedData;
      }

      // Prepare TTS request
      const request = {
        input: { text },
        voice: {
          languageCode: voicePreset.languageCode,
          name: voicePreset.name,
          ssmlGender: voicePreset.ssmlGender
        },
        audioConfig: {
          audioEncoding: config.audioEncoding,
          speakingRate: config.speakingRate,
          pitch: config.pitch,
          volumeGainDb: config.volumeGainDb
        }
      };

      logger.info(`Synthesizing speech for text: "${text.substring(0, 50)}..."`);
      
      // Perform the text-to-speech request
      const [response] = await client.synthesizeSpeech(request);
      
      // Ensure the audio cache directory exists
      await fs.mkdir(this.cacheDir, { recursive: true });
      // Generate a unique filename with correct extension
      const fileExtension = config.audioEncoding === AUDIO_ENCODINGS.LINEAR16 ? 'wav' : 'mp3';
      const fileName = `tts_${cacheKey}.${fileExtension}`;
      const filePath = path.join(this.cacheDir, fileName);
      // Write the audio buffer to a file (binary)
      await fs.writeFile(filePath, response.audioContent, 'binary');
      
      // Cache the file path and metadata
      const audioData = {
        filePath,
        mimeType: this.getAudioMimeType(config.audioEncoding),
        config: config,
        generatedAt: new Date().toISOString()
      };
      
      // If audio content is requested, include it in response
      if (config.includeAudioContent) {
        audioData.audioContent = response.audioContent;
        audioData.audioBase64 = response.audioContent.toString('base64');
      }

      this.audioCache.set(cacheKey, audioData);
      logger.info('TTS synthesis completed successfully');
      return audioData;

    } catch (error) {
      logger.error('TTS synthesis failed:', error);
      throw error;
    }
  }

  async synthesizeSSML(ssml, voiceConfig = {}) {
    try {
      const client = getTTSClient();
      
      // Default voice configuration
      const defaultConfig = {
        voice: 'en-US-Standard-A',
        audioEncoding: AUDIO_ENCODINGS.MP3
      };

      const config = { ...defaultConfig, ...voiceConfig };
      const voicePreset = VOICE_PRESETS[config.voice];
      
      if (!voicePreset) {
        throw new Error(`Invalid voice preset: ${config.voice}`);
      }

      // Create cache key
      const cacheKey = this.generateCacheKey(ssml, config);
      
      // Check cache first
      if (this.audioCache.has(cacheKey)) {
        logger.info('SSML TTS audio served from cache');
        return this.audioCache.get(cacheKey);
      }

      // Prepare TTS request
      const request = {
        input: { ssml },
        voice: {
          languageCode: voicePreset.languageCode,
          name: voicePreset.name,
          ssmlGender: voicePreset.ssmlGender
        },
        audioConfig: {
          audioEncoding: config.audioEncoding
        }
      };

      logger.info(`Synthesizing SSML: "${ssml.substring(0, 50)}..."`);
      
      // Perform the text-to-speech request
      const [response] = await client.synthesizeSpeech(request);
      
      // Ensure the audio cache directory exists
      await fs.mkdir(this.cacheDir, { recursive: true });
      // Generate a unique filename
      const fileName = `tts_${cacheKey}.mp3`;
      const filePath = path.join(this.cacheDir, fileName);
      // Write the audio buffer to a file (binary)
      await fs.writeFile(filePath, response.audioContent, 'binary');
      // Cache the file path and metadata
      const audioData = {
        filePath,
        mimeType: this.getAudioMimeType(config.audioEncoding),
        config: config,
        generatedAt: new Date().toISOString()
      };

      this.audioCache.set(cacheKey, audioData);
      logger.info('SSML TTS synthesis completed successfully');
      return audioData;

    } catch (error) {
      logger.error('SSML TTS synthesis failed:', error);
      throw error;
    }
  }

  async listVoices() {
    try {
      const client = getTTSClient();
      const [response] = await client.listVoices({});
      
      // Filter and format voices
      const voices = response.voices.map(voice => ({
        name: voice.name,
        languageCode: voice.languageCodes[0],
        ssmlGender: voice.ssmlGender,
        naturalSampleRateHertz: voice.naturalSampleRateHertz
      }));

      logger.info(`Retrieved ${voices.length} available voices`);
      return voices;
    } catch (error) {
      logger.error('Failed to list voices:', error);
      throw error;
    }
  }

  generateCacheKey(text, config) {
    const crypto = require('crypto');
    const dataString = JSON.stringify({ text, config });
    return crypto.createHash('md5').update(dataString).digest('hex');
  }

  getAudioMimeType(encoding) {
    const mimeTypes = {
      [AUDIO_ENCODINGS.MP3]: 'audio/mpeg',
      [AUDIO_ENCODINGS.OGG_OPUS]: 'audio/ogg',
      [AUDIO_ENCODINGS.LINEAR16]: 'audio/wav',
      [AUDIO_ENCODINGS.MULAW]: 'audio/basic',
      [AUDIO_ENCODINGS.ALAW]: 'audio/basic'
    };
    return mimeTypes[encoding] || 'audio/mpeg';
  }

  async saveToFileCache(cacheKey, audioData) {
    try {
      const filePath = path.join(this.cacheDir, `${cacheKey}.json`);
      const cacheData = {
        ...audioData,
        audio: audioData.audio.toString('base64') // Convert buffer to base64 for JSON storage
      };
      await fs.writeFile(filePath, JSON.stringify(cacheData));
    } catch (error) {
      logger.error('Failed to save audio to file cache:', error);
    }
  }

  async loadFromFileCache(cacheKey) {
    try {
      const filePath = path.join(this.cacheDir, `${cacheKey}.json`);
      const cacheData = JSON.parse(await fs.readFile(filePath, 'utf8'));
      
      // Convert base64 back to buffer
      cacheData.audio = Buffer.from(cacheData.audio, 'base64');
      
      return cacheData;
    } catch (error) {
      return null;
    }
  }

  async clearCache() {
    try {
      this.audioCache.clear();
      const files = await fs.readdir(this.cacheDir);
      
      for (const file of files) {
        if (file.endsWith('.json')) {
          await fs.unlink(path.join(this.cacheDir, file));
        }
      }
      
      logger.info('TTS cache cleared successfully');
    } catch (error) {
      logger.error('Failed to clear TTS cache:', error);
    }
  }

  getCacheStats() {
    return {
      memoryCache: this.audioCache.size,
      cacheDirectory: this.cacheDir
    };
  }
}

module.exports = new TTSService();
