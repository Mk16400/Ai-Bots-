const EventEmitter = require('events');
const amiService = require('./amiService');
const logger = require('../utils/logger');
const path = require('path');
const fs = require('fs').promises;

class EnhancedBotService extends EventEmitter {
    constructor() {
        super();
        this.activeScripts = new Map();
        this.botSessions = new Map();
        this.audioQueue = new Map();
        this.scriptLibrary = new Map();
        this.ttsService = null;
        this.sttService = null;
        
        this.initializeServices();
        this.setupAMIEventHandlers();
    }

    initializeServices() {
        try {
            // Initialize TTS service (Google Cloud TTS or similar)
            this.initializeTTSService();
            
            // Initialize STT service for listening to customer responses
            this.initializeSTTService();
            
            // Load default scripts
            this.loadScriptLibrary();
            
            logger.info('[BOT-SERVICE] Enhanced Bot Service initialized successfully');
        } catch (error) {
            logger.error('[BOT-SERVICE] Failed to initialize Enhanced Bot Service:', error);
        }
    }

    async initializeTTSService() {
        try {
            // This would integrate with your existing TTS service
            // For now, we'll create a mock implementation
            this.ttsService = {
                synthesize: async (text, options = {}) => {
                    logger.info(`[TTS] Synthesizing: "${text}"`);
                    // Return audio buffer or file path
                    return {
                        audioBuffer: Buffer.from('mock-audio-data'),
                        duration: text.length * 100, // Mock duration calculation
                        format: 'wav'
                    };
                }
            };
            logger.info('[BOT-SERVICE] TTS Service initialized');
        } catch (error) {
            logger.error('[BOT-SERVICE] Failed to initialize TTS Service:', error);
        }
    }

    async initializeSTTService() {
        try {
            // This would integrate with your existing STT service
            this.sttService = {
                recognize: async (audioData) => {
                    logger.info('[STT] Processing audio input');
                    // Mock STT response
                    return {
                        transcript: 'yes',
                        confidence: 0.95
                    };
                }
            };
            logger.info('[BOT-SERVICE] STT Service initialized');
        } catch (error) {
            logger.error('[BOT-SERVICE] Failed to initialize STT Service:', error);
        }
    }

    async loadScriptLibrary() {
        try {
            // Load predefined scripts for different scenarios
            const defaultScripts = {
                'welcome': {
                    id: 'welcome',
                    name: 'Welcome Script',
                    steps: [
                        {
                            type: 'speak',
                            text: 'Hello! Thank you for calling. My name is Alex, and I\'ll be assisting you today.',
                            duration: 4000
                        },
                        {
                            type: 'pause',
                            duration: 1000
                        },
                        {
                            type: 'speak',
                            text: 'How can I help you today?',
                            duration: 2000
                        },
                        {
                            type: 'listen',
                            timeout: 10000,
                            expectedResponses: ['inquiry', 'complaint', 'support']
                        }
                    ]
                },
                'sales': {
                    id: 'sales',
                    name: 'Sales Script',
                    steps: [
                        {
                            type: 'speak',
                            text: 'Hello! I\'m calling to tell you about an exciting opportunity to save money on your current services.',
                            duration: 5000
                        },
                        {
                            type: 'pause',
                            duration: 1000
                        },
                        {
                            type: 'speak',
                            text: 'Are you currently satisfied with your current provider?',
                            duration: 3000
                        },
                        {
                            type: 'listen',
                            timeout: 10000,
                            expectedResponses: ['yes', 'no', 'maybe']
                        }
                    ]
                },
                'survey': {
                    id: 'survey',
                    name: 'Survey Script',
                    steps: [
                        {
                            type: 'speak',
                            text: 'Hello! We\'re conducting a brief survey about customer satisfaction. This will only take 2 minutes of your time.',
                            duration: 6000
                        },
                        {
                            type: 'pause',
                            duration: 1000
                        },
                        {
                            type: 'speak',
                            text: 'Would you be willing to participate?',
                            duration: 2000
                        },
                        {
                            type: 'listen',
                            timeout: 8000,
                            expectedResponses: ['yes', 'no']
                        }
                    ]
                }
            };

            for (const [scriptId, script] of Object.entries(defaultScripts)) {
                this.scriptLibrary.set(scriptId, script);
            }

            logger.info(`[BOT-SERVICE] Loaded ${this.scriptLibrary.size} scripts into library`);
        } catch (error) {
            logger.error('[BOT-SERVICE] Failed to load script library:', error);
        }
    }

