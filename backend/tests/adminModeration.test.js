const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { JWT_SECRET } = require('../src/config/jwt');
const {
  validateAdminPropertyQuery,
  validateAdminStatusUpdate
} = require('../src/validators/adminValidators');

test('Admin Dashboard & Property Moderation Test Suite', async (suite) => {
  const createdUserIds = [];
  const createdPropertyIds = [];

  suite.after(async () => {
    // Clean up created property and user records safely
    if (createdPropertyIds.length > 0) {
      try {
        const pHolders = createdPropertyIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM properties WHERE id IN (${pHolders})`, createdPropertyIds);
      } catch (_) {}
    }
    if (createdUserIds.length > 0) {
      try {
        const uHolders = createdUserIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM users WHERE id IN (${uHolders})`, createdUserIds);
      } catch (_) {}
    }
    await closePool();
  });

  // ===========================================================================
  // SECTION 1: Unit Validation Tests
  // ===========================================================================
  await suite.test('Unit: validateAdminPropertyQuery validates status and pagination', async () => {
    // Default sanitized values
    const def = validateAdminPropertyQuery({});
    assert.equal(def.isValid, true);
    assert.equal(def.sanitized.page, 1);
    assert.equal(def.sanitized.limit, 20);
    assert.equal(def.sanitized.status, 'all');

    // Invalid status filter
    const invStatus = validateAdminPropertyQuery({ status: 'invalid_status' });
    assert.equal(invStatus.isValid, false);
    assert.match(invStatus.errors[0], /invalid status filter/i);

    // Limit capped at 50
    const highLimit = validateAdminPropertyQuery({ limit: 200 });
    assert.equal(highLimit.isValid, true);
    assert.equal(highLimit.sanitized.limit, 50);

    // Valid filters
    const valid = validateAdminPropertyQuery({ page: 2, limit: 15, status: 'pending', search: 'hostel' });
    assert.equal(valid.isValid, true);
    assert.equal(valid.sanitized.page, 2);
    assert.equal(valid.sanitized.limit, 15);
    assert.equal(valid.sanitized.status, 'pending');
    assert.equal(valid.sanitized.search, 'hostel');
  });

  await suite.test('Unit: validateAdminStatusUpdate validates status and optional reason', async () => {
    // Missing status
    const missing = validateAdminStatusUpdate({});
    assert.equal(missing.isValid, false);
    assert.match(missing.errors[0], /status is required/i);

    // Invalid status enum
    const invStatus = validateAdminStatusUpdate({ status: 'unknown' });
    assert.equal(invStatus.isValid, false);
    assert.match(invStatus.errors[0], /must be one of/i);

    // Valid approved
    const validApproved = validateAdminStatusUpdate({ status: 'approved' });
    assert.equal(validApproved.isValid, true);
    assert.equal(validApproved.sanitized.status, 'approved');

    // Valid rejected with reason
    const validRejected = validateAdminStatusUpdate({
      status: 'rejected',
      rejection_reason: 'Incomplete property documentation and missing rent breakdown.'
    });
    assert.equal(validRejected.isValid, true);
    assert.equal(validRejected.sanitized.status, 'rejected');
    assert.equal(validRejected.sanitized.rejection_reason, 'Incomplete property documentation and missing rent breakdown.');
  });

  // ===========================================================================
  // SECTION 2: Role-Based Access Control (RBAC) Security Tests
  // ===========================================================================
  await suite.test('RBAC: Unauthenticated requests to /api/admin/* return 401 Unauthorized', async () => {
    const resGet = await request(app).get('/api/admin/properties');
    assert.equal(resGet.status, 401);
    assert.equal(resGet.body.success, false);
    assert.equal(resGet.body.error, 'Unauthorized');

    const resPatch = await request(app)
      .patch('/api/admin/properties/1/status')
      .send({ status: 'approved' });
    assert.equal(resPatch.status, 401);
    assert.equal(resPatch.body.success, false);
    assert.equal(resPatch.body.error, 'Unauthorized');
  });

  await suite.test('RBAC: Non-admin roles (student, teacher, room_owner) return 403 Forbidden', async () => {
    const studentToken = jwt.sign({ id: 9101, email: 'stud@test.com', role: 'student' }, JWT_SECRET);
    const teacherToken = jwt.sign({ id: 9102, email: 'prof@test.com', role: 'teacher' }, JWT_SECRET);
    const ownerToken = jwt.sign({ id: 9103, email: 'landlord@test.com', role: 'room_owner' }, JWT_SECRET);

    for (const [roleName, token] of [
      ['Student', studentToken],
      ['Teacher', teacherToken],
      ['Room Owner', ownerToken]
    ]) {
      const resGet = await request(app)
        .get('/api/admin/properties')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(resGet.status, 403, `${roleName} must be forbidden from GET /api/admin/properties`);
      assert.equal(resGet.body.success, false);
      assert.equal(resGet.body.error, 'Forbidden');

      const resPatch = await request(app)
        .patch('/api/admin/properties/1/status')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'approved' });
      assert.equal(resPatch.status, 403, `${roleName} must be forbidden from PATCH /api/admin/properties/:id/status`);
      assert.equal(resPatch.body.success, false);
      assert.equal(resPatch.body.error, 'Forbidden');
    }
  });

  // ===========================================================================
  // SECTION 3: Real MySQL Database Integration Tests
  // ===========================================================================
  const runId = Date.now();
  let adminId = null;
  let adminToken = null;
  let ownerId = null;
  let ownerToken = null;
  let testPropertyId = null;

  await suite.test('Setup: Create real test admin and room owner accounts in MySQL', async () => {
    const hash = await bcrypt.hash('SecurePass123!', 10);

    // Create Admin User
    const [adminRes] = await pool.execute(
      'INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified) VALUES (?, ?, ?, ?, TRUE, TRUE)',
      ['Moderation Admin', `admin_${runId}@nivasahub.test`, 'admin', hash]
    );
    adminId = adminRes.insertId;
    createdUserIds.push(adminId);
    adminToken = jwt.sign({ id: adminId, email: `admin_${runId}@nivasahub.test`, role: 'admin' }, JWT_SECRET);

    // Create Room Owner User
    const [ownerRes] = await pool.execute(
      'INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified) VALUES (?, ?, ?, ?, TRUE, TRUE)',
      ['Moderation Host', `host_${runId}@nivasahub.test`, 'room_owner', hash]
    );
    ownerId = ownerRes.insertId;
    createdUserIds.push(ownerId);
    await pool.execute(
      'INSERT INTO owner_profiles (user_id, business_name, alternate_phone) VALUES (?, ?, ?)',
      [ownerId, 'Green Valley Stays', '9898989898']
    );
    ownerToken = jwt.sign({ id: ownerId, email: `host_${runId}@nivasahub.test`, role: 'room_owner' }, JWT_SECRET);

    // Owner creates a listing
    const createRes = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: `Green Valley Deluxe Room ${runId}`,
        description: 'Prime accommodation for university students with high-speed WiFi and study tables.',
        address: '88 Campus Boulevard',
        city: 'Pune',
        state: 'Maharashtra',
        property_type: 'single_room',
        target_tenant: 'student_only',
        rent_monthly: 9500,
        deposit_amount: 19000,
        furnishing: 'fully_furnished',
        images: [
          { image_url: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5', is_primary: true, caption: 'Room' }
        ]
      });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.property.status, 'pending');
    testPropertyId = createRes.body.data.property.id;
    createdPropertyIds.push(testPropertyId);
  });

  await suite.test('Real DB: Public discovery hides the newly created pending property', async () => {
    const res = await request(app).get(`/api/properties?search=${runId}`);
    assert.equal(res.status, 200);
    const found = res.body.data.find(p => p.id === testPropertyId);
    assert.equal(found, undefined, 'Pending property must not be visible in public discovery');
  });

  await suite.test('Real DB: Admin can retrieve listings, filter by status, and see summary stats', async () => {
    const res = await request(app)
      .get(`/api/admin/properties?status=pending&search=${runId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.pagination);
    assert.ok(res.body.summary);
    assert.ok(res.body.summary.total >= 1);
    assert.ok(res.body.summary.pending >= 1);

    const prop = res.body.data.find(p => p.id === testPropertyId);
    assert.ok(prop, 'Pending property must be visible to administrator');
    assert.equal(prop.status, 'pending');
    assert.equal(prop.title, `Green Valley Deluxe Room ${runId}`);
    assert.equal(prop.rentMonthly, 9500);
    assert.ok(prop.owner, 'Admin property listing must include permitted owner details');
    assert.equal(prop.owner.id, ownerId);
    assert.equal(prop.owner.fullName, 'Moderation Host');
    assert.equal(prop.owner.email, `host_${runId}@nivasahub.test`);
    assert.equal(prop.owner.passwordHash, undefined, 'Password hash must never be exposed');
  });

  await suite.test('Real DB: Admin can view single property inspection details via GET /api/admin/properties/:id', async () => {
    const res = await request(app)
      .get(`/api/admin/properties/${testPropertyId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const prop = res.body.data.property;
    assert.equal(prop.id, testPropertyId);
    assert.equal(prop.status, 'pending');
    assert.ok(Array.isArray(prop.images));
    assert.equal(prop.images.length, 1);
    assert.equal(prop.images[0].imageUrl, 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5');
    assert.equal(prop.owner.email, `host_${runId}@nivasahub.test`);
  });

  await suite.test('Real DB: Validation error for invalid property ID and invalid status', async () => {
    // Non-numeric ID
    const resBadId = await request(app)
      .patch('/api/admin/properties/not-a-number/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });
    assert.equal(resBadId.status, 400);
    assert.equal(resBadId.body.error, 'ValidationError');

    // Invalid status value
    const resBadStatus = await request(app)
      .patch(`/api/admin/properties/${testPropertyId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'flying_carpet' });
    assert.equal(resBadStatus.status, 400);
    assert.equal(resBadStatus.body.error, 'ValidationError');
    assert.match(resBadStatus.body.message, /must be one of/i);
  });

  await suite.test('Real DB: Non-existent property returns 404 Not Found', async () => {
    const res = await request(app)
      .patch('/api/admin/properties/9999999/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'PropertyNotFound');
  });

  await suite.test('Real DB: Room Owner cannot self-approve listing via owner endpoint', async () => {
    const res = await request(app)
      .patch(`/api/properties/${testPropertyId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'approved' });
    assert.equal(res.status, 400); // Caught by owner status validator forbidding approved
    assert.match(res.body.message, /cannot set status to approved/i);
  });

  await suite.test('Real DB: Owner cannot self-approve even if they possess admin token for property they own', async () => {
    // Create a property owned by the admin user
    const [adminProp] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, property_type, rent_monthly, status)
       VALUES (?, ?, ?, ?, ?, ?, 'single_room', 5000, 'pending')`,
      [adminId, 'Admin Owned Property', 'Owned directly by admin user.', '1 Admin Way', 'Pune', 'Maharashtra']
    );
    const adminPropId = adminProp.insertId;
    createdPropertyIds.push(adminPropId);

    const res = await request(app)
      .patch(`/api/admin/properties/${adminPropId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });

    assert.equal(res.status, 403);
    assert.equal(res.body.error, 'Forbidden');
    assert.match(res.body.message, /cannot approve or reject listings that they personally own/i);
  });

  await suite.test('Real DB: Admin approves pending listing -> persists in MySQL -> visible in public search', async () => {
    // 1. Moderate to approved
    const patchRes = await request(app)
      .patch(`/api/admin/properties/${testPropertyId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });

    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.success, true);
    assert.equal(patchRes.body.data.currentStatus, 'approved');
    assert.equal(patchRes.body.data.previousStatus, 'pending');

    // 2. Direct MySQL verification
    const [dbRows] = await pool.execute('SELECT status FROM properties WHERE id = ?', [testPropertyId]);
    assert.equal(dbRows[0].status, 'approved', 'Database must persist approved status');

    // 3. Public search verification: Now immediately visible!
    const publicRes = await request(app).get(`/api/properties?search=${runId}`);
    assert.equal(publicRes.status, 200);
    const found = publicRes.body.data.find(p => p.id === testPropertyId);
    assert.ok(found, 'Approved property must be visible in public search');
    assert.equal(found.status, 'approved');
  });

  await suite.test('Real DB: Admin rejects listing -> persists in MySQL -> hidden from public search', async () => {
    // 1. Moderate to rejected
    const patchRes = await request(app)
      .patch(`/api/admin/properties/${testPropertyId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'rejected',
        rejection_reason: 'Photo verification failed due to blurred image.'
      });

    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.success, true);
    assert.equal(patchRes.body.data.currentStatus, 'rejected');
    assert.equal(patchRes.body.data.previousStatus, 'approved');

    // 2. Direct MySQL verification
    const [dbRows] = await pool.execute('SELECT status FROM properties WHERE id = ?', [testPropertyId]);
    assert.equal(dbRows[0].status, 'rejected', 'Database must persist rejected status');

    // 3. Public search verification: Hidden once again
    const publicRes = await request(app).get(`/api/properties?search=${runId}`);
    assert.equal(publicRes.status, 200);
    const found = publicRes.body.data.find(p => p.id === testPropertyId);
    assert.equal(found, undefined, 'Rejected property must not appear in public search');

    // 4. Public detail endpoint returns 404 for unauthenticated user
    const detailRes = await request(app).get(`/api/properties/${testPropertyId}`);
    assert.equal(detailRes.status, 404);
  });
});
