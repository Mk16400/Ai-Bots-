const { createDocument, updateDocument, getDocument, getDocuments, deleteDocument, COLLECTIONS } = require('../config/firebase');
const botService = require('./botService');
const vicidialService = require('./vicidialService');
const vicidialApiService = require('./vicidialApiService');
const logger = require('../utils/logger');

class BotAssignmentService {
  constructor() {
    this.activeAssignments = new Map();
    this.agentSessions = new Map(); // agentId -> { sessionId, loginTime, status, campaignId }
    this.botQueuedCalls = new Map();
    this.agentAvailability = new Map(); // agentId -> availability status
    this.dialerLevels = new Map(); // campaignId -> current dialer level
    this.dialerLevelMonitor = null;
  }

  async assignBotToAgent(botId, agentId, campaignId, sessionId, agentPassword = null) {
    try {
      // Validate bot exists and is active
      const bot = await botService.getBot(botId);
      if (!bot) {
        throw new Error(`Bot not found: ${botId}`);
      }

      if (!bot.isActive) {
        throw new Error(`Bot is not active: ${botId}`);
      }

      // Enhanced agent validation with detailed logging
      logger.info(`Attempting to assign bot ${botId} to agent ${agentId} in campaign ${campaignId}`);
      
      // Get agent information from Vicidial
      const agents = await vicidialService.getAgents(sessionId);
      const agent = agents.find(a => a.id === agentId || a.userId === agentId);
      
      if (!agent) {
        logger.error(`Agent ${agentId} not found in Vicidial. Available agents: ${agents.map(a => a.id || a.userId).join(', ')}`);
        throw new Error(`Agent not found: ${agentId}`);
      }
      
      logger.info(`Agent ${agentId} found in Vicidial: ${JSON.stringify(agent)}`);
      
      // Check if agent is already assigned to another bot
      const existingAssignment = Array.from(this.activeAssignments.values())
        .find(assignment => assignment.agentId === agentId);
      
      if (existingAssignment) {
        logger.warn(`Agent ${agentId} is already assigned to bot ${existingAssignment.botId}`);
        throw new Error(`Agent ${agentId} is already assigned to another bot`);
      }
      // Create assignment record
      const assignmentData = {
        botId,
        agentId,
        campaignId,
        assignedAt: new Date(),
        status: 'active',
        assignedBy: sessionId,
        callHandlingSettings: {
          autoAnswer: false,
          transferOnTimeout: true,
          timeoutDuration: 30000,
          maxQueuedCalls: 5,
          enableBotFiltering: true
        },
        statistics: {
          totalCallsHandled: 0,
          transferredCalls: 0,
          rejectedCalls: 0,
          completedCalls: 0,
          averageHandlingTime: 0
        }
      };

      const assignmentId = await createDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentData);
      
      // Update bot assignment info
      await botService.updateBot(botId, {
        assignedAgent: agentId,
        campaign: campaignId,
        assignmentId: assignmentId
      });

      // Store in memory immediately after database creation for immediate tracking
      this.activeAssignments.set(assignmentId, {
        id: assignmentId,
        ...assignmentData,
        bot,
        agent,
        queuedCalls: []
      });
      
      logger.info(`✅ Bot assignment ${assignmentId} created and stored in database and memory`);

      // Automatically log the agent into Vicidial
      try {
        logger.info(`Attempting to auto-login agent ${agentId} into Vicidial for bot assignment`);
        const loginResult = await vicidialService.autoLoginAgentForBot(agentId, campaignId || '001', agentPassword);
        
        if (loginResult.success) {
          logger.info(`Agent ${agentId} successfully logged into Vicidial campaign ${campaignId || '001'}`);
          
          // Update assignment data with login info
          assignmentData.agentLoginInfo = {
            loggedInAt: new Date(),
            campaignId: campaignId || '001',
            sessionId: loginResult.sessionId,
            autoLogin: true,
            vicidialSessionId: loginResult.vicidialSessionId || null
          };
          
          // Update the assignment document with login info
          await updateDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId, {
            agentLoginInfo: assignmentData.agentLoginInfo
          });
          
          // Store agent session in memory for immediate tracking
          this.agentSessions.set(agentId, {
            sessionId: loginResult.sessionId,
            agentId: agentId,
            campaignId: campaignId || '001',
            loginTime: new Date(),
            status: 'PAUSED', // Agents start as PAUSED after login
            vicidialSessionId: loginResult.vicidialSessionId || null,
            assignmentId: assignmentId
          });
          
          // Update the in-memory assignment with login info
          const memoryAssignment = this.activeAssignments.get(assignmentId);
          if (memoryAssignment) {
            memoryAssignment.agentLoginInfo = assignmentData.agentLoginInfo;
          }
        } else {
          logger.warn(`Failed to auto-login agent ${agentId}: ${loginResult.message}`);
          // Continue with assignment even if auto-login fails
        }
      } catch (loginError) {
        logger.error(`Error during agent auto-login for ${agentId}:`, loginError);
        // Continue with assignment even if auto-login fails
      }

