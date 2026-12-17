const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { JWT_SECRET } = require('../src/config/jwt');
const {
  validateCreateProperty,
  validateUpdateProperty,
  validateStatusUpdate,
  validatePropertyQuery
} = require('../src/validators/propertyValidators');
const propertyService = require('../src/services/propertyService');

test('Property Listings & Discovery Test Suite', async (suite) => {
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
  // SECTION 1: Mocked / Isolated Unit Validation Tests
  // ===========================================================================
  await suite.test('Unit: Validation rejects missing required property fields', async () => {
    const res = validateCreateProperty({});
    assert.equal(res.isValid, false);
    assert.ok(res.errors.some(e => /title/i.test(e)));
    assert.ok(res.errors.some(e => /description/i.test(e)));
    assert.ok(res.errors.some(e => /address/i.test(e)));
    assert.ok(res.errors.some(e => /city/i.test(e)));
    assert.ok(res.errors.some(e => /property type/i.test(e)));
    assert.ok(res.errors.some(e => /rent/i.test(e)));
  });

  await suite.test('Unit: Validation rejects client-supplied owner_id or initial status', async () => {
    const res = validateCreateProperty({
      owner_id: 999,
      status: 'approved',
      title: 'Luxury Villa',
      description: 'A spacious and luxurious property with excellent campus proximity.',
      address: '123 University Lane',
      city: 'Bangalore',
      state: 'Karnataka',
      property_type: 'single_room',
      rent_monthly: 8000
    });
    assert.equal(res.isValid, false);
    assert.ok(res.errors.some(e => /owner ID/i.test(e)));
    assert.ok(res.errors.some(e => /status/i.test(e)));
  });

  await suite.test('Unit: Validation rejects invalid property_type, furnishing, and malformed image URLs', async () => {
    const res = validateCreateProperty({
      title: 'Campus Room',
      description: 'Cozy private room for university students with great amenities.',
      address: '45 College Road',
      city: 'Pune',
      state: 'Maharashtra',
      property_type: 'palace_mansion', // Invalid enum
      rent_monthly: 5000,
      furnishing: 'golden_furnished', // Invalid enum
      images: [
        { image_url: 'ftp://not-http-url.com/image.jpg' }, // Invalid protocol
        { image_url: 'just-a-plain-string' }
      ]
    });
    assert.equal(res.isValid, false);
    assert.ok(res.errors.some(e => /property type/i.test(e)));
    assert.ok(res.errors.some(e => /furnishing/i.test(e)));
    assert.ok(res.errors.some(e => /HTTP or HTTPS/i.test(e)));
  });

  await suite.test('Unit: Room owners cannot set status to approved or rejected', async () => {
    const resApproved = validateStatusUpdate({ status: 'approved' });
    assert.equal(resApproved.isValid, false);
    assert.match(resApproved.errors[0], /cannot set status to approved or rejected/i);

    const resRejected = validateStatusUpdate({ status: 'rejected' });
    assert.equal(resRejected.isValid, false);

    const resUnavailable = validateStatusUpdate({ status: 'unavailable' });
    assert.equal(resUnavailable.isValid, true);
  });

  await suite.test('Unit: Query filter validation validates pagination and rent ranges', async () => {
    const invalidQuery = validatePropertyQuery({ min_rent: 10000, max_rent: 5000 });
    assert.equal(invalidQuery.isValid, false);
    assert.match(invalidQuery.errors[0], /min_rent cannot be greater than max_rent/i);

    const validQuery = validatePropertyQuery({ page: 2, limit: 100 });
    assert.equal(validQuery.isValid, true);
    assert.equal(validQuery.sanitized.page, 2);
    assert.equal(validQuery.sanitized.limit, 50, 'Limit must be capped at maximum 50');
  });

  await suite.test('Unit: Query filter validation validates sort options', async () => {
    const invalidSort = validatePropertyQuery({ sort: 'unsupported_sort' });
    assert.equal(invalidSort.isValid, false);
    assert.match(invalidSort.errors[0], /invalid sort option/i);

    const validSort1 = validatePropertyQuery({ sort: 'lowest_rent' });
    assert.equal(validSort1.isValid, true);
    assert.equal(validSort1.sanitized.sort, 'rent_asc');

    const validSort2 = validatePropertyQuery({ sort: 'highest_rent' });
    assert.equal(validSort2.isValid, true);
    assert.equal(validSort2.sanitized.sort, 'rent_desc');

    const validSort3 = validatePropertyQuery({ sort: 'newest' });
    assert.equal(validSort3.isValid, true);
    assert.equal(validSort3.sanitized.sort, 'newest');
  });

  // ===========================================================================
  // SECTION 2: Role-Based Access Control Route Tests
  // ===========================================================================
  await suite.test('RBAC: Unauthenticated user cannot create a property listing', async () => {
    const res = await request(app)
      .post('/api/properties')
      .send({
        title: 'Unauthenticated Room',
        description: 'Should be rejected without token.',
        address: '1 Road',
        city: 'City',
        state: 'State',
        property_type: 'single_room',
        rent_monthly: 5000
      });
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'Unauthorized');
  });

  await suite.test('RBAC: Student and Teacher tokens cannot create owner listings (403 Forbidden)', async () => {
    const studentToken = jwt.sign({ id: 998, email: 'student@test.com', role: 'student' }, JWT_SECRET);
    const teacherToken = jwt.sign({ id: 997, email: 'teacher@test.com', role: 'teacher' }, JWT_SECRET);

    const resStudent = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Student Attempt Room',
        description: 'Student attempting host action.',
        address: '1 Road',
        city: 'City',
        state: 'State',
        property_type: 'single_room',
        rent_monthly: 5000
      });
    assert.equal(resStudent.status, 403);
    assert.equal(resStudent.body.success, false);
    assert.match(resStudent.body.message, /insufficient permissions/i);

    const resTeacher = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        title: 'Teacher Attempt Room',
        description: 'Teacher attempting host action.',
        address: '1 Road',
        city: 'City',
        state: 'State',
        property_type: 'single_room',
        rent_monthly: 5000
      });
    assert.equal(resTeacher.status, 403);
    assert.equal(resTeacher.body.success, false);
  });

  // ===========================================================================
  // SECTION 3: Real MySQL Integration Tests (Persistence, Transactions, Ownership)
  // ===========================================================================
  const runId = Date.now();
  let owner1Id = null;
  let owner1Token = null;
  let owner2Id = null;
  let owner2Token = null;
  let testPropertyId = null;

  // Setup real database accounts
  await suite.test('Setup: Create real test room owner accounts in MySQL', async () => {
    const hash = await bcrypt.hash('TestPass123!', 10);

    // Owner 1
    const [u1] = await pool.execute(
      'INSERT INTO users (full_name, email, role, password_hash) VALUES (?, ?, ?, ?)',
      ['Test Host One', `host1_${runId}@nivasa.test`, 'room_owner', hash]
    );
    owner1Id = u1.insertId;
    createdUserIds.push(owner1Id);
    await pool.execute(
      'INSERT INTO owner_profiles (user_id, business_name, alternate_phone) VALUES (?, ?, ?)',
      [owner1Id, 'Host One Stays', '9811001100']
    );
    owner1Token = jwt.sign({ id: owner1Id, email: `host1_${runId}@nivasa.test`, role: 'room_owner' }, JWT_SECRET);

    // Owner 2
    const [u2] = await pool.execute(
      'INSERT INTO users (full_name, email, role, password_hash) VALUES (?, ?, ?, ?)',
      ['Test Host Two', `host2_${runId}@nivasa.test`, 'room_owner', hash]
    );
    owner2Id = u2.insertId;
    createdUserIds.push(owner2Id);
    await pool.execute(
      'INSERT INTO owner_profiles (user_id, business_name, alternate_phone) VALUES (?, ?, ?)',
      [owner2Id, 'Host Two Accommodations', '9822002200']
    );
    owner2Token = jwt.sign({ id: owner2Id, email: `host2_${runId}@nivasa.test`, role: 'room_owner' }, JWT_SECRET);
  });

  await suite.test('Real DB: Room Owner 1 creates listing; owner_id derived from auth token, status starts as pending', async () => {
    const res = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        title: 'Green Oasis Single Studio',
        description: 'Quiet, sunlit single room walking distance from campus libraries.',
        address: '14 North Campus Boulevard',
        city: 'New Delhi',
        state: 'Delhi',
        postal_code: '110007',
        property_type: 'single_room',
        target_tenant: 'student_only',
        rent_monthly: 7500,
        deposit_amount: 7500,
        furnishing: 'fully_furnished',
        available_from: '2026-11-01',
        rules_and_restrictions: 'No smoking, gate closes at 10 PM',
        images: [
          {
            image_url: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800',
            caption: 'Main Study & Bed Area',
            is_primary: true
          },
          {
            image_url: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800',
            caption: 'Clean Attached Washroom',
            is_primary: false
          }
        ]
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.property.id, 'Property ID must be returned');
    assert.equal(res.body.data.property.status, 'pending', 'Must start as pending');
    assert.equal(res.body.data.property.ownerId, owner1Id, 'Owner ID must match authenticated token');
    assert.equal(res.body.data.property.images.length, 2, '2 images must be saved');
    assert.equal(res.body.data.property.images[0].isPrimary, true);

    testPropertyId = res.body.data.property.id;
    createdPropertyIds.push(testPropertyId);

    // Verify row directly in MySQL
    const [dbRows] = await pool.execute('SELECT id, owner_id, status, rent_monthly FROM properties WHERE id = ?', [testPropertyId]);
    assert.equal(dbRows.length, 1);
    assert.equal(dbRows[0].owner_id, owner1Id);
    assert.equal(dbRows[0].status, 'pending');

    const [imgRows] = await pool.execute('SELECT id, property_id, image_url, is_primary FROM property_images WHERE property_id = ?', [testPropertyId]);
    assert.equal(imgRows.length, 2);
  });

  await suite.test('Real DB: Public listing hides pending property', async () => {
    const res = await request(app).get('/api/properties');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(
      res.body.data.some(p => p.id === testPropertyId),
      false,
      'Pending property MUST NOT appear in public listing'
    );
  });

  await suite.test('Real DB: Public detail endpoint hides pending property from unauthenticated users', async () => {
    const res = await request(app).get(`/api/properties/${testPropertyId}`);
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /not found|not available/i);
  });

  await suite.test('Real DB: Owner can view their own pending listing via GET /api/properties/:id and my-listings', async () => {
    // 1. Single detail view by owner
    const resDetail = await request(app)
      .get(`/api/properties/${testPropertyId}`)
      .set('Authorization', `Bearer ${owner1Token}`);
    assert.equal(resDetail.status, 200);
    assert.equal(resDetail.body.data.property.id, testPropertyId);
    assert.equal(resDetail.body.data.property.status, 'pending');

    // 2. Owner my-listings
    const resList = await request(app)
      .get('/api/properties/owner/my-listings')
      .set('Authorization', `Bearer ${owner1Token}`);
    assert.equal(resList.status, 200);
    assert.ok(Array.isArray(resList.body.data.properties));
    assert.ok(resList.body.data.properties.some(p => p.id === testPropertyId));
  });

  await suite.test('Real DB: Approve property and verify public search and filters', async () => {
    // Approve listing directly in DB
    await pool.execute("UPDATE properties SET status = 'approved' WHERE id = ?", [testPropertyId]);

    // 1. Verify it now appears in public browse
    const resPublic = await request(app).get('/api/properties');
    assert.equal(resPublic.status, 200);
    assert.ok(resPublic.body.data.some(p => p.id === testPropertyId), 'Approved property must be visible publicly');

    // 2. Verify search by keyword
    const resSearch = await request(app).get('/api/properties?search=Oasis');
    assert.equal(resSearch.status, 200);
    assert.ok(resSearch.body.data.some(p => p.id === testPropertyId));

    // 3. Verify filter by property_type
    const resType = await request(app).get('/api/properties?property_type=single_room');
    assert.equal(resType.status, 200);
    assert.ok(resType.body.data.some(p => p.id === testPropertyId));

    // 4. Verify filter by max_rent
    const resRentOk = await request(app).get('/api/properties?max_rent=8000');
    assert.ok(resRentOk.body.data.some(p => p.id === testPropertyId));

    const resRentLow = await request(app).get('/api/properties?max_rent=5000');
    assert.equal(resRentLow.body.data.some(p => p.id === testPropertyId), false);

    // 5. Verify public detail now works unauthenticated
    const resPublicDetail = await request(app).get(`/api/properties/${testPropertyId}`);
    assert.equal(resPublicDetail.status, 200);
    assert.equal(resPublicDetail.body.data.property.title, 'Green Oasis Single Studio');
    assert.ok(resPublicDetail.body.data.property.owner, 'Public owner info must be present');
    assert.equal(resPublicDetail.body.data.property.owner.name, 'Test Host One');
    assert.equal(resPublicDetail.body.data.property.owner.password, undefined);
  });

  await suite.test('Real DB: Pagination metadata is accurately calculated', async () => {
    const res = await request(app).get('/api/properties?page=1&limit=1');
    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.limit, 1);
    assert.equal(res.body.pagination.page, 1);
    assert.ok(res.body.pagination.total >= 1);
    assert.ok(res.body.pagination.totalPages >= 1);
  });

  await suite.test('Real DB: Cross-Owner protection — Owner 2 cannot edit or delete Owner 1 property (403 Forbidden)', async () => {
    // Owner 2 attempts to edit Owner 1's listing
    const resEdit = await request(app)
      .put(`/api/properties/${testPropertyId}`)
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({ title: 'Hacked Title By Other Owner' });
    assert.equal(resEdit.status, 403);
    assert.equal(resEdit.body.success, false);
    assert.match(resEdit.body.message, /permission/i);

    // Owner 2 attempts to change status of Owner 1's listing
    const resStatus = await request(app)
      .patch(`/api/properties/${testPropertyId}/status`)
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({ status: 'unavailable' });
    assert.equal(resStatus.status, 403);
    assert.equal(resStatus.body.success, false);

    // Owner 2 attempts to delete Owner 1's listing
    const resDelete = await request(app)
      .delete(`/api/properties/${testPropertyId}`)
      .set('Authorization', `Bearer ${owner2Token}`);
    assert.equal(resDelete.status, 403);
    assert.equal(resDelete.body.success, false);
  });

  await suite.test('Real DB: Owner 1 updates property; moderation re-review policy resets status to pending', async () => {
    const res = await request(app)
      .put(`/api/properties/${testPropertyId}`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        title: 'Green Oasis Studio (Renovated & Updated)',
        rent_monthly: 8200
      });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.property.title, 'Green Oasis Studio (Renovated & Updated)');
    assert.equal(res.body.data.property.rentMonthly, 8200);
    assert.equal(res.body.data.property.status, 'pending', 'Meaningful edit resets approved listing to pending');
  });

  await suite.test('Real DB: Owner 1 marks property as unavailable', async () => {
    const res = await request(app)
      .patch(`/api/properties/${testPropertyId}/status`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ status: 'unavailable' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.currentStatus, 'unavailable');

    const [dbRows] = await pool.execute('SELECT status FROM properties WHERE id = ?', [testPropertyId]);
    assert.equal(dbRows[0].status, 'unavailable');
  });

  await suite.test('Real DB: Transaction rollback works when insertion fails', async () => {
    // Attempt inserting with invalid foreign key college_id
    await assert.rejects(
      async () => {
        await propertyService.createProperty(owner1Id, {
          title: 'Will Rollback Listing',
          description: 'This listing has an invalid college ID and must rollback.',
          address: 'Rollback Lane',
          city: 'Bangalore',
          state: 'Karnataka',
          property_type: 'flat',
          rent_monthly: 12000,
          college_id: 9999999 // Non-existent college
        });
      },
      /college ID 9999999 does not exist/i
    );

    // Verify nothing was inserted into properties table
    const [rows] = await pool.execute('SELECT id FROM properties WHERE title = ?', ['Will Rollback Listing']);
    assert.equal(rows.length, 0, 'Transaction rollback must ensure zero rows are created');
  });

  await suite.test('Real DB: Owner filters, Student vs Teacher role filters, deposit/food/amenity/availability filters', async () => {
    // Re-approve Owner 1 property and create Student-only & Teacher-only properties for isolation check
    await pool.execute("UPDATE properties SET status = 'approved', target_tenant = 'student_only', deposit_amount = 10000, available_from = '2026-12-01' WHERE id = ?", [testPropertyId]);

    const resTeacherProp = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({
        title: 'Faculty Residency With Meals & WiFi',
        description: 'Quiet flat for faculty with Wi-Fi and home-cooked meals included.',
        address: 'Sector 8, Academic Enclave',
        city: 'New Delhi',
        state: 'Delhi',
        property_type: 'flat',
        target_tenant: 'teacher_only',
        rent_monthly: 22000,
        deposit_amount: 30000,
        furnishing: 'fully_furnished',
        available_from: '2026-12-15'
      });
    assert.equal(resTeacherProp.status, 201);
    const teacherPropId = resTeacherProp.body.data.property.id;
    await pool.execute("UPDATE properties SET status = 'approved' WHERE id = ?", [teacherPropId]);

    try {
      // 1. Owner isolation & server-side owner status/search filtering
      const resOwner2Only = await request(app)
        .get('/api/properties/owner/my-listings?status=approved&search=Faculty')
        .set('Authorization', `Bearer ${owner2Token}`);
      assert.equal(resOwner2Only.status, 200);
      assert.ok(resOwner2Only.body.data.properties.some(p => p.id === teacherPropId));
      assert.equal(resOwner2Only.body.data.properties.some(p => p.id === testPropertyId), false, 'Owner 2 must never see Owner 1 listings');
      assert.ok(resOwner2Only.body.data.summary);

      const resOwnerInvalidStatus = await request(app)
        .get('/api/properties/owner/my-listings?status=invalid_status')
        .set('Authorization', `Bearer ${owner2Token}`);
      assert.equal(resOwnerInvalidStatus.status, 400);

      // 2. Teacher filter excludes student_only listings
      const resTeacherView = await request(app).get('/api/properties?target_tenant=teacher_only&limit=50');
      assert.equal(resTeacherView.status, 200);
      assert.ok(resTeacherView.body.data.some(p => p.id === teacherPropId));
      assert.equal(resTeacherView.body.data.some(p => p.id === testPropertyId), false, 'Teacher filter must exclude student_only');

      // 3. Student filter excludes teacher_only listings
      const resStudentView = await request(app).get('/api/properties?target_tenant=student_only&limit=50');
      assert.equal(resStudentView.status, 200);
      assert.ok(resStudentView.body.data.some(p => p.id === testPropertyId));
      assert.equal(resStudentView.body.data.some(p => p.id === teacherPropId), false, 'Student filter must exclude teacher_only');

      // 4. Deposit, occupancy, food, amenity & availability filters
      const resDeposit = await request(app).get('/api/properties?max_deposit=15000&limit=50');
      assert.ok(resDeposit.body.data.some(p => p.id === testPropertyId));
      assert.equal(resDeposit.body.data.some(p => p.id === teacherPropId), false);

      const resFoodAmenity = await request(app).get('/api/properties?food_available=true&amenity=wifi&occupancy_type=single&available_from=2026-12-20&limit=50');
      assert.equal(resFoodAmenity.status, 200);
      assert.ok(resFoodAmenity.body.data.some(p => p.id === teacherPropId));

      // 5. Invalid filter values return 400
      const resInvalidDate = await request(app).get('/api/properties?available_from=not-a-date');
      assert.equal(resInvalidDate.status, 400);
      const resInvalidDep = await request(app).get('/api/properties?max_deposit=-10');
      assert.equal(resInvalidDep.status, 400);
    } finally {
      await pool.execute('DELETE FROM properties WHERE id = ?', [teacherPropId]);
    }
  });
});
