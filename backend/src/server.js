require('./config/env');

const app = require('./app');
const { checkDbConnection } = require('./config/db');

const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 5001;
const ACTIVE_PORT_FILE = path.resolve(__dirname, '../.active-port');

function writeActivePort(port) {
  try {
    fs.writeFileSync(ACTIVE_PORT_FILE, String(port), 'utf8');
  } catch (_) {}
}

function cleanActivePort() {
  try {
    if (fs.existsSync(ACTIVE_PORT_FILE)) {
      fs.unlinkSync(ACTIVE_PORT_FILE);
    }
  } catch (_) {}
}

function startServer(portToUse) {
  // Bind explicitly to 0.0.0.0 for containerized/cloud environments (Render, Railway, Docker)
  const HOST = process.env.HOST || '0.0.0.0';
  const server = app.listen(portToUse, HOST, async () => {
    writeActivePort(portToUse);
    console.log('====================================================');
    console.log(`🚀 Nivasa Hub API Server running on port ${portToUse}`);
    console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🌐 Host:        ${HOST}`);
    console.log(`🔗 API Base:    http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${portToUse}/api`);
    console.log(`🩺 Health:      http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${portToUse}/api/health`);
    console.log('====================================================');

    // Verify database connectivity gracefully
    const dbStatus = await checkDbConnection();
    if (dbStatus.connected) {
      console.log('✅ MySQL Database: Connected & Operational');
    } else {
      console.warn(`⚠️  MySQL Database: ${dbStatus.message}`);
      console.warn('ℹ️  Auth API requests requiring MySQL will return 503 until backend/.env credentials are set.');
    }
  });

  server.on('error', (err) => {
    // Only attempt port auto-increment in local non-production environments
    if (err.code === 'EADDRINUSE' && process.env.NODE_ENV !== 'production') {
      const nextPort = portToUse + 1;
      console.warn(`[Server] Port ${portToUse} is in use, attempting fallback to port ${nextPort}...`);
      startServer(nextPort);
    } else {
      console.error('[Server] Startup error:', err);
      process.exit(1);
    }
  });

  // Graceful process termination
  process.on('SIGTERM', () => {
    console.log('Received SIGTERM, shutting down gracefully...');
    cleanActivePort();
    server.close(() => console.log('Process terminated.'));
  });

  process.on('SIGINT', () => {
    console.log('Received SIGINT, shutting down gracefully...');
    cleanActivePort();
    server.close(() => console.log('Process terminated.'));
  });

  process.on('exit', () => {
    cleanActivePort();
  });

  return server;
}

const serverInstance = startServer(PORT);
module.exports = serverInstance;
