const dotenv = require('dotenv');
dotenv.config();

const app = require('./app');
const { checkDbConnection } = require('./config/db');

const PORT = Number(process.env.PORT) || 5001;

function startServer(portToUse) {
  const server = app.listen(portToUse, async () => {
    console.log('====================================================');
    console.log(`🚀 Nivasa Hub API Server running on port ${portToUse}`);
    console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 API Base: http://localhost:${portToUse}/api`);
    console.log(`🩺 Health:   http://localhost:${portToUse}/api/health`);
    console.log('====================================================');

    // Verify database connectivity gracefully
    const dbStatus = await checkDbConnection();
    if (dbStatus.connected) {
      console.log('✅ MySQL Database: Connected');
    } else {
      console.warn(`⚠️  MySQL Database: ${dbStatus.message}`);
      console.warn('ℹ️  The server will continue operating in standalone mode for Step 1.');
    }
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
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
    server.close(() => console.log('Process terminated.'));
  });

  process.on('SIGINT', () => {
    console.log('Received SIGINT, shutting down gracefully...');
    server.close(() => console.log('Process terminated.'));
  });

  return server;
}

const serverInstance = startServer(PORT);
module.exports = serverInstance;
