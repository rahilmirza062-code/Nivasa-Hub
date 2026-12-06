const { pool } = require('../config/db');

class DatabaseUnavailableError extends Error {
  constructor(message = 'Database is currently unreachable. Please check MySQL configuration.') {
    super(message);
    this.name = 'DatabaseUnavailableError';
    this.statusCode = 503;
  }
}

class ValidationError extends Error {
  constructor(message = 'Validation error') {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
  }
}

class NotFoundError extends Error {
  constructor(message = 'Resource not found') {
    super(message);
    this.name = 'NotFoundError';
    this.statusCode = 404;
  }
}

class ForbiddenError extends Error {
  constructor(message = 'Access forbidden') {
    super(message);
    this.name = 'ForbiddenError';
    this.statusCode = 403;
  }
}

class ConflictError extends Error {
  constructor(message = 'Conflict. Resource already exists.') {
    super(message);
    this.name = 'ConflictError';
    this.statusCode = 409;
  }
}

function handleDatabaseError(error, context = 'ReviewQuery') {
  if (error.statusCode) throw error;

  const isDbIssue =
    !error.code ||
    error.code.startsWith('ER_ACCESS_DENIED') ||
    error.code === 'ECONNREFUSED' ||
    error.code === 'ER_BAD_DB_ERROR' ||
    error.code === 'ER_NO_SUCH_TABLE' ||
    error.code === 'ENOTFOUND' ||
    error.code === 'ETIMEDOUT' ||
    error.code === 'PROTOCOL_CONNECTION_LOST';

  if (isDbIssue) {
    console.error(`[Database Error in ${context}] Code: ${error.code || 'N/A'}, Message: ${error.message}`);
    throw new DatabaseUnavailableError(`Database unavailable (${error.code || 'UNKNOWN'})`);
  }

  throw error;
}

function ensureDb() {
  if (!pool) {
    throw new DatabaseUnavailableError('Database connection pool is uninitialized.');
  }
}

/**
 * Sanitizes reviewer name for public display (e.g., "Rahul Sharma" -> "Rahul S.")
 * Prevents full identity exposure while maintaining authentic peer attribution
 */
function formatPublicReviewerName(fullName) {
  if (!fullName || typeof fullName !== 'string') return 'Verified Student';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  const firstName = parts[0];
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return `${firstName} ${lastInitial}.`;
}

/**
 * Submits a new property review
 * @param {number} userId - Authenticated user ID
 * @param {string} userRole - Authenticated user role ('student' | 'teacher')
 * @param {{ propertyId: number, rating: number, comment: string }} payload
 */
async function createReview(userId, userRole, { propertyId, rating, comment }) {
  ensureDb();
  try {
    // 1. Role verification
    if (!['student', 'teacher'].includes(userRole)) {
      throw new ForbiddenError('Only authenticated students and faculty members can submit property reviews.');
    }

    // 2. Verify property exists and is approved
    const [propRows] = await pool.execute(
      'SELECT id, owner_id, title, status FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (propRows.length === 0) {
      throw new NotFoundError('Property listing does not exist.');
    }

    const prop = propRows[0];
    if (prop.status !== 'approved') {
      throw new ValidationError('Reviews can only be submitted for verified, approved properties.');
    }

    // 3. Room owners cannot review their own properties
    if (prop.owner_id === userId) {
      throw new ForbiddenError('Property hosts are not permitted to review their own listings.');
    }

    // 4. Duplicate prevention: one review per user per property
    const [existingRows] = await pool.execute(
      'SELECT id FROM reviews WHERE property_id = ? AND user_id = ? LIMIT 1',
      [propertyId, userId]
    );

    if (existingRows.length > 0) {
      throw new ConflictError('You have already submitted a review for this property.');
    }

    // 5. Insert review
    const [insertResult] = await pool.execute(
      `INSERT INTO reviews (property_id, user_id, rating, comment, is_moderated)
       VALUES (?, ?, ?, ?, 0)`,
      [propertyId, userId, rating, comment]
    );

    const reviewId = insertResult.insertId;

    // 6. Fetch newly created review and updated aggregate rating
    const [reviewRows] = await pool.execute(
      `SELECT r.id, r.property_id, r.user_id, r.rating, r.comment, r.is_moderated, r.created_at,
              u.full_name AS reviewer_name, u.role AS reviewer_role
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       WHERE r.id = ? LIMIT 1`,
      [reviewId]
    );

    const [statsRows] = await pool.execute(
      `SELECT ROUND(AVG(rating), 1) AS average_rating, COUNT(*) AS reviews_count
       FROM reviews
       WHERE property_id = ? AND is_moderated = 0`,
      [propertyId]
    );

    const created = reviewRows[0];
    return {
      review: {
        id: created.id,
        propertyId: created.property_id,
        rating: created.rating,
        comment: created.comment,
        isModerated: Boolean(created.is_moderated),
        createdAt: created.created_at,
        reviewerName: formatPublicReviewerName(created.reviewer_name),
        reviewerRole: created.reviewer_role
      },
      propertyStats: {
        averageRating: statsRows[0]?.average_rating !== null ? parseFloat(statsRows[0].average_rating) : parseFloat(rating.toFixed(1)),
        reviewsCount: statsRows[0]?.reviews_count ? parseInt(statsRows[0].reviews_count, 10) : 1
      }
    };
  } catch (error) {
    handleDatabaseError(error, 'createReview');
  }
}

