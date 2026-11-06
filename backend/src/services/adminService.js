const { pool } = require('../config/db');

/**
 * Service handling Admin operations and Property Moderation
 * Uses parameterized queries and enforces administrative security constraints
 */

class DatabaseUnavailableError extends Error {
  constructor(message = 'Database is currently unreachable. Please check MySQL configuration.') {
    super(message);
    this.name = 'DatabaseUnavailableError';
    this.statusCode = 503;
  }
}

class PropertyNotFoundError extends Error {
  constructor(message = 'Property listing not found.') {
    super(message);
    this.name = 'PropertyNotFoundError';
    this.statusCode = 404;
  }
}

class UserNotFoundError extends Error {
  constructor(message = 'User account not found.') {
    super(message);
    this.name = 'UserNotFoundError';
    this.statusCode = 404;
  }
}

class ForbiddenAdminActionError extends Error {
  constructor(message = 'Action forbidden under administrative moderation rules.') {
    super(message);
    this.name = 'ForbiddenAdminActionError';
    this.statusCode = 403;
  }
}

class AdminValidationError extends Error {
  constructor(message = 'Invalid administrative moderation request.') {
    super(message);
    this.name = 'AdminValidationError';
    this.statusCode = 400;
  }
}

function ensureDb() {
  if (!pool) {
    throw new DatabaseUnavailableError('Database connection pool is uninitialized.');
  }
}

function handleDatabaseError(error, context = 'AdminService') {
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

/**
 * Formats a raw database row into an admin-safe property object
 * Never exposes passwords or internal authentication tokens
 */
function formatAdminPropertyRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    address: row.address,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    latitude: row.latitude ? parseFloat(row.latitude) : null,
    longitude: row.longitude ? parseFloat(row.longitude) : null,
    distanceToCollegeKm: row.distance_to_college_km ? parseFloat(row.distance_to_college_km) : null,
    propertyType: row.property_type,
    targetTenant: row.target_tenant,
    rentMonthly: parseFloat(row.rent_monthly),
    depositAmount: parseFloat(row.deposit_amount || 0),
    status: row.status,
    furnishing: row.furnishing,
    availableFrom: row.available_from,
    rulesAndRestrictions: row.rules_and_restrictions,
    primaryImageUrl: row.primary_image_url || null,
    imagesCount: row.images_count ? parseInt(row.images_count, 10) : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    college: row.college_id ? {
      id: row.college_id,
      name: row.college_name || null,
      city: row.college_city || null
    } : null,
    owner: {
      id: row.owner_id,
      fullName: row.owner_name || null,
      email: row.owner_email || null,
      phone: row.owner_phone || null,
      businessName: row.owner_business_name || null,
      alternatePhone: row.owner_alternate_phone || null,
      registeredAt: row.owner_created_at || null
    }
  };
}

/**
 * Retrieves summary metrics across all property statuses
 */
async function getModerationStats() {
  ensureDb();
  try {
    const query = `
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
        SUM(CASE WHEN status = 'unavailable' THEN 1 ELSE 0 END) AS unavailable
      FROM properties
    `;
    const [rows] = await pool.query(query);
    const r = rows[0] || {};
    return {
      total: Number(r.total) || 0,
      pending: Number(r.pending) || 0,
      approved: Number(r.approved) || 0,
      rejected: Number(r.rejected) || 0,
      unavailable: Number(r.unavailable) || 0
    };
  } catch (error) {
    handleDatabaseError(error, 'getModerationStats');
  }
}

/**
 * Retrieves paginated property listings for administrative moderation
 * Supports status filtering, search across title/city/address/owner, and includes summary counts
 */
