const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { JWT_SECRET } = require('../src/config/jwt');
const {
  validatePropertyIdParam,
  validateSavedPropertyQuery,
  validateSyncPayload
} = require('../src/validators/savedPropertyValidators');

test('Database-Backed Saved Properties & Favourites Test Suite', async (suite) => {
  const createdUserIds = [];
  const createdPropertyIds = [];

  suite.after(async () => {
    // Clean up created property and user records safely (ON DELETE CASCADE handles saved_properties)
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
  await suite.test('Unit: validatePropertyIdParam validates positive integers', async () => {
    assert.equal(validatePropertyIdParam('12').isValid, true);
    assert.equal(validatePropertyIdParam(12).propertyId, 12);

    assert.equal(validatePropertyIdParam('abc').isValid, false);
    assert.equal(validatePropertyIdParam('-5').isValid, false);
    assert.equal(validatePropertyIdParam(0).isValid, false);
    assert.equal(validatePropertyIdParam(null).isValid, false);
  });

  await suite.test('Unit: validateSavedPropertyQuery sanitizes pagination and caps limit', async () => {
    const def = validateSavedPropertyQuery({});
    assert.equal(def.isValid, true);
    assert.equal(def.sanitized.page, 1);
    assert.equal(def.sanitized.limit, 20);

    const high = validateSavedPropertyQuery({ page: '2', limit: '100' });
    assert.equal(high.isValid, true);
    assert.equal(high.sanitized.page, 2);
    assert.equal(high.sanitized.limit, 50);

    const inv = validateSavedPropertyQuery({ page: '-1' });
    assert.equal(inv.isValid, false);
  });

  await suite.test('Unit: validateSyncPayload validates property ID array', async () => {
    const valid = validateSyncPayload({ propertyIds: [1, 2, '3', 2] });
    assert.equal(valid.isValid, true);
    assert.deepEqual(valid.sanitizedIds, [1, 2, 3]);

    const notArr = validateSyncPayload({ propertyIds: 'not-array' });
    assert.equal(notArr.isValid, false);

    const missing = validateSyncPayload({});
    assert.equal(missing.isValid, false);
  });

  // ===========================================================================
  // SECTION 2: RBAC Security Tests
  // ===========================================================================
  await suite.test('RBAC: Unauthenticated requests return 401 Unauthorized', async () => {
    const resGet = await request(app).get('/api/saved-properties');
    assert.equal(resGet.status, 401);
    assert.equal(resGet.body.success, false);
    assert.equal(resGet.body.error, 'Unauthorized');

    const resGetIds = await request(app).get('/api/saved-properties/ids');
    assert.equal(resGetIds.status, 401);

    const resPost = await request(app).post('/api/saved-properties/1');
    assert.equal(resPost.status, 401);

    const resDelete = await request(app).delete('/api/saved-properties/1');
    assert.equal(resDelete.status, 401);
  });

  await suite.test('RBAC: Room owner and Admin roles are blocked from saved properties APIs (403 Forbidden)', async () => {
    const ownerToken = jwt.sign({ id: 8001, email: 'host@test.com', role: 'room_owner' }, JWT_SECRET);
    const adminToken = jwt.sign({ id: 8002, email: 'admin@test.com', role: 'admin' }, JWT_SECRET);

    for (const [roleName, token] of [['Room Owner', ownerToken], ['Admin', adminToken]]) {
      const resGet = await request(app)
        .get('/api/saved-properties')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(resGet.status, 403, `${roleName} role must be denied`);
      assert.equal(resGet.body.error, 'Forbidden');

      const resPost = await request(app)
        .post('/api/saved-properties/1')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(resPost.status, 403);
    }
  });

  // ===========================================================================
  // SECTION 3: Real MySQL Database Integration Tests
  // ===========================================================================
  const runId = Date.now();
  let student1Id = null;
  let student1Token = null;
  let teacherId = null;
  let teacherToken = null;
  let ownerId = null;

  let approvedPropId = null;
  let pendingPropId = null;
  let rejectedPropId = null;
  let unavailablePropId = null;

  await suite.test('Setup: Create real test users and properties in MySQL', async () => {
    const hash = await bcrypt.hash('SecurePass123!', 10);

    // 1. Student User
    const [u1] = await pool.execute(
      'INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified) VALUES (?, ?, ?, ?, TRUE, TRUE)',
      ['Student One', `student1_${runId}@nivasa.test`, 'student', hash]
    );
    student1Id = u1.insertId;
    createdUserIds.push(student1Id);
    student1Token = jwt.sign({ id: student1Id, email: `student1_${runId}@nivasa.test`, role: 'student' }, JWT_SECRET);

    // 2. Teacher User
    const [u2] = await pool.execute(
      'INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified) VALUES (?, ?, ?, ?, TRUE, TRUE)',
      ['Prof. Sharma', `teacher_${runId}@nivasa.test`, 'teacher', hash]
    );
    teacherId = u2.insertId;
    createdUserIds.push(teacherId);
    teacherToken = jwt.sign({ id: teacherId, email: `teacher_${runId}@nivasa.test`, role: 'teacher' }, JWT_SECRET);

    // 3. Room Owner User
    const [u3] = await pool.execute(
      'INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified) VALUES (?, ?, ?, ?, TRUE, TRUE)',
      ['Host Owner', `owner_${runId}@nivasa.test`, 'room_owner', hash]
    );
    ownerId = u3.insertId;
    createdUserIds.push(ownerId);

    // 4. Approved Property
    const [p1] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, property_type, rent_monthly, status)
       VALUES (?, ?, ?, ?, ?, ?, 'single_room', 8000, 'approved')`,
      [ownerId, `Approved Studio ${runId}`, 'Great place for students', '10 University Ave', 'Pune', 'Maharashtra']
    );
    approvedPropId = p1.insertId;
    createdPropertyIds.push(approvedPropId);

    // 5. Pending Property
    const [p2] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, property_type, rent_monthly, status)
       VALUES (?, ?, ?, ?, ?, ?, 'single_room', 6500, 'pending')`,
      [ownerId, `Pending Room ${runId}`, 'Awaiting review', '12 University Ave', 'Pune', 'Maharashtra']
    );
    pendingPropId = p2.insertId;
    createdPropertyIds.push(pendingPropId);

    // 6. Rejected Property
    const [p3] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, property_type, rent_monthly, status)
       VALUES (?, ?, ?, ?, ?, ?, 'flat', 12000, 'rejected')`,
      [ownerId, `Rejected Flat ${runId}`, 'Did not meet criteria', '14 University Ave', 'Pune', 'Maharashtra']
    );
    rejectedPropId = p3.insertId;
    createdPropertyIds.push(rejectedPropId);

    // 7. Unavailable Property
    const [p4] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, property_type, rent_monthly, status)
       VALUES (?, ?, ?, ?, ?, ?, 'shared_room', 4500, 'unavailable')`,
      [ownerId, `Unavailable Room ${runId}`, 'Currently occupied', '16 University Ave', 'Pune', 'Maharashtra']
    );
    unavailablePropId = p4.insertId;
    createdPropertyIds.push(unavailablePropId);
  });

  await suite.test('Real DB: Student can save an approved property and retrieve IDs', async () => {
    // Save approved property
    const res = await request(app)
      .post(`/api/saved-properties/${approvedPropId}`)
      .set('Authorization', `Bearer ${student1Token}`);

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.isSaved, true);
    assert.equal(res.body.data.propertyId, approvedPropId);

    // Check GET /ids
    const resIds = await request(app)
      .get('/api/saved-properties/ids')
      .set('Authorization', `Bearer ${student1Token}`);

    assert.equal(resIds.status, 200);
    assert.equal(resIds.body.success, true);
    assert.ok(Array.isArray(resIds.body.data));
    assert.ok(resIds.body.data.includes(approvedPropId));

    // Verify MySQL persistence
    const [dbRows] = await pool.execute(
      'SELECT id FROM saved_properties WHERE user_id = ? AND property_id = ?',
      [student1Id, approvedPropId]
    );
    assert.equal(dbRows.length, 1, 'Row must exist in MySQL saved_properties table');
  });

  await suite.test('Real DB: Duplicate save request is idempotent and does not duplicate rows', async () => {
    const resDup = await request(app)
      .post(`/api/saved-properties/${approvedPropId}`)
      .set('Authorization', `Bearer ${student1Token}`);

    assert.equal(resDup.status, 201);
    assert.equal(resDup.body.data.isSaved, true);

    const [dbRows] = await pool.execute(
      'SELECT id FROM saved_properties WHERE user_id = ? AND property_id = ?',
      [student1Id, approvedPropId]
    );
    assert.equal(dbRows.length, 1, 'Only one row must exist in MySQL due to uniqueness constraint');
  });

  await suite.test('Real DB: Pending, rejected, unavailable, or non-existent properties cannot be saved', async () => {
    // 1. Pending property
    const resPending = await request(app)
      .post(`/api/saved-properties/${pendingPropId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(resPending.status, 400);
    assert.equal(resPending.body.error, 'PropertyNotApproved');

    // 2. Rejected property
    const resRejected = await request(app)
      .post(`/api/saved-properties/${rejectedPropId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(resRejected.status, 400);
    assert.equal(resRejected.body.error, 'PropertyNotApproved');

    // 3. Unavailable property
    const resUnavailable = await request(app)
      .post(`/api/saved-properties/${unavailablePropId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(resUnavailable.status, 400);
    assert.equal(resUnavailable.body.error, 'PropertyNotApproved');

    // 4. Non-existent property
    const resNotFound = await request(app)
      .post('/api/saved-properties/99999999')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(resNotFound.status, 404);
    assert.equal(resNotFound.body.error, 'PropertyNotFound');

    // 5. Invalid property ID
    const resInvalidId = await request(app)
      .post('/api/saved-properties/invalid-id')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(resInvalidId.status, 400);
    assert.equal(resInvalidId.body.error, 'ValidationError');
  });

  await suite.test('Real DB: Saved properties list isolates user data (User 2 cannot see User 1 saved properties)', async () => {
    // Teacher has not saved anything yet
    const resTeacher = await request(app)
      .get('/api/saved-properties')
      .set('Authorization', `Bearer ${teacherToken}`);

    assert.equal(resTeacher.status, 200);
    assert.equal(resTeacher.body.data.length, 0);

    // Student 1 sees their saved property
    const resStudent = await request(app)
      .get('/api/saved-properties')
      .set('Authorization', `Bearer ${student1Token}`);

    assert.equal(resStudent.status, 200);
    assert.equal(resStudent.body.data.length, 1);
    assert.equal(resStudent.body.data[0].id, approvedPropId);
    assert.equal(resStudent.body.data[0].title, `Approved Studio ${runId}`);
    assert.equal(resStudent.body.data[0].owner, undefined, 'Private owner contact must not be exposed');
  });

  await suite.test('Real DB: Teacher can save and remove an approved property', async () => {
    // Teacher saves
    const resSave = await request(app)
      .post(`/api/saved-properties/${approvedPropId}`)
      .set('Authorization', `Bearer ${teacherToken}`);
    assert.equal(resSave.status, 201);
    assert.equal(resSave.body.data.isSaved, true);

    // Teacher removes
    const resRemove = await request(app)
      .delete(`/api/saved-properties/${approvedPropId}`)
      .set('Authorization', `Bearer ${teacherToken}`);
    assert.equal(resRemove.status, 200);
    assert.equal(resRemove.body.data.isSaved, false);

    // Verify teacher saved list is empty again
    const resIds = await request(app)
      .get('/api/saved-properties/ids')
      .set('Authorization', `Bearer ${teacherToken}`);
    assert.equal(resIds.status, 200);
    assert.equal(resIds.body.data.length, 0);

    // Student 1 still has their saved property (no cross-user deletion)
    const resStudent = await request(app)
      .get('/api/saved-properties/ids')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.ok(resStudent.body.data.includes(approvedPropId));
  });

  await suite.test('Real DB: If an approved property becomes unavailable, it is excluded from saved lists', async () => {
    // Mark approved property as unavailable
    await pool.execute('UPDATE properties SET status = ? WHERE id = ?', ['unavailable', approvedPropId]);

    // Student 1 saved list should now omit it
    const resList = await request(app)
      .get('/api/saved-properties')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(resList.body.data.length, 0, 'Unavailable property must be omitted from active saved list');

    const resIds = await request(app)
      .get('/api/saved-properties/ids')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(resIds.body.data.length, 0);

    // Restore to approved
    await pool.execute('UPDATE properties SET status = ? WHERE id = ?', ['approved', approvedPropId]);
  });

  await suite.test('Real DB: Local favorites sync safely migrates only approved properties', async () => {
    // Attempt to sync a mix of approved, pending, and non-existent IDs
    const resSync = await request(app)
      .post('/api/saved-properties/sync')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        propertyIds: [approvedPropId, pendingPropId, 999999]
      });

    assert.equal(resSync.status, 200);
    assert.equal(resSync.body.success, true);
    assert.equal(resSync.body.data.syncedCount, 1, 'Only the 1 approved property should be synced');
    assert.ok(resSync.body.data.savedIds.includes(approvedPropId));
  });
});
