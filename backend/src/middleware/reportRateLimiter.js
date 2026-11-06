/**
 * Report Submission Rate Limiter
 * Stage 13 – Nivasa Hub
 *
 * Prevents spam: 5 reports per authenticated user per 15 minutes.
 * Keyed by user ID (from req.user), not by raw IP, so VPN/proxy rotation is irrelevant.
 */

const rateLimit = require('express-rate-limit');

/**
 * Rate limiter for POST /api/reports
 * Uses user ID as the key (falls back to IP if not authenticated).
 */
const reportSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,                    // 5 reports per window
  keyGenerator: (req) => {
    // Key by user ID after authentication middleware sets req.user
    return req.user ? `user_${req.user.id}` : (req.ip || 'unknown_ip');
  },
  validate: { keyGeneratorIpFallback: false },
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'TooManyRequests',
    message: 'You have submitted too many reports recently. Please wait 15 minutes before submitting another.'
  }
});

module.exports = { reportSubmitLimiter };
