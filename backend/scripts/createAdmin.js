#!/usr/bin/env node
/**
 * Nivasa Hub — Secure Admin Account Provisioning Script
 *
 * Supports:
 * - Local MySQL via backend/.env (default)
 * - Remote TiDB Cloud via TEST_DB_HOST, TEST_DB_PORT, TEST_DB_USER, TEST_DB_PASSWORD, TEST_DB_NAME (TLS 1.2+)
 *
 * Usage:
 *   Interactive hidden password prompt:
 *     node backend/scripts/createAdmin.js "<Full Name>" "<Email>"
 *
 *   Or via environment variable (cleared from process.env immediately):
 *     $env:ADMIN_BOOTSTRAP_PASSWORD = "..."
 *     node backend/scripts/createAdmin.js "<Full Name>" "<Email>"
 *
 * Security:
 * - Public registration endpoints strictly forbid creating admin accounts.
 * - Never prints passwords or DB credentials.
 * - Refuses duplicate emails and never overwrites existing account passwords.
 * - Enforces bcrypt hashing (10 rounds) and password >= 8 characters.
 */

const readline = require('readline');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

function promptHiddenPassword(promptText) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      resolve('');
      return;
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true
    });

    process.stdout.write(promptText);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let password = '';
    const onData = (ch) => {
      if (ch === '\n' || ch === '\r' || ch === '\u0004') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        rl.close();
        process.stdout.write('\n');
        resolve(password);
      } else if (ch === '\u0003') {
        stdin.setRawMode(false);
        rl.close();
        process.exit(1);
      } else if (ch === '\u007f' || ch === '\b') {
        if (password.length > 0) {
          password = password.slice(0, -1);
        }
      } else {
        password += ch;
      }
    };
    stdin.on('data', onData);
  });
}

async function openTargetConnection() {
  if (process.env.TEST_DB_HOST) {
    const host = process.env.TEST_DB_HOST.trim();
    const lowerHost = host.toLowerCase();
    if (
      !host.includes('.') ||
      lowerHost === 'localhost' ||
      lowerHost === '::1' ||
      lowerHost === '0.0.0.0' ||
      lowerHost.startsWith('127.')
    ) {
      throw new Error('TEST_DB_HOST must be a remote TiDB Cloud hostname.');
    }
    if (!process.env.TEST_DB_USER || !process.env.TEST_DB_PASSWORD) {
      throw new Error('TEST_DB_USER and TEST_DB_PASSWORD are required when TEST_DB_HOST is set.');
    }

    const targetDb = (process.env.TEST_DB_NAME || 'nivasa_hub_db').trim();
    const conn = await mysql.createConnection({
      host,
      port: Number(process.env.TEST_DB_PORT || 4000),
      user: process.env.TEST_DB_USER.trim(),
      password: process.env.TEST_DB_PASSWORD,
      database: targetDb,
      ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
      connectTimeout: 10000
    });
    return {
      execute: (...a) => conn.execute(...a),
      close: () => conn.end(),
      label: `remote TiDB (${targetDb})`
    };
  }

  require('../src/config/env');
  const { pool, checkDbConnection } = require('../src/config/db');
  const status = await checkDbConnection();
  if (!status.connected) {
    throw new Error(`Database connection failed (${status.message}). Configure backend/.env or TEST_DB_* variables.`);
  }
  return {
    execute: (...a) => pool.execute(...a),
    close: () => pool.end(),
    label: 'configured database'
  };
}

async function createAdmin() {
  const args = process.argv.slice(2);
  const fullName = (args[0] || '').trim();
  const email = (args[1] || '').toLowerCase().trim();
  let password = args[2] || process.env.ADMIN_BOOTSTRAP_PASSWORD || '';
  if (process.env.ADMIN_BOOTSTRAP_PASSWORD) {
    delete process.env.ADMIN_BOOTSTRAP_PASSWORD;
  }

  if (!fullName || !email) {
    console.error('❌ Error: Full name and email are required.');
    console.log('\nUsage:');
    console.log('  node scripts/createAdmin.js "<Full Name>" "<Email>" "<Password>"');
    console.log('Example:');
    console.log('  node scripts/createAdmin.js "Campus Administrator" "admin@nivasahub.local" "AdminSecurePass!99"\n');
    console.log('  node backend/scripts/createAdmin.js "<Full Name>" "<Email>"');
    console.log('  (Prompts securely for password if interactive, or reads ADMIN_BOOTSTRAP_PASSWORD)\n');
    process.exit(1);
  }

  if (!password) {
    password = await promptHiddenPassword('Enter Admin Password (min 8 chars): ');
  }

  if (!password || password.length < 8) {
    console.error('❌ Error: Admin password must be at least 8 characters long.');
    process.exit(1);
  }

  let db = null;
  try {
    db = await openTargetConnection();
    console.log(`Connecting to ${db.label} to provision admin account for: ${email}...`);

    const [existing] = await db.execute(
      'SELECT id, role, is_active FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    if (existing.length > 0) {
      console.error(`❌ Error: User with email "${email}" already exists (Role: ${existing[0].role}, Active: ${Boolean(existing[0].is_active)}).`);
      process.exit(1);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    password = '';

    const [result] = await db.execute(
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
    console.log(`   Active:    true`);
    console.log('====================================================');
  } catch (error) {
    console.error('❌ Error creating admin user:', error.message);
    process.exitCode = 1;
  } finally {
    if (db) {
      try { await db.close(); } catch (_) {}
    }
  }

  createAdmin();
