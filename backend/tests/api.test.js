const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { closePool } = require('../src/config/db');

test('API Endpoints Test Suite', async (t) => {
  t.after(async () => {
    await closePool();
  });

  await t.test('GET /api returns API information', async () => {
    const res = await request(app).get('/api');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.name, 'Nivasa Hub API');
    assert.equal(typeof res.body.version, 'string');
    assert.ok(res.body.endpoints);
    assert.equal(res.body.endpoints.health, '/api/health');
  });

  await t.test('GET /api/health returns health status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, 'ok');
    assert.ok(res.body.database);
    assert.equal(typeof res.body.database.connected, 'boolean');
    assert.equal(typeof res.body.uptimeSeconds, 'number');
  });

  await t.test('GET /api/unknown-endpoint returns 404 Not Found', async () => {
    const res = await request(app).get('/api/non-existent-endpoint');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'Not Found');
  });
});
