const botService = require('../services/botService');
const ttsService = require('../services/ttsService');
const sttService = require('../services/sttService');
const logger = require('../utils/logger');

const connectedClients = new Map();

const registerHandlers = (socket, io) => {
  // Store client connection
  connectedClients.set(socket.id, {
    socket: socket,
    userId: null,
    userType: null,
    sessionId: null,
    connectedAt: new Date()
  });

  // Handle client authentication
  socket.on('authenticate', async (data) => {
    try {
      const { userId, userType, sessionId } = data;
      
      // Update client info
      const client = connectedClients.get(socket.id);
      if (client) {
        client.userId = userId;
        client.userType = userType;
        client.sessionId = sessionId;
      }

      // Join appropriate rooms based on user type
      if (userType === 'admin') {
        socket.join('admin');
      } else if (userType === 'agent') {
        socket.join('agents');
        socket.join(`agent-${userId}`);
      }

      socket.emit('authenticated', { success: true, userId, userType });
      logger.info(`Socket authenticated: ${socket.id} (${userId}/${userType})`);
    } catch (error) {
      logger.error('Socket authentication error:', error);
      socket.emit('authentication_error', { error: error.message });
    }
  });

  // Handle bot status updates
  socket.on('bot_status_update', async (data) => {
    try {
      const { botId, status } = data;
      
      // Broadcast to admin users
      io.to('admin').emit('bot_status_changed', {
        botId,
        status,
        timestamp: new Date()
      });
      
      logger.info(`Bot status update: ${botId} -> ${status}`);
    } catch (error) {
      logger.error('Bot status update error:', error);
      socket.emit('error', { error: error.message });
    }
  });

  // Handle incoming call notification
  socket.on('incoming_call', async (data) => {
    try {
      const { callId, botId, agentId, callerInfo } = data;
      
      // Notify the specific agent
      if (agentId) {
        io.to(`agent-${agentId}`).emit('incoming_call', {
          callId,
          botId,
          callerInfo,
          timestamp: new Date()
        });
      }
      
      // Notify admin users
      io.to('admin').emit('call_notification', {
        type: 'incoming',
        callId,
        botId,
        agentId,
        callerInfo,
        timestamp: new Date()
      });
      
      logger.info(`Incoming call notification: ${callId} -> Bot: ${botId}, Agent: ${agentId}`);
    } catch (error) {
      logger.error('Incoming call notification error:', error);
      socket.emit('error', { error: error.message });
    }
  });

  // Handle call end notification
  socket.on('call_ended', async (data) => {
    try {
      const { callId, botId, agentId, reason, duration } = data;
      
      // Notify the specific agent
      if (agentId) {
        io.to(`agent-${agentId}`).emit('call_ended', {
          callId,
          botId,
          reason,
          duration,
          timestamp: new Date()
        });
      }
      
      // Notify admin users
      io.to('admin').emit('call_notification', {
        type: 'ended',
        callId,
        botId,
        agentId,
        reason,
        duration,
        timestamp: new Date()
      });
      
      logger.info(`Call ended notification: ${callId} -> Bot: ${botId}, Agent: ${agentId}, Reason: ${reason}`);
    } catch (error) {
      logger.error('Call ended notification error:', error);
      socket.emit('error', { error: error.message });
    }
  });

  // Handle real-time conversation updates
  socket.on('conversation_update', async (data) => {
    try {
      const { callId, botId, agentId, message, type, timestamp } = data;
      
      // Broadcast conversation update to relevant parties
      if (agentId) {
        io.to(`agent-${agentId}`).emit('conversation_update', {
          callId,
          botId,
          message,
          type,
          timestamp: timestamp || new Date()
        });
      }
      
      // Also send to admin users
      io.to('admin').emit('conversation_update', {
        callId,
        botId,
        agentId,
        message,
        type,
        timestamp: timestamp || new Date()
      });
      
      logger.debug(`Conversation update: ${callId} -> ${type}: ${message}`);
    } catch (error) {
      logger.error('Conversation update error:', error);
      socket.emit('error', { error: error.message });
    }
  });

  // Handle audio stream for STT
  socket.on('audio_stream', async (data) => {
    try {
      const { callId, audioData, config } = data;
      
      // Process audio through STT service
      const client = connectedClients.get(socket.id);
      if (client && client.sessionId) {
        await sttService.sendAudioData(client.sessionId, Buffer.from(audioData, 'base64'));
        
        // Get streaming results
        const results = sttService.getStreamingResults(client.sessionId);
        
        // Send interim results back to client
        if (results.interimResults.length > 0) {
          socket.emit('stt_interim_result', {
            callId,
            transcript: results.interimResults[0].transcript,
            confidence: results.interimResults[0].confidence
          });
        }
        
        // Send final results
        if (results.finalResults.length > 0) {
          const finalResult = results.finalResults[results.finalResults.length - 1];
          socket.emit('stt_final_result', {
            callId,
            transcript: finalResult.transcript,
            confidence: finalResult.confidence
          });
          
          // Process the final transcript through bot service
          if (callId) {
            try {
              const botResponse = await botService.processUserInput(
                callId,
                finalResult.transcript,
                finalResult.confidence
              );
              
              if (botResponse.success) {
                // Send bot response back to client
                socket.emit('bot_response', {
                  callId,
                  response: botResponse.botResponse,
                  audioData: botResponse.audioData.audio.toString('base64'),
                  mimeType: botResponse.audioData.mimeType,
                  intent: botResponse.intent,
                  shouldContinue: botResponse.shouldContinue
                });
              }
            } catch (botError) {
              logger.error('Bot processing error:', botError);
              socket.emit('bot_error', { callId, error: botError.message });
            }
          }
        }
      }
    } catch (error) {
      logger.error('Audio stream processing error:', error);
      socket.emit('error', { error: error.message });
    }
  });

  // Handle TTS requests
  socket.on('tts_request', async (data) => {
    try {
      const { text, voice, config } = data;
      
      const audioData = await ttsService.synthesizeSpeech(text, {
        voice: voice || 'en-US-Standard-A',
        ...config
      });
      
      socket.emit('tts_response', {
        audio: audioData.audio.toString('base64'),
        mimeType: audioData.mimeType,
        config: audioData.config
      });
    } catch (error) {
      logger.error('TTS request error:', error);
      socket.emit('tts_error', { error: error.message });
    }
  });

  // Handle STT stream start
  socket.on('start_stt_stream', async (data) => {
    try {
      const { config } = data;
      const client = connectedClients.get(socket.id);
      
      if (client && client.sessionId) {
        await sttService.startStreamingRecognition(client.sessionId, config);
        socket.emit('stt_stream_started', { sessionId: client.sessionId });
      }
    } catch (error) {
      logger.error('STT stream start error:', error);
      socket.emit('stt_error', { error: error.message });
    }
  });

  // Handle STT stream stop
  socket.on('stop_stt_stream', async (data) => {
    try {
      const client = connectedClients.get(socket.id);
      
      if (client && client.sessionId) {
        await sttService.stopStreamingRecognition(client.sessionId);
        socket.emit('stt_stream_stopped', { sessionId: client.sessionId });
      }
    } catch (error) {
      logger.error('STT stream stop error:', error);
      socket.emit('stt_error', { error: error.message });
    }
  });

  // Handle call actions
  socket.on('call_action', async (data) => {
    try {
      const { callId, action } = data;
      
      // Perform the call action through bot service
      const result = await botService.executeCallAction(callId, action);
      
      socket.emit('call_action_result', {
        callId,
        action,
        result,
        timestamp: new Date()
      });
      
      // Broadcast to other relevant clients
      const client = connectedClients.get(socket.id);
      if (client && client.userId) {
        io.to('admin').emit('call_action_performed', {
          callId,
          action,
          performedBy: client.userId,
          timestamp: new Date()
        });
      }
    } catch (error) {
      logger.error('Call action error:', error);
      socket.emit('call_action_error', { callId: data.callId, error: error.message });
    }
  });

  // Handle bot management commands
  socket.on('bot_command', async (data) => {
    try {
      const { botId, command } = data;
      
      let result;
      switch (command) {
        case 'start':
          result = await botService.startBot(botId);
          break;
        case 'stop':
          result = await botService.stopBot(botId);
          break;
        default:
          throw new Error(`Unknown bot command: ${command}`);
      }
      
      socket.emit('bot_command_result', {
        botId,
        command,
        result,
        timestamp: new Date()
      });
      
      // Broadcast to admin users
      io.to('admin').emit('bot_status_changed', {
        botId,
        status: command === 'start' ? 'active' : 'inactive',
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Bot command error:', error);
      socket.emit('bot_command_error', { botId: data.botId, error: error.message });
    }
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    const client = connectedClients.get(socket.id);
    if (client) {
      logger.info(`Socket disconnected: ${socket.id} (${client.userId}/${client.userType})`);
      
      // Clean up STT streams if any
      if (client.sessionId) {
        sttService.stopStreamingRecognition(client.sessionId);
      }
      
      connectedClients.delete(socket.id);
    }
  });
};

const getConnectedClients = () => {
  return Array.from(connectedClients.values()).map(client => ({
    socketId: client.socket.id,
    userId: client.userId,
    userType: client.userType,
    connectedAt: client.connectedAt
  }));
};

const broadcastToAdmins = (event, data) => {
  connectedClients.forEach(client => {
    if (client.userType === 'admin') {
      client.socket.emit(event, data);
    }
  });
};

const broadcastToAgent = (agentId, event, data) => {
  connectedClients.forEach(client => {
    if (client.userType === 'agent' && client.userId === agentId) {
      client.socket.emit(event, data);
    }
  });
};

module.exports = {
  registerHandlers,
  getConnectedClients,
  broadcastToAdmins,
  broadcastToAgent
};
