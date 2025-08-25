const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

const authenticate = (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        error: 'No token provided',
        message: 'Authorization token is required'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    res.status(401).json({
      error: 'Invalid token',
      message: 'Token is invalid or expired'
    });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user.userType !== 'admin') {
    return res.status(403).json({
      error: 'Access denied',
      message: 'Admin access required'
    });
  }
  next();
};

const requireAgent = (req, res, next) => {
  if (req.user.userType !== 'agent') {
    return res.status(403).json({
      error: 'Access denied',
      message: 'Agent access required'
    });
  }
  next();
};

const requireAdminOrAgent = (req, res, next) => {
  if (req.user.userType !== 'admin' && req.user.userType !== 'agent') {
    return res.status(403).json({
      error: 'Access denied',
      message: 'Admin or agent access required'
    });
  }
  next();
};

module.exports = {
  authenticate,
  requireAdmin,
  requireAgent,
  requireAdminOrAgent
};
