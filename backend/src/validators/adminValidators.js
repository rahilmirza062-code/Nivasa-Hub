/**
 * Input Validators for Admin Operations and Property Moderation
 */

const ALLOWED_ADMIN_STATUS_FILTERS = ['all', 'pending', 'approved', 'rejected', 'unavailable'];
const ALLOWED_MODERATION_STATUSES = ['approved', 'rejected', 'unavailable', 'pending'];
const ALLOWED_USER_ROLES = ['all', 'student', 'teacher', 'room_owner', 'admin'];
const ALLOWED_USER_STATUS_FILTERS = ['all', 'active', 'inactive'];

/**
 * Validates admin properties listing query parameters
 */
function validateAdminPropertyQuery(query = {}) {
  const errors = [];
  const sanitized = {
    page: 1,
    limit: 20,
    status: 'all'
  };

  // 1. Pagination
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
      sanitized.limit = Math.min(l, 50); // Cap at 50 for safety
    }
  }

  // 2. Status filter
  if (query.status && typeof query.status === 'string' && query.status.trim()) {
    const st = query.status.trim().toLowerCase();
    if (!ALLOWED_ADMIN_STATUS_FILTERS.includes(st)) {
      errors.push(`Invalid status filter. Must be one of: ${ALLOWED_ADMIN_STATUS_FILTERS.join(', ')}.`);
    } else {
      sanitized.status = st;
    }
  }

  // 3. Search query
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    sanitized.search = query.search.trim().substring(0, 100);
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validates status update payload for property moderation
 */
function validateAdminStatusUpdate(data = {}) {
  const errors = [];
  const { status, rejection_reason } = data;

  if (!status || typeof status !== 'string') {
    errors.push('Status is required.');
  } else if (!ALLOWED_MODERATION_STATUSES.includes(status.trim().toLowerCase())) {
    errors.push(`Invalid status. Must be one of: ${ALLOWED_MODERATION_STATUSES.join(', ')}.`);
  }

  let sanitizedReason = null;
  if (rejection_reason !== undefined && rejection_reason !== null) {
    if (typeof rejection_reason !== 'string') {
      errors.push('Rejection reason must be a string.');
    } else {
      sanitizedReason = rejection_reason.trim().substring(0, 500);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      status: status ? status.trim().toLowerCase() : undefined,
      rejection_reason: sanitizedReason
    }
  };
}

/**
 * Validates admin user listing query parameters
 */
function validateAdminUserQuery(query = {}) {
  const errors = [];
  const sanitized = {
    page: 1,
    limit: 20,
    role: 'all',
    status: 'all'
  };

  // 1. Pagination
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
      sanitized.limit = Math.min(l, 100);
    }
  }

  // 2. Role filter
  if (query.role && typeof query.role === 'string' && query.role.trim()) {
    const r = query.role.trim().toLowerCase();
    if (!ALLOWED_USER_ROLES.includes(r)) {
      errors.push(`Invalid role filter. Must be one of: ${ALLOWED_USER_ROLES.join(', ')}.`);
    } else {
      sanitized.role = r;
    }
  }

  // 3. Status filter
  if (query.status && typeof query.status === 'string' && query.status.trim()) {
    const st = query.status.trim().toLowerCase();
    if (!ALLOWED_USER_STATUS_FILTERS.includes(st)) {
      errors.push(`Invalid status filter. Must be one of: ${ALLOWED_USER_STATUS_FILTERS.join(', ')}.`);
    } else {
      sanitized.status = st;
    }
  }

  // 4. Search query
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    sanitized.search = query.search.trim().substring(0, 100);
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validates user ID URL parameter
 */
function validateAdminUserIdParam(params = {}) {
  const userId = parseInt(params.id, 10);
  if (isNaN(userId) || userId <= 0) {
    return {
      isValid: false,
      userId: null,
      error: 'Valid numeric user ID is required.'
    };
  }

  return {
    isValid: true,
    userId,
    error: null
  };
}

/**
 * Validates user status update payload
 */
function validateAdminUserStatusUpdate(data = {}) {
  const errors = [];
  const val = data.isActive !== undefined ? data.isActive : data.is_active;

  if (val === undefined || val === null) {
    errors.push('isActive boolean status is required.');
  } else if (
    typeof val !== 'boolean' &&
    val !== 'true' &&
    val !== 'false' &&
    val !== 1 &&
    val !== 0 &&
    val !== '1' &&
    val !== '0'
  ) {
    errors.push('isActive must be a boolean value.');
  }

  const isActive = Boolean(val === true || val === 'true' || val === 1 || val === '1');

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      isActive
    }
  };
}

module.exports = {
  validateAdminPropertyQuery,
  validateAdminStatusUpdate,
  validateAdminUserQuery,
  validateAdminUserIdParam,
  validateAdminUserStatusUpdate,
  ALLOWED_ADMIN_STATUS_FILTERS,
  ALLOWED_MODERATION_STATUSES,
  ALLOWED_USER_ROLES,
  ALLOWED_USER_STATUS_FILTERS
};
