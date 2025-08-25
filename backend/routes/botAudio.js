const express = require('express');
const router = express.Router();
const vicidialBotAudioService = require('../services/vicidialBotAudioService');
const botService = require('../services/botService');
const ttsService = require('../services/ttsService');
const botAssignmentService = require('../services/botAssignmentService');
const logger = require('../utils/logger');

/**
 * @route POST /api/bot-audio/test
 * @description Test bot audio playback directly
 */
router.post('/test', async (req, res) => {
    try {
        const { agentId, message, voiceConfig } = req.body;
        
        if (!agentId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Agent ID is required' 
            });
        }
        
        const testMessage = message || 'This is a test of the bot audio system. Can you hear this message clearly?';
        
        // Generate audio for test message
        const audio = await ttsService.synthesizeSpeech(testMessage, {
            voice: 'en-US-Standard-A',
            speakingRate: 0.9,
            pitch: 0.0,
            volumeGainDb: 3.0,
            includeAudioContent: true,
            ...voiceConfig
        });
        
        logger.info(`[BOT-AUDIO-API] Generated test audio for agent ${agentId}`);
        
        // Simulate a call session for testing
        const testSession = {
            agentId: agentId,
            agentChannel: `SIP/${agentId}`,
            customerChannel: `SIP/customer-${Date.now()}`,
            testMode: true
        };
        
        // Inject audio directly
        const result = await vicidialBotAudioService.injectAudioToCall(testSession, audio.filePath);
        
        return res.json({
            success: true,
            message: `Test audio played to agent ${agentId}`,
            method: result.method || 'direct',
            audioFile: audio.filePath
        });
    } catch (error) {
        logger.error('[BOT-AUDIO-API] Test audio failed:', error);
        return res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

/**
 * @route POST /api/bot-audio/simulate-call
 * @description Simulate a call to test bot audio integration
 */
router.post('/simulate-call', async (req, res) => {
    try {
        const { agentId, botId, customerPhone } = req.body;
        
        if (!agentId || !botId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Agent ID and Bot ID are required' 
            });
        }
        
        // Get bot information
        const bot = await botService.getBot(botId);
        if (!bot) {
            return res.status(404).json({ 
                success: false, 
                error: `Bot ${botId} not found` 
            });
        }
        
        // Simulate a bridge event
        const simulatedSession = {
            agentId: agentId,
            agentChannel: `SIP/${agentId}`,
            customerChannel: `SIP/customer-${customerPhone || Date.now()}`,
            assignment: {
                botId: botId,
                agentId: agentId,
                campaign: '001'
            },
            simulationId: `sim_${Date.now()}`
        };
        
        logger.info(`[BOT-AUDIO-API] Starting simulated call for agent ${agentId} with bot ${botId}`);
        
        // Register this bot-agent pairing
        vicidialBotAudioService.registerBotAgent(agentId, simulatedSession.agentChannel, simulatedSession.assignment);
        
        // Start the bot interaction with simulated bridge event
        const bridgeEvent = {
            event: 'Bridge',
            channel1: simulatedSession.agentChannel,
            channel2: simulatedSession.customerChannel,
            uniqueid1: `agent_${agentId}_${Date.now()}`,
            uniqueid2: `customer_${Date.now()}`
        };
        
        // Asynchronously start bot interaction
        vicidialBotAudioService.startBotInteraction(simulatedSession, bridgeEvent);
        
        return res.json({
            success: true,
            message: `Simulated call started for agent ${agentId} with bot ${botId}`,
            simulationId: simulatedSession.simulationId,
            note: 'Bot script execution has been started asynchronously'
        });
    } catch (error) {
        logger.error('[BOT-AUDIO-API] Call simulation failed:', error);
        return res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

/**
 * @route POST /api/bot-audio/play-message
 * @description Play a specific message to an agent
 */
router.post('/play-message', async (req, res) => {
    try {
        const { agentId, message, voiceConfig } = req.body;
        
        if (!agentId || !message) {
            return res.status(400).json({ 
                success: false, 
                error: 'Agent ID and message are required' 
            });
        }
        
        // Check if agent has an active assignment
        const assignment = botAssignmentService.getAssignmentByAgentId(agentId);
        if (!assignment) {
            return res.status(404).json({ 
                success: false, 
                error: `No bot assignment found for agent ${agentId}` 
            });
        }
        
        // Generate audio for the message
        const audio = await ttsService.synthesizeSpeech(message, {
            voice: 'en-US-Standard-A',
            speakingRate: 0.9,
            pitch: 0.0,
            volumeGainDb: 3.0,
            includeAudioContent: true,
            ...voiceConfig
        });
        
        logger.info(`[BOT-AUDIO-API] Generated audio for agent ${agentId}: "${message.substring(0, 50)}..."`);
        
        // Create session for audio playback
        const session = {
            agentId: agentId,
            agentChannel: `SIP/${agentId}`,
            customerChannel: `SIP/customer-${Date.now()}`,
            assignment: assignment
        };
        
        // Inject audio directly
        const result = await vicidialBotAudioService.injectAudioToCall(session, audio.filePath);
        
        return res.json({
            success: true,
            message: `Audio message played to agent ${agentId}`,
            method: result.method || 'direct',
            audioFile: audio.filePath
        });
    } catch (error) {
        logger.error('[BOT-AUDIO-API] Play message failed:', error);
        return res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

/**
 * @route POST /api/bot-audio/run-script
 * @description Run a specific script for an agent
 */
router.post('/run-script', async (req, res) => {
    try {
        const { agentId, script, botId } = req.body;
        
        if (!agentId || (!script && !botId)) {
            return res.status(400).json({ 
                success: false, 
                error: 'Agent ID and either script or botId are required' 
            });
        }
        
        let scriptText = script;
        
        // If botId is provided but not script, get script from the bot
        if (botId && !script) {
            const bot = await botService.getBot(botId);
            if (!bot || !bot.script) {
                return res.status(404).json({ 
                    success: false, 
                    error: `Bot ${botId} not found or has no script` 
                });
            }
            scriptText = bot.script;
        }
        
        // Check if agent has an active assignment
        const assignment = botAssignmentService.getAssignmentByAgentId(agentId);
        if (!assignment) {
            return res.status(404).json({ 
                success: false, 
                error: `No bot assignment found for agent ${agentId}` 
            });
        }
        
        // Create session for script execution
        const session = {
            agentId: agentId,
            agentChannel: `SIP/${agentId}`,
            customerChannel: `SIP/customer-${Date.now()}`,
            assignment: assignment,
            scriptRunId: `script_${Date.now()}`
        };
        
        logger.info(`[BOT-AUDIO-API] Starting script execution for agent ${agentId}`);
        
        // Parse and execute script asynchronously
        const scriptSteps = vicidialBotAudioService.parseScript(scriptText);
        
        // Start executing script in background
        setTimeout(async () => {
            try {
                for (let i = 0; i < scriptSteps.length; i++) {
                    const step = scriptSteps[i];
                    await vicidialBotAudioService.executeScriptStep(session.scriptRunId, step, i);
                    
                    // Add delay between steps
                    if (i < scriptSteps.length - 1) {
                        await new Promise(resolve => setTimeout(resolve, 1000)); // 1 second between steps
                    }
                }
                logger.info(`[BOT-AUDIO-API] Script execution completed for agent ${agentId}`);
            } catch (execError) {
                logger.error(`[BOT-AUDIO-API] Script execution failed:`, execError);
            }
        }, 100);
        
        return res.json({
            success: true,
            message: `Script execution started for agent ${agentId}`,
            scriptRunId: session.scriptRunId,
            scriptStepCount: scriptSteps.length,
            note: 'Script execution has been started asynchronously'
        });
    } catch (error) {
        logger.error('[BOT-AUDIO-API] Run script failed:', error);
        return res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

/**
 * @route GET /api/bot-audio/status
 * @description Get the status of the bot audio service
 */
router.get('/status', async (req, res) => {
    try {
        // Check if AMI connection is established
        const amiConnected = vicidialBotAudioService.ami && vicidialBotAudioService.ami.isConnected;
        
        // Check active call sessions
        const activeSessions = Array.from(vicidialBotAudioService.activeCallSessions.entries()).map(([id, session]) => ({
            sessionId: id,
            agentId: session.agentId,
            startTime: session.startTime,
            status: session.status
        }));
        
        // Check registered bot agents
        const registeredAgents = Array.from(vicidialBotAudioService.botChannels.entries()).map(([agentId, info]) => ({
            agentId,
            channel: info.channel,
            registeredAt: info.registeredAt,
            isActive: info.isActive
        }));
        
        return res.json({
            success: true,
            status: {
                amiConnected,
                activeSessions,
                registeredAgents,
                activeSessionCount: activeSessions.length,
                registeredAgentCount: registeredAgents.length
            }
        });
    } catch (error) {
        logger.error('[BOT-AUDIO-API] Status check failed:', error);
        return res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

module.exports = router;
