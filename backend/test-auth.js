const jwt = require('jsonwebtoken');
require('dotenv').config();

// Create a test JWT token for testing
const createTestToken = () => {
  const testUser = {
    username: 'testadmin',
    userType: 'admin',
    id: 'test-admin-id'
  };

  const token = jwt.sign(testUser, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  });

  return token;
};

// Verify the test token
const verifyTestToken = (token) => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded;
  } catch (error) {
    console.error('Token verification failed:', error.message);
    return null;
  }
};

const main = () => {
  console.log('=== JWT Token Test ===');
  console.log('JWT Secret:', process.env.JWT_SECRET ? 'Set' : 'Not Set');
  
  if (!process.env.JWT_SECRET) {
    console.log('ERROR: JWT_SECRET not set in environment variables');
    return;
  }

  // Create test token
  const token = createTestToken();
  console.log('\nGenerated Test Token:');
  console.log(token);
  
  // Verify token
  const decoded = verifyTestToken(token);
  console.log('\nDecoded Token:');
  console.log(JSON.stringify(decoded, null, 2));

  console.log('\n=== Token Test Instructions ===');
  console.log('1. Copy the token above');
  console.log('2. Use it in Authorization header: Bearer [token]');
  console.log('3. Test API calls with this token');
  console.log('4. Frontend should store this token in localStorage as "token"');
  
  console.log('\n=== Test cURL Command ===');
  console.log(`curl -X GET "http://localhost:5000/api/bots" \\`);
  console.log(`  -H "Authorization: Bearer ${token}" \\`);
  console.log(`  -H "Content-Type: application/json"`);
};

main();