/**
 * Retrieves public approved reviews for a given property
 * @param {number} propertyId
 * @param {{ page?: number, limit?: number }} query
 */
async function getPropertyReviews(propertyId, { page = 1, limit = 20 } = {}) {
  ensureDb();
  try {
    // 1. Verify property existence and approval
    const [propRows] = await pool.execute(
      'SELECT id, title, status FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (propRows.length === 0) {
      throw new NotFoundError('Property listing not found.');
    }

    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (safePage - 1) * safeLimit;

    // 2. Count active reviews
    const [countRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM reviews WHERE property_id = ? AND is_moderated = 0',
      [propertyId]
    );
    const total = Number(countRows[0]?.total || 0);

    // 3. Overall rating stats
    const [statsRows] = await pool.execute(
      `SELECT ROUND(AVG(rating), 1) AS average_rating, COUNT(*) AS total_count
       FROM reviews
       WHERE property_id = ? AND is_moderated = 0`,
      [propertyId]
    );

    // 4. Rating distribution (5, 4, 3, 2, 1)
    const [distRows] = await pool.execute(
      `SELECT rating, COUNT(*) AS count
       FROM reviews
       WHERE property_id = ? AND is_moderated = 0
       GROUP BY rating`,
      [propertyId]
    );

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    distRows.forEach(row => {
      distribution[row.rating] = Number(row.count || 0);
    });

    // 5. Query paginated reviews (use pool.query for TiDB-compatible LIMIT/OFFSET bindings)
    const [reviewRows] = await pool.query(
      `SELECT r.id, r.property_id, r.user_id, r.rating, r.comment, r.created_at,
              u.full_name AS reviewer_name, u.role AS reviewer_role,
              stp.user_type, stp.department,
              (
                SELECT COUNT(*)
                FROM enquiries e
                WHERE e.property_id = r.property_id AND e.user_id = r.user_id
              ) > 0 AS has_enquiry
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       LEFT JOIN student_teacher_profiles stp ON stp.user_id = u.id
       WHERE r.property_id = ? AND r.is_moderated = 0
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT ? OFFSET ?`,
      [propertyId, safeLimit, offset]
    );

    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      reviews: reviewRows.map(r => ({
        id: r.id,
        propertyId: r.property_id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.created_at,
        reviewerName: formatPublicReviewerName(r.reviewer_name),
        reviewerRole: r.user_type || r.reviewer_role,
        department: r.department || null,
        hasEnquiry: Boolean(r.has_enquiry)
      })),
      stats: {
        averageRating: statsRows[0]?.average_rating !== null && statsRows[0]?.average_rating !== undefined
          ? parseFloat(statsRows[0].average_rating)
          : null,
        reviewsCount: total,
        distribution
      },
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasPrevPage: safePage > 1,
        hasNextPage: safePage < totalPages
      }
    };
  } catch (error) {
    handleDatabaseError(error, 'getPropertyReviews');
  }
}

/**
 * Retrieves reviews authored by a specific user
 * @param {number} userId
 * @param {{ page?: number, limit?: number }} query
 */
