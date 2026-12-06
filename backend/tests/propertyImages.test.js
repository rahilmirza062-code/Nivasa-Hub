const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const app = require('../src/app');
const { pool, closePool } = require('../src/config/db');
const { JWT_SECRET } = require('../src/config/jwt');
const {
  detectImageFormat,
  validateImageBuffer,
  containsScriptContent
} = require('../src/utils/fileValidation');
const storageService = require('../src/services/storageService');

// Minimal valid sample image buffers for testing
const VALID_JPEG_BUFFER = Buffer.from([
  0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46,
  0x00, 0x01, 0x01, 0x01, 0x00, 0x60, 0x00, 0x60, 0x00, 0x00,
  0xFF, 0xD9
]);

const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
  0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89
]);

const VALID_WEBP_BUFFER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
  0x18, 0x00, 0x00, 0x00, 0x30, 0x01, 0x00, 0x9D,
  0x01, 0x2A, 0x01, 0x00, 0x01, 0x00, 0x02, 0x00,
  0x34, 0x25, 0xA4, 0x00, 0x03, 0x70, 0x00, 0xFE
]);

test('Stage 12: Direct Property Image Upload System Test Suite', async (suite) => {
  const createdUserIds = [];
  const createdPropertyIds = [];
  const savedTestFilePaths = [];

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

  let owner1, owner1Token;
  let owner2, owner2Token;
  let studentUser, studentToken;
  let teacherUser, teacherToken;
  let adminUser, adminToken;
  let testProperty;

  suite.before(async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 8);
    const timestamp = Date.now();

    // 1. Create Room Owner 1
    const [o1Res] = await pool.execute(
      `INSERT INTO users (full_name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, 'room_owner', 1)`,
      [`Test Owner 1 ${timestamp}`, `testowner1_${timestamp}@example.com`, passwordHash]
    );
    owner1 = { id: o1Res.insertId, email: `testowner1_${timestamp}@example.com`, role: 'room_owner', full_name: 'Test Owner 1' };
    owner1Token = generateTestToken(owner1);
    createdUserIds.push(owner1.id);

    // 2. Create Room Owner 2 (for unauthorized access test)
    const [o2Res] = await pool.execute(
      `INSERT INTO users (full_name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, 'room_owner', 1)`,
      [`Test Owner 2 ${timestamp}`, `testowner2_${timestamp}@example.com`, passwordHash]
    );
    owner2 = { id: o2Res.insertId, email: `testowner2_${timestamp}@example.com`, role: 'room_owner', full_name: 'Test Owner 2' };
    owner2Token = generateTestToken(owner2);
    createdUserIds.push(owner2.id);

    // 3. Create Student
    const [stRes] = await pool.execute(
      `INSERT INTO users (full_name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, 'student', 1)`,
      [`Test Student ${timestamp}`, `teststudent_${timestamp}@example.com`, passwordHash]
    );
    studentUser = { id: stRes.insertId, email: `teststudent_${timestamp}@example.com`, role: 'student', full_name: 'Test Student' };
    studentToken = generateTestToken(studentUser);
    createdUserIds.push(studentUser.id);

    // 4. Create Teacher
    const [teRes] = await pool.execute(
      `INSERT INTO users (full_name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, 'teacher', 1)`,
      [`Test Teacher ${timestamp}`, `testteacher_${timestamp}@example.com`, passwordHash]
    );
    teacherUser = { id: teRes.insertId, email: `testteacher_${timestamp}@example.com`, role: 'teacher', full_name: 'Test Teacher' };
    teacherToken = generateTestToken(teacherUser);
    createdUserIds.push(teacherUser.id);

    // 5. Create Admin
    const [adRes] = await pool.execute(
      `INSERT INTO users (full_name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, 'admin', 1)`,
      [`Test Admin ${timestamp}`, `testadmin_${timestamp}@example.com`, passwordHash]
    );
    adminUser = { id: adRes.insertId, email: `testadmin_${timestamp}@example.com`, role: 'admin', full_name: 'Test Admin' };
    adminToken = generateTestToken(adminUser);
    createdUserIds.push(adminUser.id);

    // 6. Create a clean test property owned by Owner 1 (initially with 0 images)
    const [propRes] = await pool.execute(
      `INSERT INTO properties (
        owner_id, title, description, address, city, state, postal_code,
        property_type, target_tenant, rent_monthly, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'single_room', 'any', 8000.00, 'approved')`,
      [
        owner1.id,
        `Image Upload Test Property ${timestamp}`,
        'Property dedicated for testing direct image upload features.',
        '123 Test Street',
        'Pune',
        'Maharashtra',
        '411001'
      ]
    );
    testProperty = { id: propRes.insertId, owner_id: owner1.id };
    createdPropertyIds.push(testProperty.id);
  });

  suite.after(async () => {
    // Clean up created property images and records
    for (const propId of createdPropertyIds) {
      const [imgs] = await pool.execute('SELECT image_url FROM property_images WHERE property_id = ?', [propId]);
      for (const img of imgs) {
        await storageService.deletePropertyImageFile(img.image_url);
      }
      await pool.execute('DELETE FROM property_images WHERE property_id = ?', [propId]);
      await pool.execute('DELETE FROM properties WHERE id = ?', [propId]);
    }

    // Clean up any extra saved test files
    for (const filePath of savedTestFilePaths) {
      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch (_) {}
      }
    }

    // Clean up created users
    for (const uid of createdUserIds) {
      await pool.execute('DELETE FROM users WHERE id = ?', [uid]);
    }

    await closePool();
  });

  // ---------------------------------------------------------------------------
  // Unit Tests: Buffer Signature & File Validation
  // ---------------------------------------------------------------------------
  await suite.test('Unit: detectImageFormat correctly identifies JPEG, PNG, and WebP', () => {
    assert.equal(detectImageFormat(VALID_JPEG_BUFFER), 'jpeg');
    assert.equal(detectImageFormat(VALID_PNG_BUFFER), 'png');
    assert.equal(detectImageFormat(VALID_WEBP_BUFFER), 'webp');
    assert.equal(detectImageFormat(Buffer.from('GIF89a12345678')), null);
    assert.equal(detectImageFormat(Buffer.from('Not an image file buffer at all')), null);
  });

  await suite.test('Unit: validateImageBuffer rejects mismatching extensions', () => {
    const result = validateImageBuffer(VALID_PNG_BUFFER, 'photo.jpg');
    assert.equal(result.isValid, false);
    assert.match(result.error, /does not match actual image format/);
  });

  await suite.test('Unit: validateImageBuffer rejects malicious embedded scripts or SVGs', () => {
    const svgBuffer = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const result = validateImageBuffer(svgBuffer, 'image.png');
    assert.equal(result.isValid, false);

    assert.equal(containsScriptContent(svgBuffer), true);
    assert.equal(containsScriptContent(VALID_JPEG_BUFFER), false);
  });

  await suite.test('Unit: validateImageBuffer rejects buffers exceeding 5 MB limit', () => {
    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024);
    oversizedBuffer[0] = 0xFF;
    oversizedBuffer[1] = 0xD8;
    oversizedBuffer[2] = 0xFF;

    const result = validateImageBuffer(oversizedBuffer, 'huge.jpg');
    assert.equal(result.isValid, false);
    assert.match(result.error, /exceeds maximum permitted limit of 5 MB/);
  });

  await suite.test('Unit: storageService prevents path traversal during save and delete', async () => {
    await assert.rejects(
      async () => {
        await storageService.savePropertyImageFile(VALID_JPEG_BUFFER, -1, 'jpg');
      },
      /Invalid property ID/
    );

    const deleteTraversalResult = await storageService.deletePropertyImageFile('../../etc/passwd');
    assert.equal(deleteTraversalResult, false);

    const deleteExternalResult = await storageService.deletePropertyImageFile('https://images.unsplash.com/photo-1234');
    assert.equal(deleteExternalResult, false);

    const deleteUnconfiguredCloud = await storageService.deletePropertyImageFile(
      'https://res.cloudinary.com/demo/image/upload/v123/nivasa_hub/properties/prop-1-abc.jpg'
    );
    assert.equal(deleteUnconfiguredCloud, false);
  });

  await suite.test('Unit: production refuses local disk fallback when Cloudinary is not configured', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevName = process.env.CLOUDINARY_CLOUD_NAME;
    const prevKey = process.env.CLOUDINARY_API_KEY;
    const prevSecret = process.env.CLOUDINARY_API_SECRET;
    try {
      delete process.env.CLOUDINARY_CLOUD_NAME;
      delete process.env.CLOUDINARY_API_KEY;
      delete process.env.CLOUDINARY_API_SECRET;
      assert.equal(storageService.isCloudinaryConfigured(), false);

      process.env.NODE_ENV = 'production';
      await assert.rejects(
        async () => {
          await storageService.savePropertyImageFile(VALID_JPEG_BUFFER, 1, 'jpg');
        },
        (err) => err.statusCode === 503 && err.code === 'CLOUD_STORAGE_NOT_CONFIGURED'
      );
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevName !== undefined) process.env.CLOUDINARY_CLOUD_NAME = prevName;
      if (prevKey !== undefined) process.env.CLOUDINARY_API_KEY = prevKey;
      if (prevSecret !== undefined) process.env.CLOUDINARY_API_SECRET = prevSecret;
    }
  });

  // ---------------------------------------------------------------------------
  // Phase 4E Specific Testing Scenarios (1 to 12)
  // ---------------------------------------------------------------------------
  let imageId1, imageId2, imageId3;

  // Scenario 1: Create a property and upload multiple images
  await suite.test('Scenario 1: Create a property and upload multiple images', async () => {
    // 1. Create a new property via POST /api/properties
    const createRes = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        title: 'Scenario 1 New Listing',
        description: 'Testing creation and multiple image upload workflow.',
        address: '456 Campus Way',
        city: 'Pune',
        state: 'Maharashtra',
        property_type: 'single_room',
        target_tenant: 'student_only',
        rent_monthly: 9500
      });

    assert.equal(createRes.status, 201);
    const newPropId = createRes.body.data.property.id;
    createdPropertyIds.push(newPropId);

    // 2. Upload multiple images to newly created property
    const uploadRes = await request(app)
      .post(`/api/properties/${newPropId}/images`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .attach('images', VALID_JPEG_BUFFER, 'bedroom.jpg')
      .attach('images', VALID_PNG_BUFFER, 'living_room.png')
      .field('captions', JSON.stringify(['Main Bedroom', 'Living Area']));

    assert.equal(uploadRes.status, 201);
    assert.equal(uploadRes.body.success, true);
    assert.equal(uploadRes.body.data.uploaded.length, 2);
    // First uploaded is primary
    assert.equal(uploadRes.body.data.uploaded[0].isPrimary, true);
    assert.equal(uploadRes.body.data.uploaded[1].isPrimary, false);
    assert.equal(uploadRes.body.data.totalCount, 2);
  });

  // Scenario 2: Edit a property and upload additional images
  await suite.test('Scenario 2: Edit a property and upload additional images', async () => {
    // 1. Update testProperty details via PUT /api/properties/:id
    const updateRes = await request(app)
      .put(`/api/properties/${testProperty.id}`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        title: 'Updated Test Property Title',
        description: 'Updated description for testing image uploads.'
      });
    assert.equal(updateRes.status, 200);

    // 2. Upload images to testProperty
    const uploadRes = await request(app)
      .post(`/api/properties/${testProperty.id}/images`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .attach('images', VALID_JPEG_BUFFER, 'room_view1.jpg')
      .attach('images', VALID_PNG_BUFFER, 'kitchen_view2.png')
      .attach('images', VALID_WEBP_BUFFER, 'balcony_view3.webp');

    assert.equal(uploadRes.status, 201);
    assert.equal(uploadRes.body.data.uploaded.length, 3);
    assert.equal(uploadRes.body.data.totalCount, 3);

    imageId1 = uploadRes.body.data.uploaded[0].id;
    imageId2 = uploadRes.body.data.uploaded[1].id;
    imageId3 = uploadRes.body.data.uploaded[2].id;

    // Track saved files for cleanup
    for (const img of uploadRes.body.data.uploaded) {
      const diskPath = path.resolve(storageService.getUploadsDirectory(), path.basename(img.imageUrl));
      assert.equal(fs.existsSync(diskPath), true);
      savedTestFilePaths.push(diskPath);
    }
  });

  // Scenario 3: Upload an invalid file
  await suite.test('Scenario 3: Upload an invalid file (non-image or spoofed file) is rejected', async () => {
    const fakeBuffer = Buffer.from('Plain text contents inside fake file');
    const res = await request(app)
      .post(`/api/properties/${testProperty.id}/images`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .attach('images', fakeBuffer, 'fake.jpg');

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /Unsupported file format/i);
  });

  // Scenario 4: Upload a file larger than 5 MB
  await suite.test('Scenario 4: Upload a file larger than 5 MB is rejected', async () => {
    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024);
    oversizedBuffer[0] = 0xFF;
    oversizedBuffer[1] = 0xD8;
    oversizedBuffer[2] = 0xFF;

    const res = await request(app)
      .post(`/api/properties/${testProperty.id}/images`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .attach('images', oversizedBuffer, 'oversized.jpg');

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /exceed/i);
  });

  // Scenario 5: Attempt to exceed 10 images
  await suite.test('Scenario 5: Attempt to exceed 10 images is rejected', async () => {
    // Current count is 3. Adding 8 more images would total 11 > 10.
    const [countRows] = await pool.execute('SELECT COUNT(*) as c FROM property_images WHERE property_id = ?', [testProperty.id]);
    const current = countRows[0].c;
    assert.equal(current, 3);

    // Insert mock rows up to 10
    for (let i = 0; i < 7; i++) {
      await pool.execute(
        `INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
         VALUES (?, ?, ?, 0, ?)`,
        [testProperty.id, `https://example.com/mock-fill-${i}.jpg`, `Mock ${i}`, 10 + i]
      );
    }

    // Now has 10 images. Attempting to upload 1 more must be rejected
    const res = await request(app)
      .post(`/api/properties/${testProperty.id}/images`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .attach('images', VALID_JPEG_BUFFER, 'overflow.jpg');

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /maximum allowed images/i);

    // Clean up mock rows
    await pool.execute(
      `DELETE FROM property_images WHERE property_id = ? AND image_url LIKE 'https://example.com/mock-fill-%'`,
      [testProperty.id]
    );
  });

  // Scenario 6: Set a different primary image
  await suite.test('Scenario 6: Set a different primary image', async () => {
    // Make imageId2 the primary cover
    const res = await request(app)
      .patch(`/api/properties/${testProperty.id}/images/${imageId2}/primary`)
      .set('Authorization', `Bearer ${owner1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.primaryImageId, imageId2);

    // Verify imageId2 has is_primary = 1, imageId1 has is_primary = 0
    const [rows] = await pool.execute(
      'SELECT id, is_primary FROM property_images WHERE property_id = ?',
      [testProperty.id]
    );
    const row1 = rows.find(r => r.id === imageId1);
    const row2 = rows.find(r => r.id === imageId2);
    assert.equal(Boolean(row1.is_primary), false);
    assert.equal(Boolean(row2.is_primary), true);
  });

  // Scenario 7: Delete a non-primary image
  await suite.test('Scenario 7: Delete a non-primary image', async () => {
    // imageId3 is currently non-primary
    const res = await request(app)
      .delete(`/api/properties/${testProperty.id}/images/${imageId3}`)
      .set('Authorization', `Bearer ${owner1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.deletedImageId, imageId3);

    // Verify imageId3 is gone from database
    const [rows] = await pool.execute('SELECT id FROM property_images WHERE id = ?', [imageId3]);
    assert.equal(rows.length, 0);

    // imageId2 should still be primary
    const [primaryRows] = await pool.execute('SELECT id FROM property_images WHERE property_id = ? AND is_primary = 1', [testProperty.id]);
    assert.equal(primaryRows[0].id, imageId2);
  });

  // Scenario 8: Delete the primary image (auto-promotes remaining image)
  await suite.test('Scenario 8: Delete the primary image auto-promotes remaining image', async () => {
    // imageId2 is currently primary. Deleting it should auto-promote imageId1 to primary!
    const res = await request(app)
      .delete(`/api/properties/${testProperty.id}/images/${imageId2}`)
      .set('Authorization', `Bearer ${owner1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);

    // Verify imageId1 is now promoted to primary
    const [rows] = await pool.execute('SELECT id, is_primary FROM property_images WHERE id = ?', [imageId1]);
    assert.equal(Boolean(rows[0].is_primary), true);
  });

  // Scenario 9: Reorder images
  await suite.test('Scenario 9: Reorder images via PATCH /api/properties/:id/images/order', async () => {
    // Upload a second image so we have 2 images to reorder
    const uploadRes = await request(app)
      .post(`/api/properties/${testProperty.id}/images`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .attach('images', VALID_PNG_BUFFER, 'study_area.png');
    assert.equal(uploadRes.status, 201);
    const newImageId = uploadRes.body.data.uploaded[0].id;

    const reorderRes = await request(app)
      .patch(`/api/properties/${testProperty.id}/images/order`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        order: [
          { id: newImageId, displayOrder: 0 },
          { id: imageId1, displayOrder: 1 }
        ]
      });

    assert.equal(reorderRes.status, 200);
    assert.equal(reorderRes.body.success, true);
    assert.equal(reorderRes.body.data.reordered, true);

    // Verify orders in MySQL
    const [rows] = await pool.execute('SELECT id, display_order FROM property_images WHERE property_id = ? ORDER BY display_order ASC', [testProperty.id]);
    assert.equal(rows[0].id, newImageId);
    assert.equal(rows[1].id, imageId1);
  });

  // Scenario 10: Verify uploaded images on public property cards and detail pages
  await suite.test('Scenario 10: Verify uploaded images appear on public property cards and detail pages', async () => {
    // Ensure property is approved so it appears on public listing cards
    await pool.execute("UPDATE properties SET status = 'approved' WHERE id = ?", [testProperty.id]);

    // 1. GET /api/properties (public cards discovery)
    const listRes = await request(app).get('/api/properties');
    assert.equal(listRes.status, 200);
    const card = listRes.body.data.find(p => p.id === testProperty.id);
    assert.ok(card);
    assert.match(card.primaryImageUrl, /^\/uploads\/properties\//);

    // 2. GET /api/properties/:id (property details)
    const detailRes = await request(app).get(`/api/properties/${testProperty.id}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.property.images.length, 2);
    assert.match(detailRes.body.data.property.images[0].imageUrl, /^\/uploads\/properties\//);

    // 3. GET /api/properties/:id/images (gallery images endpoint)
    const galleryRes = await request(app).get(`/api/properties/${testProperty.id}/images`);
    assert.equal(galleryRes.status, 200);
    assert.equal(galleryRes.body.data.count, 2);
  });

  // Scenario 11: Verify another room owner cannot manage someone else's images
  await suite.test('Scenario 11: Another room owner is blocked (403) from managing someone else\'s images', async () => {
    // Owner 2 tries to upload to Owner 1's property
    const uploadRes = await request(app)
      .post(`/api/properties/${testProperty.id}/images`)
      .set('Authorization', `Bearer ${owner2Token}`)
      .attach('images', VALID_JPEG_BUFFER, 'intruder.jpg');
    assert.equal(uploadRes.status, 403);
    assert.equal(uploadRes.body.success, false);

    // Owner 2 tries to set primary on Owner 1's property
    const primaryRes = await request(app)
      .patch(`/api/properties/${testProperty.id}/images/${imageId1}/primary`)
      .set('Authorization', `Bearer ${owner2Token}`);
    assert.equal(primaryRes.status, 403);

    // Owner 2 tries to delete image from Owner 1's property
    const deleteRes = await request(app)
      .delete(`/api/properties/${testProperty.id}/images/${imageId1}`)
      .set('Authorization', `Bearer ${owner2Token}`);
    assert.equal(deleteRes.status, 403);

    // Owner 2 tries to reorder images on Owner 1's property
    const reorderRes = await request(app)
      .patch(`/api/properties/${testProperty.id}/images/order`)
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({ order: [{ id: imageId1, displayOrder: 0 }] });
    assert.equal(reorderRes.status, 403);
  });

  // Scenario 12: Verify students and teachers cannot access owner image management
  await suite.test('Scenario 12: Students and teachers are blocked (403) from owner image management', async () => {
    // Student blocked
    const studentUploadRes = await request(app)
      .post(`/api/properties/${testProperty.id}/images`)
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('images', VALID_JPEG_BUFFER, 'student.jpg');
    assert.equal(studentUploadRes.status, 403);

    const studentDeleteRes = await request(app)
      .delete(`/api/properties/${testProperty.id}/images/${imageId1}`)
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(studentDeleteRes.status, 403);

    // Teacher blocked
    const teacherUploadRes = await request(app)
      .post(`/api/properties/${testProperty.id}/images`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .attach('images', VALID_JPEG_BUFFER, 'teacher.jpg');
    assert.equal(teacherUploadRes.status, 403);

    const teacherDeleteRes = await request(app)
      .delete(`/api/properties/${testProperty.id}/images/${imageId1}`)
      .set('Authorization', `Bearer ${teacherToken}`);
    assert.equal(teacherDeleteRes.status, 403);
  });

  // ---------------------------------------------------------------------------
  // Static File Serving with Hardened Headers
  // ---------------------------------------------------------------------------
  await suite.test('Integration: Static serving /uploads/properties/:filename serves file with security headers', async () => {
    const [imgRow] = await pool.execute(
      'SELECT image_url FROM property_images WHERE id = ?',
      [imageId1]
    );
    const relativeUrl = imgRow[0].image_url;

    const res = await request(app).get(relativeUrl);
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.match(res.headers['content-security-policy'], /sandbox/);
    assert.equal(res.headers['cross-origin-resource-policy'], 'cross-origin');

    // POST to static route should return 405 Method Not Allowed
    const postRes = await request(app).post(relativeUrl);
    assert.equal(postRes.status, 405);
  });
});
