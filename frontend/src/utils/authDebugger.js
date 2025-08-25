// Authentication debugging utility
export const debugAuth = () => {
  console.log('=== AUTH DEBUG ===');
  console.log('authToken:', localStorage.getItem('authToken'));
  console.log('token:', localStorage.getItem('token'));
  console.log('user:', localStorage.getItem('user'));
  console.log('vicidialSession:', localStorage.getItem('vicidialSession'));
  console.log('==================');
};

// Auto-login utility for testing
export const testLogin = async () => {
  const API_BASE_URL = 'http://localhost:5000/api';
  
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: '9999',
        password: 'kljKDOOytr789',
        userType: 'admin'
      })
    });

    const data = await response.json();

    if (data.success) {
      localStorage.setItem('authToken', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      if (data.vicidialSession) {
        localStorage.setItem('vicidialSession', JSON.stringify(data.vicidialSession));
      }
      console.log('✅ Auto-login successful:', data);
      return data;
    } else {
      console.log('❌ Auto-login failed:', data);
      return null;
    }
  } catch (error) {
    console.error('❌ Auto-login error:', error);
    return null;
  }
};

// Clear all auth data
export const clearAuth = () => {
  localStorage.removeItem('authToken');
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('vicidialSession');
  console.log('✅ Auth data cleared');
};
