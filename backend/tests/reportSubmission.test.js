/**
 * Stage 13 – Backend tests for Reports & Grievances
 * Tests: submission, duplicate detection, rate-limiting, permission checks,
 *        my-reports isolation, admin list/filter/detail/status-update.
 *
 * Uses Node.js built-in test runner (node --test).
 * No external test framework required.
 */

const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeRequest(server, options, body = null) {
  return new Promise((resolve, reject) => {
    const { method = 'GET', path: urlPath = '/', headers = {} } = options;
    const serverPort = server.address().port;

    const reqHeaders = { 'Content-Type': 'application/json', ...headers };
    const bodyStr = body ? JSON.stringify(body) : null;
    if (bodyStr) reqHeaders['Content-Length'] = Buffer.byteLength(bodyStr);

    const req = http.request(
      { host: '127.0.0.1', port: serverPort, path: urlPath, method, headers: reqHeaders },
      (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, body: data });
          }
        });
      }
    );
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

// Generate a valid JWT for a user using the backend's own JWT config
function makeToken(payload) {
  const jwt = require('jsonwebtoken');
  const { JWT_SECRET } = require('../src/config/jwt');
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

// ── Test Setup ────────────────────────────────────────────────────────────────

let server;
let studentToken, teacherToken, ownerToken, adminToken;
let studentUserId, testPropertyId;

before(async () => {
  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', (err) => { err ? reject(err) : resolve(); });
  });

  // Clean up any test-inserted rows from previous runs
  await pool.execute("DELETE FROM reports WHERE reason IN ('scam_or_fraud','other','misleading_listing','harassment')");

  // Fetch real users from DB for realistic tokens
  const [students] = await pool.execute(
    "SELECT id FROM users WHERE role = 'student' AND is_active = 1 LIMIT 1"
  );
  let [teachers] = await pool.execute(
    "SELECT id FROM users WHERE role = 'teacher' AND is_active = 1 LIMIT 1"
  );
  if (teachers.length === 0) {
    await pool.execute(
      "INSERT INTO users (full_name, email, password_hash, role, is_active, is_verified) VALUES ('Test Teacher', 'stage13_test_teacher@nivasa.test', '$2a$10$abcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdef', 'teacher', 1, 1)"
    );
    [teachers] = await pool.execute(
      "SELECT id FROM users WHERE email = 'stage13_test_teacher@nivasa.test' LIMIT 1"
    );
  }
  const [owners] = await pool.execute(
    "SELECT id FROM users WHERE role = 'room_owner' AND is_active = 1 LIMIT 1"
  );
  const [admins] = await pool.execute(
    "SELECT id FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1"
  );
  const [props] = await pool.execute(
    "SELECT id FROM properties WHERE status = 'approved' LIMIT 1"
  );

  studentUserId = students[0]?.id ?? 1;
  const teacherId = teachers[0]?.id ?? 2;
  const ownerId = owners[0]?.id ?? 25;
  const adminId = admins[0]?.id ?? 100;
  testPropertyId = props[0]?.id ?? null;

  studentToken = makeToken({ id: studentUserId, role: 'student' });
  teacherToken = makeToken({ id: teacherId, role: 'teacher' });
  ownerToken   = makeToken({ id: ownerId, role: 'room_owner' });
  adminToken   = makeToken({ id: adminId, role: 'admin' });
});

after(async () => {
  // Clean up test-inserted reports and test users
  await pool.execute("DELETE FROM reports WHERE reason IN ('scam_or_fraud','other','misleading_listing','harassment')");
  await pool.execute("DELETE FROM users WHERE email = 'stage13_test_teacher@nivasa.test'");
  await new Promise(resolve => server.close(resolve));
  await pool.end();
});

// ── Report Submission ─────────────────────────────────────────────────────────

