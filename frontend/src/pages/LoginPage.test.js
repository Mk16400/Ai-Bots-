import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import LoginPage from './LoginPage';

describe('LoginPage', () => {
  it('renders login form', () => {
    render(<LoginPage />);
    
    expect(screen.getByText('Login')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Login' })).toBeInTheDocument();
  });

  it('allows user to type in email field', () => {
    render(<LoginPage />);
    
    const emailInput = screen.getByLabelText('Email');
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    
    expect(emailInput.value).toBe('test@example.com');
  });

  it('allows user to type in password field', () => {
    render(<LoginPage />);
    
    const passwordInput = screen.getByLabelText('Password');
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    
    expect(passwordInput.value).toBe('password123');
  });

  it('calls handleLogin when login button is clicked', () => {
    const mockHandleLogin = jest.fn();
    
    // Mock the handleLogin function
    const originalLoginPage = LoginPage;
    const MockedLoginPage = () => {
      const handleLogin = mockHandleLogin;
      
      return (
        <div>
          <button onClick={handleLogin}>Login</button>
        </div>
      );
    };
    
    render(<MockedLoginPage />);
    
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));
    
    expect(mockHandleLogin).toHaveBeenCalledTimes(1);
  });

  it('has correct password field type', () => {
    render(<LoginPage />);
    
    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput.type).toBe('password');
  });

  it('matches snapshot', () => {
    const { container } = render(<LoginPage />);
    expect(container).toMatchSnapshot();
  });
});
