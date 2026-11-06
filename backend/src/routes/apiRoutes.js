const express = require('express');
const { getApiInfo, getHealthStatus } = require('../controllers/apiController');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const propertyRoutes = require('./propertyRoutes');
const adminRoutes = require('./adminRoutes');
const savedPropertyRoutes = require('./savedPropertyRoutes');
const enquiryRoutes = require('./enquiryRoutes');
const reviewRoutes = require('./reviewRoutes');
const reportRoutes = require('./reportRoutes');

const router = express.Router();

// Base API info
router.get('/', getApiInfo);

// Health check endpoint
router.get('/health', getHealthStatus);

// Authentication & Profile routes
router.use('/auth', authRoutes);
router.use('/users', userRoutes);

// Property Listings & Discovery routes
router.use('/properties', propertyRoutes);

// Saved Properties & Favourites routes
router.use('/saved-properties', savedPropertyRoutes);

// Enquiries Management routes (Student & Room Owner)
router.use('/enquiries', enquiryRoutes);

// Property Reviews & Ratings routes (Student, Teacher, Admin)
router.use('/reviews', reviewRoutes);

// Reports & Grievances routes (Student & Teacher)
router.use('/reports', reportRoutes);

// Admin Operations & Property Moderation routes
router.use('/admin', adminRoutes);

module.exports = router;
