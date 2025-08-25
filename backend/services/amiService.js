const AsteriskManager = require('asterisk-manager');
const EventEmitter = require('events');
const logger = require('../utils/logger');

class AMIService extends EventEmitter {
    constructor() {
        super();
        this.ami = null;
        this.isConnected = false;
        this.activeChannels = new Map();
        this.callSessions = new Map();
        this.botChannels = new Map();
        
        // AMI Configuration from environment
        this.config = {
            host: process.env.AMI_HOST || '138.201.82.40',
            port: process.env.AMI_PORT || 5038,
            username: process.env.AMI_USERNAME || 'admin',
            password: process.env.AMI_PASSWORD || '1234'
        };
        
        this.initializeAMI();
    }

    initializeAMI() {
        try {
            logger.info('[AMI] Initializing Asterisk Manager Interface...');
            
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
            logger.error('[AMI] Failed to initialize AMI:', error);
        }
    }

    connectAMI() {
        try {
            this.ami.keepConnected();
            logger.info('[AMI] AMI connection established and keepalive enabled');
        } catch (error) {
            logger.error('[AMI] Failed to connect to AMI:', error);
        }
    }

    setupAMIEventHandlers() {
        // Connection events
        this.ami.on('connect', () => {
            this.isConnected = true;
            logger.info('[AMI] Connected to Asterisk Manager Interface');
            this.emit('ami_connected');
        });

        this.ami.on('disconnect', () => {
            this.isConnected = false;
            logger.warn('[AMI] Disconnected from Asterisk Manager Interface');
            this.emit('ami_disconnected');
        });

        this.ami.on('error', (error) => {
            logger.error('[AMI] AMI Error:', error);
            this.emit('ami_error', error);
        });

        // Call flow events
        this.ami.on('managerevent', (evt) => {
            this.handleAMIEvent(evt);
        });
    }

    handleAMIEvent(evt) {
        try {
            const eventType = evt.event;
            
            switch (eventType) {
                case 'Dial':
                    this.handleDialEvent(evt);
                    break;
                case 'DialBegin':
                    this.handleDialBeginEvent(evt);
                    break;
                case 'DialEnd':
                    this.handleDialEndEvent(evt);
                    break;
                case 'Newchannel':
                    this.handleNewChannelEvent(evt);
                    break;
                case 'Hangup':
                    this.handleHangupEvent(evt);
                    break;
                case 'Bridge':
                    this.handleBridgeEvent(evt);
                    break;
                case 'Unbridge':
                    this.handleUnbridgeEvent(evt);
                    break;
                case 'VarSet':
                    this.handleVarSetEvent(evt);
                    break;
                case 'AgentConnect':
                    this.handleAgentConnectEvent(evt);
                    break;
                case 'AgentComplete':
                    this.handleAgentCompleteEvent(evt);
                    break;
                case 'QueueMemberStatus':
                    this.handleQueueMemberStatusEvent(evt);
                    break;
                default:
                    // Log other events for debugging
                    if (process.env.AMI_DEBUG === 'true') {
                        logger.debug(`[AMI] Unhandled event: ${eventType}`, evt);
                    }
            }
        } catch (error) {
            logger.error('[AMI] Error handling AMI event:', error);
        }
    }

    handleDialEvent(evt) {
        logger.info(`[AMI] Dial Event - Channel: ${evt.channel}, Destination: ${evt.destination}`);
        
        const sessionData = {
            channel: evt.channel,
            destination: evt.destination,
            callerIdNum: evt.calleridnum,
            callerIdName: evt.calleridname,
            timestamp: new Date(),
            dialStatus: 'dialing'
        };
        
        this.activeChannels.set(evt.channel, sessionData);
        this.emit('call_dial', sessionData);
    }

    handleDialBeginEvent(evt) {
        logger.info(`[AMI] Dial Begin - Channel: ${evt.channel}, Dest Channel: ${evt.destchannel}`);
        
        if (this.activeChannels.has(evt.channel)) {
            const sessionData = this.activeChannels.get(evt.channel);
            sessionData.destChannel = evt.destchannel;
            sessionData.dialStatus = 'ringing';
            this.activeChannels.set(evt.channel, sessionData);
        }
        
        this.emit('call_dial_begin', evt);
    }

