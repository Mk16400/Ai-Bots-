const AsteriskManager = require('asterisk-manager');
const logger = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

/**
 * Enhanced Vicidial Bot Audio Service
 * Integrates bot audio directly into Vicidial call flow
 */
class VicidialBotAudioService {
    constructor() {
        this.ami = null;
        this.activeCallSessions = new Map(); // callId -> session data
        this.audioDirectory = path.join(__dirname, '../audio_output');
        // Use Windows-compatible paths
        this.soundsDirectory = process.platform === 'win32' ? 
            path.join(__dirname, '../asterisk_sounds/') : 
            '/var/lib/asterisk/sounds/custom/';
        this.botChannels = new Map(); // agentId -> channel info
        
        this.initializeAMI();
        this.initializeAudioDirectories();
    }

    async initializeAMI() {
        try {
            this.ami = new AsteriskManager(
                5038, // Port
                '138.201.82.40', // Host
                'admin', // Username
                '1234', // Password
                true // Reconnect option
            );

            this.ami.keepConnected();
            
            this.ami.on('connect', () => {
                logger.info('[VICIDIAL-BOT-AUDIO] ✅ Connected to Asterisk AMI for bot audio');
            });

            this.ami.on('managerevent', (evt) => {
                this.handleAMIEvent(evt);
            });

            this.ami.on('error', (error) => {
                logger.error('[VICIDIAL-BOT-AUDIO] AMI connection error:', error);
            });

        } catch (error) {
            logger.error('[VICIDIAL-BOT-AUDIO] Failed to initialize AMI:', error);
        }
    }

    async initializeAudioDirectories() {
        try {
            // Create local audio directory
            await fs.mkdir(this.audioDirectory, { recursive: true });
            
            // Try to create custom sounds directory (platform-specific)
            try {
                if (process.platform === 'win32') {
                    await fs.mkdir(this.soundsDirectory, { recursive: true });
                } else {
                    await execAsync(`mkdir -p ${this.soundsDirectory}`);
                }
                logger.info('[VICIDIAL-BOT-AUDIO] Custom sounds directory ready');
            } catch (error) {
                logger.warn('[VICIDIAL-BOT-AUDIO] Could not create custom sounds directory:', error.message);
            }
        } catch (error) {
            logger.error('[VICIDIAL-BOT-AUDIO] Failed to initialize directories:', error);
        }
    }

    handleAMIEvent(evt) {
        switch (evt.event) {
            case 'Bridge':
                this.handleBridgeEvent(evt);
                break;
            case 'Dial':
                this.handleDialEvent(evt);
                break;
            case 'AgentConnect':
                this.handleAgentConnectEvent(evt);
                break;
            case 'Hangup':
                this.handleHangupEvent(evt);
                break;
        }
    }

    handleBridgeEvent(evt) {
        // When a bridge is established, check if it's a bot-assigned agent
        logger.info(`[VICIDIAL-BOT-AUDIO] Bridge event - Channel1: ${evt.channel1}, Channel2: ${evt.channel2}`);
        
        // Check if either channel belongs to a bot-assigned agent
        const botSession = this.findBotSessionByChannel(evt.channel1, evt.channel2);
        if (botSession) {
            this.startBotInteraction(botSession, evt);
        }
    }

    handleDialEvent(evt) {
        // Track dialing events for bot agents
        if (this.isAgentChannel(evt.channel)) {
            logger.info(`[VICIDIAL-BOT-AUDIO] Agent dial detected - Channel: ${evt.channel}`);
        }
    }

    handleAgentConnectEvent(evt) {
        // Vicidial-specific agent connect event
        logger.info(`[VICIDIAL-BOT-AUDIO] Agent connect - Agent: ${evt.agent}, Channel: ${evt.channel}`);
        
        // Check if this agent has a bot assigned
        const botAssignmentService = require('./botAssignmentService');
        const assignment = botAssignmentService.getAssignmentByAgentId(evt.agent);
        
        if (assignment) {
            this.registerBotAgent(evt.agent, evt.channel, assignment);
        }
    }

