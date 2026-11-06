/**
 * Input validation and sanitization for Reports & Grievances
 * Stage 13 – Nivasa Hub
 */

const VALID_REASONS = [
  'misleading_listing',
  'inappropriate_content',
  'scam_or_fraud',
  'incorrect_pricing',
  'unsafe_conditions',
  'harassment',
  'property_unavailable',
  'other'
];

const VALID_STATUSES = ['pending', 'investigating', 'resolved', 'dismissed'];

const REASON_LABELS = {
  misleading_listing: 'Misleading Listing',
  inappropriate_content: 'Inappropriate Content',
  scam_or_fraud: 'Scam or Fraud',
  incorrect_pricing: 'Incorrect Pricing',
  unsafe_conditions: 'Unsafe Conditions',
  harassment: 'Harassment',
  property_unavailable: 'Property No Longer Available',
  other: 'Other'
};

/**
 * Validates report submission payload
 * @param {object} body
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateCreateReportInput(body = {}) {
  const errors = [];

  // reason – required, must be from allowed enum
  const reason = typeof body.reason === 'string' ? body.reason.trim().toLowerCase() : '';
  if (!reason) {
    errors.push('Report reason is required.');
  } else if (!VALID_REASONS.includes(reason)) {
    errors.push(`Reason must be one of: ${VALID_REASONS.join(', ')}.`);
  }

  // description – optional, but if provided must meet length rules
  let description = null;
  if (body.description !== undefined && body.description !== null && body.description !== '') {
    const raw = typeof body.description === 'string' ? body.description.trim() : '';
    if (raw.length > 0 && raw.length < 10) {
      errors.push('Description must be at least 10 characters if provided.');
    } else if (raw.length > 2000) {
      errors.push('Description cannot exceed 2000 characters.');
    } else if (raw.length >= 10) {
      description = raw;
    }
  }

  // property_id – optional, must be a positive integer if provided
  let propertyId = null;
  if (body.property_id !== undefined && body.property_id !== null && body.property_id !== '') {
    const pid = parseInt(body.property_id, 10);
    if (isNaN(pid) || pid <= 0) {
      errors.push('property_id must be a positive integer when provided.');
    } else {
      propertyId = pid;
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: { reason, description, propertyId }
  };
}

/**
 * Validates admin status update payload
 * @param {object} body
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateReportStatusUpdate(body = {}) {
  const errors = [];

  const status = typeof body.status === 'string' ? body.status.trim().toLowerCase() : '';
  if (!status) {
    errors.push('Status is required.');
  } else if (!VALID_STATUSES.includes(status)) {
    errors.push(`Status must be one of: ${VALID_STATUSES.join(', ')}.`);
  }

  let resolutionNotes = null;
  if (body.resolution_notes !== undefined && body.resolution_notes !== null) {
    const raw = typeof body.resolution_notes === 'string' ? body.resolution_notes.trim() : '';
    if (raw.length > 2000) {
      errors.push('Resolution notes cannot exceed 2000 characters.');
    } else {
      resolutionNotes = raw || null;
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: { status, resolutionNotes }
  };
}

/**
 * Validates report query parameters for listing
 * @param {object} query
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateReportQuery(query = {}) {
  const errors = [];
  let page = 1;
  let limit = 20;
  let status = 'all';
  let reason = 'all';

  if (query.page !== undefined) {
    const p = parseInt(query.page, 10);
    if (isNaN(p) || p <= 0) {
      errors.push('Page must be a positive integer.');
    } else {
      page = p;
    }
  }

  if (query.limit !== undefined) {
    const l = parseInt(query.limit, 10);
    if (isNaN(l) || l <= 0 || l > 100) {
      errors.push('Limit must be between 1 and 100.');
    } else {
      limit = l;
    }
  }

  if (query.status !== undefined && query.status !== '' && query.status !== 'all') {
    const s = String(query.status).trim().toLowerCase();
    if (!VALID_STATUSES.includes(s)) {
      errors.push(`Status filter must be one of: all, ${VALID_STATUSES.join(', ')}.`);
    } else {
      status = s;
    }
  }

  if (query.reason !== undefined && query.reason !== '' && query.reason !== 'all') {
    const r = String(query.reason).trim().toLowerCase();
    if (!VALID_REASONS.includes(r)) {
      errors.push(`Reason filter must be one of: all, ${VALID_REASONS.join(', ')}.`);
    } else {
      reason = r;
    }
  }

  let search = '';
  if (query.search !== undefined && typeof query.search === 'string') {
    search = query.search.trim().slice(0, 100);
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: { page, limit, status, reason, search }
  };
}

module.exports = {
  VALID_REASONS,
  VALID_STATUSES,
  REASON_LABELS,
  validateCreateReportInput,
  validateReportStatusUpdate,
  validateReportQuery
};
