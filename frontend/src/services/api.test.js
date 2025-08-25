import axios from 'axios';
import { authAPI, botAPI, vicidialAPI, campaignAPI, agentAPI, ttsAPI, sttAPI, handleAPIError } from './api';
import toast from 'react-hot-toast';

// Mock axios
jest.mock('axios');
const mockedAxios = axios;

describe('API Service', () => {
  const mockCreate = jest.fn();
  
  beforeEach(() => {
    mockedAxios.create.mockReturnValue({
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
      interceptors: {
        request: { use: jest.fn() },
        response: { use: jest.fn() },
      },
    });
  });

  describe('authAPI', () => {
    it('should call login endpoint with correct parameters', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { token: 'test-token', user: { username: 'test' } } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      const credentials = { username: 'test', password: 'password' };
      await authAPI.login(credentials);

      expect(mockApi.post).toHaveBeenCalledWith('/auth/login', credentials);
    });

    it('should call logout endpoint', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { success: true } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await authAPI.logout();

      expect(mockApi.post).toHaveBeenCalledWith('/auth/logout');
    });

    it('should call verify endpoint', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { user: { username: 'test' } } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await authAPI.verify();

      expect(mockApi.get).toHaveBeenCalledWith('/auth/verify');
    });
  });

  describe('botAPI', () => {
    it('should get all bots', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { bots: [] } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await botAPI.getAll();

      expect(mockApi.get).toHaveBeenCalledWith('/bots');
    });

    it('should get bot by ID', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { bot: { id: 'test-id' } } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await botAPI.getById('test-id');

      expect(mockApi.get).toHaveBeenCalledWith('/bots/test-id');
    });

    it('should create a bot', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { bot: { id: 'new-bot' } } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      const botData = { name: 'Test Bot', description: 'Test Description' };
      await botAPI.create(botData);

      expect(mockApi.post).toHaveBeenCalledWith('/bots', botData);
    });

    it('should update a bot', async () => {
      const mockApi = {
        put: jest.fn().mockResolvedValue({ data: { bot: { id: 'test-id' } } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      const updateData = { name: 'Updated Bot' };
      await botAPI.update('test-id', updateData);

      expect(mockApi.put).toHaveBeenCalledWith('/bots/test-id', updateData);
    });

    it('should delete a bot', async () => {
      const mockApi = {
        delete: jest.fn().mockResolvedValue({ data: { success: true } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await botAPI.delete('test-id');

      expect(mockApi.delete).toHaveBeenCalledWith('/bots/test-id');
    });

    it('should start a bot', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { message: 'Bot started' } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await botAPI.start('test-id');

      expect(mockApi.post).toHaveBeenCalledWith('/bots/test-id/start');
    });

    it('should stop a bot', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { message: 'Bot stopped' } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await botAPI.stop('test-id');

      expect(mockApi.post).toHaveBeenCalledWith('/bots/test-id/stop');
    });

    it('should assign bot to agent', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { assignment: { botId: 'test-id', agentId: 'agent-id' } } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      const assignmentData = { agentId: 'agent-id', campaignId: 'campaign-id' };
      await botAPI.assign('test-id', assignmentData);

      expect(mockApi.post).toHaveBeenCalledWith('/bots/test-id/assign', assignmentData);
    });

    it('should get bot statistics', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { stats: { callsHandled: 10 } } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await botAPI.getStats('test-id');

      expect(mockApi.get).toHaveBeenCalledWith('/bots/test-id/stats');
    });

    it('should get available voices', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { voices: [] } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await botAPI.getVoices();

      expect(mockApi.get).toHaveBeenCalledWith('/bots/config/voices');
    });
  });

  describe('vicidialAPI', () => {
    it('should get campaigns', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { campaigns: [] } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await vicidialAPI.getCampaigns();

      expect(mockApi.get).toHaveBeenCalledWith('/vicidial/campaigns');
    });

    it('should get agents', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { agents: [] } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await vicidialAPI.getAgents();

      expect(mockApi.get).toHaveBeenCalledWith('/vicidial/agents');
    });

    it('should get call status', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { status: 'available' } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await vicidialAPI.getCallStatus();

      expect(mockApi.get).toHaveBeenCalledWith('/vicidial/call-status');
    });

    it('should perform call action', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { success: true } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      const actionData = { action: 'hangup', callId: 'call-123' };
      await vicidialAPI.performCallAction(actionData);

      expect(mockApi.post).toHaveBeenCalledWith('/vicidial/call-action', actionData);
    });
  });

  describe('campaignAPI', () => {
    it('should get all campaigns', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { campaigns: [] } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await campaignAPI.getAll();

      expect(mockApi.get).toHaveBeenCalledWith('/campaigns');
    });

    it('should get campaign summary', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { summary: {} } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await campaignAPI.getSummary();

      expect(mockApi.get).toHaveBeenCalledWith('/campaigns/summary/stats');
    });
  });

  describe('agentAPI', () => {
    it('should get all agents', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { agents: [] } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await agentAPI.getAll();

      expect(mockApi.get).toHaveBeenCalledWith('/agents');
    });

    it('should get agent summary', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { summary: {} } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await agentAPI.getSummary();

      expect(mockApi.get).toHaveBeenCalledWith('/agents/summary/stats');
    });

    it('should get agent bots', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { bots: [] } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await agentAPI.getBots('agent-id');

      expect(mockApi.get).toHaveBeenCalledWith('/agents/agent-id/bots');
    });
  });

  describe('ttsAPI', () => {
    it('should synthesize text', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { audioData: 'base64-audio' } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      const ttsData = { text: 'Hello world', voice: 'en-US-Standard-A' };
      await ttsAPI.synthesize(ttsData);

      expect(mockApi.post).toHaveBeenCalledWith('/tts/synthesize', ttsData);
    });

    it('should get available voices', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { voices: [] } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await ttsAPI.getVoices();

      expect(mockApi.get).toHaveBeenCalledWith('/tts/voices');
    });

    it('should test TTS', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { success: true } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      const testData = { text: 'Test', voice: 'en-US-Standard-A' };
      await ttsAPI.test(testData);

      expect(mockApi.post).toHaveBeenCalledWith('/tts/test', testData);
    });
  });

  describe('sttAPI', () => {
    it('should recognize speech', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { transcript: 'Hello world' } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      const audioData = { audio: 'base64-audio' };
      await sttAPI.recognize(audioData);

      expect(mockApi.post).toHaveBeenCalledWith('/stt/recognize', audioData);
    });

    it('should start streaming', async () => {
      const mockApi = {
        post: jest.fn().mockResolvedValue({ data: { sessionId: 'session-123' } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      const streamData = { language: 'en-US' };
      await sttAPI.startStream(streamData);

      expect(mockApi.post).toHaveBeenCalledWith('/stt/stream/start', streamData);
    });

    it('should get active sessions', async () => {
      const mockApi = {
        get: jest.fn().mockResolvedValue({ data: { sessions: [] } }),
      };
      mockedAxios.create.mockReturnValue(mockApi);

      await sttAPI.getActiveSessions();

      expect(mockApi.get).toHaveBeenCalledWith('/stt/active-sessions');
    });
  });

  describe('handleAPIError', () => {
    it('should handle error with response data', () => {
      const error = {
        response: {
          data: {
            message: 'Test error message',
          },
        },
      };

      const result = handleAPIError(error);
      expect(result).toBe('Test error message');
    });

    it('should handle error with error message', () => {
      const error = {
        message: 'Network error',
      };

      const result = handleAPIError(error);
      expect(result).toBe('Network error');
    });

    it('should handle error with no message', () => {
      const error = {};

      const result = handleAPIError(error);
      expect(result).toBe('An error occurred');
    });
  });
});
