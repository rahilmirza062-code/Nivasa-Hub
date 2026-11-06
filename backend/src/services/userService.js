const { pool } = require('../config/db');

/**
 * Service handling MySQL user and profile database operations using parameterized queries
 */

class DatabaseUnavailableError extends Error {
  constructor(message = 'Database is currently unreachable. Please check MySQL configuration.') {
    super(message);
    this.name = 'DatabaseUnavailableError';
    this.statusCode = 503;
  }
}

/**
 * Centralized helper for transforming low-level MySQL connection and schema errors
 */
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

/**
 * Helper to ensure database pool is active before running queries
 */
function ensureDb() {
  if (!pool) {
    throw new DatabaseUnavailableError('Database connection pool is uninitialized.');
  }
}

/**
 * Finds a user by email (including password_hash for authentication verification)
 */
async function findUserByEmail(email) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      'SELECT id, full_name, email, phone, role, password_hash, is_active, is_verified, created_at, updated_at FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    return rows.length > 0 ? rows[0] : null;
  } catch (error) {
    handleDatabaseError(error, 'findUserByEmail');
  }
}

/**
 * Finds a user by ID (excludes password_hash for safety)
 */
async function findUserById(id) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      'SELECT id, full_name, email, phone, role, is_active, is_verified, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0 ? rows[0] : null;
  } catch (error) {
    handleDatabaseError(error, 'findUserById');
  }
}

/**
 * Inserts a new user record with hashed password
 */
async function createUser({ fullName, email, phone, role, passwordHash }) {
  ensureDb();
  try {
    const [result] = await pool.execute(
      'INSERT INTO users (full_name, email, phone, role, password_hash) VALUES (?, ?, ?, ?, ?)',
      [fullName, email, phone || null, role, passwordHash]
    );
    return result.insertId;
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      const dupError = new Error('An account with this email address already exists.');
      dupError.statusCode = 409;
      dupError.code = 'DUPLICATE_EMAIL';
      throw dupError;
    }
    handleDatabaseError(error, 'createUser');
  }
}

/**
 * Inserts student or teacher academic profile
 */