    handleDialEndEvent(evt) {
        logger.info(`[AMI] Dial End - Channel: ${evt.channel}, Dial Status: ${evt.dialstatus}`);
        
        if (this.activeChannels.has(evt.channel)) {
            const sessionData = this.activeChannels.get(evt.channel);
            sessionData.dialStatus = evt.dialstatus.toLowerCase();
            sessionData.dialEndTime = new Date();
            this.activeChannels.set(evt.channel, sessionData);
        }
        
        this.emit('call_dial_end', evt);
        
        // If call was answered, prepare for bot interaction
        if (evt.dialstatus === 'ANSWER') {
            this.prepareForBotInteraction(evt.channel);
        }
    }

    handleNewChannelEvent(evt) {
        logger.info(`[AMI] New Channel - ${evt.channel}, CallerID: ${evt.calleridnum}`);
        
        const channelData = {
            channel: evt.channel,
            callerIdNum: evt.calleridnum,
            callerIdName: evt.calleridname,
            state: evt.channelstate,
            context: evt.context,
            extension: evt.exten,
            priority: evt.priority,
            timestamp: new Date()
        };
        
        this.activeChannels.set(evt.channel, channelData);
        this.emit('new_channel', channelData);
    }

    handleHangupEvent(evt) {
        logger.info(`[AMI] Hangup - Channel: ${evt.channel}, Cause: ${evt.cause}`);
        
        const sessionData = this.activeChannels.get(evt.channel);
        if (sessionData) {
            sessionData.hangupCause = evt.cause;
            sessionData.hangupTime = new Date();
            
            // Clean up bot channel if it exists
            if (this.botChannels.has(evt.channel)) {
                this.cleanupBotChannel(evt.channel);
            }
            
            this.emit('call_hangup', sessionData);
            this.activeChannels.delete(evt.channel);
        }
    }

    handleBridgeEvent(evt) {
        logger.info(`[AMI] Bridge - Channel1: ${evt.channel1}, Channel2: ${evt.channel2}`);
        
        // Check if this is a bridge with a bot channel
        if (this.botChannels.has(evt.channel1) || this.botChannels.has(evt.channel2)) {
            logger.info('[AMI] Bot channel bridged - starting script interaction');
            this.startBotScriptInteraction(evt);
        }
        
        this.emit('channel_bridge', evt);
    }

    handleUnbridgeEvent(evt) {
        logger.info(`[AMI] Unbridge - Channel1: ${evt.channel1}, Channel2: ${evt.channel2}`);
        this.emit('channel_unbridge', evt);
    }

    handleVarSetEvent(evt) {
        try {
            // Monitor for vicidial-specific variables
            if (evt.variable) {
                if (typeof evt.variable === 'string') {
                    if (evt.variable.startsWith('vicidial_')) {
                        logger.info(`[AMI] Vicidial Variable Set - ${evt.variable}: ${evt.value}`);
                        this.emit('vicidial_var_set', evt);
                    }
                } else if (typeof evt.variable === 'object' && evt.variable !== null) {
                    // Handle case where variable is an object with variable names as keys
                    const variableNames = Object.keys(evt.variable);
                    variableNames.forEach(varName => {
                        if (typeof varName === 'string' && varName.startsWith('vicidial_')) {
                            logger.info(`[AMI] Vicidial Variable Set - ${varName}: ${evt.value}`);
                            this.emit('vicidial_var_set', { ...evt, variable: varName });
                        }
                    });
                } else {
                    // Log unexpected variable type for debugging
                    if (process.env.AMI_DEBUG === 'true') {
                        logger.debug(`[AMI] VarSet event with unexpected variable type: ${typeof evt.variable}`, evt.variable);
                    }
                }
            }
        } catch (error) {
            logger.error('[AMI] Error in handleVarSetEvent:', error);
            if (process.env.AMI_DEBUG === 'true') {
                logger.debug('[AMI] Problematic VarSet event:', evt);
            }
        }
    }

    handleAgentConnectEvent(evt) {
        logger.info(`[AMI] Agent Connected - Queue: ${evt.queue}, Member: ${evt.membername}`);
        this.emit('agent_connect', evt);
    }

    handleAgentCompleteEvent(evt) {
        logger.info(`[AMI] Agent Complete - Queue: ${evt.queue}, Member: ${evt.membername}`);
        this.emit('agent_complete', evt);
    }

    handleQueueMemberStatusEvent(evt) {
        logger.info(`[AMI] Queue Member Status - Queue: ${evt.queue}, Member: ${evt.membername}, Status: ${evt.status}`);
        this.emit('queue_member_status', evt);
    }

