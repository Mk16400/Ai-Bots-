const express = require('express');
const { authenticate, requireAdminOrAgent } = require('../middleware/auth');
const sttService = require('../services/sttService');
const logger = require('../utils/logger');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticate);

// Recognize speech from audio
router.post('/recognize', requireAdminOrAgent, async (req, res) => {
  try {
    const { audio, audioEncoding, languageCode, sampleRateHertz } = req.body;

    if (!audio) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Audio is required'
      });
    }

    const config = {
      audioEncoding: audioEncoding || 'LINEAR16',
      languageCode: languageCode || 'en-US',
      sampleRateHertz: sampleRateHertz || 16000
    };

    const audioBuffer = Buffer.from(audio, 'base64');
    const recognitionResult = await sttService.recognizeAudio(audioBuffer, config);

    res.json({
      success: true,
      recognitionResult: recognitionResult
    });
  } catch (error) {
    logger.error('Failed to recognize speech:', error);
    res.status(500).json({
      error: 'Failed to recognize speech',
      message: error.message
    });
  }
});

// Start streaming recognition
router.post('/stream/start', requireAdminOrAgent, async (req, res) => {
  try {
    const { sttConfig, audioEncoding, languageCode, sampleRateHertz } = req.body;
    const sessionId = req.user.sessionId;

    const config = {
      sttConfig: sttConfig || 'en-US-telephony',
      audioEncoding: audioEncoding || 'LINEAR16',
      languageCode: languageCode || 'en-US',
      sampleRateHertz: sampleRateHertz || 16000
    };

    const result = await sttService.startStreamingRecognition(sessionId, config);

    res.json({
      success: true,
      result: result
    });
  } catch (error) {
    logger.error('Failed to start streaming recognition:', error);
    res.status(500).json({
      error: 'Failed to start streaming recognition',
      message: error.message
    });
  }
});

// Send audio data to streaming session
router.post('/stream/audio', requireAdminOrAgent, async (req, res) => {
  try {
    const { audio } = req.body;
    const sessionId = req.user.sessionId;

    if (!audio) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Audio is required'
      });
    }

    const audioBuffer = Buffer.from(audio, 'base64');
    const result = await sttService.sendAudioData(sessionId, audioBuffer);

    res.json({
      success: true,
      result: result
    });
  } catch (error) {
    logger.error('Failed to send audio data for streaming:', error);
    res.status(500).json({
      error: 'Failed to send audio data',
      message: error.message
    });
  }
});

// Stop streaming recognition
router.post('/stream/stop', requireAdminOrAgent, async (req, res) => {
  try {
    const sessionId = req.user.sessionId;
    const result = await sttService.stopStreamingRecognition(sessionId);

    res.json({
      success: true,
      result: result
    });
  } catch (error) {
    logger.error('Failed to stop streaming recognition:', error);
    res.status(500).json({
      error: 'Failed to stop streaming recognition',
      message: error.message
    });
  }
});

// Get streaming results
router.get('/stream/results', requireAdminOrAgent, async (req, res) => {
  try {
    const sessionId = req.user.sessionId;
    const results = sttService.getStreamingResults(sessionId);

    res.json({
      success: true,
      streamingResults: results
    });
  } catch (error) {
    logger.error('Failed to get streaming results:', error);
    res.status(500).json({
      error: 'Failed to get streaming results',
      message: error.message
    });
  }
});

// Get active streaming sessions
router.get('/active-sessions', requireAdminOrAgent, async (req, res) => {
  try {
    const activeSessions = sttService.getActiveStreams();

    res.json({
      success: true,
      activeSessions: activeSessions
    });
  } catch (error) {
    logger.error('Failed to get active streaming sessions:', error);
    res.status(500).json({
      error: 'Failed to get active streaming sessions',
      message: error.message
    });
  }
});

module.exports = router;