async function getUserReviews(userId, { page = 1, limit = 20 } = {}) {
  ensureDb();
  try {
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (safePage - 1) * safeLimit;

    const [countRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM reviews WHERE user_id = ?',
      [userId]
    );
    const total = Number(countRows[0]?.total || 0);

    // Use pool.query for TiDB-compatible LIMIT/OFFSET integer bindings
    const [rows] = await pool.query(
      `SELECT r.id, r.property_id, r.rating, r.comment, r.is_moderated, r.created_at, r.updated_at,
              p.title AS property_title, p.city AS property_city, p.property_type,
              (
                SELECT pi.image_url
                FROM property_images pi
                WHERE pi.property_id = p.id
                ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
                LIMIT 1
              ) AS property_image_url
       FROM reviews r
       JOIN properties p ON r.property_id = p.id
       WHERE r.user_id = ?
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT ? OFFSET ?`,
      [userId, safeLimit, offset]
    );

    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      reviews: rows.map(r => ({
        id: r.id,
        propertyId: r.property_id,
        propertyTitle: r.property_title,
        propertyCity: r.property_city,
        propertyType: r.property_type,
        propertyImageUrl: r.property_image_url || null,
        rating: r.rating,
        comment: r.comment,
        isModerated: Boolean(r.is_moderated),
        createdAt: r.created_at,
        updatedAt: r.updated_at
      })),
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasPrevPage: safePage > 1,
        hasNextPage: safePage < totalPages
      }
    };
  } catch (error) {
    handleDatabaseError(error, 'getUserReviews');
  }
}

/**
 * Updates a previously submitted review (rating and/or comment)
 * Enforces ownership: only author may update their review
 * @param {number} reviewId
 * @param {number} requestingUserId
 * @param {{ rating?: number, comment?: string }} payload
 */
