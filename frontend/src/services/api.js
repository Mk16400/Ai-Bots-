import axios from 'axios';
import toast from 'react-hot-toast';

// Create axios instance with base configuration
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    const message = error.response?.data?.message || error.message || 'An error occurred';
    
    if (error.response?.status === 401) {
      // Unauthorized - clear token and redirect to login
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    } else if (error.response?.status >= 500) {
      toast.error('Server error. Please try again later.');
    } else {
      toast.error(message);
    }
    
    return Promise.reject(error);
  }
);

// Auth API calls
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  logout: () => api.post('/auth/logout'),
  verify: () => api.get('/auth/verify'),
};

// Bot API calls
export const botAPI = {
  getAll: () => api.get('/bots'),
  getById: (id) => api.get(`/bots/${id}`),
  create: (data) => api.post('/bots', data),
  update: (id, data) => api.put(`/bots/${id}`, data),
  delete: (id) => api.delete(`/bots/${id}`),
  start: (id) => api.post(`/bots/${id}/start`),
  stop: (id) => api.post(`/bots/${id}/stop`),
  assign: (id, data) => api.post(`/bots/${id}/assign`, data),
  unassign: (id) => api.post(`/bots/${id}/unassign`),
  getStats: (id) => api.get(`/bots/${id}/stats`),
  getActive: () => api.get('/bots/status/active'),
  getVoices: () => api.get('/bots/config/voices'),
};

// Vicidial API calls
export const vicidialAPI = {
  getCampaigns: () => api.get('/vicidial/campaigns'),
  getAgents: () => api.get('/vicidial/agents'),
  getCallStatus: () => api.get('/vicidial/call-status'),
  performCallAction: (data) => api.post('/vicidial/call-action', data),
  testConnection: () => api.get('/vicidial/test-connection'),
  getSessionInfo: () => api.get('/vicidial/session-info'),
};

// Campaign API calls
export const campaignAPI = {
  getAll: () => api.get('/campaigns'),
  getById: (id) => api.get(`/campaigns/${id}`),
  getSummary: () => api.get('/campaigns/summary/stats'),
};

// Agent API calls
export const agentAPI = {
  getAll: () => api.get('/agents'),
  getById: (id) => api.get(`/agents/${id}`),
  getSummary: () => api.get('/agents/summary/stats'),
  getBots: (id) => api.get(`/agents/${id}/bots`),
  getAvailable: () => api.get('/agents/available/list'),
};

// TTS API calls
export const ttsAPI = {
  synthesize: (data) => api.post('/tts/synthesize', data),
  synthesizeSSML: (data) => api.post('/tts/synthesize-ssml', data),
  getVoices: () => api.get('/tts/voices'),
  getCacheStats: () => api.get('/tts/cache-stats'),
  clearCache: () => api.post('/tts/clear-cache'),
  test: (data) => api.post('/tts/test', data),
};

// STT API calls
export const sttAPI = {
  recognize: (data) => api.post('/stt/recognize', data),
  startStream: (data) => api.post('/stt/stream/start', data),
  sendAudio: (data) => api.post('/stt/stream/audio', data),
  stopStream: () => api.post('/stt/stream/stop'),
  getResults: () => api.get('/stt/stream/results'),
  getActiveSessions: () => api.get('/stt/active-sessions'),
};

// Utility function to handle API errors
export const handleAPIError = (error) => {
  const message = error.response?.data?.message || error.message || 'An error occurred';
  console.error('API Error:', error);
  return message;
};

export default api;
