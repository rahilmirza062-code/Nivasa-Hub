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

class RateLimitError extends Error {
  constructor(message = 'Too many requests. Please slow down.') {
    super(message);
    this.name = 'RateLimitError';
    this.statusCode = 429;
  }
}

function handleDatabaseError(error, context = 'Query') {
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
 * Creates a new student/teacher enquiry for an approved property listing
 * @param {number} userId - Authenticated student/teacher ID
 * @param {object} payload - { propertyId, message, contactPhone }
 * @returns {Promise<object>} Created enquiry record
 */
async function createEnquiry(userId, { propertyId, message, contactPhone = null }) {
  ensureDb();
  try {
    // 1. Verify property existence and approval status
    const [propRows] = await pool.execute(
      'SELECT id, owner_id, title, status FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (propRows.length === 0) {
      throw new NotFoundError('Property listing does not exist.');
    }

    const prop = propRows[0];
    if (prop.status !== 'approved') {
      throw new ValidationError('Enquiries can only be submitted for verified, approved properties.');
    }

    // 2. Prevent owners from submitting enquiries to their own listings
    if (prop.owner_id === userId) {
      throw new ValidationError('You cannot submit an enquiry to your own property listing.');
    }

    // 3. Anti-spam / duplicate prevention (check recent pending enquiry within 2 minutes)
    const [recentRows] = await pool.execute(
      `SELECT id, created_at FROM enquiries
       WHERE property_id = ? AND user_id = ? AND status = 'pending'
         AND created_at >= DATE_SUB(NOW(), INTERVAL 2 MINUTE)
       LIMIT 1`,
      [propertyId, userId]
    );

    if (recentRows.length > 0) {
      throw new RateLimitError('You recently sent an enquiry for this accommodation. Please wait a couple minutes before submitting another.');
    }

    // 4. Insert enquiry into database (with contact_phone)
    const [result] = await pool.execute(
      'INSERT INTO enquiries (property_id, user_id, contact_phone, message, status) VALUES (?, ?, ?, ?, "pending")',
      [propertyId, userId, contactPhone || null, message]
    );

    const insertedId = result.insertId;

    // 5. Fetch full inserted enquiry with property details
    const [enquiryRows] = await pool.execute(
      `SELECT
        e.id,
        e.property_id,
        e.user_id,
        e.contact_phone,
        e.message,
        e.status,
        e.owner_response,
        e.created_at,
        e.updated_at,
        p.title AS property_title
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       WHERE e.id = ? LIMIT 1`,
      [insertedId]
    );

    return enquiryRows[0];
  } catch (error) {
    handleDatabaseError(error, 'createEnquiry');
  }
}

/**
 * Retrieves enquiries submitted by an authenticated student/teacher
 * @param {number} userId - Authenticated user ID
 * @param {object} options - Pagination & filtering options
 * @returns {Promise<object>} Enquiries array and pagination
 */
async function getStudentEnquiries(userId, options = {}) {
  ensureDb();
  try {
    const page = parseInt(options.page, 10) || 1;
    const limit = Math.min(parseInt(options.limit, 10) || 20, 100);
    const offset = (page - 1) * limit;

    const whereClauses = ['e.user_id = ?'];
    const queryParams = [userId];

    if (options.status && options.status !== 'all') {
      whereClauses.push('e.status = ?');
      queryParams.push(options.status);
    }

    const whereSql = whereClauses.join(' AND ');

    // Total count for student
    const [countRows] = await pool.query(
      `SELECT COUNT(*) as total FROM enquiries e WHERE ${whereSql}`,
      queryParams
    );
    const total = countRows[0].total;

    const selectParams = [...queryParams, limit, offset];
    const [rows] = await pool.query(
      `SELECT
        e.id,
        e.property_id,
        e.user_id,
        e.contact_phone,
        e.message,
        e.status,
        e.owner_response,
        e.created_at,
        e.updated_at,
        p.title AS property_title,
        p.property_type,
        p.rent_monthly,
        p.city,
        p.state,
        p.status AS property_status,
        u.full_name AS owner_name,
        u.email AS owner_email,
        u.phone AS owner_phone,
        op.business_name AS owner_business_name,
        (
          SELECT image_url
          FROM property_images
          WHERE property_id = p.id
          ORDER BY is_primary DESC, display_order ASC, id ASC
          LIMIT 1
        ) AS primary_image_url
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       JOIN users u ON p.owner_id = u.id
       LEFT JOIN owner_profiles op ON u.id = op.user_id
       WHERE ${whereSql}
       ORDER BY e.created_at DESC
       LIMIT ? OFFSET ?`,
      selectParams
    );

    return {
      enquiries: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      }
    };
  } catch (error) {
    handleDatabaseError(error, 'getStudentEnquiries');
  }
}

