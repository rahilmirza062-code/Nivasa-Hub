/**
 * Property Image Service for Nivasa Hub
 *
 * Handles direct image uploads, storage, retrieval, primary image selection,
 * image deletion, and order updates with strict role and ownership checks.
 */

const { pool } = require('../config/db');
const storageService = require('./storageService');
const { validateImageBuffer } = require('../utils/fileValidation');

class ImageServiceError extends Error {
  constructor(message, statusCode = 400, code = 'IMAGE_ERROR') {
    super(message);
    this.name = 'ImageServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function ensureDb() {
  if (!pool) {
    throw new ImageServiceError('Database is currently unreachable.', 503, 'DB_UNAVAILABLE');
  }
}

/**
 * Verifies property exists and verifies user has room_owner (and owns the property) or admin role.
 */
async function verifyPropertyAccess(propertyId, user, requireOwnership = true) {
  ensureDb();

  const [rows] = await pool.execute(
    'SELECT id, owner_id, status FROM properties WHERE id = ? LIMIT 1',
    [propertyId]
  );

  if (rows.length === 0) {
    throw new ImageServiceError(`Property with ID ${propertyId} not found.`, 404, 'PROPERTY_NOT_FOUND');
  }

  const property = rows[0];

  if (requireOwnership) {
    if (!user) {
      throw new ImageServiceError('Authentication required.', 401, 'UNAUTHORIZED');
    }
    const isOwner = user.id === property.owner_id;
    const isAdmin = user.role === 'admin';
    if (!isOwner && !isAdmin) {
      throw new ImageServiceError('You do not have permission to manage images for this property.', 403, 'FORBIDDEN');
    }
  } else {
    // Public retrieval visibility: if not approved, only owner or admin can view
    if (property.status !== 'approved') {
      const isOwner = user && user.id === property.owner_id;
      const isAdmin = user && user.role === 'admin';
      if (!isOwner && !isAdmin) {
        throw new ImageServiceError(`Property with ID ${propertyId} is currently not available.`, 404, 'PROPERTY_NOT_FOUND');
      }
    }
  }

  return property;
}

/**
 * Retrieves all images for a property
 */
async function getPropertyImages(propertyId, user = null) {
  ensureDb();
  await verifyPropertyAccess(propertyId, user, false);

  const [images] = await pool.execute(
    `SELECT id, property_id, image_url, caption, is_primary, display_order, created_at
     FROM property_images
     WHERE property_id = ?
     ORDER BY is_primary DESC, display_order ASC, id ASC`,
    [propertyId]
  );

  return images.map(img => ({
    id: img.id,
    propertyId: img.property_id,
    imageUrl: img.image_url,
    caption: img.caption,
    isPrimary: Boolean(img.is_primary),
    displayOrder: img.display_order,
    createdAt: img.created_at
  }));
}

/**
 * Handles uploading one or more image files for a property.
 * Validates buffers, saves to disk, inserts into property_images inside a transaction,
 * and cleans up new files if anything fails.
 */
async function uploadPropertyImages(propertyId, user, files = [], metadata = {}) {
  ensureDb();
  await verifyPropertyAccess(propertyId, user, true);

  if (!Array.isArray(files) || files.length === 0) {
    throw new ImageServiceError('No image files provided for upload.', 400, 'NO_FILES');
  }

  // 1. Check existing image count (max 10 total)
  const [countRows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM property_images WHERE property_id = ?',
    [propertyId]
  );
  const currentCount = countRows[0].total || 0;

  if (currentCount + files.length > 10) {
    throw new ImageServiceError(
      `Cannot upload ${files.length} images. Property currently has ${currentCount} images, and the maximum allowed is 10.`,
      400,
      'LIMIT_EXCEEDED'
    );
  }

  // 2. Validate all file buffers BEFORE writing any to disk
  const validatedFiles = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const validation = validateImageBuffer(file.buffer, file.originalname);
    if (!validation.isValid) {
      throw new ImageServiceError(
        `File "${file.originalname || `Image ${i + 1}`}": ${validation.error}`,
        400,
        'INVALID_FILE'
      );
    }
    validatedFiles.push({
      file,
      format: validation.format,
      ext: validation.ext
    });
  }

