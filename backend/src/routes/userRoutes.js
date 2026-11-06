const express = require('express');
const userController = require('../controllers/userController');
const { authenticateToken, requireRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Authenticated user profile routes
router.get('/profile', authenticateToken, userController.getProfile);
router.put('/profile', authenticateToken, userController.updateProfile);

// Admin-only protected route for RBAC verification
router.get('/admin-access', authenticateToken, requireRoles('admin'), (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Authorized admin access confirmed',
    adminUser: {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role
    }
  });
});

module.exports = router;
