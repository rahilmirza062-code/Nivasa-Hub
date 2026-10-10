const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config();

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'nivasa_hub_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

// Create a connection pool
let pool = null;

try {
  pool = mysql.createPool(dbConfig);
} catch (err) {
  console.warn('[Database] Warning: Failed to initialize MySQL pool. Backend will run in standalone mode.');
}

/**
 * Checks MySQL database connectivity safely without crashing the server.
 * Returns health status object and never exposes sensitive credentials.
 */
async function checkDbConnection() {
  if (!pool) {
    return {
      connected: false,
      message: 'Database connection pool not initialized'
    };
  }

  try {
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();
    return {
      connected: true,
      message: 'Database connected successfully'
    };
  } catch (error) {
    const safeErrorMessage = error.code 
      ? `Database unreachable (${error.code})` 
      : 'Database connection failed';

    return {
      connected: false,
      message: safeErrorMessage
    };
  }
}

module.exports = {
  pool,
  checkDbConnection
};
