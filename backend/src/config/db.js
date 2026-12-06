// Ensure environment variables are loaded before initializing configuration
const { envInfo } = require('./env');
const mysql = require('mysql2/promise');

function getDbConfig() {
  const connectionUri = process.env.DATABASE_URL || process.env.MYSQL_URL;
  let baseConfig = {};

  if (connectionUri) {
    try {
      const parsed = new URL(connectionUri);
      baseConfig = {
        host: parsed.hostname,
        port: Number(parsed.port) || 3306,
        user: decodeURIComponent(parsed.username || 'root'),
        password: decodeURIComponent(parsed.password || ''),
        database: parsed.pathname ? parsed.pathname.replace(/^\//, '') : 'nivasa_hub_db'
      };
    } catch (_) {
      baseConfig = {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'nivasa_hub_db'
      };
    }
  } else {
    baseConfig = {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'nivasa_hub_db'
    };
  }

  // Cloud MySQL SSL/TLS configuration
  // Cloud providers (TiDB Cloud Starter, Aiven, AWS RDS, Railway, PlanetScale) require TLS 1.2+
  const isProduction = process.env.NODE_ENV === 'production';
  const isCloudHost = baseConfig.host && baseConfig.host !== 'localhost' && baseConfig.host !== '127.0.0.1';
  const sslEnabled = process.env.DB_SSL === 'true' || (isProduction && isCloudHost);

  const rejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED !== undefined
    ? process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true'
    : isProduction;

  const ssl = sslEnabled
    ? { minVersion: 'TLSv1.2', rejectUnauthorized }
    : undefined;

  return {
    ...baseConfig,
    ssl,
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
    maxIdle: Number(process.env.DB_MAX_IDLE) || 5,
    idleTimeout: Number(process.env.DB_IDLE_TIMEOUT_MS) || 60000,
    queueLimit: 0,
    connectTimeout: 10000
  };
}

const dbConfig = getDbConfig();

// Initialize pool
let pool = null;

try {
  pool = mysql.createPool(dbConfig);
} catch (err) {
  console.error('[Database Pool Error] Failed to initialize MySQL pool:', err.message);
}

/**
 * Checks MySQL database connectivity safely without exposing passwords to the client.
 * Logs full diagnostic information to the backend terminal for developer debugging.
 */
async function checkDbConnection() {
  if (!pool) {
    console.error('[Database Error] Connection pool is null or uninitialized.');
    return {
      connected: false,
      code: 'POOL_NOT_INITIALIZED',
      message: 'Database connection pool not initialized'
    };
  }

  let connection = null;

  try {
    connection = await pool.getConnection();
    await connection.ping();

    // Check if required authentication and schema tables exist
    let tablesPresent = false;
    let existingTables = [];
    const requiredAuthTables = ['users', 'student_teacher_profiles', 'owner_profiles'];

    try {
      // 1. Try querying information_schema.tables directly for target database
      const [tableRows] = await connection.query(
        'SELECT TABLE_NAME FROM information_schema.tables WHERE TABLE_SCHEMA = ?',
        [dbConfig.database]
      );
      existingTables = tableRows.map(row => String(row.TABLE_NAME || row.table_name || Object.values(row)[0]).toLowerCase());

      // Fallback to SHOW TABLES if information_schema returned empty
      if (existingTables.length === 0) {
        const [showRows] = await connection.query('SHOW TABLES');
        existingTables = showRows.map(row => String(Object.values(row)[0]).toLowerCase());
      }

      tablesPresent = requiredAuthTables.every(t => existingTables.includes(t.toLowerCase()));
    } catch (tblErr) {
      console.warn('[Database Warning] Unable to inspect tables:', tblErr.message);
    }

    connection.release();

    if (tablesPresent) {
      console.log(`✅ [Database] Connected successfully to MySQL at ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`);
      console.log(`   Schema Status: ${existingTables.length} tables detected (${requiredAuthTables.join(', ')} verified)`);
    } else {
      console.warn(`⚠️  [Database] Connected to ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}, but required tables are missing.`);
      console.warn(`   Existing tables (${existingTables.length}): [${existingTables.join(', ') || 'none'}]`);
      console.warn(`   Hint: Initialize schema via: mysql -u ${dbConfig.user} -p ${dbConfig.database} < backend/database/schema.sql`);
    }

    return {
      connected: true,
      message: 'Database connected successfully',
      tablesVerified: tablesPresent
    };
  } catch (error) {
    if (connection) {
      try { connection.release(); } catch (_) {}
    }

    // Detailed terminal diagnosis (no password printed)
    console.error('====================================================');
    console.error('❌ [Database Connection Diagnostic]');
    console.error(`   Error Message: ${error.message}`);
    console.error(`   Error Code:    ${error.code || 'UNKNOWN'}`);
    console.error(`   Target Host:   ${dbConfig.host}:${dbConfig.port}`);
    console.error(`   Target User:   '${dbConfig.user}'`);
    console.error(`   Target DB:     '${dbConfig.database}'`);
    console.error(`   Env File Used: ${envInfo.path || 'None (Using process.env defaults)'}`);

    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('   💡 Root Cause: Access denied for MySQL user. The password in backend/.env is incorrect or missing.');
      console.error('   👉 Action:     Create/update backend/.env with: DB_USER=<username> and DB_PASSWORD=<password>');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.error(`   💡 Root Cause: Database '${dbConfig.database}' does not exist.`);
      console.error(`   👉 Action:     Run in MySQL: CREATE DATABASE ${dbConfig.database}; then run schema.sql`);
    } else if (error.code === 'ECONNREFUSED') {
      console.error(`   💡 Root Cause: Could not connect to MySQL server at ${dbConfig.host}:${dbConfig.port}.`);
      console.error('   👉 Action:     Ensure the MySQL service (e.g. MySQL80) is started and port matches.');
    }
    console.error('====================================================');

    const safeClientMessage = error.code
      ? `Database unreachable (${error.code})`
      : 'Database connection failed';

    return {
      connected: false,
      code: error.code || 'CONNECTION_FAILED',
      message: safeClientMessage
    };
  }
}

async function closePool() {
  if (pool) {
    try {
      await pool.end();
    } catch (_) {}
  }
}

module.exports = {
  pool,
  dbConfig,
  checkDbConnection,
  closePool
};
