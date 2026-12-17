/**
 * Input Validators for Property Listings and Search Queries
 */

const ALLOWED_PROPERTY_TYPES = ['single_room', 'shared_room', 'flat', 'pg_hostel'];
const ALLOWED_TARGET_TENANTS = ['student_only', 'teacher_only', 'any'];
const ALLOWED_FURNISHING = ['unfurnished', 'semi_furnished', 'fully_furnished'];
const ALLOWED_STATUSES = ['pending', 'approved', 'rejected', 'unavailable'];

const URL_REGEX = /^https?:\/\/[^\s$.?#].[^\s]*$/i;
const LOCAL_UPLOAD_REGEX = /^\/uploads\/properties\/prop-\d+-[0-9a-fA-F-]{36}\.(jpg|jpeg|png|webp)$/i;

function isValidImageUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return URL_REGEX.test(trimmed) || LOCAL_UPLOAD_REGEX.test(trimmed);
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates property creation payload
 */
function validateCreateProperty(data = {}) {
  const errors = [];
  const {
    title,
    description,
    address,
    city,
    state,
    postal_code,
    college_id,
    distance_to_college_km,
    property_type,
    target_tenant = 'any',
    rent_monthly,
    deposit_amount = 0,
    furnishing = 'semi_furnished',
    available_from,
    rules_and_restrictions,
    latitude,
    longitude,
    images
  } = data;

  // Protected / Unauthorized fields check
  if (data.owner_id !== undefined || data.id !== undefined) {
    errors.push('Client-supplied owner ID or property ID is not permitted.');
  }
  if (data.status !== undefined) {
    errors.push('Initial listing status cannot be set by client. New listings always start as pending.');
  }

  // 1. Title validation
  if (!title || typeof title !== 'string' || title.trim().length < 3) {
    errors.push('Title is required and must be at least 3 characters.');
  } else if (title.trim().length > 200) {
    errors.push('Title must not exceed 200 characters.');
  }

  // 2. Description validation
  if (!description || typeof description !== 'string' || description.trim().length < 10) {
    errors.push('Description is required and must be at least 10 characters.');
  }

  // 3. Address validation
  if (!address || typeof address !== 'string' || address.trim().length < 3) {
    errors.push('Address is required.');
  }

  // 4. City and State validation
  if (!city || typeof city !== 'string' || city.trim().length === 0) {
    errors.push('City is required.');
  } else if (city.trim().length > 100) {
    errors.push('City must not exceed 100 characters.');
  }

  if (!state || typeof state !== 'string' || state.trim().length === 0) {
    errors.push('State is required.');
  } else if (state.trim().length > 100) {
    errors.push('State must not exceed 100 characters.');
  }

  // 5. Postal code validation (optional)
  if (postal_code !== undefined && postal_code !== null && postal_code !== '') {
    if (typeof postal_code !== 'string' && typeof postal_code !== 'number') {
      errors.push('Postal code must be a valid string or number.');
    } else if (String(postal_code).trim().length > 20) {
      errors.push('Postal code must not exceed 20 characters.');
    }
  }

  // 6. College ID validation (optional)
  let parsedCollegeId = null;
  if (college_id !== undefined && college_id !== null && college_id !== '') {
    const cid = Number(college_id);
    if (!Number.isInteger(cid) || cid <= 0) {
      errors.push('College ID must be a valid positive integer.');
    } else {
      parsedCollegeId = cid;
    }
  }

  // 7. Distance to college (optional)
  let parsedDistance = null;
  if (distance_to_college_km !== undefined && distance_to_college_km !== null && distance_to_college_km !== '') {
    const d = Number(distance_to_college_km);
    if (isNaN(d) || d < 0 || d > 99.99) {
      errors.push('Distance to college must be a non-negative number up to 99.99 km.');
    } else {
      parsedDistance = Number(d.toFixed(2));
    }
  }

  // 8. Property type validation
  if (!property_type || !ALLOWED_PROPERTY_TYPES.includes(property_type)) {
    errors.push(`Property type is required and must be one of: ${ALLOWED_PROPERTY_TYPES.join(', ')}.`);
  }

  // 9. Target tenant validation
  if (target_tenant && !ALLOWED_TARGET_TENANTS.includes(target_tenant)) {
    errors.push(`Target tenant must be one of: ${ALLOWED_TARGET_TENANTS.join(', ')}.`);
  }

  // 10. Rent monthly validation
  const rent = Number(rent_monthly);
  if (rent_monthly === undefined || rent_monthly === null || isNaN(rent) || rent <= 0) {
    errors.push('Monthly rent is required and must be greater than zero.');
  }

  // 11. Deposit amount validation
  let deposit = 0;
  if (deposit_amount !== undefined && deposit_amount !== null && deposit_amount !== '') {
    deposit = Number(deposit_amount);
    if (isNaN(deposit) || deposit < 0) {
      errors.push('Deposit amount must be a non-negative number.');
    }
  }

  // 12. Furnishing validation
  if (furnishing && !ALLOWED_FURNISHING.includes(furnishing)) {
    errors.push(`Furnishing must be one of: ${ALLOWED_FURNISHING.join(', ')}.`);
  }

  // 13. Available from date validation (optional)
  let parsedAvailableFrom = null;
  if (available_from !== undefined && available_from !== null && available_from !== '') {
    const dateStr = String(available_from).trim();
    if (!DATE_REGEX.test(dateStr) && isNaN(Date.parse(dateStr))) {
      errors.push('Available from must be a valid date format (YYYY-MM-DD).');
    } else {
      parsedAvailableFrom = new Date(dateStr).toISOString().split('T')[0];
    }
  }

  // 14. Latitude & Longitude (optional)
  let parsedLat = null;
  let parsedLng = null;
  if (latitude !== undefined && latitude !== null && latitude !== '') {
    const lat = Number(latitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      errors.push('Latitude must be a valid number between -90 and 90.');
    } else {
      parsedLat = lat;
    }
  }

  if (longitude !== undefined && longitude !== null && longitude !== '') {
    const lng = Number(longitude);
    if (isNaN(lng) || lng < -180 || lng > 180) {
      errors.push('Longitude must be a valid number between -180 and 180.');
    } else {
      parsedLng = lng;
    }
  }

  // 15. Images array validation (optional)
  const sanitizedImages = [];
  if (images !== undefined && images !== null) {
    if (!Array.isArray(images)) {
      errors.push('Images must be an array of image objects.');
    } else {
      images.forEach((img, idx) => {
        if (!img || typeof img !== 'object') {
          errors.push(`Image item at index ${idx} must be a valid object.`);
          return;
        }

        const rawUrl = (img.image_url || img.imageUrl) ? String(img.image_url || img.imageUrl).trim() : '';
        if (!rawUrl || rawUrl.length > 500) {
          errors.push(`Image at index ${idx} must have a valid image_url up to 500 characters.`);
        } else if (!isValidImageUrl(rawUrl)) {
          errors.push(`Image at index ${idx} must be a valid HTTP or HTTPS URL or an uploaded property image path.`);
        }

        const caption = img.caption ? String(img.caption).trim().substring(0, 255) : null;
        const is_primary = img.is_primary !== undefined ? Boolean(img.is_primary) : Boolean(img.isPrimary);
        const display_order = Number.isInteger(Number(img.display_order ?? img.displayOrder))
          ? Number(img.display_order ?? img.displayOrder)
          : idx;

        sanitizedImages.push({
          image_url: rawUrl,
          caption,
          is_primary,
          display_order
        });
      });
    }
  }

  // Ensure at least one image is primary if images are supplied
  if (sanitizedImages.length > 0 && !sanitizedImages.some(img => img.is_primary)) {
    sanitizedImages[0].is_primary = true;
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      title: title ? title.trim() : '',
      description: description ? description.trim() : '',
      address: address ? address.trim() : '',
      city: city ? city.trim() : '',
      state: state ? state.trim() : '',
      postal_code: postal_code ? String(postal_code).trim() : null,
      college_id: parsedCollegeId,
      distance_to_college_km: parsedDistance,
      property_type,
      target_tenant: target_tenant || 'any',
      rent_monthly: rent,
      deposit_amount: deposit,
      furnishing: furnishing || 'semi_furnished',
      available_from: parsedAvailableFrom,
      rules_and_restrictions: rules_and_restrictions ? String(rules_and_restrictions).trim() : null,
      latitude: parsedLat,
      longitude: parsedLng,
      images: sanitizedImages
    }
  };
}

