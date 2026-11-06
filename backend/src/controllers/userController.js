const { validateProfileUpdateInput } = require('../validators/authValidators');
const userService = require('../services/userService');

/**
 * Controller retrieving authenticated user's profile: GET /api/users/profile
 */
async function getProfile(req, res, next) {
  try {
    const profile = await userService.getUserProfile(req.user.id);
    if (!profile) {
      return res.status(404).json({
        success: false,
        error: 'UserNotFound',
        message: 'User profile not found.'
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        profile
      }
    });
  } catch (error) {
    if (error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable. Please ensure MySQL is configured in backend/.env'
      });
    }
    next(error);
  }
}

/**
 * Controller updating permitted profile fields: PUT /api/users/profile
 */
async function updateProfile(req, res, next) {
  try {
    // 1. Validate update payload (blocks role/status modifications)
    const validation = validateProfileUpdateInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    // 2. Perform safe update
    const updatedProfile = await userService.updateUserProfile(req.user.id, validation.sanitized);

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        profile: updatedProfile
      }
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({
        success: false,
        error: 'UserNotFound',
        message: error.message
      });
    }
    if (error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable. Please ensure MySQL is configured in backend/.env'
      });
    }
    next(error);
  }
}

module.exports = {
  getProfile,
  updateProfile
};