    handleHangupEvent(evt) {
        // Clean up sessions on hangup
        const sessionKey = Array.from(this.activeCallSessions.keys())
            .find(key => {
                const session = this.activeCallSessions.get(key);
                return session.agentChannel === evt.channel || session.customerChannel === evt.channel;
            });
        
        if (sessionKey) {
            logger.info(`[VICIDIAL-BOT-AUDIO] Cleaning up bot session for hangup: ${evt.channel}`);
            this.activeCallSessions.delete(sessionKey);
        }
    }

    registerBotAgent(agentId, channel, assignment) {
        this.botChannels.set(agentId, {
            channel: channel,
            assignment: assignment,
            registeredAt: new Date(),
            isActive: true
        });
        
        logger.info(`[VICIDIAL-BOT-AUDIO] Bot agent registered - Agent: ${agentId}, Channel: ${channel}`);
    }

    findBotSessionByChannel(channel1, channel2) {
        // Check if either channel belongs to a bot-assigned agent
        for (const [agentId, botInfo] of this.botChannels.entries()) {
            if (botInfo.channel === channel1 || botInfo.channel === channel2) {
                return {
                    agentId: agentId,
                    agentChannel: botInfo.channel,
                    customerChannel: botInfo.channel === channel1 ? channel2 : channel1,
                    assignment: botInfo.assignment
                };
            }
        }
        return null;
    }

    isAgentChannel(channel) {
        // Check if channel belongs to any bot agent
        return Array.from(this.botChannels.values()).some(bot => bot.channel === channel);
    }

    async startBotInteraction(botSession, bridgeEvent) {
        try {
            logger.info(`[VICIDIAL-BOT-AUDIO] 🤖 Starting bot interaction for Agent ${botSession.agentId}`);
            
            const sessionId = `${botSession.agentId}_${Date.now()}`;
            this.activeCallSessions.set(sessionId, {
                ...botSession,
                bridgeEvent: bridgeEvent,
                startTime: new Date(),
                status: 'active'
            });

            // Get the bot and its script
            const botService = require('./botService');
            const bot = await botService.getBot(botSession.assignment.botId);
            
            if (!bot || !bot.script) {
                throw new Error(`Bot ${botSession.assignment.botId} not found or has no script`);
            }

            // Start executing the bot script
            await this.executeBotScript(sessionId, bot);

        } catch (error) {
            logger.error('[VICIDIAL-BOT-AUDIO] Failed to start bot interaction:', error);
        }
    }

    async executeBotScript(sessionId, bot) {
        try {
            const session = this.activeCallSessions.get(sessionId);
            if (!session) {
                throw new Error(`Session ${sessionId} not found`);
            }

            logger.info(`[VICIDIAL-BOT-AUDIO] 📜 Executing bot script for session ${sessionId}`);

            // Parse and execute the script
            const script = this.parseScript(bot.script);
            
            for (let i = 0; i < script.length; i++) {
                const step = script[i];
                
                // Check if session is still active
                if (!this.activeCallSessions.has(sessionId)) {
                    logger.info(`[VICIDIAL-BOT-AUDIO] Session ${sessionId} ended, stopping script execution`);
                    break;
                }

                await this.executeScriptStep(sessionId, step, i);
                
                // Add delay between steps
                if (i < script.length - 1) {
                    await this.delay(1000); // 1 second between steps
                }
            }

        } catch (error) {
            logger.error(`[VICIDIAL-BOT-AUDIO] Script execution failed for session ${sessionId}:`, error);
        }
    }