/**
 * Validates property update payload
 */
function validateUpdateProperty(data = {}) {
  const errors = [];
  const sanitized = {};

  // Strictly block modifications to protected fields
  if (data.owner_id !== undefined) {
    errors.push('You cannot transfer ownership or modify owner_id.');
  }
  if (data.id !== undefined) {
    errors.push('Property ID cannot be modified.');
  }
  if (data.status !== undefined) {
    errors.push('Listing moderation status cannot be set directly via update. Use the dedicated status endpoint.');
  }
  if (data.created_at !== undefined || data.updated_at !== undefined) {
    errors.push('Timestamp fields are managed by the database and cannot be modified.');
  }

  if (data.title !== undefined) {
    if (typeof data.title !== 'string' || data.title.trim().length < 3) {
      errors.push('Title must be at least 3 characters.');
    } else if (data.title.trim().length > 200) {
      errors.push('Title must not exceed 200 characters.');
    } else {
      sanitized.title = data.title.trim();
    }
  }

  if (data.description !== undefined) {
    if (typeof data.description !== 'string' || data.description.trim().length < 10) {
      errors.push('Description must be at least 10 characters.');
    } else {
      sanitized.description = data.description.trim();
    }
  }

  if (data.address !== undefined) {
    if (typeof data.address !== 'string' || data.address.trim().length < 3) {
      errors.push('Address is required.');
    } else {
      sanitized.address = data.address.trim();
    }
  }

  if (data.city !== undefined) {
    if (typeof data.city !== 'string' || data.city.trim().length === 0) {
      errors.push('City is required.');
    } else if (data.city.trim().length > 100) {
      errors.push('City must not exceed 100 characters.');
    } else {
      sanitized.city = data.city.trim();
    }
  }

  if (data.state !== undefined) {
    if (typeof data.state !== 'string' || data.state.trim().length === 0) {
      errors.push('State is required.');
    } else if (data.state.trim().length > 100) {
      errors.push('State must not exceed 100 characters.');
    } else {
      sanitized.state = data.state.trim();
    }
  }

  if (data.postal_code !== undefined) {
    sanitized.postal_code = data.postal_code ? String(data.postal_code).trim().substring(0, 20) : null;
  }

  if (data.college_id !== undefined) {
    if (data.college_id === null || data.college_id === '') {
      sanitized.college_id = null;
    } else {
      const cid = Number(data.college_id);
      if (!Number.isInteger(cid) || cid <= 0) {
        errors.push('College ID must be a valid positive integer.');
      } else {
        sanitized.college_id = cid;
      }
    }
  }

  if (data.distance_to_college_km !== undefined) {
    if (data.distance_to_college_km === null || data.distance_to_college_km === '') {
      sanitized.distance_to_college_km = null;
    } else {
      const d = Number(data.distance_to_college_km);
      if (isNaN(d) || d < 0 || d > 99.99) {
        errors.push('Distance to college must be a non-negative number up to 99.99 km.');
      } else {
        sanitized.distance_to_college_km = Number(d.toFixed(2));
      }
    }
  }

  if (data.property_type !== undefined) {
    if (!ALLOWED_PROPERTY_TYPES.includes(data.property_type)) {
      errors.push(`Property type must be one of: ${ALLOWED_PROPERTY_TYPES.join(', ')}.`);
    } else {
      sanitized.property_type = data.property_type;
    }
  }

  if (data.target_tenant !== undefined) {
    if (!ALLOWED_TARGET_TENANTS.includes(data.target_tenant)) {
      errors.push(`Target tenant must be one of: ${ALLOWED_TARGET_TENANTS.join(', ')}.`);
    } else {
      sanitized.target_tenant = data.target_tenant;
    }
  }

  if (data.rent_monthly !== undefined) {
    const rent = Number(data.rent_monthly);
    if (isNaN(rent) || rent <= 0) {
      errors.push('Monthly rent must be greater than zero.');
    } else {
      sanitized.rent_monthly = rent;
    }
  }

  if (data.deposit_amount !== undefined) {
    const dep = Number(data.deposit_amount);
    if (isNaN(dep) || dep < 0) {
      errors.push('Deposit amount must be a non-negative number.');
    } else {
      sanitized.deposit_amount = dep;
    }
  }

  if (data.furnishing !== undefined) {
    if (!ALLOWED_FURNISHING.includes(data.furnishing)) {
      errors.push(`Furnishing must be one of: ${ALLOWED_FURNISHING.join(', ')}.`);
    } else {
      sanitized.furnishing = data.furnishing;
    }
  }

  if (data.available_from !== undefined) {
    if (!data.available_from) {
      sanitized.available_from = null;
    } else {
      const dateStr = String(data.available_from).trim();
      if (!DATE_REGEX.test(dateStr) && isNaN(Date.parse(dateStr))) {
        errors.push('Available from must be a valid date format (YYYY-MM-DD).');
      } else {
        sanitized.available_from = new Date(dateStr).toISOString().split('T')[0];
      }
    }
  }

  if (data.rules_and_restrictions !== undefined) {
    sanitized.rules_and_restrictions = data.rules_and_restrictions ? String(data.rules_and_restrictions).trim() : null;
  }

  if (data.latitude !== undefined) {
    if (data.latitude === null || data.latitude === '') {
      sanitized.latitude = null;
    } else {
      const lat = Number(data.latitude);
      if (isNaN(lat) || lat < -90 || lat > 90) {
        errors.push('Latitude must be between -90 and 90.');
      } else {
        sanitized.latitude = lat;
      }
    }
  }

  if (data.longitude !== undefined) {
    if (data.longitude === null || data.longitude === '') {
      sanitized.longitude = null;
    } else {
      const lng = Number(data.longitude);
      if (isNaN(lng) || lng < -180 || lng > 180) {
        errors.push('Longitude must be between -180 and 180.');
      } else {
        sanitized.longitude = lng;
      }
    }
  }

  // Images update
  if (data.images !== undefined) {
    if (!Array.isArray(data.images)) {
      errors.push('Images must be an array of image objects.');
    } else {
      const sanitizedImages = [];
      data.images.forEach((img, idx) => {
        if (!img || typeof img !== 'object') {
          errors.push(`Image item at index ${idx} must be a valid object.`);
          return;
        }

        const rawUrl = img.image_url ? String(img.image_url).trim() : '';
        if (!rawUrl || rawUrl.length > 500) {
          errors.push(`Image at index ${idx} must have a valid image_url up to 500 characters.`);
        } else if (!isValidImageUrl(rawUrl)) {
          errors.push(`Image at index ${idx} must be a valid HTTP or HTTPS URL or an uploaded property image path.`);
        }

        sanitizedImages.push({
          image_url: rawUrl,
          caption: img.caption ? String(img.caption).trim().substring(0, 255) : null,
          is_primary: Boolean(img.is_primary),
          display_order: Number.isInteger(Number(img.display_order)) ? Number(img.display_order) : idx
        });
      });

      if (sanitizedImages.length > 0 && !sanitizedImages.some(img => img.is_primary)) {
        sanitizedImages[0].is_primary = true;
      }

      sanitized.images = sanitizedImages;
    }
  }

  const fieldCount = Object.keys(sanitized).length;
  if (fieldCount === 0 && errors.length === 0) {
    errors.push('At least one field must be provided to update.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validates status change action from room owner
 */
function validateStatusUpdate(data = {}) {
  const errors = [];
  const { status } = data;

  if (!status) {
    errors.push('Status is required.');
  } else if (!ALLOWED_STATUSES.includes(status)) {
    errors.push(`Invalid status. Must be one of: ${ALLOWED_STATUSES.join(', ')}.`);
  } else if (status === 'approved' || status === 'rejected') {
    errors.push('Room owners cannot set status to approved or rejected. That requires platform administration.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      status
    }
  };
}

/**
 * Validates public search and filter query parameters
 */
function validatePropertyQuery(query = {}) {
  const errors = [];
  const sanitized = {
    page: 1,
    limit: 10
  };

  // 1. Pagination
  if (query.page !== undefined && query.page !== '') {
    const p = parseInt(query.page, 10);
    if (isNaN(p) || p < 1) {
      errors.push('Page must be a positive integer.');
    } else {
      sanitized.page = p;
    }
  }

  if (query.limit !== undefined && query.limit !== '') {
    const l = parseInt(query.limit, 10);
    if (isNaN(l) || l < 1) {
      errors.push('Limit must be a positive integer.');
    } else {
      sanitized.limit = Math.min(l, 50); // Sensible maximum page size: 50
    }
  }

  // 2. Search keyword
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    sanitized.search = query.search.trim().substring(0, 100);
  } else if (query.q && typeof query.q === 'string' && query.q.trim()) {
    sanitized.search = query.q.trim().substring(0, 100);
  }

  // 3. Property Type
  if (query.property_type && query.property_type !== 'all') {
    if (!ALLOWED_PROPERTY_TYPES.includes(query.property_type)) {
      errors.push(`Invalid property_type filter. Must be one of: ${ALLOWED_PROPERTY_TYPES.join(', ')}.`);
    } else {
      sanitized.property_type = query.property_type;
    }
  }

  // 4. Rent Range
  if (query.min_rent !== undefined && query.min_rent !== '') {
    const min = Number(query.min_rent);
    if (isNaN(min) || min < 0) {
      errors.push('min_rent must be a non-negative number.');
    } else {
      sanitized.min_rent = min;
    }
  }

  if (query.max_rent !== undefined && query.max_rent !== '' && query.max_rent !== 'any') {
    const max = Number(query.max_rent);
    if (isNaN(max) || max < 0) {
      errors.push('max_rent must be a non-negative number.');
    } else {
      sanitized.max_rent = max;
    }
  }

  if (sanitized.min_rent !== undefined && sanitized.max_rent !== undefined) {
    if (sanitized.min_rent > sanitized.max_rent) {
      errors.push('min_rent cannot be greater than max_rent.');
    }
  }

  // 5. Target Tenant
  if (query.target_tenant && query.target_tenant !== 'any') {
    if (!ALLOWED_TARGET_TENANTS.includes(query.target_tenant)) {
      errors.push(`Invalid target_tenant filter. Must be one of: ${ALLOWED_TARGET_TENANTS.join(', ')}.`);
    } else {
      sanitized.target_tenant = query.target_tenant;
    }
  }

  // 6. Furnishing
  if (query.furnishing && query.furnishing !== 'all') {
    if (!ALLOWED_FURNISHING.includes(query.furnishing)) {
      errors.push(`Invalid furnishing filter. Must be one of: ${ALLOWED_FURNISHING.join(', ')}.`);
    } else {
      sanitized.furnishing = query.furnishing;
    }
  }

  // 7. College ID
  if (query.college_id !== undefined && query.college_id !== '') {
    const cid = parseInt(query.college_id, 10);
    if (isNaN(cid) || cid <= 0) {
      errors.push('college_id must be a positive integer.');
    } else {
      sanitized.college_id = cid;
    }
  }

  // 8. Maximum Security Deposit
  if (query.max_deposit !== undefined && query.max_deposit !== '' && query.max_deposit !== 'any') {
    const dep = Number(query.max_deposit);
    if (isNaN(dep) || dep < 0) {
      errors.push('max_deposit must be a non-negative number.');
    } else {
      sanitized.max_deposit = dep;
    }
  }

  // 9. Available From Date (shows properties available on or before target move-in date)
  if (query.available_from !== undefined && query.available_from !== null && String(query.available_from).trim() !== '') {
    const rawDate = String(query.available_from).trim();
    if (!DATE_REGEX.test(rawDate) || isNaN(Date.parse(rawDate))) {
      errors.push('available_from must be a valid YYYY-MM-DD date.');
    } else {
      sanitized.available_from = rawDate;
    }
  }

  // 10. Occupancy Type ('single' -> single_room/flat, 'shared' -> shared_room/pg_hostel)
  if (query.occupancy_type && query.occupancy_type !== 'all') {
    const occ = String(query.occupancy_type).trim().toLowerCase();
    if (occ !== 'single' && occ !== 'shared') {
      errors.push('occupancy_type must be one of: all, single, shared.');
    } else {
      sanitized.occupancy_type = occ;
    }
  }

  // 11. Food Availability keyword filter
  if (query.food_available !== undefined && query.food_available !== '' && query.food_available !== 'all') {
    const fv = String(query.food_available).trim().toLowerCase();
    if (fv === 'true' || fv === '1' || fv === 'yes') {
      sanitized.food_available = true;
    } else if (fv === 'false' || fv === '0' || fv === 'no') {
      sanitized.food_available = false;
    } else {
      errors.push('food_available must be true, false, or all.');
    }
  }

  // 12. Amenities keyword filters (comma-separated)
  if (query.amenity && typeof query.amenity === 'string' && query.amenity.trim()) {
    const tokens = query.amenity
      .split(',')
      .map(t => t.trim().toLowerCase())
      .filter(t => t.length >= 2 && t.length <= 32)
      .slice(0, 6);
    if (tokens.length > 0) {
      sanitized.amenities = tokens;
    }
  }

  // 13. Sorting option
  const ALLOWED_SORTS = ['newest', 'rent_asc', 'rent_desc', 'lowest_rent', 'highest_rent'];
  if (query.sort && typeof query.sort === 'string' && query.sort.trim()) {
    const s = query.sort.trim().toLowerCase();
    if (ALLOWED_SORTS.includes(s)) {
      if (s === 'lowest_rent' || s === 'rent_asc') {
        sanitized.sort = 'rent_asc';
      } else if (s === 'highest_rent' || s === 'rent_desc') {
        sanitized.sort = 'rent_desc';
      } else {
        sanitized.sort = 'newest';
      }
    } else {
      errors.push('Invalid sort option. Must be one of: newest, rent_asc, rent_desc.');
    }
  } else {
    sanitized.sort = 'newest';
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validates room-owner listing filter query parameters
 */
function validateOwnerPropertyQuery(query = {}) {
  const errors = [];
  const sanitized = {};

  if (query.status && query.status !== 'all') {
    if (!ALLOWED_STATUSES.includes(query.status)) {
      errors.push(`Invalid status filter. Must be one of: ${ALLOWED_STATUSES.join(', ')}.`);
    } else {
      sanitized.status = query.status;
    }
  }

  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    sanitized.search = query.search.trim().substring(0, 100);
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

module.exports = {
  validateCreateProperty,
  validateUpdateProperty,
  validateStatusUpdate,
  validatePropertyQuery,
  validateOwnerPropertyQuery,
  ALLOWED_PROPERTY_TYPES,
  ALLOWED_TARGET_TENANTS,
  ALLOWED_FURNISHING,
  ALLOWED_STATUSES
};
