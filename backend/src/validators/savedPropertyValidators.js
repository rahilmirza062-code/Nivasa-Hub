/**
 * Input Validators for Saved Properties and Favorites Operations
 */

/**
 * Validates numeric property ID from request parameters
 */
function validatePropertyIdParam(propertyId) {
  const parsed = parseInt(propertyId, 10);
  if (isNaN(parsed) || parsed <= 0) {
    return {
      isValid: false,
      error: 'Valid positive numeric property ID is required.',
      propertyId: null
    };
  }
  return {
    isValid: true,
    error: null,
    propertyId: parsed
  };
}

/**
 * Validates pagination query parameters for saved properties listing
 */
function validateSavedPropertyQuery(query = {}) {
  const errors = [];
  const sanitized = {
    page: 1,
    limit: 20
  };

  if (query.page !== undefined && query.page !== '') {
    const p = parseInt(query.page, 10);
    if (isNaN(p) || p < 1) {
      errors.push('Page must be a positive integer.');
    } else {
      sanitized.page = p;
    }
  }

  if (query.limit !== undefined && query.limit !== '') {
    const l = parseInt(query.limit, 10);
    if (isNaN(l) || l < 1) {
      errors.push('Limit must be a positive integer.');
    } else {
      sanitized.limit = Math.min(l, 50); // Cap at 50
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validates payload for syncing local favorites
 */
function validateSyncPayload(data = {}) {
  const errors = [];
  const { propertyIds } = data;

  if (!propertyIds) {
    errors.push('propertyIds array is required.');
    return { isValid: false, errors, sanitizedIds: [] };
  }

  if (!Array.isArray(propertyIds)) {
    errors.push('propertyIds must be an array.');
    return { isValid: false, errors, sanitizedIds: [] };
  }

  const validIds = [];
  for (const item of propertyIds) {
    const id = parseInt(item, 10);
    if (!isNaN(id) && id > 0 && !validIds.includes(id)) {
      validIds.push(id);
    }
  }

  if (validIds.length > 100) {
    errors.push('Cannot sync more than 100 properties in a single request.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitizedIds: validIds
  };
}

module.exports = {
  validatePropertyIdParam,
  validateSavedPropertyQuery,
  validateSyncPayload
};
