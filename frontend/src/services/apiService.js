import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add authorization token
apiClient.interceptors.request.use(
  (config) => {
    // Try both token keys to be safe
    const token = localStorage.getItem('authToken') || localStorage.getItem('token');
    if (token) {
      // Clean up token if it has extra quotes or whitespace
      const cleanToken = token.replace(/^"+|"+$/g, '').trim();
      config.headers.Authorization = `Bearer ${cleanToken}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('vicidialSession');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const apiService = {
  // Auth endpoints
  login: (credentials) => apiClient.post('/auth/login', credentials),
  logout: () => apiClient.post('/auth/logout'),
  verifyToken: () => apiClient.get('/auth/verify'),
  
  // Bot endpoints
  getBots: () => apiClient.get('/bots'),
  getBot: (id) => apiClient.get(`/bots/${id}`),
  createBot: (data) => apiClient.post('/bots', data),
  updateBot: (id, data) => apiClient.put(`/bots/${id}`, data),
  deleteBot: (id) => apiClient.delete(`/bots/${id}`),
  startBot: (id) => apiClient.post(`/bots/${id}/start`),
  stopBot: (id) => apiClient.post(`/bots/${id}/stop`),
  
  // Campaign endpoints
  getCampaigns: () => apiClient.get('/campaigns'),
  getCampaign: (id) => apiClient.get(`/campaigns/${id}`),
  
  // Agent endpoints
  getAgents: () => apiClient.get('/agents'),
  getAgent: (id) => apiClient.get(`/agents/${id}`),
  
  // Vicidial endpoints
  getVicidialCampaigns: () => apiClient.get('/vicidial/campaigns'),
  getVicidialAgents: () => apiClient.get('/vicidial/agents'),
  getVicidialUsers: () => apiClient.get('/vicidial/users'),
  
  // Dashboard endpoints
  getDashboardStats: () => apiClient.get('/dashboard/stats'),
  
  // Bot Assignment endpoints
  getBotAssignments: (params = {}) => apiClient.get('/bot-assignments', { params }),
  getBotAssignment: (id) => apiClient.get(`/bot-assignments/${id}`),
  assignBotToAgent: (data) => apiClient.post(`/bots/${data.botId}/assign-agent`, { agentId: data.agentId, campaign: data.campaignId, agentPassword: data.agentPassword }),
  unassignBot: (assignmentId) => apiClient.post(`/bot-assignments/unassign/${assignmentId}`),
  handleCallAction: (data) => apiClient.post('/bot-assignments/call-action', data),
  simulateCall: (data) => apiClient.post('/bot-assignments/simulate-call', data),
  getAvailableAgents: () => apiClient.get('/bot-assignments/agents/available'),
  getAvailableCampaigns: () => apiClient.get('/bot-assignments/campaigns/available'),
  getAssignmentStatistics: (assignmentId) => apiClient.get(`/bot-assignments/statistics/${assignmentId}`),
  updateAssignmentSettings: (assignmentId, data) => apiClient.put(`/bot-assignments/${assignmentId}/settings`, data),
  
  // Quick assign - Create and assign bot to agent in one step
  createAndAssignBot: (data) => apiClient.post('/quick-assign', {
    botId: data.botConfig?.name || 'quick-bot',
    agentId: data.agentId,
    campaignId: data.campaign || '001'
  }),
  
  // Bot status and control endpoints
  getBotStatus: (botId) => apiClient.get(`/bots/${botId}/status`),
  stopBotDialing: (botId) => apiClient.post(`/bots/${botId}/stop`),
  
  // Enhanced bot assignment with activation
  assignBotWithActivation: (botId, data) => apiClient.post(`/bots/${botId}/assign-with-activation`, data),
  quickAssignBot: (data) => apiClient.post('/quick-assign', data),
  
  // Agent activation endpoints
  forceAgentReady: (agentId) => apiClient.post(`/force-agent-ready/${agentId}`),
  testAgentReady: (agentId) => apiClient.post(`/test-agent-ready/${agentId}`),
  aggressiveActivateAgent: (agentId) => apiClient.post(`/aggressive-activate/${agentId}`),
  emergencyActivateAll: () => apiClient.post('/emergency-activate-all'),
  
  // System status and monitoring endpoints
  getBotActivationStatus: () => apiClient.get('/bot-activation-status'),
  getStatusWithAutofix: () => apiClient.get('/status-with-autofix'),
  setDialerLevel: (data) => apiClient.post('/set-dialer-level', data),
  
  // Diagnostic endpoints
  getQuickDiagnostic: () => apiClient.get('/diagnostic/quick'),
  getComprehensiveDiagnostic: () => apiClient.get('/diagnostic/comprehensive'),
  
  // Manual bot session trigger
  triggerEnhancedBotSession: (data) => apiClient.post('/trigger-enhanced-bot-session', data),
};

export default apiService;
