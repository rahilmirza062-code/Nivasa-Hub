/**
 * Nivasa Hub — Cloud Image Migration Script
 *
 * Scans `property_images` table for local disk image paths (/uploads/properties/...)
 * and safely uploads them to Cloudinary, updating database records with the persistent
 * CDN URLs while keeping local files intact on disk.
 *
 * Usage:
 *   node backend/scripts/migrate_images_to_cloud.js
 *
 * Requirements:
 *   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET set in environment or .env
 */

require('../src/config/env');
const fs = require('fs');
const path = require('path');
const { pool, checkDbConnection, closePool } = require('../src/config/db');
const { isCloudinaryConfigured, savePropertyImageFile, getUploadsDirectory } = require('../src/services/storageService');

async function migrateImages() {
  console.log('====================================================');
  console.log('🔄 Nivasa Hub — Property Images Cloud Migration Tool');
  console.log('====================================================');

  if (!isCloudinaryConfigured()) {
    console.error('❌ Cloudinary is not configured. Please set in backend/.env:');
    console.error('   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET');
    process.exit(1);
  }

  const dbStatus = await checkDbConnection();
  if (!dbStatus.connected) {
    console.error('❌ Database connection failed. Aborting migration.');
    process.exit(1);
  }

  const uploadsDir = getUploadsDirectory();

  // Find images that are local paths
  const [rows] = await pool.execute(
    "SELECT id, property_id, image_url, is_primary FROM property_images WHERE image_url LIKE '/uploads/%' OR image_url NOT LIKE 'http%'"
  );

  console.log(`Found ${rows.length} local image records to inspect.`);

  let migratedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  for (const img of rows) {
    const filename = path.basename(img.image_url);
    const localFilePath = path.resolve(uploadsDir, filename);

    if (!fs.existsSync(localFilePath)) {
      console.warn(`⚠️  Local file not found on disk: ${filename} (Image ID: ${img.id})`);
      skippedCount++;
      continue;
    }

    try {
      const ext = path.extname(filename).replace('.', '') || 'jpg';
      const fileBuffer = await fs.promises.readFile(localFilePath);

      // Upload to Cloudinary
      const result = await savePropertyImageFile(fileBuffer, img.property_id, ext);

      // Update database record with persistent Cloudinary URL (property_images has no updated_at column)
      await pool.execute(
        'UPDATE property_images SET image_url = ? WHERE id = ?',
        [result.relativeUrl, img.id]
      );

      console.log(`✅ Migrated Image ID ${img.id} (Property ${img.property_id}) -> Cloudinary`);
      migratedCount++;
    } catch (err) {
      console.error(`❌ Failed migrating Image ID ${img.id}:`, err.message);
      errorCount++;
    }
  }

  console.log('====================================================');
  console.log('🏁 Migration Summary:');
  console.log(`   Total Inspected: ${rows.length}`);
  console.log(`   Migrated:        ${migratedCount}`);
  console.log(`   Skipped:         ${skippedCount}`);
  console.log(`   Errors:          ${errorCount}`);
  console.log('====================================================');

  await closePool();
}

migrateImages().catch((err) => {
  console.error('Fatal Migration Error:', err);
  process.exit(1);
});