async function getAdminProperties(filters = {}) {
  ensureDb();
  try {
    const {
      page = 1,
      limit = 20,
      status = 'all',
      search
    } = filters;

    const safeLimit = Math.min(Math.max(1, parseInt(limit, 10) || 20), 50);
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const offset = (safePage - 1) * safeLimit;

    const conditions = [];
    const params = [];

    // Filter by moderation status if not 'all'
    if (status && status !== 'all') {
      conditions.push('p.status = ?');
      params.push(status);
    }

    // Keyword search across title, location, or owner name/email
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(p.title LIKE ? OR p.city LIKE ? OR p.address LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)');
      params.push(q, q, q, q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 1. Total matching count
    const countQuery = `
      SELECT COUNT(DISTINCT p.id) AS total
      FROM properties p
      LEFT JOIN users u ON p.owner_id = u.id
      ${whereClause}
    `;
    const [countRows] = await pool.query(countQuery, params);
    const total = countRows[0]?.total || 0;

    // 2. Fetch paginated records with owner details and primary image
    const dataQuery = `
      SELECT
        p.id,
        p.owner_id,
        p.college_id,
        p.title,
        p.description,
        p.address,
        p.city,
        p.state,
        p.postal_code,
        p.latitude,
        p.longitude,
        p.distance_to_college_km,
        p.property_type,
        p.target_tenant,
        p.rent_monthly,
        p.deposit_amount,
        p.status,
        p.furnishing,
        p.available_from,
        p.rules_and_restrictions,
        p.created_at,
        p.updated_at,
        c.name AS college_name,
        c.city AS college_city,
        u.full_name AS owner_name,
        u.email AS owner_email,
        u.phone AS owner_phone,
        u.created_at AS owner_created_at,
        op.business_name AS owner_business_name,
        op.alternate_phone AS owner_alternate_phone,
        (
          SELECT pi.image_url
          FROM property_images pi
          WHERE pi.property_id = p.id
          ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
          LIMIT 1
        ) AS primary_image_url,
        (
          SELECT COUNT(*)
          FROM property_images pi
          WHERE pi.property_id = p.id
        ) AS images_count
      FROM properties p
      LEFT JOIN colleges c ON p.college_id = c.id
      LEFT JOIN users u ON p.owner_id = u.id
      LEFT JOIN owner_profiles op ON op.user_id = u.id
      ${whereClause}
      ORDER BY
        CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END,
        p.created_at DESC,
        p.id DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(dataQuery, [...params, safeLimit, offset]);

    // 3. Fetch summary metrics for dashboard tabs
    const summary = await getModerationStats();

    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      properties: rows.map(formatAdminPropertyRow),
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasPrevPage: safePage > 1,
        hasNextPage: safePage < totalPages
      },
      summary
    };
  } catch (error) {
    handleDatabaseError(error, 'getAdminProperties');
  }
}

/**
 * Retrieves full details of a single property for administrative review
 * Includes all associated gallery images and permitted owner contact info
 */
async function getAdminPropertyById(id) {
  ensureDb();
  try {
    const query = `
      SELECT
        p.id,
        p.owner_id,
        p.college_id,
        p.title,
        p.description,
        p.address,
        p.city,
        p.state,
        p.postal_code,
        p.latitude,
        p.longitude,
        p.distance_to_college_km,
        p.property_type,
        p.target_tenant,
        p.rent_monthly,
        p.deposit_amount,
        p.status,
        p.furnishing,
        p.available_from,
        p.rules_and_restrictions,
        p.created_at,
        p.updated_at,
        c.name AS college_name,
        c.city AS college_city,
        c.address AS college_address,
        u.full_name AS owner_name,
        u.email AS owner_email,
        u.phone AS owner_phone,
        u.created_at AS owner_created_at,
        op.business_name AS owner_business_name,
        op.alternate_phone AS owner_alternate_phone
      FROM properties p
      LEFT JOIN colleges c ON p.college_id = c.id
      LEFT JOIN users u ON p.owner_id = u.id
      LEFT JOIN owner_profiles op ON op.user_id = u.id
      WHERE p.id = ?
      LIMIT 1
    `;

    const [rows] = await pool.execute(query, [id]);
    if (rows.length === 0) {
      throw new PropertyNotFoundError(`Property with ID ${id} not found.`);
    }

    const prop = rows[0];

    // Retrieve all gallery images
    const [images] = await pool.execute(
      `SELECT id, property_id, image_url, caption, is_primary, display_order, created_at
       FROM property_images
       WHERE property_id = ?
       ORDER BY is_primary DESC, display_order ASC, id ASC`,
      [id]
    );

    const formatted = formatAdminPropertyRow(prop);
    formatted.images = images.map(img => ({
      id: img.id,
      imageUrl: img.image_url,
      caption: img.caption,
      isPrimary: Boolean(img.is_primary),
      displayOrder: img.display_order
    }));

    return formatted;
  } catch (error) {
    handleDatabaseError(error, 'getAdminPropertyById');
  }
}

/**
 * Updates moderation status of a property listing
 * Security rule: Owners CANNOT approve or reject their own listings (even if admin)
 */
async function updatePropertyModerationStatus(propertyId, adminId, newStatus, rejectionReason = null) {
  ensureDb();
  try {
    // 1. Fetch current property state
    const [rows] = await pool.execute(
      'SELECT id, owner_id, status, title FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (rows.length === 0) {
      throw new PropertyNotFoundError(`Property listing with ID ${propertyId} does not exist.`);
    }

    const currentProp = rows[0];

    // 2. Enforce conflict-of-interest safeguard:
    // Room owners cannot self-approve or self-reject listings they own
    if (currentProp.owner_id === adminId) {
      throw new ForbiddenAdminActionError('Administrators cannot approve or reject listings that they personally own.');
    }

    const previousStatus = currentProp.status;

    // 3. Update property status
    await pool.execute(
      'UPDATE properties SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newStatus, propertyId]
    );

    // Note: Rejection reason is accepted and returned, but persistent DB storage
    // is deferred as properties table does not have a rejection_reason column.
    return {
      propertyId: Number(propertyId),
      title: currentProp.title,
      previousStatus,
      currentStatus: newStatus,
      rejectionReason: rejectionReason || null,
      message: `Property status successfully updated from '${previousStatus}' to '${newStatus}'.`
    };
  } catch (error) {
    handleDatabaseError(error, 'updatePropertyModerationStatus');
  }
}

/**
 * Formats a raw database row into an admin-safe user object
 * Never exposes passwords or internal authentication tokens
 */
function formatAdminUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || null,
    role: row.role,
    isActive: Boolean(row.is_active),
    isVerified: Boolean(row.is_verified),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    affiliation: row.role === 'room_owner'
      ? (row.business_name || null)
      : (row.college_name || row.college_name_input || null),
    profile: {
      businessName: row.business_name || null,
      alternatePhone: row.alternate_phone || null,
      address: row.owner_address || null,
      collegeId: row.college_id || null,
      collegeName: row.college_name || row.college_name_input || null,
      collegeCity: row.college_city || null,
      userType: row.user_type || null,
      department: row.department || null,
      academicYearOrDesignation: row.academic_year_or_designation || null,
      isCollegeVerified: row.is_college_verified !== undefined ? Boolean(row.is_college_verified) : null,
      idCardProofUrl: row.id_card_proof_url || null
    }
  };
}

/**
 * Retrieves paginated list of users with search, role, and status filters, plus platform summary metrics
 * @param {{ page?: number, limit?: number, role?: string, status?: string, search?: string }} filters
 */
async function getAdminUsers(filters = {}) {
  ensureDb();
  try {
    const { page = 1, limit = 20, role = 'all', status = 'all', search } = filters;
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (safePage - 1) * safeLimit;

    const conditions = [];
    const params = [];

    // Role filter
    if (role && role !== 'all') {
      conditions.push('u.role = ?');
      params.push(role);
    }

    // Status filter
    if (status && status !== 'all') {
      if (status === 'active') {
        conditions.push('u.is_active = 1');
      } else if (status === 'inactive') {
        conditions.push('u.is_active = 0');
      }
    }

    // Search filter (name, email, phone, college name, business name)
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR op.business_name LIKE ? OR c.name LIKE ? OR stp.college_name_input LIKE ?)');
      params.push(q, q, q, q, q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 1. Total matching count
    const countQuery = `
      SELECT COUNT(DISTINCT u.id) AS total
      FROM users u
      LEFT JOIN student_teacher_profiles stp ON stp.user_id = u.id
      LEFT JOIN colleges c ON stp.college_id = c.id
      LEFT JOIN owner_profiles op ON op.user_id = u.id
      ${whereClause}
    `;
    const [countRows] = await pool.query(countQuery, params);
    const total = countRows[0]?.total || 0;

    // 2. Platform Summary Metrics
    const [summaryRows] = await pool.execute(`
      SELECT
        COUNT(*) AS total_users,
        SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS students,
        SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) AS teachers,
        SUM(CASE WHEN role = 'room_owner' THEN 1 ELSE 0 END) AS room_owners,
        SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admins,
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_accounts,
        SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS inactive_accounts
      FROM users
    `);

    const s = summaryRows[0] || {};
    const summary = {
      totalUsers: parseInt(s.total_users, 10) || 0,
      students: parseInt(s.students, 10) || 0,
      teachers: parseInt(s.teachers, 10) || 0,
      roomOwners: parseInt(s.room_owners, 10) || 0,
      admins: parseInt(s.admins, 10) || 0,
      activeAccounts: parseInt(s.active_accounts, 10) || 0,
      inactiveAccounts: parseInt(s.inactive_accounts, 10) || 0
    };

    // 3. Paginated user records (NEVER select password_hash)
    const dataQuery = `
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.phone,
        u.role,
        u.is_active,
        u.is_verified,
        u.created_at,
        u.updated_at,
        stp.college_id,
        stp.college_name_input,
        stp.user_type,
        stp.department,
        stp.academic_year_or_designation,
        stp.is_college_verified,
        c.name AS college_name,
        c.city AS college_city,
        op.business_name,
        op.alternate_phone,
        op.address AS owner_address
      FROM users u
      LEFT JOIN student_teacher_profiles stp ON stp.user_id = u.id
      LEFT JOIN colleges c ON stp.college_id = c.id
      LEFT JOIN owner_profiles op ON op.user_id = u.id
      ${whereClause}
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(dataQuery, [...params, safeLimit, offset]);
    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      users: rows.map(formatAdminUserRow),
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
    handleDatabaseError(error, 'getAdminUsers');
  }
}