async function updateReview(reviewId, requestingUserId, { rating, comment }) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      'SELECT id, property_id, user_id, rating, comment, is_moderated FROM reviews WHERE id = ? LIMIT 1',
      [reviewId]
    );

    if (rows.length === 0) {
      throw new NotFoundError('Review record not found.');
    }

    const review = rows[0];

    // Enforce ownership: only author may update
    if (review.user_id !== requestingUserId) {
      throw new ForbiddenError('You do not have permission to edit this review.');
    }

    const updates = [];
    const params = [];

    if (rating !== undefined) {
      updates.push('rating = ?');
      params.push(rating);
    }

    if (comment !== undefined) {
      updates.push('comment = ?');
      params.push(comment);
    }

    if (updates.length > 0) {
      params.push(reviewId);
      await pool.execute(
        `UPDATE reviews SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        params
      );
    }

    // Fetch updated review
    const [updatedRows] = await pool.execute(
      `SELECT r.id, r.property_id, r.user_id, r.rating, r.comment, r.is_moderated, r.created_at, r.updated_at,
              u.full_name AS reviewer_name, u.role AS reviewer_role,
              (
                SELECT COUNT(*)
                FROM enquiries e
                WHERE e.property_id = r.property_id AND e.user_id = r.user_id
              ) > 0 AS has_enquiry
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       WHERE r.id = ? LIMIT 1`,
      [reviewId]
    );

    const [statsRows] = await pool.execute(
      `SELECT ROUND(AVG(rating), 1) AS average_rating, COUNT(*) AS reviews_count
       FROM reviews
       WHERE property_id = ? AND is_moderated = 0`,
      [review.property_id]
    );

    const updated = updatedRows[0];
    return {
      review: {
        id: updated.id,
        propertyId: updated.property_id,
        rating: updated.rating,
        comment: updated.comment,
        isModerated: Boolean(updated.is_moderated),
        hasEnquiry: Boolean(updated.has_enquiry),
        createdAt: updated.created_at,
        updatedAt: updated.updated_at,
        reviewerName: formatPublicReviewerName(updated.reviewer_name),
        reviewerRole: updated.reviewer_role
      },
      propertyStats: {
        averageRating: statsRows[0]?.average_rating !== null ? parseFloat(statsRows[0].average_rating) : null,
        reviewsCount: statsRows[0]?.reviews_count ? parseInt(statsRows[0].reviews_count, 10) : 0
      }
    };
  } catch (error) {
    handleDatabaseError(error, 'updateReview');
  }
}

/**
 * Deletes a review.
 * Allowed by: The original review author OR a platform administrator
 * @param {number} reviewId
 * @param {number} requestingUserId
 * @param {string} requestingUserRole
 */
async function deleteReview(reviewId, requestingUserId, requestingUserRole) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      'SELECT id, user_id, property_id FROM reviews WHERE id = ? LIMIT 1',
      [reviewId]
    );

    if (rows.length === 0) {
      throw new NotFoundError('Review record not found.');
    }

    const review = rows[0];

    // Enforce ownership: only author or admin may delete
    if (requestingUserRole !== 'admin' && review.user_id !== requestingUserId) {
      throw new ForbiddenError('You do not have permission to delete this review.');
    }

    await pool.execute('DELETE FROM reviews WHERE id = ?', [reviewId]);

    return {
      deleted: true,
      reviewId: Number(reviewId),
      propertyId: review.property_id
    };
  } catch (error) {
    handleDatabaseError(error, 'deleteReview');
  }
}

/**
 * Room Owner: Retrieves all reviews for properties owned by the room owner
 * Includes overall rating statistics across all owner listings and per-property reviews
 * Room owners are strictly read-only: cannot edit or delete reviews
 * @param {number} ownerId
 * @param {{ page?: number, limit?: number, propertyId?: number|string }} options
 */
async function getOwnerPropertyReviews(ownerId, { page = 1, limit = 20, propertyId } = {}) {
  ensureDb();
  try {
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (safePage - 1) * safeLimit;

    const whereClauses = ['p.owner_id = ?'];
    const params = [ownerId];

    if (propertyId) {
      const pid = parseInt(propertyId, 10);
      if (!isNaN(pid) && pid > 0) {
        whereClauses.push('p.id = ?');
        params.push(pid);
      }
    }

    const whereSql = `WHERE ${whereClauses.join(' AND ')}`;

    // 1. Total review count for owner properties
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM reviews r
       JOIN properties p ON r.property_id = p.id
       ${whereSql}`,
      params
    );
    const total = countRows[0]?.total || 0;

    // 2. Summary stats across all owner listings
    const [summaryRows] = await pool.execute(
      `SELECT
         COUNT(DISTINCT p.id) AS total_properties_with_reviews,
         COUNT(r.id) AS total_reviews,
         ROUND(AVG(r.rating), 1) AS average_rating
       FROM reviews r
       JOIN properties p ON r.property_id = p.id
       WHERE p.owner_id = ? AND r.is_moderated = 0`,
      [ownerId]
    );

    // 3. Paginated reviews list with reviewer name, role, department, enquiry status
    const [rows] = await pool.query(
      `SELECT r.id, r.property_id, r.user_id, r.rating, r.comment, r.is_moderated, r.created_at, r.updated_at,
              p.title AS property_title, p.city AS property_city,
              u.full_name AS reviewer_name, u.role AS reviewer_role,
              stp.user_type, stp.department,
              (
                SELECT COUNT(*)
                FROM enquiries e
                WHERE e.property_id = r.property_id AND e.user_id = r.user_id
              ) > 0 AS has_enquiry
       FROM reviews r
       JOIN properties p ON r.property_id = p.id
       JOIN users u ON r.user_id = u.id
       LEFT JOIN student_teacher_profiles stp ON stp.user_id = u.id
       ${whereSql}
       ORDER BY r.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      reviews: rows.map(r => ({
        id: r.id,
        propertyId: r.property_id,
        propertyTitle: r.property_title,
        propertyCity: r.property_city,
        rating: r.rating,
        comment: r.comment,
        isModerated: Boolean(r.is_moderated),
        hasEnquiry: Boolean(r.has_enquiry),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        reviewerName: formatPublicReviewerName(r.reviewer_name),
        reviewerRole: r.user_type || r.reviewer_role,
        department: r.department || null
      })),
      stats: {
        totalReviews: summaryRows[0]?.total_reviews ? parseInt(summaryRows[0].total_reviews, 10) : 0,
        averageRating: summaryRows[0]?.average_rating !== null && summaryRows[0]?.average_rating !== undefined
          ? parseFloat(summaryRows[0].average_rating)
          : null,
        propertiesWithReviews: summaryRows[0]?.total_properties_with_reviews
          ? parseInt(summaryRows[0].total_properties_with_reviews, 10)
          : 0
      },
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasPrevPage: safePage > 1,
        hasNextPage: safePage < totalPages
      }
    };
  } catch (error) {
    handleDatabaseError(error, 'getOwnerPropertyReviews');
  }
}

/**
 * Admin: Retrieves all reviews with moderation filters, search, and platform summary
 * @param {{ page?: number, limit?: number, status?: string, search?: string }} query
 */
async function getAdminReviews({ page = 1, limit = 20, status = 'all', search = '' } = {}) {
  ensureDb();
  try {
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (safePage - 1) * safeLimit;

    const whereClauses = [];
    const params = [];

    if (status === 'visible') {
      whereClauses.push('r.is_moderated = 0');
    } else if (status === 'moderated') {
      whereClauses.push('r.is_moderated = 1');
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereClauses.push('(p.title LIKE ? OR u.full_name LIKE ? OR u.email LIKE ? OR r.comment LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // Total filtered count
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM reviews r
       JOIN properties p ON r.property_id = p.id
       JOIN users u ON r.user_id = u.id
       ${whereSql}`,
      params
    );
    const total = countRows[0]?.total || 0;

    // Summary counts for admin stat cards
    const [summaryRows] = await pool.execute(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN is_moderated = 0 THEN 1 ELSE 0 END) AS visible,
        SUM(CASE WHEN is_moderated = 1 THEN 1 ELSE 0 END) AS moderated,
        ROUND(AVG(rating), 1) AS average_rating
      FROM reviews
    `);

    const summary = {
      total: summaryRows[0]?.total ? parseInt(summaryRows[0].total, 10) : 0,
      visible: summaryRows[0]?.visible ? parseInt(summaryRows[0].visible, 10) : 0,
      moderated: summaryRows[0]?.moderated ? parseInt(summaryRows[0].moderated, 10) : 0,
      averageRating: summaryRows[0]?.average_rating !== null && summaryRows[0]?.average_rating !== undefined
        ? parseFloat(summaryRows[0].average_rating)
        : null
    };

    // Paginated list
    const [reviewRows] = await pool.query(
      `SELECT r.id, r.property_id, r.user_id, r.rating, r.comment, r.is_moderated, r.created_at, r.updated_at,
              p.title AS property_title, p.city AS property_city, p.owner_id,
              u.full_name AS reviewer_name, u.email AS reviewer_email, u.role AS reviewer_role,
              (
                SELECT COUNT(*)
                FROM enquiries e
                WHERE e.property_id = r.property_id AND e.user_id = r.user_id
              ) > 0 AS has_enquiry
       FROM reviews r
       JOIN properties p ON r.property_id = p.id
       JOIN users u ON r.user_id = u.id
       ${whereSql}
       ORDER BY r.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      reviews: reviewRows.map(r => ({
        id: r.id,
        propertyId: r.property_id,
        propertyTitle: r.property_title,
        propertyCity: r.property_city,
        userId: r.user_id,
        reviewerName: r.reviewer_name,
        reviewerEmail: r.reviewer_email,
        reviewerRole: r.reviewer_role,
        rating: r.rating,
        comment: r.comment,
        isModerated: Boolean(r.is_moderated),
        hasEnquiry: Boolean(r.has_enquiry),
        createdAt: r.created_at,
        updatedAt: r.updated_at
      })),
      summary,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasPrevPage: safePage > 1,
        hasNextPage: safePage < totalPages
      }
    };
  } catch (error) {
    handleDatabaseError(error, 'getAdminReviews');
  }
}

