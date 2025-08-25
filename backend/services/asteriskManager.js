const net = require('net');
const fs = require('fs').promises;
const path = require('path');
const logger = require('../utils/logger');
const ttsService = require('./ttsService');
const audioConfig = require('../config/audioConfig');

class AsteriskManager {
  constructor(config = {}) {
    this.config = {
      host: config.host || process.env.ASTERISK_HOST || 'localhost',
      port: config.port || process.env.ASTERISK_PORT || 5038,
      username: config.username || process.env.ASTERISK_USER || 'manager',
      password: config.password || process.env.ASTERISK_PASS || 'password',
      timeout: config.timeout || 10000
    };
    
    this.socket = null;
    this.isConnected = false;
    this.isAuthenticated = false;
    this.responseCallbacks = new Map();
    this.eventListeners = new Map();
    this.actionId = 1;
  }

  /**
   * Connect to Asterisk Manager Interface
   */
  async connect() {
    return new Promise((resolve, reject) => {
      if (this.isConnected) {
        resolve(true);
        return;
      }

      logger.info(`Connecting to Asterisk AMI at ${this.config.host}:${this.config.port}`);
      
      this.socket = new net.Socket();
      this.socket.setTimeout(this.config.timeout);

      this.socket.on('connect', () => {
        logger.info('Connected to Asterisk AMI');
        this.isConnected = true;
      });

      this.socket.on('data', (data) => {
        this.handleResponse(data.toString());
      });

      this.socket.on('error', (error) => {
        logger.error('Asterisk AMI connection error:', error);
        this.isConnected = false;
        this.isAuthenticated = false;
        reject(error);
      });

      this.socket.on('close', () => {
        logger.info('Asterisk AMI connection closed');
        this.isConnected = false;
        this.isAuthenticated = false;
      });

      this.socket.on('timeout', () => {
        logger.error('Asterisk AMI connection timeout');
        this.socket.destroy();
        reject(new Error('Connection timeout'));
      });

      // Wait for the initial Asterisk Manager banner
      this.socket.once('data', (data) => {
        const response = data.toString();
        if (response.includes('Asterisk Call Manager')) {
          logger.info('Received AMI banner, connection established');
          resolve(true);
        } else {
          reject(new Error('Invalid AMI response'));
        }
      });

      this.socket.connect(this.config.port, this.config.host);
    });
  }

  /**
   * Authenticate with Asterisk Manager
   */
  async login() {
    if (this.isAuthenticated) {
      return true;
    }

    if (!this.isConnected) {
      await this.connect();
    }

    logger.info('Authenticating with Asterisk AMI');

    const response = await this.sendAction({
      Action: 'Login',
      Username: this.config.username,
      Secret: this.config.password
    });

    if (response.Response === 'Success') {
      this.isAuthenticated = true;
      logger.info('AMI authentication successful');
      return true;
    } else {
      logger.error('AMI authentication failed:', response.Message);
      throw new Error(`Authentication failed: ${response.Message}`);
    }
  }

  /**
   * Send an action to Asterisk AMI
   */
  async sendAction(action, timeout = 10000) {
    if (!this.isConnected || !this.isAuthenticated) {
      await this.login();
    }

    return new Promise((resolve, reject) => {
      const actionId = `action_${this.actionId++}`;
      action.ActionID = actionId;

      // Build the action message
      let message = '';
      for (const [key, value] of Object.entries(action)) {
        message += `${key}: ${value}\r\n`;
      }
      message += '\r\n';

      // Set up response callback
      const timeoutHandle = setTimeout(() => {
        this.responseCallbacks.delete(actionId);
        reject(new Error(`Action timeout: ${action.Action}`));
      }, timeout);

      this.responseCallbacks.set(actionId, (response) => {
        clearTimeout(timeoutHandle);
        resolve(response);
      });

      // Send the action
      logger.debug(`Sending AMI action: ${action.Action}`, { actionId, action });
      this.socket.write(message);
    });
  }

  /**
   * Handle AMI responses and events
   */
  handleResponse(data) {
    const messages = data.split('\r\n\r\n').filter(msg => msg.trim());
    
    for (const message of messages) {
      const lines = message.split('\r\n');
      const parsed = {};
      
      for (const line of lines) {
        const match = line.match(/^([^:]+):\s*(.*)$/);
        if (match) {
          parsed[match[1]] = match[2];
        }
      }

      if (parsed.ActionID && this.responseCallbacks.has(parsed.ActionID)) {
        // This is a response to an action
        const callback = this.responseCallbacks.get(parsed.ActionID);
        this.responseCallbacks.delete(parsed.ActionID);
        callback(parsed);
      } else if (parsed.Event) {
        // This is an event
        this.handleEvent(parsed);
      }
    }
  }

  /**
   * Handle AMI events
   */
  handleEvent(event) {
    logger.debug('AMI Event received:', event.Event, event);
    
    if (this.eventListeners.has(event.Event)) {
      const listeners = this.eventListeners.get(event.Event);
      listeners.forEach(listener => listener(event));
    }
  }