    setupAMIEventHandlers() {
        // Listen for AMI events related to bot interactions
        amiService.on('bot_script_start', (data) => {
            this.handleBotScriptStart(data);
        });

        amiService.on('start_script_reading', (data) => {
            this.handleStartScriptReading(data);
        });

        amiService.on('call_hangup', (data) => {
            this.handleCallHangup(data);
        });

        amiService.on('channel_bridge', (data) => {
            this.handleChannelBridge(data);
        });

        amiService.on('channel_unbridge', (data) => {
            this.handleChannelUnbridge(data);
        });

        logger.info('[BOT-SERVICE] AMI event handlers configured');
    }

    async handleBotScriptStart(data) {
        try {
            const { botChannel, customerChannel, bridgeEvent } = data;
            
            logger.info(`[BOT-SERVICE] Starting bot script for channels: Bot=${botChannel}, Customer=${customerChannel}`);

            // Create a new bot session
            const sessionId = `bot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const botSession = {
                sessionId,
                botChannel,
                customerChannel,
                startTime: new Date(),
                currentScript: null,
                currentStep: 0,
                status: 'initializing',
                responses: []
            };

            this.botSessions.set(sessionId, botSession);

            // Start with default welcome script
            await this.startScript(sessionId, 'welcome');

        } catch (error) {
            logger.error('[BOT-SERVICE] Error handling bot script start:', error);
        }
    }

    async handleStartScriptReading(data) {
        try {
            const { botChannel, customerChannel } = data;
            
            // Find the bot session for this channel
            const botSession = Array.from(this.botSessions.values())
                .find(session => session.botChannel === botChannel);

            if (botSession) {
                logger.info(`[BOT-SERVICE] Starting script reading for session: ${botSession.sessionId}`);
                await this.executeScript(botSession.sessionId);
            } else {
                logger.warn(`[BOT-SERVICE] No bot session found for channel: ${botChannel}`);
            }

        } catch (error) {
            logger.error('[BOT-SERVICE] Error handling start script reading:', error);
        }
    }

    async startScript(sessionId, scriptId) {
        try {
            const botSession = this.botSessions.get(sessionId);
            const script = this.scriptLibrary.get(scriptId);

            if (!botSession || !script) {
                logger.error(`[BOT-SERVICE] Invalid session or script: ${sessionId}, ${scriptId}`);
                return false;
            }

            logger.info(`[BOT-SERVICE] Starting script "${script.name}" for session: ${sessionId}`);

            botSession.currentScript = script;
            botSession.currentStep = 0;
            botSession.status = 'active';

            this.activeScripts.set(sessionId, {
                script,
                currentStep: 0,
                startTime: new Date()
            });

            // Start executing the script
            await this.executeScript(sessionId);

            return true;
        } catch (error) {
            logger.error('[BOT-SERVICE] Error starting script:', error);
            return false;
        }
    }

    async executeScript(sessionId) {
        try {
            const botSession = this.botSessions.get(sessionId);
            const activeScript = this.activeScripts.get(sessionId);

            if (!botSession || !activeScript) {
                logger.error(`[BOT-SERVICE] Invalid session for script execution: ${sessionId}`);
                return;
            }

            const { script, currentStep } = activeScript;
            const step = script.steps[currentStep];

            if (!step) {
                logger.info(`[BOT-SERVICE] Script completed for session: ${sessionId}`);
                await this.completeScript(sessionId);
                return;
            }

            logger.info(`[BOT-SERVICE] Executing step ${currentStep + 1}/${script.steps.length}: ${step.type}`);

            switch (step.type) {
                case 'speak':
                    await this.executeSpeak(sessionId, step);
                    break;
                case 'listen':
                    await this.executeListen(sessionId, step);
                    break;
                case 'pause':
                    await this.executePause(sessionId, step);
                    break;
                case 'transfer':
                    await this.executeTransfer(sessionId, step);
                    break;
                case 'hangup':
                    await this.executeHangup(sessionId, step);
                    break;
                default:
                    logger.warn(`[BOT-SERVICE] Unknown step type: ${step.type}`);
                    await this.nextStep(sessionId);
            }

        } catch (error) {
            logger.error('[BOT-SERVICE] Error executing script:', error);
        }
    }

    async executeSpeak(sessionId, step) {
        try {
            const botSession = this.botSessions.get(sessionId);
            const { text, duration } = step;

            logger.info(`[BOT-SERVICE] Speaking: "${text}"`);

            // Generate TTS audio
            const audioData = await this.ttsService.synthesize(text, {
                voice: 'en-US-Standard-A',
                speakingRate: 1.0,
                pitch: 0.0
            });

            // Play audio through AMI
            await this.playAudioToChannel(botSession.customerChannel, audioData);

            // Wait for the duration or use TTS duration
            const waitTime = duration || audioData.duration || 3000;
            setTimeout(() => {
                this.nextStep(sessionId);
            }, waitTime);

        } catch (error) {
            logger.error('[BOT-SERVICE] Error executing speak step:', error);
            await this.nextStep(sessionId);
        }
    }

    async executeListen(sessionId, step) {
        try {
            const botSession = this.botSessions.get(sessionId);
            const { timeout, expectedResponses } = step;

            logger.info(`[BOT-SERVICE] Listening for customer response (timeout: ${timeout}ms)`);

            // Start listening for audio input
            const listenPromise = this.startListening(botSession.customerChannel, timeout);

            // Set timeout for listening
            const timeoutPromise = new Promise((resolve) => {
                setTimeout(() => {
                    resolve({ transcript: null, timedOut: true });
                }, timeout || 10000);
            });

            // Wait for either response or timeout
            const result = await Promise.race([listenPromise, timeoutPromise]);

            if (result.timedOut) {
                logger.info(`[BOT-SERVICE] Listen step timed out for session: ${sessionId}`);
                // Handle timeout - maybe repeat question or move to next step
                await this.handleListenTimeout(sessionId, step);
            } else {
                logger.info(`[BOT-SERVICE] Customer response: "${result.transcript}"`);
                botSession.responses.push({
                    step: this.activeScripts.get(sessionId).currentStep,
                    transcript: result.transcript,
                    confidence: result.confidence,
                    timestamp: new Date()
                });

                // Process the response and determine next action
                await this.processCustomerResponse(sessionId, result, expectedResponses);
            }

        } catch (error) {
            logger.error('[BOT-SERVICE] Error executing listen step:', error);
            await this.nextStep(sessionId);
        }
    }

    async executePause(sessionId, step) {
        try {
            const { duration } = step;
            logger.info(`[BOT-SERVICE] Pausing for ${duration}ms`);

            setTimeout(() => {
                this.nextStep(sessionId);
            }, duration || 1000);

        } catch (error) {
            logger.error('[BOT-SERVICE] Error executing pause step:', error);
            await this.nextStep(sessionId);
        }
    }

    async executeTransfer(sessionId, step) {
        try {
            const botSession = this.botSessions.get(sessionId);
            const { destination, reason } = step;

            logger.info(`[BOT-SERVICE] Transferring call to: ${destination}`);

            // Use AMI to transfer the call
            await amiService.ami.action({
                action: 'Redirect',
                channel: botSession.customerChannel,
                context: 'transfer',
                exten: destination,
                priority: 1
            });

            // Complete the bot session
            await this.completeScript(sessionId);

        } catch (error) {
            logger.error('[BOT-SERVICE] Error executing transfer step:', error);
            await this.nextStep(sessionId);
        }
    }

    async executeHangup(sessionId, step) {
        try {
            const botSession = this.botSessions.get(sessionId);
            const { reason } = step;

            logger.info(`[BOT-SERVICE] Hanging up call. Reason: ${reason || 'Script completed'}`);

            // Hang up the call
            await amiService.hangupChannel(botSession.customerChannel);

            // Complete the bot session
            await this.completeScript(sessionId);

        } catch (error) {
            logger.error('[BOT-SERVICE] Error executing hangup step:', error);
        }
    }

    async startListening(channel, timeout) {
        try {
            // This would integrate with your STT service to listen to the channel
            // For now, we'll simulate listening
            return new Promise((resolve) => {
                setTimeout(() => {
                    // Mock customer response
                    const mockResponses = ['yes', 'no', 'maybe', 'hello', 'not interested'];
                    const randomResponse = mockResponses[Math.floor(Math.random() * mockResponses.length)];
                    
                    resolve({
                        transcript: randomResponse,
                        confidence: 0.8 + Math.random() * 0.2
                    });
                }, Math.random() * (timeout / 2) + 1000); // Random response time
            });
        } catch (error) {
            logger.error('[BOT-SERVICE] Error starting listening:', error);
            return { transcript: null, error: error.message };
        }
    }

    async processCustomerResponse(sessionId, response, expectedResponses) {
        try {
            const { transcript, confidence } = response;
            
            if (confidence < 0.5) {
                logger.warn(`[BOT-SERVICE] Low confidence response: ${transcript} (${confidence})`);
                // Maybe ask customer to repeat
                await this.handleLowConfidenceResponse(sessionId);
                return;
            }

            // Check if response matches expected responses
            if (expectedResponses && expectedResponses.length > 0) {
                const matchedResponse = expectedResponses.find(expected => 
                    transcript.toLowerCase().includes(expected.toLowerCase())
                );

                if (matchedResponse) {
                    logger.info(`[BOT-SERVICE] Response matched: ${matchedResponse}`);
                    await this.handleMatchedResponse(sessionId, matchedResponse);
                } else {
                    logger.info(`[BOT-SERVICE] Response didn't match expected: ${transcript}`);
                    await this.handleUnexpectedResponse(sessionId, transcript);
                }
            } else {
                // No specific expected responses, continue to next step
                await this.nextStep(sessionId);
            }

        } catch (error) {
            logger.error('[BOT-SERVICE] Error processing customer response:', error);
            await this.nextStep(sessionId);
        }
    }

    async handleMatchedResponse(sessionId, matchedResponse) {
        // Handle different response types
        switch (matchedResponse.toLowerCase()) {
            case 'yes':
                // Continue with positive flow
                await this.nextStep(sessionId);
                break;
            case 'no':
                // Handle negative response - maybe transfer or end call
                await this.handleNegativeResponse(sessionId);
                break;
            case 'maybe':
                // Handle uncertain response
                await this.handleUncertainResponse(sessionId);
                break;
            default:
                await this.nextStep(sessionId);
        }
    }

    async handleNegativeResponse(sessionId) {
        logger.info(`[BOT-SERVICE] Handling negative response for session: ${sessionId}`);
        // Could transfer to human agent or end call politely
        await this.nextStep(sessionId);
    }

    async handleUncertainResponse(sessionId) {
        logger.info(`[BOT-SERVICE] Handling uncertain response for session: ${sessionId}`);
        // Could provide more information or ask clarifying questions
        await this.nextStep(sessionId);
    }

    async handleUnexpectedResponse(sessionId, transcript) {
        logger.info(`[BOT-SERVICE] Handling unexpected response: ${transcript}`);
        // Could ask for clarification or continue with script
        await this.nextStep(sessionId);
    }

    async handleLowConfidenceResponse(sessionId) {
        logger.info(`[BOT-SERVICE] Handling low confidence response`);
        // Could ask customer to repeat or speak more clearly
        await this.nextStep(sessionId);
    }

    async handleListenTimeout(sessionId, step) {
        logger.info(`[BOT-SERVICE] Handling listen timeout for session: ${sessionId}`);
        // Could repeat the question or move to next step
        await this.nextStep(sessionId);
    }

    async nextStep(sessionId) {
        try {
            const activeScript = this.activeScripts.get(sessionId);
            if (activeScript) {
                activeScript.currentStep++;
                this.activeScripts.set(sessionId, activeScript);

                // Continue executing the script
                setTimeout(() => {
                    this.executeScript(sessionId);
                }, 500); // Small delay between steps
            }
        } catch (error) {
            logger.error('[BOT-SERVICE] Error moving to next step:', error);
        }
    }

    async playAudioToChannel(channel, audioData) {
        try {
            // This would integrate with AMI to play audio to the channel
            // For now, we'll use the AMI service playback function
            logger.info(`[BOT-SERVICE] Playing audio to channel: ${channel}`);
            
            // Save audio data to temporary file and play
            const tempAudioFile = `temp_audio_${Date.now()}`;
            await amiService.playAudioToChannel(channel, tempAudioFile);
            
            return true;
        } catch (error) {
            logger.error('[BOT-SERVICE] Error playing audio to channel:', error);
            return false;
        }
    }

    async completeScript(sessionId) {
        try {
            const botSession = this.botSessions.get(sessionId);
            if (botSession) {
                botSession.status = 'completed';
                botSession.endTime = new Date();
                botSession.duration = botSession.endTime - botSession.startTime;

                logger.info(`[BOT-SERVICE] Script completed for session: ${sessionId} (Duration: ${botSession.duration}ms)`);

                // Emit completion event
                this.emit('script_completed', {
                    sessionId,
                    botSession,
                    responses: botSession.responses
                });

                // Clean up
                this.activeScripts.delete(sessionId);
                
                // Keep session data for a while for reporting
                setTimeout(() => {
                    this.botSessions.delete(sessionId);
                }, 300000); // Keep for 5 minutes
            }
        } catch (error) {
            logger.error('[BOT-SERVICE] Error completing script:', error);
        }
    }

    async handleCallHangup(data) {
        try {
            const { channel } = data;
            
            // Find any bot sessions related to this channel
            const relatedSessions = Array.from(this.botSessions.entries())
                .filter(([_, session]) => 
                    session.botChannel === channel || session.customerChannel === channel
                );

            for (const [sessionId, session] of relatedSessions) {
                logger.info(`[BOT-SERVICE] Call hangup detected for session: ${sessionId}`);
                session.status = 'hangup';
                session.endTime = new Date();
                
                // Clean up active scripts
                this.activeScripts.delete(sessionId);
                
                this.emit('session_hangup', { sessionId, session });
            }
        } catch (error) {
            logger.error('[BOT-SERVICE] Error handling call hangup:', error);
        }
    }

    async handleChannelBridge(data) {
        logger.info(`[BOT-SERVICE] Channel bridge detected:`, data);
        // Additional logic for when channels are bridged
    }

    async handleChannelUnbridge(data) {
        logger.info(`[BOT-SERVICE] Channel unbridge detected:`, data);
        // Additional logic for when channels are unbridged
    }

    // Public API methods
    async createCustomScript(scriptData) {
        try {
            const { id, name, steps } = scriptData;
            const script = { id, name, steps };
            
            this.scriptLibrary.set(id, script);
            logger.info(`[BOT-SERVICE] Custom script created: ${name}`);
            
            return { success: true, scriptId: id };
        } catch (error) {
            logger.error('[BOT-SERVICE] Error creating custom script:', error);
            return { success: false, error: error.message };
        }
    }

    getActiveScripts() {
        return Array.from(this.activeScripts.entries()).map(([sessionId, data]) => ({
            sessionId,
            scriptName: data.script.name,
            currentStep: data.currentStep,
            totalSteps: data.script.steps.length,
            startTime: data.startTime
        }));
    }

    getBotSessions() {
        return Array.from(this.botSessions.entries()).map(([sessionId, session]) => ({
            sessionId,
            botChannel: session.botChannel,
            customerChannel: session.customerChannel,
            status: session.status,
            currentScript: session.currentScript?.name,
            startTime: session.startTime,
            responses: session.responses.length
        }));
    }

    getScriptLibrary() {
        return Array.from(this.scriptLibrary.entries()).map(([id, script]) => ({
            id,
            name: script.name,
            steps: script.steps.length
        }));
    }

    async forceCompleteScript(sessionId) {
        try {
            const botSession = this.botSessions.get(sessionId);
            if (botSession) {
                logger.info(`[BOT-SERVICE] Force completing script for session: ${sessionId}`);
                await this.completeScript(sessionId);
                return { success: true };
            } else {
                return { success: false, error: 'Session not found' };
            }
        } catch (error) {
            logger.error('[BOT-SERVICE] Error force completing script:', error);
            return { success: false, error: error.message };
        }
    }
}

module.exports = new EnhancedBotService();
