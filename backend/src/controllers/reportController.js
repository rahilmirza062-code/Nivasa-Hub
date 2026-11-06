/**
 * Report Controller – Stage 13
 * Handles HTTP layer for Reports & Grievances endpoints
 */

const reportService = require('../services/reportService');
const {
  validateCreateReportInput,
  validateReportStatusUpdate,
  validateReportQuery
} = require('../validators/reportValidators');

// ── Helper: map service errors to HTTP responses ──────────────────────────────

function handleServiceError(error, res) {
  const statusCode = error.statusCode || 500;
  const errorName = error.name || 'InternalError';

  if (statusCode >= 500 && !error.statusCode) {
    console.error('[reportController] Unexpected error:', error);
  }

  return res.status(statusCode).json({
    success: false,
    error: errorName,
    message: error.message || 'An unexpected error occurred.'
  });
}

// ── Student / Teacher Endpoints ───────────────────────────────────────────────

/**
 * POST /api/reports
 * Submit a new grievance report
 */
async function submitReport(req, res) {
  const { isValid, errors, sanitized } = validateCreateReportInput(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      error: 'ValidationError',
      message: 'Invalid report data.',
      errors
    });
  }

  try {
    const report = await reportService.createReport(
      req.user.id,
      req.user.role,
      sanitized
    );

    return res.status(201).json({
      success: true,
      message: 'Your report has been submitted successfully. Our team will review it shortly.',
      data: report
    });
  } catch (error) {
    return handleServiceError(error, res);
  }
}

/**
 * GET /api/reports/me
 * Retrieve own reports (paginated)
 */
async function getMyReports(req, res) {
  const { isValid, errors, sanitized } = validateReportQuery(req.query);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      error: 'ValidationError',
      message: 'Invalid query parameters.',
      errors
    });
  }

  try {
    const result = await reportService.getUserReports(req.user.id, sanitized);

    return res.status(200).json({
      success: true,
      data: result.reports,
      pagination: result.pagination
    });
  } catch (error) {
    return handleServiceError(error, res);
  }
}

// ── Admin Endpoints ───────────────────────────────────────────────────────────

/**
 * GET /api/admin/reports
 * Admin: List all reports with filters
 */
async function listAdminReports(req, res) {
  const { isValid, errors, sanitized } = validateReportQuery(req.query);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      error: 'ValidationError',
      message: 'Invalid query parameters.',
      errors
    });
  }

  try {
    const result = await reportService.getAdminReports(sanitized);

    return res.status(200).json({
      success: true,
      data: result.reports,
      summary: result.summary,
      pagination: result.pagination
    });
  } catch (error) {
    return handleServiceError(error, res);
  }
}

/**
 * GET /api/admin/reports/:id
 * Admin: Get full detail of a single report
 */
async function getAdminReportById(req, res) {
  const reportId = parseInt(req.params.id, 10);
  if (isNaN(reportId) || reportId <= 0) {
    return res.status(400).json({
      success: false,
      error: 'ValidationError',
      message: 'Invalid report ID.'
    });
  }

  try {
    const report = await reportService.getReportById(reportId);

    return res.status(200).json({
      success: true,
      data: report
    });
  } catch (error) {
    return handleServiceError(error, res);
  }
}

/**
 * PATCH /api/admin/reports/:id/status
 * Admin: Update report status and optional resolution notes
 */
async function patchReportStatus(req, res) {
  const reportId = parseInt(req.params.id, 10);
  if (isNaN(reportId) || reportId <= 0) {
    return res.status(400).json({
      success: false,
      error: 'ValidationError',
      message: 'Invalid report ID.'
    });
  }

  const { isValid, errors, sanitized } = validateReportStatusUpdate(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      error: 'ValidationError',
      message: 'Invalid status update data.',
      errors
    });
  }

  try {
    const updated = await reportService.updateReportStatus(reportId, sanitized);

    return res.status(200).json({
      success: true,
      message: `Report status updated to '${sanitized.status}'.`,
      data: updated
    });
  } catch (error) {
    return handleServiceError(error, res);
  }
}

module.exports = {
  submitReport,
  getMyReports,
  listAdminReports,
  getAdminReportById,
  patchReportStatus
};
