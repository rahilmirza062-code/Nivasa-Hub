/**
 * Central Error Handling Middleware
 * Catches errors passed via next(err), formats a consistent response,
 * and hides sensitive internal stack traces in production.
 */
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);

  // Log error message safely on backend terminal
  console.error(`[Error] ${req.method} ${req.originalUrl}:`, err.message);

  // Security Hardening: In production, sanitize 500 messages to prevent DB/system disclosure
  const isProduction = process.env.NODE_ENV === 'production';
  const message = isProduction && statusCode === 500
    ? 'An internal server error occurred. Please try again later.'
    : (err.message || 'An unexpected server error occurred');

  res.status(statusCode).json({
    success: false,
    error: err.name || 'InternalServerError',
    message,
    errors: Array.isArray(err.errors) && err.errors.length > 0 ? err.errors : [message],
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    timestamp: new Date().toISOString()
  });
}

module.exports = errorHandler;
