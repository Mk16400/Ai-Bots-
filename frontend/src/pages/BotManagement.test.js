import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import BotManagement from './BotManagement';
import toast from 'react-hot-toast';

// Mock the API service
jest.mock('../services/apiService', () => ({
  apiService: {
    get: jest.fn(),
    post: jest.fn(),
    delete: jest.fn(),
    put: jest.fn(),
  },
}));

import { apiService } from '../services/apiService';

// Mock toast notifications
jest.mock('react-hot-toast', () => ({
  success: jest.fn(),
  error: jest.fn(),
  loading: jest.fn(),
  dismiss: jest.fn(),
}));

describe('BotManagement', () => {
  const mockBots = [
    {
      _id: 'bot-1',
      name: 'Test Bot',
      description: 'Test Bot Description',
      voice: 'en-US-Wavenet-A',
      language: 'en-US',
      greetingText: 'Hello, welcome!',
      isActive: true,
      intents: [],
    },
  ];

  const mockVoices = [
    {
      id: 'en-US-Wavenet-A',
      description: 'US English WaveNet voice A',
    },
    {
      id: 'en-US-Wavenet-B',
      description: 'US English WaveNet voice B',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders loading state initially', () => {
    apiService.get.mockImplementation(() => new Promise(() => {})); // Never resolves
    
    render(<BotManagement />);
    
    expect(screen.getByText('Loading bots...')).toBeInTheDocument();
  });

  it('renders bot management with bots and voices', async () => {
    apiService.get
      .mockResolvedValueOnce({ data: mockBots })
      .mockResolvedValueOnce({ data: mockVoices });

    render(<BotManagement />);

    await waitFor(() => {
      expect(screen.getByText('Bot Management')).toBeInTheDocument();
    });

    // Check if bots are rendered
    expect(screen.getByText('Test Bot')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('handles API error gracefully', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    
    apiService.get.mockRejectedValue(new Error('API Error'));

    render(<BotManagement />);

    await waitFor(() => {
      expect(screen.getByText('Bot Management')).toBeInTheDocument();
    });

    expect(consoleSpy).toHaveBeenCalledWith('Error fetching bots:', expect.any(Error));
    
    consoleSpy.mockRestore();
  });

  it('matches snapshot', async () => {
    apiService.get
      .mockResolvedValueOnce({ data: mockBots })
      .mockResolvedValueOnce({ data: mockVoices });

    const { container } = render(<BotManagement />);

    await waitFor(() => {
      expect(screen.getByText('Bot Management')).toBeInTheDocument();
    });

    expect(container).toMatchSnapshot();
  });
});

