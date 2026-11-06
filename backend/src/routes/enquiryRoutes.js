const express = require('express');
const enquiryController = require('../controllers/enquiryController');
const { authenticateToken, requireRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Strict security: All enquiry endpoints require authenticated token
router.use(authenticateToken);

// -----------------------------------------------------------------------------
// Student / Faculty Enquiry Endpoints
// -----------------------------------------------------------------------------

// POST /api/enquiries - Submit an enquiry for an approved property listing
router.post(
  '/',
  requireRoles('student', 'teacher'),
  enquiryController.createEnquiry
);

// GET /api/enquiries/my - List enquiries submitted by the authenticated student/teacher
router.get(
  '/my',
  requireRoles('student', 'teacher'),
  enquiryController.getStudentEnquiries
);

// -----------------------------------------------------------------------------
// Room Owner Enquiry Management Endpoints
// -----------------------------------------------------------------------------

// GET /api/enquiries/owner - List enquiries received for the authenticated owner's listings
router.get(
  '/owner',
  requireRoles('room_owner'),
  enquiryController.getOwnerEnquiries
);

// PATCH /api/enquiries/:id/respond - Property host replies to an enquiry
router.patch(
  '/:id/respond',
  requireRoles('room_owner'),
  enquiryController.respondToEnquiry
);

// PATCH /api/enquiries/:id/status - Property host updates enquiry status (pending, responded, closed)
router.patch(
  '/:id/status',
  requireRoles('room_owner'),
  enquiryController.updateEnquiryStatus
);

// -----------------------------------------------------------------------------
// Shared / Detailed Inspection Endpoint
// -----------------------------------------------------------------------------

// GET /api/enquiries/:id - View single enquiry (admin, student author, or listing host)
router.get(
  '/:id',
  enquiryController.getEnquiryById
);

module.exports = router;
