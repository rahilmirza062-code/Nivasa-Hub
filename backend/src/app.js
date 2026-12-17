require('./config/env');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const apiRoutes = require('./routes/apiRoutes');
const errorHandler = require('./middleware/errorHandler');
const notFoundHandler = require('./middleware/notFound');

const app = express();

const isProduction = process.env.NODE_ENV === 'production';

// When deployed on cloud platforms (Render, Railway, Fly.io) behind reverse proxies,
// trust the first proxy hop so secure cookies (HTTPS) and client IP resolution work properly.
if (isProduction || process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

// Security Hardening: Disable Express fingerprinting header
app.disable('x-powered-by');

// Security Hardening: Standard HTTP response protection headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

function normalizeOriginEntry(value) {
  const cleaned = String(value || '').trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      return new URL(cleaned).origin.toLowerCase();
    } catch (_) {
      return cleaned.toLowerCase();
    }
  }
  return cleaned.toLowerCase();
}

// Allowed origins configured from environment variable (supports comma-separated list)
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map(normalizeOriginEntry)
  .filter(Boolean);

// CORS Middleware with credentials enabled for secure cookies
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, postman, server-to-server)
    if (!origin) {
      return callback(null, true);
    }

    const cleanOrigin = normalizeOriginEntry(origin);

    // Explicitly allowed client origins
    if (allowedOrigins.includes(cleanOrigin)) {
      return callback(null, true);
    }

    // Allow localhost and loopback origins ONLY in non-production environments
    if (!isProduction && (
      cleanOrigin.startsWith('http://localhost:') ||
      cleanOrigin.startsWith('http://127.0.0.1:') ||
      cleanOrigin.startsWith('http://[::1]:') ||
      cleanOrigin === 'http://localhost' ||
      cleanOrigin === 'http://127.0.0.1' ||
      cleanOrigin === 'http://[::1]'
    )) {
      return callback(null, true);
    }

    // Safe diagnostic log (no secrets) to aid production troubleshooting on Render
    console.warn(`[CORS] Rejected origin '${origin}'. Allowed CLIENT_URL origins: [${allowedOrigins.join(', ')}]`);

    // Safely reject origin without raising unhandled server exceptions
    callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With']
}));

// Cookie Parser Middleware
app.use(cookieParser());

// Body Parsing Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static File Serving for Uploaded Property Images with Security Hardening
const path = require('path');
const storageService = require('./services/storageService');
storageService.ensureUploadsDirectory();

app.use(
  '/uploads/properties',
  (req, res, next) => {
    // Only allow GET and HEAD methods for static images
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.status(405).json({ success: false, message: 'Method Not Allowed' });
    }
    // Set strict security headers to prevent MIME confusion, iframe hijacking, and script execution
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    next();
  },
  express.static(storageService.getUploadsDirectory(), {
    index: false,
    dotfiles: 'ignore',
    fallthrough: false
  })
);

// Root Service Info (ensures Render root URL returns clean JSON instead of 404)
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'nivasa-hub-backend',
    status: 'ok',
    message: 'Nivasa Hub API is running. Use /api or /api/health.',
    endpoints: {
      api: '/api',
      health: '/api/health'
    }
  });
});

// API Routes
app.use('/api', apiRoutes);

// 404 Handler for undefined API routes
app.use(notFoundHandler);

// Central Error Handler
app.use(errorHandler);

module.exports = app;
