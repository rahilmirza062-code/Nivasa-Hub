const propertyService = require('../services/propertyService');
const {
  validateCreateProperty,
  validateUpdateProperty,
  validateStatusUpdate,
  validatePropertyQuery,
  validateOwnerPropertyQuery
} = require('../validators/propertyValidators');

/**
 * Controller handling public property discovery: GET /api/properties
 * Returns only approved listings with pagination and filters
 */
async function getPublicProperties(req, res, next) {
  try {
    const validation = validatePropertyQuery(req.query);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const result = await propertyService.getPublicProperties(validation.sanitized);

    return res.status(200).json({
      success: true,
      data: result.properties,
      properties: result.properties,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode === 503 || error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable. Please check backend configuration.'
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving full details of a single property: GET /api/properties/:id
 * Only approved properties are publicly accessible (owner and admin can view pending/unavailable)
 */
async function getPropertyById(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID is required.'
      });
    }

    const property = await propertyService.getPropertyById(id, { user: req.user });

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
 * Controller creating new property listing: POST /api/properties
 * Enforces room_owner role and atomic transaction insertion
 */
async function createProperty(req, res, next) {
  try {
    const validation = validateCreateProperty(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const created = await propertyService.createProperty(req.user.id, validation.sanitized);

    return res.status(201).json({
      success: true,
      message: 'Property listing created successfully and submitted for verification.',
      data: {
        property: created
      }
    });
  } catch (error) {
    if (error.statusCode === 403 || error.name === 'ForbiddenPropertyActionError') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: error.message
      });
    }
    if (error.statusCode === 400 || error.name === 'PropertyValidationError') {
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
 * Controller retrieving owner's listings: GET /api/properties/owner/my-listings
 */
async function getOwnerProperties(req, res, next) {
  try {
    const validation = validateOwnerPropertyQuery(req.query);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const properties = await propertyService.getOwnerProperties(req.user.id, validation.sanitized);

    const summary = {
      total: properties.length,
      approved: properties.filter(p => p.status === 'approved').length,
      pending: properties.filter(p => p.status === 'pending').length,
      rejected: properties.filter(p => p.status === 'rejected').length,
      unavailable: properties.filter(p => p.status === 'unavailable').length
    };

    return res.status(200).json({
      success: true,
      data: {
        properties,
        summary
      }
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
 * Controller updating property listing: PUT /api/properties/:id
 * Enforces ownership and re-review policy
 */
async function updateProperty(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID is required.'
      });
    }

    const validation = validateUpdateProperty(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const updated = await propertyService.updateProperty(id, req.user.id, validation.sanitized);

    return res.status(200).json({
      success: true,
      message: 'Property listing updated successfully.',
      data: {
        property: updated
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
    if (error.statusCode === 403 || error.name === 'ForbiddenPropertyActionError') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: error.message
      });
    }
    if (error.statusCode === 400 || error.name === 'PropertyValidationError') {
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
 * Controller updating property status / availability: PATCH /api/properties/:id/status
 */
async function updatePropertyStatus(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID is required.'
      });
    }

    const validation = validateStatusUpdate(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const result = await propertyService.updatePropertyStatus(id, req.user.id, validation.sanitized.status);

    return res.status(200).json({
      success: true,
      message: `Property status updated to '${validation.sanitized.status}'.`,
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
    if (error.statusCode === 403 || error.name === 'ForbiddenPropertyActionError') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: error.message
      });
    }
    if (error.statusCode === 400 || error.name === 'PropertyValidationError') {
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
 * Controller deleting an owner listing: DELETE /api/properties/:id
 */
async function deleteProperty(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID is required.'
      });
    }

    const result = await propertyService.deleteProperty(id, req.user.id);

    return res.status(200).json({
      success: true,
      message: 'Property listing deleted successfully.',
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
    if (error.statusCode === 403 || error.name === 'ForbiddenPropertyActionError') {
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
  getPublicProperties,
  getPropertyById,
  createProperty,
  getOwnerProperties,
  updateProperty,
  updatePropertyStatus,
  deleteProperty
};
