/**
 * Input Validators for Authentication and User Profiles
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_PUBLIC_ROLES = ['student', 'teacher', 'room_owner'];

/**
 * Validates user registration payload
 */
function validateRegisterInput(data = {}) {
  const errors = [];
  const {
    full_name,
    email,
    password,
    confirm_password,
    role,
    phone,
    college_name,
    department,
    academic_year_or_designation,
    business_name,
    alternate_phone
  } = data;

  // 1. Full name validation
  if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
    errors.push('Full name is required and must be at least 2 characters.');
  }

  // 2. Email validation
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('A valid email address is required.');
  }

  // 3. Password validation
  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.push('Password must be at least 6 characters long.');
  }

  // 4. Confirm password match
  if (confirm_password !== undefined && password !== confirm_password) {
    errors.push('Passwords do not match.');
  }

  // 5. Role validation & Public Admin Prevention
  if (!role) {
    errors.push('An account role is required.');
  } else if (role.toLowerCase() === 'admin') {
    errors.push('Public registration for the admin role is not permitted.');
  } else if (!ALLOWED_PUBLIC_ROLES.includes(role.toLowerCase())) {
    errors.push(`Invalid account role. Must be one of: ${ALLOWED_PUBLIC_ROLES.join(', ')}.`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      full_name: full_name?.trim(),
      email: email?.trim().toLowerCase(),
      password,
      role: role?.toLowerCase(),
      phone: phone ? String(phone).trim() : null,
      college_name: college_name ? String(college_name).trim() : null,
      department: department ? String(department).trim() : null,
      academic_year_or_designation: academic_year_or_designation ? String(academic_year_or_designation).trim() : null,
      business_name: business_name ? String(business_name).trim() : null,
      alternate_phone: alternate_phone ? String(alternate_phone).trim() : null
    }
  };
}

/**
 * Validates user login payload
 */
function validateLoginInput(data = {}) {
  const errors = [];
  const { email, password } = data;

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('A valid email address is required.');
  }

  if (!password || typeof password !== 'string' || password.length === 0) {
    errors.push('Password is required.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      email: email?.trim().toLowerCase(),
      password
    }
  };
}

/**
 * Validates user profile update payload and strictly blocks role/privilege tampering
 */
function validateProfileUpdateInput(data = {}) {
  const errors = [];
  const sanitized = {};

  // Strictly block attempts to modify role or account status
  if (data.role !== undefined) {
    errors.push('You cannot change your account role.');
  }

  if (data.is_active !== undefined || data.is_verified !== undefined) {
    errors.push('You cannot modify account verification or activation status directly.');
  }

  if (data.email !== undefined) {
    errors.push('Email address changes are not supported through standard profile update.');
  }

  if (data.id !== undefined || data.user_id !== undefined) {
    errors.push('Account identifiers cannot be modified.');
  }

  // Permitted updates
  if (data.full_name !== undefined) {
    if (typeof data.full_name !== 'string' || data.full_name.trim().length < 2) {
      errors.push('Full name must be at least 2 characters.');
    } else {
      sanitized.full_name = data.full_name.trim();
    }
  }

  if (data.phone !== undefined) {
    sanitized.phone = data.phone ? String(data.phone).trim() : null;
  }

  // Academic profile fields
  if (data.department !== undefined) {
    sanitized.department = data.department ? String(data.department).trim() : null;
  }

  if (data.academic_year_or_designation !== undefined) {
    sanitized.academic_year_or_designation = data.academic_year_or_designation
      ? String(data.academic_year_or_designation).trim()
      : null;
  }

  if (data.college_name !== undefined) {
    sanitized.college_name = data.college_name ? String(data.college_name).trim() : null;
  }

  // Owner profile fields
  if (data.business_name !== undefined) {
    sanitized.business_name = data.business_name ? String(data.business_name).trim() : null;
  }

  if (data.alternate_phone !== undefined) {
    sanitized.alternate_phone = data.alternate_phone ? String(data.alternate_phone).trim() : null;
  }

  if (data.address !== undefined) {
    sanitized.address = data.address ? String(data.address).trim() : null;
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

module.exports = {
  validateRegisterInput,
  validateLoginInput,
  validateProfileUpdateInput
};
