// WebSocket STT Server (voskWebSocketServer.js)
// This service provides real-time speech recognition using Vosk
const path = require("path");
const fs = require('fs');
const WebSocket = require('ws');
const { Readable } = require('stream');
const logger = require('../utils/logger');

// If Vosk is available, use it; otherwise provide mock functionality
let vosk = null;
let model = null;

const MODEL_PATH = path.resolve(__dirname, "../model/vosk-model-small-en-us-0.15");
const SAMPLE_RATE = 16000;

try {
  vosk = require('vosk');
  
  if (fs.existsSync(MODEL_PATH)) {
    model = new vosk.Model(MODEL_PATH);
    logger.info(`Vosk model loaded from ${MODEL_PATH}`);
  } else {
    logger.warn(`Vosk model not found at ${MODEL_PATH}. Using mock STT functionality.`);
  }
} catch (error) {
  logger.warn('Vosk not available. Using mock STT functionality:', error.message);
}

class VoskWebSocketServer {
  constructor() {
    this.wss = null;
    this.port = process.env.VOSK_WS_PORT || 2700;
    this.isRunning = false;
    this.connections = new Map();
  }

  start() {
    if (this.isRunning) {
      logger.warn('Vosk WebSocket server is already running');
      return;
    }

    this.wss = new WebSocket.Server({ port: this.port });
    this.isRunning = true;

    this.wss.on("connection", (ws) => {
      const connectionId = this.generateConnectionId();
      logger.info(`New Vosk WebSocket connection: ${connectionId}`);

      let recognizer = null;
      
      // Initialize recognizer if Vosk is available
      if (vosk && model) {
        recognizer = new vosk.Recognizer({ model: model, sampleRate: SAMPLE_RATE });
      }

      // Store connection info
      this.connections.set(connectionId, {
        ws: ws,
        recognizer: recognizer,
        connected: true,
        startTime: new Date()
      });

      ws.on("message", (data) => {
        try {
          if (recognizer) {
            // Real Vosk recognition
            recognizer.acceptWaveform(data);
            const result = recognizer.result();
            if (result.text) {
              ws.send(JSON.stringify({
                text: result.text,
                confidence: result.confidence || 0.8,
                isFinal: true,
                timestamp: new Date().toISOString()
              }));
            }
          } else {
            // Mock recognition for development/testing
            if (data.length > 1000) { // Only process substantial audio data
              const mockTexts = [
                "Hello, how can I help you today?",
                "I'm interested in your services.",
                "Can you tell me more about pricing?",
                "Thank you for your time.",
                "I would like to speak to a manager."
              ];
              
              const randomText = mockTexts[Math.floor(Math.random() * mockTexts.length)];
              
              setTimeout(() => {
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({
                    text: randomText,
                    confidence: 0.85,
                    isFinal: true,
                    timestamp: new Date().toISOString(),
                    mock: true
                  }));
                }
              }, 500); // Simulate processing delay
            }
          }
        } catch (error) {
          logger.error(`Error processing audio data for connection ${connectionId}:`, error);
          ws.send(JSON.stringify({
            error: 'Error processing audio data',
            timestamp: new Date().toISOString()
          }));
        }
      });

      ws.on("close", () => {
        logger.info(`Vosk WebSocket connection closed: ${connectionId}`);
        
        if (recognizer) {
          try {
            recognizer.free();
          } catch (error) {
            logger.error(`Error freeing recognizer for connection ${connectionId}:`, error);
          }
        }
        
        this.connections.delete(connectionId);
      });

      ws.on("error", (error) => {
        logger.error(`Vosk WebSocket error for connection ${connectionId}:`, error);
        
        if (recognizer) {
          try {
            recognizer.free();
          } catch (freeError) {
            logger.error(`Error freeing recognizer after error for connection ${connectionId}:`, freeError);
          }
        }
        
        this.connections.delete(connectionId);
      });

      // Send welcome message
      ws.send(JSON.stringify({
        type: 'welcome',
        message: 'Connected to Vosk WebSocket STT server',
        connectionId: connectionId,
        voskAvailable: !!vosk,
        modelLoaded: !!model,
        timestamp: new Date().toISOString()
      }));
    });

    logger.info(`🧠 Vosk WebSocket server running on ws://localhost:${this.port}`);
    logger.info(`Vosk available: ${!!vosk}, Model loaded: ${!!model}`);
  }

  stop() {
    if (!this.isRunning) {
      return;
    }

    // Close all connections
    for (const [connectionId, connection] of this.connections) {
      if (connection.recognizer) {
        try {
          connection.recognizer.free();
        } catch (error) {
          logger.error(`Error freeing recognizer during shutdown for connection ${connectionId}:`, error);
        }
      }
      
      if (connection.ws && connection.ws.readyState === WebSocket.OPEN) {
        connection.ws.close();
      }
    }

    this.connections.clear();

    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }

    this.isRunning = false;
    logger.info('Vosk WebSocket server stopped');
  }

  generateConnectionId() {
    return `vosk_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      port: this.port,
      activeConnections: this.connections.size,
      voskAvailable: !!vosk,
      modelLoaded: !!model,
      modelPath: MODEL_PATH
    };
  }

  getConnections() {
    const connectionList = [];
    for (const [connectionId, connection] of this.connections) {
      connectionList.push({
        id: connectionId,
        connected: connection.connected,
        startTime: connection.startTime,
        hasRecognizer: !!connection.recognizer
      });
    }
    return connectionList;
  }
}

// Create singleton instance
const voskWebSocketServer = new VoskWebSocketServer();

// Export the server instance and control functions
module.exports = {
  server: voskWebSocketServer,
  start: () => voskWebSocketServer.start(),
  stop: () => voskWebSocketServer.stop(),
  getStatus: () => voskWebSocketServer.getStatus(),
  getConnections: () => voskWebSocketServer.getConnections()
};
