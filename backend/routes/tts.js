const express = require('express');
const { authenticate, requireAdminOrAgent } = require('../middleware/auth');
const ttsService = require('../services/ttsService');
const { VOICE_PRESETS } = require('../config/googleCloud');
const logger = require('../utils/logger');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticate);

// Synthesize speech from text
router.post('/synthesize', requireAdminOrAgent, async (req, res) => {
  try {
    const { text, voice, speakingRate, pitch, volumeGainDb, audioEncoding } = req.body;
    
    if (!text) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Text is required'
      });
    }

    const voiceConfig = {
      voice: voice || 'en-US-Standard-A',
      speakingRate: speakingRate || 1.0,
      pitch: pitch || 0.0,
      volumeGainDb: volumeGainDb || 0.0,
      audioEncoding: audioEncoding || 'MP3'
    };

    const audioData = await ttsService.synthesizeSpeech(text, voiceConfig);
    
    res.json({
      success: true,
      audioData: {
        audio: audioData.audio.toString('base64'),
        mimeType: audioData.mimeType,
        config: audioData.config,
        generatedAt: audioData.generatedAt
      }
    });
  } catch (error) {
    logger.error('Failed to synthesize speech:', error);
    res.status(500).json({
      error: 'Failed to synthesize speech',
      message: error.message
    });
  }
});

// Synthesize speech from SSML
router.post('/synthesize-ssml', requireAdminOrAgent, async (req, res) => {
  try {
    const { ssml, voice, audioEncoding } = req.body;
    
    if (!ssml) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'SSML is required'
      });
    }

    const voiceConfig = {
      voice: voice || 'en-US-Standard-A',
      audioEncoding: audioEncoding || 'MP3'
    };

    const audioData = await ttsService.synthesizeSSML(ssml, voiceConfig);
    
    res.json({
      success: true,
      audioData: {
        audio: audioData.audio.toString('base64'),
        mimeType: audioData.mimeType,
        config: audioData.config,
        generatedAt: audioData.generatedAt
      }
    });
  } catch (error) {
    logger.error('Failed to synthesize SSML:', error);
    res.status(500).json({
      error: 'Failed to synthesize SSML',
      message: error.message
    });
  }
});

// Get available voices
router.get('/voices', requireAdminOrAgent, async (req, res) => {
  try {
    const voices = await ttsService.listVoices();
    
    res.json({
      success: true,
      voices: voices,
      presets: Object.keys(VOICE_PRESETS).map(key => ({
        id: key,
        ...VOICE_PRESETS[key]
      }))
    });
  } catch (error) {
    logger.error('Failed to get voices:', error);
    res.status(500).json({
      error: 'Failed to retrieve voices',
      message: error.message
    });
  }
});

// Get TTS cache statistics
router.get('/cache-stats', requireAdminOrAgent, async (req, res) => {
  try {
    const stats = ttsService.getCacheStats();
    
    res.json({
      success: true,
      cacheStats: stats
    });
  } catch (error) {
    logger.error('Failed to get cache stats:', error);
    res.status(500).json({
      error: 'Failed to retrieve cache statistics',
      message: error.message
    });
  }
});

// Clear TTS cache
router.post('/clear-cache', requireAdminOrAgent, async (req, res) => {
  try {
    await ttsService.clearCache();
    
    res.json({
      success: true,
      message: 'TTS cache cleared successfully'
    });
  } catch (error) {
    logger.error('Failed to clear cache:', error);
    res.status(500).json({
      error: 'Failed to clear cache',
      message: error.message
    });
  }
});

// Test TTS with sample text
router.post('/test', requireAdminOrAgent, async (req, res) => {
  try {
    const { voice } = req.body;
    const testText = "Hello! This is a test of the text-to-speech functionality.";
    
    const voiceConfig = {
      voice: voice || 'en-US-Standard-A',
      speakingRate: 1.0,
      pitch: 0.0,
      volumeGainDb: 0.0,
      audioEncoding: 'MP3'
    };

    const audioData = await ttsService.synthesizeSpeech(testText, voiceConfig);
    
    res.json({
      success: true,
      message: 'TTS test successful',
      testText: testText,
      audioData: {
        audio: audioData.audio.toString('base64'),
        mimeType: audioData.mimeType,
        config: audioData.config,
        generatedAt: audioData.generatedAt
      }
    });
  } catch (error) {
    logger.error('TTS test failed:', error);
    res.status(500).json({
      error: 'TTS test failed',
      message: error.message
    });
  }
});

module.exports = router;
