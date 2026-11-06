const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { JWT_SECRET } = require('../src/config/jwt');
const {
  validateCreateEnquiryInput,
  validateEnquiryResponseInput,
  validateEnquiryStatusInput,
  validateEnquiryIdParam,
  validateEnquiryQuery,
  validateAdminEnquiryQuery
} = require('../src/validators/enquiryValidators');

test('Stage 10: In-App Enquiry Management & Monitoring Test Suite', async (suite) => {
  const createdUserIds = [];
  const createdPropertyIds = [];
  const createdEnquiryIds = [];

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

  // Fixture states
  let student1, student1Token;
  let student2, student2Token;
  let owner1, owner1Token;
  let owner2, owner2Token;
  let adminUser, adminToken;
  let approvedProp1, pendingProp2;

  suite.before(async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 8);
    const timestamp = Date.now();

    // 1. Create Student 1
    const [s1Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'student', ?, 1, 1)`,
      [`Student One ${timestamp}`, `student1_${timestamp}@example.com`, passwordHash]
    );
    student1 = { id: s1Result.insertId, email: `student1_${timestamp}@example.com`, role: 'student', full_name: `Student One ${timestamp}` };
    createdUserIds.push(student1.id);
    student1Token = generateTestToken(student1);

    // 2. Create Student 2
    const [s2Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'student', ?, 1, 1)`,
      [`Student Two ${timestamp}`, `student2_${timestamp}@example.com`, passwordHash]
    );
    student2 = { id: s2Result.insertId, email: `student2_${timestamp}@example.com`, role: 'student', full_name: `Student Two ${timestamp}` };
    createdUserIds.push(student2.id);
    student2Token = generateTestToken(student2);

    // 3. Create Owner 1
    const [o1Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'room_owner', ?, 1, 1)`,
      [`Owner One ${timestamp}`, `owner1_${timestamp}@example.com`, passwordHash]
    );
    owner1 = { id: o1Result.insertId, email: `owner1_${timestamp}@example.com`, role: 'room_owner', full_name: `Owner One ${timestamp}` };
    createdUserIds.push(owner1.id);
    owner1Token = generateTestToken(owner1);

    // 4. Create Owner 2
    const [o2Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'room_owner', ?, 1, 1)`,
      [`Owner Two ${timestamp}`, `owner2_${timestamp}@example.com`, passwordHash]
    );
    owner2 = { id: o2Result.insertId, email: `owner2_${timestamp}@example.com`, role: 'room_owner', full_name: `Owner Two ${timestamp}` };
    createdUserIds.push(owner2.id);
    owner2Token = generateTestToken(owner2);

    // 5. Create Admin
    const [admResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'admin', ?, 1, 1)`,
      [`Admin ${timestamp}`, `admin_${timestamp}@example.com`, passwordHash]
    );
    adminUser = { id: admResult.insertId, email: `admin_${timestamp}@example.com`, role: 'admin', full_name: `Admin ${timestamp}` };
    createdUserIds.push(adminUser.id);
    adminToken = generateTestToken(adminUser);

    // 6. Create Approved Property owned by Owner 1
    const [p1Result] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, postal_code, property_type, rent_monthly, status)
       VALUES (?, ?, 'Spacious test room near university campus.', '12 Campus Road', 'Bengaluru', 'Karnataka', '560001', 'single_room', 8500.00, 'approved')`,
      [owner1.id, `Sunrise Haven ${timestamp}`]
    );
    approvedProp1 = { id: p1Result.insertId, title: `Sunrise Haven ${timestamp}`, owner_id: owner1.id, status: 'approved' };
    createdPropertyIds.push(approvedProp1.id);

    // 7. Create Pending Property owned by Owner 1 (not approved)
    const [p2Result] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, postal_code, property_type, rent_monthly, status)
       VALUES (?, ?, 'Unverified room waiting for admin approval.', '44 Hill Road', 'Bengaluru', 'Karnataka', '560002', 'shared_room', 5000.00, 'pending')`,
      [owner1.id, `Hillside PG Pending ${timestamp}`]
    );
    pendingProp2 = { id: p2Result.insertId, title: `Hillside PG Pending ${timestamp}`, owner_id: owner1.id, status: 'pending' };
    createdPropertyIds.push(pendingProp2.id);
  });

  suite.after(async () => {
    // Clean up created test data safely
    if (createdEnquiryIds.length > 0) {
      try {
        const eHolders = createdEnquiryIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM enquiries WHERE id IN (${eHolders})`, createdEnquiryIds);
      } catch (_) {}
    }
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
  await suite.test('1.1 Unit: validateCreateEnquiryInput enforces required fields, lengths and contact_phone', () => {
    const valid = validateCreateEnquiryInput({
      propertyId: 10,
      message: 'Hello, is this room available for move-in next month?',
      contactPhone: '+91 98765 43210'
    });
    assert.equal(valid.isValid, true);
    assert.equal(valid.sanitized.propertyId, 10);
    assert.equal(valid.sanitized.message.length >= 10, true);
    assert.equal(valid.sanitized.contactPhone, '+91 98765 43210');

    const invalidShort = validateCreateEnquiryInput({ propertyId: 10, message: 'Too short' });
    assert.equal(invalidShort.isValid, false);
    assert.match(invalidShort.errors[0], /at least 10 characters/i);

    const missingProp = validateCreateEnquiryInput({ message: 'Hello, is this room available?' });
    assert.equal(missingProp.isValid, false);

    const invalidPropId = validateCreateEnquiryInput({ propertyId: -5, message: 'Valid message length for testing' });
    assert.equal(invalidPropId.isValid, false);

    const invalidPhone = validateCreateEnquiryInput({
      propertyId: 10,
      message: 'Valid message content for checking phone',
      contactPhone: 'bad-phone-number-with-characters'
    });
    assert.equal(invalidPhone.isValid, false);
    assert.match(invalidPhone.errors[0], /valid.*digits/i);
  });

  await suite.test('1.2 Unit: validateEnquiryResponseInput enforces response text', () => {
    const valid = validateEnquiryResponseInput({ response: 'Yes, viewing is available this Saturday at 3 PM.' });
    assert.equal(valid.isValid, true);

    const empty = validateEnquiryResponseInput({ response: '   ' });
    assert.equal(empty.isValid, false);

    const singleChar = validateEnquiryResponseInput({ response: 'k' });
    assert.equal(singleChar.isValid, false);
  });

  await suite.test('1.3 Unit: validateEnquiryStatusInput accepts accepted, rejected, pending, responded, closed', () => {
    assert.equal(validateEnquiryStatusInput({ status: 'pending' }).isValid, true);
    assert.equal(validateEnquiryStatusInput({ status: 'responded' }).isValid, true);
    assert.equal(validateEnquiryStatusInput({ status: 'accepted' }).isValid, true);
    assert.equal(validateEnquiryStatusInput({ status: 'rejected' }).isValid, true);
    assert.equal(validateEnquiryStatusInput({ status: 'closed' }).isValid, true);

    const invalid = validateEnquiryStatusInput({ status: 'archived_invalid' });
    assert.equal(invalid.isValid, false);
    assert.match(invalid.errors[0], /Invalid status/i);
  });

  await suite.test('1.4 Unit: validateAdminEnquiryQuery validates admin filters and pagination', () => {
    const valid = validateAdminEnquiryQuery({ page: '2', limit: '30', status: 'accepted', search: 'Sun' });
    assert.equal(valid.isValid, true);
    assert.equal(valid.sanitized.page, 2);
    assert.equal(valid.sanitized.limit, 30);
    assert.equal(valid.sanitized.status, 'accepted');
    assert.equal(valid.sanitized.search, 'Sun');

    const invalid = validateAdminEnquiryQuery({ status: 'unsupported_status' });
    assert.equal(invalid.isValid, false);
  });

  // ===========================================================================
  // SECTION 2: Unauthenticated and Role Rejection Tests
  // ===========================================================================
  await suite.test('2.1 Unauthenticated requests are rejected with 401', async () => {
    const resPost = await request(app)
      .post('/api/enquiries')
      .send({ propertyId: approvedProp1.id, message: 'Hello, I want to enquire without login.' });
    assert.equal(resPost.status, 401);
    assert.equal(resPost.body.success, false);

    const resGet = await request(app).get('/api/enquiries/my');
    assert.equal(resGet.status, 401);

    const resOwner = await request(app).get('/api/enquiries/owner');
    assert.equal(resOwner.status, 401);
  });

  await suite.test('2.2 Non-student role (e.g. room_owner) cannot submit student enquiry', async () => {
    const res = await request(app)
      .post('/api/enquiries')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ propertyId: approvedProp1.id, message: 'Room owner trying to submit enquiry.' });
    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  await suite.test('2.3 Student role cannot access room owner enquiries endpoints', async () => {
    const res = await request(app)
      .get('/api/enquiries/owner')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  // ===========================================================================
  // SECTION 3: Student Enquiry Submission & Validation
  // ===========================================================================
  let createdEnquiryId = null;

  await suite.test('3.1 Student can submit an enquiry with contact_phone for an approved listing', async () => {
    const testContact = '+91 9876543210';
    const res = await request(app)
      .post('/api/enquiries')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        propertyId: approvedProp1.id,
        message: 'Hello host, is this single private room available from the 1st of next month?',
        contactPhone: testContact
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.enquiry);
    assert.equal(res.body.data.enquiry.status, 'pending');
    assert.equal(res.body.data.enquiry.property_id, approvedProp1.id);
    assert.equal(res.body.data.enquiry.user_id, student1.id);
    assert.equal(res.body.data.enquiry.contact_phone, testContact);

    createdEnquiryId = res.body.data.enquiry.id;
    createdEnquiryIds.push(createdEnquiryId);
  });

  await suite.test('3.2 Student enquiry rejected for non-existent property', async () => {
    const res = await request(app)
      .post('/api/enquiries')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        propertyId: 999999,
        message: 'Valid message content for a non-existent property.'
      });

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  await suite.test('3.3 Student enquiry rejected for non-approved property', async () => {
    const res = await request(app)
      .post('/api/enquiries')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        propertyId: pendingProp2.id,
        message: 'Trying to enquire on a pending/unverified accommodation listing.'
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /approved properties/i);
  });

  await suite.test('3.4 Anti-spam / duplicate prevention triggers on immediate re-submission', async () => {
    const res = await request(app)
      .post('/api/enquiries')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        propertyId: approvedProp1.id,
        message: 'Immediate duplicate spam enquiry message.'
      });

    assert.equal(res.status, 429);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /recently sent an enquiry/i);
  });

  // ===========================================================================
  // SECTION 4: Student Enquiry Retrieval & Isolation
  // ===========================================================================
  await suite.test('4.1 Student 1 can retrieve their own submitted enquiries with contact_phone', async () => {
    const res = await request(app)
      .get('/api/enquiries/my')
      .set('Authorization', `Bearer ${student1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(res.body.data.length >= 1, true);

    const found = res.body.data.find(e => e.id === createdEnquiryId);
    assert.ok(found);
    assert.equal(found.property_title, approvedProp1.title);
    assert.equal(found.status, 'pending');
    assert.equal(found.contact_phone, '+91 9876543210');
  });

  await suite.test('4.2 Student 2 cannot see Student 1 enquiry in their list', async () => {
    const res = await request(app)
      .get('/api/enquiries/my')
      .set('Authorization', `Bearer ${student2Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const found = res.body.data.find(e => e.id === createdEnquiryId);
    assert.equal(found, undefined);
  });

  // ===========================================================================
  // SECTION 5: Room Owner Enquiries Retrieval & Ownership Enforcement
  // ===========================================================================
  await suite.test('5.1 Owner 1 can view enquiries received for their listings with contact_phone', async () => {
    const res = await request(app)
      .get('/api/enquiries/owner')
      .set('Authorization', `Bearer ${owner1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    const found = res.body.data.find(e => e.id === createdEnquiryId);
    assert.ok(found);
    assert.equal(found.student_name, student1.full_name);
    assert.equal(found.student_email, student1.email);
    assert.equal(found.contact_phone, '+91 9876543210');
  });

  await suite.test('5.2 GET /api/properties/owner/enquiries alias works correctly', async () => {
    const res = await request(app)
      .get('/api/properties/owner/enquiries')
      .set('Authorization', `Bearer ${owner1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
  });

  await suite.test('5.3 Owner 2 CANNOT view Owner 1 enquiries', async () => {
    const res = await request(app)
      .get('/api/enquiries/owner')
      .set('Authorization', `Bearer ${owner2Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const found = res.body.data.find(e => e.id === createdEnquiryId);
    assert.equal(found, undefined);
  });

  // ===========================================================================
  // SECTION 6: Cross-Owner Authorization Guard (Responding & Updating Status)
  // ===========================================================================
  await suite.test('6.1 Owner 2 is blocked (403) from responding to Owner 1 enquiry', async () => {
    const res = await request(app)
      .patch(`/api/enquiries/${createdEnquiryId}/respond`)
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({ response: 'Unauthorized response attempt by a different owner.' });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /do not have permission/i);
  });

  await suite.test('6.2 Owner 2 is blocked (403) from updating status of Owner 1 enquiry', async () => {
    const res = await request(app)
      .patch(`/api/enquiries/${createdEnquiryId}/status`)
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({ status: 'closed' });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /do not have permission/i);
  });

  // ===========================================================================
  // SECTION 7: Owner Response Submission & Status Update (Accepted / Rejected / Closed)
  // ===========================================================================
  await suite.test('7.1 Owner 1 can successfully respond to the student enquiry', async () => {
    const responseMessage = 'Yes, the room is vacant and ready for immediate move-in. You can schedule a visit this Friday afternoon.';
    const res = await request(app)
      .patch(`/api/enquiries/${createdEnquiryId}/respond`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ response: responseMessage });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.enquiry);
    assert.equal(res.body.data.enquiry.status, 'responded');
    assert.equal(res.body.data.enquiry.owner_response, responseMessage);
  });

  await suite.test('7.2 Owner 1 can accept the enquiry (status -> "accepted")', async () => {
    const res = await request(app)
      .patch(`/api/enquiries/${createdEnquiryId}/status`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ status: 'accepted' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.enquiry.status, 'accepted');
  });

  await suite.test('7.3 Owner 1 can decline/reject the enquiry (status -> "rejected")', async () => {
    const res = await request(app)
      .patch(`/api/enquiries/${createdEnquiryId}/status`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ status: 'rejected' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.enquiry.status, 'rejected');
  });

  await suite.test('7.4 Owner 1 can close the enquiry (status -> "closed")', async () => {
    const res = await request(app)
      .patch(`/api/enquiries/${createdEnquiryId}/status`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ status: 'closed' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.enquiry.status, 'closed');
  });

  await suite.test('7.5 Status update rejects invalid statuses with 400', async () => {
    const res = await request(app)
      .patch(`/api/enquiries/${createdEnquiryId}/status`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ status: 'archived_invalid' });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  // ===========================================================================
  // SECTION 8: Single Enquiry Inspection & Admin RBAC
  // ===========================================================================
  await suite.test('8.1 Student 1 (author) can access single enquiry via GET /api/enquiries/:id', async () => {
    const res = await request(app)
      .get(`/api/enquiries/${createdEnquiryId}`)
      .set('Authorization', `Bearer ${student1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.enquiry.id, createdEnquiryId);
  });

  await suite.test('8.2 Unrelated Student 2 is blocked (403) from GET /api/enquiries/:id', async () => {
    const res = await request(app)
      .get(`/api/enquiries/${createdEnquiryId}`)
      .set('Authorization', `Bearer ${student2Token}`);

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  await suite.test('8.3 Admin can inspect any enquiry via GET /api/enquiries/:id', async () => {
    const res = await request(app)
      .get(`/api/enquiries/${createdEnquiryId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.enquiry.id, createdEnquiryId);
  });

  // ===========================================================================
  // SECTION 9: Admin Enquiry Monitoring Endpoints (Stage 10)
  // ===========================================================================
  await suite.test('9.1 GET /api/admin/enquiries/stats returns platform summary metrics', async () => {
    const res = await request(app)
      .get('/api/admin/enquiries/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data);
    assert.equal(typeof res.body.data.total, 'number');
    assert.equal(typeof res.body.data.pending, 'number');
    assert.equal(typeof res.body.data.responded, 'number');
    assert.equal(typeof res.body.data.accepted, 'number');
    assert.equal(typeof res.body.data.rejected, 'number');
    assert.equal(typeof res.body.data.closed, 'number');
  });

  await suite.test('9.2 GET /api/admin/enquiries returns paginated enquiries with metadata', async () => {
    const res = await request(app)
      .get('/api/admin/enquiries')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.pagination);

    const found = res.body.data.find(e => e.id === createdEnquiryId);
    assert.ok(found);
    assert.equal(found.student_name, student1.full_name);
    assert.equal(found.property_title, approvedProp1.title);
  });

  await suite.test('9.3 Non-admin roles (student, owner) are blocked from admin enquiry monitoring', async () => {
    const resStudent = await request(app)
      .get('/api/admin/enquiries/stats')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(resStudent.status, 403);

    const resOwner = await request(app)
      .get('/api/admin/enquiries')
      .set('Authorization', `Bearer ${owner1Token}`);
    assert.equal(resOwner.status, 403);
  });
});