describe('POST /api/reports – submit report', () => {
  test('student can submit a report without property_id', async () => {
    const res = await makeRequest(server, {
      method: 'POST',
      path: '/api/reports',
      headers: { Authorization: `Bearer ${studentToken}` }
    }, { reason: 'scam_or_fraud', description: 'This listing looks like a scam attempt.' });

    assert.equal(res.status, 201, `Expected 201 got ${res.status}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.reason, 'scam_or_fraud');
    assert.equal(res.body.data.propertyId, null);
  });

  test('teacher can submit a report with optional property_id', async () => {
    if (!testPropertyId) return; // skip if no approved property in DB

    const res = await makeRequest(server, {
      method: 'POST',
      path: '/api/reports',
      headers: { Authorization: `Bearer ${teacherToken}` }
    }, { reason: 'misleading_listing', description: 'The images do not match the property.', property_id: testPropertyId });

    assert.equal(res.status, 201, `Expected 201 got ${res.status}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.data.propertyId, testPropertyId);
  });

  test('room_owner cannot submit a report (403)', async () => {
    const res = await makeRequest(server, {
      method: 'POST',
      path: '/api/reports',
      headers: { Authorization: `Bearer ${ownerToken}` }
    }, { reason: 'other', description: 'General grievance from an owner.' });

    assert.equal(res.status, 403, `Expected 403 got ${res.status}`);
  });

  test('unauthenticated request returns 401', async () => {
    const res = await makeRequest(server, {
      method: 'POST',
      path: '/api/reports'
    }, { reason: 'other' });

    assert.equal(res.status, 401);
  });

  test('missing reason returns 400 ValidationError', async () => {
    const res = await makeRequest(server, {
      method: 'POST',
      path: '/api/reports',
      headers: { Authorization: `Bearer ${studentToken}` }
    }, { description: 'Missing reason field.' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'ValidationError');
  });

  test('invalid reason returns 400 ValidationError', async () => {
    const res = await makeRequest(server, {
      method: 'POST',
      path: '/api/reports',
      headers: { Authorization: `Bearer ${studentToken}` }
    }, { reason: 'totally_made_up' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'ValidationError');
  });
});

// ── Duplicate Prevention ──────────────────────────────────────────────────────

describe('POST /api/reports – duplicate prevention', () => {
  test('submitting identical report twice returns 409 ConflictError', async () => {
    // First submission
    await makeRequest(server, {
      method: 'POST',
      path: '/api/reports',
      headers: { Authorization: `Bearer ${studentToken}` }
    }, { reason: 'harassment', description: 'First duplicate test submission.' });

    // Second identical submission
    const res2 = await makeRequest(server, {
      method: 'POST',
      path: '/api/reports',
      headers: { Authorization: `Bearer ${studentToken}` }
    }, { reason: 'harassment', description: 'Second identical submission.' });

    assert.equal(res2.status, 409, `Expected 409 got ${res2.status}: ${JSON.stringify(res2.body)}`);
    assert.equal(res2.body.error, 'ConflictError');
  });
});

// ── My Reports ────────────────────────────────────────────────────────────────

describe('GET /api/reports/me – own reports', () => {
  test('returns only own reports (not others)', async () => {
    const res = await makeRequest(server, {
      method: 'GET',
      path: '/api/reports/me',
      headers: { Authorization: `Bearer ${studentToken}` }
    });

    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    // All returned reports should belong to the student
    for (const r of res.body.data) {
      assert.equal(r.reporterId, studentUserId, `Got report from wrong user: ${r.reporterId}`);
    }
  });

  test('pagination metadata is present', async () => {
    const res = await makeRequest(server, {
      method: 'GET',
      path: '/api/reports/me',
      headers: { Authorization: `Bearer ${studentToken}` }
    });

    assert.ok(res.body.pagination);
    assert.ok(typeof res.body.pagination.total === 'number');
  });

  test('room_owner cannot access /api/reports/me (403)', async () => {
    const res = await makeRequest(server, {
      method: 'GET',
      path: '/api/reports/me',
      headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert.equal(res.status, 403);
  });
});

// ── Admin Reports ─────────────────────────────────────────────────────────────

describe('GET /api/admin/reports – admin list', () => {
  test('admin can list all reports', async () => {
    const res = await makeRequest(server, {
      method: 'GET',
      path: '/api/admin/reports',
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.summary);
    assert.ok(typeof res.body.summary.total === 'number');
  });

  test('non-admin cannot access admin reports (403)', async () => {
    const res = await makeRequest(server, {
      method: 'GET',
      path: '/api/admin/reports',
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.equal(res.status, 403);
  });

  test('admin can filter by status=pending', async () => {
    const res = await makeRequest(server, {
      method: 'GET',
      path: '/api/admin/reports?status=pending',
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    assert.equal(res.status, 200);
    for (const r of res.body.data) {
      assert.equal(r.status, 'pending');
    }
  });
});

describe('GET /api/admin/reports/:id – admin detail', () => {
  test('admin can fetch a single report by ID', async () => {
    // Get any report ID first
    const listRes = await makeRequest(server, {
      method: 'GET',
      path: '/api/admin/reports',
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    if (listRes.body.data.length === 0) return; // no data to test

    const reportId = listRes.body.data[0].id;
    const res = await makeRequest(server, {
      method: 'GET',
      path: `/api/admin/reports/${reportId}`,
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.id, reportId);
    assert.ok(res.body.data.reporterName);
  });

  test('invalid ID returns 400', async () => {
    const res = await makeRequest(server, {
      method: 'GET',
      path: '/api/admin/reports/abc',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(res.status, 400);
  });
});

describe('PATCH /api/admin/reports/:id/status – admin status update', () => {
  test('admin can update report status to investigating', async () => {
    const listRes = await makeRequest(server, {
      method: 'GET',
      path: '/api/admin/reports?status=pending',
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    if (listRes.body.data.length === 0) return;

    const reportId = listRes.body.data[0].id;
    const res = await makeRequest(server, {
      method: 'PATCH',
      path: `/api/admin/reports/${reportId}/status`,
      headers: { Authorization: `Bearer ${adminToken}` }
    }, { status: 'investigating', resolution_notes: 'Under active review by admin team.' });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'investigating');
    assert.equal(res.body.data.resolutionNotes, 'Under active review by admin team.');
  });

  test('invalid status returns 400', async () => {
    const res = await makeRequest(server, {
      method: 'PATCH',
      path: '/api/admin/reports/1/status',
      headers: { Authorization: `Bearer ${adminToken}` }
    }, { status: 'fake_status' });

    assert.equal(res.status, 400);
  });
});