/**
 * Retrieves enquiries for properties owned by the authenticated room owner
 * @param {number} ownerId - Authenticated owner ID
 * @param {object} options - Filtering and pagination options
 * @returns {Promise<object>} Enquiries array and pagination
 */
async function getOwnerEnquiries(ownerId, options = {}) {
  ensureDb();
  try {
    const page = parseInt(options.page, 10) || 1;
    const limit = Math.min(parseInt(options.limit, 10) || 20, 100);
    const offset = (page - 1) * limit;

    const whereClauses = ['p.owner_id = ?'];
    const queryParams = [ownerId];

    if (options.status && options.status !== 'all') {
      whereClauses.push('e.status = ?');
      queryParams.push(options.status);
    }

    if (options.propertyId) {
      whereClauses.push('e.property_id = ?');
      queryParams.push(options.propertyId);
    }

    const whereSql = whereClauses.join(' AND ');

    // Total count for owner query
    const [countRows] = await pool.query(
      `SELECT COUNT(*) as total
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       WHERE ${whereSql}`,
      queryParams
    );
    const total = countRows[0].total;

    // Fetch enquiries with contact_phone and student details
    const selectParams = [...queryParams, limit, offset];
    const [rows] = await pool.query(
      `SELECT
        e.id,
        e.property_id,
        e.user_id,
        e.contact_phone,
        e.message,
        e.status,
        e.owner_response,
        e.created_at,
        e.updated_at,
        p.title AS property_title,
        p.property_type,
        p.rent_monthly,
        p.city,
        p.state,
        p.status AS property_status,
        (
          SELECT image_url
          FROM property_images
          WHERE property_id = p.id
          ORDER BY is_primary DESC, display_order ASC, id ASC
          LIMIT 1
        ) AS primary_image_url,
        u.full_name AS student_name,
        u.email AS student_email,
        u.phone AS student_phone,
        u.role AS student_role,
        stp.user_type,
        stp.department,
        stp.academic_year_or_designation,
        stp.college_name_input
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       JOIN users u ON e.user_id = u.id
       LEFT JOIN student_teacher_profiles stp ON u.id = stp.user_id
       WHERE ${whereSql}
       ORDER BY e.created_at DESC
       LIMIT ? OFFSET ?`,
      selectParams
    );

    return {
      enquiries: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      }
    };
  } catch (error) {
    handleDatabaseError(error, 'getOwnerEnquiries');
  }
}

/**
 * Retrieves a single enquiry with strict role-based access verification
 * @param {number} enquiryId
 * @param {number} userId
 * @param {string} userRole
 * @returns {Promise<object>}
 */
