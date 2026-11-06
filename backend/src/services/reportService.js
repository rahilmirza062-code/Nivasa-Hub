/**
 * Report Service – Stage 13
 * Database layer for Reports & Grievances
 * Operates exclusively on nivasa_hub_db
 */

const { pool } = require('../config/db');

// ── Custom Error Classes ─────────────────────────────────────────────────────

class DatabaseUnavailableError extends Error {
  constructor(message = 'Database is currently unreachable.') {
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
  constructor(message = 'Conflict') {
    super(message);
    this.name = 'ConflictError';
    this.statusCode = 409;
  }
}

function handleDatabaseError(error, context = 'ReportQuery') {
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
  if (!pool) throw new DatabaseUnavailableError('Database connection pool is uninitialized.');
}

// ── DUPLICATE PREVENTION WINDOW ──────────────────────────────────────────────
const DUPLICATE_WINDOW_HOURS = 24;

// ── Service Functions ─────────────────────────────────────────────────────────

/**
 * Submit a new grievance report
 * - Only authenticated students and teachers may submit
 * - Prevents duplicate reports (same reporter + same property + same reason within 24 h)
 * - property_id is optional (nullable)
 *
 * @param {number} reporterId
 * @param {string} reporterRole
 * @param {{ reason: string, description: string|null, propertyId: number|null }} payload
 */
async function createReport(reporterId, reporterRole, { reason, description, propertyId }) {
  ensureDb();
  try {
    // Role guard
    if (!['student', 'teacher'].includes(reporterRole)) {
      throw new ForbiddenError('Only authenticated students and faculty members can submit reports.');
    }

    // If a property is specified, verify it exists (don't require approval – you can report pending ones too)
    if (propertyId !== null) {
      const [propRows] = await pool.execute(
        'SELECT id FROM properties WHERE id = ? LIMIT 1',
        [propertyId]
      );
      if (propRows.length === 0) {
        throw new NotFoundError('The specified property does not exist.');
      }
    }

    // Duplicate check: same reporter + same property + same reason within window
    const duplicateCheckSql = propertyId !== null
      ? `SELECT id FROM reports
         WHERE reporter_id = ? AND property_id = ? AND reason = ?
           AND created_at > DATE_SUB(NOW(), INTERVAL ? HOUR)
         LIMIT 1`
      : `SELECT id FROM reports
         WHERE reporter_id = ? AND property_id IS NULL AND reason = ?
           AND created_at > DATE_SUB(NOW(), INTERVAL ? HOUR)
         LIMIT 1`;

    const duplicateParams = propertyId !== null
      ? [reporterId, propertyId, reason, DUPLICATE_WINDOW_HOURS]
      : [reporterId, reason, DUPLICATE_WINDOW_HOURS];

    const [dupRows] = await pool.execute(duplicateCheckSql, duplicateParams);
    if (dupRows.length > 0) {
      throw new ConflictError(
        `You have already submitted a similar report${propertyId ? ' for this property' : ''} within the last ${DUPLICATE_WINDOW_HOURS} hours.`
      );
    }

    // Insert
    const [result] = await pool.execute(
      `INSERT INTO reports (reporter_id, property_id, reason, description, status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [reporterId, propertyId ?? null, reason, description ?? null]
    );

    const reportId = result.insertId;

    // Return created report
    const [rows] = await pool.execute(
      `SELECT r.id, r.reporter_id, r.property_id, r.reason, r.description,
              r.status, r.resolution_notes, r.created_at, r.updated_at,
              p.title AS property_title
       FROM reports r
       LEFT JOIN properties p ON r.property_id = p.id
       WHERE r.id = ? LIMIT 1`,
      [reportId]
    );

    return formatReport(rows[0]);
  } catch (error) {
    handleDatabaseError(error, 'createReport');
  }
}

/**
 * Retrieve reports submitted by the authenticated user (paginated)
 * @param {number} userId
 * @param {{ page?: number, limit?: number, status?: string }} options
 */
async function getUserReports(userId, { page = 1, limit = 20, status = 'all' } = {}) {
  ensureDb();
  try {
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (safePage - 1) * safeLimit;

    const whereClauses = ['r.reporter_id = ?'];
    const params = [userId];

    if (status && status !== 'all') {
      whereClauses.push('r.status = ?');
      params.push(status);
    }

    const whereSQL = `WHERE ${whereClauses.join(' AND ')}`;

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM reports r ${whereSQL}`,
      params
    );
    const total = countRows[0]?.total || 0;

    const [rows] = await pool.query(
      `SELECT r.id, r.reporter_id, r.property_id, r.reason, r.description,
              r.status, r.resolution_notes, r.created_at, r.updated_at,
              p.title AS property_title, p.city AS property_city, p.property_type
       FROM reports r
       LEFT JOIN properties p ON r.property_id = p.id
       ${whereSQL}
       ORDER BY r.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      reports: rows.map(formatReport),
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
    handleDatabaseError(error, 'getUserReports');
  }
}

/**
 * Admin: Retrieve all reports with filters, search and pagination
 * @param {{ page?: number, limit?: number, status?: string, reason?: string, search?: string }} options
 */
async function getAdminReports({ page = 1, limit = 20, status = 'all', reason = 'all', search = '' } = {}) {
  ensureDb();
  try {
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (safePage - 1) * safeLimit;

    const whereClauses = [];
    const params = [];

    if (status && status !== 'all') {
      whereClauses.push('r.status = ?');
      params.push(status);
    }

    if (reason && reason !== 'all') {
      whereClauses.push('r.reason = ?');
      params.push(reason);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereClauses.push(
        '(u.full_name LIKE ? OR u.email LIKE ? OR p.title LIKE ? OR r.description LIKE ? OR r.reason LIKE ?)'
      );
      params.push(term, term, term, term, term);
    }

    const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // Filtered count
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM reports r
       JOIN users u ON r.reporter_id = u.id
       LEFT JOIN properties p ON r.property_id = p.id
       ${whereSQL}`,
      params
    );
    const total = countRows[0]?.total || 0;

    // Platform-wide summary stats
    const [summaryRows] = await pool.execute(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'pending'       THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'investigating' THEN 1 ELSE 0 END) AS investigating,
        SUM(CASE WHEN status = 'resolved'      THEN 1 ELSE 0 END) AS resolved,
        SUM(CASE WHEN status = 'dismissed'     THEN 1 ELSE 0 END) AS dismissed
      FROM reports
    `);

    const summary = {
      total:         parseInt(summaryRows[0]?.total || 0, 10),
      pending:       parseInt(summaryRows[0]?.pending || 0, 10),
      investigating: parseInt(summaryRows[0]?.investigating || 0, 10),
      resolved:      parseInt(summaryRows[0]?.resolved || 0, 10),
      dismissed:     parseInt(summaryRows[0]?.dismissed || 0, 10)
    };

    // Paginated list
    const [rows] = await pool.query(
      `SELECT r.id, r.reporter_id, r.property_id, r.reason, r.description,
              r.status, r.resolution_notes, r.created_at, r.updated_at,
              u.full_name AS reporter_name, u.email AS reporter_email, u.role AS reporter_role,
              p.title AS property_title, p.city AS property_city, p.property_type
       FROM reports r
       JOIN users u ON r.reporter_id = u.id
       LEFT JOIN properties p ON r.property_id = p.id
       ${whereSQL}
       ORDER BY
         FIELD(r.status, 'pending', 'investigating', 'resolved', 'dismissed'),
         r.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    const totalPages = Math.ceil(total / safeLimit) || 1;

    return {
      reports: rows.map(r => ({
        ...formatReport(r),
        reporterName:  r.reporter_name,
        reporterEmail: r.reporter_email,
        reporterRole:  r.reporter_role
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
    handleDatabaseError(error, 'getAdminReports');
  }
}

/**
 * Admin: Get full detail of a single report
 * @param {number} reportId
 */
async function getReportById(reportId) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      `SELECT r.id, r.reporter_id, r.property_id, r.reason, r.description,
              r.status, r.resolution_notes, r.created_at, r.updated_at,
              u.full_name AS reporter_name, u.email AS reporter_email, u.role AS reporter_role,
              p.title AS property_title, p.city AS property_city, p.property_type,
              p.owner_id AS property_owner_id
       FROM reports r
       JOIN users u ON r.reporter_id = u.id
       LEFT JOIN properties p ON r.property_id = p.id
       WHERE r.id = ? LIMIT 1`,
      [reportId]
    );

    if (rows.length === 0) {
      throw new NotFoundError('Report not found.');
    }

    const r = rows[0];
    return {
      ...formatReport(r),
      reporterName:    r.reporter_name,
      reporterEmail:   r.reporter_email,
      reporterRole:    r.reporter_role,
      propertyOwnerId: r.property_owner_id ?? null
    };
  } catch (error) {
    handleDatabaseError(error, 'getReportById');
  }
}

/**
 * Admin: Update report status and optional resolution notes
 * @param {number} reportId
 * @param {{ status: string, resolutionNotes: string|null }} payload
 */
async function updateReportStatus(reportId, { status, resolutionNotes }) {
  ensureDb();
  try {
    const [rows] = await pool.execute(
      'SELECT id, status FROM reports WHERE id = ? LIMIT 1',
      [reportId]
    );

    if (rows.length === 0) {
      throw new NotFoundError('Report not found.');
    }

    await pool.execute(
      `UPDATE reports
       SET status = ?, resolution_notes = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [status, resolutionNotes ?? null, reportId]
    );

    return await getReportById(reportId);
  } catch (error) {
    handleDatabaseError(error, 'updateReportStatus');
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatReport(r) {
  return {
    id:              r.id,
    reporterId:      r.reporter_id,
    propertyId:      r.property_id ?? null,
    propertyTitle:   r.property_title ?? null,
    propertyCity:    r.property_city ?? null,
    propertyType:    r.property_type ?? null,
    reason:          r.reason,
    description:     r.description ?? null,
    status:          r.status,
    resolutionNotes: r.resolution_notes ?? null,
    createdAt:       r.created_at,
    updatedAt:       r.updated_at
  };
}

module.exports = {
  createReport,
  getUserReports,
  getAdminReports,
  getReportById,
  updateReportStatus,
  ValidationError,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  DatabaseUnavailableError
};
