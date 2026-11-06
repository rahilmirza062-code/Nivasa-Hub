/**
 * Report Routes – Stage 13
 * Endpoints for authenticated student/teacher report submission and viewing own reports
 */

const express = require('express');
const { authenticateToken, requireRoles } = require('../middleware/authMiddleware');
const { reportSubmitLimiter } = require('../middleware/reportRateLimiter');
const reportController = require('../controllers/reportController');

const router = express.Router();

// All report routes require authentication
router.use(authenticateToken);

// POST /api/reports – submit a new grievance report (student/teacher only, rate-limited)
router.post(
  '/',
  requireRoles('student', 'teacher'),
  reportSubmitLimiter,
  reportController.submitReport
);

// GET /api/reports/me – retrieve own submitted reports (student/teacher)
router.get(
  '/me',
  requireRoles('student', 'teacher'),
  reportController.getMyReports
);

module.exports = router;
