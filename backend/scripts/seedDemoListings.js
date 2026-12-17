#!/usr/bin/env node
/**
 * Nivasa Hub — Safe, Idempotent [DEMO] Listings Seeder
 *
 * Usage:
 *   Dry-run preview (read-only): node backend/scripts/seedDemoListings.js --dry-run
 *   Execute safely:              node backend/scripts/seedDemoListings.js --confirm
 *
 * Target DB resolution:
 * - If TEST_DB_HOST is set (e.g. secure TiDB Cloud PowerShell session), connects with TLS 1.2+
 *   using TEST_DB_* process env vars (does not modify backend/.env).
 * - Otherwise uses backend/src/config/db.js pool configuration.
 *
 * Guarantees:
 * - Never drops, truncates, or overwrites existing real records.
 * - Checks existing titles before inserting each [DEMO] property (duplicate-safe).
 * - Creates NO fake reviews, NO verified owner claims, and NO loginable demo accounts.
 */

const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');

const COLLEGES_TO_ENSURE = [
  {
    name: 'Delhi Technological University',
    shortCode: 'DTU',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110042',
    address: 'Shahbad Daulatpur, Main Bawana Road, Delhi'
  },
  {
    name: 'Indian Institute of Technology Delhi',
    shortCode: 'IITD',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110016',
    address: 'Hauz Khas, New Delhi'
  },
  {
    name: 'Netaji Subhas University of Technology',
    shortCode: 'NSUT',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110078',
    address: 'Sector 3, Dwarka, New Delhi'
  },
  {
    name: 'University of Delhi (North Campus)',
    shortCode: 'DU North',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110007',
    address: 'University Enclave, New Delhi'
  },
  {
    name: 'Jamia Millia Islamia',
    shortCode: 'JMI',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110025',
    address: 'Jamia Nagar, Okhla, New Delhi'
  }
];

const DEMO_PROPERTIES = [
  {
    collegeShortCode: 'DTU',
    title: '[DEMO] Single Study Room near DTU Main Gate',
    description:
      'Illustrative sample demo listing (not a verified real-world vacancy): Private single-occupancy study room with study desk, high-speed Wi-Fi, attached washroom, wardrobe, and inverter power backup within 5 minutes walking distance of DTU.',
    address: 'Pocket 4, Sector 16, Rohini',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110089',
    distanceToCollegeKm: 0.5,
    propertyType: 'single_room',
    targetTenant: 'student_only',
    rentMonthly: 7500,
    depositAmount: 15000,
    furnishing: 'fully_furnished',
    availableFrom: '2026-12-20',
    rulesAndRestrictions:
      'Single occupancy only; quiet study hours after 11 PM; Wi-Fi & water included; electricity billed on sub-meter.',
    imageUrl:
      'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1000&q=80',
    imageCaption: 'Study desk and private bedroom (Demo)'
  },
  {
    collegeShortCode: 'IITD',
    title: '[DEMO] 2BHK Faculty & Researcher Flat near IIT Delhi',
    description:
      'Illustrative sample demo listing (not a verified real-world vacancy): Quiet 2-bedroom independent flat tailored for visiting faculty, PhD scholars, and researchers. Includes modular kitchen, AC bedrooms, balcony, and 24/7 gated security.',
    address: 'Block C, Kalu Sarai, Hauz Khas',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110016',
    distanceToCollegeKm: 0.8,
    propertyType: 'flat',
    targetTenant: 'teacher_only',
    rentMonthly: 24000,
    depositAmount: 48000,
    furnishing: 'fully_furnished',
    availableFrom: '2026-12-20',
    rulesAndRestrictions:
      'Up to 2 occupants or family; minimum 6-month stay; reserved two-wheeler parking included.',
    imageUrl:
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
    imageCaption: 'Living area and lounge (Demo)'
  },
  {
    collegeShortCode: 'NSUT',
    title: '[DEMO] Twin-Sharing Room with Meals near NSUT Dwarka',
    description:
      'Illustrative sample demo listing (not a verified real-world vacancy): Well-ventilated twin-sharing accommodation with 3 hygienic home-cooked meals daily, RO drinking water, laundry service, and common study area.',
    address: 'Plot 12, Sector 3, Dwarka',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110078',
    distanceToCollegeKm: 0.65,
    propertyType: 'shared_room',
    targetTenant: 'student_only',
    rentMonthly: 6500,
    depositAmount: 6500,
    furnishing: 'semi_furnished',
    availableFrom: '2026-12-20',
    rulesAndRestrictions:
      'Twin sharing occupancy (2 beds per room); 3 meals included in rent; gate entry until 10:30 PM.',
    imageUrl:
      'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1000&q=80',
    imageCaption: 'Twin-sharing furnished bedroom (Demo)'
  },
  {
    collegeShortCode: 'DU North',
    title: '[DEMO] Scholar PG Hostel Residency near DU North Campus',
    description:
      'Illustrative sample demo listing (not a verified real-world vacancy): Academic PG hostel designed for university scholars featuring biometric entry, high-speed fiber broadband, silent reading room, and daily housekeeping.',
    address: 'Hudson Lane, GTB Nagar',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110009',
    distanceToCollegeKm: 1.1,
    propertyType: 'pg_hostel',
    targetTenant: 'student_only',
    rentMonthly: 9500,
    depositAmount: 10000,
    furnishing: 'fully_furnished',
    availableFrom: '2026-12-20',
    rulesAndRestrictions:
      'Single & double PG beds available; breakfast and dinner included; CCTV common areas.',
    imageUrl:
      'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1000&q=80',
    imageCaption: 'Campus hostel room setup (Demo)'
  },
  {
    collegeShortCode: 'JMI',
    title: '[DEMO] Independent 1BHK Studio near JMI Okhla',
    description:
      'Illustrative sample demo listing (not a verified real-world vacancy): Bright 1BHK furnished studio suited for senior students or teaching staff. Features kitchenette, dedicated workstation, high-speed Wi-Fi, and metro walkability.',
    address: 'Batla House Extension, Jamia Nagar, Okhla',
    city: 'New Delhi',
    state: 'Delhi',
    postalCode: '110025',
    distanceToCollegeKm: 0.9,
    propertyType: 'flat',
    targetTenant: 'any',
    rentMonthly: 13500,
    depositAmount: 20000,
    furnishing: 'fully_furnished',
    availableFrom: '2026-12-20',
    rulesAndRestrictions:
      'Single or twin occupancy permitted; 11-month standard agreement; zero brokerage.',
    imageUrl:
      'https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=1000&q=80',
    imageCaption: 'Studio interior and workstation (Demo)'
  }
];

