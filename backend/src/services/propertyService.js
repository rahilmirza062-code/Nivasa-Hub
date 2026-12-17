const { pool } = require('../config/db');

/**
 * Service handling MySQL property listing operations using parameterized queries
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

class ForbiddenPropertyActionError extends Error {
  constructor(message = 'You do not have permission to perform this action on this property.') {
    super(message);
    this.name = 'ForbiddenPropertyActionError';
    this.statusCode = 403;
  }
}

class PropertyValidationError extends Error {
  constructor(message = 'Invalid property data.') {
    super(message);
    this.name = 'PropertyValidationError';
    this.statusCode = 400;
  }
}

/**
 * Centralized helper for transforming database connection errors
 */
function handleDatabaseError(error, context = 'PropertyQuery') {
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
 * Creates a new property listing with associated images atomically inside a transaction
 * Enforces room_owner role and initial status 'pending'
 */
async function createProperty(ownerId, propertyData) {
  ensureDb();
  const connection = await pool.getConnection();

  try {
    // 1. Verify user exists and has room_owner role
    const [userRows] = await connection.execute(
      'SELECT id, role, is_active FROM users WHERE id = ? LIMIT 1',
      [ownerId]
    );

    if (userRows.length === 0) {
      const err = new PropertyNotFoundError('Owner account not found.');
      err.statusCode = 404;
      throw err;
    }

    if (userRows[0].role !== 'room_owner' && userRows[0].role !== 'admin') {
      throw new ForbiddenPropertyActionError('Only users with the room_owner role can create accommodation listings.');
    }

    if (!userRows[0].is_active) {
      throw new ForbiddenPropertyActionError('Account is deactivated. Cannot create listings.');
    }

    // 2. If college_id is provided, verify college exists
    if (propertyData.college_id) {
      const [colleges] = await connection.execute(
        'SELECT id FROM colleges WHERE id = ? LIMIT 1',
        [propertyData.college_id]
      );
      if (colleges.length === 0) {
        throw new PropertyValidationError(`Referenced college ID ${propertyData.college_id} does not exist.`);
      }
    }

    await connection.beginTransaction();

    // 3. Insert property record (Always defaults to 'pending' moderation status)
    const [result] = await connection.execute(
      `INSERT INTO properties (
        owner_id, college_id, title, description, address, city, state, postal_code,
        latitude, longitude, distance_to_college_km, property_type, target_tenant,
        rent_monthly, deposit_amount, status, furnishing, available_from, rules_and_restrictions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [
        ownerId,
        propertyData.college_id || null,
        propertyData.title,
        propertyData.description,
        propertyData.address,
        propertyData.city,
        propertyData.state,
        propertyData.postal_code || null,
        propertyData.latitude !== undefined ? propertyData.latitude : null,
        propertyData.longitude !== undefined ? propertyData.longitude : null,
        propertyData.distance_to_college_km !== undefined ? propertyData.distance_to_college_km : null,
        propertyData.property_type,
        propertyData.target_tenant || 'any',
        propertyData.rent_monthly,
        propertyData.deposit_amount || 0.00,
        propertyData.furnishing || 'semi_furnished',
        propertyData.available_from || null,
        propertyData.rules_and_restrictions || null
      ]
    );

    const propertyId = result.insertId;

    // 4. Insert image records if provided
    if (Array.isArray(propertyData.images) && propertyData.images.length > 0) {
      for (const img of propertyData.images) {
        await connection.execute(
          `INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
           VALUES (?, ?, ?, ?, ?)`,
          [
            propertyId,
            img.image_url,
            img.caption || null,
            img.is_primary ? 1 : 0,
            img.display_order || 0
          ]
        );
      }
    }

    await connection.commit();

    return await getPropertyById(propertyId, { user: { id: ownerId, role: userRows[0].role } });
  } catch (error) {
    await connection.rollback();
    handleDatabaseError(error, 'createProperty');
  } finally {
    connection.release();
  }
}

/**
 * Retrieves public listing of properties with pagination and filtering
 * STRICT REQUIREMENT: Only returns approved properties
 */
async function getPublicProperties(filters = {}) {
  ensureDb();
  try {
    const {
      page = 1,
      limit = 10,
      search,
      property_type,
      min_rent,
      max_rent,
      max_deposit,
      available_from,
      occupancy_type,
      food_available,
      amenities,
      target_tenant,
      furnishing,
      college_id
    } = filters;

    const safeLimit = Math.min(Math.max(1, parseInt(limit, 10) || 10), 50);
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const offset = (safePage - 1) * safeLimit;

    // Base query conditions: MUST be approved
    const conditions = ["p.status = 'approved'"];
    const params = [];

    // Search filter: keyword search across title, city, address, or college name
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(p.title LIKE ? OR p.city LIKE ? OR p.address LIKE ? OR c.name LIKE ?)');
      params.push(q, q, q, q);
    }

    // Property type filter
    if (property_type && property_type !== 'all') {
      conditions.push('p.property_type = ?');
      params.push(property_type);
    }

    // Rent range filter
    if (min_rent !== undefined && min_rent !== '') {
      conditions.push('p.rent_monthly >= ?');
      params.push(Number(min_rent));
    }
    if (max_rent !== undefined && max_rent !== '' && max_rent !== 'any') {
      conditions.push('p.rent_monthly <= ?');
      params.push(Number(max_rent));
    }

    // Target tenant filter
    if (target_tenant && target_tenant !== 'any') {
      conditions.push('(p.target_tenant = ? OR p.target_tenant = \'any\')');
      params.push(target_tenant);
    }

    // Furnishing filter
    if (furnishing && furnishing !== 'all') {
      conditions.push('p.furnishing = ?');
      params.push(furnishing);
    }

    // College filter
    if (college_id) {
      conditions.push('p.college_id = ?');
      params.push(parseInt(college_id, 10));
    }

    // Security deposit cap filter
    if (max_deposit !== undefined && max_deposit !== '' && max_deposit !== 'any') {
      conditions.push('p.deposit_amount <= ?');
      params.push(Number(max_deposit));
    }

    // Available from date filter (immediate / null or available on or before selected move-in date)
    if (available_from) {
      conditions.push('(p.available_from IS NULL OR p.available_from <= ?)');
      params.push(available_from);
    }

    // Occupancy mode filter ('single' vs 'shared')
    if (occupancy_type === 'single') {
      conditions.push("p.property_type IN ('single_room', 'flat')");
    } else if (occupancy_type === 'shared') {
      conditions.push("p.property_type IN ('shared_room', 'pg_hostel')");
    }

    // Food availability filter (derived safely from description / rules text)
    if (food_available === true) {
      conditions.push(
        '(LOWER(p.description) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(COALESCE(p.rules_and_restrictions, \'\')) LIKE ? OR LOWER(COALESCE(p.rules_and_restrictions, \'\')) LIKE ?)'
      );
      params.push('%meal%', '%food%', '%tiffin%', '%mess%', '%meal%', '%food%');
    } else if (food_available === false) {
      conditions.push(
        '(LOWER(p.description) NOT LIKE ? AND LOWER(p.description) NOT LIKE ? AND LOWER(p.description) NOT LIKE ? AND LOWER(COALESCE(p.rules_and_restrictions, \'\')) NOT LIKE ?)'
      );
      params.push('%meal%', '%tiffin%', '%mess%', '%meal%');
    }

    // Amenity keyword filters (hyphen/space insensitive so 'wifi' matches 'Wi-Fi')
    if (Array.isArray(amenities) && amenities.length > 0) {
      for (const token of amenities) {
        const normalizedToken = token.replace(/[-\s]+/g, '');
        const pattern = `%${normalizedToken}%`;
        conditions.push(
          '(REPLACE(REPLACE(LOWER(p.description), \'-\', \'\'), \' \', \'\') LIKE ? OR REPLACE(REPLACE(LOWER(COALESCE(p.rules_and_restrictions, \'\')), \'-\', \'\'), \' \', \'\') LIKE ?)'
        );
        params.push(pattern, pattern);
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 1. Total matching count
    const countQuery = `
      SELECT COUNT(DISTINCT p.id) AS total
      FROM properties p
      LEFT JOIN colleges c ON p.college_id = c.id
      ${whereClause}
    `;
    const [countRows] = await pool.query(countQuery, params);
    const total = countRows[0]?.total || 0;

    // 2. Determine sorting order
    let orderClause = 'ORDER BY p.created_at DESC, p.id DESC';
    if (filters.sort === 'rent_asc') {
      orderClause = 'ORDER BY p.rent_monthly ASC, p.id DESC';
    } else if (filters.sort === 'rent_desc') {
      orderClause = 'ORDER BY p.rent_monthly DESC, p.id DESC';
    }

    // 3. Query paginated results with joined primary image and college name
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
        ) AS images_count,
        (
          SELECT ROUND(AVG(r.rating), 1)
          FROM reviews r
          WHERE r.property_id = p.id AND r.is_moderated = 0
        ) AS average_rating,
        (
          SELECT COUNT(*)
          FROM reviews r
          WHERE r.property_id = p.id AND r.is_moderated = 0
        ) AS reviews_count
      FROM properties p
      LEFT JOIN colleges c ON p.college_id = c.id
      ${whereClause}
      ${orderClause}
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(dataQuery, [...params, safeLimit, offset]);

    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      properties: rows.map(formatPropertyRow),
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
    handleDatabaseError(error, 'getPublicProperties');
  }
}

/**
 * Retrieves full details of a single property listing including gallery images
 * Returns 404 if property doesn't exist or is not approved (unless requested by owner or admin)
 */
async function getPropertyById(id, { user } = {}) {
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
        u.phone AS owner_phone,
        op.business_name AS owner_business_name,
        op.alternate_phone AS owner_alternate_phone,
        (
          SELECT ROUND(AVG(r.rating), 1)
          FROM reviews r
          WHERE r.property_id = p.id AND r.is_moderated = 0
        ) AS average_rating,
        (
          SELECT COUNT(*)
          FROM reviews r
          WHERE r.property_id = p.id AND r.is_moderated = 0
        ) AS reviews_count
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

    // Visibility rules:
    // If not approved, only the listing owner or an admin can access it
    if (prop.status !== 'approved') {
      const isOwner = user && user.id === prop.owner_id;
      const isAdmin = user && user.role === 'admin';
      if (!isOwner && !isAdmin) {
        throw new PropertyNotFoundError(`Property with ID ${id} is currently not available.`);
      }
    }

    // Retrieve all images
    const [images] = await pool.execute(
      `SELECT id, property_id, image_url, caption, is_primary, display_order, created_at
       FROM property_images
       WHERE property_id = ?
       ORDER BY is_primary DESC, display_order ASC, id ASC`,
      [id]
    );

    const formatted = formatPropertyRow(prop);
    formatted.images = images.map(img => ({
      id: img.id,
      imageUrl: img.image_url,
      caption: img.caption,
      isPrimary: Boolean(img.is_primary),
      displayOrder: img.display_order
    }));

    // Public owner contact data (never exposes passwords, emails, or tokens)
    formatted.owner = {
      id: prop.owner_id,
      name: prop.owner_name,
      businessName: prop.owner_business_name || null,
      phone: prop.owner_alternate_phone || prop.owner_phone || null
    };

    return formatted;
  } catch (error) {
    handleDatabaseError(error, 'getPropertyById');
  }
}

/**
 * Retrieves all properties owned by the authenticated room owner
 * Includes all statuses (pending, approved, rejected, unavailable)
 */
async function getOwnerProperties(ownerId, filters = {}) {
  ensureDb();
  try {
    const conditions = ['p.owner_id = ?'];
    const params = [ownerId];

    if (filters.status) {
      conditions.push('p.status = ?');
      params.push(filters.status);
    }

    if (filters.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      conditions.push('(p.title LIKE ? OR p.city LIKE ? OR p.address LIKE ? OR c.name LIKE ?)');
      params.push(q, q, q, q);
    }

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
        ) AS images_count,
        (
          SELECT ROUND(AVG(r.rating), 1)
          FROM reviews r
          WHERE r.property_id = p.id AND r.is_moderated = 0
        ) AS average_rating,
        (
          SELECT COUNT(*)
          FROM reviews r
          WHERE r.property_id = p.id AND r.is_moderated = 0
        ) AS reviews_count
      FROM properties p
      LEFT JOIN colleges c ON p.college_id = c.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY p.created_at DESC
    `;

    const [rows] = await pool.execute(query, params);
    return rows.map(formatPropertyRow);
  } catch (error) {
    handleDatabaseError(error, 'getOwnerProperties');
  }
}

/**
 * Updates an existing property listing
 * Enforces ownership and resets status to 'pending' if a meaningful edit occurs on an approved listing
 */
async function updateProperty(propertyId, ownerId, updateData) {
  ensureDb();
  const connection = await pool.getConnection();

  try {
    // 1. Check existing property and verify ownership
    const [propRows] = await connection.execute(
      'SELECT id, owner_id, status FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (propRows.length === 0) {
      throw new PropertyNotFoundError(`Property with ID ${propertyId} not found.`);
    }

    const currentProp = propRows[0];
    if (currentProp.owner_id !== ownerId) {
      throw new ForbiddenPropertyActionError('You do not have permission to update this listing.');
    }

    // 2. Validate college_id if changed
    if (updateData.college_id) {
      const [colleges] = await connection.execute(
        'SELECT id FROM colleges WHERE id = ? LIMIT 1',
        [updateData.college_id]
      );
      if (colleges.length === 0) {
        throw new PropertyValidationError(`Referenced college ID ${updateData.college_id} does not exist.`);
      }
    }

    await connection.beginTransaction();

    // 3. Determine if moderation status should reset to pending
    // Policy: If property was approved and significant details changed, re-review is required
    let nextStatus = currentProp.status;
    const meaningfulFields = ['title', 'description', 'address', 'city', 'rent_monthly', 'property_type', 'furnishing'];
    const hasMeaningfulEdit = meaningfulFields.some(field => updateData[field] !== undefined);

    if (currentProp.status === 'approved' && hasMeaningfulEdit) {
      nextStatus = 'pending';
    }

    // 4. Build dynamic UPDATE fields
    const updates = [];
    const params = [];

    const allowedColumns = [
      'title', 'description', 'address', 'city', 'state', 'postal_code',
      'college_id', 'distance_to_college_km', 'property_type', 'target_tenant',
      'rent_monthly', 'deposit_amount', 'furnishing', 'available_from',
      'rules_and_restrictions', 'latitude', 'longitude'
    ];

    for (const col of allowedColumns) {
      if (updateData[col] !== undefined) {
        updates.push(`${col} = ?`);
        params.push(updateData[col]);
      }
    }

    if (nextStatus !== currentProp.status) {
      updates.push('status = ?');
      params.push(nextStatus);
    }

    if (updates.length > 0) {
      params.push(propertyId);
      await connection.execute(
        `UPDATE properties SET ${updates.join(', ')} WHERE id = ?`,
        params
      );
    }

    // 5. Update images if supplied
    if (Array.isArray(updateData.images)) {
      // Replace existing images with updated set
      await connection.execute('DELETE FROM property_images WHERE property_id = ?', [propertyId]);

      for (const img of updateData.images) {
        await connection.execute(
          `INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
           VALUES (?, ?, ?, ?, ?)`,
          [
            propertyId,
            img.image_url,
            img.caption || null,
            img.is_primary ? 1 : 0,
            img.display_order || 0
          ]
        );
      }
    }

    await connection.commit();

    return await getPropertyById(propertyId, { user: { id: ownerId } });
  } catch (error) {
    await connection.rollback();
    handleDatabaseError(error, 'updateProperty');
  } finally {
    connection.release();
  }
}

/**
 * Updates availability status for an owner's property
 * Only permits 'unavailable' or setting back to 'pending'
 */
async function updatePropertyStatus(propertyId, ownerId, newStatus) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      'SELECT id, owner_id, status FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (rows.length === 0) {
      throw new PropertyNotFoundError(`Property with ID ${propertyId} not found.`);
    }

    if (rows[0].owner_id !== ownerId) {
      throw new ForbiddenPropertyActionError('You do not have permission to modify this property status.');
    }

    if (newStatus === 'approved' || newStatus === 'rejected') {
      throw new ForbiddenPropertyActionError('Room owners cannot approve or reject listings.');
    }

    if (newStatus !== 'unavailable' && newStatus !== 'pending') {
      throw new PropertyValidationError("Status can only be set to 'unavailable' or 'pending'.");
    }

    await pool.execute(
      'UPDATE properties SET status = ? WHERE id = ?',
      [newStatus, propertyId]
    );

    return {
      propertyId: Number(propertyId),
      previousStatus: rows[0].status,
      currentStatus: newStatus
    };
  } catch (error) {
    handleDatabaseError(error, 'updatePropertyStatus');
  }
}

