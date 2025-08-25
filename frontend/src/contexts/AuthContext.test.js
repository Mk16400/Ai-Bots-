import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';
import { authAPI } from '../services/api';
import toast from 'react-hot-toast';

// Mock the API
jest.mock('../services/api', () => ({
  authAPI: {
    login: jest.fn(),
    logout: jest.fn(),
    verify: jest.fn(),
  },
}));

// Test component to access auth context
const TestComponent = () => {
  const { 
    user, 
    isAuthenticated, 
    loading, 
    error, 
    login, 
    logout, 
    verifyToken, 
    clearError 
  } = useAuth();

  return (
    <div>
      <div data-testid="user">{user?.username || 'No user'}</div>
      <div data-testid="authenticated">{isAuthenticated ? 'Yes' : 'No'}</div>
      <div data-testid="loading">{loading ? 'Loading' : 'Not loading'}</div>
      <div data-testid="error">{error || 'No error'}</div>
      <button onClick={() => login({ username: 'test', password: 'test' })}>
        Login
      </button>
      <button onClick={logout}>Logout</button>
      <button onClick={verifyToken}>Verify</button>
      <button onClick={clearError}>Clear Error</button>
    </div>
  );
};

const renderWithAuth = () => {
  return render(
    <AuthProvider>
      <TestComponent />
    </AuthProvider>
  );
};

describe('AuthContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  it('should provide initial state', () => {
    renderWithAuth();
    
    expect(screen.getByTestId('user')).toHaveTextContent('No user');
    expect(screen.getByTestId('authenticated')).toHaveTextContent('No');
    expect(screen.getByTestId('error')).toHaveTextContent('No error');
  });

  it('should handle successful login', async () => {
    const mockResponse = {
      data: {
        token: 'test-token',
        user: { username: 'testuser', userType: 'admin' }
      }
    };
    
    authAPI.login.mockResolvedValueOnce(mockResponse);
    
    renderWithAuth();
    
    fireEvent.click(screen.getByText('Login'));
    
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('testuser');
      expect(screen.getByTestId('authenticated')).toHaveTextContent('Yes');
    });
    
    expect(localStorage.setItem).toHaveBeenCalledWith('token', 'test-token');
    expect(localStorage.setItem).toHaveBeenCalledWith('user', JSON.stringify(mockResponse.data.user));
    expect(toast.success).toHaveBeenCalledWith('Welcome back, testuser!');
  });

  it('should handle login failure', async () => {
    const mockError = {
      response: {
        data: {
          message: 'Invalid credentials'
        }
      }
    };
    
    authAPI.login.mockRejectedValueOnce(mockError);
    
    renderWithAuth();
    
    fireEvent.click(screen.getByText('Login'));
    
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Invalid credentials');
      expect(screen.getByTestId('authenticated')).toHaveTextContent('No');
    });
  });

  it('should handle logout', async () => {
    // Setup authenticated state
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('user', JSON.stringify({ username: 'testuser' }));
    
    authAPI.logout.mockResolvedValueOnce({});
    
    renderWithAuth();
    
    fireEvent.click(screen.getByText('Logout'));
    
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('No user');
      expect(screen.getByTestId('authenticated')).toHaveTextContent('No');
    });
    
    expect(localStorage.removeItem).toHaveBeenCalledWith('token');
    expect(localStorage.removeItem).toHaveBeenCalledWith('user');
    expect(toast.success).toHaveBeenCalledWith('Logged out successfully');
  });

  it('should handle token verification success', async () => {
    const mockResponse = {
      data: {
        user: { username: 'testuser', userType: 'admin' }
      }
    };
    
    authAPI.verify.mockResolvedValueOnce(mockResponse);
    
    renderWithAuth();
    
    fireEvent.click(screen.getByText('Verify'));
    
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('testuser');
      expect(screen.getByTestId('authenticated')).toHaveTextContent('Yes');
    });
  });

  it('should handle token verification failure', async () => {
    const mockError = {
      response: {
        data: {
          message: 'Token expired'
        }
      }
    };
    
    authAPI.verify.mockRejectedValueOnce(mockError);
    
    renderWithAuth();
    
    fireEvent.click(screen.getByText('Verify'));
    
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Session expired');
      expect(screen.getByTestId('authenticated')).toHaveTextContent('No');
    });
    
    expect(localStorage.removeItem).toHaveBeenCalledWith('token');
    expect(localStorage.removeItem).toHaveBeenCalledWith('user');
  });

  it('should clear error', () => {
    renderWithAuth();
    
    fireEvent.click(screen.getByText('Clear Error'));
    
    expect(screen.getByTestId('error')).toHaveTextContent('No error');
  });

  it('should restore user from localStorage on mount', () => {
    const mockUser = { username: 'testuser', userType: 'admin' };
    localStorage.getItem.mockImplementation((key) => {
      if (key === 'token') return 'test-token';
      if (key === 'user') return JSON.stringify(mockUser);
      return null;
    });
    
    authAPI.verify.mockResolvedValueOnce({
      data: { user: mockUser }
    });
    
    renderWithAuth();
    
    expect(screen.getByTestId('user')).toHaveTextContent('testuser');
    expect(screen.getByTestId('authenticated')).toHaveTextContent('Yes');
  });

  it('should handle corrupted user data in localStorage', () => {
    localStorage.getItem.mockImplementation((key) => {
      if (key === 'token') return 'test-token';
      if (key === 'user') return 'invalid-json';
      return null;
    });
    
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    
    renderWithAuth();
    
    expect(consoleSpy).toHaveBeenCalledWith('Error parsing stored user:', expect.any(Error));
    expect(localStorage.removeItem).toHaveBeenCalledWith('token');
    expect(localStorage.removeItem).toHaveBeenCalledWith('user');
    
    consoleSpy.mockRestore();
  });
});
