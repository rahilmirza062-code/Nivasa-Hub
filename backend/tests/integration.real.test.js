const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { COOKIE_NAME } = require('../src/config/jwt');

test('Real MySQL Database Integration Test Suite (No Mocks)', async (suite) => {
  const createdTestUserIds = [];
  const runId = Date.now();

  suite.after(async () => {
    // Safely cleanup only the test records created in this test run
    if (createdTestUserIds.length > 0) {
      try {
        const placeholders = createdTestUserIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM users WHERE id IN (${placeholders})`, createdTestUserIds);
        console.log(`[Test Cleanup] Safely deleted ${createdTestUserIds.length} test records: [${createdTestUserIds.join(', ')}]`);
      } catch (cleanupErr) {
        console.error('[Test Cleanup Error]', cleanupErr.message);
      }
    }
    await closePool();
  });

  // ---------------------------------------------------------------------------
  // Check 1: Health endpoint & real database connectivity
  // ---------------------------------------------------------------------------
  await suite.test('1. Health check verifies real MySQL connectivity', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database.connected, true);
  });

  // ---------------------------------------------------------------------------
  // Check 2: Real Student/Teacher registration & MySQL persistence
  // ---------------------------------------------------------------------------
  const studentEmail = `real_student_${runId}@nivasa.test`;
  const studentPassword = 'ValidPassword123!';
  let studentCookie = null;
  let studentUserId = null;

  await suite.test('2. Real Student/Teacher registration persists to MySQL users and student_teacher_profiles', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Integration Test Student',
        email: studentEmail,
        phone: '9876543210',
        password: studentPassword,
        confirm_password: studentPassword,
        role: 'student',
        college_name: 'Apex Institute of Technology',
        department: 'Information Science',
        academic_year_or_designation: '3rd Year'
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.user.id, 'User ID should be returned');
    assert.equal(res.body.data.user.email, studentEmail);
    assert.equal(res.body.data.user.role, 'student');
    assert.equal(res.body.data.user.profile.collegeName, 'Apex Institute of Technology');

    studentUserId = res.body.data.user.id;
    createdTestUserIds.push(studentUserId);

    // Verify Set-Cookie header
    const cookies = res.headers['set-cookie'];
    assert.ok(cookies, 'Set-Cookie header must be present');
    assert.ok(cookies.some(c => c.includes(COOKIE_NAME)), `Cookie should contain ${COOKIE_NAME}`);
    studentCookie = cookies.find(c => c.includes(COOKIE_NAME));

    // Verify actual rows in MySQL tables
    const [userRows] = await pool.execute('SELECT id, full_name, email, role, password_hash FROM users WHERE id = ?', [studentUserId]);
    assert.equal(userRows.length, 1, 'User record must exist in users table');
    assert.notEqual(userRows[0].password_hash, studentPassword, 'Password must be hashed in DB');

    const [profileRows] = await pool.execute('SELECT user_id, user_type, college_name_input, department FROM student_teacher_profiles WHERE user_id = ?', [studentUserId]);
    assert.equal(profileRows.length, 1, 'Profile record must exist in student_teacher_profiles');
    assert.equal(profileRows[0].college_name_input, 'Apex Institute of Technology');
  });

  // ---------------------------------------------------------------------------
  // Check 3: Real Room Owner registration & MySQL persistence
  // ---------------------------------------------------------------------------
  const ownerEmail = `real_owner_${runId}@nivasa.test`;
  const ownerPassword = 'OwnerPassword456!';
  let ownerCookie = null;
  let ownerUserId = null;

  await suite.test('3. Real Room Owner registration persists to MySQL users and owner_profiles', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Integration Test Host',
        email: ownerEmail,
        phone: '9811223344',
        password: ownerPassword,
        confirm_password: ownerPassword,
        role: 'room_owner',
        business_name: 'Green View Accommodations',
        alternate_phone: '9822334455'
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, 'room_owner');
    assert.equal(res.body.data.user.profile.businessName, 'Green View Accommodations');

    ownerUserId = res.body.data.user.id;
    createdTestUserIds.push(ownerUserId);

    const cookies = res.headers['set-cookie'];
    assert.ok(cookies, 'Set-Cookie header must be present');
    ownerCookie = cookies.find(c => c.includes(COOKIE_NAME));

    // Verify row in MySQL owner_profiles table
    const [ownerProfileRows] = await pool.execute('SELECT user_id, business_name, alternate_phone FROM owner_profiles WHERE user_id = ?', [ownerUserId]);
    assert.equal(ownerProfileRows.length, 1, 'Record must exist in owner_profiles table');
    assert.equal(ownerProfileRows[0].business_name, 'Green View Accommodations');
  });

  // ---------------------------------------------------------------------------
  // Check 4: Duplicate email registration returns 409
  // ---------------------------------------------------------------------------
  await suite.test('4. Duplicate email registration returns 409 and clear error', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Duplicate Student Attempt',
        email: studentEmail,
        password: 'Password123!',
        confirm_password: 'Password123!',
        role: 'student'
      });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'DuplicateEmailError');
    assert.ok(res.body.message.includes('already exists'));
    assert.ok(Array.isArray(res.body.errors), 'Errors array must be returned');
    assert.ok(res.body.errors.length > 0);
  });

  // ---------------------------------------------------------------------------
  // Check 5: Login with correct credentials
  // ---------------------------------------------------------------------------
  await suite.test('5. Login with correct credentials returns 200, user data, and HTTP-only cookie', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: studentEmail,
        password: studentPassword
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, studentEmail);
    assert.ok(res.body.data.token, 'Token should be present in data');

    const cookies = res.headers['set-cookie'];
    assert.ok(cookies, 'Set-Cookie must be set on login');
    assert.ok(cookies.some(c => c.includes(COOKIE_NAME)));
  });

  // ---------------------------------------------------------------------------
  // Check 6: Login with incorrect credentials returns generic 401
  // ---------------------------------------------------------------------------
  await suite.test('6. Login with incorrect password returns generic 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: studentEmail,
        password: 'WrongPassword999!'
      });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'InvalidCredentials');
    assert.match(res.body.message, /invalid email or password/i);
  });

  // ---------------------------------------------------------------------------
  // Check 7: Session restoration via HTTP-only cookie (GET /api/auth/me)
  // ---------------------------------------------------------------------------
  await suite.test('7. Session restoration restores authenticated user via cookie', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', studentCookie);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.id, studentUserId);
    assert.equal(res.body.data.user.email, studentEmail);
    assert.equal(res.body.data.user.role, 'student');
  });

  // ---------------------------------------------------------------------------
  // Check 8: Logout clears cookie and invalidates session
  // ---------------------------------------------------------------------------
  await suite.test('8. Logout clears the authentication cookie', async () => {
    const logoutRes = await request(app).post('/api/auth/logout');
    assert.equal(logoutRes.status, 200);
    assert.equal(logoutRes.body.success, true);

    const cookies = logoutRes.headers['set-cookie'];
    assert.ok(cookies);
    const cookieStr = cookies.join('; ');
    assert.ok(cookieStr.includes(COOKIE_NAME));
    assert.ok(cookieStr.includes('Expires=Thu, 01 Jan 1970') || cookieStr.includes('Max-Age=0'));
  });

  // ---------------------------------------------------------------------------
  // Check 9: Protected route access without authentication
  // ---------------------------------------------------------------------------
  await suite.test('9. Protected route GET /api/users/profile rejects unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/users/profile');
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'Unauthorized');
  });

  // ---------------------------------------------------------------------------
  // Check 10: Role-based authorization
  // ---------------------------------------------------------------------------
  await suite.test('10. Student role cannot access admin-only endpoint (403 Forbidden)', async () => {
    const res = await request(app)
      .get('/api/users/admin-access')
      .set('Cookie', studentCookie);

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'Forbidden');
    assert.match(res.body.message, /insufficient permissions/i);
  });

  // ---------------------------------------------------------------------------
  // Check 11: Real MySQL persistence confirmation
  // ---------------------------------------------------------------------------
  await suite.test('11. Direct SQL check confirms both student and owner exist in MySQL', async () => {
    const [rows] = await pool.query(
      'SELECT id, email, role FROM users WHERE id IN (?, ?)',
      [studentUserId, ownerUserId]
    );
    assert.equal(rows.length, 2, 'Both registered users must exist simultaneously in MySQL');
    const roles = rows.map(r => r.role).sort();
    assert.deepEqual(roles, ['room_owner', 'student']);
  });
});
