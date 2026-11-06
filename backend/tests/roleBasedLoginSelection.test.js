const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { COOKIE_NAME } = require('../src/config/jwt');

/**
 * Role-Based Login Selection UI & Authentication Contract Tests
 */
test('Role-Based Login Selection & Security Guard Suite', async (suite) => {
  const createdUserIds = [];

  // Client-side role selection definition matching frontend/src/pages/LoginPage.jsx
  const ROLE_CONFIG = {
    student_teacher: {
      label: 'Student / Teacher',
      allowedRoles: ['student', 'teacher'],
      targetDashboard: 'dashboard',
      mismatchMessage: (actualRole) =>
        `Role Mismatch: This account is registered as a ${actualRole === 'room_owner' ? 'Room Owner' : actualRole === 'admin' ? 'Platform Administrator' : actualRole}. Please switch to the ${actualRole === 'room_owner' ? 'Room Owner' : 'Platform Admin'} tab above to sign in.`
    },
    room_owner: {
      label: 'Room Owner',
      allowedRoles: ['room_owner'],
      targetDashboard: 'dashboard',
      mismatchMessage: (actualRole) =>
        `Role Mismatch: This account is registered as a ${actualRole === 'admin' ? 'Platform Administrator' : 'Student / Faculty member'}. Please switch to the ${actualRole === 'admin' ? 'Platform Admin' : 'Student / Teacher'} tab above to sign in.`
    },
    admin: {
      label: 'Platform Admin',
      allowedRoles: ['admin'],
      targetDashboard: 'admin-dashboard',
      mismatchMessage: (_actualRole) =>
        'Access Denied: This account does not possess Platform Administrator governance privileges.'
    }
  };

  function simulatePortalLogin(selectedPortal, user) {
    const config = ROLE_CONFIG[selectedPortal];
    assert.ok(config, `Selected portal ${selectedPortal} must be defined`);

    if (!config.allowedRoles.includes(user.role)) {
      return {
        allowed: false,
        errorMessage: config.mismatchMessage(user.role),
        dashboard: null
      };
    }
    return {
      allowed: true,
      errorMessage: null,
      dashboard: config.targetDashboard
    };
  }

  // Real test user fixtures in MySQL
  let studentUser, teacherUser, ownerUser, adminUser;
  const testPassword = 'Password123!';

  suite.before(async () => {
    const passwordHash = await bcrypt.hash(testPassword, 8);
    const timestamp = Date.now();

    // 1. Student in real DB
    const [sResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'student', ?, 1, 1)`,
      ['Portal Student', `portal_student_${timestamp}@test.com`, passwordHash]
    );
    studentUser = { id: sResult.insertId, email: `portal_student_${timestamp}@test.com`, role: 'student' };
    createdUserIds.push(studentUser.id);

    // 2. Teacher in real DB
    const [tResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'teacher', ?, 1, 1)`,
      ['Portal Teacher', `portal_teacher_${timestamp}@test.com`, passwordHash]
    );
    teacherUser = { id: tResult.insertId, email: `portal_teacher_${timestamp}@test.com`, role: 'teacher' };
    createdUserIds.push(teacherUser.id);

    // 3. Room Owner in real DB
    const [oResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'room_owner', ?, 1, 1)`,
      ['Portal Owner', `portal_owner_${timestamp}@test.com`, passwordHash]
    );
    ownerUser = { id: oResult.insertId, email: `portal_owner_${timestamp}@test.com`, role: 'room_owner' };
    createdUserIds.push(ownerUser.id);

    // 4. Admin in real DB
    const [aResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'admin', ?, 1, 1)`,
      ['Portal Admin', `portal_admin_${timestamp}@test.com`, passwordHash]
    );
    adminUser = { id: aResult.insertId, email: `portal_admin_${timestamp}@test.com`, role: 'admin' };
    createdUserIds.push(adminUser.id);
  });

  suite.after(async () => {
    for (const uid of createdUserIds) {
      await pool.execute('DELETE FROM users WHERE id = ?', [uid]).catch(() => {});
    }
    await closePool();
  });

  // ===========================================================================
  // SECTION 1: Role Matrix Unit Validation
  // ===========================================================================

  await suite.test('1. Role Matrix Validation: Student / Teacher Portal', () => {
    // Student matches
    const studentRes = simulatePortalLogin('student_teacher', { role: 'student' });
    assert.equal(studentRes.allowed, true);
    assert.equal(studentRes.dashboard, 'dashboard');

    // Teacher matches
    const teacherRes = simulatePortalLogin('student_teacher', { role: 'teacher' });
    assert.equal(teacherRes.allowed, true);
    assert.equal(teacherRes.dashboard, 'dashboard');

    // Room Owner rejected
    const ownerRes = simulatePortalLogin('student_teacher', { role: 'room_owner' });
    assert.equal(ownerRes.allowed, false);
    assert.match(ownerRes.errorMessage, /Role Mismatch.*Room Owner/i);

    // Admin rejected
    const adminRes = simulatePortalLogin('student_teacher', { role: 'admin' });
    assert.equal(adminRes.allowed, false);
    assert.match(adminRes.errorMessage, /Role Mismatch.*Platform Administrator/i);
  });

  await suite.test('2. Role Matrix Validation: Room Owner Portal', () => {
    // Room Owner matches
    const ownerRes = simulatePortalLogin('room_owner', { role: 'room_owner' });
    assert.equal(ownerRes.allowed, true);
    assert.equal(ownerRes.dashboard, 'dashboard');

    // Student rejected
    const studentRes = simulatePortalLogin('room_owner', { role: 'student' });
    assert.equal(studentRes.allowed, false);
    assert.match(studentRes.errorMessage, /Role Mismatch.*Student \/ Faculty/i);

    // Teacher rejected
    const teacherRes = simulatePortalLogin('room_owner', { role: 'teacher' });
    assert.equal(teacherRes.allowed, false);
    assert.match(teacherRes.errorMessage, /Role Mismatch.*Student \/ Faculty/i);

    // Admin rejected
    const adminRes = simulatePortalLogin('room_owner', { role: 'admin' });
    assert.equal(adminRes.allowed, false);
    assert.match(adminRes.errorMessage, /Role Mismatch.*Platform Administrator/i);
  });

  await suite.test('3. Role Matrix Validation: Platform Admin Portal', () => {
    // Admin matches
    const adminRes = simulatePortalLogin('admin', { role: 'admin' });
    assert.equal(adminRes.allowed, true);
    assert.equal(adminRes.dashboard, 'admin-dashboard');

    // Student rejected
    const studentRes = simulatePortalLogin('admin', { role: 'student' });
    assert.equal(studentRes.allowed, false);
    assert.match(studentRes.errorMessage, /Access Denied/i);

    // Teacher rejected
    const teacherRes = simulatePortalLogin('admin', { role: 'teacher' });
    assert.equal(teacherRes.allowed, false);
    assert.match(teacherRes.errorMessage, /Access Denied/i);

    // Room Owner rejected
    const ownerRes = simulatePortalLogin('admin', { role: 'room_owner' });
    assert.equal(ownerRes.allowed, false);
    assert.match(ownerRes.errorMessage, /Access Denied/i);
  });

  // ===========================================================================
  // SECTION 2: Real Database Authentication with Role Tab Verification
  // ===========================================================================

  await suite.test('4. Real DB: Student logs in under Student / Teacher tab -> Allowed', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: studentUser.email, password: testPassword });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, 'student');

    const portalCheck = simulatePortalLogin('student_teacher', res.body.data.user);
    assert.equal(portalCheck.allowed, true);
    assert.equal(portalCheck.dashboard, 'dashboard');
  });

  await suite.test('5. Real DB: Teacher logs in under Student / Teacher tab -> Allowed', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: teacherUser.email, password: testPassword });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, 'teacher');

    const portalCheck = simulatePortalLogin('student_teacher', res.body.data.user);
    assert.equal(portalCheck.allowed, true);
    assert.equal(portalCheck.dashboard, 'dashboard');
  });

  await suite.test('6. Real DB: Room Owner logs in under Room Owner tab -> Allowed', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: ownerUser.email, password: testPassword });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, 'room_owner');

    const portalCheck = simulatePortalLogin('room_owner', res.body.data.user);
    assert.equal(portalCheck.allowed, true);
    assert.equal(portalCheck.dashboard, 'dashboard');
  });

  await suite.test('7. Real DB: Admin logs in under Platform Admin tab -> Allowed to admin dashboard', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: adminUser.email, password: testPassword });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, 'admin');

    const portalCheck = simulatePortalLogin('admin', res.body.data.user);
    assert.equal(portalCheck.allowed, true);
    assert.equal(portalCheck.dashboard, 'admin-dashboard');
  });

  await suite.test('8. Real DB Mismatch: Student attempts Room Owner tab -> Rejected with Role Mismatch', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: studentUser.email, password: testPassword });

    assert.equal(res.status, 200);
    const portalCheck = simulatePortalLogin('room_owner', res.body.data.user);
    assert.equal(portalCheck.allowed, false);
    assert.match(portalCheck.errorMessage, /Role Mismatch/i);
  });

  await suite.test('9. Real DB Mismatch: Student attempts Platform Admin tab -> Rejected with Access Denied', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: studentUser.email, password: testPassword });

    assert.equal(res.status, 200);
    const portalCheck = simulatePortalLogin('admin', res.body.data.user);
    assert.equal(portalCheck.allowed, false);
    assert.match(portalCheck.errorMessage, /Access Denied/i);
  });

  await suite.test('10. Real DB Mismatch: Room Owner attempts Student / Teacher tab -> Rejected with Role Mismatch', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: ownerUser.email, password: testPassword });

    assert.equal(res.status, 200);
    const portalCheck = simulatePortalLogin('student_teacher', res.body.data.user);
    assert.equal(portalCheck.allowed, false);
    assert.match(portalCheck.errorMessage, /Role Mismatch.*Room Owner/i);
  });

  await suite.test('11. Real DB Mismatch: Room Owner attempts Platform Admin tab -> Rejected with Access Denied', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: ownerUser.email, password: testPassword });

    assert.equal(res.status, 200);
    const portalCheck = simulatePortalLogin('admin', res.body.data.user);
    assert.equal(portalCheck.allowed, false);
    assert.match(portalCheck.errorMessage, /Access Denied/i);
  });

  await suite.test('12. Real DB Mismatch: Admin attempts Student / Teacher tab -> Rejected with Role Mismatch', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: adminUser.email, password: testPassword });

    assert.equal(res.status, 200);
    const portalCheck = simulatePortalLogin('student_teacher', res.body.data.user);
    assert.equal(portalCheck.allowed, false);
    assert.match(portalCheck.errorMessage, /Role Mismatch.*Platform Administrator/i);
  });

  await suite.test('13. Real DB Mismatch: Admin attempts Room Owner tab -> Rejected with Role Mismatch', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: adminUser.email, password: testPassword });

    assert.equal(res.status, 200);
    const portalCheck = simulatePortalLogin('room_owner', res.body.data.user);
    assert.equal(portalCheck.allowed, false);
    assert.match(portalCheck.errorMessage, /Role Mismatch.*Platform Administrator/i);
  });

  // ===========================================================================
  // SECTION 3: Security & Session Invalidation
  // ===========================================================================

  await suite.test('14. Security: Incorrect credentials fail at backend regardless of selected tab', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nonexistent@university.edu', password: 'WrongPassword123' });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, 'Invalid email or password.');
  });

  await suite.test('15. Security: Public registration forbids admin assignment', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Fake Admin',
        email: 'fakeadmin@test.com',
        password: 'Password123',
        confirm_password: 'Password123',
        role: 'admin'
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /admin/i);
  });

  await suite.test('16. Security: Session invalidation / logout clears HTTP-only cookie', async () => {
    const res = await request(app).post('/api/auth/logout');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const cookies = res.headers['set-cookie'];
    assert.ok(cookies);
    const cookie = cookies.find(c => c.startsWith(`${COOKIE_NAME}=`));
    assert.ok(cookie);
    assert.match(cookie, /Expires=/i);
  });
});