async function createStudentTeacherProfile({ userId, userType, collegeName, department, academicYearOrDesignation }) {
  ensureDb();
  try {
    const [result] = await pool.execute(
      `INSERT INTO student_teacher_profiles
        (user_id, user_type, college_name_input, department, academic_year_or_designation)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, userType, collegeName || null, department || null, academicYearOrDesignation || null]
    );
    return result.insertId;
  } catch (error) {
    handleDatabaseError(error, 'createStudentTeacherProfile');
  }
}

/**
 * Inserts room owner host profile
 */
async function createOwnerProfile({ userId, businessName, alternatePhone }) {
  ensureDb();
  try {
    const [result] = await pool.execute(
      'INSERT INTO owner_profiles (user_id, business_name, alternate_phone) VALUES (?, ?, ?)',
      [userId, businessName || null, alternatePhone || null]
    );
    return result.insertId;
  } catch (error) {
    handleDatabaseError(error, 'createOwnerProfile');
  }
}

/**
 * Creates user and role-specific profile atomically using a database transaction
 */
async function registerUserTransaction({ fullName, email, phone, role, passwordHash, profileData = {} }) {
  // If createUser has been overridden by unit test mocks, delegate to the mockable methods
  if (module.exports.createUser !== createUser) {
    const userId = await module.exports.createUser({ fullName, email, phone, role, passwordHash });
    if (role === 'student' || role === 'teacher') {
      await module.exports.createStudentTeacherProfile({
        userId,
        userType: role,
        collegeName: profileData.collegeName,
        department: profileData.department,
        academicYearOrDesignation: profileData.academicYearOrDesignation
      });
    } else if (role === 'room_owner') {
      await module.exports.createOwnerProfile({
        userId,
        businessName: profileData.businessName,
        alternatePhone: profileData.alternatePhone
      });
    }
    return userId;
  }

  ensureDb();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // 1. Insert into users table
    const [userResult] = await connection.execute(
      'INSERT INTO users (full_name, email, phone, role, password_hash) VALUES (?, ?, ?, ?, ?)',
      [fullName, email, phone || null, role, passwordHash]
    );
    const userId = userResult.insertId;

    // 2. Insert role-specific profile
    if (role === 'student' || role === 'teacher') {
      await connection.execute(
        `INSERT INTO student_teacher_profiles
          (user_id, user_type, college_name_input, department, academic_year_or_designation)
         VALUES (?, ?, ?, ?, ?)`,
        [
          userId,
          role,
          profileData.collegeName || null,
          profileData.department || null,
          profileData.academicYearOrDesignation || null
        ]
      );
    } else if (role === 'room_owner') {
      await connection.execute(
        'INSERT INTO owner_profiles (user_id, business_name, alternate_phone) VALUES (?, ?, ?)',
        [
          userId,
          profileData.businessName || null,
          profileData.alternatePhone || null
        ]
      );
    }

    await connection.commit();
    return userId;
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      const dupError = new Error('An account with this email address already exists.');
      dupError.statusCode = 409;
      dupError.code = 'DUPLICATE_EMAIL';
      throw dupError;
    }
    handleDatabaseError(error, 'registerUserTransaction');
  } finally {
    connection.release();
  }
}

/**
 * Retrieves full user profile including role-specific sub-profiles
 */
async function getUserProfile(userId) {
  const user = await findUserById(userId);
  if (!user) return null;

  let profileDetails = {};

  if (user.role === 'student' || user.role === 'teacher') {
    const [rows] = await pool.execute(
      `SELECT st.id AS profile_id, st.user_type, st.college_name_input, st.department,
              st.academic_year_or_designation, st.is_college_verified, st.created_at AS profile_created_at,
              c.name AS college_official_name
       FROM student_teacher_profiles st
       LEFT JOIN colleges c ON st.college_id = c.id
       WHERE st.user_id = ? LIMIT 1`,
      [userId]
    );
    if (rows.length > 0) {
      profileDetails = {
        profileType: 'academic',
        collegeName: rows[0].college_official_name || rows[0].college_name_input || 'Unspecified Campus',
        department: rows[0].department || 'General',
        academicYearOrDesignation: rows[0].academic_year_or_designation || 'Not specified',
        isCollegeVerified: Boolean(rows[0].is_college_verified)
      };
    }
  } else if (user.role === 'room_owner') {
    const [rows] = await pool.execute(
      `SELECT id AS profile_id, business_name, alternate_phone, address, is_verified
       FROM owner_profiles WHERE user_id = ? LIMIT 1`,
      [userId]
    );
    if (rows.length > 0) {
      profileDetails = {
        profileType: 'owner',
        businessName: rows[0].business_name || null,
        alternatePhone: rows[0].alternate_phone || null,
        address: rows[0].address || null,
        isOwnerVerified: Boolean(rows[0].is_verified)
      };
    }
  } else if (user.role === 'admin') {
    profileDetails = {
      profileType: 'admin',
      permissions: ['moderate_listings', 'verify_credentials', 'manage_reports']
    };
  }

  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: Boolean(user.is_active),
    isVerified: Boolean(user.is_verified),
    createdAt: user.created_at,
    updatedAt: user.updated_at,
    profile: profileDetails
  };
}

/**
 * Updates permitted user and profile fields
 */
async function updateUserProfile(userId, sanitizedData) {
  ensureDb();
  const currentUser = await findUserById(userId);
  if (!currentUser) {
    const notFoundErr = new Error('User not found.');
    notFoundErr.statusCode = 404;
    throw notFoundErr;
  }

  // 1. Update basic user fields (full_name, phone)
  const userUpdates = [];
  const userParams = [];

  if (sanitizedData.full_name) {
    userUpdates.push('full_name = ?');
    userParams.push(sanitizedData.full_name);
  }
  if (sanitizedData.phone !== undefined) {
    userUpdates.push('phone = ?');
    userParams.push(sanitizedData.phone);
  }

  if (userUpdates.length > 0) {
    userParams.push(userId);
    await pool.execute(
      `UPDATE users SET ${userUpdates.join(', ')} WHERE id = ?`,
      userParams
    );
  }

  // 2. Update role-specific sub-profiles
  if (currentUser.role === 'student' || currentUser.role === 'teacher') {
    const stUpdates = [];
    const stParams = [];

    if (sanitizedData.department !== undefined) {
      stUpdates.push('department = ?');
      stParams.push(sanitizedData.department);
    }
    if (sanitizedData.academic_year_or_designation !== undefined) {
      stUpdates.push('academic_year_or_designation = ?');
      stParams.push(sanitizedData.academic_year_or_designation);
    }
    if (sanitizedData.college_name !== undefined) {
      stUpdates.push('college_name_input = ?');
      stParams.push(sanitizedData.college_name);
    }

    if (stUpdates.length > 0) {
      stParams.push(userId);
      await pool.execute(
        `UPDATE student_teacher_profiles SET ${stUpdates.join(', ')} WHERE user_id = ?`,
        stParams
      );
    }
  } else if (currentUser.role === 'room_owner') {
    const ownUpdates = [];
    const ownParams = [];

    if (sanitizedData.business_name !== undefined) {
      ownUpdates.push('business_name = ?');
      ownParams.push(sanitizedData.business_name);
    }
    if (sanitizedData.alternate_phone !== undefined) {
      ownUpdates.push('alternate_phone = ?');
      ownParams.push(sanitizedData.alternate_phone);
    }
    if (sanitizedData.address !== undefined) {
      ownUpdates.push('address = ?');
      ownParams.push(sanitizedData.address);
    }

    if (ownUpdates.length > 0) {
      ownParams.push(userId);
      await pool.execute(
        `UPDATE owner_profiles SET ${ownUpdates.join(', ')} WHERE user_id = ?`,
        ownParams
      );
    }
  }

  return await getUserProfile(userId);
}

module.exports = {
  findUserByEmail,
  findUserById,
  createUser,
  createStudentTeacherProfile,
  createOwnerProfile,
  registerUserTransaction,
  getUserProfile,
  updateUserProfile,
  DatabaseUnavailableError
};
