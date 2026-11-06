const express = require('express');
const savedPropertyController = require('../controllers/savedPropertyController');
const { authenticateToken, requireRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Strict security: Require authentication and restrict to student and teacher roles
router.use(authenticateToken);
router.use(requireRoles('student', 'teacher'));

// -----------------------------------------------------------------------------
// Saved Properties & Favourites Endpoints
// Note: /ids and /sync must precede /:propertyId to avoid parameter collision
// -----------------------------------------------------------------------------

// GET /api/saved-properties/ids - Return array of saved property IDs for heart-button state
router.get('/ids', savedPropertyController.getSavedPropertyIds);

// POST /api/saved-properties/sync - Safely migrate/sync local favorites
router.post('/sync', savedPropertyController.syncLocalProperties);

// GET /api/saved-properties - List the authenticated user's saved, approved properties
router.get('/', savedPropertyController.getSavedProperties);

// POST /api/saved-properties/:propertyId - Save a property to favorites
router.post('/:propertyId', savedPropertyController.saveProperty);

// DELETE /api/saved-properties/:propertyId - Remove a saved property from favorites
router.delete('/:propertyId', savedPropertyController.removeSavedProperty);

module.exports = router;