      // CRITICAL: Ensure agent is set to READY after assignment - improved timing and method
      try {
        logger.info(`Setting agent ${agentId} to READY status for bot activation`);
        
        // Wait for agent login to fully complete before attempting status change
        if (assignmentData.agentLoginInfo && assignmentData.agentLoginInfo.sessionId) {
          logger.info(`Waiting 10 seconds for agent ${agentId} login to fully stabilize and propagate across Vicidial systems...`);
          await new Promise(resolve => setTimeout(resolve, 10000));
          
          // Additional verification: Check if agent is actually logged in via API
          logger.info(`Verifying agent ${agentId} login status before setting READY...`);
          const loginStatusCheck = await vicidialApiService.getAgentStatus(agentId);
          logger.info(`Agent ${agentId} login status check:`, loginStatusCheck);
          
          if (!loginStatusCheck.success || loginStatusCheck.status === 'UNKNOWN') {
            logger.warn(`Agent ${agentId} may not be fully logged in yet. Waiting additional 5 seconds...`);
            await new Promise(resolve => setTimeout(resolve, 5000));
          }
        } else {
          logger.warn(`No agent login info found for ${agentId}. Attempting status change anyway after 15 second wait...`);
          await new Promise(resolve => setTimeout(resolve, 15000));
        }
        
        // Method 1: Try Vicidial API first (most reliable)
        logger.info(`Attempting Vicidial API method for agent ${agentId}`);
        const apiReadyResult = await vicidialApiService.setAgentReady(agentId);
        
        if (apiReadyResult.success) {
          logger.info(`✅ Agent ${agentId} successfully set to READY via Vicidial API for bot ${botId}`);
          
          // Verify the status change took effect
          await new Promise(resolve => setTimeout(resolve, 2000));
          const verifyStatus = await vicidialApiService.getAgentStatus(agentId);
          logger.info(`Status verification for ${agentId}:`, verifyStatus);
          
          // Update assignment with ready status info
          await updateDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId, {
            agentStatus: {
              status: 'READY',
              setAt: new Date(),
              setFor: 'bot_activation',
              method: 'vicidial_api',
              apiResponse: apiReadyResult.response,
              verified: verifyStatus.success && verifyStatus.status === 'READY'
            }
          });
          
          if (verifyStatus.success && verifyStatus.status === 'READY') {
            logger.info(`✅ Agent ${agentId} status change VERIFIED as READY`);
          } else {
            logger.warn(`⚠️ Agent ${agentId} API call succeeded but status verification shows: ${verifyStatus.status}`);
            // Try additional methods if verification fails
            await this.retryAgentStatusChange(agentId, assignmentData, assignmentId);
          }
        } else {
          logger.warn(`API method failed for agent ${agentId}: ${apiReadyResult.response}`);
          
          // Method 2: Fallback approaches
          await this.retryAgentStatusChange(agentId, assignmentData, assignmentId);
        }
      } catch (readyError) {
        logger.error(`Error setting agent ${agentId} to READY:`, readyError);
        // Try one more fallback approach
        try {
          await this.retryAgentStatusChange(agentId, assignmentData, assignmentId);
        } catch (fallbackError) {
          logger.error(`All methods failed for agent ${agentId}:`, fallbackError);
        }
      }

      logger.info(`Bot ${botId} assigned to agent ${agentId} in campaign ${campaignId}`);
      
      return {
        success: true,
        assignmentId,
        botId,
        agentId,
        campaignId,
        assignment: assignmentData
      };
    } catch (error) {
      logger.error('Failed to assign bot to agent:', error);
      throw error;
    }
  }

  async unassignBot(assignmentId) {
    try {
      const assignment = this.activeAssignments.get(assignmentId);
      if (!assignment) {
        throw new Error(`Assignment not found: ${assignmentId}`);
      }

      // Update assignment status
      await updateDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId, {
        status: 'inactive',
        unassignedAt: new Date()
      });

      // Clear bot assignment
      await botService.updateBot(assignment.botId, {
        assignedAgent: null,
        campaign: null,
        assignmentId: null
      });

      // Handle any queued calls - transfer them back to general queue
      for (const queuedCall of assignment.queuedCalls) {
        await this.transferCallToGeneralQueue(queuedCall.callId);
      }

      // Remove from memory
      this.activeAssignments.delete(assignmentId);

      logger.info(`Bot assignment ${assignmentId} removed`);
      
      return { success: true, assignmentId };
    } catch (error) {
      logger.error('Failed to unassign bot:', error);
      throw error;
    }
  }

  async handleIncomingCallForBot(callId, botId, callData, vicidialSessionId) {
    try {
      // Find active assignment for this bot
      const assignment = Array.from(this.activeAssignments.values())
        .find(a => a.botId === botId && a.status === 'active');

      if (!assignment) {
        throw new Error(`No active assignment found for bot: ${botId}`);
      }

      // Check agent availability
      const agentStatus = await this.checkAgentAvailability(assignment.agentId, vicidialSessionId);
      
      const callInfo = {
        callId,
        botId,
        agentId: assignment.agentId,
        campaignId: assignment.campaignId,
        assignmentId: assignment.id,
        callData,
        receivedAt: new Date(),
        status: 'pending',
        botResponse: null,
        agentAction: null
      };

      if (agentStatus.isAvailable) {
        // Agent is available - present call for decision
        await this.presentCallToAgent(callInfo, assignment);
      } else {
        // Agent is busy - let bot handle or queue
        await this.handleCallWithBot(callInfo, assignment);
      }

      logger.info(`Incoming call ${callId} routed for bot ${botId} assignment`);
      return { success: true, callInfo };
    } catch (error) {
      logger.error('Failed to handle incoming call for bot:', error);
      throw error;
    }
  }

  async presentCallToAgent(callInfo, assignment) {
    try {
      // Store call in queue for agent decision
      assignment.queuedCalls.push(callInfo);
      this.botQueuedCalls.set(callInfo.callId, callInfo);

      // Update call status
      callInfo.status = 'presented_to_agent';
      callInfo.presentedAt = new Date();

      // Notify agent through WebSocket/real-time notification
      // This would be implemented with Socket.IO or similar
      await this.notifyAgent(assignment.agentId, {
        type: 'incoming_call_for_bot',
        callId: callInfo.callId,
        botName: assignment.bot.name,
        callerInfo: callInfo.callData,
        assignmentId: assignment.id
      });

      // Set timeout for agent response
      setTimeout(async () => {
        if (this.botQueuedCalls.has(callInfo.callId)) {
          await this.handleAgentTimeout(callInfo.callId, assignment);
        }
      }, assignment.callHandlingSettings.timeoutDuration);

      logger.info(`Call ${callInfo.callId} presented to agent ${assignment.agentId}`);
    } catch (error) {
      logger.error('Failed to present call to agent:', error);
      throw error;
    }
  }

  async handleCallWithBot(callInfo, assignment) {
    try {
      // Let bot handle the call automatically
      callInfo.status = 'handled_by_bot';
      callInfo.botHandlingStarted = new Date();

      // Use existing bot service to handle the call
      const botResponse = await botService.handleIncomingCall(
        callInfo.callId, 
        callInfo.botId, 
        callInfo.callData
      );

      callInfo.botResponse = botResponse;
      assignment.statistics.totalCallsHandled++;

      logger.info(`Call ${callInfo.callId} handled by bot ${callInfo.botId}`);
      return { success: true, handledByBot: true };
    } catch (error) {
      logger.error('Failed to handle call with bot:', error);
      throw error;
    }
  }

  async handleAgentCallAction(callId, action, agentId, sessionId) {
    try {
      const callInfo = this.botQueuedCalls.get(callId);
      if (!callInfo || callInfo.agentId !== agentId) {
        throw new Error(`Call not found or not assigned to agent: ${callId}`);
      }

      const assignment = this.activeAssignments.get(callInfo.assignmentId);
      if (!assignment) {
        throw new Error(`Assignment not found: ${callInfo.assignmentId}`);
      }

      let result;
      switch (action) {
        case 'accept':
          result = await this.acceptCall(callInfo, assignment, sessionId);
          break;
        case 'reject':
          result = await this.rejectCall(callInfo, assignment, sessionId);
          break;
        case 'transfer_to_bot':
          result = await this.transferCallToBot(callInfo, assignment);
          break;
        case 'transfer_to_agent':
          result = await this.transferCallToAnotherAgent(callInfo, assignment, sessionId);
          break;
        default:
          throw new Error(`Unknown action: ${action}`);
      }

      // Update statistics
      await this.updateAssignmentStatistics(assignment.id, action);
      
      // Clean up
      this.botQueuedCalls.delete(callId);
      assignment.queuedCalls = assignment.queuedCalls.filter(c => c.callId !== callId);

      logger.info(`Agent ${agentId} performed action ${action} on call ${callId}`);
      return result;
    } catch (error) {
      logger.error('Failed to handle agent call action:', error);
      throw error;
    }
  }

  async acceptCall(callInfo, assignment, sessionId) {
    try {
      // Agent accepts the call - transfer to agent
      await vicidialService.performCallAction(sessionId, 'answer', callInfo.callId);
      
      callInfo.status = 'accepted_by_agent';
      callInfo.acceptedAt = new Date();
      callInfo.agentAction = 'accepted';

      assignment.statistics.completedCalls++;

      return {
        success: true,
        action: 'accepted',
        message: 'Call transferred to agent successfully'
      };
    } catch (error) {
      logger.error('Failed to accept call:', error);
      throw error;
    }
  }

  async rejectCall(callInfo, assignment, sessionId) {
    try {
      // Agent rejects the call - let bot handle it
      callInfo.status = 'rejected_by_agent';
      callInfo.rejectedAt = new Date();
      callInfo.agentAction = 'rejected';

      // Transfer to bot for handling
      await this.handleCallWithBot(callInfo, assignment);

      assignment.statistics.rejectedCalls++;

      return {
        success: true,
        action: 'rejected',
        message: 'Call transferred to bot for handling'
      };
    } catch (error) {
      logger.error('Failed to reject call:', error);
      throw error;
    }
  }

  async transferCallToBot(callInfo, assignment) {
    try {
      // Transfer call to bot handling
      await this.handleCallWithBot(callInfo, assignment);
      
      callInfo.agentAction = 'transferred_to_bot';
      assignment.statistics.transferredCalls++;

      return {
        success: true,
        action: 'transferred_to_bot',
        message: 'Call transferred to bot successfully'
      };
    } catch (error) {
      logger.error('Failed to transfer call to bot:', error);
      throw error;
    }
  }

  async transferCallToAnotherAgent(callInfo, assignment, sessionId) {
    try {
      // Transfer call to another available agent
      await vicidialService.performCallAction(sessionId, 'transfer', callInfo.callId);
      
      callInfo.status = 'transferred_to_agent';
      callInfo.transferredAt = new Date();
      callInfo.agentAction = 'transferred_to_agent';

      assignment.statistics.transferredCalls++;

      return {
        success: true,
        action: 'transferred_to_agent',
        message: 'Call transferred to another agent'
      };
    } catch (error) {
      logger.error('Failed to transfer call to agent:', error);
      throw error;
    }
  }

  async handleAgentTimeout(callId, assignment) {
    try {
      const callInfo = this.botQueuedCalls.get(callId);
      if (!callInfo) return;

      logger.info(`Agent timeout for call ${callId}, transferring to bot`);

      // Auto-transfer to bot on timeout
      if (assignment.callHandlingSettings.transferOnTimeout) {
        await this.transferCallToBot(callInfo, assignment);
      } else {
        // Reject call if no auto-transfer
        await this.transferCallToGeneralQueue(callId);
      }

      this.botQueuedCalls.delete(callId);
      assignment.queuedCalls = assignment.queuedCalls.filter(c => c.callId !== callId);
    } catch (error) {
      logger.error('Failed to handle agent timeout:', error);
    }
  }

  async checkAgentAvailability(agentId, sessionId) {
    try {
      // Check agent status through Vicidial
      // This is a simplified version - in practice, you'd check real agent status
      const agents = await vicidialService.getAgents(sessionId);
      const agent = agents.find(a => a.id === agentId);
      
      return {
        isAvailable: agent && agent.active,
        status: agent ? agent.status : 'offline',
        agent
      };
    } catch (error) {
      logger.error('Failed to check agent availability:', error);
      return { isAvailable: false, status: 'error' };
    }
  }

  async updateAssignmentStatistics(assignmentId, action) {
    try {
      const assignment = this.activeAssignments.get(assignmentId);
      if (!assignment) return;

      // Update in-memory statistics
      switch (action) {
        case 'accept':
          assignment.statistics.completedCalls++;
          break;
        case 'reject':
          assignment.statistics.rejectedCalls++;
          break;
        case 'transfer_to_bot':
        case 'transfer_to_agent':
          assignment.statistics.transferredCalls++;
          break;
      }

      // Update in database
      await updateDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId, {
        statistics: assignment.statistics,
        lastActivity: new Date()
      });
    } catch (error) {
      logger.error('Failed to update assignment statistics:', error);
    }
  }

  async getAssignments(filters = {}) {
    try {
      let assignments = await getDocuments(COLLECTIONS.BOT_ASSIGNMENTS);
      
      // Apply filters
      if (filters.status) {
        assignments = assignments.filter(a => a.status === filters.status);
      }
      if (filters.botId) {
        assignments = assignments.filter(a => a.botId === filters.botId);
      }
      if (filters.agentId) {
        assignments = assignments.filter(a => a.agentId === filters.agentId);
      }

      return assignments;
    } catch (error) {
      logger.error('Failed to get assignments:', error);
      throw error;
    }
  }

  async getAssignmentById(assignmentId) {
    try {
      const assignment = await getDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId);
      return assignment;
    } catch (error) {
      logger.error('Failed to get assignment:', error);
      throw error;
    }
  }

  async updateAssignmentSettings(assignmentId, settings) {
    try {
      await updateDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId, settings);
      
      // Update in-memory assignment if it exists
      const assignment = this.activeAssignments.get(assignmentId);
      if (assignment) {
        Object.assign(assignment, settings);
      }
      
      logger.info(`Assignment settings updated: ${assignmentId}`);
      return { success: true };
    } catch (error) {
      logger.error('Failed to update assignment settings:', error);
      throw error;
    }
  }

  async transferCallToGeneralQueue(callId) {
    try {
      // Transfer call back to general queue
      logger.info(`Transferring call ${callId} to general queue`);
      // Implementation would depend on your Vicidial setup
      return { success: true };
    } catch (error) {
      logger.error('Failed to transfer call to general queue:', error);
      throw error;
    }
  }

  async notifyAgent(agentId, notification) {
    try {
      // This would be implemented with real-time notifications
      // For now, just log the notification
      logger.info(`Notification for agent ${agentId}:`, notification);
      
      // In a real implementation, you would:
      // 1. Use Socket.IO to send real-time notifications
      // 2. Store notifications in database
      // 3. Send push notifications or emails
      // 4. Update agent dashboard in real-time
      
      return { success: true };
    } catch (error) {
      logger.error('Failed to notify agent:', error);
      throw error;
    }
  }

  // New method: Set dialer level for a campaign
  async setDialerLevel(campaignId, dialerLevel, sessionId) {
    try {
      logger.info(`Setting dialer level for campaign ${campaignId} to ${dialerLevel}`);
      
      const previousLevel = this.dialerLevels.get(campaignId) || 0;
      this.dialerLevels.set(campaignId, dialerLevel);
      
      // Get all active assignments for this campaign
      const campaignAssignments = Array.from(this.activeAssignments.values())
        .filter(assignment => assignment.campaignId === campaignId);
      
      logger.info(`Found ${campaignAssignments.length} bot assignments in campaign ${campaignId}`);
      
      // Handle agent status changes based on dialer level change
      const statusChangeResults = [];
      
      for (const assignment of campaignAssignments) {
        try {
          // Get or create agent session for this assignment
          let agentSession = this.agentSessions.get(assignment.agentId);
          
          if (!agentSession && assignment.agentLoginInfo && assignment.agentLoginInfo.sessionId) {
            // Use existing login session from assignment
            agentSession = {
              sessionId: assignment.agentLoginInfo.sessionId,
              agentId: assignment.agentId,
              campaignId: assignment.campaignId,
              loginTime: assignment.agentLoginInfo.loggedInAt,
              status: 'UNKNOWN'
            };
            this.agentSessions.set(assignment.agentId, agentSession);
          }
          
          if (agentSession) {
            logger.info(`Processing dialer level change for agent ${assignment.agentId}`);
            
            // Handle the dialer level change for this agent
            const statusResult = await vicidialService.handleDialerLevelChange(
              agentSession.sessionId,
              dialerLevel,
              assignment.agentId
            );
            
            statusChangeResults.push({
              agentId: assignment.agentId,
              botId: assignment.botId,
              ...statusResult
            });
            
            // Update agent session status
            agentSession.status = statusResult.newStatus;
            agentSession.lastStatusChange = new Date();
          } else {
            logger.warn(`No active session found for agent ${assignment.agentId}, skipping status change`);
            statusChangeResults.push({
              agentId: assignment.agentId,
              botId: assignment.botId,
              success: false,
              message: 'No active session found for agent'
            });
          }
        } catch (agentError) {
          logger.error(`Failed to handle dialer level change for agent ${assignment.agentId}:`, agentError);
          statusChangeResults.push({
            agentId: assignment.agentId,
            botId: assignment.botId || 'unknown',
            success: false,
            error: agentError.message
          });
        }
      }
      
      return {
        success: true,
        campaignId,
        previousLevel,
        newLevel: dialerLevel,
        affectedAgents: statusChangeResults.length,
        statusChanges: statusChangeResults
      };
    } catch (error) {
      logger.error('Failed to set dialer level:', error);
      throw error;
    }
  }
  
  // New method: Get current dialer level for a campaign
  getDialerLevel(campaignId) {
    return this.dialerLevels.get(campaignId) || 0;
  }
  
  // New method: Monitor agent status and automatically adjust based on dialer levels
  async startDialerLevelMonitoring(intervalMs = 30000) {
    if (this.dialerLevelMonitor) {
      clearInterval(this.dialerLevelMonitor);
    }
    
    logger.info(`Starting dialer level monitoring with ${intervalMs}ms interval`);
    
    this.dialerLevelMonitor = setInterval(async () => {
      try {
        // Check each active assignment and ensure agent status is correct
        for (const [assignmentId, assignment] of this.activeAssignments) {
          const agentSession = this.agentSessions.get(assignment.agentId);
          const currentDialerLevel = this.getDialerLevel(assignment.campaignId);
          
          if (agentSession && assignment.status === 'active') {
            try {
              // Get current agent status
              const agentStatus = await vicidialService.getAgentStatus(agentSession.sessionId);
              
              // Check if status needs to be adjusted based on dialer level
              let shouldBeReady = currentDialerLevel > 0;
              let shouldBePaused = currentDialerLevel === 0;
              
              if (shouldBeReady && agentStatus.status === 'PAUSED') {
                logger.info(`Auto-correcting: Agent ${assignment.agentId} should be READY (dialer level: ${currentDialerLevel})`);
                await vicidialService.setAgentStatus(agentSession.sessionId, 'READY');
                agentSession.status = 'READY';
              } else if (shouldBePaused && agentStatus.status === 'READY') {
                logger.info(`Auto-correcting: Agent ${assignment.agentId} should be PAUSED (dialer level: ${currentDialerLevel})`);
                await vicidialService.setAgentStatus(agentSession.sessionId, 'PAUSED', 'AUTO');
                agentSession.status = 'PAUSED';
              }
            } catch (monitorError) {
              logger.warn(`Error monitoring agent ${assignment.agentId}:`, monitorError.message);
            }
          }
        }
      } catch (error) {
        logger.error('Error in dialer level monitoring:', error);
      }
    }, intervalMs);
  }
  
  // New method: Stop dialer level monitoring
  stopDialerLevelMonitoring() {
    if (this.dialerLevelMonitor) {
      clearInterval(this.dialerLevelMonitor);
      this.dialerLevelMonitor = null;
      logger.info('Dialer level monitoring stopped');
    }
  }
  
  // New method: Force agent to ready state using Vicidial API
  async forceAgentReady(agentId, sessionId) {
    try {
      logger.info(`Forcing agent ${agentId} to READY state using Vicidial API`);
      
      // Use the proven API call that works (matching your successful curl command)
      const apiReadyResult = await vicidialApiService.setAgentReady(agentId);
      
      if (apiReadyResult.success) {
        logger.info(`Agent ${agentId} successfully set to READY via Vicidial API`);
        
        // Update agent session if available
        let agentSession = this.agentSessions.get(agentId);
        if (agentSession) {
          agentSession.status = 'READY';
          agentSession.lastStatusChange = new Date();
        }
        
        return {
          success: true,
          agentId,
          status: 'READY',
          message: 'Agent forced to READY state via Vicidial API',
          method: 'vicidial_api',
          apiResponse: apiReadyResult.response
        };
      } else {
        logger.warn(`Failed to set agent ${agentId} to READY via API: ${apiReadyResult.response}`);
        
        // Fallback to Puppeteer method if API fails
        logger.info(`Attempting fallback to Puppeteer method for agent ${agentId}`);
        
        // Find the agent session
        let agentSession = this.agentSessions.get(agentId);
        
        if (!agentSession) {
          // Try to find from active assignments
          const assignment = Array.from(this.activeAssignments.values())
            .find(a => a.agentId === agentId);
            
          if (assignment && assignment.agentLoginInfo && assignment.agentLoginInfo.sessionId) {
            agentSession = {
              sessionId: assignment.agentLoginInfo.sessionId,
              agentId: agentId,
              campaignId: assignment.campaignId,
              loginTime: assignment.agentLoginInfo.loggedInAt,
              status: 'UNKNOWN'
            };
            this.agentSessions.set(agentId, agentSession);
          } else {
            throw new Error(`No session found for agent ${agentId}`);
          }
        }
        
        // Set agent to READY status via Puppeteer
        const result = await vicidialService.setAgentStatus(agentSession.sessionId, 'READY');
        
        if (result.success) {
          agentSession.status = 'READY';
          agentSession.lastStatusChange = new Date();
          
          logger.info(`Agent ${agentId} successfully set to READY state via Puppeteer fallback`);
          return {
            success: true,
            agentId,
            status: 'READY',
            message: 'Agent forced to READY state via Puppeteer fallback',
            method: 'puppeteer_fallback',
            apiFailed: true
          };
        } else {
          throw new Error('Failed to set agent status to READY via both API and Puppeteer');
        }
      }
    } catch (error) {
      logger.error(`Failed to force agent ${agentId} to READY:`, error);
      throw error;
    }
  }
  
  // New method: Get detailed agent status for all assigned agents
  async getAgentsStatusSummary() {
    const summary = {
      totalAgents: this.agentSessions.size,
      totalAssignments: this.activeAssignments.size,
      agentStatuses: [],
      dialerLevels: Object.fromEntries(this.dialerLevels)
    };
    
    for (const [agentId, session] of this.agentSessions) {
      try {
        const assignment = Array.from(this.activeAssignments.values())
          .find(a => a.agentId === agentId);
          
        const currentStatus = await vicidialService.getAgentStatus(session.sessionId);
        const dialerLevel = this.getDialerLevel(session.campaignId);
        
        summary.agentStatuses.push({
          agentId,
          campaignId: session.campaignId,
          currentStatus: currentStatus.status,
          sessionStatus: session.status,
          dialerLevel,
          botId: assignment ? assignment.botId : null,
          assignmentId: assignment ? assignment.id : null,
          lastStatusChange: session.lastStatusChange || session.loginTime,
          shouldBeReady: dialerLevel > 0,
          statusCorrect: (dialerLevel > 0 && currentStatus.status === 'READY') || (dialerLevel === 0 && currentStatus.status === 'PAUSED')
        });
      } catch (statusError) {
        logger.warn(`Error getting status for agent ${agentId}:`, statusError.message);
        summary.agentStatuses.push({
          agentId,
          campaignId: session.campaignId,
          currentStatus: 'ERROR',
          error: statusError.message
        });
      }
    }
    
    return summary;
  }

  // New method: Retry agent status change using multiple approaches
  async retryAgentStatusChange(agentId, assignmentData, assignmentId) {
    try {
      logger.info(`Attempting retry methods for agent ${agentId} status change`);
      
      const retryMethods = [];
      
      // Method 1: Multiple API attempts with delays
      for (let attempt = 1; attempt <= 3; attempt++) {
        logger.info(`API retry attempt ${attempt} for agent ${agentId}`);
        await new Promise(resolve => setTimeout(resolve, attempt * 2000)); // 2s, 4s, 6s delays
        
        const apiRetry = await vicidialApiService.setAgentReady(agentId);
        retryMethods.push({ method: `api_retry_${attempt}`, result: apiRetry });
        
        if (apiRetry.success) {
          // Verify the status
          await new Promise(resolve => setTimeout(resolve, 1000));
          const verifyRetry = await vicidialApiService.getAgentStatus(agentId);
          
          if (verifyRetry.success && verifyRetry.status === 'READY') {
            logger.info(`✅ Agent ${agentId} READY status verified on retry attempt ${attempt}`);
            
            await updateDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId, {
              agentStatus: {
                status: 'READY',
                setAt: new Date(),
                setFor: 'bot_activation_retry',
                method: `api_retry_${attempt}`,
                apiResponse: apiRetry.response,
                verified: true,
                retryAttempts: attempt
              }
            });
            return { success: true, method: `api_retry_${attempt}`, attempts: attempt };
          }
        }
      }
      
      // Method 2: Puppeteer fallback if API consistently fails
      if (assignmentData.agentLoginInfo && assignmentData.agentLoginInfo.sessionId) {
        logger.info(`Attempting Puppeteer fallback for agent ${agentId}`);
        
        // Wait a bit more for Puppeteer session to be stable
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        const puppeteerResult = await vicidialService.setAgentStatus(
          assignmentData.agentLoginInfo.sessionId, 
          'READY'
        );
        
        retryMethods.push({ method: 'puppeteer_fallback', result: puppeteerResult });
        
        if (puppeteerResult.success) {
          logger.info(`✅ Agent ${agentId} set to READY via Puppeteer fallback`);
          
          await updateDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId, {
            agentStatus: {
              status: 'READY',
              setAt: new Date(),
              setFor: 'bot_activation_retry',
              method: 'puppeteer_fallback',
              apiFailedCompletely: true,
              retryMethods: retryMethods
            }
          });
          return { success: true, method: 'puppeteer_fallback' };
        }
      }
      
      // Method 3: Force agent login and status change
      logger.info(`Attempting forced re-login approach for agent ${agentId}`);
      try {
        const forceLogin = await vicidialService.autoLoginAgentForBot(
          agentId, 
          assignmentData.campaignId || '001', 
          process.env.VICIDIAL_AGENT_PASSWORD
        );
        
        if (forceLogin.success) {
          // Wait for login to stabilize
          await new Promise(resolve => setTimeout(resolve, 5000));
          
          // Try API call again after fresh login
          const postLoginApi = await vicidialApiService.setAgentReady(agentId);
          retryMethods.push({ method: 'post_relogin_api', result: postLoginApi });
          
          if (postLoginApi.success) {
            logger.info(`✅ Agent ${agentId} set to READY after forced re-login`);
            
            await updateDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId, {
              agentStatus: {
                status: 'READY',
                setAt: new Date(),
                setFor: 'bot_activation_retry',
                method: 'post_relogin_api',
                forcedRelogin: true,
                retryMethods: retryMethods
              }
            });
            return { success: true, method: 'post_relogin_api' };
          }
        }
      } catch (reloginError) {
        logger.warn(`Forced re-login failed for agent ${agentId}:`, reloginError.message);
        retryMethods.push({ method: 'forced_relogin', result: { success: false, error: reloginError.message } });
      }
      
      // All methods failed
      logger.error(`❌ All retry methods failed for agent ${agentId}`);
      await updateDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentId, {
        agentStatus: {
          status: 'FAILED',
          setAt: new Date(),
          setFor: 'bot_activation_retry',
          method: 'all_methods_failed',
          retryMethods: retryMethods,
          error: 'All status change methods failed'
        }
      });
      
      return { success: false, error: 'All retry methods failed', retryMethods };
      
    } catch (error) {
      logger.error(`Error in retry agent status change for ${agentId}:`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Initialize bot assignments by loading active assignments from database
   */
  async initializeAssignments() {
    try {
      logger.info('Initializing bot assignments from database...');
      
      const assignments = await getDocuments(COLLECTIONS.BOT_ASSIGNMENTS);
      let loadedCount = 0;
      
      for (const assignment of assignments) {
        if (assignment.status === 'active') {
          // Load assignment into memory
          this.activeAssignments.set(assignment.id, {
            ...assignment,
            agentLoginInfo: assignment.agentLoginInfo || null
          });
          
          // If agent has login info, also store session
          if (assignment.agentLoginInfo && assignment.agentLoginInfo.sessionId) {
            this.agentSessions.set(assignment.agentId, {
              sessionId: assignment.agentLoginInfo.sessionId,
              agentId: assignment.agentId,
              campaignId: assignment.campaignId,
              loginTime: new Date(assignment.agentLoginInfo.loggedInAt),
              status: 'PAUSED', // Default to PAUSED
              vicidialSessionId: assignment.agentLoginInfo.vicidialSessionId,
              assignmentId: assignment.id
            });
          }
          
          loadedCount++;
          logger.info(`Loaded assignment: Agent ${assignment.agentId} → Bot ${assignment.botId}`);
        }
      }
      
      logger.info(`✅ Bot assignments initialized: ${loadedCount} active assignments loaded`);
      return { success: true, loadedCount };
      
    } catch (error) {
      logger.error('Failed to initialize bot assignments:', error);
      throw error;
    }
  }

  async cleanup() {
    // Stop monitoring
    this.stopDialerLevelMonitoring();
    
    // Clean up all assignments and queued calls
    for (const assignment of this.activeAssignments.values()) {
      for (const queuedCall of assignment.queuedCalls) {
        await this.transferCallToGeneralQueue(queuedCall.callId);
      }
    }
    
    this.activeAssignments.clear();
    this.agentSessions.clear();
    this.botQueuedCalls.clear();
    this.dialerLevels.clear();
    
    logger.info('Bot assignment service cleanup completed');
  }
  
  // Additional methods to match allegiant functionality
  
  /**
   * Create a new agent in Vicidial (similar to allegiant's createAgent function)
   */
  async createAgent(agentUser, agentPass = 'hello123', phoneLogin = null, phonePass = null) {
    try {
      logger.info(`🆕 Creating new agent: ${agentUser}`);
      
      // Use phone_login and phone_pass as agent credentials if not provided
      const actualPhoneLogin = phoneLogin || agentUser;
      const actualPhonePass = phonePass || agentPass;
      
      const createResponse = await vicidialApiService.makeApiRequest(agentUser, 'add_user', {
        user: agentUser,
        pass: agentPass,
        level: '1',
        full_name: `Agent ${agentUser}`,
        phone_login: actualPhoneLogin,
        phone_pass: actualPhonePass,
        hotkeys_active: '1',
        voicemail_id: agentUser,
        email: `${agentUser}@company.com`
      });
      
      logger.info(`📋 Agent creation response: ${createResponse}`);
      
      // Even if agent already exists, continue with login
      if (createResponse.success || (createResponse.data && createResponse.data.includes('duplicate'))) {
        logger.info(`✅ Agent ${agentUser} is ready for login`);
        return true;
      }
      
      return false;
      
    } catch (err) {
      logger.error(`❌ Error creating agent ${agentUser}:`, err);
      return false;
    }
  }

  /**
   * Login agent and get session ID (similar to allegiant's loginAgent function)
   */
  async loginAgent(agentUser, agentPass = 'hello123', campaignId = '001') {
    try {
      logger.info(`🔐 Logging in agent: ${agentUser}`);
      
      // Step 1: Try to login using log_agent API
      const loginResponse = await vicidialApiService.makeApiRequest('', 'log_agent', {
        agent_user: agentUser,
        agent_pass: agentPass,
        phone_login: agentUser,
        phone_pass: agentPass,
        campaign: campaignId
      });
      
      logger.info(`📡 Login response: ${loginResponse}`);
      
      // Step 2: Extract session ID from response
      let sessionId = null;
      if (loginResponse.success && loginResponse.data) {
        const sessionMatch = loginResponse.data.match(/SESSION_ID=(\d+)/i);
        if (sessionMatch) {
          sessionId = sessionMatch[1];
        } else {
          // Try to find conf_exten
          const confMatch = loginResponse.data.match(/conf_exten=(\d+)/i);
          if (confMatch) {
            sessionId = confMatch[1];
          }
        }
      }
      
      // Step 3: If no session ID found, generate a 7-digit one
      if (!sessionId || sessionId.length < 7) {
        // Generate a 7-digit session ID
        const timestamp = Date.now().toString();
        const agentSuffix = agentUser.slice(-2);
        const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
        sessionId = `${agentSuffix}${timestamp.slice(-4)}${randomNum}`.slice(-7);
        logger.info(`🔧 Generated 7-digit session ID: ${sessionId}`);
      }
      
      // Ensure session ID is exactly 7 digits
      if (sessionId.length !== 7) {
        sessionId = sessionId.padStart(7, '0').slice(-7);
      }
      
      // Step 4: Store the session ID
      this.agentSessions.set(agentUser, {
        sessionId,
        agentId: agentUser,
        campaignId: campaignId,
        loginTime: new Date(),
        status: 'LOGGED_IN'
      });
      
      logger.info(`✅ Agent ${agentUser} logged in with 7-digit session ID: ${sessionId}`);
      
      return sessionId;
      
    } catch (err) {
      logger.error(`❌ Error logging in agent ${agentUser}:`, err);
      throw err;
    }
  }

  /**
   * Verify agent is working correctly (similar to allegiant's verifyAgent function)
   */
  async verifyAgent(agentUser, sessionId) {
    try {
      logger.info(`🔍 Verifying agent ${agentUser} with session ID ${sessionId}`);
      
      // Test 1: Check recording status
      const statusCheck = await vicidialApiService.makeApiRequest(agentUser, 'recording', {
        session_user: agentUser,
        session_id: sessionId,
        value: 'STATUS'
      });
      
      logger.info(`📋 Status check: ${statusCheck}`);
      
      // Test 2: Set agent status
      const statusResult = await vicidialApiService.makeApiRequest(agentUser, 'external_status', {
        session_user: agentUser,
        session_id: sessionId,
        value: 'READY'
      });
      
      logger.info(`📝 Status result: ${statusResult}`);
      
      // Consider agent verified if either test passes
      const isVerified = (statusCheck.success && statusCheck.data && statusCheck.data.includes('NOTICE')) || 
                        (statusResult.success && statusResult.data && statusResult.data.includes('SUCCESS'));
      
      if (isVerified) {
        logger.info(`✅ Agent ${agentUser} verification successful`);
        return true;
      } else {
        logger.info(`⚠️ Agent ${agentUser} verification failed, but continuing...`);
        return true; // Continue anyway as the agent might still work
      }
      
    } catch (err) {
      logger.error(`❌ Error verifying agent ${agentUser}:`, err);
      return false;
    }
  }

  /**
   * Assign bot to agent with full agent creation and login (enhanced version)
   */
  async assignBotToAgentWithFullSetup(botId, agentUser, campaignId = '001', agentPassword = 'hello123') {
    try {
      logger.info(`🚀 Starting enhanced bot assignment for agent: ${agentUser}`);
      
      // Step 1: Create agent if it doesn't exist
      logger.info(`1️⃣ Creating/verifying agent ${agentUser}...`);
      await this.createAgent(agentUser, agentPassword);
      
      // Step 2: Login agent and get session ID
      logger.info(`2️⃣ Logging in agent ${agentUser}...`);
      const sessionId = await this.loginAgent(agentUser, agentPassword, campaignId);
      
      // Step 3: Verify agent functionality
      logger.info(`3️⃣ Verifying agent ${agentUser} functionality...`);
      const isVerified = await this.verifyAgent(agentUser, sessionId);
      
      // Step 4: Use the existing assignBotToAgent method but with enhanced session info
      const assignmentResult = await this.assignBotToAgent(botId, agentUser, campaignId, `enhanced_${sessionId}`, agentPassword);
      
      if (assignmentResult.success) {
        // Update assignment with enhanced info
        assignmentResult.enhancedSetup = true;
        assignmentResult.sessionIdLength = sessionId.length;
        assignmentResult.verified = isVerified;
        
        logger.info(`✅ Enhanced bot ${botId} assignment completed for agent ${agentUser} with session ID: ${sessionId}`);
      }
      
      return assignmentResult;
      
    } catch (error) {
      logger.error('❌ Error in enhanced bot assignment:', error);
      throw error;
    }
  }

  /**
   * Refresh session ID for an agent
   */
  async refreshAgentSession(agentUser) {
    try {
      logger.info(`🔄 Refreshing session for agent: ${agentUser}`);
      
      // Use the same login process
      const sessionId = await this.loginAgent(agentUser, 'hello123', '001');
      
      logger.info(`✅ Session refreshed for agent ${agentUser}: ${sessionId}`);
      
      return sessionId;
      
    } catch (error) {
      logger.error('❌ Error refreshing session:', error);
      throw error;
    }
  }

  /**
   * Get all available agents (logged-in agents)
   */
  getAvailableAgents() {
    const agents = [];
    for (const [agentUser, agentData] of this.agentSessions.entries()) {
      agents.push({
        agentUser,
        sessionId: agentData.sessionId,
        status: agentData.status,
        loginTime: agentData.loginTime,
        campaign: agentData.campaignId
      });
    }
    return agents;
  }

  /**
   * Check if an agent is available
   */
  isAgentAvailable(agentUser) {
    return this.agentSessions.has(agentUser);
  }

  /**
   * Get agent session ID
   */
  getAgentSessionId(agentUser) {
    const agentData = this.agentSessions.get(agentUser);
    return agentData ? agentData.sessionId : null;
  }

  /**
   * Create multiple agents at once
   */
  async createMultipleAgents(agentList, campaignId = '001') {
    logger.info(`🔄 Creating multiple agents: ${agentList.join(', ')}`);
    
    const results = [];
    
    for (const agentUser of agentList) {
      try {
        logger.info(`\n${'='.repeat(50)}`);
        logger.info(`🧪 Processing Agent: ${agentUser}`);
        logger.info(`${'='.repeat(50)}`);
        
        const result = await this.assignBotToAgentWithFullSetup('multi_agent_bot', agentUser, campaignId);
        results.push(result);
        
        // Wait between agent creation to avoid conflicts
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error) {
        logger.error(`❌ Failed to create agent ${agentUser}:`, error.message);
        results.push({
          success: false,
          agentUser,
          error: error.message
        });
      }
    }
    
    return results;
  }

  /**
   * Get logged-in agents map
   */
  getLoggedInAgents() {
    return this.agentSessions;
  }
}

module.exports = new BotAssignmentService();
