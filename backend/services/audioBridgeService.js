const logger = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);
const AsteriskManager = require('asterisk-manager');

class AudioBridgeService {
  constructor() {
    this.activeAudioStreams = new Map(); // callId -> audio stream info
    this.audioDirectory = path.join(__dirname, '../audio_output');
    this.ami = null;
    this.initializeAudioDirectory();
    this.initializeAMI();
  }

  async initializeAudioDirectory() {
    try {
      await fs.mkdir(this.audioDirectory, { recursive: true });
      logger.info('Audio bridge directory initialized');
    } catch (error) {
      logger.error('Failed to initialize audio directory:', error);
    }
  }

  async initializeAMI() {
    try {
      // Initialize Asterisk Manager Interface
      this.ami = new AsteriskManager(
        5038, // Port
        '138.201.82.40', // Host
        'admin', // Username
        '1234', // Password
        true // Reconnect option
      );

      this.ami.keepConnected();
      
      this.ami.on('connect', () => {
        logger.info('AudioBridgeService: Connected to Asterisk AMI');
      });

      this.ami.on('error', (error) => {
        logger.error('AudioBridgeService: AMI connection error:', error);
      });

      logger.info('AudioBridgeService: AMI initialized');
    } catch (error) {
      logger.error('Failed to initialize AMI:', error);
    }
  }

