#!/usr/bin/env node
/**
 * Nivasa Hub — Admin Account Bootstrap Script
 *
 * Usage:
 *   node backend/scripts/createAdmin.js "Admin Full Name" "admin@institution.edu" "SuperSecurePassword123"
 *
 * Security:
 * - This script is for administrative bootstrap use only.
 * - Public registration forbids assigning the admin role.
 * - Passwords are cryptographically hashed using bcrypt before insertion.
 */

require('../src/config/env');
const bcrypt = require('bcryptjs');
const { pool, checkDbConnection } = require('../src/config/db');

async function createAdmin() {
  const args = process.argv.slice(2);
  const fullName = args[0];
  const email = args[1]?.toLowerCase().trim();
  const password = args[2] || process.env.ADMIN_BOOTSTRAP_PASSWORD || '';
  if (process.env.ADMIN_BOOTSTRAP_PASSWORD) {
    delete process.env.ADMIN_BOOTSTRAP_PASSWORD;
  }

  if (!fullName || !email || !password) {
    console.error('❌ Error: Missing required arguments.');
    console.log('\nUsage:');
    console.log('  node backend/scripts/createAdmin.js "<Full Name>" "<Email>" "<Password>"');
    console.log('  Or pass password securely via ADMIN_BOOTSTRAP_PASSWORD environment variable:');
    console.log('  node backend/scripts/createAdmin.js "<Full Name>" "<Email>"\n');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('❌ Error: Admin password must be at least 8 characters long for production security.');
    process.exit(1);
  }

  console.log(`Connecting to database to provision admin account for: ${email}...`);
  const status = await checkDbConnection();
  if (!status.connected) {
    console.error(`❌ Error: Database connection failed (${status.message}).`);
    console.error('Please configure valid MySQL credentials in backend/.env before running this script.');
    process.exit(1);
  }

  try {
    // Check if user already exists
    const [existing] = await pool.execute('SELECT id, role FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      console.error(`❌ Error: User with email "${email}" already exists (Role: ${existing[0].role}).`);
      process.exit(1);
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Insert admin user
    const [result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'admin', ?, TRUE, TRUE)`,
      [fullName, email, passwordHash]
    );

    console.log('====================================================');
    console.log('✅ Admin user created successfully!');
    console.log(`   User ID:   ${result.insertId}`);
    console.log(`   Name:      ${fullName}`);
    console.log(`   Email:     ${email}`);
    console.log(`   Role:      admin`);
    console.log('====================================================');
  } catch (error) {
    console.error('❌ Error creating admin user:', error.message);
  } finally {
    if (pool) {
      await pool.end();
    }
  }
}

createAdmin();
