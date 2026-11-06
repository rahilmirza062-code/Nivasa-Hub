const savedPropertyService = require('../services/savedPropertyService');
const {
  validatePropertyIdParam,
  validateSavedPropertyQuery,
  validateSyncPayload
} = require('../validators/savedPropertyValidators');

/**
 * Controller retrieving authenticated user's saved, approved properties: GET /api/saved-properties
 */
async function getSavedProperties(req, res, next) {
  try {
    const validation = validateSavedPropertyQuery(req.query);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const result = await savedPropertyService.getSavedProperties(req.user.id, validation.sanitized);

    return res.status(200).json({
      success: true,
      data: result.properties,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable. Please verify backend database configuration.'
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving saved property IDs for the authenticated user: GET /api/saved-properties/ids
 */
async function getSavedPropertyIds(req, res, next) {
  try {
    const ids = await savedPropertyService.getSavedPropertyIds(req.user.id);

    return res.status(200).json({
      success: true,
      data: ids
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
 * Controller saving a property to favorites: POST /api/saved-properties/:propertyId
 */
async function saveProperty(req, res, next) {
  try {
    const validation = validatePropertyIdParam(req.params.propertyId);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.error
      });
    }

    const result = await savedPropertyService.saveProperty(req.user.id, validation.propertyId);

    return res.status(201).json({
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
    if (error.statusCode === 400 || error.name === 'PropertyNotApprovedError') {
      return res.status(400).json({
        success: false,
        error: 'PropertyNotApproved',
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
 * Controller removing a saved property: DELETE /api/saved-properties/:propertyId
 */
async function removeSavedProperty(req, res, next) {
  try {
    const validation = validatePropertyIdParam(req.params.propertyId);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.error
      });
    }

    const result = await savedPropertyService.removeSavedProperty(req.user.id, validation.propertyId);

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result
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
 * Controller safely syncing local favorites: POST /api/saved-properties/sync
 */
async function syncLocalProperties(req, res, next) {
  try {
    const validation = validateSyncPayload(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const result = await savedPropertyService.syncLocalProperties(req.user.id, validation.sanitizedIds);

    return res.status(200).json({
      success: true,
      message: `Synced ${result.syncedCount} local favorites to your account.`,
      data: result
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

module.exports = {
  getSavedProperties,
  getSavedPropertyIds,
  saveProperty,
  removeSavedProperty,
  syncLocalProperties
};
