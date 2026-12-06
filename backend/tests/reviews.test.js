const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { JWT_SECRET } = require('../src/config/jwt');
const {
  validateCreateReviewInput,
  validateUpdateReviewInput,
  validateReviewIdParam,
  validateReviewModerationInput,
  validateReviewQuery
} = require('../src/validators/reviewValidators');

test('Stage 7: Property Reviews & Ratings System Test Suite', async (suite) => {
  const createdUserIds = [];
  const createdPropertyIds = [];
  const createdReviewIds = [];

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
  let student1, student1Token;
  let student2, student2Token;
  let teacher1, teacher1Token;
  let owner1, owner1Token;
  let owner2, owner2Token;
  let adminUser, adminToken;
  let approvedProp1, approvedProp2, pendingProp;

  suite.before(async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 8);
    const timestamp = Date.now();

    // 1. Create Student 1
    const [s1Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'student', ?, 1, 1)`,
      ['Aarav Sharma', `aarav_${timestamp}@example.com`, passwordHash]
    );
    student1 = { id: s1Result.insertId, email: `aarav_${timestamp}@example.com`, role: 'student', full_name: 'Aarav Sharma' };
    createdUserIds.push(student1.id);
    student1Token = generateTestToken(student1);

    // Profile for Student 1
    await pool.execute(
      `INSERT INTO student_teacher_profiles (user_id, user_type, department, academic_year_or_designation)
       VALUES (?, 'student', 'Computer Science', '3rd Year')`,
      [student1.id]
    );

    // 2. Create Student 2
    const [s2Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'student', ?, 1, 1)`,
      ['Priya Patel', `priya_${timestamp}@example.com`, passwordHash]
    );
    student2 = { id: s2Result.insertId, email: `priya_${timestamp}@example.com`, role: 'student', full_name: 'Priya Patel' };
    createdUserIds.push(student2.id);
    student2Token = generateTestToken(student2);

    // 3. Create Teacher 1
    const [t1Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'teacher', ?, 1, 1)`,
      ['Dr. Vikram Rao', `vikram_${timestamp}@example.com`, passwordHash]
    );
    teacher1 = { id: t1Result.insertId, email: `vikram_${timestamp}@example.com`, role: 'teacher', full_name: 'Dr. Vikram Rao' };
    createdUserIds.push(teacher1.id);
    teacher1Token = generateTestToken(teacher1);

    // 4. Create Room Owner 1
    const [o1Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'room_owner', ?, 1, 1)`,
      ['Rajesh Verma', `owner1_${timestamp}@example.com`, passwordHash]
    );
    owner1 = { id: o1Result.insertId, email: `owner1_${timestamp}@example.com`, role: 'room_owner', full_name: 'Rajesh Verma' };
    createdUserIds.push(owner1.id);
    owner1Token = generateTestToken(owner1);

    // 5. Create Room Owner 2
    const [o2Result] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'room_owner', ?, 1, 1)`,
      ['Sunil Mehta', `owner2_${timestamp}@example.com`, passwordHash]
    );
    owner2 = { id: o2Result.insertId, email: `owner2_${timestamp}@example.com`, role: 'room_owner', full_name: 'Sunil Mehta' };
    createdUserIds.push(owner2.id);
    owner2Token = generateTestToken(owner2);

    // 6. Create Admin
    const [admResult] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'admin', ?, 1, 1)`,
      ['Admin Officer', `admin_${timestamp}@example.com`, passwordHash]
    );
    adminUser = { id: admResult.insertId, email: `admin_${timestamp}@example.com`, role: 'admin', full_name: 'Admin Officer' };
    createdUserIds.push(adminUser.id);
    adminToken = generateTestToken(adminUser);

    // 7. Create Approved Property 1 owned by Owner 1
    const [p1Result] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, postal_code, property_type, rent_monthly, status)
       VALUES (?, 'Greenwood Scholar PG Residency', 'Premium room with study desk', '42 Campus Road', 'Bengaluru', 'Karnataka', '560001', 'single_room', 9500.00, 'approved')`,
      [owner1.id]
    );
    approvedProp1 = { id: p1Result.insertId, title: 'Greenwood Scholar PG Residency', owner_id: owner1.id };
    createdPropertyIds.push(approvedProp1.id);

    // 8. Create Approved Property 2 owned by Owner 2
    const [p2Result] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, postal_code, property_type, rent_monthly, status)
       VALUES (?, 'Sunlight Student Flat', 'Spacious 2BHK flat near lab', '15 University Ave', 'Bengaluru', 'Karnataka', '560002', 'flat', 18000.00, 'approved')`,
      [owner2.id]
    );
    approvedProp2 = { id: p2Result.insertId, title: 'Sunlight Student Flat', owner_id: owner2.id };
    createdPropertyIds.push(approvedProp2.id);

    // 9. Create Pending Property owned by Owner 1 (for testing rejection of non-approved properties)
    const [p3Result] = await pool.execute(
      `INSERT INTO properties (owner_id, title, description, address, city, state, postal_code, property_type, rent_monthly, status)
       VALUES (?, 'Pending Verification Villa', 'Awaiting admin approval', '99 Hill St', 'Bengaluru', 'Karnataka', '560003', 'single_room', 8000.00, 'pending')`,
      [owner1.id]
    );
    pendingProp = { id: p3Result.insertId, title: 'Pending Verification Villa', owner_id: owner1.id };
    createdPropertyIds.push(pendingProp.id);
  });

  suite.after(async () => {
    // Teardown test records
    for (const rid of createdReviewIds) {
      await pool.execute('DELETE FROM reviews WHERE id = ?', [rid]).catch(() => {});
    }
    for (const pid of createdPropertyIds) {
      await pool.execute('DELETE FROM properties WHERE id = ?', [pid]).catch(() => {});
    }
    for (const uid of createdUserIds) {
      await pool.execute('DELETE FROM student_teacher_profiles WHERE user_id = ?', [uid]).catch(() => {});
      await pool.execute('DELETE FROM users WHERE id = ?', [uid]).catch(() => {});
    }
    await closePool();
  });

  // ===========================================================================
  // SECTION 1: Validator Unit Tests
  // ===========================================================================
  await suite.test('1.1 Validator accepts valid review payload', () => {
    const res = validateCreateReviewInput({
      propertyId: 10,
      rating: 5,
      comment: 'Excellent student accommodation close to campus library.'
    });
    assert.equal(res.isValid, true);
    assert.equal(res.errors.length, 0);
    assert.equal(res.sanitized.rating, 5);
  });

  await suite.test('1.2 Validator rejects invalid rating (< 1, > 5, non-numeric)', () => {
    assert.equal(validateCreateReviewInput({ propertyId: 1, rating: 0, comment: 'Good room here' }).isValid, false);
    assert.equal(validateCreateReviewInput({ propertyId: 1, rating: 6, comment: 'Good room here' }).isValid, false);
    assert.equal(validateCreateReviewInput({ propertyId: 1, rating: 'invalid', comment: 'Good room here' }).isValid, false);
  });

  await suite.test('1.3 Validator enforces review length constraints', () => {
    // Too short (< 10 chars)
    const shortRes = validateCreateReviewInput({ propertyId: 1, rating: 4, comment: 'Short' });
    assert.equal(shortRes.isValid, false);
    assert.match(shortRes.errors[0], /at least 10 characters/i);

    // Empty comment
    const emptyRes = validateCreateReviewInput({ propertyId: 1, rating: 4, comment: '   ' });
    assert.equal(emptyRes.isValid, false);

    // Too long (> 2000 chars)
    const longRes = validateCreateReviewInput({ propertyId: 1, rating: 4, comment: 'x'.repeat(2001) });
    assert.equal(longRes.isValid, false);
    assert.match(longRes.errors[0], /cannot exceed 2000/i);
  });

  await suite.test('1.4 validateReviewIdParam validates positive numeric ID', () => {
    assert.equal(validateReviewIdParam({ id: '15' }).isValid, true);
    assert.equal(validateReviewIdParam({ id: 'abc' }).isValid, false);
    assert.equal(validateReviewIdParam({ id: '-5' }).isValid, false);
  });

  await suite.test('1.5 validateReviewModerationInput validates boolean flag', () => {
    assert.equal(validateReviewModerationInput({ isModerated: true }).isValid, true);
    assert.equal(validateReviewModerationInput({ isModerated: false }).isValid, true);
    assert.equal(validateReviewModerationInput({}).isValid, false);
  });

  await suite.test('1.6 validateUpdateReviewInput accepts valid partial updates', () => {
    const resRatingOnly = validateUpdateReviewInput({ rating: 4 });
    assert.equal(resRatingOnly.isValid, true);
    assert.equal(resRatingOnly.sanitized.rating, 4);

    const resCommentOnly = validateUpdateReviewInput({ comment: 'Updated comment with plenty of details.' });
    assert.equal(resCommentOnly.isValid, true);
    assert.equal(resCommentOnly.sanitized.comment, 'Updated comment with plenty of details.');

    const resBoth = validateUpdateReviewInput({ rating: 3, comment: 'Updated rating and comment together.' });
    assert.equal(resBoth.isValid, true);
  });

  await suite.test('1.7 validateUpdateReviewInput rejects empty body and invalid fields', () => {
    assert.equal(validateUpdateReviewInput({}).isValid, false);
    assert.equal(validateUpdateReviewInput({ rating: 0 }).isValid, false);
    assert.equal(validateUpdateReviewInput({ rating: 6 }).isValid, false);
    assert.equal(validateUpdateReviewInput({ comment: 'Too short' }).isValid, false);
    assert.equal(validateUpdateReviewInput({ comment: 'x'.repeat(2001) }).isValid, false);
  });

  // ===========================================================================
  // SECTION 2: Authentication & Authorization Controls
  // ===========================================================================
  await suite.test('2.1 Unauthenticated POST /api/reviews returns 401 Unauthorized', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .send({
        propertyId: approvedProp1.id,
        rating: 5,
        comment: 'Unauthenticated review attempt should be rejected.'
      });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  await suite.test('2.2 Room owner is forbidden (403) from submitting property reviews', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({
        propertyId: approvedProp1.id,
        rating: 4,
        comment: 'Room owners are not permitted to submit tenant reviews.'
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  await suite.test('2.3 Room owner cannot review their own property listing (403)', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        propertyId: approvedProp1.id,
        rating: 5,
        comment: 'Attempting to self-review my own listing.'
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  // ===========================================================================
  // SECTION 3: Review Submission & Duplicate Prevention
  // ===========================================================================
  let review1Id, review2Id;

  await suite.test('3.1 Student 1 can successfully submit a 5-star review for Approved Property 1', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        propertyId: approvedProp1.id,
        rating: 5,
        comment: 'Great quiet place to study! Wi-Fi speed is fast and the landlord is very helpful.'
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.review.rating, 5);
    assert.equal(res.body.data.review.reviewerName, 'Aarav S.'); // Masked for privacy
    assert.equal(res.body.data.propertyStats.averageRating, 5);
    assert.equal(res.body.data.propertyStats.reviewsCount, 1);

    review1Id = res.body.data.review.id;
    createdReviewIds.push(review1Id);
  });

  await suite.test('3.2 Duplicate review prevention: Student 1 receives 409 Conflict if submitting again for same property', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        propertyId: approvedProp1.id,
        rating: 4,
        comment: 'Attempting a duplicate second review on the same accommodation.'
      });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /already submitted a review/i);
  });

  await suite.test('3.3 Teacher 1 can submit a 4-star review for Approved Property 1', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .send({
        propertyId: approvedProp1.id,
        rating: 4,
        comment: 'Peaceful environment suitable for faculty members. Clean premises and good water supply.'
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.review.rating, 4);

    // Average of 5 and 4 = 4.5
    assert.equal(res.body.data.propertyStats.averageRating, 4.5);
    assert.equal(res.body.data.propertyStats.reviewsCount, 2);

    review2Id = res.body.data.review.id;
    createdReviewIds.push(review2Id);
  });

  await suite.test('3.4 Review on non-approved (pending) property returns 400 ValidationError', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({
        propertyId: pendingProp.id,
        rating: 5,
        comment: 'Trying to review a pending unverified property listing.'
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /verified, approved properties/i);
  });

  await suite.test('3.5 Review on non-existent property returns 404 NotFoundError', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({
        propertyId: 999999,
        rating: 5,
        comment: 'Review for a non-existent property ID.'
      });

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  // ===========================================================================
  // SECTION 4: Public Review Retrieval & Rating Aggregation
  // ===========================================================================
  await suite.test('4.1 Public GET /api/reviews/property/:id returns reviews and calculated aggregate stats', async () => {
    const res = await request(app)
      .get(`/api/reviews/property/${approvedProp1.id}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(Array.isArray(res.body.data), true);
    assert.equal(res.body.data.length, 2);

    // Aggregates
    assert.equal(res.body.stats.averageRating, 4.5);
    assert.equal(res.body.stats.reviewsCount, 2);
    assert.equal(res.body.stats.distribution['5'], 1);
    assert.equal(res.body.stats.distribution['4'], 1);

    // Privacy verification: Reviewer email, password, and full contact are NOT exposed
    res.body.data.forEach(rev => {
      assert.equal(rev.email, undefined);
      assert.equal(rev.password_hash, undefined);
      assert.equal(rev.phone, undefined);
      assert.ok(rev.reviewerName);
    });
  });

  await suite.test('4.2 Alias GET /api/properties/:id/reviews returns the same reviews data', async () => {
    const res = await request(app)
      .get(`/api/properties/${approvedProp1.id}/reviews`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.stats.reviewsCount, 2);
    assert.equal(res.body.stats.averageRating, 4.5);
  });

  await suite.test('4.3 Public property detail GET /api/properties/:id includes averageRating and reviewsCount', async () => {
    const res = await request(app)
      .get(`/api/properties/${approvedProp1.id}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.property.averageRating, 4.5);
    assert.equal(res.body.data.property.reviewsCount, 2);
  });

  await suite.test('4.4 Pagination: first page (?page=1&limit=1) returns 1 review and accurate metadata', async () => {
    const res = await request(app)
      .get(`/api/reviews/property/${approvedProp1.id}?page=1&limit=1`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.pagination.total, 2);
    assert.equal(res.body.pagination.page, 1);
    assert.equal(res.body.pagination.limit, 1);
    assert.equal(res.body.pagination.totalPages, 2);
    assert.equal(res.body.pagination.hasPrevPage, false);
    assert.equal(res.body.pagination.hasNextPage, true);
  });

  await suite.test('4.5 Pagination: second page (?page=2&limit=1) returns remaining distinct review', async () => {
    const page1Res = await request(app)
      .get(`/api/reviews/property/${approvedProp1.id}?page=1&limit=1`);
    const page2Res = await request(app)
      .get(`/api/reviews/property/${approvedProp1.id}?page=2&limit=1`);

    assert.equal(page2Res.status, 200);
    assert.equal(page2Res.body.success, true);
    assert.equal(page2Res.body.data.length, 1);
    assert.notEqual(page2Res.body.data[0].id, page1Res.body.data[0].id);
    assert.equal(page2Res.body.pagination.page, 2);
    assert.equal(page2Res.body.pagination.limit, 1);
    assert.equal(page2Res.body.pagination.hasPrevPage, true);
    assert.equal(page2Res.body.pagination.hasNextPage, false);
  });

  await suite.test('4.6 Pagination: custom limit (?page=1&limit=5) returns all matching reviews cleanly', async () => {
    const res = await request(app)
      .get(`/api/reviews/property/${approvedProp1.id}?page=1&limit=5`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.length, 2);
    assert.equal(res.body.pagination.total, 2);
    assert.equal(res.body.pagination.page, 1);
    assert.equal(res.body.pagination.limit, 5);
    assert.equal(res.body.pagination.totalPages, 1);
  });

  await suite.test('4.7 Pagination: property with zero reviews returns empty array and valid pagination', async () => {
    const res = await request(app)
      .get(`/api/reviews/property/${approvedProp2.id}?page=1&limit=5`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, []);
    assert.equal(res.body.stats.reviewsCount, 0);
    assert.equal(res.body.stats.averageRating, null);
    assert.equal(res.body.pagination.total, 0);
    assert.equal(res.body.pagination.totalPages, 1);
  });

  await suite.test('4.8 Validation: invalid page and limit values return 400 ValidationError', async () => {
    const invalidQueries = [
      'page=0&limit=5',
      'page=-2&limit=5',
      'page=abc&limit=5',
      'page=1abc&limit=5',
      'page=1&limit=0',
      'page=1&limit=-3',
      'page=1&limit=101',
      'page=1&limit=5xyz'
    ];
    for (const qs of invalidQueries) {
      const res = await request(app)
        .get(`/api/reviews/property/${approvedProp1.id}?${qs}`);
      assert.equal(res.status, 400, `Expected 400 for ?${qs}, got ${res.status}`);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error, 'ValidationError');
    }
  });

  // ===========================================================================
  // SECTION 5: Student "My Reviews" Retrieval
  // ===========================================================================
  await suite.test('5.1 Student 1 can retrieve their own submitted reviews via GET /api/reviews/my', async () => {
    const res = await request(app)
      .get('/api/reviews/my?page=1&limit=5')
      .set('Authorization', `Bearer ${student1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(Array.isArray(res.body.data), true);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].id, review1Id);
    assert.equal(res.body.data[0].propertyTitle, 'Greenwood Scholar PG Residency');
    assert.equal(res.body.pagination.limit, 5);
  });

  // ===========================================================================
  // SECTION 6: Cross-User Access & Review Deletion
  // ===========================================================================
  await suite.test('6.1 Student 2 cannot delete Student 1\'s review (403 Forbidden)', async () => {
    const res = await request(app)
      .delete(`/api/reviews/${review1Id}`)
      .set('Authorization', `Bearer ${student2Token}`);

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /do not have permission/i);
  });

  await suite.test('6.2 Student 2 submits a review on Property 2 for subsequent deletion testing', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({
        propertyId: approvedProp2.id,
        rating: 3,
        comment: 'Decent accommodation but water pressure was slightly low during morning hours.'
      });

    assert.equal(res.status, 201);
    const delReviewId = res.body.data.review.id;
    createdReviewIds.push(delReviewId);

    // Student 2 deletes their own review
    const delRes = await request(app)
      .delete(`/api/reviews/${delReviewId}`)
      .set('Authorization', `Bearer ${student2Token}`);

    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.success, true);
    assert.equal(delRes.body.data.deleted, true);

    // Verify it is gone
    const checkRes = await request(app)
      .get(`/api/reviews/property/${approvedProp2.id}`);
    assert.equal(checkRes.body.stats.reviewsCount, 0);
  });

  await suite.test('6.3 Student 1 can update their own review via PATCH /api/reviews/:id', async () => {
    const res = await request(app)
      .patch(`/api/reviews/${review1Id}`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        comment: 'Updated review: Still great accommodation, landlord confirmed fiber broadband upgrade!'
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.review.rating, 5);
    assert.match(res.body.data.review.comment, /fiber broadband/i);
    assert.equal(res.body.data.propertyStats.averageRating, 4.5);
  });

  await suite.test('6.4 Student 2 cannot update Student 1\'s review (403 Forbidden)', async () => {
    const res = await request(app)
      .patch(`/api/reviews/${review1Id}`)
      .set('Authorization', `Bearer ${student2Token}`)
      .send({
        rating: 1,
        comment: 'Attempting unauthorized tampering of someone else\'s review.'
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /do not have permission/i);
  });

  await suite.test('6.5 Updating review with invalid rating returns 400 ValidationError', async () => {
    const res = await request(app)
      .patch(`/api/reviews/${review1Id}`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        rating: 6
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /between 1 and 5/i);
  });

  // ===========================================================================
  // SECTION 7: Admin Moderation & History Preservation
  // ===========================================================================
  await suite.test('7.1 Non-admin (Student 1) is blocked (403) from GET /api/admin/reviews', async () => {
    const res = await request(app)
      .get('/api/admin/reviews')
      .set('Authorization', `Bearer ${student1Token}`);

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  await suite.test('7.2 Admin can fetch all platform reviews with moderation metrics via GET /api/admin/reviews', async () => {
    const res = await request(app)
      .get('/api/admin/reviews')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(Array.isArray(res.body.data), true);
    assert.ok(res.body.summary);
    assert.ok(res.body.summary.total >= 2);
    assert.ok(res.body.summary.visible >= 2);
  });

  await suite.test('7.3 Admin can hide a review via PATCH /api/admin/reviews/:id/moderation (isModerated = true)', async () => {
    const res = await request(app)
      .patch(`/api/admin/reviews/${review2Id}/moderation`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isModerated: true });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.isModerated, true);

    // Verify it is hidden from public property reviews
    const publicRes = await request(app)
      .get(`/api/reviews/property/${approvedProp1.id}`);

    assert.equal(publicRes.body.stats.reviewsCount, 1); // Only 1 active review now
    assert.equal(publicRes.body.stats.averageRating, 5); // Only review 1 (5 stars)
    const reviewIds = publicRes.body.data.map(r => r.id);
    assert.ok(!reviewIds.includes(review2Id)); // Hidden review excluded
  });

  await suite.test('7.4 Admin can restore a moderated review via PATCH /api/admin/reviews/:id/moderation (isModerated = false)', async () => {
    const res = await request(app)
      .patch(`/api/admin/reviews/${review2Id}/moderation`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isModerated: false });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.isModerated, false);

    // Verify it is restored in public property reviews
    const publicRes = await request(app)
      .get(`/api/reviews/property/${approvedProp1.id}`);

    assert.equal(publicRes.body.stats.reviewsCount, 2);
    assert.equal(publicRes.body.stats.averageRating, 4.5);
    const reviewIds = publicRes.body.data.map(r => r.id);
    assert.ok(reviewIds.includes(review2Id)); // Restored review reappears
  });

  await suite.test('7.5 Admin can permanently delete an abusive review via DELETE /api/admin/reviews/:id', async () => {
    const res = await request(app)
      .delete(`/api/admin/reviews/${review2Id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.deleted, true);

    // Verify permanent deletion
    const publicRes = await request(app)
      .get(`/api/reviews/property/${approvedProp1.id}`);
    assert.equal(publicRes.body.stats.reviewsCount, 1);
  });

  // ===========================================================================
  // SECTION 8: Room Owner Dashboard Reviews (Stage 11)
  // ===========================================================================
  await suite.test('8.1 Room Owner 1 can view reviews for their properties via GET /api/properties/owner/reviews', async () => {
    const res = await request(app)
      .get('/api/properties/owner/reviews')
      .set('Authorization', `Bearer ${owner1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(Array.isArray(res.body.data), true);
    assert.ok(res.body.stats);
    assert.equal(res.body.stats.totalReviews >= 1, true);
    assert.equal(typeof res.body.stats.averageRating, 'number');
  });

  await suite.test('8.2 Room Owner 1 reviews can be accessed via alias GET /api/reviews/owner', async () => {
    const res = await request(app)
      .get('/api/reviews/owner')
      .set('Authorization', `Bearer ${owner1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(Array.isArray(res.body.data), true);
  });

  await suite.test('8.3 Room Owner 2 does not see Room Owner 1 reviews', async () => {
    const res = await request(app)
      .get('/api/properties/owner/reviews')
      .set('Authorization', `Bearer ${owner2Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.length, 0); // Property 2 review was deleted in test 6.2
  });

  await suite.test('8.4 Student is forbidden (403) from accessing room owner reviews', async () => {
    const res = await request(app)
      .get('/api/properties/owner/reviews')
      .set('Authorization', `Bearer ${student1Token}`);

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  // ===========================================================================
  // SECTION 9: Enquiry Attribution & Admin Search (Stage 11)
  // ===========================================================================
  await suite.test('9.1 Review on property where student submitted an enquiry has hasEnquiry = true', async () => {
    // Insert test enquiry for student 1 on approvedProp1
    const [enqResult] = await pool.execute(
      `INSERT INTO enquiries (property_id, user_id, message, contact_phone, status)
       VALUES (?, ?, 'Checking move-in date and room availability.', '9876543210', 'pending')`,
      [approvedProp1.id, student1.id]
    );
    const testEnqId = enqResult.insertId;

    try {
      const res = await request(app)
        .get(`/api/reviews/property/${approvedProp1.id}`);

      assert.equal(res.status, 200);
      const student1Review = res.body.data.find(r => r.reviewerName.startsWith('Aarav'));
      assert.ok(student1Review);
      assert.equal(student1Review.hasEnquiry, true);
    } finally {
      await pool.execute('DELETE FROM enquiries WHERE id = ?', [testEnqId]).catch(() => {});
    }
  });

  await suite.test('9.2 Admin can search reviews by keyword via GET /api/admin/reviews?search=...', async () => {
    const res = await request(app)
      .get('/api/admin/reviews?search=broadband')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.length >= 1);
    assert.match(res.body.data[0].comment, /broadband/i);
  });
});
