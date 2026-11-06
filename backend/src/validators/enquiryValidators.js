/**
 * Input validation and sanitization for Enquiries
 */

const ALLOWED_STATUSES = ['pending', 'responded', 'accepted', 'rejected', 'closed'];

/**
 * Validates enquiry submission payload
 * @param {object} body
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateCreateEnquiryInput(body = {}) {
  const errors = [];
  const propertyId = parseInt(body.propertyId, 10);
  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
  const rawPhone = typeof body.contactPhone === 'string'
    ? body.contactPhone.trim()
    : typeof body.contact_phone === 'string'
      ? body.contact_phone.trim()
      : '';

  if (isNaN(propertyId) || propertyId <= 0) {
    errors.push('A valid property reference is required.');
  }

  if (!rawMessage) {
    errors.push('An enquiry message is required.');
  } else if (rawMessage.length < 10) {
    errors.push('Enquiry message must be at least 10 characters long.');
  } else if (rawMessage.length > 2000) {
    errors.push('Enquiry message cannot exceed 2000 characters.');
  }

  let sanitizedPhone = null;
  if (rawPhone) {
    // Basic phone validation: digits, optional leading +, hyphens, spaces
    const cleanPhone = rawPhone.replace(/[\s\-()]/g, '');
    if (!/^\+?[0-9]{7,15}$/.test(cleanPhone)) {
      errors.push('Contact phone number must be valid (between 7 and 15 digits).');
    } else {
      sanitizedPhone = rawPhone.slice(0, 20);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      propertyId,
      message: rawMessage,
      contactPhone: sanitizedPhone
    }
  };
}

/**
 * Validates owner response payload
 * @param {object} body
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateEnquiryResponseInput(body = {}) {
  const errors = [];
  const rawResponse = typeof body.response === 'string' ? body.response.trim() : '';

  if (!rawResponse) {
    errors.push('Response message is required.');
  } else if (rawResponse.length < 2) {
    errors.push('Response message must be at least 2 characters long.');
  } else if (rawResponse.length > 2000) {
    errors.push('Response message cannot exceed 2000 characters.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      response: rawResponse
    }
  };
}

/**
 * Validates enquiry status update payload
 * @param {object} body
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateEnquiryStatusInput(body = {}) {
  const errors = [];
  const rawStatus = typeof body.status === 'string' ? body.status.trim().toLowerCase() : '';

  if (!rawStatus) {
    errors.push('Status is required.');
  } else if (!ALLOWED_STATUSES.includes(rawStatus)) {
    errors.push(`Invalid status "${rawStatus}". Permitted values: ${ALLOWED_STATUSES.join(', ')}.`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      status: rawStatus
    }
  };
}

/**
 * Validates enquiry ID route parameter
 * @param {object} params
 * @returns {{ isValid: boolean, enquiryId: number|null, error: string|null }}
 */
function validateEnquiryIdParam(params = {}) {
  const enquiryId = parseInt(params.id, 10);
  if (isNaN(enquiryId) || enquiryId <= 0) {
    return {
      isValid: false,
      enquiryId: null,
      error: 'Invalid enquiry ID parameter.'
    };
  }

  return {
    isValid: true,
    enquiryId,
    error: null
  };
}

/**
 * Validates query parameters for owner enquiries
 * @param {object} query
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateEnquiryQuery(query = {}) {
  const errors = [];
  let page = 1;
  let limit = 20;
  let status = null;
  let propertyId = null;

  if (query.page !== undefined) {
    const parsedPage = parseInt(query.page, 10);
    if (isNaN(parsedPage) || parsedPage <= 0) {
      errors.push('Page must be a positive integer.');
    } else {
      page = parsedPage;
    }
  }

  if (query.limit !== undefined) {
    const parsedLimit = parseInt(query.limit, 10);
    if (isNaN(parsedLimit) || parsedLimit <= 0 || parsedLimit > 100) {
      errors.push('Limit must be a positive integer between 1 and 100.');
    } else {
      limit = parsedLimit;
    }
  }

  if (query.status !== undefined && query.status !== '' && query.status !== 'all') {
    const s = String(query.status).trim().toLowerCase();
    if (!ALLOWED_STATUSES.includes(s)) {
      errors.push(`Filter status must be one of: all, ${ALLOWED_STATUSES.join(', ')}.`);
    } else {
      status = s;
    }
  }

  if (query.propertyId !== undefined && query.propertyId !== '') {
    const pId = parseInt(query.propertyId, 10);
    if (isNaN(pId) || pId <= 0) {
      errors.push('Property ID must be a positive integer.');
    } else {
      propertyId = pId;
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      page,
      limit,
      status,
      propertyId
    }
  };
}

/**
 * Validates query parameters for administrative enquiry monitoring
 * @param {object} query
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateAdminEnquiryQuery(query = {}) {
  const errors = [];
  let page = 1;
  let limit = 20;
  let status = 'all';
  let search = '';

  if (query.page !== undefined) {
    const parsedPage = parseInt(query.page, 10);
    if (isNaN(parsedPage) || parsedPage <= 0) {
      errors.push('Page must be a positive integer.');
    } else {
      page = parsedPage;
    }
  }

  if (query.limit !== undefined) {
    const parsedLimit = parseInt(query.limit, 10);
    if (isNaN(parsedLimit) || parsedLimit <= 0 || parsedLimit > 100) {
      errors.push('Limit must be a positive integer between 1 and 100.');
    } else {
      limit = parsedLimit;
    }
  }

  if (query.status !== undefined && query.status !== '' && query.status !== 'all') {
    const s = String(query.status).trim().toLowerCase();
    if (!ALLOWED_STATUSES.includes(s)) {
      errors.push(`Status filter must be one of: all, ${ALLOWED_STATUSES.join(', ')}.`);
    } else {
      status = s;
    }
  }

  if (query.search !== undefined && typeof query.search === 'string') {
    search = query.search.trim().slice(0, 100);
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      page,
      limit,
      status,
      search
    }
  };
}

module.exports = {
  ALLOWED_STATUSES,
  validateCreateEnquiryInput,
  validateEnquiryResponseInput,
  validateEnquiryStatusInput,
  validateEnquiryIdParam,
  validateEnquiryQuery,
  validateAdminEnquiryQuery
};