/**
 * Deletes a property owned by the authenticated room owner
 */
async function deleteProperty(propertyId, ownerId) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      'SELECT id, owner_id FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (rows.length === 0) {
      throw new PropertyNotFoundError(`Property with ID ${propertyId} not found.`);
    }

    if (rows[0].owner_id !== ownerId) {
      throw new ForbiddenPropertyActionError('You do not have permission to delete this property.');
    }

    // ON DELETE CASCADE automatically cleans up property_images and related records
    await pool.execute('DELETE FROM properties WHERE id = ?', [propertyId]);

    return {
      deleted: true,
      propertyId: Number(propertyId)
    };
  } catch (error) {
    handleDatabaseError(error, 'deleteProperty');
  }
}

/**
 * Formats database property row into consistent camelCase API model
 */
function formatPropertyRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    collegeId: row.college_id,
    collegeName: row.college_name || null,
    collegeCity: row.college_city || null,
    collegeAddress: row.college_address || null,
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
    averageRating: row.average_rating !== null && row.average_rating !== undefined ? parseFloat(row.average_rating) : null,
    reviewsCount: row.reviews_count ? parseInt(row.reviews_count, 10) : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

module.exports = {
  createProperty,
  getPublicProperties,
  getPropertyById,
  getOwnerProperties,
  updateProperty,
  updatePropertyStatus,
  deleteProperty,
  PropertyNotFoundError,
  ForbiddenPropertyActionError,
  PropertyValidationError,
  DatabaseUnavailableError
};