    prepareForBotInteraction(channel) {
        logger.info(`[AMI] Preparing bot interaction for channel: ${channel}`);
        
        // Mark this as a bot-enabled channel
        this.botChannels.set(channel, {
            channel: channel,
            botActive: true,
            scriptStarted: false,
            timestamp: new Date()
        });
        
        this.emit('bot_channel_ready', { channel });
    }

    async startBotScriptInteraction(bridgeEvent) {
        try {
            const channel1 = bridgeEvent.channel1;
            const channel2 = bridgeEvent.channel2;
            
            // Determine which channel is the bot channel
            let botChannel, customerChannel;
            if (this.botChannels.has(channel1)) {
                botChannel = channel1;
                customerChannel = channel2;
            } else if (this.botChannels.has(channel2)) {
                botChannel = channel2;
                customerChannel = channel1;
            } else {
                logger.warn('[AMI] No bot channel found in bridge event');
                return;
            }
            
            logger.info(`[AMI] Starting bot script interaction - Bot: ${botChannel}, Customer: ${customerChannel}`);
            
            // Update bot channel data
            const botChannelData = this.botChannels.get(botChannel);
            botChannelData.customerChannel = customerChannel;
            botChannelData.scriptStarted = true;
            this.botChannels.set(botChannel, botChannelData);
            
            // CRITICAL FIX: Connect to Enhanced Bot Integration Service
            try {
                logger.info(`[AMI] 🚀 TRIGGERING ENHANCED BOT SESSION`);
                logger.info(`[AMI] Bot Channel: ${botChannel}`);
                logger.info(`[AMI] Customer Channel: ${customerChannel}`);
                
                // Get bot integration service
                const botIntegrationService = require('./botIntegrationService');
                const botAssignmentService = require('./botAssignmentService');
                
                // Find active bot assignment
                const assignments = Array.from(botAssignmentService.activeAssignments.values());
                const activeAssignment = assignments.find(assignment => {
                    return assignment.agentLoginInfo && 
                           assignment.agentLoginInfo.active &&
                           assignment.botId;
                });
                
                if (activeAssignment) {
                    logger.info(`[AMI] Found active assignment: Agent ${activeAssignment.agentId}, Bot ${activeAssignment.botId}`);
                    
                    // Create call info for enhanced bot session
                    const callInfo = {
                        channel: botChannel,
                        customerChannel: customerChannel,
                        callerIdNum: 'Live Customer',
                        callerIdName: 'VICIdial Call',
                        destination: 'Bot Session',
                        timestamp: new Date(),
                        amiTriggered: true
                    };
                    
                    // Start enhanced bot session
                    const sessionId = await botIntegrationService.handleBotCall(callInfo, activeAssignment.agentId);
                    
                    if (sessionId) {
                        logger.info(`[AMI] ✅ ENHANCED BOT SESSION STARTED: ${sessionId}`);
                        
                        // Store session reference
                        botChannelData.enhancedSessionId = sessionId;
                        botChannelData.enhancedSessionStarted = true;
                        this.botChannels.set(botChannel, botChannelData);
                        
                        // Emit success event
                        this.emit('enhanced_bot_session_started', {
                            sessionId,
                            botChannel,
                            customerChannel,
                            agentId: activeAssignment.agentId,
                            botId: activeAssignment.botId
                        });
                        
                        logger.info(`[AMI] 🔊 Bot should now be speaking to customer!`);
                        return; // Skip old script reading method
                        
                    } else {
                        logger.error(`[AMI] ❌ Failed to start enhanced bot session`);
                    }
                } else {
                    logger.warn(`[AMI] No active bot assignment found for enhanced session`);
                }
                
            } catch (enhancedError) {
                logger.error('[AMI] Error starting enhanced bot session:', enhancedError);
            }
            
            // Fallback: Emit event for old bot service to handle
            this.emit('bot_script_start', {
                botChannel,
                customerChannel,
                bridgeEvent
            });
            
            // Fallback: Start reading the script to the customer
            this.startScriptReading(botChannel, customerChannel);
            
        } catch (error) {
            logger.error('[AMI] Error starting bot script interaction:', error);
        }
    }

    async startScriptReading(botChannel, customerChannel) {
        try {
            logger.info(`[AMI] Starting script reading for bot channel: ${botChannel}`);
            
            // This would integrate with your TTS service
            // For now, we'll emit an event that your bot service can handle
            this.emit('start_script_reading', {
                botChannel,
                customerChannel,
                timestamp: new Date()
            });
            
            // Example: Play a welcome message
            await this.playAudioToChannel(customerChannel, 'welcome-message');
            
        } catch (error) {
            logger.error('[AMI] Error starting script reading:', error);
        }
    }