/**
 * Retrieves full details for a single user record
 * @param {number} userId
 */
async function getAdminUserById(userId) {
  ensureDb();
  try {
    const query = `
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.phone,
        u.role,
        u.is_active,
        u.is_verified,
        u.created_at,
        u.updated_at,
        stp.college_id,
        stp.college_name_input,
        stp.user_type,
        stp.department,
        stp.academic_year_or_designation,
        stp.id_card_proof_url,
        stp.is_college_verified,
        c.name AS college_name,
        c.city AS college_city,
        c.state AS college_state,
        c.address AS college_address,
        op.business_name,
        op.alternate_phone,
        op.address AS owner_address,
        op.is_verified AS owner_verified,
        (SELECT COUNT(*) FROM properties WHERE owner_id = u.id) AS property_count,
        (SELECT COUNT(*) FROM reviews WHERE user_id = u.id) AS review_count,
        (SELECT COUNT(*) FROM enquiries WHERE user_id = u.id) AS enquiry_count
      FROM users u
      LEFT JOIN student_teacher_profiles stp ON stp.user_id = u.id
      LEFT JOIN colleges c ON stp.college_id = c.id
      LEFT JOIN owner_profiles op ON op.user_id = u.id
      WHERE u.id = ?
      LIMIT 1
    `;

    const [rows] = await pool.execute(query, [userId]);
    if (rows.length === 0) {
      throw new UserNotFoundError(`User with ID ${userId} not found.`);
    }

    const row = rows[0];
    const user = formatAdminUserRow(row);
    user.counts = {
      propertiesListed: parseInt(row.property_count, 10) || 0,
      reviewsSubmitted: parseInt(row.review_count, 10) || 0,
      enquiriesSent: parseInt(row.enquiry_count, 10) || 0
    };
    return user;
  } catch (error) {
    handleDatabaseError(error, 'getAdminUserById');
  }
}

