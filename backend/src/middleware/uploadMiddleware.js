/**
 * Upload Middleware for Nivasa Hub Property Images
 *
 * Utilizes Multer 2.x with memoryStorage to buffer uploaded files in RAM.
 * Validates ownership pre-flight BEFORE accepting or writing any files to disk.
 * Enforces maximum 5 MB per file and 10 files per request.
 */

const multer = require('multer');
const { pool } = require('../config/db');

// Multer memory storage configuration
const storage = multer.memoryStorage();

// Maximum limits
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_FILES = 10;

const multerInstance = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES
  }
});

// Support either 'images' array or single 'image' upload
const multerFields = multerInstance.fields([
  { name: 'images', maxCount: 10 },
  { name: 'image', maxCount: 10 }
]);

/**
 * Pre-flight ownership verification middleware.
 * Ensures the property exists, belongs to the logged-in room owner (or admin),
 * and verifies that the property has not already reached the 10-image maximum.
 */
async function verifyPropertyOwnershipForUpload(req, res, next) {
  try {
    const propertyId = parseInt(req.params.id, 10);
    if (!Number.isInteger(propertyId) || propertyId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid property ID. Must be a positive integer.'
      });
    }

    if (!pool) {
      return res.status(503).json({
        success: false,
        message: 'Database service unavailable.'
      });
    }

    // Verify property exists and verify ownership
    const [propRows] = await pool.execute(
      'SELECT id, owner_id, status FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (propRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Property with ID ${propertyId} not found.`
      });
    }

    const property = propRows[0];
    const isOwner = req.user && req.user.id === property.owner_id;
    const isAdmin = req.user && req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to upload or modify images for this property.'
      });
    }

    // Check existing image count
    const [countRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM property_images WHERE property_id = ?',
      [propertyId]
    );

    const existingCount = countRows[0].total || 0;
    if (existingCount >= 10) {
      return res.status(400).json({
        success: false,
        message: `Property already has the maximum allowed images (10). Delete existing images before uploading new ones.`,
        currentCount: existingCount,
        maxAllowed: 10
      });
    }

    req.targetProperty = property;
    req.existingImageCount = existingCount;
    next();
  } catch (error) {
    console.error('[verifyPropertyOwnershipForUpload] Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify property ownership before image upload.'
    });
  }
}

/**
 * Wraps Multer execution to catch and format Multer-specific error codes
 * into consistent API error responses.
 */
function handleMulterUpload(req, res, next) {
  multerFields(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'One or more files exceed the maximum file size limit of 5 MB per image.',
          code: 'FILE_TOO_LARGE'
        });
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
          success: false,
          message: 'Cannot upload more than 10 files in a single request.',
          code: 'TOO_MANY_FILES'
        });
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
          success: false,
          message: `Unexpected form field name: ${err.field}. Please use 'images' or 'image'.`,
          code: 'UNEXPECTED_FIELD'
        });
      }
      return res.status(400).json({
        success: false,
        message: `Upload error: ${err.message}`,
        code: err.code
      });
    } else if (err) {
      return res.status(400).json({
        success: false,
        message: err.message,
        code: 'UPLOAD_ERROR'
      });
    }

    // Consolidate files from both 'images' and 'image' fields
    const files = [];
    if (req.files) {
      if (Array.isArray(req.files.images)) {
        files.push(...req.files.images);
      }
      if (Array.isArray(req.files.image)) {
        files.push(...req.files.image);
      }
    }
    req.uploadedFiles = files;

    next();
  });
}

module.exports = {
  verifyPropertyOwnershipForUpload,
  handleMulterUpload
};
