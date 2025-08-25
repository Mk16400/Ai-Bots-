const AsteriskManager = require('asterisk-manager');
const EventEmitter = require('events');
const logger = require('../utils/logger');
const path = require('path');
const fs = require('fs');

/**
 * Vicidial Live Audio Service
 * Integrates bot audio directly into Vicidial live calls through AMI
 * Makes bot audio audible in Vicidial live monitoring without SSH access
 */
class VicidialLiveAudioService extends EventEmitter {
    constructor() {
        super();
        
        this.ami = null;
        this.isConnected = false;
        this.activeBotCalls = new Map();
        this.bridgedChannels = new Map();
        this.monitoringChannels = new Set();
        
        // AMI Configuration
        this.config = {
            host: process.env.AMI_HOST || '138.201.82.40',
            port: process.env.AMI_PORT || 5038,
            username: process.env.AMI_USERNAME || 'admin',
            password: process.env.AMI_PASSWORD || '1234'
        };
        
        // Audio configuration for Asterisk/Vicidial
        this.audioConfig = {
            sampleRate: 8000,
            format: 'wav',
            channels: 1,
            bitsPerSample: 16
        };
        
        this.initializeAMI();
        
        logger.info('[VICIDIAL-LIVE-AUDIO] Vicidial Live Audio Service initialized');
    }

    async initializeAMI() {
        try {
            logger.info('[VICIDIAL-LIVE-AUDIO] Initializing AMI connection for live audio...');
            
            this.ami = new AsteriskManager(
                this.config.port,
                this.config.host,
                this.config.username,
                this.config.password,
                true // Enable reconnection
            );
            
            this.setupAMIEventHandlers();
            this.connectAMI();
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Failed to initialize AMI:', error);
        }
    }

    connectAMI() {
        try {
            this.ami.keepConnected();
            logger.info('[VICIDIAL-LIVE-AUDIO] AMI connection established for live audio service');
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Failed to connect to AMI:', error);
        }
    }

    setupAMIEventHandlers() {
        // Connection events
        this.ami.on('connect', () => {
            this.isConnected = true;
            logger.info('[VICIDIAL-LIVE-AUDIO] 🚀 Connected to AMI - Bot audio is now live-enabled');
            this.emit('ami_connected');
        });

        this.ami.on('disconnect', () => {
            this.isConnected = false;
            logger.warn('[VICIDIAL-LIVE-AUDIO] ⚠️ Disconnected from AMI - Bot audio temporarily unavailable');
            this.emit('ami_disconnected');
        });

        this.ami.on('error', (error) => {
            logger.error('[VICIDIAL-LIVE-AUDIO] AMI Error:', error);
        });

        // Call flow events for bot integration
        this.ami.on('managerevent', (evt) => {
            this.handleAMIEvent(evt);
        });
    }

    handleAMIEvent(evt) {
        try {
            switch (evt.event) {
                case 'Bridge':
                    this.handleBridgeEvent(evt);
                    break;
                case 'Unbridge':
                    this.handleUnbridgeEvent(evt);
                    break;
                case 'Hangup':
                    this.handleHangupEvent(evt);
                    break;
                case 'VarSet':
                    this.handleVarSetEvent(evt);
                    break;
                case 'AgentConnect':
                    this.handleAgentConnectEvent(evt);
                    break;
                case 'MonitorStart':
                    this.handleMonitorStartEvent(evt);
                    break;
                case 'MonitorStop':
                    this.handleMonitorStopEvent(evt);
                    break;
            }
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error handling AMI event:', error);
        }
    }

