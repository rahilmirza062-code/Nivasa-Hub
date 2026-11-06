/**
 * Stage 13 – Migration 003 Runner
 * Backs up reports table, applies migration_003_reports_property_nullable.sql,
 * and verifies the result.
 *
 * Usage:  node backend/scripts/apply_migration_003.js
 * Target: nivasa_hub_db ONLY — never touches edustay_db
 */

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const DB_CONFIG = {
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: 'mirza062',
  database: 'nivasa_hub_db',
  multipleStatements: false   // We run each statement individually for safety
};

const BACKUP_DIR = path.join(__dirname, '..', 'backups');
const MIGRATION_FILE = path.join(
  __dirname, '..', 'database', 'migrations',
  'migration_003_reports_property_nullable.sql'
);

async function main() {
  // Safety guard – never operate on edustay_db
  if (DB_CONFIG.database !== 'nivasa_hub_db') {
    console.error('ABORT: target database must be nivasa_hub_db');
    process.exit(1);
  }

  const conn = await mysql.createConnection(DB_CONFIG);
  console.log('✅ Connected to', DB_CONFIG.database);

  try {
    // ── 1. Pre-migration state ───────────────────────────────────────────────
    console.log('\n── Step 1: Pre-migration schema ──');
    const [[descBefore]] = await conn.query('DESCRIBE reports');  // first row
    const [allDesc] = await conn.query('DESCRIBE reports');
    console.table(allDesc);

    const [[countRow]] = await conn.query('SELECT COUNT(*) AS total FROM reports');
    const rowsBefore = countRow.total;
    console.log(`Row count before migration: ${rowsBefore}`);

    const [[createBefore]] = await conn.query('SHOW CREATE TABLE reports');
    const ddlBefore = createBefore['Create Table'];

    // Check if already applied
    const pidField = allDesc.find(f => f.Field === 'property_id');
    if (pidField && pidField.Null === 'YES') {
      console.log('\n⚠️  property_id is already nullable — migration appears already applied. Verifying FK…');
      const [[createRow]] = await conn.query('SHOW CREATE TABLE reports');
      const ddl = createRow['Create Table'];
      if (ddl.includes('ON DELETE SET NULL')) {
        console.log('✅ FK already has ON DELETE SET NULL. Nothing to do.');
      } else {
        console.log('⚠️  property_id is nullable but FK is not SET NULL. Applying FK fix only…');
        await conn.query('ALTER TABLE `reports` DROP FOREIGN KEY `fk_reports_property`');
        await conn.query(`ALTER TABLE \`reports\`
          ADD CONSTRAINT \`fk_reports_property\`
          FOREIGN KEY (\`property_id\`) REFERENCES \`properties\` (\`id\`)
          ON DELETE SET NULL`);
        console.log('✅ FK updated.');
      }
      await printPostMigration(conn, rowsBefore);
      return;
    }

    // ── 2. Backup ────────────────────────────────────────────────────────────
    console.log('\n── Step 2: Backing up reports table ──');
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }

    const [reportRows] = await conn.query('SELECT * FROM reports');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(BACKUP_DIR, `reports_backup_${timestamp}.json`);
    fs.writeFileSync(backupPath, JSON.stringify({ backedUpAt: new Date().toISOString(), rowCount: reportRows.length, rows: reportRows }, null, 2), 'utf8');
    console.log(`✅ Backup written to: ${backupPath}`);
    console.log(`   Backed up ${reportRows.length} rows.`);

    // ── 3. Apply migration (3 statements) ────────────────────────────────────
    console.log('\n── Step 3: Applying migration 003 ──');

    console.log('   3a. Dropping old FK (fk_reports_property)…');
    await conn.query('ALTER TABLE `reports` DROP FOREIGN KEY `fk_reports_property`');
    console.log('   ✅ Old FK dropped.');

    console.log('   3b. Making property_id nullable…');
    await conn.query('ALTER TABLE `reports` MODIFY COLUMN `property_id` INT NULL');
    console.log('   ✅ property_id is now nullable.');

    console.log('   3c. Adding FK with ON DELETE SET NULL…');
    await conn.query(`ALTER TABLE \`reports\`
      ADD CONSTRAINT \`fk_reports_property\`
      FOREIGN KEY (\`property_id\`) REFERENCES \`properties\` (\`id\`)
      ON DELETE SET NULL`);
    console.log('   ✅ FK re-added with ON DELETE SET NULL.');

    // ── 4. Post-migration verification ───────────────────────────────────────
    await printPostMigration(conn, rowsBefore);

  } finally {
    await conn.end();
    console.log('\n✅ Connection closed.');
  }
}

async function printPostMigration(conn, rowsBefore) {
  console.log('\n── Step 4: Post-migration verification ──');
  const [descAfter] = await conn.query('DESCRIBE reports');
  console.table(descAfter);

  const [[createAfterRow]] = await conn.query('SHOW CREATE TABLE reports');
  const ddlAfter = createAfterRow['Create Table'];
  console.log('\nFull DDL:\n', ddlAfter);

  const [[countAfterRow]] = await conn.query('SELECT COUNT(*) AS total FROM reports');
  const rowsAfter = countAfterRow.total;
  console.log(`\nRow count after migration: ${rowsAfter}`);

  if (rowsAfter !== rowsBefore) {
    console.error(`❌ MISMATCH: row count changed from ${rowsBefore} to ${rowsAfter}!`);
    process.exit(1);
  }

  const pidField = descAfter.find(f => f.Field === 'property_id');
  if (!pidField || pidField.Null !== 'YES') {
    console.error('❌ property_id is still NOT NULL after migration!');
    process.exit(1);
  }

  if (!ddlAfter.includes('ON DELETE SET NULL')) {
    console.error('❌ FK does not have ON DELETE SET NULL after migration!');
    process.exit(1);
  }

  console.log('\n✅ All checks passed:');
  console.log('   • property_id is nullable (NULL = YES)');
  console.log('   • FK has ON DELETE SET NULL');
  console.log('   • Row count preserved:', rowsAfter, '===', rowsBefore);
}

main().catch(err => {
  console.error('\n❌ Migration failed:', err.message);
  process.exit(1);
});
