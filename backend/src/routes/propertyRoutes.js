const express = require('express');
const propertyController = require('../controllers/propertyController');
const propertyImageController = require('../controllers/propertyImageController');
const enquiryController = require('../controllers/enquiryController');
const reviewController = require('../controllers/reviewController');
const {
  authenticateToken,
  optionalAuthenticateToken,
  requireRoles
} = require('../middleware/authMiddleware');
const {
  verifyPropertyOwnershipForUpload,
  handleMulterUpload
} = require('../middleware/uploadMiddleware');

const router = express.Router();

// -----------------------------------------------------------------------------
// 1. Public Discovery Endpoints
// -----------------------------------------------------------------------------
// GET /api/properties - Public search and paginated browsing (approved listings only)
router.get('/', propertyController.getPublicProperties);

// -----------------------------------------------------------------------------
// 2. Room Owner Protected Management Endpoints
// Note: /owner/my-listings MUST be mounted before /:id to prevent route collision
// -----------------------------------------------------------------------------
// GET /api/properties/owner/my-listings - Retrieve all listings owned by logged-in room owner
router.get(
  '/owner/my-listings',
  authenticateToken,
  requireRoles('room_owner'),
  propertyController.getOwnerProperties
);

// GET /api/properties/owner/enquiries - Retrieve all enquiries for listings owned by logged-in room owner
router.get(
  '/owner/enquiries',
  authenticateToken,
  requireRoles('room_owner'),
  enquiryController.getOwnerEnquiries
);

// GET /api/properties/owner/reviews - Retrieve all reviews for listings owned by logged-in room owner
router.get(
  '/owner/reviews',
  authenticateToken,
  requireRoles('room_owner'),
  reviewController.getOwnerPropertyReviews
);

// POST /api/properties - Create a new property listing (pending moderation)
router.post(
  '/',
  authenticateToken,
  requireRoles('room_owner'),
  propertyController.createProperty
);

// PUT /api/properties/:id - Update existing property listing
router.put(
  '/:id',
  authenticateToken,
  requireRoles('room_owner'),
  propertyController.updateProperty
);

// PATCH /api/properties/:id/status - Update availability status (e.g. mark unavailable)
router.patch(
  '/:id/status',
  authenticateToken,
  requireRoles('room_owner'),
  propertyController.updatePropertyStatus
);

// DELETE /api/properties/:id - Safely delete owner listing
router.delete(
  '/:id',
  authenticateToken,
  requireRoles('room_owner'),
  propertyController.deleteProperty
);

// -----------------------------------------------------------------------------
// 3. Property Image Management Endpoints
// -----------------------------------------------------------------------------
// GET /api/properties/:id/images - Retrieve all images for a property
router.get(
  '/:id/images',
  optionalAuthenticateToken,
  propertyImageController.getPropertyImages
);

// POST /api/properties/:id/images - Upload images (room_owner or admin)
router.post(
  '/:id/images',
  authenticateToken,
  requireRoles('room_owner', 'admin'),
  verifyPropertyOwnershipForUpload,
  handleMulterUpload,
  propertyImageController.uploadImages
);

// PATCH /api/properties/:id/images/:imageId/primary - Set primary cover image
router.patch(
  '/:id/images/:imageId/primary',
  authenticateToken,
  requireRoles('room_owner', 'admin'),
  propertyImageController.setPrimaryImage
);

// DELETE /api/properties/:id/images/:imageId - Delete image
router.delete(
  '/:id/images/:imageId',
  authenticateToken,
  requireRoles('room_owner', 'admin'),
  propertyImageController.deleteImage
);

// PATCH /api/properties/:id/images/order - Reorder images
router.patch(
  '/:id/images/order',
  authenticateToken,
  requireRoles('room_owner', 'admin'),
  propertyImageController.reorderImages
);

// -----------------------------------------------------------------------------
// 4. Single Property Detail (Public / Authenticated)
// -----------------------------------------------------------------------------
// GET /api/properties/:id/reviews - Public reviews for property listing
router.get(
  '/:id/reviews',
  optionalAuthenticateToken,
  reviewController.getPropertyReviews
);

// GET /api/properties/:id - Retrieve listing details (only approved, or pending/unavailable if owner/admin)
router.get(
  '/:id',
  optionalAuthenticateToken,
  propertyController.getPropertyById
);

module.exports = router;
