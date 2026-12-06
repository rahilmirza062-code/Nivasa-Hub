/**
 * Input validation and sanitization for Reviews & Ratings
 */

const MIN_RATING = 1;
const MAX_RATING = 5;

/**
 * Validates review submission payload
 * @param {object} body
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateCreateReviewInput(body = {}) {
  const errors = [];
  const propertyId = parseInt(body.propertyId, 10);
  const rating = parseInt(body.rating, 10);
  const rawComment = typeof body.comment === 'string' ? body.comment.trim() : '';

  if (isNaN(propertyId) || propertyId <= 0) {
    errors.push('A valid property reference is required.');
  }

  if (isNaN(rating) || rating < MIN_RATING || rating > MAX_RATING) {
    errors.push(`Rating must be an integer between ${MIN_RATING} and ${MAX_RATING} stars.`);
  }

  if (!rawComment) {
    errors.push('A written review comment is required.');
  } else if (rawComment.length < 10) {
    errors.push('Review comment must be at least 10 characters long.');
  } else if (rawComment.length > 2000) {
    errors.push('Review comment cannot exceed 2000 characters.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      propertyId,
      rating,
      comment: rawComment
    }
  };
}

/**
 * Validates review update payload (author editing rating and/or comment)
 * @param {object} body
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateUpdateReviewInput(body = {}) {
  const errors = [];
  const sanitized = {};

  if (body.rating === undefined && body.comment === undefined) {
    errors.push('At least one field (rating or comment) must be provided to update.');
  }

  if (body.rating !== undefined) {
    const rating = parseInt(body.rating, 10);
    if (isNaN(rating) || rating < MIN_RATING || rating > MAX_RATING) {
      errors.push(`Rating must be an integer between ${MIN_RATING} and ${MAX_RATING} stars.`);
    } else {
      sanitized.rating = rating;
    }
  }

  if (body.comment !== undefined) {
    const rawComment = typeof body.comment === 'string' ? body.comment.trim() : '';
    if (!rawComment) {
      errors.push('Review comment cannot be empty.');
    } else if (rawComment.length < 10) {
      errors.push('Review comment must be at least 10 characters long.');
    } else if (rawComment.length > 2000) {
      errors.push('Review comment cannot exceed 2000 characters.');
    } else {
      sanitized.comment = rawComment;
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validates review ID parameter
 * @param {object} params
 * @returns {{ isValid: boolean, reviewId: number|null, error: string|null }}
 */
function validateReviewIdParam(params = {}) {
  const reviewId = parseInt(params.id, 10);
  if (isNaN(reviewId) || reviewId <= 0) {
    return {
      isValid: false,
      reviewId: null,
      error: 'Invalid review ID parameter.'
    };
  }

  return {
    isValid: true,
    reviewId,
    error: null
  };
}

/**
 * Validates review moderation status update payload
 * @param {object} body
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateReviewModerationInput(body = {}) {
  const errors = [];
  if (body.isModerated === undefined && body.is_moderated === undefined) {
    errors.push('isModerated boolean flag is required.');
  }

  const val = body.isModerated !== undefined ? body.isModerated : body.is_moderated;
  const isModerated = Boolean(val === true || val === 'true' || val === 1 || val === '1');

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      isModerated
    }
  };
}

/**
 * Validates review listing query parameters
 * @param {object} query
 * @returns {{ isValid: boolean, errors: string[], sanitized: object }}
 */
function validateReviewQuery(query = {}) {
  const errors = [];
  let page = 1;
  let limit = 20;
  let status = 'all';

  if (query.page !== undefined) {
    const rawPage = String(query.page).trim();
    const p = /^\d+$/.test(rawPage) ? parseInt(rawPage, 10) : NaN;
    if (isNaN(p) || p <= 0) {
      errors.push('Page must be a positive integer.');
    } else {
      page = p;
    }
  }

  if (query.limit !== undefined) {
    const rawLimit = String(query.limit).trim();
    const l = /^\d+$/.test(rawLimit) ? parseInt(rawLimit, 10) : NaN;
    if (isNaN(l) || l <= 0 || l > 100) {
      errors.push('Limit must be between 1 and 100.');
    } else {
      limit = l;
    }
  }

  if (query.status !== undefined && query.status !== '') {
    const s = String(query.status).trim().toLowerCase();
    if (!['all', 'visible', 'moderated'].includes(s)) {
      errors.push('Status filter must be one of: all, visible, moderated.');
    } else {
      status = s;
    }
  }

  let search = '';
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
  MIN_RATING,
  MAX_RATING,
  validateCreateReviewInput,
  validateUpdateReviewInput,
  validateReviewIdParam,
  validateReviewModerationInput,
  validateReviewQuery
};
