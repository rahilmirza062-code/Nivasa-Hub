const express = require('express');
const reviewController = require('../controllers/reviewController');
const {
  authenticateToken,
  optionalAuthenticateToken,
  requireRoles
} = require('../middleware/authMiddleware');

const router = express.Router();

// -----------------------------------------------------------------------------
// 1. Public Review Retrieval Endpoints
// -----------------------------------------------------------------------------

// GET /api/reviews/property/:propertyId - Paginated reviews and aggregate rating stats
router.get(
  '/property/:propertyId',
  optionalAuthenticateToken,
  reviewController.getPropertyReviews
);

// -----------------------------------------------------------------------------
// 2. Student & Teacher Protected Endpoints
// -----------------------------------------------------------------------------

// POST /api/reviews - Submit review and rating for an approved property
router.post(
  '/',
  authenticateToken,
  requireRoles('student', 'teacher'),
  reviewController.createReview
);

// GET /api/reviews/my - Retrieve reviews authored by authenticated user
router.get(
  '/my',
  authenticateToken,
  requireRoles('student', 'teacher'),
  reviewController.getUserReviews
);

// PATCH /api/reviews/:id - Update own review (rating and/or comment)
router.patch(
  '/:id',
  authenticateToken,
  requireRoles('student', 'teacher'),
  reviewController.updateReview
);

// DELETE /api/reviews/:id - Delete own review (or admin deletion)
router.delete(
  '/:id',
  authenticateToken,
  reviewController.deleteReview
);

// -----------------------------------------------------------------------------
// 3. Room Owner Reviews Endpoint
// -----------------------------------------------------------------------------

// GET /api/reviews/owner - Retrieve all reviews across listings owned by authenticated room owner
router.get(
  '/owner',
  authenticateToken,
  requireRoles('room_owner'),
  reviewController.getOwnerPropertyReviews
);

// -----------------------------------------------------------------------------
// 4. Admin Moderation Endpoints
// -----------------------------------------------------------------------------

// GET /api/reviews/admin - Paginated list of all reviews across platform
router.get(
  '/admin',
  authenticateToken,
  requireRoles('admin'),
  reviewController.getAdminReviews
);

// PATCH /api/reviews/:id/moderation - Hide or restore a review
router.patch(
  '/:id/moderation',
  authenticateToken,
  requireRoles('admin'),
  reviewController.moderateReview
);

module.exports = router;