    async playAudioToChannel(channel, audioFile) {
        try {
            const action = {
                action: 'Playback',
                channel: channel,
                file: audioFile
            };
            
            return new Promise((resolve, reject) => {
                this.ami.action(action, (err, res) => {
                    if (err) {
                        logger.error(`[AMI] Failed to play audio to channel ${channel}:`, err);
                        reject(err);
                    } else {
                        logger.info(`[AMI] Audio playback started on channel ${channel}`);
                        resolve(res);
                    }
                });
            });
        } catch (error) {
            logger.error('[AMI] Error in playAudioToChannel:', error);
            throw error;
        }
    }

    async originateCall(phoneNumber, context, extension, priority = 1, callerId = null) {
        try {
            const action = {
                action: 'Originate',
                channel: `SIP/${phoneNumber}`,
                context: context,
                exten: extension,
                priority: priority,
                timeout: 30000,
                callerid: callerId || 'Bot System'
            };
            
            return new Promise((resolve, reject) => {
                this.ami.action(action, (err, res) => {
                    if (err) {
                        logger.error('[AMI] Failed to originate call:', err);
                        reject(err);
                    } else {
                        logger.info('[AMI] Call originated successfully');
                        resolve(res);
                    }
                });
            });
        } catch (error) {
            logger.error('[AMI] Error in originateCall:', error);
            throw error;
        }
    }

    async hangupChannel(channel) {
        try {
            const action = {
                action: 'Hangup',
                channel: channel
            };
            
            return new Promise((resolve, reject) => {
                this.ami.action(action, (err, res) => {
                    if (err) {
                        logger.error(`[AMI] Failed to hangup channel ${channel}:`, err);
                        reject(err);
                    } else {
                        logger.info(`[AMI] Channel ${channel} hung up successfully`);
                        resolve(res);
                    }
                });
            });
        } catch (error) {
            logger.error('[AMI] Error in hangupChannel:', error);
            throw error;
        }
    }

    async sendDTMF(channel, digit) {
        try {
            const action = {
                action: 'PlayDTMF',
                channel: channel,
                digit: digit
            };
            
            return new Promise((resolve, reject) => {
                this.ami.action(action, (err, res) => {
                    if (err) {
                        logger.error(`[AMI] Failed to send DTMF to channel ${channel}:`, err);
                        reject(err);
                    } else {
                        logger.info(`[AMI] DTMF ${digit} sent to channel ${channel}`);
                        resolve(res);
                    }
                });
            });
        } catch (error) {
            logger.error('[AMI] Error in sendDTMF:', error);
            throw error;
        }
    }

    async getChannelInfo(channel) {
        try {
            const action = {
                action: 'Status',
                channel: channel
            };
            
            return new Promise((resolve, reject) => {
                this.ami.action(action, (err, res) => {
                    if (err) {
                        logger.error(`[AMI] Failed to get channel info for ${channel}:`, err);
                        reject(err);
                    } else {
                        resolve(res);
                    }
                });
            });
        } catch (error) {
            logger.error('[AMI] Error in getChannelInfo:', error);
            throw error;
        }
    }

    cleanupBotChannel(channel) {
        logger.info(`[AMI] Cleaning up bot channel: ${channel}`);
        
        if (this.botChannels.has(channel)) {
            const botChannelData = this.botChannels.get(channel);
            
            // Emit cleanup event
            this.emit('bot_channel_cleanup', botChannelData);
            
            // Remove from tracking
            this.botChannels.delete(channel);
        }
    }

    // Get active call statistics
    getActiveCallStats() {
        return {
            totalActiveChannels: this.activeChannels.size,
            totalBotChannels: this.botChannels.size,
            isAMIConnected: this.isConnected,
            activeChannels: Array.from(this.activeChannels.keys()),
            botChannels: Array.from(this.botChannels.keys())
        };
    }

    // Get specific channel data
    getChannelData(channel) {
        return this.activeChannels.get(channel) || null;
    }

    // Get all active channels
    getAllActiveChannels() {
        return Array.from(this.activeChannels.entries()).map(([channel, data]) => ({
            channel,
            ...data
        }));
    }

    // Disconnect AMI
    disconnect() {
        if (this.ami) {
            this.ami.disconnect();
            this.isConnected = false;
            logger.info('[AMI] AMI connection closed');
        }
    }
}

module.exports = new AMIService();
