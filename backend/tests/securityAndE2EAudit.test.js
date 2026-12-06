const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { COOKIE_NAME } = require('../src/config/jwt');

test('Step 4.0: Comprehensive Security Audit & End-to-End Verification Suite', async (suite) => {
  const runId = Date.now();
  const testUserIds = [];
  const testPropertyIds = [];

  suite.after(async () => {
    // Clean up created test data
    if (testPropertyIds.length > 0) {
      try {
        const ph = testPropertyIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM properties WHERE id IN (${ph})`, testPropertyIds);
      } catch (err) {
        console.error('[Cleanup Error - Properties]', err.message);
      }
    }

    if (testUserIds.length > 0) {
      try {
        const ph = testUserIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM users WHERE id IN (${ph})`, testUserIds);
      } catch (err) {
        console.error('[Cleanup Error - Users]', err.message);
      }
    }

    await closePool();
  });

  // ===========================================================================
  // Workflow 1: Student registration, login, logout, and session restoration
  // ===========================================================================
  const studentEmail = `audit_student_${runId}@nivasa.test`;
  const studentPassword = 'SecureStudentPass123!';
  let studentCookie = null;
  let studentId = null;

  await suite.test('Workflow 1: Student registration, login, logout, and session restoration', async (t) => {
    // 1.1 Register
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Audit Student User',
        email: studentEmail,
        phone: '9876540001',
        password: studentPassword,
        confirm_password: studentPassword,
        role: 'student',
        college_name: 'National Engineering College',
        department: 'Computer Science',
        academic_year_or_designation: '2nd Year'
      });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.success, true);
    assert.equal(regRes.body.data.user.role, 'student');
    studentId = regRes.body.data.user.id;
    testUserIds.push(studentId);

    // 1.2 Duplicate registration returns 409
    const dupRes = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Duplicate Student',
        email: studentEmail,
        phone: '9876540002',
        password: studentPassword,
        confirm_password: studentPassword,
        role: 'student'
      });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.success, false);

    // 1.3 Login with correct credentials
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: studentEmail,
        password: studentPassword
      });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.success, true);

    const cookies = loginRes.headers['set-cookie'];
    assert.ok(cookies, 'Authentication cookie should be set');
    studentCookie = cookies.find(c => c.startsWith(`${COOKIE_NAME}=`));
    assert.ok(studentCookie, 'Session cookie must exist');

    // 1.4 Session restoration via GET /api/auth/me
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', studentCookie);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, studentEmail);
    assert.equal(meRes.body.data.user.role, 'student');

    // 1.5 Logout clears cookie
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', studentCookie);
    assert.equal(logoutRes.status, 200);

    const clearCookieHeader = logoutRes.headers['set-cookie'];
    assert.ok(clearCookieHeader, 'Logout should send cookie clearance header');
  });

  // ===========================================================================
  // Workflow 2: Teacher registration, login, and session restoration
  // ===========================================================================
  const teacherEmail = `audit_teacher_${runId}@nivasa.test`;
  const teacherPassword = 'SecureTeacherPass123!';
  let teacherCookie = null;
  let teacherId = null;

  await suite.test('Workflow 2: Teacher registration, login, and session restoration', async (t) => {
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Audit Teacher User',
        email: teacherEmail,
        phone: '9876540003',
        password: teacherPassword,
        confirm_password: teacherPassword,
        role: 'teacher',
        college_name: 'National Engineering College',
        department: 'Mechanical Engineering',
        academic_year_or_designation: 'Assistant Professor'
      });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.data.user.role, 'teacher');
    teacherId = regRes.body.data.user.id;
    testUserIds.push(teacherId);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: teacherEmail, password: teacherPassword });
    assert.equal(loginRes.status, 200);

    const cookies = loginRes.headers['set-cookie'];
    teacherCookie = cookies.find(c => c.startsWith(`${COOKIE_NAME}=`));

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', teacherCookie);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.role, 'teacher');
    assert.equal(meRes.body.data.user.profile.department, 'Mechanical Engineering');
  });

  // ===========================================================================
  // Workflow 3: Room-owner listing creation, editing, availability, deletion
  // ===========================================================================
  const ownerEmail = `audit_owner_${runId}@nivasa.test`;
  const ownerPassword = 'SecureOwnerPass123!';
  let ownerCookie = null;
  let ownerId = null;
  let propertyId = null;

  await suite.test('Workflow 3: Room-owner listing creation, editing, availability changes, and deletion', async (t) => {
    // 3.1 Register room owner
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Audit Room Owner',
        email: ownerEmail,
        phone: '9876540004',
        password: ownerPassword,
        confirm_password: ownerPassword,
        role: 'room_owner',
        business_name: 'Audit Stays Residency',
        alternate_phone: '9876540005'
      });
    assert.equal(regRes.status, 201);
    ownerId = regRes.body.data.user.id;
    testUserIds.push(ownerId);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: ownerEmail, password: ownerPassword });
    const cookies = loginRes.headers['set-cookie'];
    ownerCookie = cookies.find(c => c.startsWith(`${COOKIE_NAME}=`));

    // 3.2 Create listing -> status starts as 'pending'
    const createRes = await request(app)
      .post('/api/properties')
      .set('Cookie', ownerCookie)
      .send({
        title: 'Spacious Deluxe Room Near NEC Campus',
        description: 'Quiet room with attached bathroom, study table, and high-speed Wi-Fi.',
        address: '14 University Road, South Wing',
        city: 'Bengaluru',
        state: 'Karnataka',
        postal_code: '560001',
        property_type: 'single_room',
        target_tenant: 'any',
        rent_monthly: 8500,
        deposit_amount: 15000,
        furnishing: 'fully_furnished',
        images: [
          { imageUrl: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af', isPrimary: true }
        ]
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.property.status, 'pending');
    propertyId = createRes.body.data.property.id;
    testPropertyIds.push(propertyId);

    // 3.3 Verify owner cannot approve their own listing
    const selfApproveRes = await request(app)
      .patch(`/api/properties/${propertyId}/status`)
      .set('Cookie', ownerCookie)
      .send({ status: 'approved' });
    assert.equal(selfApproveRes.status, 400);

    // 3.4 Owner can set status to unavailable
    const unavailRes = await request(app)
      .patch(`/api/properties/${propertyId}/status`)
      .set('Cookie', ownerCookie)
      .send({ status: 'unavailable' });
    assert.equal(unavailRes.status, 200);

    // 3.5 Owner can update listing details
    const updateRes = await request(app)
      .put(`/api/properties/${propertyId}`)
      .set('Cookie', ownerCookie)
      .send({
        title: 'Spacious Deluxe Room Near NEC Campus (Updated)',
        description: 'Updated description for audit test.',
        rent_monthly: 9000,
        property_type: 'single_room',
        furnishing: 'fully_furnished'
      });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.property.rentMonthly, 9000);

    // 3.6 Create a temporary listing to test deletion
    const tempCreateRes = await request(app)
      .post('/api/properties')
      .set('Cookie', ownerCookie)
      .send({
        title: 'Temporary Room For Deletion',
        description: 'Listing to verify cascade delete.',
        address: '99 Temp St',
        city: 'Bengaluru',
        state: 'Karnataka',
        property_type: 'single_room',
        rent_monthly: 5000,
        furnishing: 'unfurnished'
      });
    assert.equal(tempCreateRes.status, 201);
    const tempPropId = tempCreateRes.body.data.property.id;

    const delRes = await request(app)
      .delete(`/api/properties/${tempPropId}`)
      .set('Cookie', ownerCookie);
    assert.equal(delRes.status, 200);

    // Verify temp property is deleted
    const checkDeleted = await request(app).get(`/api/properties/${tempPropId}`);
    assert.equal(checkDeleted.status, 404);
  });

  // ===========================================================================
  // Workflow 4 & 5: Admin moderation, public search, filtering, and sorting
  // ===========================================================================
  const adminEmail = `audit_admin_${runId}@nivasa.test`;
  const adminPassword = 'SuperAdminPass999!';
  let adminCookie = null;
  let adminId = null;

  await suite.test('Workflows 4 & 5: Admin moderation and public search, filters, and details', async (t) => {
    // 5.1 Create admin directly in database
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash(adminPassword, 10);
    const [adminInsert] = await pool.execute(
      `INSERT INTO users (full_name, email, role, password_hash, is_active, is_verified)
       VALUES (?, ?, 'admin', ?, TRUE, TRUE)`,
      ['Audit Administrator', adminEmail, hash]
    );
    adminId = adminInsert.insertId;
    testUserIds.push(adminId);

    // 5.2 Admin login
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password: adminPassword });
    assert.equal(adminLogin.status, 200);
    const cookies = adminLogin.headers['set-cookie'];
    adminCookie = cookies.find(c => c.startsWith(`${COOKIE_NAME}=`));

    // 4.1 Pending property must be hidden from public search
    const publicBeforeApprove = await request(app)
      .get('/api/properties')
      .query({ search: 'Spacious Deluxe Room' });
    assert.equal(publicBeforeApprove.status, 200);
    const foundBefore = Array.isArray(publicBeforeApprove.body.data) &&
      publicBeforeApprove.body.data.some(p => p.id === propertyId);
    assert.equal(foundBefore, false, 'Pending property must not appear publicly');

    // 5.3 Admin approves listing
    const approveRes = await request(app)
      .patch(`/api/admin/properties/${propertyId}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'approved' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.currentStatus, 'approved');

    // 4.2 Public search now returns the approved property
    const publicAfterApprove = await request(app)
      .get('/api/properties')
      .query({ search: 'Spacious Deluxe Room' });
    assert.equal(publicAfterApprove.status, 200);
    const foundAfter = Array.isArray(publicAfterApprove.body.data) &&
      publicAfterApprove.body.data.some(p => p.id === propertyId);
    assert.equal(foundAfter, true, 'Approved property must appear in public search');

    // 4.3 Filtering and sorting checks
    const filteredSearch = await request(app)
      .get('/api/properties')
      .query({
        property_type: 'single_room',
        min_rent: 5000,
        max_rent: 15000,
        sort: 'rent_desc'
      });
    assert.equal(filteredSearch.status, 200);
    assert.ok(filteredSearch.body.pagination);
    assert.ok(filteredSearch.body.pagination.total >= 1);

    // 4.4 Public detail endpoint
    const detailRes = await request(app).get(`/api/properties/${propertyId}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.property.id, propertyId);
    assert.equal(detailRes.body.data.property.owner.name, 'Audit Room Owner');
    // Ensure no owner email or password hash in public response
    assert.equal(detailRes.body.data.property.owner.email, undefined);
    assert.equal(detailRes.body.data.property.owner.password_hash, undefined);

    // 5.4 Admin rejects listing -> immediately hides from public search
    const rejectRes = await request(app)
      .patch(`/api/admin/properties/${propertyId}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'rejected', rejection_reason: 'Testing rejection moderation' });
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.body.data.currentStatus, 'rejected');

    const publicAfterReject = await request(app)
      .get('/api/properties')
      .query({ search: 'Spacious Deluxe Room' });
    const foundAfterReject = Array.isArray(publicAfterReject.body.data) &&
      publicAfterReject.body.data.some(p => p.id === propertyId);
    assert.equal(foundAfterReject, false, 'Rejected property must not appear publicly');

    // Re-approve for favourites testing
    await request(app)
      .patch(`/api/admin/properties/${propertyId}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'approved' });
  });

  // ===========================================================================
  // Workflow 6: Database-backed favourites & saved-property retrieval
  // ===========================================================================
  await suite.test('Workflow 6: Database-backed favourites, idempotency, and removal', async (t) => {
    // 6.1 Save property as student
    const saveRes = await request(app)
      .post(`/api/saved-properties/${propertyId}`)
      .set('Cookie', studentCookie);
    assert.equal(saveRes.status, 201);
    assert.equal(saveRes.body.success, true);

    // 6.2 Idempotent duplicate save
    const dupSaveRes = await request(app)
      .post(`/api/saved-properties/${propertyId}`)
      .set('Cookie', studentCookie);
    assert.equal(dupSaveRes.status, 201);
    assert.equal(dupSaveRes.body.data.isSaved, true);

    // 6.3 Retrieve saved IDs
    const idsRes = await request(app)
      .get('/api/saved-properties/ids')
      .set('Cookie', studentCookie);
    assert.equal(idsRes.status, 200);
    assert.ok(Array.isArray(idsRes.body.data) && idsRes.body.data.includes(propertyId));

    // 6.4 Retrieve full saved list
    const listRes = await request(app)
      .get('/api/saved-properties')
      .set('Cookie', studentCookie);
    assert.equal(listRes.status, 200);
    assert.ok(Array.isArray(listRes.body.data) && listRes.body.data.some(p => p.id === propertyId));

    // 6.5 Remove from favourites
    const removeRes = await request(app)
      .delete(`/api/saved-properties/${propertyId}`)
      .set('Cookie', studentCookie);
    assert.equal(removeRes.status, 200);

    const idsAfterRemove = await request(app)
      .get('/api/saved-properties/ids')
      .set('Cookie', studentCookie);
    assert.equal(idsAfterRemove.body.data.includes(propertyId), false);
  });

  // ===========================================================================
  // Workflow 7: Protected routes and role permissions (RBAC)
  // ===========================================================================
  await suite.test('Workflow 7: Protected routes and role permissions enforcement', async (t) => {
    // 7.1 Unauthenticated requests rejected with 401
    const unauthMe = await request(app).get('/api/auth/me');
    assert.equal(unauthMe.status, 401);

    const unauthAdmin = await request(app).get('/api/admin/properties');
    assert.equal(unauthAdmin.status, 401);

    // 7.2 Student blocked from admin route (403)
    const studentOnAdmin = await request(app)
      .get('/api/admin/properties')
      .set('Cookie', studentCookie);
    assert.equal(studentOnAdmin.status, 403);

    // 7.3 Student blocked from owner route (403)
    const studentOnOwner = await request(app)
      .get('/api/properties/owner/my-listings')
      .set('Cookie', studentCookie);
    assert.equal(studentOnOwner.status, 403);

    // 7.4 Room owner blocked from student saved-properties route (403)
    const ownerOnSaved = await request(app)
      .get('/api/saved-properties')
      .set('Cookie', ownerCookie);
    assert.equal(ownerOnSaved.status, 403);

    // 7.5 Room owner blocked from admin route (403)
    const ownerOnAdmin = await request(app)
      .get('/api/admin/properties')
      .set('Cookie', ownerCookie);
    assert.equal(ownerOnAdmin.status, 403);
  });

  // ===========================================================================
  // Workflow 8 & 9: Persistence, Security & Error Handling
  // ===========================================================================
  await suite.test('Workflows 8 & 9: Persistence across sessions and secure error handling', async (t) => {
    // 8.1 Re-login as student and verify profile persistence
    const reLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: studentEmail, password: studentPassword });
    assert.equal(reLogin.status, 200);
    const newCookie = reLogin.headers['set-cookie'].find(c => c.startsWith(`${COOKIE_NAME}=`));

    const checkPersist = await request(app)
      .get('/api/auth/me')
      .set('Cookie', newCookie);
    assert.equal(checkPersist.status, 200);
    assert.equal(checkPersist.body.data.user.id, studentId);

    // 9.1 Non-existent endpoint returns 404 envelope without stack trace
    const notFoundRes = await request(app).get('/api/non-existent-audit-route');
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundRes.body.success, false);
    assert.equal(notFoundRes.body.stack, undefined);

    // 9.2 SQL injection attempt in search query is safely escaped
    const injectionRes = await request(app)
      .get('/api/properties')
      .query({ search: "' OR '1'='1" });
    assert.equal(injectionRes.status, 200);
    assert.equal(injectionRes.body.success, true);

    // 9.3 CORS preflight and credentials headers regression test
    const corsPreflight = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(corsPreflight.status, 204);
    assert.equal(corsPreflight.headers['access-control-allow-origin'], 'http://localhost:5173');
    assert.equal(corsPreflight.headers['access-control-allow-credentials'], 'true');

    // 9.4 CORS loopback origin support in development (IPv4 and IPv6)
    const loopbackPreflight = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'http://127.0.0.1:5173')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(loopbackPreflight.status, 204);
    assert.equal(loopbackPreflight.headers['access-control-allow-origin'], 'http://127.0.0.1:5173');

    const ipv6LoopbackPreflight = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'http://[::1]:5173')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(ipv6LoopbackPreflight.status, 204);
    assert.equal(ipv6LoopbackPreflight.headers['access-control-allow-origin'], 'http://[::1]:5173');

    // 9.5 Disallowed origin rejection does not crash the server with 500 error
    const disallowedCors = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'http://malicious-site.example.com')
      .set('Access-Control-Request-Method', 'POST');
    assert.notEqual(disallowedCors.headers['access-control-allow-origin'], 'http://malicious-site.example.com');

    // 9.6 Arbitrary unconfigured Netlify domain is NOT granted credentialed CORS access
    const untrustedNetlifyCors = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://untrusted-site.netlify.app')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(untrustedNetlifyCors.headers['access-control-allow-origin'], undefined);
  });
});
