require('dotenv').config();

console.log('Environment Variables Check:');
console.log('JWT_SECRET:', process.env.JWT_SECRET ? 'SET' : 'NOT SET');
console.log('JWT_SECRET length:', process.env.JWT_SECRET?.length || 0);
console.log('VICIDIAL_ADMIN_USER:', process.env.VICIDIAL_ADMIN_USER);
console.log('VICIDIAL_ADMIN_PASSWORD:', process.env.VICIDIAL_ADMIN_PASSWORD ? 'SET' : 'NOT SET');
console.log('VICIDIAL_ADMIN_URL:', process.env.VICIDIAL_ADMIN_URL);
console.log('USE_MOCK_VICIDIAL:', process.env.USE_MOCK_VICIDIAL);

// Try to create a JWT
const jwt = require('jsonwebtoken');
try {
    const token = jwt.sign({ test: 'data' }, process.env.JWT_SECRET);
    console.log('JWT creation: SUCCESS');
} catch (error) {
    console.log('JWT creation ERROR:', error.message);
}