  // 3. Save files to disk (keep track of saved items for cleanup if DB fails)
  const savedFiles = [];
  try {
    for (const item of validatedFiles) {
      const saved = await storageService.savePropertyImageFile(
        item.file.buffer,
        propertyId,
        item.ext
      );
      savedFiles.push({
        ...saved,
        originalname: item.file.originalname
      });
    }
  } catch (saveErr) {
    // Clean up any files written during this attempt
    for (const saved of savedFiles) {
      await storageService.deletePropertyImageFile(saved.relativeUrl);
    }
    throw new ImageServiceError(
      saveErr.statusCode === 503 ? saveErr.message : `Failed to save image file: ${saveErr.message}`,
      saveErr.statusCode || 500,
      saveErr.code || 'STORAGE_WRITE_ERROR'
    );
  }

  // 4. Insert image records atomically inside a MySQL transaction
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Check if property currently has a primary image
    const [primaryRows] = await connection.execute(
      'SELECT id FROM property_images WHERE property_id = ? AND is_primary = 1 LIMIT 1',
      [propertyId]
    );
    const hasExistingPrimary = primaryRows.length > 0;

    // Get current max display_order
    const [maxOrderRows] = await connection.execute(
      'SELECT COALESCE(MAX(display_order), -1) AS max_order FROM property_images WHERE property_id = ?',
      [propertyId]
    );
    let nextOrder = (maxOrderRows[0].max_order || 0) + 1;

    const insertedRows = [];
    const captions = Array.isArray(metadata.captions) ? metadata.captions : [];

    for (let i = 0; i < savedFiles.length; i++) {
      const saved = savedFiles[i];
      // If property had no primary image, make the first newly uploaded image primary
      const isPrimary = !hasExistingPrimary && i === 0;
      const caption = captions[i] ? String(captions[i]).trim().substring(0, 255) : null;
      const displayOrder = nextOrder++;

      const [insertResult] = await connection.execute(
        `INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
         VALUES (?, ?, ?, ?, ?)`,
        [propertyId, saved.relativeUrl, caption, isPrimary ? 1 : 0, displayOrder]
      );

      insertedRows.push({
        id: insertResult.insertId,
        propertyId,
        imageUrl: saved.relativeUrl,
        caption,
        isPrimary,
        displayOrder
      });
    }

    await connection.commit();

    // Fetch updated complete list of images for this property
    const allImages = await getPropertyImages(propertyId, user);

    return {
      uploaded: insertedRows,
      images: allImages,
      totalCount: allImages.length
    };
  } catch (dbErr) {
    await connection.rollback();
    // Clean up all newly written files on disk
    for (const saved of savedFiles) {
      await storageService.deletePropertyImageFile(saved.relativeUrl);
    }
    console.error('[uploadPropertyImages] Transaction failed, cleaned up newly saved files:', dbErr.message);
    throw new ImageServiceError(`Database error during image upload: ${dbErr.message}`, 500, 'DB_TRANSACTION_FAILED');
  } finally {
    connection.release();
  }
}

/**
 * Sets a specific image as the primary cover image for the property
 */
async function setPrimaryImage(propertyId, imageId, user) {
  ensureDb();
  await verifyPropertyAccess(propertyId, user, true);

  const safeImageId = parseInt(imageId, 10);
  if (isNaN(safeImageId) || safeImageId <= 0) {
    throw new ImageServiceError('Valid image ID is required.', 400, 'INVALID_IMAGE_ID');
  }

  // Check image exists for this property
  const [imgRows] = await pool.execute(
    'SELECT id, is_primary FROM property_images WHERE id = ? AND property_id = ? LIMIT 1',
    [safeImageId, propertyId]
  );

  if (imgRows.length === 0) {
    throw new ImageServiceError(`Image with ID ${safeImageId} does not exist for this property.`, 404, 'IMAGE_NOT_FOUND');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Set all images of this property to non-primary
    await connection.execute(
      'UPDATE property_images SET is_primary = 0 WHERE property_id = ?',
      [propertyId]
    );

    // Set target image to primary
    await connection.execute(
      'UPDATE property_images SET is_primary = 1 WHERE id = ? AND property_id = ?',
      [safeImageId, propertyId]
    );

    await connection.commit();

    const allImages = await getPropertyImages(propertyId, user);
    return {
      success: true,
      primaryImageId: safeImageId,
      images: allImages
    };
  } catch (error) {
    await connection.rollback();
    throw new ImageServiceError(`Failed to set primary image: ${error.message}`, 500, 'PRIMARY_UPDATE_FAILED');
  } finally {
    connection.release();
  }
}

