const { pool } = require('../config/db');

/**
 * Service handling Database-Backed Saved Properties and Favourites
 * Uses parameterized queries, enforces approved status checks, and isolates user data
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

class PropertyNotApprovedError extends Error {
  constructor(message = 'Only approved accommodations can be saved to favorites.') {
    super(message);
    this.name = 'PropertyNotApprovedError';
    this.statusCode = 400;
  }
}

function ensureDb() {
  if (!pool) {
    throw new DatabaseUnavailableError('Database connection pool is uninitialized.');
  }
}

function handleDatabaseError(error, context = 'SavedPropertyService') {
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
 * Formats database row into public-safe saved property representation
 * Never exposes landlord private credentials, passwords, or personal direct contact info
 */
function formatSavedPropertyRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    collegeId: row.college_id,
    collegeName: row.college_name || null,
    collegeCity: row.college_city || null,
    title: row.title,
    description: row.description,
    address: row.address,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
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
    savedAt: row.saved_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * Retrieves the authenticated user's saved, currently approved properties with pagination
 */
async function getSavedProperties(userId, options = {}) {
  ensureDb();
  try {
    const { page = 1, limit = 20 } = options;
    const safeLimit = Math.min(Math.max(1, parseInt(limit, 10) || 20), 50);
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const offset = (safePage - 1) * safeLimit;

    // 1. Total count of saved, currently approved properties
    const countQuery = `
      SELECT COUNT(DISTINCT sp.property_id) AS total
      FROM saved_properties sp
      INNER JOIN properties p ON sp.property_id = p.id
      WHERE sp.user_id = ? AND p.status = 'approved'
    `;
    const [countRows] = await pool.execute(countQuery, [userId]);
    const total = countRows[0]?.total || 0;

    // 2. Fetch paginated saved listings
    const dataQuery = `
      SELECT
        p.id,
        p.college_id,
        p.title,
        p.description,
        p.address,
        p.city,
        p.state,
        p.postal_code,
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
        sp.created_at AS saved_at,
        c.name AS college_name,
        c.city AS college_city,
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
      FROM saved_properties sp
      INNER JOIN properties p ON sp.property_id = p.id
      LEFT JOIN colleges c ON p.college_id = c.id
      WHERE sp.user_id = ? AND p.status = 'approved'
      ORDER BY sp.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(dataQuery, [userId, safeLimit, offset]);
    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      properties: rows.map(formatSavedPropertyRow),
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
    handleDatabaseError(error, 'getSavedProperties');
  }
}

/**
 * Retrieves array of saved property IDs for the authenticated user
 * Only includes currently approved properties
 */
async function getSavedPropertyIds(userId) {
  ensureDb();
  try {
    const query = `
      SELECT sp.property_id
      FROM saved_properties sp
      INNER JOIN properties p ON sp.property_id = p.id
      WHERE sp.user_id = ? AND p.status = 'approved'
      ORDER BY sp.created_at DESC
    `;
    const [rows] = await pool.execute(query, [userId]);
    return rows.map(r => r.property_id);
  } catch (error) {
    handleDatabaseError(error, 'getSavedPropertyIds');
  }
}

/**
 * Saves a property for the authenticated user
 * Enforces that property exists and is currently approved
 * Handles duplicate saves safely and idempotently
 */
async function saveProperty(userId, propertyId) {
  ensureDb();
  try {
    // 1. Verify property exists and inspect its moderation status
    const [propRows] = await pool.execute(
      'SELECT id, title, status FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (propRows.length === 0) {
      throw new PropertyNotFoundError(`Property with ID ${propertyId} does not exist.`);
    }

    const prop = propRows[0];
    if (prop.status !== 'approved') {
      throw new PropertyNotApprovedError(
        `Cannot save property. Only approved accommodations can be bookmarked (listing is currently '${prop.status}').`
      );
    }

    // 2. Perform idempotent insertion (unique key on uk_user_saved_property ignores duplicate)
    await pool.execute(
      `INSERT INTO saved_properties (user_id, property_id)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE property_id = property_id`,
      [userId, propertyId]
    );

    return {
      propertyId: Number(propertyId),
      isSaved: true,
      title: prop.title,
      message: `Property "${prop.title}" saved to your bookmarks.`
    };
  } catch (error) {
    handleDatabaseError(error, 'saveProperty');
  }
}

/**
 * Removes a saved property for the authenticated user
 */
async function removeSavedProperty(userId, propertyId) {
  ensureDb();
  try {
    await pool.execute(
      'DELETE FROM saved_properties WHERE user_id = ? AND property_id = ?',
      [userId, propertyId]
    );

    return {
      propertyId: Number(propertyId),
      isSaved: false,
      message: 'Property removed from saved bookmarks.'
    };
  } catch (error) {
    handleDatabaseError(error, 'removeSavedProperty');
  }
}

/**
 * Safely migrates / syncs an array of local property IDs for the authenticated user
 * Validates each ID against real MySQL properties, accepts ONLY approved properties, and inserts idempotently
 */
async function syncLocalProperties(userId, propertyIds = []) {
  ensureDb();
  try {
    if (!Array.isArray(propertyIds) || propertyIds.length === 0) {
      const existingIds = await getSavedPropertyIds(userId);
      return {
        syncedCount: 0,
        savedIds: existingIds
      };
    }

    // 1. Find all requested IDs that are currently approved
    const placeholders = propertyIds.map(() => '?').join(',');
    const [approvedRows] = await pool.query(
      `SELECT id FROM properties WHERE id IN (${placeholders}) AND status = 'approved'`,
      propertyIds
    );

    const approvedIds = approvedRows.map(r => r.id);

    // 2. Insert valid approved IDs idempotently
    for (const pid of approvedIds) {
      await pool.execute(
        `INSERT INTO saved_properties (user_id, property_id)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE property_id = property_id`,
        [userId, pid]
      );
    }

    // 3. Return full updated list of saved IDs
    const updatedIds = await getSavedPropertyIds(userId);

    return {
      syncedCount: approvedIds.length,
      savedIds: updatedIds
    };
  } catch (error) {
    handleDatabaseError(error, 'syncLocalProperties');
  }
}

module.exports = {
  getSavedProperties,
  getSavedPropertyIds,
  saveProperty,
  removeSavedProperty,
  syncLocalProperties,
  PropertyNotFoundError,
  PropertyNotApprovedError,
  DatabaseUnavailableError
};
