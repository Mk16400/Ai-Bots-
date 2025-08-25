const axios = require('axios');
const logger = require('../utils/logger');

class VicidialApiService {
    constructor() {
        // Use environment variables directly
        this.baseUrl = process.env.VICIDIAL_API_BASE_URL || 'https://allegientlead.dialerhosting.com';
        // Ensure we don't have double /agc/ in the URL
        this.apiEndpoint = this.baseUrl.endsWith('/agc') 
            ? `${this.baseUrl}/api.php`
            : `${this.baseUrl}/agc/api.php`;
        // Use the correct admin credentials
        this.apiUser = process.env.VICIDIAL_API_USER || '9999';
        this.apiPass = process.env.VICIDIAL_API_PASS || 'kljKDOOytr789';
        this.source = 'ALPHONIC_BOT';
        logger.info(`VicidialApiService initialized with baseUrl: ${this.baseUrl}, apiEndpoint: ${this.apiEndpoint}, user: ${this.apiUser}`);
    }

    /**
     * Build API URL with common parameters
     */
    buildApiUrl(agentUser, functionName, additionalParams = {}) {
        const baseParams = {
            source: this.source,
            user: this.apiUser,
            pass: this.apiPass,
            agent_user: agentUser,
            function: functionName
        };

        const allParams = { ...baseParams, ...additionalParams };
        const urlParams = new URLSearchParams(allParams);
        return `${this.apiEndpoint}?${urlParams.toString()}`;
    }