  /**
   * Play audio file to a specific channel
   */
  async playAudioToChannel(channel, audioFile) {
    try {
      logger.info(`Playing audio to channel: ${channel}, file: ${audioFile}`);
      
      // First, check if the channel exists
      const channelStatus = await this.sendAction({
        Action: 'Status',
        Channel: channel
      });

      if (channelStatus.Response !== 'Success') {
        throw new Error(`Channel ${channel} not found or not active`);
      }

      // Play the audio file
      const playbackResponse = await this.sendAction({
        Action: 'Playback',
        Channel: channel,
        Application: 'Playback',
        Data: audioFile.replace(/\.[^/.]+$/, '') // Remove file extension for Asterisk
      });

      if (playbackResponse.Response === 'Success') {
        logger.info(`Audio playback initiated successfully for channel ${channel}`);
        return {
          success: true,
          channel: channel,
          audioFile: audioFile,
          method: 'AMI_Playback'
        };
      } else {
        throw new Error(`Playback failed: ${playbackResponse.Message}`);
      }

    } catch (error) {
      logger.error(`Error playing audio to channel ${channel}:`, error);
      return {
        success: false,
        error: error.message,
        channel: channel,
        audioFile: audioFile,
        method: 'AMI_Playback'
      };
    }
  }

  /**
   * Originate a call and play audio
   */
  async originateAndPlayAudio(extension, audioFile, context = 'default', priority = 1) {
    try {
      logger.info(`Originating call to ${extension} and playing ${audioFile}`);
      
      const response = await this.sendAction({
        Action: 'Originate',
        Channel: `Local/${extension}@${context}`,
        Context: context,
        Exten: extension,
        Priority: priority,
        Application: 'Playback',
        Data: audioFile.replace(/\.[^/.]+$/, ''),
        Timeout: 30000
      });

      if (response.Response === 'Success') {
        logger.info(`Call originated successfully to ${extension}`);
        return {
          success: true,
          extension: extension,
          audioFile: audioFile,
          method: 'AMI_Originate'
        };
      } else {
        throw new Error(`Originate failed: ${response.Message}`);
      }

    } catch (error) {
      logger.error(`Error originating call to ${extension}:`, error);
      return {
        success: false,
        error: error.message,
        extension: extension,
        audioFile: audioFile,
        method: 'AMI_Originate'
      };
    }
  }

  /**
   * Get list of active channels
   */
  async getActiveChannels() {
    try {
      const response = await this.sendAction({
        Action: 'CoreShowChannels'
      });

      // Note: CoreShowChannels returns multiple events, you might need to collect them
      return response;
    } catch (error) {
      logger.error('Error getting active channels:', error);
      throw error;
    }
  }

  /**
   * Find channel by Vicidial session or agent ID
   */
  async findChannelByAgent(agentId) {
    try {
      logger.info(`Looking for active channel for agent ${agentId}`);
      
      // This is a simplified approach - you might need to adapt based on your Vicidial setup
      const channels = await this.getActiveChannels();
      
      // Look for channels that might be associated with the agent
      // This logic depends on your specific Vicidial channel naming convention
      
      return null; // Placeholder - implement based on your channel naming
    } catch (error) {
      logger.error(`Error finding channel for agent ${agentId}:`, error);
      return null;
    }
  }

  /**
   * Transfer audio file to Asterisk sounds directory
   */
  async transferAudioFile(audioBuffer, filename) {
    try {
      // Use platform-specific default path
      const defaultSoundsDir = process.platform === 'win32' ? 
          path.join(__dirname, '../asterisk_sounds/') : 
          '/var/lib/asterisk/sounds';
      const asteriskSoundsDir = process.env.ASTERISK_SOUNDS_DIR || defaultSoundsDir;
      const fullPath = path.join(asteriskSoundsDir, filename);
      
      logger.info(`Transferring audio file to Asterisk: ${fullPath}`);
      
      // Ensure directory exists
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      
      await fs.writeFile(fullPath, audioBuffer);
      
      // Set appropriate permissions (readable by asterisk user) - only on Linux/Unix
      if (process.platform !== 'win32') {
        await fs.chmod(fullPath, 0o644);
      }
      
      logger.info(`Audio file transferred successfully: ${fullPath}`);
      return fullPath;
      
    } catch (error) {
      logger.error('Error transferring audio file to Asterisk:', error);
      throw error;
    }
  }

  /**
   * Close connection
   */
  async disconnect() {
    if (this.socket && this.isConnected) {
      logger.info('Disconnecting from Asterisk AMI');
      
      try {
        await this.sendAction({ Action: 'Logoff' });
      } catch (error) {
        logger.error('Error during AMI logoff:', error);
      }
      
      this.socket.destroy();
      this.isConnected = false;
      this.isAuthenticated = false;
    }
  }

  /**
   * Test AMI connection and authentication
   */
  async testConnection() {
    try {
      await this.connect();
      await this.login();
      
      // Test with a simple action
      const response = await this.sendAction({ Action: 'Ping' });
      
      if (response.Response === 'Success') {
        logger.info('AMI connection test successful');
        return {
          success: true,
          message: 'AMI connection and authentication successful'
        };
      } else {
        throw new Error('Ping test failed');
      }
      
    } catch (error) {
      logger.error('AMI connection test failed:', error);
      return {
        success: false,
        error: error.message
      };
    } finally {
      await this.disconnect();
    }
  }
}

module.exports = AsteriskManager;
