const rateLimit = require('express-rate-limit');

/**
 * Basic rate limiter for authentication routes (login, register)
 * Limits repeated requests to prevent brute-force attacks.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // Limit each IP to 30 requests per windowMs
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  message: {
    success: false,
    error: 'TooManyRequests',
    message: 'Too many authentication attempts from this IP, please try again after 15 minutes.'
  }
});

module.exports = {
  authLimiter
};
