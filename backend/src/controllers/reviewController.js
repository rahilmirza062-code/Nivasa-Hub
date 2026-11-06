const reviewService = require('../services/reviewService');
const {
  validateCreateReviewInput,
  validateUpdateReviewInput,
  validateReviewIdParam,
  validateReviewModerationInput,
  validateReviewQuery
} = require('../validators/reviewValidators');

/**
 * Controller creating a student/teacher property review: POST /api/reviews
 */
async function createReview(req, res, next) {
  try {
    const validation = validateCreateReviewInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const result = await reviewService.createReview(
      req.user.id,
      req.user.role,
      validation.sanitized
    );

    return res.status(201).json({
      success: true,
      message: 'Review submitted successfully.',
      data: result
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving public reviews for a property: GET /api/reviews/property/:id
 */
async function getPropertyReviews(req, res, next) {
  try {
    const propertyId = parseInt(req.params.propertyId || req.params.id, 10);
    if (isNaN(propertyId) || propertyId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'Valid numeric property ID is required.'
      });
    }

    const queryValidation = validateReviewQuery(req.query);
    if (!queryValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: queryValidation.errors[0],
        errors: queryValidation.errors
      });
    }

    const result = await reviewService.getPropertyReviews(propertyId, queryValidation.sanitized);

    return res.status(200).json({
      success: true,
      data: result.reviews,
      stats: result.stats,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving reviews authored by authenticated student/teacher: GET /api/reviews/my
 */
async function getUserReviews(req, res, next) {
  try {
    const queryValidation = validateReviewQuery(req.query);
    if (!queryValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: queryValidation.errors[0],
        errors: queryValidation.errors
      });
    }

    const result = await reviewService.getUserReviews(req.user.id, queryValidation.sanitized);

    return res.status(200).json({
      success: true,
      data: result.reviews,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller updating a review: PATCH /api/reviews/:id
 * Allowed only by the authenticated original review author
 */
async function updateReview(req, res, next) {
  try {
    const paramValidation = validateReviewIdParam(req.params);
    if (!paramValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: paramValidation.error
      });
    }

    const bodyValidation = validateUpdateReviewInput(req.body);
    if (!bodyValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: bodyValidation.errors[0],
        errors: bodyValidation.errors
      });
    }

    const result = await reviewService.updateReview(
      paramValidation.reviewId,
      req.user.id,
      bodyValidation.sanitized
    );

    return res.status(200).json({
      success: true,
      message: 'Review updated successfully.',
      data: result
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Room Owner controller retrieving reviews across their properties: GET /api/properties/owner/reviews
 */
async function getOwnerPropertyReviews(req, res, next) {
  try {
    const queryValidation = validateReviewQuery(req.query);
    if (!queryValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: queryValidation.errors[0],
        errors: queryValidation.errors
      });
    }

    const propertyId = req.query.propertyId ? parseInt(req.query.propertyId, 10) : undefined;

    const result = await reviewService.getOwnerPropertyReviews(req.user.id, {
      ...queryValidation.sanitized,
      propertyId
    });

    return res.status(200).json({
      success: true,
      data: result.reviews,
      stats: result.stats,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller deleting a review (author or admin): DELETE /api/reviews/:id
 */
async function deleteReview(req, res, next) {
  try {
    const paramValidation = validateReviewIdParam(req.params);
    if (!paramValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: paramValidation.error
      });
    }

    const result = await reviewService.deleteReview(
      paramValidation.reviewId,
      req.user.id,
      req.user.role
    );

    return res.status(200).json({
      success: true,
      message: 'Review deleted successfully.',
      data: result
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Admin controller retrieving all reviews for moderation: GET /api/reviews/admin
 */
async function getAdminReviews(req, res, next) {
  try {
    const queryValidation = validateReviewQuery(req.query);
    if (!queryValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: queryValidation.errors[0],
        errors: queryValidation.errors
      });
    }

    const result = await reviewService.getAdminReviews(queryValidation.sanitized);

    return res.status(200).json({
      success: true,
      data: result.reviews,
      summary: result.summary,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Admin controller updating review moderation status: PATCH /api/reviews/:id/moderation
 */
async function moderateReview(req, res, next) {
  try {
    const paramValidation = validateReviewIdParam(req.params);
    if (!paramValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: paramValidation.error
      });
    }

    const bodyValidation = validateReviewModerationInput(req.body);
    if (!bodyValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: bodyValidation.errors[0],
        errors: bodyValidation.errors
      });
    }

    const result = await reviewService.moderateReview(
      paramValidation.reviewId,
      bodyValidation.sanitized.isModerated
    );

    return res.status(200).json({
      success: true,
      message: result.isModerated
        ? 'Review hidden from public accommodation display.'
        : 'Review restored to public accommodation display.',
      data: result
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

module.exports = {
  createReview,
  updateReview,
  getPropertyReviews,
  getUserReviews,
  getOwnerPropertyReviews,
  deleteReview,
  getAdminReviews,
  moderateReview
};
