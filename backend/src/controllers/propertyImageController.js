/**
 * Property Image Controller for Nivasa Hub
 *
 * Exposes API endpoints for image uploads, retrieval, cover selection,
 * safe deletion, and ordering.
 */

const propertyImageService = require('../services/propertyImageService');

/**
 * POST /api/properties/:id/images
 * Uploads one or more images (JPEG, PNG, WebP) to the property
 */
async function uploadImages(req, res, next) {
  try {
    const propertyId = parseInt(req.params.id, 10);
    const files = req.uploadedFiles || [];

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'No files uploaded. Please attach at least one image file under field "images" or "image".'
      });
    }

    // Optional captions supplied as JSON string or array in body
    let captions = [];
    if (req.body.captions) {
      if (typeof req.body.captions === 'string') {
        try {
          captions = JSON.parse(req.body.captions);
        } catch (_) {
          captions = [req.body.captions];
        }
      } else if (Array.isArray(req.body.captions)) {
        captions = req.body.captions;
      }
    }

    const result = await propertyImageService.uploadPropertyImages(
      propertyId,
      req.user,
      files,
      { captions }
    );

    return res.status(201).json({
      success: true,
      message: `Successfully uploaded ${result.uploaded.length} image(s).`,
      data: result
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.code || 'ImageError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * GET /api/properties/:id/images
 * Retrieves all images for a property
 */
async function getPropertyImages(req, res, next) {
  try {
    const propertyId = parseInt(req.params.id, 10);
    if (isNaN(propertyId) || propertyId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID is required.'
      });
    }

    const images = await propertyImageService.getPropertyImages(propertyId, req.user);

    return res.status(200).json({
      success: true,
      data: {
        images,
        count: images.length
      }
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.code || 'ImageError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * PATCH /api/properties/:id/images/:imageId/primary
 * Sets a specific image as the cover/primary image
 */
async function setPrimaryImage(req, res, next) {
  try {
    const propertyId = parseInt(req.params.id, 10);
    const imageId = parseInt(req.params.imageId, 10);

    if (isNaN(propertyId) || propertyId <= 0 || isNaN(imageId) || imageId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID and image ID are required.'
      });
    }

    const result = await propertyImageService.setPrimaryImage(propertyId, imageId, req.user);

    return res.status(200).json({
      success: true,
      message: 'Primary cover image updated successfully.',
      data: result
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.code || 'ImageError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * DELETE /api/properties/:id/images/:imageId
 * Safely deletes an image record and removes local file from disk
 */
async function deleteImage(req, res, next) {
  try {
    const propertyId = parseInt(req.params.id, 10);
    const imageId = parseInt(req.params.imageId, 10);

    if (isNaN(propertyId) || propertyId <= 0 || isNaN(imageId) || imageId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID and image ID are required.'
      });
    }

    const result = await propertyImageService.deletePropertyImage(propertyId, imageId, req.user);

    return res.status(200).json({
      success: true,
      message: 'Image deleted successfully.',
      data: result
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.code || 'ImageError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * PATCH /api/properties/:id/images/order
 * Reorders images for a property
 */
async function reorderImages(req, res, next) {
  try {
    const propertyId = parseInt(req.params.id, 10);
    if (isNaN(propertyId) || propertyId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID is required.'
      });
    }

    const orderData = req.body.order || req.body.images;
    if (!orderData) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Order data must be provided under "order" or "images".'
      });
    }

    const result = await propertyImageService.reorderPropertyImages(propertyId, req.user, orderData);

    return res.status(200).json({
      success: true,
      message: 'Images reordered successfully.',
      data: result
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.code || 'ImageError',
        message: error.message
      });
    }
    next(error);
  }
}

module.exports = {
  uploadImages,
  getPropertyImages,
  setPrimaryImage,
  deleteImage,
  reorderImages
};
