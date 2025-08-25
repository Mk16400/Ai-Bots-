import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import Dashboard from './Dashboard';

// Mock the API service
jest.mock('../services/apiService', () => ({
  apiService: {
    get: jest.fn(),
  },
}));

import { apiService } from '../services/apiService';

describe('Dashboard', () => {
  const mockStats = {
    totalBots: 5,
    activeBots: 3,
    totalCampaigns: 2,
    activeCampaigns: 1,
    totalAgents: 10,
    onlineAgents: 7,
    totalCalls: 150,
    successfulCalls: 120,
  };

  const mockActivity = [
    {
      timestamp: '2024-01-15T10:00:00Z',
      type: 'Bot Created',
      status: 'success',
      details: 'Customer Service Bot created successfully',
    },
    {
      timestamp: '2024-01-15T09:30:00Z',
      type: 'Campaign Started',
      status: 'success',
      details: 'Sales Campaign started with 3 agents',
    },
    {
      timestamp: '2024-01-15T09:00:00Z',
      type: 'Agent Login',
      status: 'error',
      details: 'Agent 8001 failed to login',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders loading state initially', () => {
    apiService.get.mockImplementation(() => new Promise(() => {})); // Never resolves
    
    render(<Dashboard />);
    
    expect(screen.getByText('Loading Dashboard...')).toBeInTheDocument();
  });

  it('renders dashboard with stats and activity', async () => {
    apiService.get
      .mockResolvedValueOnce({ data: mockStats })
      .mockResolvedValueOnce({ data: mockActivity });

    render(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });

    // Check if stats are rendered
    expect(screen.getByText('Total Bots')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('Active Bots')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Total Campaigns')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Total Agents')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText('Online Agents')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('Total Calls')).toBeInTheDocument();
    expect(screen.getByText('150')).toBeInTheDocument();
    expect(screen.getByText('Successful Calls')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
  });

  it('renders recent activity table', async () => {
    apiService.get
      .mockResolvedValueOnce({ data: mockStats })
      .mockResolvedValueOnce({ data: mockActivity });

    render(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    });

    // Check if activity items are rendered
    expect(screen.getByText('Bot Created')).toBeInTheDocument();
    expect(screen.getByText('Campaign Started')).toBeInTheDocument();
    expect(screen.getByText('Agent Login')).toBeInTheDocument();
    expect(screen.getByText('Customer Service Bot created successfully')).toBeInTheDocument();
  });

  it('renders quick actions buttons', async () => {
    apiService.get
      .mockResolvedValueOnce({ data: mockStats })
      .mockResolvedValueOnce({ data: mockActivity });

    render(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Quick Actions')).toBeInTheDocument();
    });

    expect(screen.getByText('Create New Bot')).toBeInTheDocument();
    expect(screen.getByText('Start Campaign')).toBeInTheDocument();
    expect(screen.getByText('View Reports')).toBeInTheDocument();
    expect(screen.getByText('Manage Agents')).toBeInTheDocument();
  });

  it('handles API error gracefully', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    
    apiService.get.mockRejectedValue(new Error('API Error'));

    render(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });

    expect(consoleSpy).toHaveBeenCalledWith('Error fetching dashboard data:', expect.any(Error));
    
    consoleSpy.mockRestore();
  });

  it('calls correct API endpoints', async () => {
    apiService.get
      .mockResolvedValueOnce({ data: mockStats })
      .mockResolvedValueOnce({ data: mockActivity });

    render(<Dashboard />);

    await waitFor(() => {
      expect(apiService.get).toHaveBeenCalledWith('/api/dashboard/stats');
      expect(apiService.get).toHaveBeenCalledWith('/api/dashboard/activity');
    });
  });

  it('formats activity timestamps correctly', async () => {
    apiService.get
      .mockResolvedValueOnce({ data: mockStats })
      .mockResolvedValueOnce({ data: mockActivity });

    render(<Dashboard />);

    await waitFor(() => {
      // Check if the timestamp is formatted (the exact format depends on locale)
      expect(screen.getByText(/1\/15\/2024/)).toBeInTheDocument();
    });
  });

  it('displays activity status with correct styling', async () => {
    apiService.get
      .mockResolvedValueOnce({ data: mockStats })
      .mockResolvedValueOnce({ data: mockActivity });

    render(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('success')).toBeInTheDocument();
      expect(screen.getByText('error')).toBeInTheDocument();
    });
  });

  it('matches snapshot', async () => {
    apiService.get
      .mockResolvedValueOnce({ data: mockStats })
      .mockResolvedValueOnce({ data: mockActivity });

    const { container } = render(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });

    expect(container).toMatchSnapshot();
  });
});
