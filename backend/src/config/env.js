const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

/**
 * Robust environment variable loader for Nivasa Hub Backend
 * Checks multiple possible locations for .env files to ensure
 * variables are loaded whether running from workspace root or backend directory.
 */
function loadEnv() {
  const candidatePaths = [
    // 1. backend/.env relative to this config file
    path.resolve(__dirname, '../../.env'),
    // 2. backend/.env relative to current working directory
    path.resolve(process.cwd(), 'backend/.env'),
    // 3. .env in current working directory
    path.resolve(process.cwd(), '.env'),
    // 4. .env in workspace root (one level up from backend if running inside backend)
    path.resolve(__dirname, '../../../.env')
  ];

  let loadedPath = null;

  for (const envPath of candidatePaths) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath });
      loadedPath = envPath;
      break;
    }
  }

  // Fallback default config call if no specific file found
  if (!loadedPath) {
    dotenv.config();
  }

  return {
    loaded: Boolean(loadedPath),
    path: loadedPath
  };
}

const envInfo = loadEnv();

module.exports = {
  loadEnv,
  envInfo
};