    handleBridgeEvent(evt) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🔗 Bridge detected: ${evt.channel1} <-> ${evt.channel2}`);
            
            // Check if this involves a bot-enabled agent
            const botCallInfo = this.findBotCallInfo(evt.channel1, evt.channel2);
            
            if (botCallInfo) {
                logger.info(`[VICIDIAL-LIVE-AUDIO] 🤖 BOT BRIDGE DETECTED - Enabling live audio`);
                this.setupBotAudioBridge(evt, botCallInfo);
            }
            
            // Store bridge information
            this.bridgedChannels.set(evt.channel1, evt.channel2);
            this.bridgedChannels.set(evt.channel2, evt.channel1);
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error handling bridge event:', error);
        }
    }

    handleUnbridgeEvent(evt) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🔓 Unbridge: ${evt.channel1} <-> ${evt.channel2}`);
            
            // Clean up bridge mappings
            this.bridgedChannels.delete(evt.channel1);
            this.bridgedChannels.delete(evt.channel2);
            
            // Clean up bot call if it exists
            const botCall = Array.from(this.activeBotCalls.values())
                .find(call => call.channel1 === evt.channel1 || call.channel2 === evt.channel2);
            
            if (botCall) {
                this.cleanupBotAudioBridge(botCall.sessionId);
            }
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error handling unbridge event:', error);
        }
    }

    handleHangupEvent(evt) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 📞 Hangup: ${evt.channel}`);
            
            // Clean up any bot calls on this channel
            const botCall = Array.from(this.activeBotCalls.values())
                .find(call => call.channel1 === evt.channel || call.channel2 === evt.channel);
            
            if (botCall) {
                logger.info(`[VICIDIAL-LIVE-AUDIO] 🤖 Bot call ended - cleaning up audio bridge`);
                this.cleanupBotAudioBridge(botCall.sessionId);
            }
            
            // Clean up monitoring
            this.monitoringChannels.delete(evt.channel);
            this.bridgedChannels.delete(evt.channel);
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error handling hangup event:', error);
        }
    }

    handleVarSetEvent(evt) {
        try {
            // Monitor for Vicidial variables that indicate call monitoring
            if (evt.variable && typeof evt.variable === 'string') {
                if (evt.variable.includes('VD_LIVE_CALL') || evt.variable.includes('recording_id')) {
                    logger.info(`[VICIDIAL-LIVE-AUDIO] 🎧 Live monitoring detected: ${evt.variable} = ${evt.value}`);
                    this.handleLiveMonitoringSetup(evt);
                }
            }
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error handling var set event:', error);
        }
    }

    handleAgentConnectEvent(evt) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 👤 Agent connected: ${evt.membername} on ${evt.channel}`);
            
            // Check if this agent has an active bot assignment
            const botAssignmentService = require('./botAssignmentService');
            const assignments = Array.from(botAssignmentService.activeAssignments.values());
            
            const agentAssignment = assignments.find(a => 
                evt.membername && evt.membername.includes(a.agentId)
            );
            
            if (agentAssignment) {
                logger.info(`[VICIDIAL-LIVE-AUDIO] 🤖 Agent ${agentAssignment.agentId} has active bot - preparing for audio`);
                this.prepareAgentForBotAudio(evt, agentAssignment);
            }
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error handling agent connect event:', error);
        }
    }

    handleMonitorStartEvent(evt) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🔴 Monitor started: ${evt.channel}`);
            this.monitoringChannels.add(evt.channel);
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error handling monitor start event:', error);
        }
    }

    handleMonitorStopEvent(evt) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] ⏹️ Monitor stopped: ${evt.channel}`);
            this.monitoringChannels.delete(evt.channel);
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error handling monitor stop event:', error);
        }
    }

    /**
     * Find bot call information from bridged channels
     */
    findBotCallInfo(channel1, channel2) {
        try {
            const botAssignmentService = require('./botAssignmentService');
            const assignments = Array.from(botAssignmentService.activeAssignments.values());
            
            // Check if either channel belongs to an agent with active bot assignment
            for (const assignment of assignments) {
                if (assignment.agentLoginInfo && assignment.agentLoginInfo.active && assignment.botId) {
                    // Check channel patterns that might indicate this agent
                    if (this.channelBelongsToAgent(channel1, assignment.agentId) ||
                        this.channelBelongsToAgent(channel2, assignment.agentId)) {
                        
                        return {
                            assignment,
                            agentChannel: this.channelBelongsToAgent(channel1, assignment.agentId) ? channel1 : channel2,
                            customerChannel: this.channelBelongsToAgent(channel1, assignment.agentId) ? channel2 : channel1
                        };
                    }
                }
            }
            
            return null;
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error finding bot call info:', error);
            return null;
        }
    }

    /**
     * Check if channel belongs to specific agent
     */
    channelBelongsToAgent(channel, agentId) {
        try {
            if (!channel || !agentId) return false;
            
            // Common Vicidial channel patterns
            return channel.includes(agentId) || 
                   channel.includes(`Agent/${agentId}`) ||
                   channel.includes(`SIP/${agentId}`) ||
                   channel.includes(`${agentId}-`);
        } catch (error) {
            return false;
        }
    }

    /**
     * Setup bot audio bridge for live monitoring
     */
    async setupBotAudioBridge(bridgeEvent, botCallInfo) {
        try {
            const sessionId = `live_bot_${Date.now()}`;
            
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🎯 Setting up bot audio bridge (Session: ${sessionId})`);
            logger.info(`[VICIDIAL-LIVE-AUDIO] Agent Channel: ${botCallInfo.agentChannel}`);
            logger.info(`[VICIDIAL-LIVE-AUDIO] Customer Channel: ${botCallInfo.customerChannel}`);
            logger.info(`[VICIDIAL-LIVE-AUDIO] Bot ID: ${botCallInfo.assignment.botId}`);
            
            const botCall = {
                sessionId,
                channel1: bridgeEvent.channel1,
                channel2: bridgeEvent.channel2,
                agentChannel: botCallInfo.agentChannel,
                customerChannel: botCallInfo.customerChannel,
                agentId: botCallInfo.assignment.agentId,
                botId: botCallInfo.assignment.botId,
                assignment: botCallInfo.assignment,
                startTime: new Date(),
                audioMixed: false,
                monitoringEnabled: false
            };
            
            this.activeBotCalls.set(sessionId, botCall);
            
            // Enable audio mixing for monitoring
            await this.enableAudioMixingForMonitoring(botCall);
            
            // Start the bot interaction with enhanced audio
            await this.startBotInteractionWithLiveAudio(botCall);
            
            // Enable real-time monitoring
            await this.enableLiveMonitoring(botCall);
            
            this.emit('bot_audio_bridge_ready', botCall);
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error setting up bot audio bridge:', error);
        }
    }

    /**
     * Enable audio mixing for Vicidial live monitoring
     */
    async enableAudioMixingForMonitoring(botCall) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🎵 Enabling audio mixing for monitoring`);
            
            // Use AMI MixMonitor command to ensure audio is audible in monitoring
            const mixCommand = {
                action: 'MixMonitor',
                channel: botCall.customerChannel,
                file: `bot_monitor_${botCall.sessionId}.wav`,
                format: 'wav',
                options: 'r'  // Record only received audio (from bot to customer)
            };
            
            await this.sendAMIAction(mixCommand);
            
            // Also set up bidirectional monitoring if needed
            const mixCommandBi = {
                action: 'MixMonitor', 
                channel: botCall.agentChannel,
                file: `bot_agent_${botCall.sessionId}.wav`,
                format: 'wav',
                options: 'w'  // Record transmitted audio (from agent/bot)
            };
            
            await this.sendAMIAction(mixCommandBi);
            
            botCall.audioMixed = true;
            
            logger.info(`[VICIDIAL-LIVE-AUDIO] ✅ Audio mixing enabled for live monitoring`);
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error enabling audio mixing:', error);
        }
    }

    /**
     * Start bot interaction with enhanced live audio
     */
    async startBotInteractionWithLiveAudio(botCall) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🚀 Starting bot interaction with live audio`);
            
            // Get the existing bot integration service
            const botIntegrationService = require('./botIntegrationService');
            
            // Create call info for bot integration
            const callInfo = {
                channel: botCall.agentChannel,
                customerChannel: botCall.customerChannel,
                botChannel: botCall.agentChannel,
                callerIdNum: 'Live Bot',
                callerIdName: 'Bot Audio',
                destination: 'Customer',
                timestamp: new Date(),
                liveMonitoring: true,
                sessionId: botCall.sessionId
            };
            
            // Start enhanced bot session
            const botSessionId = await botIntegrationService.handleBotCall(callInfo, botCall.agentId);
            
            if (botSessionId) {
                botCall.botSessionId = botSessionId;
                logger.info(`[VICIDIAL-LIVE-AUDIO] ✅ Bot session started with live audio: ${botSessionId}`);
                
                // Override audio playback for live monitoring
                this.setupLiveAudioPlayback(botCall, botSessionId);
            } else {
                logger.error(`[VICIDIAL-LIVE-AUDIO] ❌ Failed to start bot session`);
            }
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error starting bot interaction:', error);
        }
    }

    /**
     * Setup live audio playback for Vicidial monitoring
     */
    setupLiveAudioPlayback(botCall, botSessionId) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🔊 Setting up live audio playback`);
            
            // Override the audio playback in enhanced bot service
            const enhancedBotService = require('./botIntegrationService').enhancedBotService;
            
            // Store original playback method
            const originalPlayAudio = enhancedBotService.playAudioToCall;
            
            // Create enhanced playback method
            enhancedBotService.playAudioToCall = async (botSession, audioFilePath) => {
                try {
                    logger.info(`[VICIDIAL-LIVE-AUDIO] 🎤 Playing bot audio with live monitoring enhancement`);
                    
                    // Play to customer channel (normal behavior)
                    const result = await originalPlayAudio.call(enhancedBotService, botSession, audioFilePath);
                    
                    // CRITICAL: Also inject audio into monitoring streams
                    await this.injectAudioIntoMonitoring(botCall, audioFilePath);
                    
                    return result;
                } catch (error) {
                    logger.error('[VICIDIAL-LIVE-AUDIO] Error in enhanced audio playback:', error);
                    return { success: false, error: error.message };
                }
            };
            
            logger.info(`[VICIDIAL-LIVE-AUDIO] ✅ Live audio playback configured`);
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error setting up live audio playback:', error);
        }
    }

    /**
     * Inject bot audio into live monitoring streams
     */
    async injectAudioIntoMonitoring(botCall, audioFilePath) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 💉 Injecting bot audio into live monitoring`);
            
            // Convert absolute path to Asterisk-compatible path
            const asteriskAudioFile = this.convertToAsteriskPath(audioFilePath);
            
            // Use AMI Playback command to play audio on both channels for monitoring
            const playCommands = [
                {
                    action: 'Playback',
                    channel: botCall.customerChannel,
                    file: asteriskAudioFile,
                    skipms: '0'
                },
                // Also play a whisper to the agent channel so it's audible in monitoring
                {
                    action: 'ControlPlayback',
                    channel: botCall.agentChannel, 
                    file: asteriskAudioFile,
                    skipms: '0',
                    options: 'noanswer'
                }
            ];
            
            for (const command of playCommands) {
                try {
                    await this.sendAMIAction(command);
                    logger.info(`[VICIDIAL-LIVE-AUDIO] ✅ Audio injected to ${command.channel}`);
                } catch (cmdError) {
                    logger.warn(`[VICIDIAL-LIVE-AUDIO] Failed to inject audio to ${command.channel}:`, cmdError.message);
                }
            }
            
            // Use ExternalIVR or Whisper commands if available
            await this.useAdvancedAudioInjection(botCall, asteriskAudioFile);
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error injecting audio into monitoring:', error);
        }
    }

    /**
     * Use advanced audio injection methods for better monitoring integration
     */
    async useAdvancedAudioInjection(botCall, asteriskAudioFile) {
        try {
            // Method 1: Use ChanSpy for monitoring injection
            const chanSpyCommand = {
                action: 'ChanSpy',
                channel: botCall.customerChannel,
                spychannel: botCall.agentChannel,
                options: 'qw'  // quiet mode, whisper
            };
            
            try {
                await this.sendAMIAction(chanSpyCommand);
                logger.info(`[VICIDIAL-LIVE-AUDIO] ✅ ChanSpy monitoring enhanced`);
            } catch (spyError) {
                logger.debug(`[VICIDIAL-LIVE-AUDIO] ChanSpy not available:`, spyError.message);
            }
            
            // Method 2: Use Monitor command for recording enhancement
            const monitorCommand = {
                action: 'Monitor',
                channel: botCall.customerChannel,
                file: `live_bot_${botCall.sessionId}`,
                format: 'wav',
                mix: 'true'
            };
            
            try {
                await this.sendAMIAction(monitorCommand);
                logger.info(`[VICIDIAL-LIVE-AUDIO] ✅ Enhanced monitoring active`);
                botCall.monitoringEnabled = true;
            } catch (monitorError) {
                logger.debug(`[VICIDIAL-LIVE-AUDIO] Monitor command failed:`, monitorError.message);
            }
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error in advanced audio injection:', error);
        }
    }

    /**
     * Enable live monitoring for Vicidial integration
     */
    async enableLiveMonitoring(botCall) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 📡 Enabling live monitoring for Vicidial`);
            
            // Set channel variables to mark this as a monitored bot call
            const channelVars = [
                { channel: botCall.customerChannel, variable: 'BOT_CALL_ACTIVE', value: '1' },
                { channel: botCall.customerChannel, variable: 'BOT_SESSION_ID', value: botCall.sessionId },
                { channel: botCall.agentChannel, variable: 'BOT_AGENT_ID', value: botCall.agentId },
                { channel: botCall.agentChannel, variable: 'BOT_MONITORING', value: 'ENABLED' }
            ];
            
            for (const varSet of channelVars) {
                try {
                    await this.sendAMIAction({
                        action: 'SetVar',
                        channel: varSet.channel,
                        variable: varSet.variable,
                        value: varSet.value
                    });
                } catch (varError) {
                    logger.debug(`[VICIDIAL-LIVE-AUDIO] Failed to set variable ${varSet.variable}:`, varError.message);
                }
            }
            
            logger.info(`[VICIDIAL-LIVE-AUDIO] ✅ Live monitoring enabled`);
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error enabling live monitoring:', error);
        }
    }

    /**
     * Send AMI action and wait for response
     */
    sendAMIAction(action) {
        return new Promise((resolve, reject) => {
            if (!this.isConnected || !this.ami) {
                reject(new Error('AMI not connected'));
                return;
            }

            this.ami.action(action, (err, result) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(result);
                }
            });
        });
    }

    /**
     * Convert file path to Asterisk-compatible format
     */
    convertToAsteriskPath(filePath) {
        try {
            // Extract just the filename without extension (Asterisk format)
            const filename = path.basename(filePath, path.extname(filePath));
            
            // Asterisk typically expects files in /var/lib/asterisk/sounds/
            // But for bot files, we might need to copy them to the sounds directory
            this.ensureAudioFileInSoundsDirectory(filePath);
            
            return filename;
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error converting to Asterisk path:', error);
            return path.basename(filePath, '.wav');
        }
    }

    /**
     * Ensure audio file is accessible by Asterisk
     */
    ensureAudioFileInSoundsDirectory(filePath) {
        try {
            // Use platform-specific sounds directory
            const soundsDir = process.platform === 'win32' ? 
                path.join(__dirname, '../asterisk_sounds/') : 
                '/var/lib/asterisk/sounds/';
            const filename = path.basename(filePath);
            const targetPath = path.join(soundsDir, filename);
            
            // Check if sounds directory is writable and copy file if needed
            if (fs.existsSync(soundsDir)) {
                try {
                    if (!fs.existsSync(targetPath)) {
                        fs.copyFileSync(filePath, targetPath);
                        logger.info(`[VICIDIAL-LIVE-AUDIO] Audio file copied to sounds directory: ${filename}`);
                    }
                } catch (copyError) {
                    logger.debug(`[VICIDIAL-LIVE-AUDIO] Could not copy to sounds directory (using relative path):`, copyError.message);
                    // Fall back to using relative path or HTTP serving
                }
            }
        } catch (error) {
            logger.debug('[VICIDIAL-LIVE-AUDIO] Could not access sounds directory:', error.message);
        }
    }

    /**
     * Prepare agent for bot audio
     */
    prepareAgentForBotAudio(agentConnectEvent, agentAssignment) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🎧 Preparing agent ${agentAssignment.agentId} for bot audio`);
            
            // Store agent preparation info
            const agentInfo = {
                agentId: agentAssignment.agentId,
                channel: agentConnectEvent.channel,
                assignment: agentAssignment,
                preparedAt: new Date(),
                ready: true
            };
            
            // Emit event for other services
            this.emit('agent_prepared_for_bot_audio', agentInfo);
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error preparing agent for bot audio:', error);
        }
    }

    /**
     * Handle live monitoring setup
     */
    handleLiveMonitoringSetup(varSetEvent) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🔴 Live monitoring setup detected`);
            
            // Check if this channel has an active bot call
            const botCall = Array.from(this.activeBotCalls.values())
                .find(call => call.channel1 === varSetEvent.channel || call.channel2 === varSetEvent.channel);
            
            if (botCall) {
                logger.info(`[VICIDIAL-LIVE-AUDIO] 🤖 Bot call detected in live monitoring - enhancing audio`);
                this.enhanceMonitoringForBotCall(botCall, varSetEvent);
            }
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error handling live monitoring setup:', error);
        }
    }

    /**
     * Enhance monitoring for bot calls
     */
    async enhanceMonitoringForBotCall(botCall, monitoringEvent) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🎯 Enhancing monitoring for bot call ${botCall.sessionId}`);
            
            // Set additional monitoring variables
            await this.sendAMIAction({
                action: 'SetVar',
                channel: monitoringEvent.channel,
                variable: 'MONITOR_BOT_ENHANCED',
                value: '1'
            });
            
            // Enable additional audio routing if needed
            await this.enableAdditionalAudioRouting(botCall);
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error enhancing monitoring for bot call:', error);
        }
    }

    /**
     * Enable additional audio routing for better monitoring
     */
    async enableAdditionalAudioRouting(botCall) {
        try {
            // This could include setting up additional bridges or audio paths
            // for better monitoring integration
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🛣️ Setting up additional audio routing`);
            
            // Implementation depends on specific Vicidial setup
            // This is a placeholder for custom routing logic
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error in additional audio routing:', error);
        }
    }

    /**
     * Cleanup bot audio bridge
     */
    cleanupBotAudioBridge(sessionId) {
        try {
            logger.info(`[VICIDIAL-LIVE-AUDIO] 🧹 Cleaning up bot audio bridge: ${sessionId}`);
            
            const botCall = this.activeBotCalls.get(sessionId);
            if (botCall) {
                // Stop monitoring if active
                if (botCall.monitoringEnabled) {
                    this.sendAMIAction({
                        action: 'StopMonitor',
                        channel: botCall.customerChannel
                    }).catch(error => {
                        logger.debug('[VICIDIAL-LIVE-AUDIO] Could not stop monitoring:', error.message);
                    });
                }
                
                // Clean up audio files if needed
                this.cleanupSessionAudioFiles(botCall);
                
                this.activeBotCalls.delete(sessionId);
                
                this.emit('bot_audio_bridge_cleaned', { sessionId, botCall });
            }
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error cleaning up bot audio bridge:', error);
        }
    }

    /**
     * Clean up session audio files
     */
    cleanupSessionAudioFiles(botCall) {
        try {
            // Clean up monitoring files if they exist
            const monitorFiles = [
                `bot_monitor_${botCall.sessionId}.wav`,
                `bot_agent_${botCall.sessionId}.wav`,
                `live_bot_${botCall.sessionId}.wav`
            ];
            
            // Use platform-specific sounds directory
            const soundsDir = process.platform === 'win32' ? 
                path.join(__dirname, '../asterisk_sounds/') : 
                '/var/lib/asterisk/sounds/';
            
            monitorFiles.forEach(filename => {
                const filePath = path.join(soundsDir, filename);
                if (fs.existsSync(filePath)) {
                    try {
                        fs.unlinkSync(filePath);
                        logger.debug(`[VICIDIAL-LIVE-AUDIO] Cleaned up monitoring file: ${filename}`);
                    } catch (cleanupError) {
                        logger.debug(`[VICIDIAL-LIVE-AUDIO] Could not clean up ${filename}:`, cleanupError.message);
                    }
                }
            });
            
        } catch (error) {
            logger.error('[VICIDIAL-LIVE-AUDIO] Error cleaning up session audio files:', error);
        }
    }

    /**
     * Get active bot calls with monitoring status
     */
    getActiveBotCallsWithMonitoring() {
        const activeCalls = {};
        
        this.activeBotCalls.forEach((botCall, sessionId) => {
            activeCalls[sessionId] = {
                ...botCall,
                isMonitored: this.monitoringChannels.has(botCall.customerChannel) || 
                           this.monitoringChannels.has(botCall.agentChannel),
                bridgeStatus: this.bridgedChannels.has(botCall.channel1) ? 'bridged' : 'not_bridged'
            };
        });
        
        return activeCalls;
    }

    /**
     * Get service health status
     */
    getHealthStatus() {
        return {
            amiConnected: this.isConnected,
            activeBotCalls: this.activeBotCalls.size,
            bridgedChannels: this.bridgedChannels.size,
            monitoringChannels: this.monitoringChannels.size,
            serviceStatus: 'running'
        };
    }
}

module.exports = VicidialLiveAudioService;
