const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_EXPIRES_IN, COOKIE_NAME, getCookieOptions } = require('../config/jwt');
const { validateRegisterInput, validateLoginInput } = require('../validators/authValidators');
const userService = require('../services/userService');

/**
 * Controller handling user registration: POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    // 1. Validate payload
    const validation = validateRegisterInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const { sanitized } = validation;

    // 2. Hash password securely
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(sanitized.password, saltRounds);

    // 3. Create user and role-specific profile in a single atomic transaction
    const userId = await userService.registerUserTransaction({
      fullName: sanitized.full_name,
      email: sanitized.email,
      phone: sanitized.phone,
      role: sanitized.role,
      passwordHash,
      profileData: {
        collegeName: sanitized.college_name,
        department: sanitized.department,
        academicYearOrDesignation: sanitized.academic_year_or_designation,
        businessName: sanitized.business_name,
        alternatePhone: sanitized.alternate_phone
      }
    });

    // 4. Retrieve complete sanitized profile
    const userProfile = await userService.getUserProfile(userId);

    // 5. Sign JWT token
    const tokenPayload = {
      id: userProfile.id,
      email: userProfile.email,
      role: userProfile.role,
      fullName: userProfile.fullName
    };
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    // 6. Set secure HTTP-only cookie
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    // 7. Return response
    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        user: userProfile,
        token
      }
    });
  } catch (error) {
    if (error.statusCode === 409 || error.code === 'DUPLICATE_EMAIL') {
      return res.status(409).json({
        success: false,
        error: 'DuplicateEmailError',
        message: 'An account with this email address already exists.',
        errors: ['An account with this email address already exists.']
      });
    }
    if (error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable. Please ensure MySQL is configured in backend/.env',
        errors: ['Database is unreachable. Please ensure MySQL is configured in backend/.env']
      });
    }
    next(error);
  }
}

/**
 * Controller handling user login: POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    // 1. Validate input
    const validation = validateLoginInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const { sanitized } = validation;

    // 2. Fetch user record
    const user = await userService.findUserByEmail(sanitized.email);
    if (!user) {
      // Intentionally generic error prevents user enumeration
      return res.status(401).json({
        success: false,
        error: 'InvalidCredentials',
        message: 'Invalid email or password.'
      });
    }

    // 3. Verify password hash
    const isPasswordValid = await bcrypt.compare(sanitized.password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'InvalidCredentials',
        message: 'Invalid email or password.'
      });
    }

    // 4. Verify account active status
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        error: 'AccountDeactivated',
        message: 'Your account has been deactivated. Please contact support.'
      });
    }

    // 5. Fetch full profile
    const userProfile = await userService.getUserProfile(user.id);

    // 6. Sign JWT token
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.full_name
    };
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    // 7. Set secure HTTP-only cookie
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: userProfile,
        token
      }
    });
  } catch (error) {
    if (error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable. Please ensure MySQL is configured in backend/.env',
        errors: ['Database is unreachable. Please ensure MySQL is configured in backend/.env']
      });
    }
    next(error);
  }
}

/**
 * Controller handling logout: POST /api/auth/logout
 */
function logout(req, res) {
  const { maxAge, ...clearOptions } = getCookieOptions();
  res.clearCookie(COOKIE_NAME, clearOptions);
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
}

/**
 * Controller retrieving authenticated user's session: GET /api/auth/me
 */
async function getMe(req, res, next) {
  try {
    const userProfile = await userService.getUserProfile(req.user.id);
    if (!userProfile) {
      return res.status(404).json({
        success: false,
        error: 'UserNotFound',
        message: 'User account not found.'
      });
    }

    if (!userProfile.isActive) {
      return res.status(403).json({
        success: false,
        error: 'AccountDeactivated',
        message: 'Your account has been deactivated. Please contact support.'
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        user: userProfile
      }
    });
  } catch (error) {
    if (error.name === 'DatabaseUnavailableError') {
      return res.status(503).json({
        success: false,
        error: 'DatabaseUnavailable',
        message: 'Database is unreachable. Please ensure MySQL is configured in backend/.env',
        errors: ['Database is unreachable. Please ensure MySQL is configured in backend/.env']
      });
    }
    next(error);
  }
}

module.exports = {
  register,
  login,
  logout,
  getMe
};
