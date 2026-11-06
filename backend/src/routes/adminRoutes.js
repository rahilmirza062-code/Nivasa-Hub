const express = require('express');
const adminController = require('../controllers/adminController');
const reviewController = require('../controllers/reviewController');
const enquiryController = require('../controllers/enquiryController');
const reportController = require('../controllers/reportController');
const { authenticateToken, requireRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Strict security: All admin routes require valid token and verified admin role
router.use(authenticateToken);
router.use(requireRoles('admin'));

// -----------------------------------------------------------------------------
// Admin Property Moderation Endpoints
// -----------------------------------------------------------------------------

// GET /api/admin/properties/stats - Summary counts for admin cards
router.get('/properties/stats', adminController.getPropertyStats);

// GET /api/admin/properties - Paginated listing with status filter & search
router.get('/properties', adminController.getAdminProperties);

// GET /api/admin/properties/:id - Full details and inspection view for moderation
router.get('/properties/:id', adminController.getAdminPropertyById);

// PATCH /api/admin/properties/:id/status - Approve or reject property listing
router.patch('/properties/:id/status', adminController.updatePropertyModerationStatus);

// -----------------------------------------------------------------------------
// Admin Review Moderation Endpoints
// -----------------------------------------------------------------------------

// GET /api/admin/reviews - Paginated reviews with moderation metrics & filters
router.get('/reviews', reviewController.getAdminReviews);

// PATCH /api/admin/reviews/:id/moderation - Hide or restore a review
router.patch('/reviews/:id/moderation', reviewController.moderateReview);

// DELETE /api/admin/reviews/:id - Permanently delete an inappropriate review
router.delete('/reviews/:id', reviewController.deleteReview);

// -----------------------------------------------------------------------------
// Admin User Management Endpoints (Stage 8)
// -----------------------------------------------------------------------------

// GET /api/admin/users/stats - Summary counts for user management metric cards
router.get('/users/stats', adminController.getAdminUserStats);

// GET /api/admin/users - Paginated user listing with role, status filters & search
router.get('/users', adminController.getAdminUsers);

// GET /api/admin/users/:id - Full profile and activity inspection for admin
router.get('/users/:id', adminController.getAdminUserById);

// PATCH /api/admin/users/:id/status - Activate or deactivate user account
router.patch('/users/:id/status', adminController.updateUserStatus);

// -----------------------------------------------------------------------------
// Admin Enquiry Monitoring Endpoints (Stage 10)
// -----------------------------------------------------------------------------

// GET /api/admin/enquiries/stats - Summary counts for enquiry monitoring cards
router.get('/enquiries/stats', enquiryController.getAdminEnquiryStats);

// GET /api/admin/enquiries - Paginated enquiry listing with status filter & search
router.get('/enquiries', enquiryController.getAdminEnquiries);

// -----------------------------------------------------------------------------
// Admin Reports & Grievances Endpoints (Stage 13)
// -----------------------------------------------------------------------------

// GET /api/admin/reports - Paginated report listing with status/reason filters & search
router.get('/reports', reportController.listAdminReports);

// GET /api/admin/reports/:id - Full detail of a single report
router.get('/reports/:id', reportController.getAdminReportById);

// PATCH /api/admin/reports/:id/status - Update status and add resolution notes
router.patch('/reports/:id/status', reportController.patchReportStatus);

module.exports = router;
