// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
global.localStorage = localStorageMock;

// Mock window.location
delete window.location;
window.location = {
  href: 'http://localhost:3000',
  pathname: '/',
  search: '',
  hash: '',
  assign: jest.fn(),
  reload: jest.fn(),
  replace: jest.fn(),
};

// Mock environment variables
process.env.REACT_APP_API_URL = 'http://localhost:5000/api';

// Mock react-hot-toast
jest.mock('react-hot-toast', () => ({
  success: jest.fn(),
  error: jest.fn(),
  loading: jest.fn(),
  dismiss: jest.fn(),
}));

// Mock axios
jest.mock('axios', () => ({
  create: jest.fn(() => ({
    defaults: {
      headers: {
        common: {},
      },
    },
    interceptors: {
      request: {
        use: jest.fn(),
      },
      response: {
        use: jest.fn(),
      },
    },
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  })),
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
}));

// Mock Material-UI components that might cause issues
jest.mock('@mui/material/styles', () => ({
  ...jest.requireActual('@mui/material/styles'),
  useTheme: () => ({
    palette: {
      primary: { main: '#1976d2' },
      secondary: { main: '#dc004e' },
    },
    spacing: (factor) => factor * 8,
  }),
}));

// Setup for async testing
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

// Global test utilities
export const mockUser = {
  username: 'testuser',
  userType: 'admin',
  sessionId: 'test-session-id',
};

export const mockToken = 'test-jwt-token';

export const renderWithProviders = (ui, options = {}) => {
  const { render } = require('@testing-library/react');
  const { BrowserRouter } = require('react-router-dom');
  const { ThemeProvider, createTheme } = require('@mui/material/styles');
  const { AuthProvider } = require('./contexts/AuthContext');
  
  const theme = createTheme();
  
  const AllTheProviders = ({ children }) => (
    <ThemeProvider theme={theme}>
      <AuthProvider>
        <BrowserRouter>
          {children}
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );

  return render(ui, { wrapper: AllTheProviders, ...options });
};