/**
 * Admin: Moderates a review by setting is_moderated flag
 * When is_moderated = 1, it is hidden from public property views while preserving moderation history
 * When is_moderated = 0, it is restored to public visibility
 * @param {number} reviewId
 * @param {boolean} isModerated
 */
async function moderateReview(reviewId, isModerated) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      'SELECT id, property_id, is_moderated FROM reviews WHERE id = ? LIMIT 1',
      [reviewId]
    );

    if (rows.length === 0) {
      throw new NotFoundError('Review record not found.');
    }

    const flagVal = isModerated ? 1 : 0;
    await pool.execute(
      'UPDATE reviews SET is_moderated = ? WHERE id = ?',
      [flagVal, reviewId]
    );

    // Fetch updated review
    const [updatedRows] = await pool.execute(
      `SELECT r.id, r.property_id, r.rating, r.comment, r.is_moderated, r.updated_at,
              p.title AS property_title
       FROM reviews r
       JOIN properties p ON r.property_id = p.id
       WHERE r.id = ? LIMIT 1`,
      [reviewId]
    );

    const updated = updatedRows[0];
    return {
      id: updated.id,
      propertyId: updated.property_id,
      propertyTitle: updated.property_title,
      isModerated: Boolean(updated.is_moderated),
      updatedAt: updated.updated_at
    };
  } catch (error) {
    handleDatabaseError(error, 'moderateReview');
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
  moderateReview,
  ValidationError,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  DatabaseUnavailableError
};