async function getEnquiryById(enquiryId, userId, userRole) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      `SELECT
        e.id,
        e.property_id,
        e.user_id,
        e.contact_phone,
        e.message,
        e.status,
        e.owner_response,
        e.created_at,
        e.updated_at,
        p.owner_id,
        p.title AS property_title,
        p.property_type,
        p.rent_monthly,
        p.city,
        p.state,
        p.status AS property_status,
        owner_u.full_name AS owner_name,
        owner_u.email AS owner_email,
        owner_u.phone AS owner_phone,
        student_u.full_name AS student_name,
        student_u.email AS student_email,
        student_u.phone AS student_phone
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       JOIN users owner_u ON p.owner_id = owner_u.id
       JOIN users student_u ON e.user_id = student_u.id
       WHERE e.id = ? LIMIT 1`,
      [enquiryId]
    );

    if (rows.length === 0) {
      throw new NotFoundError('Enquiry not found.');
    }

    const enquiry = rows[0];

    // Access control:
    // Admin can view any enquiry.
    // Room owner can only view enquiries for their properties.
    // Student/Teacher can only view enquiries they created.
    if (userRole === 'admin') {
      return enquiry;
    }

    if (userRole === 'room_owner' && enquiry.owner_id === userId) {
      return enquiry;
    }

    if ((userRole === 'student' || userRole === 'teacher') && enquiry.user_id === userId) {
      return enquiry;
    }

    throw new ForbiddenError('You do not have permission to view this enquiry.');
  } catch (error) {
    handleDatabaseError(error, 'getEnquiryById');
  }
}

/**
 * Responds to an enquiry as the property host
 * @param {number} enquiryId
 * @param {number} ownerId
 * @param {string} responseText
 * @returns {Promise<object>} Updated enquiry
 */
async function respondToEnquiry(enquiryId, ownerId, responseText) {
  ensureDb();
  try {
    // 1. Verify enquiry exists and verify property ownership
    const [rows] = await pool.execute(
      `SELECT e.id, e.status, p.owner_id, p.title AS property_title
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       WHERE e.id = ? LIMIT 1`,
      [enquiryId]
    );

    if (rows.length === 0) {
      throw new NotFoundError('Enquiry not found.');
    }

    const enquiry = rows[0];
    if (enquiry.owner_id !== ownerId) {
      throw new ForbiddenError('You do not have permission to manage or respond to this enquiry.');
    }

    // 2. Update enquiry response and set status to 'responded' if it was 'pending'
    const nextStatus = enquiry.status === 'accepted' || enquiry.status === 'rejected'
      ? enquiry.status
      : 'responded';

    await pool.execute(
      'UPDATE enquiries SET owner_response = ?, status = ?, updated_at = NOW() WHERE id = ?',
      [responseText, nextStatus, enquiryId]
    );

    // 3. Return updated enquiry
    const [updatedRows] = await pool.execute(
      `SELECT
        e.id,
        e.property_id,
        e.user_id,
        e.contact_phone,
        e.message,
        e.status,
        e.owner_response,
        e.created_at,
        e.updated_at,
        p.title AS property_title
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       WHERE e.id = ? LIMIT 1`,
      [enquiryId]
    );

    return updatedRows[0];
  } catch (error) {
    handleDatabaseError(error, 'respondToEnquiry');
  }
}

/**
 * Updates an enquiry's status (pending, responded, accepted, rejected, closed) with ownership verification
 * @param {number} enquiryId
 * @param {number} ownerId
 * @param {string} newStatus
 * @returns {Promise<object>} Updated enquiry
 */
async function updateEnquiryStatus(enquiryId, ownerId, newStatus) {
  ensureDb();
  try {
    // 1. Verify enquiry exists and verify property ownership
    const [rows] = await pool.execute(
      `SELECT e.id, e.status, p.owner_id, p.title AS property_title
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       WHERE e.id = ? LIMIT 1`,
      [enquiryId]
    );

    if (rows.length === 0) {
      throw new NotFoundError('Enquiry not found.');
    }

    const enquiry = rows[0];
    if (enquiry.owner_id !== ownerId) {
      throw new ForbiddenError('You do not have permission to modify this enquiry status.');
    }

    // 2. Update status
    await pool.execute(
      'UPDATE enquiries SET status = ?, updated_at = NOW() WHERE id = ?',
      [newStatus, enquiryId]
    );

    // 3. Return updated enquiry
    const [updatedRows] = await pool.execute(
      `SELECT
        e.id,
        e.property_id,
        e.user_id,
        e.contact_phone,
        e.message,
        e.status,
        e.owner_response,
        e.created_at,
        e.updated_at,
        p.title AS property_title
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       WHERE e.id = ? LIMIT 1`,
      [enquiryId]
    );

    return updatedRows[0];
  } catch (error) {
    handleDatabaseError(error, 'updateEnquiryStatus');
  }
}