async function createConnectionHandle() {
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
    const conn = await mysql.createConnection({
      host,
      port: Number(process.env.TEST_DB_PORT || 4000),
      user: process.env.TEST_DB_USER.trim(),
      password: process.env.TEST_DB_PASSWORD || '',
      database: (process.env.TEST_DB_NAME || 'nivasa_hub_db').trim(),
      ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
      connectTimeout: 10000
    });
    return {
      query: (...args) => conn.query(...args),
      execute: (...args) => conn.execute(...args),
      beginTransaction: () => conn.beginTransaction(),
      commit: () => conn.commit(),
      rollback: () => conn.rollback(),
      close: () => conn.end()
    };
  }

  require('../src/config/env');
  const { pool } = require('../src/config/db');
  const conn = await pool.getConnection();
  return {
    query: (...args) => conn.query(...args),
    execute: (...args) => conn.execute(...args),
    beginTransaction: () => conn.beginTransaction(),
    commit: () => conn.commit(),
    rollback: () => conn.rollback(),
    close: async () => {
      conn.release();
      await pool.end();
    }
  };
}

function sanitizeErrorMessage(rawMessage) {
  let msg = String(rawMessage || 'Seeder error');
  for (const secret of [process.env.TEST_DB_PASSWORD, process.env.TEST_DB_USER, process.env.TEST_DB_HOST]) {
    if (secret && secret.length >= 3) {
      msg = msg.split(secret).join('[REDACTED]');
    }
  }
  return msg;
}

