const adminService = require('../services/adminService');
const {
  validateAdminPropertyQuery,
  validateAdminStatusUpdate,
  validateAdminUserQuery,
  validateAdminUserIdParam,
  validateAdminUserStatusUpdate
} = require('../validators/adminValidators');

/**
 * Controller retrieving properties for administrative moderation: GET /api/admin/properties
 */
async function getAdminProperties(req, res, next) {
  try {
    const validation = validateAdminPropertyQuery(req.query);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const result = await adminService.getAdminProperties(validation.sanitized);

    return res.status(200).json({
      success: true,
      data: result.properties,
      pagination: result.pagination,
      summary: result.summary
    });
  } catch (error) {
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable. Please verify MySQL configuration.'
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving property moderation statistics: GET /api/admin/properties/stats
 */
async function getPropertyStats(req, res, next) {
  try {
    const stats = await adminService.getModerationStats();
    return res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable.'
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving full property details for moderation: GET /api/admin/properties/:id
 */
async function getAdminPropertyById(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID is required.'
      });
    }

    const property = await adminService.getAdminPropertyById(id);

    return res.status(200).json({
      success: true,
      data: {
        property
      }
    });
  } catch (error) {
    if (error.statusCode === 404 || error.name === 'PropertyNotFoundError') {
      return res.status(404).json({
        success: false,
        error: 'PropertyNotFound',
        message: error.message
      });
    }
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable.'
      });
    }
    next(error);
  }
}

/**
 * Controller updating property moderation status: PATCH /api/admin/properties/:id/status
 * Allows authorized admins to approve or reject listings
 */
async function updatePropertyModerationStatus(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID is required.'
      });
    }

    const validation = validateAdminStatusUpdate(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const result = await adminService.updatePropertyModerationStatus(
      id,
      req.user.id,
      validation.sanitized.status,
      validation.sanitized.rejection_reason
    );

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result
    });
  } catch (error) {
    if (error.statusCode === 404 || error.name === 'PropertyNotFoundError') {
      return res.status(404).json({
        success: false,
        error: 'PropertyNotFound',
        message: error.message
      });
    }
    if (error.statusCode === 403 || error.name === 'ForbiddenAdminActionError') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: error.message
      });
    }
    if (error.statusCode === 400 || error.name === 'AdminValidationError') {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: error.message
      });
    }
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable.'
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving users for administrative management: GET /api/admin/users
 */
async function getAdminUsers(req, res, next) {
  try {
    const validation = validateAdminUserQuery(req.query);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const result = await adminService.getAdminUsers(validation.sanitized);

    return res.status(200).json({
      success: true,
      data: result.users,
      pagination: result.pagination,
      summary: result.summary
    });
  } catch (error) {
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable. Please verify MySQL configuration.'
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving user management summary metrics: GET /api/admin/users/stats
 */
async function getAdminUserStats(req, res, next) {
  try {
    const stats = await adminService.getUserManagementStats();
    return res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable.'
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving full user details for administration: GET /api/admin/users/:id
 */
async function getAdminUserById(req, res, next) {
  try {
    const paramValidation = validateAdminUserIdParam(req.params);
    if (!paramValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: paramValidation.error
      });
    }

    const user = await adminService.getAdminUserById(paramValidation.userId);

    return res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    if (error.statusCode === 404 || error.name === 'UserNotFoundError') {
      return res.status(404).json({
        success: false,
        error: 'UserNotFound',
        message: error.message
      });
    }
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable.'
      });
    }
    next(error);
  }
}

/**
 * Controller updating account active status: PATCH /api/admin/users/:id/status
 */
async function updateUserStatus(req, res, next) {
  try {
    const paramValidation = validateAdminUserIdParam(req.params);
    if (!paramValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: paramValidation.error
      });
    }

    const bodyValidation = validateAdminUserStatusUpdate(req.body);
    if (!bodyValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: bodyValidation.errors[0],
        errors: bodyValidation.errors
      });
    }

    const result = await adminService.updateUserStatus(
      paramValidation.userId,
      req.user.id,
      bodyValidation.sanitized.isActive
    );

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result
    });
  } catch (error) {
    if (error.statusCode === 404 || error.name === 'UserNotFoundError') {
      return res.status(404).json({
        success: false,
        error: 'UserNotFound',
        message: error.message
      });
    }
    if (error.statusCode === 403 || error.name === 'ForbiddenAdminActionError') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: error.message
      });
    }
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable.'
      });
    }
    next(error);
  }
}

module.exports = {
  getAdminProperties,
  getPropertyStats,
  getAdminPropertyById,
  updatePropertyModerationStatus,
  getAdminUsers,
  getAdminUserStats,
  getAdminUserById,
  updateUserStatus
};