/**
 * Retrieves aggregate summary metrics across all enquiry statuses for admin monitoring
 */
async function getAdminEnquiryStats() {
  ensureDb();
  try {
    const query = `
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'responded' THEN 1 ELSE 0 END) AS responded,
        SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) AS accepted,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
        SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS closed
      FROM enquiries
    `;
    const [rows] = await pool.query(query);
    const r = rows[0] || {};
    return {
      total: Number(r.total) || 0,
      pending: Number(r.pending) || 0,
      responded: Number(r.responded) || 0,
      accepted: Number(r.accepted) || 0,
      rejected: Number(r.rejected) || 0,
      closed: Number(r.closed) || 0
    };
  } catch (error) {
    handleDatabaseError(error, 'getAdminEnquiryStats');
  }
}

/**
 * Retrieves paginated enquiries for administrator monitoring
 * Supports status filtering, search across student name/email/phone, host name/email, property title, message
 * @param {object} filters - { page, limit, status, search }
 */
async function getAdminEnquiries(filters = {}) {
  ensureDb();
  try {
    const page = parseInt(filters.page, 10) || 1;
    const limit = Math.min(Math.max(1, parseInt(filters.limit, 10) || 20), 100);
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];

    // Filter by enquiry status
    if (filters.status && filters.status !== 'all') {
      conditions.push('e.status = ?');
      params.push(filters.status);
    }

    // Search query
    if (filters.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(`(
        student_u.full_name LIKE ? OR
        student_u.email LIKE ? OR
        e.contact_phone LIKE ? OR
        owner_u.full_name LIKE ? OR
        owner_u.email LIKE ? OR
        p.title LIKE ? OR
        e.message LIKE ?
      )`);
      params.push(q, q, q, q, q, q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Count matching
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM enquiries e
      JOIN properties p ON e.property_id = p.id
      JOIN users owner_u ON p.owner_id = owner_u.id
      JOIN users student_u ON e.user_id = student_u.id
      ${whereClause}
    `;
    const [countRows] = await pool.query(countQuery, params);
    const total = countRows[0]?.total || 0;

    // Fetch records
    const selectQuery = `
      SELECT
        e.id,
        e.property_id,
        e.user_id,
        e.contact_phone,
        e.message,
        e.status,
        e.owner_response,
        e.created_at,
        e.updated_at,
        p.title AS property_title,
        p.property_type,
        p.rent_monthly,
        p.city,
        p.state,
        p.status AS property_status,
        (
          SELECT image_url
          FROM property_images
          WHERE property_id = p.id
          ORDER BY is_primary DESC, display_order ASC, id ASC
          LIMIT 1
        ) AS primary_image_url,
        student_u.full_name AS student_name,
        student_u.email AS student_email,
        student_u.phone AS student_phone,
        student_u.role AS student_role,
        owner_u.id AS owner_id,
        owner_u.full_name AS owner_name,
        owner_u.email AS owner_email,
        owner_u.phone AS owner_phone,
        op.business_name AS owner_business_name
      FROM enquiries e
      JOIN properties p ON e.property_id = p.id
      JOIN users owner_u ON p.owner_id = owner_u.id
      LEFT JOIN owner_profiles op ON owner_u.id = op.user_id
      JOIN users student_u ON e.user_id = student_u.id
      ${whereClause}
      ORDER BY e.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(selectQuery, [...params, limit, offset]);

    return {
      enquiries: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      }
    };
  } catch (error) {
    handleDatabaseError(error, 'getAdminEnquiries');
  }
}

module.exports = {
  createEnquiry,
  getStudentEnquiries,
  getOwnerEnquiries,
  getEnquiryById,
  respondToEnquiry,
  updateEnquiryStatus,
  getAdminEnquiryStats,
  getAdminEnquiries,
  DatabaseUnavailableError,
  ValidationError,
  NotFoundError,
  ForbiddenError,
  RateLimitError
};