/**
 * Deletes an image record from the database and removes the file from local storage if managed.
 * If the deleted image was primary, promotes the next image in order to primary.
 */
async function deletePropertyImage(propertyId, imageId, user) {
  ensureDb();
  await verifyPropertyAccess(propertyId, user, true);

  const safeImageId = parseInt(imageId, 10);
  if (isNaN(safeImageId) || safeImageId <= 0) {
    throw new ImageServiceError('Valid image ID is required.', 400, 'INVALID_IMAGE_ID');
  }

  const [imgRows] = await pool.execute(
    'SELECT id, property_id, image_url, is_primary FROM property_images WHERE id = ? AND property_id = ? LIMIT 1',
    [safeImageId, propertyId]
  );

  if (imgRows.length === 0) {
    throw new ImageServiceError(`Image with ID ${safeImageId} does not exist for this property.`, 404, 'IMAGE_NOT_FOUND');
  }

  const imageToDelete = imgRows[0];
  const wasPrimary = Boolean(imageToDelete.is_primary);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Delete record from database
    await connection.execute(
      'DELETE FROM property_images WHERE id = ? AND property_id = ?',
      [safeImageId, propertyId]
    );

    // If deleted image was primary, promote next available image
    if (wasPrimary) {
      const [remaining] = await connection.execute(
        'SELECT id FROM property_images WHERE property_id = ? ORDER BY display_order ASC, id ASC LIMIT 1',
        [propertyId]
      );
      if (remaining.length > 0) {
        await connection.execute(
          'UPDATE property_images SET is_primary = 1 WHERE id = ?',
          [remaining[0].id]
        );
      }
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw new ImageServiceError(`Failed to delete image record: ${error.message}`, 500, 'DELETE_FAILED');
  } finally {
    connection.release();
  }

  // Safely delete file from local disk (if it is a local managed upload; external URLs safely ignored)
  await storageService.deletePropertyImageFile(imageToDelete.image_url);

  const allImages = await getPropertyImages(propertyId, user);
  return {
    deletedImageId: safeImageId,
    images: allImages,
    totalCount: allImages.length
  };
}

/**
 * Reorders property images by updating display_order values
 */
async function reorderPropertyImages(propertyId, user, orderItems = []) {
  ensureDb();
  await verifyPropertyAccess(propertyId, user, true);

  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    throw new ImageServiceError('Order items must be a non-empty array.', 400, 'INVALID_ORDER_DATA');
  }

  // orderItems can be either array of IDs [1, 2, 3] or array of objects [{ id: 1, displayOrder: 0 }]
  const normalized = orderItems.map((item, index) => {
    if (typeof item === 'number' || typeof item === 'string') {
      return { id: parseInt(item, 10), displayOrder: index };
    } else if (item && typeof item === 'object') {
      return {
        id: parseInt(item.id, 10),
        displayOrder: Number.isInteger(Number(item.displayOrder ?? item.display_order))
          ? Number(item.displayOrder ?? item.display_order)
          : index
      };
    }
    return null;
  }).filter(item => item && !isNaN(item.id) && item.id > 0);

  if (normalized.length === 0) {
    throw new ImageServiceError('No valid image IDs found in order data.', 400, 'INVALID_ORDER_DATA');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    for (const item of normalized) {
      await connection.execute(
        'UPDATE property_images SET display_order = ? WHERE id = ? AND property_id = ?',
        [item.displayOrder, item.id, propertyId]
      );
    }

    await connection.commit();

    const allImages = await getPropertyImages(propertyId, user);
    return {
      reordered: true,
      images: allImages
    };
  } catch (error) {
    await connection.rollback();
    throw new ImageServiceError(`Failed to reorder images: ${error.message}`, 500, 'REORDER_FAILED');
  } finally {
    connection.release();
  }
}

module.exports = {
  ImageServiceError,
  getPropertyImages,
  uploadPropertyImages,
  setPrimaryImage,
  deletePropertyImage,
  reorderPropertyImages
};