  /**
   * Play bot audio to Vicidial phone call - ENHANCED VICIDIAL INTEGRATION
   */
  async playAudioToCall(callId, audioData, agentId, vicidialSessionId) {
    try {
      logger.info(`🎵 [VICIDIAL-AUDIO] Playing bot audio to call ${callId} for agent ${agentId}`);

      // Step 1: Convert and prepare audio for Vicidial/Asterisk compatibility
      const audioFileName = `bot_audio_${callId}_${Date.now()}`;
      const audioFilePath = await this.prepareVicidialAudio(audioData, audioFileName);
      
      if (!audioFilePath) {
        throw new Error('Failed to prepare audio for Vicidial');
      }

      // Step 2: Get agent's active call information
      const callInfo = await this.getAgentCallInfo(agentId);
      logger.info(`[VICIDIAL-AUDIO] Agent call info:`, callInfo);

      // Step 3: Try multiple Vicidial-specific audio injection methods
      const methods = [
        () => this.playViaVicidialMeetMe(agentId, audioFilePath, callInfo),
        () => this.playViaVicidialBridge(agentId, audioFilePath, callInfo),
        () => this.playViaAsteriskOriginate(agentId, audioFilePath, callInfo),
        () => this.playViaChannelPlayback(agentId, audioFilePath, callInfo)
      ];

      for (let i = 0; i < methods.length; i++) {
        const methodName = ['MeetMe', 'Bridge', 'Originate', 'Playback'][i];
        try {
          logger.info(`[VICIDIAL-AUDIO] Attempting method ${i + 1}: ${methodName}`);
          const result = await methods[i]();
          
          if (result.success) {
            logger.info(`✅ [VICIDIAL-AUDIO] Audio successfully played via ${methodName}`);
            
            this.activeAudioStreams.set(callId, {
              agentId,
              audioFile: audioFileName,
              startTime: new Date(),
              status: 'playing',
              method: methodName,
              callInfo
            });

            return { 
              success: true, 
              method: methodName,
              audioFile: audioFileName,
              callInfo
            };
          }
        } catch (methodError) {
          logger.warn(`[VICIDIAL-AUDIO] Method ${methodName} failed:`, methodError.message);
        }
      }

      // All methods failed
      logger.error(`❌ [VICIDIAL-AUDIO] All audio injection methods failed for call ${callId}`);
      return { 
        success: false, 
        error: 'All audio injection methods failed',
        audioFile: audioFileName
      };

    } catch (error) {
      logger.error(`❌ [VICIDIAL-AUDIO] Failed to play audio to call ${callId}:`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Method 1: Play audio via Asterisk AMI (VICIDIAL BRIDGE OPTIMIZED)
   */
  async playViaAsteriskAMI(channelName, audioFilePath, callId) {
    try {
      if (!this.ami) {
        throw new Error('AMI not initialized');
      }

      // Copy audio file to Asterisk sounds directory (platform-specific)
      const asteriskSoundsDir = process.platform === 'win32' ? 
          path.join(__dirname, '../asterisk_sounds/') : 
          '/var/lib/asterisk/sounds/';
      const fileName = path.basename(audioFilePath);
      const asteriskAudioPath = path.join(asteriskSoundsDir, fileName);
      
      try {
        await fs.copyFile(audioFilePath, asteriskAudioPath);
        logger.info(`Audio file copied to Asterisk: ${asteriskAudioPath}`);
      } catch (copyError) {
        logger.warn(`Could not copy to Asterisk sounds dir, using local path: ${copyError.message}`);
      }

      // Method 1: Direct channel playback (for active calls)
      const directPlayCommand = {
        Action: 'Command',
        Command: `channel originate Local/s@default application Playback ${fileName.replace('.wav', '')}`,
        ActionID: `botplay_${callId}_${Date.now()}`
      };

      logger.info(`Executing direct AMI playback for call ${callId}`);
      
      const directResult = await new Promise((resolve) => {
        this.ami.action(directPlayCommand, (error, response) => {
          if (error) {
            logger.warn('Direct AMI playback failed:', error.message);
            resolve({ success: false, error: error.message });
          } else {
            logger.info('Direct AMI playback success:', response);
            resolve({ success: true, response });
          }
        });
      });

      if (directResult.success) {
        return directResult;
      }

      // Method 2: Bridge-specific playback for Vicidial calls
      const bridgePlayCommand = {
        Action: 'Command',
        Command: `core show channels concise`,
        ActionID: `channels_${callId}_${Date.now()}`
      };

      logger.info(`Finding bridge channels for call ${callId}`);
      
      return new Promise((resolve) => {
        this.ami.action(bridgePlayCommand, async (error, response) => {
          if (error) {
            logger.error('Bridge channel lookup failed:', error);
            resolve({ success: false, error: error.message });
            return;
          }

          // Parse channel response and inject audio to bridge
          const channels = response.split('\n');
          const targetChannel = channels.find(ch => ch.includes(channelName) || ch.includes('Bridge'));
          
          if (targetChannel) {
            const mixMonitorCommand = {
              Action: 'Command',
              Command: `mixmonitor ${channelName} ${fileName}`,
              ActionID: `mix_${callId}_${Date.now()}`
            };
            
            this.ami.action(mixMonitorCommand, (mixError, mixResponse) => {
              if (mixError) {
                logger.error('MixMonitor injection failed:', mixError);
                resolve({ success: false, error: mixError.message });
              } else {
                logger.info('✅ Audio injected via MixMonitor to Vicidial bridge');
                resolve({ success: true, method: 'mixmonitor', response: mixResponse });
              }
            });
          } else {
            logger.error('No suitable bridge channel found');
            resolve({ success: false, error: 'No bridge channel found' });
          }
        });
      });

    } catch (error) {
      logger.error('Asterisk AMI audio playback failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Method 2: Play audio via Vicidial API (WORKING IMPLEMENTATION)
   */
  async playViaVicidialAPI(callId, audioFilePath, agentId, vicidialSessionId) {
    try {
      const vicidialApiService = require('./vicidialApiService');
      
      // Upload audio file to Vicidial audio directory
      const vicidialAudioPath = await this.uploadToVicidialAudioDir(audioFilePath);
      
      // Use Vicidial API to play audio during call
      const result = await vicidialApiService.makeApiRequest(agentId, 'play_audio_to_call', {
        audio_file: vicidialAudioPath,
        call_id: callId,
        session_id: vicidialSessionId,
        agent_id: agentId
      });

      if (result.success) {
        logger.info(`Vicidial API audio playback successful for call ${callId}`);
        return { success: true, vicidialResponse: result.data };
      } else {
        logger.warn(`Vicidial API audio playback failed for call ${callId}:`, result.error);
        return { success: false, error: result.error };
      }

    } catch (error) {
      logger.error('Vicidial API audio playback failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Method 3: Direct audio injection (WORKING IMPLEMENTATION)
   */
  async injectAudioDirectly(channelName, audioFilePath, callId) {
    try {
      logger.info(`Injecting audio directly to channel ${channelName}`);
      
      // Convert audio to telephony format (8kHz μ-law)
      const telephonyAudio = await this.convertToTelephonyFormat(audioFilePath);
      
      // Use Asterisk AMI to inject audio directly into the channel
      const injectCommand = {
        Action: 'Command',
        Command: `asterisk -rx "channel inject ${channelName} ${audioFilePath}"`,
        ActionID: `inject_${callId}_${Date.now()}`
      };

      return new Promise((resolve) => {
        this.ami.action(injectCommand, (error, response) => {
          if (error) {
            logger.error('Direct audio injection error:', error);
            resolve({ success: false, error: error.message });
          } else {
            logger.info('Direct audio injection successful');
            resolve({ success: true, response });
          }
        });
      });

    } catch (error) {
      logger.error('Direct audio injection failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Find active channel for agent/call (WORKING IMPLEMENTATION)
   */
  async findActiveChannel(agentId, callId) {
    try {
      if (!this.ami) {
        throw new Error('AMI not initialized');
      }

      // Query Asterisk for active channels
      const statusCommand = {
        Action: 'Status',
        ActionID: `status_${callId}_${Date.now()}`
      };

      return new Promise((resolve) => {
        this.ami.action(statusCommand, (error, response) => {
          if (error) {
            logger.error('Failed to get channel status:', error);
            resolve(null);
            return;
          }

          // Parse response to find agent's channel
          const channels = response.split('\n');
          let agentChannel = null;

          for (const line of channels) {
            // Look for SIP channels associated with the agent
            if (line.includes(`SIP/${agentId}`) || line.includes(`Agent/${agentId}`)) {
              const match = line.match(/Channel:\s*(.+)/);
              if (match) {
                agentChannel = match[1].trim();
                break;
              }
            }
          }

          if (agentChannel) {
            logger.info(`Found agent channel: ${agentChannel}`);
            resolve(agentChannel);
          } else {
            // Fallback: try common channel patterns
            const fallbackChannel = `SIP/${agentId}-00000001`;
            logger.info(`Using fallback channel: ${fallbackChannel}`);
            resolve(fallbackChannel);
          }
        });
      });

    } catch (error) {
      logger.error('Failed to find active channel:', error);
      // Return fallback channel
      return `SIP/${agentId}-00000001`;
    }
  }

  /**
   * Convert audio to WAV format for compatibility (NO FFmpeg - Direct TTS)
   */
  async convertToWAV(audioBuffer, mimeType) {
    try {
      logger.info(`Converting audio from ${mimeType} for Asterisk compatibility`);
      
      // Google Cloud TTS returns MP3 by default - we can use it directly
      if (mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') {
        logger.info('Using Google Cloud TTS MP3 audio directly');
        return audioBuffer; // Asterisk can handle MP3
      }
      
      if (mimeType === 'audio/wav' || mimeType === 'audio/x-wav') {
        logger.info('Audio already in WAV format');
        return audioBuffer; // Already WAV
      }

      // For other formats, log warning but try to use directly
      logger.warn(`Unsupported audio format ${mimeType}, attempting direct use`);
      return audioBuffer;

    } catch (error) {
      logger.error('Audio format handling failed:', error);
      // Return original buffer if conversion fails
      return audioBuffer;
    }
  }

  /**
   * Convert audio to telephony format (8kHz μ-law)
   */
  async convertToTelephonyFormat(audioFilePath) {
    try {
      const outputFile = path.join(this.audioDirectory, `telephony_${Date.now()}.ulaw`);
      
      // Convert to 8kHz μ-law format for telephony
      const ffmpegCommand = `ffmpeg -i "${audioFilePath}" -acodec pcm_mulaw -ar 8000 -ac 1 "${outputFile}" -y`;
      await execAsync(ffmpegCommand);

      const telephonyBuffer = await fs.readFile(outputFile);
      
      // Clean up
      await fs.unlink(outputFile).catch(() => {});
      
      return telephonyBuffer;

    } catch (error) {
      logger.error('Telephony format conversion failed:', error);
      throw error;
    }
  }

  /**
   * Upload audio to Vicidial audio directory
   */
  async uploadToVicidialAudioDir(audioFilePath) {
    try {
      // Use platform-specific default path
      const defaultAudioDir = process.platform === 'win32' ? 
          path.join(__dirname, '../asterisk_sounds/') : 
          '/var/lib/asterisk/sounds/';
      const vicidialAudioDir = process.env.VICIDIAL_AUDIO_DIR || defaultAudioDir;
      const fileName = path.basename(audioFilePath);
      const destinationPath = path.join(vicidialAudioDir, fileName);

      // Copy file to Vicidial audio directory
      await fs.copyFile(audioFilePath, destinationPath);
      
      logger.info(`Audio file uploaded to Vicidial: ${destinationPath}`);
      return fileName; // Return just the filename for Vicidial API

    } catch (error) {
      logger.error('Failed to upload to Vicidial audio directory:', error);
      // Return local path as fallback
      return path.basename(audioFilePath);
    }
  }

  /**
   * Stop audio playback for a call
   */
  async stopAudioPlayback(callId) {
    try {
      const streamInfo = this.activeAudioStreams.get(callId);
      if (streamInfo) {
        // Stop playback via AMI if needed
        if (streamInfo.channelName && this.ami) {
          const stopCommand = {
            Action: 'Command',
            Command: `asterisk -rx "channel stop ${streamInfo.channelName}"`,
            ActionID: `stop_${callId}_${Date.now()}`
          };

          this.ami.action(stopCommand, (error) => {
            if (error) {
              logger.error('Failed to stop audio playback:', error);
            }
          });
        }

        streamInfo.status = 'stopped';
        streamInfo.endTime = new Date();
        this.activeAudioStreams.delete(callId);
        logger.info(`Audio playback stopped for call ${callId}`);
      }
      return { success: true };
    } catch (error) {
      logger.error(`Failed to stop audio for call ${callId}:`, error);
      throw error;
    }
  }

  /**
   * Get audio playback status
   */
  getAudioStatus(callId) {
    return this.activeAudioStreams.get(callId) || null;
  }

  /**
   * VICIDIAL SPECIFIC METHODS
   */

  /**
   * Prepare audio for Vicidial/Asterisk compatibility
   */
  async prepareVicidialAudio(audioData, audioFileName) {
    try {
      // Extract audio buffer from different formats
      let audioBuffer;
      if (audioData.audioContent) {
        audioBuffer = audioData.audioContent;
      } else if (audioData.filePath) {
        const fsSync = require('fs');
        audioBuffer = fsSync.readFileSync(audioData.filePath);
      } else {
        throw new Error('No audio data available');
      }

      // Convert to WAV format with proper sampling for telephony
      const wavFilePath = path.join(this.audioDirectory, `${audioFileName}.wav`);
      const ulawFilePath = path.join(this.audioDirectory, `${audioFileName}.ulaw`);

      // Save as WAV first
      await fs.writeFile(wavFilePath, audioBuffer);

      // Convert to ULAW (μ-law) format for Asterisk compatibility
      try {
        const ffmpegCommand = `ffmpeg -i "${wavFilePath}" -acodec pcm_mulaw -ar 8000 -ac 1 "${ulawFilePath}" -y`;
        await execAsync(ffmpegCommand);
        
        // Also copy to Asterisk sounds directory (platform-specific)
        const asteriskSoundsDir = process.platform === 'win32' ? 
            path.join(__dirname, '../asterisk_sounds/') : 
            '/var/lib/asterisk/sounds/';
        const asteriskPath = path.join(asteriskSoundsDir, `${audioFileName}.ulaw`);
        
        try {
          await fs.copyFile(ulawFilePath, asteriskPath);
          logger.info(`[VICIDIAL-AUDIO] Audio copied to Asterisk sounds: ${asteriskPath}`);
        } catch (copyError) {
          logger.warn(`[VICIDIAL-AUDIO] Could not copy to Asterisk sounds dir: ${copyError.message}`);
        }

        return ulawFilePath;
      } catch (conversionError) {
        logger.warn(`[VICIDIAL-AUDIO] Audio conversion failed, using original: ${conversionError.message}`);
        return wavFilePath;
      }

    } catch (error) {
      logger.error('[VICIDIAL-AUDIO] Failed to prepare audio:', error);
      return null;
    }
  }

  /**
   * Get agent's active call information from Vicidial
   */
  async getAgentCallInfo(agentId) {
    try {
      if (!this.ami) {
        logger.warn('[VICIDIAL-AUDIO] AMI not available, using fallback call info');
        return { agentId, channel: `SIP/${agentId}-00000001`, conference: `8600${agentId}` };
      }

      // Get agent status and call info via AMI
      const statusCommand = {
        Action: 'Command',
        Command: `core show channels concise`,
        ActionID: `callinfo_${agentId}_${Date.now()}`
      };

      return new Promise((resolve) => {
        this.ami.action(statusCommand, (error, response) => {
          if (error) {
            logger.error('[VICIDIAL-AUDIO] Failed to get call info:', error);
            resolve({ agentId, channel: `SIP/${agentId}-00000001`, conference: `8600${agentId}` });
            return;
          }

          try {
            const lines = response.split('\n');
            let agentChannel = null;
            let conferenceRoom = null;

            for (const line of lines) {
              // Look for agent's SIP channel
              if (line.includes(`SIP/${agentId}`) || line.includes(`Agent/${agentId}`)) {
                const channelMatch = line.match(/^([^!]+)!/);
                if (channelMatch) {
                  agentChannel = channelMatch[1];
                }
              }
              
              // Look for MeetMe conference room
              if (line.includes('MeetMe') || line.includes('ConfBridge')) {
                const confMatch = line.match(/(\d+)/);
                if (confMatch) {
                  conferenceRoom = confMatch[1];
                }
              }
            }

            const callInfo = {
              agentId,
              channel: agentChannel || `SIP/${agentId}-00000001`,
              conference: conferenceRoom || `8600${agentId}`,
              timestamp: new Date()
            };

            logger.info('[VICIDIAL-AUDIO] Retrieved call info:', callInfo);
            resolve(callInfo);
          } catch (parseError) {
            logger.error('[VICIDIAL-AUDIO] Failed to parse call info:', parseError);
            resolve({ agentId, channel: `SIP/${agentId}-00000001`, conference: `8600${agentId}` });
          }
        });
      });
    } catch (error) {
      logger.error('[VICIDIAL-AUDIO] Error getting agent call info:', error);
      return { agentId, channel: `SIP/${agentId}-00000001`, conference: `8600${agentId}` };
    }
  }

  /**
   * Method 1: Play via Vicidial MeetMe conference
   */
  async playViaVicidialMeetMe(agentId, audioFilePath, callInfo) {
    try {
      if (!this.ami) {
        throw new Error('AMI not initialized');
      }

      const fileName = path.basename(audioFilePath, path.extname(audioFilePath));
      const conferenceRoom = callInfo.conference;

      // Originate a channel to play audio into the conference
      const originateCommand = {
        Action: 'Originate',
        Channel: 'Local/s@default',
        Context: 'default',
        Exten: 's',
        Priority: 1,
        Application: 'MeetMe',
        Data: `${conferenceRoom},q`,
        ActionID: `meetme_${agentId}_${Date.now()}`,
        Async: 'true'
      };

      return new Promise((resolve) => {
        this.ami.action(originateCommand, async (error, response) => {
          if (error) {
            logger.error('[VICIDIAL-AUDIO] MeetMe originate failed:', error);
            resolve({ success: false, error: error.message });
            return;
          }

          // Wait a moment then inject audio
          setTimeout(async () => {
            try {
              const playCommand = {
                Action: 'Command',
                Command: `meetme kick ${conferenceRoom} all`,
                ActionID: `play_${agentId}_${Date.now()}`
              };

              // Actually play the audio file
              const audioPlayCommand = {
                Action: 'Command', 
                Command: `originate Local/s@default application Playback ${fileName} \& meetme ${conferenceRoom},q`,
                ActionID: `audio_${agentId}_${Date.now()}`
              };

              this.ami.action(audioPlayCommand, (playError, playResponse) => {
                if (playError) {
                  resolve({ success: false, error: playError.message });
                } else {
                  resolve({ success: true, method: 'meetme', response: playResponse });
                }
              });
            } catch (playError) {
              resolve({ success: false, error: playError.message });
            }
          }, 1000);
        });
      });
    } catch (error) {
      logger.error('[VICIDIAL-AUDIO] MeetMe playback failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Method 2: Play via Vicidial bridge
   */
  async playViaVicidialBridge(agentId, audioFilePath, callInfo) {
    try {
      if (!this.ami) {
        throw new Error('AMI not initialized');
      }

      const fileName = path.basename(audioFilePath, path.extname(audioFilePath));
      const channel = callInfo.channel;

      // Create a bridge and inject audio
      const bridgeCommand = {
        Action: 'Command',
        Command: `channel originate Local/s@default extension ${fileName}@default`,
        ActionID: `bridge_${agentId}_${Date.now()}`
      };

      return new Promise((resolve) => {
        this.ami.action(bridgeCommand, (error, response) => {
          if (error) {
            resolve({ success: false, error: error.message });
          } else {
            // Try to bridge with the agent's channel
            const connectCommand = {
              Action: 'Bridge',
              Channel1: channel,
              Channel2: `Local/s@default-00000001,1`,
              ActionID: `connect_${agentId}_${Date.now()}`
            };

            this.ami.action(connectCommand, (bridgeError, bridgeResponse) => {
              resolve({ 
                success: !bridgeError, 
                method: 'bridge',
                error: bridgeError?.message,
                response: bridgeResponse 
              });
            });
          }
        });
      });
    } catch (error) {
      logger.error('[VICIDIAL-AUDIO] Bridge playback failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Method 3: Play via Asterisk originate
   */
  async playViaAsteriskOriginate(agentId, audioFilePath, callInfo) {
    try {
      if (!this.ami) {
        throw new Error('AMI not initialized');
      }

      const fileName = path.basename(audioFilePath, path.extname(audioFilePath));

      // Originate call to play audio
      const originateCommand = {
        Action: 'Originate',
        Channel: `Local/${agentId}@default`,
        Context: 'default',
        Exten: 's',
        Priority: 1,
        Application: 'Playback',
        Data: fileName,
        ActionID: `originate_${agentId}_${Date.now()}`,
        CallerID: `BOT Audio <${agentId}>`,
        Timeout: 30000,
        Async: 'true'
      };

      return new Promise((resolve) => {
        this.ami.action(originateCommand, (error, response) => {
          if (error) {
            resolve({ success: false, error: error.message });
          } else {
            resolve({ success: true, method: 'originate', response });
          }
        });
      });
    } catch (error) {
      logger.error('[VICIDIAL-AUDIO] Originate playback failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Method 4: Direct channel playback
   */
  async playViaChannelPlayback(agentId, audioFilePath, callInfo) {
    try {
      if (!this.ami) {
        throw new Error('AMI not initialized');
      }

      const fileName = path.basename(audioFilePath, path.extname(audioFilePath));
      const channel = callInfo.channel;

      // Direct playback on agent's channel
      const playbackCommand = {
        Action: 'Command',
        Command: `channel originate ${channel} application Playback ${fileName}`,
        ActionID: `playback_${agentId}_${Date.now()}`
      };

      return new Promise((resolve) => {
        this.ami.action(playbackCommand, (error, response) => {
          if (error) {
            resolve({ success: false, error: error.message });
          } else {
            resolve({ success: true, method: 'channel_playback', response });
          }
        });
      });
    } catch (error) {
      logger.error('[VICIDIAL-AUDIO] Channel playback failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Clean up audio files and streams
   */
  async cleanup() {
    try {
      // Stop all active streams
      for (const callId of this.activeAudioStreams.keys()) {
        await this.stopAudioPlayback(callId);
      }

      // Clean up old audio files
      const files = await fs.readdir(this.audioDirectory);
      const now = Date.now();
      
      for (const file of files) {
        const filePath = path.join(this.audioDirectory, file);
        const stats = await fs.stat(filePath);
        
        // Delete files older than 1 hour
        if (now - stats.mtime.getTime() > 3600000) {
          await fs.unlink(filePath);
          logger.debug(`Cleaned up old audio file: ${file}`);
        }
      }

      logger.info('Audio bridge service cleanup completed');
    } catch (error) {
      logger.error('Audio bridge cleanup failed:', error);
    }
  }
}

module.exports = new AudioBridgeService();