async function run() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run') || !args.includes('--confirm');

  if (!args.includes('--dry-run') && !args.includes('--confirm')) {
    console.log('No --confirm flag provided; running in safe --dry-run preview mode.');
  }

  const db = await createConnectionHandle();
  try {
    const placeholders = DEMO_PROPERTIES.map(() => '?').join(', ');
    const [existingRows] = await db.query(
      `SELECT id, title, status FROM properties WHERE title IN (${placeholders})`,
      DEMO_PROPERTIES.map((p) => p.title)
    );
    const existingByTitle = new Map(existingRows.map((r) => [r.title, r]));

    if (isDryRun) {
      const summary = DEMO_PROPERTIES.map((p) => ({
        title: p.title,
        propertyType: p.propertyType,
        targetTenant: p.targetTenant,
        rentMonthly: p.rentMonthly,
        depositAmount: p.depositAmount,
        collegeShortCode: p.collegeShortCode,
        availableFrom: p.availableFrom,
        imageUrl: p.imageUrl,
        action: existingByTitle.has(p.title) ? 'SKIP_ALREADY_EXISTS' : 'WOULD_INSERT'
      }));
      const wouldInsertCount = summary.filter((s) => s.action === 'WOULD_INSERT').length;
      const skippedCount = summary.length - wouldInsertCount;
      console.log(JSON.stringify({
        mode: 'dry-run',
        wouldInsertProperties: wouldInsertCount,
        wouldInsertImages: wouldInsertCount,
        alreadyExistsCount: skippedCount,
        affectedTables: ['colleges', 'users', 'owner_profiles', 'properties', 'property_images'],
        existingRealRecordsModified: 0,
        summary
      }, null, 2));
      return;
    }

    await db.beginTransaction();

    // 1. Ensure reference colleges exist
    const collegeIdMap = new Map();
    for (const col of COLLEGES_TO_ENSURE) {
      const [found] = await db.execute(
        'SELECT id FROM colleges WHERE short_code = ? OR name = ? LIMIT 1',
        [col.shortCode, col.name]
      );
      if (found.length > 0) {
        collegeIdMap.set(col.shortCode, found[0].id);
      } else {
        const [ins] = await db.execute(
          'INSERT INTO colleges (name, short_code, city, state, postal_code, address) VALUES (?, ?, ?, ?, ?, ?)',
          [col.name, col.shortCode, col.city, col.state, col.postalCode, col.address]
        );
        collegeIdMap.set(col.shortCode, ins.insertId);
      }
    }

    // 2. Ensure disabled non-login showcase owner exists (never creates a default-password account)
    const showcaseEmail = 'demo-showcase@nivasahub.invalid';
    const [ownerRows] = await db.execute(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [showcaseEmail]
    );

    let ownerId;
    if (ownerRows.length > 0) {
      ownerId = ownerRows[0].id;
    } else {
      const unusableRandomSecret = `!DISABLED_${crypto.randomBytes(24).toString('hex')}`;
      const [userRes] = await db.execute(
        `INSERT INTO users (full_name, email, phone, role, password_hash, is_active, is_verified)
         VALUES ('Nivasa Hub Showcase (Demo Data)', ?, NULL, 'room_owner', ?, FALSE, FALSE)`,
        [showcaseEmail, unusableRandomSecret]
      );
      ownerId = userRes.insertId;

      await db.execute(
        `INSERT INTO owner_profiles (user_id, business_name, alternate_phone, address, is_verified)
         VALUES (?, 'Nivasa Hub Platform Demo Listings (Sample Only)', NULL, 'Sample Reference Only — Not a Verified Live Landlord', FALSE)`,
        [ownerId]
      );
    }

    // 3. Idempotent property + image insertion
    let insertedCount = 0;
    let skippedCount = 0;

    for (const prop of DEMO_PROPERTIES) {
      const [dupRows] = await db.execute(
        'SELECT id FROM properties WHERE title = ? LIMIT 1',
        [prop.title]
      );
      if (dupRows.length > 0) {
        skippedCount += 1;
        continue;
      }

      const [propRes] = await db.execute(
        `INSERT INTO properties (
          owner_id, college_id, title, description, address, city, state, postal_code,
          distance_to_college_km, property_type, target_tenant, rent_monthly, deposit_amount,
          status, furnishing, available_from, rules_and_restrictions
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?)`,
        [
          ownerId,
          collegeIdMap.get(prop.collegeShortCode) || null,
          prop.title,
          prop.description,
          prop.address,
          prop.city,
          prop.state,
          prop.postalCode,
          prop.distanceToCollegeKm,
          prop.propertyType,
          prop.targetTenant,
          prop.rentMonthly,
          prop.depositAmount,
          prop.furnishing,
          prop.availableFrom,
          prop.rulesAndRestrictions
        ]
      );

      await db.execute(
        `INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
         VALUES (?, ?, ?, TRUE, 0)`,
        [propRes.insertId, prop.imageUrl, prop.imageCaption]
      );

      insertedCount += 1;
    }

    await db.commit();
    console.log(JSON.stringify({
      mode: 'confirmed',
      insertedCount,
      skippedCount,
      showcaseOwnerId: ownerId
    }, null, 2));
  } catch (err) {
    try { await db.rollback(); } catch (_) {}
    console.error(JSON.stringify({ error: sanitizeErrorMessage(err.message) }));
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}

if (require.main === module) {
  run();
}

module.exports = { COLLEGES_TO_ENSURE, DEMO_PROPERTIES };