/**
 * Updates a user's active/inactive status
 * Prevents administrator self-deactivation
 * @param {number} targetUserId
 * @param {number} requestingAdminId
 * @param {boolean} isActive
 */
async function updateUserStatus(targetUserId, requestingAdminId, isActive) {
  ensureDb();
  try {
    // 1. Prevent self-deactivation
    if (Number(targetUserId) === Number(requestingAdminId) && !isActive) {
      throw new ForbiddenAdminActionError('Administrators are not permitted to deactivate their own account.');
    }

    // 2. Verify target user exists
    const [userRows] = await pool.execute(
      'SELECT id, full_name, email, role, is_active FROM users WHERE id = ? LIMIT 1',
      [targetUserId]
    );

    if (userRows.length === 0) {
      throw new UserNotFoundError(`User with ID ${targetUserId} not found.`);
    }

    const user = userRows[0];
    const flagVal = isActive ? 1 : 0;

    // 3. Update status in database
    await pool.execute(
      'UPDATE users SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [flagVal, targetUserId]
    );

    return {
      userId: Number(targetUserId),
      fullName: user.full_name,
      email: user.email,
      role: user.role,
      previousStatus: Boolean(user.is_active),
      currentStatus: Boolean(isActive),
      message: `User ${user.full_name} (${user.email}) has been successfully ${isActive ? 'activated' : 'deactivated'}.`
    };
  } catch (error) {
    handleDatabaseError(error, 'updateUserStatus');
  }
}

/**
 * Retrieves summary statistics for user management dashboard cards
 */
async function getUserManagementStats() {
  ensureDb();
  try {
    const [summaryRows] = await pool.execute(`
      SELECT
        COUNT(*) AS total_users,
        SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS students,
        SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) AS teachers,
        SUM(CASE WHEN role = 'room_owner' THEN 1 ELSE 0 END) AS room_owners,
        SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admins,
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_accounts,
        SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS inactive_accounts
      FROM users
    `);
    const s = summaryRows[0] || {};
    return {
      totalUsers: parseInt(s.total_users, 10) || 0,
      students: parseInt(s.students, 10) || 0,
      teachers: parseInt(s.teachers, 10) || 0,
      roomOwners: parseInt(s.room_owners, 10) || 0,
      admins: parseInt(s.admins, 10) || 0,
      activeAccounts: parseInt(s.active_accounts, 10) || 0,
      inactiveAccounts: parseInt(s.inactive_accounts, 10) || 0
    };
  } catch (error) {
    handleDatabaseError(error, 'getUserManagementStats');
  }
}

module.exports = {
  getAdminProperties,
  getAdminPropertyById,
  getModerationStats,
  updatePropertyModerationStatus,
  getAdminUsers,
  getAdminUserById,
  updateUserStatus,
  getUserManagementStats,
  PropertyNotFoundError,
  UserNotFoundError,
  ForbiddenAdminActionError,
  AdminValidationError,
  DatabaseUnavailableError
};
