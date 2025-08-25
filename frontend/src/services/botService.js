import authService from './authService';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

class BotService {
  async getAllBots() {
    try {
      const response = await fetch(`${API_BASE_URL}/bots`, {
        method: 'GET',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin or agent access required.');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch bots');
      }

      const data = await response.json();
      return data.bots;
    } catch (error) {
      console.error('Error fetching bots:', error);
      throw error;
    }
  }

  async getBot(botId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/${botId}`, {
        method: 'GET',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Bot not found');
        }
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin or agent access required.');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch bot');
      }

      const data = await response.json();
      return data.bot;
    } catch (error) {
      console.error('Error fetching bot:', error);
      throw error;
    }
  }

  async createBot(botData) {
    try {
      // Ensure script is properly formatted for bot speaking sessions
      if (botData.script && typeof botData.script === 'string') {
        // Convert string script to structured format if needed
        const scriptLines = botData.script.split('\n').filter(line => line.trim());
        if (!botData.scriptSteps || !Array.isArray(botData.scriptSteps)) {
          // Create structured script steps if not provided
          const scriptSteps = scriptLines.map((line, index) => ({
            id: index + 1,
            message: line,
            expectedResponse: 'general',
            actions: ['continue']
          }));
          
          botData.script = {
            steps: scriptSteps,
            welcome: scriptLines[0] || 'Hello! How can I help you today?'
          };
        }
      }
      
      const response = await fetch(`${API_BASE_URL}/bots`, {
        method: 'POST',
        headers: authService.getAuthHeaders(),
        body: JSON.stringify(botData)
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin access required.');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create bot');
      }

      const data = await response.json();
      return data.bot;
    } catch (error) {
      console.error('Error creating bot:', error);
      throw error;
    }
  }

  async updateBot(botId, updates) {
    try {
      // Ensure script is properly formatted for bot speaking sessions
      if (updates.script && typeof updates.script === 'string') {
        // Convert string script to structured format if needed
        const scriptLines = updates.script.split('\n').filter(line => line.trim());
        if (!updates.scriptSteps || !Array.isArray(updates.scriptSteps)) {
          // Create structured script steps if not provided
          const scriptSteps = scriptLines.map((line, index) => ({
            id: index + 1,
            message: line,
            expectedResponse: 'general',
            actions: ['continue']
          }));
          
          updates.script = {
            steps: scriptSteps,
            welcome: scriptLines[0] || 'Hello! How can I help you today?'
          };
        }
      }
      
      const response = await fetch(`${API_BASE_URL}/bots/${botId}`, {
        method: 'PUT',
        headers: authService.getAuthHeaders(),
        body: JSON.stringify(updates)
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin access required.');
        }
        if (response.status === 404) {
          throw new Error('Bot not found');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update bot');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error updating bot:', error);
      throw error;
    }
  }

  async deleteBot(botId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/${botId}`, {
        method: 'DELETE',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin access required.');
        }
        if (response.status === 404) {
          throw new Error('Bot not found');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete bot');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error deleting bot:', error);
      throw error;
    }
  }

  async startBot(botId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/${botId}/start`, {
        method: 'POST',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin access required.');
        }
        if (response.status === 404) {
          throw new Error('Bot not found');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to start bot');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error starting bot:', error);
      throw error;
    }
  }

  async stopBot(botId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/${botId}/stop`, {
        method: 'POST',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin access required.');
        }
        if (response.status === 404) {
          throw new Error('Bot not found');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to stop bot');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error stopping bot:', error);
      throw error;
    }
  }

  async getActiveBots() {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/status/active`, {
        method: 'GET',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin or agent access required.');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch active bots');
      }

      const data = await response.json();
      return data.activeBots;
    } catch (error) {
      console.error('Error fetching active bots:', error);
      throw error;
    }
  }

  async getBotStats(botId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/${botId}/stats`, {
        method: 'GET',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin or agent access required.');
        }
        if (response.status === 404) {
          throw new Error('Bot not active');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch bot stats');
      }

      const data = await response.json();
      return data.stats;
    } catch (error) {
      console.error('Error fetching bot stats:', error);
      throw error;
    }
  }

  /**
   * Get active bot sessions
   * @returns {Promise<Array>} - Array of active bot sessions
   */
  async getActiveSessions() {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/sessions/active`, {
        method: 'GET',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin or agent access required.');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch active bot sessions');
      }

      const data = await response.json();
      return data.sessions;
    } catch (error) {
      console.error('Error fetching active bot sessions:', error);
      throw error;
    }
  }

  /**
   * Get session details for a specific bot session
   * @param {string} sessionId - The ID of the bot session
   * @returns {Promise<Object>} - Session details
   */
  async getSessionDetails(sessionId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/sessions/${sessionId}`, {
        method: 'GET',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin or agent access required.');
        }
        if (response.status === 404) {
          throw new Error('Session not found');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch session details');
      }

      const data = await response.json();
      return data.session;
    } catch (error) {
      console.error('Error fetching session details:', error);
      throw error;
    }
  }

  /**
   * End a bot session
   * @param {string} sessionId - The ID of the bot session
   * @returns {Promise<Object>} - Result of ending the session
   */
  async endSession(sessionId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/sessions/${sessionId}/end`, {
        method: 'POST',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin or agent access required.');
        }
        if (response.status === 404) {
          throw new Error('Session not found');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to end session');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error ending bot session:', error);
      throw error;
    }
  }

  async getVoicePresets() {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/config/voices`, {
        method: 'GET',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin or agent access required.');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch voice presets');
      }

      const data = await response.json();
      return data.voices;
    } catch (error) {
      console.error('Error fetching voice presets:', error);
      throw error;
    }
  }

  async assignBotToAgent(botId, agentId, campaignId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/${botId}/assign`, {
        method: 'POST',
        headers: authService.getAuthHeaders(),
        body: JSON.stringify({ agentId, campaignId })
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin access required.');
        }
        if (response.status === 404) {
          throw new Error('Bot not found');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to assign bot to agent');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error assigning bot to agent:', error);
      throw error;
    }
  }

  async unassignBotFromAgent(botId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bots/${botId}/unassign`, {
        method: 'POST',
        headers: authService.getAuthHeaders()
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required. Please log in.');
        }
        if (response.status === 403) {
          throw new Error('Access denied. Admin access required.');
        }
        if (response.status === 404) {
          throw new Error('Bot not found');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to unassign bot from agent');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error unassigning bot from agent:', error);
      throw error;
    }
  }
}

export default new BotService();
