const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { JWT_SECRET } = require('../src/config/jwt');
const {
  validateAdminUserQuery,
  validateAdminUserIdParam,
  validateAdminUserStatusUpdate
} = require('../src/validators/adminValidators');

test('Stage 8: Admin User Management System Test Suite', async (suite) => {
  const createdUserIds = [];

  // Helper to generate auth tokens
  function generateTestToken(user) {
    return jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.full_name
      },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
  }

  // Fixtures
  let adminUser, adminToken;
  let secondAdminUser, secondAdminToken;
  let studentUser, studentToken;
  let teacherUser, teacherToken;
  let ownerUser, ownerToken;
  const testPassword = 'Password123!';

  suite.before(async () => {
    const passwordHash = await bcrypt.hash(testPassword, 8);
    const timestamp = Date.now();

    // 1. Create Primary Admin User
    const [adminResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'admin', ?, 1, 1)`,
      ['Stage8 Super Admin', `stage8_admin_${timestamp}@example.com`, passwordHash]
    );
    adminUser = {
      id: adminResult.insertId,
      email: `stage8_admin_${timestamp}@example.com`,
      role: 'admin',
      full_name: 'Stage8 Super Admin'
    };
    createdUserIds.push(adminUser.id);
    adminToken = generateTestToken(adminUser);

    // 2. Create Secondary Admin User (to test cross-admin actions)
    const [admin2Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'admin', ?, 1, 1)`,
      ['Stage8 Colleague Admin', `stage8_admin2_${timestamp}@example.com`, passwordHash]
    );
    secondAdminUser = {
      id: admin2Result.insertId,
      email: `stage8_admin2_${timestamp}@example.com`,
      role: 'admin',
      full_name: 'Stage8 Colleague Admin'
    };
    createdUserIds.push(secondAdminUser.id);
    secondAdminToken = generateTestToken(secondAdminUser);

    // 3. Create Student User
    const [studentResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, phone, password_hash, is_active, is_verified)
       VALUES (?, ?, 'student', '9876543210', ?, 1, 1)`,
      ['Siddharth Verma', `siddharth_${timestamp}@example.com`, passwordHash]
    );
    studentUser = {
      id: studentResult.insertId,
      email: `siddharth_${timestamp}@example.com`,
      role: 'student',
      full_name: 'Siddharth Verma'
    };
    createdUserIds.push(studentUser.id);
    studentToken = generateTestToken(studentUser);

    // Create student profile
    await pool.execute(
      `INSERT INTO student_teacher_profiles (user_id, college_name_input, user_type, department, academic_year_or_designation)
       VALUES (?, 'Indian Institute of Technology', 'student', 'Electrical Engg', '4th Year')`,
      [studentUser.id]
    );

    // 4. Create Teacher User
    const [teacherResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, phone, password_hash, is_active, is_verified)
       VALUES (?, ?, 'teacher', '9876500000', ?, 1, 1)`,
      ['Prof. Sunita Rao', `prof_sunita_${timestamp}@example.com`, passwordHash]
    );
    teacherUser = {
      id: teacherResult.insertId,
      email: `prof_sunita_${timestamp}@example.com`,
      role: 'teacher',
      full_name: 'Prof. Sunita Rao'
    };
    createdUserIds.push(teacherUser.id);
    teacherToken = generateTestToken(teacherUser);

    // Create teacher profile
    await pool.execute(
      `INSERT INTO student_teacher_profiles (user_id, college_name_input, user_type, department, academic_year_or_designation)
       VALUES (?, 'Delhi University', 'teacher', 'Physics Department', 'Associate Professor')`,
      [teacherUser.id]
    );

    // 5. Create Room Owner User
    const [ownerResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, phone, password_hash, is_active, is_verified)
       VALUES (?, ?, 'room_owner', '9123456789', ?, 1, 1)`,
      ['Gopal Krishna Residency', `gopal_${timestamp}@example.com`, passwordHash]
    );
    ownerUser = {
      id: ownerResult.insertId,
      email: `gopal_${timestamp}@example.com`,
      role: 'room_owner',
      full_name: 'Gopal Krishna Residency'
    };
    createdUserIds.push(ownerUser.id);
    ownerToken = generateTestToken(ownerUser);

    // Create owner profile
    await pool.execute(
      `INSERT INTO owner_profiles (user_id, business_name, alternate_phone, address)
       VALUES (?, 'Krishna Housing Estates', '9123499999', '45 MG Road, Bengaluru')`,
      [ownerUser.id]
    );
  });

  suite.after(async () => {
    // Teardown created profiles and test users
    for (const uid of createdUserIds) {
      await pool.execute('DELETE FROM student_teacher_profiles WHERE user_id = ?', [uid]).catch(() => {});
      await pool.execute('DELETE FROM owner_profiles WHERE user_id = ?', [uid]).catch(() => {});
      await pool.execute('DELETE FROM users WHERE id = ?', [uid]).catch(() => {});
    }
    await closePool();
  });

  // ===========================================================================
  // SECTION 1: Validator Unit Tests
  // ===========================================================================

  await suite.test('1.1 validateAdminUserQuery accepts valid parameters and applies defaults', () => {
    const valid = validateAdminUserQuery({
      page: '2',
      limit: '50',
      role: 'student',
      status: 'active',
      search: '  Aarav Sharma  '
    });
    assert.equal(valid.isValid, true);
    assert.equal(valid.sanitized.page, 2);
    assert.equal(valid.sanitized.limit, 50);
    assert.equal(valid.sanitized.role, 'student');
    assert.equal(valid.sanitized.status, 'active');
    assert.equal(valid.sanitized.search, 'Aarav Sharma');
  });

  await suite.test('1.2 validateAdminUserQuery rejects invalid role and status values', () => {
    const invalidRole = validateAdminUserQuery({ role: 'superhero' });
    assert.equal(invalidRole.isValid, false);
    assert.ok(invalidRole.errors[0].includes('Invalid role filter'));

    const invalidStatus = validateAdminUserQuery({ status: 'banned' });
    assert.equal(invalidStatus.isValid, false);
    assert.ok(invalidStatus.errors[0].includes('Invalid status filter'));
  });

  await suite.test('1.3 validateAdminUserIdParam validates positive integers and rejects malformed IDs', () => {
    assert.equal(validateAdminUserIdParam({ id: '42' }).isValid, true);
    assert.equal(validateAdminUserIdParam({ id: '0' }).isValid, false);
    assert.equal(validateAdminUserIdParam({ id: '-5' }).isValid, false);
    assert.equal(validateAdminUserIdParam({ id: 'abc' }).isValid, false);
  });

  await suite.test('1.4 validateAdminUserStatusUpdate accepts valid boolean flags and rejects invalid values', () => {
    assert.equal(validateAdminUserStatusUpdate({ isActive: true }).isValid, true);
    assert.equal(validateAdminUserStatusUpdate({ isActive: false }).isValid, true);
    assert.equal(validateAdminUserStatusUpdate({ is_active: true }).isValid, true);
    assert.equal(validateAdminUserStatusUpdate({ is_active: false }).isValid, true);
    assert.equal(validateAdminUserStatusUpdate({ isActive: 'yes' }).isValid, false);
    assert.equal(validateAdminUserStatusUpdate({}).isValid, false);
  });

  // ===========================================================================
  // SECTION 2: RBAC & Access Control
  // ===========================================================================

  await suite.test('2.1 Unauthenticated requests to /api/admin/users are rejected with 401', async () => {
    const res = await request(app).get('/api/admin/users');
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  await suite.test('2.2 Student token to /api/admin/users is rejected with 403 Forbidden', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  await suite.test('2.3 Teacher token to /api/admin/users is rejected with 403 Forbidden', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${teacherToken}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  await suite.test('2.4 Room owner token to /api/admin/users is rejected with 403 Forbidden', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  await suite.test('2.5 Admin token to /api/admin/users is granted access with 200 OK', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
  });

  // ===========================================================================
  // SECTION 3: Admin User Listing & Summary Stats
  // ===========================================================================

  await suite.test('3.1 GET /api/admin/users returns user list, pagination, and platform summary', async () => {
    const res = await request(app)
      .get('/api/admin/users?limit=10')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.pagination);
    assert.equal(res.body.pagination.limit, 10);
    assert.ok(res.body.pagination.total >= 5);

    // Verify summary statistics
    assert.ok(res.body.summary);
    assert.ok(res.body.summary.totalUsers >= 5);
    assert.ok(res.body.summary.students >= 1);
    assert.ok(res.body.summary.teachers >= 1);
    assert.ok(res.body.summary.roomOwners >= 1);
    assert.ok(res.body.summary.admins >= 2);
    assert.ok(res.body.summary.activeAccounts >= 5);
  });

  await suite.test('3.2 GET /api/admin/users/stats returns accurate user metrics matching platform state', async () => {
    const res = await request(app)
      .get('/api/admin/users/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.totalUsers >= 5);
    assert.ok(res.body.data.students >= 1);
    assert.ok(res.body.data.teachers >= 1);
    assert.ok(res.body.data.roomOwners >= 1);
    assert.ok(res.body.data.admins >= 2);
    assert.ok(res.body.data.activeAccounts >= 5);
  });

  // ===========================================================================
  // SECTION 4: Filtering & Search Capabilities
  // ===========================================================================

  await suite.test('4.1 Filter users by role=student', async () => {
    const res = await request(app)
      .get('/api/admin/users?role=student')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.ok(res.body.data.length >= 1);
    for (const u of res.body.data) {
      assert.equal(u.role, 'student');
    }
  });

  await suite.test('4.2 Filter users by role=room_owner', async () => {
    const res = await request(app)
      .get('/api/admin/users?role=room_owner')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.ok(res.body.data.length >= 1);
    for (const u of res.body.data) {
      assert.equal(u.role, 'room_owner');
    }
  });

  await suite.test('4.3 Filter users by status=active', async () => {
    const res = await request(app)
      .get('/api/admin/users?status=active')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.ok(res.body.data.length >= 5);
    for (const u of res.body.data) {
      assert.equal(u.isActive, true);
    }
  });

  await suite.test('4.4 Search users by name finds target record', async () => {
    const res = await request(app)
      .get('/api/admin/users?search=Siddharth')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.ok(res.body.data.length >= 1);
    const found = res.body.data.find(u => u.id === studentUser.id);
    assert.ok(found);
    assert.equal(found.fullName, 'Siddharth Verma');
  });

  await suite.test('4.5 Search users by email finds target record', async () => {
    const res = await request(app)
      .get(`/api/admin/users?search=${teacherUser.email}`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].id, teacherUser.id);
    assert.equal(res.body.data[0].role, 'teacher');
  });

  // ===========================================================================
  // SECTION 5: User Details & Sensitive Data Protection
  // ===========================================================================

  await suite.test('5.1 GET /api/admin/users/:id returns complete profile details and activity counts', async () => {
    const res = await request(app)
      .get(`/api/admin/users/${ownerUser.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const u = res.body.data;
    assert.equal(u.id, ownerUser.id);
    assert.equal(u.email, ownerUser.email);
    assert.equal(u.role, 'room_owner');
    assert.equal(u.profile.businessName, 'Krishna Housing Estates');
    assert.equal(u.profile.alternatePhone, '9123499999');
    assert.ok(u.counts !== undefined);
    assert.equal(typeof u.counts.propertiesListed, 'number');
    assert.equal(typeof u.counts.reviewsSubmitted, 'number');
    assert.equal(typeof u.counts.enquiriesSent, 'number');
  });

  await suite.test('5.2 SENSITIVE DATA PROTECTION: password_hash and auth tokens are NEVER returned', async () => {
    const res = await request(app)
      .get(`/api/admin/users/${studentUser.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    const u = res.body.data;

    // Strict assertions: password_hash, password, token must not exist anywhere
    assert.equal(u.password_hash, undefined, 'password_hash must be redacted');
    assert.equal(u.password, undefined, 'password must not exist');
    assert.equal(u.token, undefined, 'token must not exist');
    assert.equal(u.jwt, undefined, 'jwt must not exist');
    assert.ok(!JSON.stringify(res.body).includes('TestPass123!'), 'Plain password must not leak');
  });

  await suite.test('5.3 GET /api/admin/users/:id returns 404 for non-existent user ID', async () => {
    const res = await request(app)
      .get('/api/admin/users/99999999')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'UserNotFound');
  });

  // ===========================================================================
  // SECTION 6: Account Status Updates & Business Rule Safeguards
  // ===========================================================================

  await suite.test('6.1 Admin can deactivate a user account via PATCH /api/admin/users/:id/status', async () => {
    const res = await request(app)
      .patch(`/api/admin/users/${studentUser.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.currentStatus, false);
    assert.equal(res.body.data.previousStatus, true);

    // Verify in database
    const [rows] = await pool.execute('SELECT is_active FROM users WHERE id = ?', [studentUser.id]);
    assert.equal(Boolean(rows[0].is_active), false);
  });

  await suite.test('6.2 Deactivated user is blocked from logging in (403 AccountDeactivated)', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: studentUser.email,
        password: testPassword
      });

    assert.equal(loginRes.status, 403);
    assert.equal(loginRes.body.success, false);
    assert.equal(loginRes.body.error, 'AccountDeactivated');
    assert.ok(loginRes.body.message.includes('deactivated'));
  });

  await suite.test('6.3 Admin can reactivate the user account via PATCH /api/admin/users/:id/status', async () => {
    const res = await request(app)
      .patch(`/api/admin/users/${studentUser.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.currentStatus, true);

    // Verify in database
    const [rows] = await pool.execute('SELECT is_active FROM users WHERE id = ?', [studentUser.id]);
    assert.equal(Boolean(rows[0].is_active), true);

    // Verify user can now log in successfully
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: studentUser.email,
        password: testPassword
      });

    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.success, true);
    assert.ok(loginRes.body.data.token);
  });

  await suite.test('6.4 ADMIN SAFEGUARD: Administrator is PREVENTED from deactivating their own account (403 Forbidden)', async () => {
    const selfDeactivateRes = await request(app)
      .patch(`/api/admin/users/${adminUser.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    assert.equal(selfDeactivateRes.status, 403);
    assert.equal(selfDeactivateRes.body.success, false);
    assert.equal(selfDeactivateRes.body.error, 'Forbidden');
    assert.ok(selfDeactivateRes.body.message.includes('not permitted to deactivate their own account'));

    // Verify admin is still active in database
    const [adminRows] = await pool.execute('SELECT is_active FROM users WHERE id = ?', [adminUser.id]);
    assert.equal(Boolean(adminRows[0].is_active), true);
  });

  await suite.test('6.5 Admin can deactivate another admin account with appropriate privileges', async () => {
    // Admin 1 deactivates Admin 2
    const res = await request(app)
      .patch(`/api/admin/users/${secondAdminUser.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.currentStatus, false);

    // Reactivate Admin 2 for clean state
    await request(app)
      .patch(`/api/admin/users/${secondAdminUser.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true });
  });

  await suite.test('6.6 PATCH /api/admin/users/:id/status returns 404 for non-existent user', async () => {
    const res = await request(app)
      .patch('/api/admin/users/99999999/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'UserNotFound');
  });
});
