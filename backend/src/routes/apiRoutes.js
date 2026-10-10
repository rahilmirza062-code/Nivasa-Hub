const express = require('express');
const { getApiInfo, getHealthStatus } = require('../controllers/apiController');

const router = express.Router();

// Base API info
router.get('/', getApiInfo);

// Health check endpoint
router.get('/health', getHealthStatus);

module.exports = router;
