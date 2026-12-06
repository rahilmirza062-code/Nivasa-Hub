/**
 * Storage Service for Nivasa Hub Property Images
 *
 * Supports two storage providers:
 * 1. Cloudinary Object Storage (Production / Persistent Cloud Storage)
 *    Activated automatically when CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY,
 *    and CLOUDINARY_API_SECRET are set.
 * 2. Local File System Storage (Development & Testing Fallback)
 *    Location: backend/uploads/properties/
 *
 * ARCHITECTURAL NOTICE FOR PRODUCTION DEPLOYMENT:
 * In containerized, serverless, or multi-instance production environments
 * (e.g., Render, Railway, AWS ECS, GCP Cloud Run), local disk storage is ephemeral.
 * Cloudinary ensures images persist permanently across restarts and redeploys.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Local storage directory
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads/properties');

/**
 * Checks whether Cloudinary persistent storage is fully configured
 */
function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
}

/**
 * Uploads an image buffer directly to Cloudinary via REST API.
 * Uses native Node 18+ fetch and crypto; requires zero external dependencies.
 *
 * @param {Buffer} buffer - Image buffer
 * @param {number|string} propertyId - Property ID
 * @param {string} ext - Image extension (e.g. 'jpg', 'png', 'webp')
 * @returns {Promise<{ filename: string, relativeUrl: string, filePath: string }>}
 */
