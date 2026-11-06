const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { JWT_SECRET, COOKIE_NAME } = require('../src/config/jwt');
const { closePool } = require('../src/config/db');
const userService = require('../src/services/userService');
const {
  validateRegisterInput,
  validateLoginInput,
  validateProfileUpdateInput
} = require('../src/validators/authValidators');

test('Authentication & Role-Based Access Control Suite', async (suite) => {
  suite.after(async () => {
    await closePool();
  });

  // =========================================================================
  // 1. Password Hashing Tests
  // =========================================================================
  await suite.test('Password hashing and comparison with bcrypt', async () => {
    const plainPassword = 'MySecretPassword123!';
    const hash = await bcrypt.hash(plainPassword, 10);

    assert.notEqual(hash, plainPassword, 'Hash should not be equal to plain text');
    assert.ok(hash.startsWith('$2'), 'Hash should be valid bcrypt formatted string');

    const isValid = await bcrypt.compare(plainPassword, hash);
    assert.equal(isValid, true, 'bcrypt.compare should return true for valid password');

    const isInvalid = await bcrypt.compare('WrongPassword456', hash);
    assert.equal(isInvalid, false, 'bcrypt.compare should return false for incorrect password');
  });

  // =========================================================================
  // 2. Input Validation Tests
  // =========================================================================
  await suite.test('Rejects public registration with admin role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Malicious User',
        email: 'malicious@test.com',
        password: 'Password123',
        confirm_password: 'Password123',
        role: 'admin'
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /admin/i);
  });

  await suite.test('Rejects registration with invalid email, short password, or mismatched password', async () => {
    const invalidInputs = [
      {
        data: { full_name: 'Test User', email: 'not-an-email', password: '123', role: 'student' },
        expectedError: /valid email/i
      },
      {
        data: { full_name: 'Test User', email: 'valid@test.com', password: '123', role: 'student' },
        expectedError: /at least 6 characters/i
      },
      {
        data: { full_name: 'Test User', email: 'valid@test.com', password: 'Password123', confirm_password: 'MismatchPassword', role: 'student' },
        expectedError: /do not match/i
      }
    ];

    for (const item of invalidInputs) {
      const res = await request(app).post('/api/auth/register').send(item.data);
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, item.expectedError);
    }
  });

  await suite.test('Rejects profile update attempting to modify role or account status', async () => {
    const resRole = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${jwt.sign({ id: 1, email: 'user@test.com', role: 'student' }, JWT_SECRET)}`)
      .send({ role: 'admin' });

    assert.equal(resRole.status, 400);
    assert.equal(resRole.body.success, false);
    assert.match(resRole.body.message, /cannot change your account role/i);

    const resStatus = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${jwt.sign({ id: 1, email: 'user@test.com', role: 'student' }, JWT_SECRET)}`)
      .send({ is_verified: true });

    assert.equal(resStatus.status, 400);
    assert.equal(resStatus.body.success, false);
    assert.match(resStatus.body.message, /cannot modify account verification/i);
  });

  // =========================================================================
  // 3. Unauthenticated & Invalid Token Tests
  // =========================================================================
  await suite.test('GET /api/auth/me returns 401 when no token is provided', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'Unauthorized');
  });

  await suite.test('GET /api/auth/me returns 401 when invalid token is provided', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid-token-signature-123');

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'InvalidToken');
  });

  // =========================================================================
  // 4. Role-Based Access Control (RBAC) Tests
  // =========================================================================
  await suite.test('RBAC: Non-admin roles (student, teacher, room_owner) are blocked from admin route', async () => {
    const testRoles = ['student', 'teacher', 'room_owner'];

    for (const role of testRoles) {
      const token = jwt.sign({ id: 99, email: `${role}@test.com`, role }, JWT_SECRET);
      const res = await request(app)
        .get('/api/users/admin-access')
        .set('Authorization', `Bearer ${token}`);

      assert.equal(res.status, 403, `Role ${role} should receive 403 Forbidden`);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /insufficient permissions/i);
    }
  });

  await suite.test('RBAC: Admin role is authorized on admin route', async () => {
    const adminToken = jwt.sign({ id: 1, email: 'admin@nivasahub.local', role: 'admin' }, JWT_SECRET);
    const res = await request(app)
      .get('/api/users/admin-access')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.adminUser.role, 'admin');
  });

  // =========================================================================
  // 5. Logout Test
  // =========================================================================
  await suite.test('POST /api/auth/logout clears cookie and returns 200', async () => {
    const res = await request(app).post('/api/auth/logout');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.message, 'Logged out successfully');

    // Confirm Set-Cookie clears the token
    const cookies = res.headers['set-cookie'];
    assert.ok(cookies, 'Set-Cookie header should be present on logout');
    const cookieStr = cookies.join('; ');
    assert.ok(cookieStr.includes(COOKIE_NAME), 'Should target nivasa_token cookie');
  });

  // =========================================================================
  // 6. Mocked Service Registration & Login Integration Tests
  // =========================================================================
  await suite.test('Full Registration Flow with mocked DB service', async () => {
    // Preserve original service methods
    const originalCreateUser = userService.createUser;
    const originalCreateStudent = userService.createStudentTeacherProfile;
    const originalGetUserProfile = userService.getUserProfile;

    try {
      userService.createUser = async () => 101;
      userService.createStudentTeacherProfile = async () => 1;
      userService.getUserProfile = async () => ({
        id: 101,
        fullName: 'Jane Student',
        email: 'jane@college.edu',
        role: 'student',
        isActive: true,
        isVerified: false,
        profile: {
          profileType: 'academic',
          collegeName: 'Delhi University',
          department: 'Computer Science'
        }
      });

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          full_name: 'Jane Student',
          email: 'jane@college.edu',
          password: 'Password123',
          confirm_password: 'Password123',
          role: 'student',
          college_name: 'Delhi University',
          department: 'Computer Science'
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.email, 'jane@college.edu');
      assert.equal(res.body.data.user.role, 'student');
      assert.equal(res.body.data.user.password_hash, undefined, 'password_hash must never be exposed');

      // Check cookie was set
      const cookies = res.headers['set-cookie'];
      assert.ok(cookies, 'HTTP-only cookie should be returned');
      assert.ok(cookies.some(c => c.includes(COOKIE_NAME)), 'Cookie should have name nivasa_token');
    } finally {
      userService.createUser = originalCreateUser;
      userService.createStudentTeacherProfile = originalCreateStudent;
      userService.getUserProfile = originalGetUserProfile;
    }
  });

  await suite.test('Duplicate email registration returns 409', async () => {
    const originalCreateUser = userService.createUser;

    try {
      userService.createUser = async () => {
        const err = new Error('Duplicate entry');
        err.statusCode = 409;
        err.code = 'DUPLICATE_EMAIL';
        throw err;
      };

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          full_name: 'Existing User',
          email: 'exists@college.edu',
          password: 'Password123',
          confirm_password: 'Password123',
          role: 'student'
        });

      assert.equal(res.status, 409);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error, 'DuplicateEmailError');
    } finally {
      userService.createUser = originalCreateUser;
    }
  });

  await suite.test('Login with correct credentials succeeds and issues cookie', async () => {
    const originalFindUser = userService.findUserByEmail;
    const originalGetUserProfile = userService.getUserProfile;

    try {
      const hashedPassword = await bcrypt.hash('CorrectPassword123', 10);
      userService.findUserByEmail = async (email) => {
        if (email === 'valid@user.com') {
          return {
            id: 202,
            full_name: 'Valid User',
            email: 'valid@user.com',
            password_hash: hashedPassword,
            role: 'teacher',
            is_active: 1
          };
        }
        return null;
      };

      userService.getUserProfile = async () => ({
        id: 202,
        fullName: 'Valid User',
        email: 'valid@user.com',
        role: 'teacher',
        isActive: true,
        isVerified: false,
        profile: { profileType: 'academic' }
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'valid@user.com',
          password: 'CorrectPassword123'
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.role, 'teacher');
      assert.equal(res.body.data.user.password_hash, undefined);

      const cookies = res.headers['set-cookie'];
      assert.ok(cookies, 'HTTP-only cookie should be returned');
      assert.ok(cookies.some(c => c.includes(COOKIE_NAME)));
    } finally {
      userService.findUserByEmail = originalFindUser;
      userService.getUserProfile = originalGetUserProfile;
    }
  });

  await suite.test('Login with incorrect password returns generic 401 error', async () => {
    const originalFindUser = userService.findUserByEmail;

    try {
      const hashedPassword = await bcrypt.hash('CorrectPassword123', 10);
      userService.findUserByEmail = async () => ({
        id: 303,
        full_name: 'User',
        email: 'test@user.com',
        password_hash: hashedPassword,
        role: 'student',
        is_active: 1
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@user.com',
          password: 'WrongPassword999'
        });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error, 'InvalidCredentials');
      assert.equal(res.body.message, 'Invalid email or password.');
    } finally {
      userService.findUserByEmail = originalFindUser;
    }
  });

  await suite.test('Login with non-existent email returns generic 401 without user enumeration', async () => {
    const originalFindUser = userService.findUserByEmail;

    try {
      userService.findUserByEmail = async () => null;

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nobody@user.com',
          password: 'SomePassword'
        });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error, 'InvalidCredentials');
      assert.equal(res.body.message, 'Invalid email or password.');
    } finally {
      userService.findUserByEmail = originalFindUser;
    }
  });

  await suite.test('GET /api/auth/me returns authenticated user profile via cookie', async () => {
    const originalGetUserProfile = userService.getUserProfile;

    try {
      userService.getUserProfile = async (id) => ({
        id,
        fullName: 'Cookie User',
        email: 'cookie@user.com',
        role: 'room_owner',
        isActive: true,
        isVerified: false,
        profile: {
          profileType: 'owner',
          businessName: 'Comfort Living Stays'
        }
      });

      const token = jwt.sign({ id: 404, email: 'cookie@user.com', role: 'room_owner' }, JWT_SECRET);

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${COOKIE_NAME}=${token}`]);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.id, 404);
      assert.equal(res.body.data.user.role, 'room_owner');
    } finally {
      userService.getUserProfile = originalGetUserProfile;
    }
  });

  await suite.test('PUT /api/users/profile updates permitted fields', async () => {
    const originalUpdateUserProfile = userService.updateUserProfile;

    try {
      userService.updateUserProfile = async (id, data) => ({
        id,
        fullName: data.full_name || 'Original Name',
        email: 'user@test.com',
        phone: data.phone || '9876543210',
        role: 'student',
        profile: {
          department: data.department || 'Physics'
        }
      });

      const token = jwt.sign({ id: 505, email: 'user@test.com', role: 'student' }, JWT_SECRET);

      const res = await request(app)
        .put('/api/users/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({
          full_name: 'Updated Name',
          department: 'Mathematics'
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.profile.fullName, 'Updated Name');
    } finally {
      userService.updateUserProfile = originalUpdateUserProfile;
    }
  });
});
