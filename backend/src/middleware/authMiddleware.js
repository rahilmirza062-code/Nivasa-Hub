const jwt = require('jsonwebtoken');
const { JWT_SECRET, COOKIE_NAME } = require('../config/jwt');

/**
 * Middleware to authenticate requests via HTTP-only cookie or Authorization header
 */
function authenticateToken(req, res, next) {
  let token = null;

  // 1. Prioritize secure HTTP-only cookie
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    token = req.cookies[COOKIE_NAME];
  }
  // 2. Fallback to Authorization Bearer header (e.g. for API clients / tests)
  else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized',
      message: 'Authentication token required. Please log in.'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'TokenExpired',
        message: 'Your session has expired. Please log in again.'
      });
    }

    return res.status(401).json({
      success: false,
      error: 'InvalidToken',
      message: 'Invalid authentication token.'
    });
  }
}

/**
 * Middleware to enforce role-based access control
 * @param {...string} allowedRoles Roles permitted to access the route
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: `Access denied. Insufficient permissions for role '${req.user.role}'`
      });
    }

    next();
  };
}

/**
 * Middleware that extracts user session if token is provided, but allows unauthenticated requests
 */
function optionalAuthenticateToken(req, res, next) {
  let token = null;

  if (req.cookies && req.cookies[COOKIE_NAME]) {
    token = req.cookies[COOKIE_NAME];
  } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
    } catch (_) {
      // Intentionally ignored for optional auth
    }
  }

  next();
}

module.exports = {
  authenticateToken,
  optionalAuthenticateToken,
  requireRoles
};
