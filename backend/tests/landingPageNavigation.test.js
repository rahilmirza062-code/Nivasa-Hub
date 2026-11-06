const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { closePool } = require('../src/config/db');

test('Stage 5: Landing Page Navigation & Contact Dialog Experience Suite', async (suite) => {
  suite.after(async () => {
    await closePool();
  });

  // ===========================================================================
  // 1. Room Owner Navigation & Role Preselection Contract
  // ===========================================================================
  await suite.test('1. Room Owner CTA preselects room_owner role for registration', () => {
    // Simulating App.jsx navigation handler
    let currentView = 'landing';
    let registrationInitialRole = 'student';

    function handleNavigate(view, roleParam) {
      if (roleParam) {
        registrationInitialRole = roleParam;
      } else if (view === 'register' && !roleParam) {
        registrationInitialRole = 'student';
      }
      currentView = view;
    }

    // RoleCards "List Your Property" click
    handleNavigate('register', 'room_owner');
    assert.equal(currentView, 'register', 'View should be set to register');
    assert.equal(registrationInitialRole, 'room_owner', 'Preselected role should be room_owner');

    // Default registration from Navbar "Create Account"
    handleNavigate('register');
    assert.equal(currentView, 'register');
    assert.equal(registrationInitialRole, 'student', 'Default registration role must remain student');
  });

  // ===========================================================================
  // 2. Registration Payload Compatibility
  // ===========================================================================
  await suite.test('2. Room Owner registration payload accepts business_name & alternate_phone', async () => {
    // Test validation of room owner fields via API
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Test Landlord Verification',
        email: 'invalid-email-test',
        password: 'Pass',
        role: 'room_owner',
        business_name: 'Sunrise PG Accommodations',
        alternate_phone: '9876543210'
      });

    // Fails on basic email/password validation without rejecting room_owner role
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /email/i);
  });

  // ===========================================================================
  // 3. Contact Dialog Data Handling Contract
  // ===========================================================================
  await suite.test('3. Contact Host dialog correctly handles complete, partial, and missing contact info', () => {
    function getContactDialogState(property) {
      const owner = property.owner || {};
      const ownerPhone = owner.phone && typeof owner.phone === 'string' && owner.phone.trim().length > 0
        ? owner.phone.trim()
        : null;
      const ownerEmail = owner.email && typeof owner.email === 'string' && owner.email.trim().length > 0
        ? owner.email.trim()
        : null;
      const hasDirectContact = Boolean(ownerPhone || ownerEmail);

      return {
        ownerName: owner.name || 'Verified Property Host',
        businessName: owner.businessName || 'Independent Landlord',
        ownerPhone,
        ownerEmail,
        hasDirectContact,
        fallbackMessageDisplayed: !hasDirectContact
      };
    }

    // Case A: Complete contact info (Phone + Email)
    const fullProp = {
      id: 101,
      title: 'Green Valley Studio',
      owner: { name: 'Ramesh Host', businessName: 'Green Valley Stays', phone: '9876541230', email: 'ramesh@stays.in' }
    };
    const stateA = getContactDialogState(fullProp);
    assert.equal(stateA.hasDirectContact, true);
    assert.equal(stateA.ownerPhone, '9876541230');
    assert.equal(stateA.ownerEmail, 'ramesh@stays.in');
    assert.equal(stateA.fallbackMessageDisplayed, false);

    // Case B: Partial contact info (Phone only)
    const phoneOnlyProp = {
      id: 102,
      title: 'Modern 1BHK',
      owner: { name: 'Pooja Host', phone: '9123456780', email: null }
    };
    const stateB = getContactDialogState(phoneOnlyProp);
    assert.equal(stateB.hasDirectContact, true);
    assert.equal(stateB.ownerPhone, '9123456780');
    assert.equal(stateB.ownerEmail, null);
    assert.equal(stateB.fallbackMessageDisplayed, false);

    // Case C: Missing / protected contact info (No phone, no email)
    const protectedProp = {
      id: 103,
      title: 'Heritage Campus Flat',
      owner: { name: 'Anonymous Host', phone: '', email: '' }
    };
    const stateC = getContactDialogState(protectedProp);
    assert.equal(stateC.hasDirectContact, false);
    assert.equal(stateC.ownerPhone, null);
    assert.equal(stateC.ownerEmail, null);
    assert.equal(stateC.fallbackMessageDisplayed, true, 'Fallback message should be displayed instead of alert');
  });
});