    /**
     * Make API request to Vicidial
     */
    async makeApiRequest(agentUser, functionName, params = {}) {
        try {
            const url = this.buildApiUrl(agentUser, functionName, params);
            logger.info(`[VICIDIAL-API] Making request: ${functionName} for agent ${agentUser} | URL: ${url}`);
            
            const response = await axios.get(url, {
                timeout: 30000,
                headers: {
                    'User-Agent': 'Alphonic-Bot/1.0'
                }
            });

            const result = response.data;
            logger.info(`[VICIDIAL-API] Response for ${functionName}:`, result);

            if (typeof result === 'string' && result.includes('SUCCESS:')) {
                return { success: true, data: result };
            } else if (typeof result === 'string' && result.includes('ERROR:')) {
                return { success: false, error: result };
            } else {
                return { success: true, data: result };
            }
        } catch (error) {
            logger.error(`[VICIDIAL-API] Error making ${functionName} request:`, error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get API version and status
     */
    async getVersion() {
        try {
            const url = `${this.apiEndpoint}?function=version`;
            const response = await axios.get(url, { timeout: 10000 });
            return { success: true, data: response.data };
        } catch (error) {
            logger.error('[VICIDIAL-API] Error getting version:', error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Resume agent (make them READY)
     */
    async resumeAgent(agentUser) {
        console.log(`[VICIDIAL-API] Resuming agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'external_pause', { value: 'RESUME' });
    }

    /**
     * Pause agent
     */
    async pauseAgent(agentUser) {
        console.log(`[VICIDIAL-API] Pausing agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'external_pause', { value: 'PAUSE' });
    }

    /**
     * Set pause code for agent (if agent is already paused)
     */
    async setPauseCode(agentUser, pauseCode) {
        console.log(`[VICIDIAL-API] Setting pause code ${pauseCode} for agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'pause_code', { value: pauseCode });
    }

    /**
     * Hangup current call for agent
     */
    async hangupCall(agentUser) {
        console.log(`[VICIDIAL-API] Hanging up call for agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'external_hangup', { value: '1' });
    }

    /**
     * Set call disposition (status) and move to next call
     */
    async setCallDisposition(agentUser, status, options = {}) {
        console.log(`[VICIDIAL-API] Setting disposition ${status} for agent ${agentUser}`);
        
        const params = { value: status };
        
        // Add optional callback parameters if provided
        if (options.callbackDateTime) {
            params.callback_datetime = options.callbackDateTime;
        }
        if (options.callbackType) {
            params.callback_type = options.callbackType;
        }
        if (options.callbackComments) {
            params.callback_comments = options.callbackComments;
        }
        if (options.qmDispoCode) {
            params.qm_dispo_code = options.qmDispoCode;
        }

        return await this.makeApiRequest(agentUser, 'external_status', params);
    }

    /**
     * Dispose call and move to next call (alias for setCallDisposition)
     */
    async disposeCall(agentUser, disposition, options = {}) {
        console.log(`[VICIDIAL-API] Disposing call with disposition ${disposition} for agent ${agentUser}`);
        return await this.setCallDisposition(agentUser, disposition, options);
    }

    /**
     * Transfer call to phone number (blind transfer)
     */
    async blindTransfer(agentUser, phoneNumber, options = {}) {
        console.log(`[VICIDIAL-API] Blind transferring agent ${agentUser} to ${phoneNumber}`);
        
        const params = {
            value: 'BLIND_TRANSFER',
            phone_number: phoneNumber
        };

        if (options.dialOverride) {
            params.dial_override = options.dialOverride;
        }
        if (options.groupAlias) {
            params.group_alias = options.groupAlias;
        }

        return await this.makeApiRequest(agentUser, 'transfer_conference', params);
    }

    /**
     * Transfer call to user via transfer conference
     */
    async transferCallToUser(agentUser, phoneNumber, options = {}) {
        console.log(`[VICIDIAL-API] Transferring call to user ${phoneNumber} for agent ${agentUser}`);
        
        const params = {
            value: 'BLIND_TRANSFER',
            phone_number: phoneNumber
        };

        // Add optional parameters
        if (options.dialOverride) {
            params.dial_override = options.dialOverride;
        }
        if (options.groupAlias) {
            params.group_alias = options.groupAlias;
        }
        if (options.consultative) {
            params.consultative = options.consultative;
        }

        return await this.makeApiRequest(agentUser, 'transfer_conference', params);
    }

    /**
     * Transfer call to in-group (local closer)
     */
    async transferToInGroup(agentUser, inGroup, options = {}) {
        console.log(`[VICIDIAL-API] Transferring agent ${agentUser} to in-group ${inGroup}`);
        
        const params = {
            value: 'LOCAL_CLOSER',
            ingroup_choices: inGroup
        };

        if (options.phoneNumber) {
            params.phone_number = options.phoneNumber;
        }
        if (options.consultative) {
            params.consultative = options.consultative;
        }

        return await this.makeApiRequest(agentUser, 'transfer_conference', params);
    }

    /**
     * Start 3-way call with customer
     */
    async dialWithCustomer(agentUser, phoneNumber, options = {}) {
        console.log(`[VICIDIAL-API] Starting 3-way call for agent ${agentUser} with ${phoneNumber}`);
        
        const params = {
            value: 'DIAL_WITH_CUSTOMER',
            phone_number: phoneNumber
        };

        if (options.dialOverride) {
            params.dial_override = options.dialOverride;
        }
        if (options.cidChoice) {
            params.cid_choice = options.cidChoice;
        }
        if (options.groupAlias) {
            params.group_alias = options.groupAlias;
        }
        if (options.consultative) {
            params.consultative = options.consultative;
        }

        return await this.makeApiRequest(agentUser, 'transfer_conference', params);
    }

    /**
     * Leave 3-way call
     */
    async leave3WayCall(agentUser) {
        console.log(`[VICIDIAL-API] Agent ${agentUser} leaving 3-way call`);
        return await this.makeApiRequest(agentUser, 'transfer_conference', { value: 'LEAVE_3WAY_CALL' });
    }

    /**
     * Hangup transfer line
     */
    async hangupTransfer(agentUser) {
        console.log(`[VICIDIAL-API] Hanging up transfer line for agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'transfer_conference', { value: 'HANGUP_XFER' });
    }

    /**
     * Hangup both customer and transfer lines
     */
    async hangupBoth(agentUser) {
        console.log(`[VICIDIAL-API] Hanging up both lines for agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'transfer_conference', { value: 'HANGUP_BOTH' });
    }

    /**
     * Park customer call
     */
    async parkCustomer(agentUser) {
        console.log(`[VICIDIAL-API] Parking customer for agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'park_call', { value: 'PARK_CUSTOMER' });
    }

    /**
     * Grab customer from park
     */
    async grabCustomer(agentUser) {
        console.log(`[VICIDIAL-API] Grabbing customer from park for agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'park_call', { value: 'GRAB_CUSTOMER' });
    }

    /**
     * Send DTMF tones
     */
    async sendDTMF(agentUser, dtmfString) {
        console.log(`[VICIDIAL-API] Sending DTMF ${dtmfString} for agent ${agentUser}`);
        // Convert special characters: # = P, * = S, silence = Q
        const convertedDTMF = dtmfString.replace(/#/g, 'P').replace(/\*/g, 'S');
        return await this.makeApiRequest(agentUser, 'send_dtmf', { value: convertedDTMF });
    }

    /**
     * Manual dial number
     */
    async manualDial(agentUser, phoneNumber, options = {}) {
        console.log(`[VICIDIAL-API] Manual dialing ${phoneNumber} for agent ${agentUser}`);
        
        const params = { value: phoneNumber };
        
        if (options.leadId) {
            params.lead_id = options.leadId;
        }
        if (options.phoneCode) {
            params.phone_code = options.phoneCode;
        }
        if (options.search !== undefined) {
            params.search = options.search ? 'YES' : 'NO';
        }
        if (options.preview !== undefined) {
            params.preview = options.preview ? 'YES' : 'NO';
        }
        if (options.focus !== undefined) {
            params.focus = options.focus ? 'YES' : 'NO';
        }
        if (options.vendorId) {
            params.vendor_id = options.vendorId;
        }
        if (options.dialPrefix) {
            params.dial_prefix = options.dialPrefix;
        }
        if (options.groupAlias) {
            params.group_alias = options.groupAlias;
        }

        return await this.makeApiRequest(agentUser, 'external_dial', params);
    }

    /**
     * Logout agent
     */
    async logoutAgent(agentUser) {
        console.log(`[VICIDIAL-API] Logging out agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'logout', { value: 'LOGOUT' });
    }

    /**
     * Get calls in queue count
     */
    async getCallsInQueue(agentUser) {
        console.log(`[VICIDIAL-API] Getting calls in queue for agent ${agentUser}`);
        return await this.makeApiRequest(agentUser, 'calls_in_queue_count', { value: 'DISPLAY' });
    }

    /**
     * Get agent status and call information
     */
    async getAgentStatus(agentUser) {
        console.log(`[VICIDIAL-API] Getting agent status for ${agentUser}`);
        try {
            // Use the correct function to get actual agent status
            const url = this.buildApiUrl(agentUser, 'user_status', {});
            logger.info(`[VICIDIAL-API] Getting agent status for ${agentUser} | URL: ${url}`);
            
            const response = await axios.get(url, { timeout: 10000 });
            logger.info(`[VICIDIAL-API] Agent status response for ${agentUser}: ${response.data}`);
            
            // Parse the response to extract actual status
            let actualStatus = 'UNKNOWN';
            if (typeof response.data === 'string') {
                if (response.data.includes('READY')) {
                    actualStatus = 'READY';
                } else if (response.data.includes('PAUSED')) {
                    actualStatus = 'PAUSED';
                } else if (response.data.includes('INCALL')) {
                    actualStatus = 'INCALL';
                } else if (response.data.includes('DISPO')) {
                    actualStatus = 'DISPO';
                }
            }
            
            return { 
                success: true, 
                status: actualStatus, 
                rawResponse: response.data 
            };
        } catch (error) {
            logger.error(`[VICIDIAL-API] Error getting agent status for ${agentUser}:`, {
                message: error.message,
                response: error.response ? error.response.data : null,
                status: error.response ? error.response.status : null,
            });
            return { success: false, error: error.message };
        }
    }

    /**
     * Check if agent is ready for calls
     */
    async isAgentReady(agentUser) {
        console.log(`[VICIDIAL-API] Checking if agent ${agentUser} is ready for calls`);
        try {
            // Try to get agent status
            const statusResult = await this.getAgentStatus(agentUser);
            
            if (statusResult.success) {
                // Parse the status response to determine if agent is ready
                const status = statusResult.status;
                const isReady = typeof status === 'string' && 
                    (status.includes('READY') || status.includes('AVAILABLE') || !status.includes('PAUSED'));
                
                return { success: true, isReady, status };
            } else {
                // If we can't get status, assume agent is ready (fallback)
                return { success: true, isReady: true, status: 'UNKNOWN' };
            }
        } catch (error) {
            logger.error(`[VICIDIAL-API] Error checking agent readiness for ${agentUser}:`, error.message);
            // Fallback: assume agent is ready
            return { success: true, isReady: true, status: 'FALLBACK' };
        }
    }

    /**
     * Complete call flow: hangup, disposition, and resume
     */
    async completeCallFlow(agentUser, disposition, options = {}) {
        console.log(`[VICIDIAL-API] Starting complete call flow for agent ${agentUser} with disposition ${disposition}`);
        
        const results = {
            hangup: null,
            disposition: null,
            resume: null
        };

        try {
            // Step 1: Hangup the call
            results.hangup = await this.hangupCall(agentUser);
            if (!results.hangup.success) {
                console.error(`[VICIDIAL-API] Failed to hangup call for agent ${agentUser}`);
            }

            // Step 2: Set disposition
            results.disposition = await this.setCallDisposition(agentUser, disposition, options);
            if (!results.disposition.success) {
                console.error(`[VICIDIAL-API] Failed to set disposition for agent ${agentUser}`);
            }

            // Step 3: Resume agent (make ready for next call)
            results.resume = await this.resumeAgent(agentUser);
            if (!results.resume.success) {
                console.error(`[VICIDIAL-API] Failed to resume agent ${agentUser}`);
            }

            console.log(`[VICIDIAL-API] Complete call flow finished for agent ${agentUser}`);
            return {
                success: results.hangup.success && results.disposition.success && results.resume.success,
                results
            };

        } catch (error) {
            console.error(`[VICIDIAL-API] Error in complete call flow for agent ${agentUser}:`, error.message);
            return {
                success: false,
                error: error.message,
                results
            };
        }
    }

    /**
     * Force agent to ready state (aggressive activation)
     */
    async forceAgentReady(agentUser) {
        console.log(`[VICIDIAL-API] Force activating agent ${agentUser} to READY state`);
        
        const results = [];
        
        // Try multiple approaches to ensure agent becomes ready
        try {
            // First attempt: Direct resume
            const resumeResult = await this.resumeAgent(agentUser);
            results.push({ method: 'resume', result: resumeResult });

            if (resumeResult.success) {
                console.log(`[VICIDIAL-API] Agent ${agentUser} successfully set to READY via resume`);
                return { success: true, method: 'resume', results };
            }

            // If resume failed, wait a moment and try again
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            const resumeRetry = await this.resumeAgent(agentUser);
            results.push({ method: 'resume_retry', result: resumeRetry });

            if (resumeRetry.success) {
                console.log(`[VICIDIAL-API] Agent ${agentUser} successfully set to READY via resume retry`);
                return { success: true, method: 'resume_retry', results };
            }

            console.error(`[VICIDIAL-API] Failed to force agent ${agentUser} to READY state`);
            return { success: false, results };

        } catch (error) {
            console.error(`[VICIDIAL-API] Error forcing agent ${agentUser} to ready:`, error.message);
            return { success: false, error: error.message, results };
        }
    }

    /**
     * Set agent to READY (RESUME) using external_pause API call
     * @param {string} agentUser - The Vicidial agent user ID
     * @returns {Promise<{success: boolean, response: any}>}
     */
    async setAgentReady(agentUser) {
try {
            // Use the buildApiUrl method to ensure correct URL construction
            const url = this.buildApiUrl(agentUser, 'external_pause', { value: 'RESUME' });
            logger.info(`[VICIDIAL-API] Making request: external_pause (RESUME) for agent ${agentUser} | URL: ${url}`);
            
            const response = await axios.get(url, { timeout: 10000 });
            logger.info(`[VICIDIAL-API] Response for agent ${agentUser}: ${JSON.stringify(response.data, null, 2)}`);
            if(response.status !== 200) {
                logger.error(`[VICIDIAL-API] Non-success status code: ${response.status}`);
            }
            
            if (typeof response.data === 'string' && response.data.includes('SUCCESS')) {
                return { success: true, response: response.data };
            } else {
                logger.error(`[VICIDIAL-API] Failed to set agent ${agentUser} to READY: ${response.data}`);
                return { success: false, response: response.data };
            }
        } catch (error) {
logger.error(`[VICIDIAL-API] Error making external_pause (RESUME) request for agent ${agentUser}:`, {
                message: error.message,
                response: error.response ? JSON.stringify(error.response.data, null, 2) : null,
                status: error.response ? error.response.status : null,
                headers: error.response ? JSON.stringify(error.response.headers, null, 2) : null,
                stack: error.stack,
            });
            return { success: false, response: error.message };
        }
    }

    /**
     * Get webserver information
     */
    async getWebserverInfo() {
        console.log('[VICIDIAL-API] Getting webserver information');
        return await this.makeApiRequest('', 'webserver');
    }

    /**
     * Test API connectivity
     */
    async testConnection() {
        console.log('[VICIDIAL-API] Testing API connection');
        
        try {
            const versionResult = await this.getVersion();
            if (versionResult.success) {
                console.log('[VICIDIAL-API] Connection test successful');
                return { success: true, version: versionResult.data };
            } else {
                console.error('[VICIDIAL-API] Connection test failed');
                return { success: false, error: 'Failed to get version' };
            }
        } catch (error) {
            console.error('[VICIDIAL-API] Connection test error:', error.message);
            return { success: false, error: error.message };
        }
    }
}

module.exports = new VicidialApiService();
