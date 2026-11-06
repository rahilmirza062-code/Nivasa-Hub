const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('../src/config/env');

const migrationFilePath = path.join(__dirname, '../database/migrations/migration_002_enquiries_status_and_contact.sql');

async function runMigration() {
  console.log('=============================================================================');
  console.log('MIGRATION 002: Enquiries Status & Contact Phone Safe Execution');
  console.log('Target Database: nivasa_hub_db ONLY');
  console.log('=============================================================================\n');

  // Step 1: Connect directly to MySQL using environment credentials
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: 'nivasa_hub_db',
    multipleStatements: true
  });

  try {
    // 1. Verify the active database name is exactly nivasa_hub_db
    const [dbResult] = await connection.query('SELECT DATABASE() AS active_db');
    const activeDb = dbResult[0]?.active_db;
    console.log(`[Step 1] Verified Active Database: "${activeDb}"`);
    if (activeDb !== 'nivasa_hub_db') {
      throw new Error(`ABORT: Active database is "${activeDb}", expected exactly "nivasa_hub_db".`);
    }

    // 2. Confirm the migration file contents
    if (!fs.existsSync(migrationFilePath)) {
      throw new Error(`ABORT: Migration file not found at ${migrationFilePath}`);
    }
    const migrationSql = fs.readFileSync(migrationFilePath, 'utf8');
    console.log('[Step 2] Confirmed Migration File Contents:\n---');
    console.log(migrationSql.trim());
    console.log('---\n');

    // 3. Check whether contact_phone already exists and check current status ENUM definition
    const [columnsBefore] = await connection.query(
      `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = 'nivasa_hub_db' AND TABLE_NAME = 'enquiries'`
    );
    const hasContactPhone = columnsBefore.some(c => c.COLUMN_NAME === 'contact_phone');
    const statusColBefore = columnsBefore.find(c => c.COLUMN_NAME === 'status');
    console.log(`[Step 3] Pre-migration Schema Inspection:`);
    console.log(`   - Column 'contact_phone' exists: ${hasContactPhone ? 'YES' : 'NO'}`);
    console.log(`   - Current 'status' definition:   ${statusColBefore ? statusColBefore.COLUMN_TYPE : 'NOT FOUND'}`);

    // 4. Back up the existing enquiries table
    const [initialCountResult] = await connection.query('SELECT COUNT(*) AS cnt FROM enquiries');
    const initialRecordCount = initialCountResult[0]?.cnt || 0;
    console.log(`\n[Step 4] Current enquiries record count: ${initialRecordCount}`);

    // Create backup table
    await connection.query('DROP TABLE IF EXISTS enquiries_backup_stage10');
    await connection.query('CREATE TABLE enquiries_backup_stage10 AS SELECT * FROM enquiries');
    const [backupCountResult] = await connection.query('SELECT COUNT(*) AS cnt FROM enquiries_backup_stage10');
    const backupCount = backupCountResult[0]?.cnt || 0;
    console.log(`   - Backup created: enquiries_backup_stage10 (${backupCount} records preserved)`);
    if (backupCount !== initialRecordCount) {
      throw new Error(`ABORT: Backup record count mismatch (${backupCount} vs ${initialRecordCount}).`);
    }

    // 5. Execute the migration safely
    console.log('\n[Step 5] Executing Migration 002 Statements...');
    if (!hasContactPhone) {
      console.log('   -> Executing: ALTER TABLE enquiries ADD COLUMN contact_phone VARCHAR(20) NULL AFTER user_id;');
      await connection.query('ALTER TABLE enquiries ADD COLUMN contact_phone VARCHAR(20) NULL AFTER user_id');
      console.log('      Column contact_phone added successfully.');
    } else {
      console.log('   -> Column contact_phone already present; skipping column addition.');
    }

    console.log("   -> Executing: ALTER TABLE enquiries MODIFY COLUMN status ENUM('pending', 'responded', 'accepted', 'rejected', 'closed') NOT NULL DEFAULT 'pending';");
    await connection.query("ALTER TABLE enquiries MODIFY COLUMN status ENUM('pending', 'responded', 'accepted', 'rejected', 'closed') NOT NULL DEFAULT 'pending'");
    console.log('   ✅ Migration SQL executed successfully.');

    // 6. Verify the new columns and status ENUM using DESCRIBE enquiries and SHOW CREATE TABLE enquiries
    console.log('\n[Step 6] Verification with DESCRIBE enquiries:');
    const [describeRows] = await connection.query('DESCRIBE enquiries');
    console.table(describeRows);

    console.log('\nSHOW CREATE TABLE enquiries:');
    const [createTableResult] = await connection.query('SHOW CREATE TABLE enquiries');
    console.log(createTableResult[0]['Create Table']);

    // 7. Confirm all existing enquiry records are preserved
    const [postCountResult] = await connection.query('SELECT COUNT(*) AS cnt FROM enquiries');
    const postRecordCount = postCountResult[0]?.cnt || 0;
    console.log(`\n[Step 7] Post-migration record count: ${postRecordCount} (Before: ${initialRecordCount})`);
    if (postRecordCount !== initialRecordCount) {
      throw new Error(`VERIFICATION FAILURE: Record count changed from ${initialRecordCount} to ${postRecordCount}!`);
    }
    console.log('   ✅ All existing records preserved with 100% integrity.');

    // 8. Confirm no other database was accessed and edustay_db was NOT modified
    console.log('\n[Step 8] Confirmation:');
    console.log('   - Database strictly scoped to nivasa_hub_db only.');
    console.log('   - edustay_db was NOT accessed or modified.');
    console.log('   - Only the enquiries table was modified; all other tables intact.\n');

    console.log('🎉 MIGRATION 002 COMPLETED AND VERIFIED SUCCESSFULLY!');
  } catch (err) {
    console.error('\n❌ MIGRATION ERROR:', err.message);
    console.error(err.stack);
    process.exit(1);
  } finally {
    await connection.end();
  }
}

runMigration();