async function uploadToCloudinary(buffer, propertyId, ext) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const folder = process.env.CLOUDINARY_FOLDER || 'nivasa_hub/properties';
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `prop-${propertyId}-${crypto.randomUUID()}`;

  // Cloudinary signature: SHA-1 of alphabetical query params + apiSecret
  const stringToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(stringToSign).digest('hex');

  const formData = new FormData();
  const mimeType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
  const blob = new Blob([buffer], { type: mimeType });
  formData.append('file', blob, `${publicId}.${ext}`);
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('signature', signature);
  formData.append('folder', folder);
  formData.append('public_id', publicId);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(15000)
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Cloudinary upload failed: ${data.error?.message || res.statusText}`);
  }

  return {
    filename: data.public_id,
    relativeUrl: data.secure_url,
    filePath: data.secure_url
  };
}

/**
 * Deletes an image from Cloudinary using the REST API destroy endpoint.
 *
 * @param {string} publicId - Cloudinary public ID
 * @returns {Promise<boolean>}
 */
async function deleteFromCloudinary(publicId) {
  if (!isCloudinaryConfigured() || !publicId) {
    return false;
  }
  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const timestamp = Math.floor(Date.now() / 1000);

    const stringToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(stringToSign).digest('hex');

    const formData = new FormData();
    formData.append('public_id', publicId);
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('signature', signature);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(15000)
    });

    const data = await res.json();
    return data.result === 'ok';
  } catch (err) {
    console.warn('[StorageService] Error destroying Cloudinary image:', err.message);
    return false;
  }
}

/**
 * Ensures the uploads directory exists on disk for local storage.
 */
function ensureUploadsDirectory() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o755 });
  }
}

/**
 * Returns the absolute uploads directory path.
 */
function getUploadsDirectory() {
  return UPLOADS_DIR;
}

/**
 * Saves an image buffer with a secure, randomized UUID-based filename.
 * Routes to Cloudinary if configured; otherwise saves to local disk.
 *
 * @param {Buffer} buffer - Validated image buffer
 * @param {number|string} propertyId - ID of property
 * @param {string} ext - Extension without dot (e.g. 'jpg', 'png', 'webp')
 * @returns {Promise<{ filename: string, relativeUrl: string, filePath: string }>}
 */
async function savePropertyImageFile(buffer, propertyId, ext) {
  const safePropertyId = parseInt(propertyId, 10);
  if (isNaN(safePropertyId) || safePropertyId <= 0) {
    throw new Error('Invalid property ID provided for image storage.');
  }

  const cleanExt = String(ext).replace(/^\./, '').toLowerCase().trim();
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(cleanExt)) {
    throw new Error(`Unsupported extension '${cleanExt}' for image storage.`);
  }

  // Cloudinary Persistent Provider
  if (isCloudinaryConfigured()) {
    return await uploadToCloudinary(buffer, safePropertyId, cleanExt);
  }

  // Never allow ephemeral local disk uploads in production
  if (process.env.NODE_ENV === 'production') {
    const err = new Error(
      'Cloud image storage (Cloudinary) is not configured for production. Please configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
    err.statusCode = 503;
    err.code = 'CLOUD_STORAGE_NOT_CONFIGURED';
    throw err;
  }

  // Local File System Provider (Development & Test Fallback Only)
  ensureUploadsDirectory();

  // Generate secure UUID filename: prop-{propertyId}-{uuid}.{ext}
  const uniqueId = crypto.randomUUID();
  const filename = `prop-${safePropertyId}-${uniqueId}.${cleanExt}`;

  // Strict path traversal defense
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Path traversal attempt detected during image save.');
  }

  // Write file to disk
  await fs.promises.writeFile(targetPath, buffer, { mode: 0o644 });

  return {
    filename,
    relativeUrl: `/uploads/properties/${filename}`,
    filePath: targetPath
  };
}

/**
 * Safely deletes an image file from disk or Cloudinary.
 * Ignores preset external URLs (e.g. Unsplash) and prevents path traversal.
 *
 * @param {string} relativeUrlOrFilename - Relative URL, Cloudinary URL, or filename
 * @returns {Promise<boolean>} True if file was deleted, false if skipped or not found
 */
async function deletePropertyImageFile(relativeUrlOrFilename) {
  if (!relativeUrlOrFilename || typeof relativeUrlOrFilename !== 'string') {
    return false;
  }

  const trimmed = relativeUrlOrFilename.trim();
  const configuredFolder = process.env.CLOUDINARY_FOLDER || 'nivasa_hub/properties';

  // Handle Cloudinary URLs or public IDs
  if (
    trimmed.includes('res.cloudinary.com') ||
    trimmed.includes('cloudinary.com') ||
    (isCloudinaryConfigured() && (trimmed.startsWith(`${configuredFolder}/`) || trimmed.startsWith('nivasa_hub/')))
  ) {
    // Extract public_id from Cloudinary URL after /upload/ (stripping optional transformations and version)
    const uploadIdx = trimmed.indexOf('/upload/');
    let publicId = trimmed;
    if (uploadIdx !== -1) {
      let afterUpload = trimmed.slice(uploadIdx + '/upload/'.length);
      // Strip optional version segment (v123456/) or leading transformation segments before v\d+/
      afterUpload = afterUpload.split('?')[0].replace(/^(?:[^/]+\/)*?v\d+\//, '');
      publicId = afterUpload.replace(/\.(jpg|jpeg|png|webp|gif|avif)$/i, '');
    }
    return await deleteFromCloudinary(publicId);
  }

  // Extract base filename only to prevent path traversal
  const baseName = path.basename(trimmed);
  if (!baseName || baseName === '.' || baseName === '..') {
    return false;
  }

  // Only delete files conforming to our internal upload naming convention
  const filenamePattern = /^prop-\d+-[0-9a-fA-F-]{36}\.(jpg|jpeg|png|webp)$/;
  if (!filenamePattern.test(baseName)) {
    // External URL (e.g., Unsplash, preset) or non-matching file; do not attempt local deletion
    return false;
  }

  const targetPath = path.resolve(UPLOADS_DIR, baseName);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    console.warn(`[StorageService] Blocked suspicious deletion path: ${relativeUrlOrFilename}`);
    return false;
  }

  try {
    if (fs.existsSync(targetPath)) {
      await fs.promises.unlink(targetPath);
      return true;
    }
  } catch (err) {
    console.warn(`[StorageService] Error deleting file ${baseName}:`, err.message);
  }

  return false;
}

module.exports = {
  isCloudinaryConfigured,
  getUploadsDirectory,
  ensureUploadsDirectory,
  savePropertyImageFile,
  deletePropertyImageFile
};