    parseScript(scriptText) {
        // Parse script into executable steps
        const lines = scriptText.split('\n').filter(line => line.trim());
        const steps = [];
        
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('SAY:')) {
                steps.push({
                    type: 'speak',
                    text: trimmed.substring(4).trim()
                });
            } else if (trimmed.startsWith('PAUSE:')) {
                const duration = parseInt(trimmed.substring(6).trim()) || 2000;
                steps.push({
                    type: 'pause',
                    duration: duration
                });
            } else if (trimmed.startsWith('LISTEN:')) {
                const timeout = parseInt(trimmed.substring(7).trim()) || 5000;
                steps.push({
                    type: 'listen',
                    timeout: timeout
                });
            } else {
                // Default to speak
                steps.push({
                    type: 'speak',
                    text: trimmed
                });
            }
        }
        
        return steps;
    }

    async executeScriptStep(sessionId, step, stepIndex) {
        try {
            const session = this.activeCallSessions.get(sessionId);
            if (!session) return;

            logger.info(`[VICIDIAL-BOT-AUDIO] Step ${stepIndex + 1}: ${step.type} - "${step.text || step.duration}"`);

            switch (step.type) {
                case 'speak':
                    await this.playBotSpeech(session, step.text);
                    break;
                    
                case 'pause':
                    await this.delay(step.duration || 2000);
                    break;
                    
                case 'listen':
                    await this.listenForResponse(session, step.timeout || 5000);
                    break;
            }

        } catch (error) {
            logger.error(`[VICIDIAL-BOT-AUDIO] Step execution failed:`, error);
        }
    }

    async playBotSpeech(session, text) {
        try {
            logger.info(`[VICIDIAL-BOT-AUDIO] 🔊 Playing bot speech: "${text}"`);

            // Generate TTS audio
            const ttsService = require('./ttsService');
            const audioResult = await ttsService.synthesizeSpeech(text, {
                voice: 'en-US-Standard-A',
                audioEncoding: 'LINEAR16', // WAV format for Asterisk
                speakingRate: 0.9,
                pitch: 0.0,
                volumeGainDb: 3.0 // Boost volume for phone calls
            });

            if (!audioResult || !audioResult.filePath) {
                throw new Error('TTS synthesis failed');
            }

            // Convert audio to Asterisk-compatible format
            const asteriskAudioPath = await this.prepareAsteriskAudio(audioResult.filePath);
            
            // Play audio via multiple methods
            await this.injectAudioToCall(session, asteriskAudioPath);

        } catch (error) {
            logger.error('[VICIDIAL-BOT-AUDIO] Failed to play bot speech:', error);
            throw error;
        }
    }

    async prepareAsteriskAudio(sourceAudioPath) {
        try {
            const fileName = `bot_audio_${Date.now()}`;
            const wavPath = path.join(this.audioDirectory, `${fileName}.wav`);
            const gsmPath = path.join(this.audioDirectory, `${fileName}.gsm`);

            // Convert to WAV format suitable for Asterisk (8kHz, 16-bit, mono)
            await execAsync(`ffmpeg -i "${sourceAudioPath}" -ar 8000 -ac 1 -f wav "${wavPath}" -y`);
            
            // Also create GSM format as backup
            await execAsync(`ffmpeg -i "${sourceAudioPath}" -ar 8000 -ac 1 -f gsm "${gsmPath}" -y`);
            
            // Try to copy to Asterisk sounds directory
            try {
                await execAsync(`cp "${wavPath}" "${this.soundsDirectory}${fileName}.wav"`);
                await execAsync(`cp "${gsmPath}" "${this.soundsDirectory}${fileName}.gsm"`);
                logger.info(`[VICIDIAL-BOT-AUDIO] Audio copied to Asterisk sounds directory`);
                return fileName; // Return just the filename for Asterisk
            } catch (copyError) {
                logger.warn('[VICIDIAL-BOT-AUDIO] Could not copy to sounds directory, using local path');
                return wavPath; // Return full path
            }

        } catch (error) {
            logger.error('[VICIDIAL-BOT-AUDIO] Audio preparation failed:', error);
            throw error;
        }
    }

    async injectAudioToCall(session, audioPath) {
        try {
            const methods = [
                () => this.playViaChannelPlayback(session, audioPath),
                () => this.playViaChannelStreamFile(session, audioPath),
                () => this.playViaOriginate(session, audioPath),
                () => this.playViaMixMonitor(session, audioPath)
            ];

            const methodNames = ['ChannelPlayback', 'StreamFile', 'Originate', 'MixMonitor'];

            for (let i = 0; i < methods.length; i++) {
                try {
                    logger.info(`[VICIDIAL-BOT-AUDIO] Attempting method ${i + 1}: ${methodNames[i]}`);
                    const result = await methods[i]();
                    
                    if (result.success) {
                        logger.info(`[VICIDIAL-BOT-AUDIO] ✅ Audio injection successful via ${methodNames[i]}`);
                        return result;
                    }
                } catch (methodError) {
                    logger.warn(`[VICIDIAL-BOT-AUDIO] Method ${methodNames[i]} failed:`, methodError.message);
                }
            }

            throw new Error('All audio injection methods failed');

        } catch (error) {
            logger.error('[VICIDIAL-BOT-AUDIO] Audio injection failed:', error);
            throw error;
        }
    }

    async playViaChannelPlayback(session, audioPath) {
        return new Promise((resolve) => {
            const actionId = `playback_${Date.now()}`;
            
            this.ami.action({
                Action: 'Playback',
                Channel: session.customerChannel,
                Application: 'Playback',
                Data: audioPath.replace('.wav', '').replace('.gsm', ''),
                ActionID: actionId
            }, (error, response) => {
                if (error) {
                    resolve({ success: false, error: error.message });
                } else {
                    resolve({ success: true, response: response });
                }
            });
        });
    }

    async playViaChannelStreamFile(session, audioPath) {
        return new Promise((resolve) => {
            const actionId = `streamfile_${Date.now()}`;
            
            this.ami.action({
                Action: 'Command',
                Command: `channel originate Local/s@default application StreamFile ${audioPath.replace('.wav', '').replace('.gsm', '')}`,
                ActionID: actionId
            }, (error, response) => {
                if (error) {
                    resolve({ success: false, error: error.message });
                } else {
                    resolve({ success: true, response: response });
                }
            });
        });
    }

    async playViaOriginate(session, audioPath) {
        return new Promise((resolve) => {
            const actionId = `originate_${Date.now()}`;
            
            this.ami.action({
                Action: 'Originate',
                Channel: 'Local/s@default',
                Application: 'Playback',
                Data: audioPath.replace('.wav', '').replace('.gsm', ''),
                Timeout: 30000,
                ActionID: actionId
            }, (error, response) => {
                if (error) {
                    resolve({ success: false, error: error.message });
                } else {
                    resolve({ success: true, response: response });
                }
            });
        });
    }

    async playViaMixMonitor(session, audioPath) {
        return new Promise((resolve) => {
            const actionId = `mixmonitor_${Date.now()}`;
            
            // This method plays audio by injecting it into the bridge
            this.ami.action({
                Action: 'Command',
                Command: `core show channels concise | grep ${session.customerChannel}`,
                ActionID: actionId
            }, async (error, response) => {
                if (error) {
                    resolve({ success: false, error: error.message });
                } else {
                    // Execute playback on the found channel
                    try {
                        await execAsync(`asterisk -rx "channel originate Local/s@default application Playback ${audioPath.replace('.wav', '').replace('.gsm', '')}"`);
                        resolve({ success: true, method: 'CLI' });
                    } catch (cliError) {
                        resolve({ success: false, error: cliError.message });
                    }
                }
            });
        });
    }

    async listenForResponse(session, timeout) {
        // TODO: Implement STT integration for customer responses
        logger.info(`[VICIDIAL-BOT-AUDIO] 👂 Listening for customer response (${timeout}ms timeout)`);
        await this.delay(timeout);
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async cleanup() {
        try {
            if (this.ami) {
                this.ami.disconnect();
            }
            this.activeCallSessions.clear();
            this.botChannels.clear();
            logger.info('[VICIDIAL-BOT-AUDIO] Service cleanup completed');
        } catch (error) {
            logger.error('[VICIDIAL-BOT-AUDIO] Cleanup failed:', error);
        }
    }
}

module.exports = new VicidialBotAudioService();
