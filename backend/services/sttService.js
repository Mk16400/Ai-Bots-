const WebSocket = require('ws');
const logger = require('../utils/logger');

class STTService {
  constructor() {
    this.socket = null;
    this.streamingResults = new Map();
    this.connectionPromise = null;
    this.isConnected = false;
    this.pythonVoskUrl = process.env.PYTHON_VOSK_URL || 'ws://localhost:2700';
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
  }

  async initialize() {
    try {
      logger.info('Initializing STT Service with Python Vosk server...');
      
      // Wait a bit for Python server to be ready (if it's starting up)
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      await this.connectToVosk();
      logger.info('STT Service initialized successfully with Python Vosk server');
      return true;
    } catch (error) {
      logger.warn('Failed to initialize STT Service with Python Vosk server:', error.message);
      logger.warn('STT Service will operate in fallback mode without real-time transcription');
      
      // Reset connection state on failure
      this.isConnected = false;
      this.connectionPromise = null;
      this.reconnectAttempts = 0;
      
      return false;
    }
  }

  connectToVosk() {
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    this.connectionPromise = new Promise((resolve, reject) => {
      try {
        logger.info(`Connecting to Python Vosk server at ${this.pythonVoskUrl}`);
        this.socket = new WebSocket(this.pythonVoskUrl);

        this.socket.on('open', () => {
          logger.info('✅ Connected to Python Vosk STT server successfully');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          
          // Set up ping/pong to keep connection alive
          this.setupPingPong();
          
          resolve();
        });

        this.socket.on('error', (error) => {
          logger.error('WebSocket connection error to Python Vosk server:', error.message);
          this.isConnected = false;
          this.connectionPromise = null;
          
          if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            logger.info(`Attempting to reconnect to Vosk server (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
            setTimeout(() => {
              this.connectToVosk().catch(() => {});
            }, 2000 * this.reconnectAttempts);
          } else {
            reject(error);
          }
        });

        this.socket.on('close', (code, reason) => {
          // Log differently based on close code
          if (code === 1000) {
            logger.debug(`Connection to Python Vosk STT server closed normally (code: ${code})`);
          } else {
            logger.warn(`Disconnected from Python Vosk STT server (code: ${code}, reason: ${reason})`);
          }
          
          this.isConnected = false;
          this.connectionPromise = null;
          
          // Clear ping interval
          if (this.pingInterval) {
            clearInterval(this.pingInterval);
            this.pingInterval = null;
          }
          
          // Only auto-reconnect if the connection wasn't closed intentionally
          if (code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            logger.info(`Auto-reconnecting to Vosk server (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
            setTimeout(() => {
              this.connectToVosk().catch(() => {});
            }, 2000 * this.reconnectAttempts);
          }
        });

        this.socket.on('message', (message) => {
          try {
            const data = JSON.parse(message.toString());
            this.handleVoskMessage(data);
          } catch (parseError) {
            logger.error('Error parsing Vosk server response:', parseError);
          }
        });

        this.socket.on('pong', () => {
          // Connection is alive
          this.lastPongTime = Date.now();
        });

      } catch (connectionError) {
        logger.error('Failed to create WebSocket connection to Vosk server:', connectionError);
        this.connectionPromise = null;
        reject(connectionError);
      }
    });

    return this.connectionPromise;
  }

  setupPingPong() {
    // Send ping every 30 seconds to keep connection alive
    this.pingInterval = setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.socket.ping();
      }
    }, 30000);
  }

  handleVoskMessage(data) {
    if (data.text) {
      logger.info(`[VOSK-STT] Recognized text: "${data.text}"`);
      // Handle recognized text - you can emit events or store results here
      this.onTranscriptionReceived?.({
        text: data.text,
        confidence: data.confidence || 0.8,
        isFinal: data.isFinal !== false,
        timestamp: new Date().toISOString()
      });
    } else if (data.error) {
      logger.error('[VOSK-STT] Error from Vosk server:', data.error);
    } else if (data.type === 'welcome') {
      logger.info('[VOSK-STT] Welcome message from Vosk server:', data.message);
    }
  }

  async transcribeAudio(audioBuffer, config = {}) {
    try {
      if (!this.socket || !this.isConnected) {
        logger.warn('Python Vosk server not connected, attempting to reconnect...');
        await this.connectToVosk();
      }

      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
        throw new Error('Connection to Python Vosk server is not available');
      }

      logger.info('Sending audio data to Python Vosk server for transcription');
      
      // Send audio buffer to Python Vosk server
      this.socket.send(audioBuffer);
      
      // Return a promise that resolves when transcription is received
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Transcription timeout - no response from Vosk server'));
        }, 10000); // 10 second timeout

        // Set up one-time listener for transcription result
        this.onTranscriptionReceived = (result) => {
          clearTimeout(timeout);
          this.onTranscriptionReceived = null;
          resolve({
            success: true,
            text: result.text,
            confidence: result.confidence,
            isFinal: result.isFinal,
            timestamp: result.timestamp
          });
        };
      });

    } catch (error) {
      logger.error('Failed to transcribe audio with Python Vosk server:', error);
      // Return fallback result
      return {
        success: false,
        text: '',
        confidence: 0,
        error: error.message
      };
    }
  }

  async recognizeAudio(audioBuffer, config = {}) {
    // Alias for transcribeAudio for backward compatibility
    const result = await this.transcribeAudio(audioBuffer, config);
    
    return {
      success: result.success,
      results: result.success ? [{
        transcript: result.text,
        confidence: result.confidence,
        alternatives: [{
          transcript: result.text,
          confidence: result.confidence,
          words: []
        }]
      }] : [],
      finalTranscript: result.text || '',
      confidence: result.confidence || 0
    };
  }

  async startStreamingRecognition(sessionId, config = {}) {
    try {
      const client = getSTTClient();
      
      // Default configuration
      const defaultConfig = {
        sttConfig: 'en-US-telephony',
        audioEncoding: AUDIO_ENCODINGS.LINEAR16,
        sampleRateHertz: 16000,
        languageCode: 'en-US',
        enableAutomaticPunctuation: true,
        enableWordTimeOffsets: true,
        interimResults: true,
        singleUtterance: false,
        maxAlternatives: 1
      };

      const finalConfig = { ...defaultConfig, ...config };
      const sttPreset = STT_CONFIGS[finalConfig.sttConfig];
      
      if (!sttPreset) {
        throw new Error(`Invalid STT preset: ${finalConfig.sttConfig}`);
      }

      // Create streaming recognition request
      const request = {
        config: {
          encoding: finalConfig.audioEncoding,
          sampleRateHertz: finalConfig.sampleRateHertz,
          languageCode: sttPreset.languageCode,
          model: sttPreset.model,
          useEnhanced: sttPreset.useEnhanced,
          enableAutomaticPunctuation: finalConfig.enableAutomaticPunctuation,
          enableWordTimeOffsets: finalConfig.enableWordTimeOffsets,
          maxAlternatives: finalConfig.maxAlternatives
        },
        interimResults: finalConfig.interimResults,
        singleUtterance: finalConfig.singleUtterance
      };

      // Create streaming recognition stream
      const recognizeStream = client.streamingRecognize(request);
      
      // Store stream for this session
      this.recognitionStreams.set(sessionId, recognizeStream);
      this.streamingResults.set(sessionId, {
        interimResults: [],
        finalResults: [],
        isCompleted: false
      });

      // Handle streaming results
      recognizeStream.on('data', (data) => {
        this.handleStreamingResult(sessionId, data);
      });

      recognizeStream.on('error', (error) => {
        logger.error(`Streaming recognition error for session ${sessionId}:`, error);
        this.cleanupStream(sessionId);
      });

      recognizeStream.on('end', () => {
        logger.info(`Streaming recognition ended for session ${sessionId}`);
        this.markStreamCompleted(sessionId);
      });

      logger.info(`Streaming recognition started for session ${sessionId}`);
      
      return {
        success: true,
        sessionId: sessionId,
        message: 'Streaming recognition started'
      };

    } catch (error) {
      logger.error('Failed to start streaming recognition:', error);
      throw error;
    }
  }

  sendAudioData(sessionId, audioData) {
    try {
      const stream = this.recognitionStreams.get(sessionId);
      
      if (!stream) {
        throw new Error(`No active streaming session found for session ${sessionId}`);
      }

      // Send audio data to the stream
      stream.write({ audioContent: audioData });
      
      return { success: true };
    } catch (error) {
      logger.error(`Failed to send audio data for session ${sessionId}:`, error);
      throw error;
    }
  }

  stopStreamingRecognition(sessionId) {
    try {
      const stream = this.recognitionStreams.get(sessionId);
      
      if (stream) {
        stream.end();
        logger.info(`Streaming recognition stopped for session ${sessionId}`);
      }
      
      return { success: true };
    } catch (error) {
      logger.error(`Failed to stop streaming recognition for session ${sessionId}:`, error);
      throw error;
    }
  }

  getStreamingResults(sessionId) {
    const results = this.streamingResults.get(sessionId);
    return results || {
      interimResults: [],
      finalResults: [],
      isCompleted: false
    };
  }

  handleStreamingResult(sessionId, data) {
    const results = this.streamingResults.get(sessionId);
    
    if (!results) {
      logger.warn(`No results storage found for session ${sessionId}`);
      return;
    }

    if (data.results && data.results.length > 0) {
      const result = data.results[0];
      const transcript = result.alternatives[0].transcript;
      const confidence = result.alternatives[0].confidence;

      if (result.isFinal) {
        // Final result
        results.finalResults.push({
          transcript: transcript,
          confidence: confidence,
          timestamp: new Date().toISOString()
        });
        
        // Clear interim results since we got a final result
        results.interimResults = [];
        
        logger.info(`Final transcript for session ${sessionId}: "${transcript}"`);
      } else {
        // Interim result
        results.interimResults = [{
          transcript: transcript,
          confidence: confidence,
          timestamp: new Date().toISOString()
        }];
        
        logger.debug(`Interim transcript for session ${sessionId}: "${transcript}"`);
      }
    }
  }

  markStreamCompleted(sessionId) {
    const results = this.streamingResults.get(sessionId);
    if (results) {
      results.isCompleted = true;
    }
  }

  cleanupStream(sessionId) {
    this.recognitionStreams.delete(sessionId);
    this.streamingResults.delete(sessionId);
    logger.info(`Cleaned up streaming session ${sessionId}`);
  }

  getActiveStreams() {
    return Array.from(this.recognitionStreams.keys());
  }

  cleanup() {
    // Clean up WebSocket connection
    if (this.socket) {
      if (this.socket.readyState === WebSocket.OPEN) {
        this.socket.close(1000, 'Service cleanup');
      }
      this.socket = null;
    }
    
    // Clear ping interval
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    
    // Clean up all active streams
    if (this.recognitionStreams) {
      for (const sessionId of this.recognitionStreams.keys()) {
        this.stopStreamingRecognition(sessionId);
        this.cleanupStream(sessionId);
      }
    }
    
    // Reset connection state
    this.isConnected = false;
    this.connectionPromise = null;
    this.reconnectAttempts = 0;
    
    logger.info('STT service cleanup completed');
  }
}

module.exports = new STTService();
