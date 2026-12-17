/**
 * Normalizes VITE_API_BASE_URL across local dev and production (Netlify -> Render).
 * - Falls back to '/api' for local Vite dev proxy.
 * - Strips trailing slashes.
 * - If a full http(s) origin is provided without a path (e.g. https://app.onrender.com),
 *   automatically appends '/api' so REST routes do not 404.
 */
export function normalizeApiBaseUrl(rawUrl) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return '/api';

  const clean = trimmed.replace(/\/+$/, '');
  if (!clean) return '/api';

  if (/^https?:\/\//i.test(clean)) {
    try {
      const parsed = new URL(clean);
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      if (!cleanPath || cleanPath === '/') {
        return `${parsed.origin}/api`;
      }
      return `${parsed.origin}${cleanPath}`;
    } catch (_) {
      return clean;
    }
  }

  return clean.startsWith('/') ? clean : `/${clean}`;
}

const rawBaseUrl =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) || '/api';
const API_BASE_URL = normalizeApiBaseUrl(rawBaseUrl);

/**
 * Builds the final request URL cleanly without double slashes or duplicate /api/api prefixes.
 */
export function buildApiUrl(endpoint, baseUrl = API_BASE_URL) {
  const normalizedBase = normalizeApiBaseUrl(baseUrl);
  let cleanEndpoint = endpoint && !endpoint.startsWith('/') ? `/${endpoint}` : (endpoint || '');
  if (normalizedBase.endsWith('/api') && (cleanEndpoint === '/api' || cleanEndpoint.startsWith('/api/'))) {
    cleanEndpoint = cleanEndpoint.slice(4);
  }
  return `${normalizedBase}${cleanEndpoint}`;
}

function getStatusErrorMessage(status) {
  switch (status) {
    case 400:
    case 422:
      return 'Submitted data failed validation. Please review your input and try again.';
    case 401:
      return 'Authentication required or session expired. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'Requested API endpoint or resource was not found.';
    case 429:
      return 'Too many requests sent in a short time. Please wait a moment and try again.';
    case 500:
    case 502:
    case 503:
    case 504:
      return 'Unable to connect to backend server. The server may be waking up or restarting — please try again shortly.';
    default:
      return `Request failed with status ${status}.`;
  }
}

function looksLikeHtmlDocument(contentType, bodyText) {
  if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
    return true;
  }
  const head = (bodyText || '').trimStart().slice(0, 64).toLowerCase();
  return head.startsWith('<!doctype html') || head.startsWith('<html');
}

function buildHtmlFallbackMessage(url, status, baseUrl = API_BASE_URL) {
  const isHostedNonLocal =
    typeof window !== 'undefined' &&
    window.location &&
    window.location.hostname &&
    !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

  if (baseUrl === '/api' && isHostedNonLocal) {
    return `API request to ${url} received an HTML page (HTTP ${status}) instead of JSON. Set VITE_API_BASE_URL to your deployed backend URL (ending in /api) in Netlify Environment Variables and trigger a fresh build.`;
  }

  return `Server returned an unexpected HTML response (HTTP ${status}) from ${url} instead of JSON. Verify VITE_API_BASE_URL points to the backend API and that the backend service is running.`;
}

/**
 * Resolves property image URLs safely across both development and production.
 * Handles full remote URLs (Cloudinary, Unsplash) and relative local uploads.
 * If VITE_API_BASE_URL is a full cloud backend URL (e.g. on Render), relative
 * /uploads paths are prefixed with the backend origin so images render cleanly on Netlify.
 *
 * @param {string} url - Image URL or relative path
 * @returns {string} Fully-qualified or relative image URL
 */
export function getImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  if (trimmed.startsWith('/uploads')) {
    if (API_BASE_URL.startsWith('http://') || API_BASE_URL.startsWith('https://')) {
      try {
        const backendOrigin = new URL(API_BASE_URL).origin;
        return `${backendOrigin}${trimmed}`;
      } catch (_) { }
    }
  }
  return trimmed;
}

export { API_BASE_URL };

/**
 * Parses a Fetch Response safely without throwing on empty bodies or HTML error/fallback pages.
 */
export async function parseApiResponse(response, url, baseUrl = API_BASE_URL) {
  const contentType = (response.headers?.get('content-type') || '').toLowerCase();

  if (response.status === 204 || response.status === 205) {
    return {
      success: response.ok,
      status: response.status,
      data: null
    };
  }

  const rawText = await response.text().catch(() => '');
  const trimmedText = rawText.trim();
  const isHtml = looksLikeHtmlDocument(contentType, trimmedText);

  let data = null;
  let jsonParseFailed = false;

  if (trimmedText && !isHtml) {
    const expectsJson =
      contentType.includes('application/json') ||
      contentType.includes('+json') ||
      trimmedText.startsWith('{') ||
      trimmedText.startsWith('[');

    if (expectsJson) {
      try {
        data = JSON.parse(trimmedText);
      } catch (_) {
        jsonParseFailed = true;
      }
    }
  }

  if (!response.ok) {
    let errorMessage = data?.message || data?.error;
    if (!errorMessage) {
      errorMessage = isHtml
        ? buildHtmlFallbackMessage(url, response.status, baseUrl)
        : getStatusErrorMessage(response.status);
    }

    const errorsList = Array.isArray(data?.errors) && data.errors.length > 0
      ? data.errors
      : [errorMessage];

    return {
      success: false,
      status: response.status,
      error: data?.error || (isHtml ? 'InvalidHtmlResponse' : 'RequestError'),
      message: errorMessage,
      errors: errorsList
    };
  }

  if (isHtml) {
    const htmlMsg = buildHtmlFallbackMessage(url, response.status, baseUrl);
    return {
      success: false,
      status: response.status,
      error: 'InvalidHtmlResponse',
      message: htmlMsg,
      errors: [htmlMsg]
    };
  }

  if (!trimmedText) {
    return {
      success: true,
      status: response.status,
      data: null
    };
  }

  if (jsonParseFailed || data === null) {
    const invalidMsg = `Received an invalid non-JSON response (HTTP ${response.status}) from ${url}.`;
    return {
      success: false,
      status: response.status,
      error: 'InvalidResponse',
      message: invalidMsg,
      errors: [invalidMsg]
    };
  }

  return {
    success: true,
    status: response.status,
    ...data
  };
}

/**
 * Standard fetch wrapper that handles credentials, authorization headers, and error envelopes
 */
async function apiRequest(endpoint, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('nivasa_auth_token') : null;
  const authHeader = token ? { 'Authorization': `Bearer ${token}` } : {};

  const defaultHeaders = {
    'Accept': 'application/json',
    ...authHeader,
    ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {})
  };

  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers
    },
    // Required to send and receive secure HTTP-only cookies
    credentials: 'include'
  };

  const url = buildApiUrl(endpoint, API_BASE_URL);

  try {
    const response = await fetch(url, config);
    return await parseApiResponse(response, url, API_BASE_URL);
  } catch (error) {
    const isFetchFail = error?.name === 'TypeError' ||
      (error?.message && (error.message.toLowerCase().includes('fetch') || error.message.toLowerCase().includes('networkerror')));

    const networkMsg = isFetchFail
      ? (error?.message && error.message !== 'Failed to fetch'
        ? `Network error (${error.message}). Please verify the backend API server is running and CORS allows this origin.`
        : 'Unable to connect to backend server. Please verify the backend API server is running and CORS allows this origin.')
      : (error?.message || 'Unable to connect to backend server.');

    return {
      success: false,
      error: 'NetworkError',
      message: networkMsg,
      errors: [networkMsg],
      rawError: error?.message
    };
  }
}

// -----------------------------------------------------------------------------
// System Health Endpoints
// -----------------------------------------------------------------------------
export async function fetchHealthStatus() {
  return await apiRequest('/health', { method: 'GET' });
}

export async function fetchApiInfo() {
  return await apiRequest('', { method: 'GET' });
}

// -----------------------------------------------------------------------------
// Authentication Endpoints
// -----------------------------------------------------------------------------
export async function registerUser(payload) {
  const res = await apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  if (res.success && res.data?.token && typeof localStorage !== 'undefined') {
    localStorage.setItem('nivasa_auth_token', res.data.token);
  }
  return res;
}

export async function loginUser(credentials) {
  const res = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials)
  });
  if (res.success && res.data?.token && typeof localStorage !== 'undefined') {
    localStorage.setItem('nivasa_auth_token', res.data.token);
  }
  return res;
}

export async function logoutUser() {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('nivasa_auth_token');
  }
  return await apiRequest('/auth/logout', {
    method: 'POST'
  });
}

export async function fetchCurrentUser() {
  return await apiRequest('/auth/me', {
    method: 'GET'
  });
}

// -----------------------------------------------------------------------------
// User Profile Endpoints
// -----------------------------------------------------------------------------
export async function fetchUserProfile() {
  return await apiRequest('/users/profile', {
    method: 'GET'
  });
}

export async function updateUserProfile(payload) {
  return await apiRequest('/users/profile', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

// -----------------------------------------------------------------------------
// Property Listings & Management Endpoints (Step 3)
// -----------------------------------------------------------------------------
// Property Listings & Management Endpoints (Step 3)
// -----------------------------------------------------------------------------
export async function fetchPublicProperties(params = {}) {
  const query = new URLSearchParams();

  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.search && params.search.trim()) query.set('search', params.search.trim());
  if (params.property_type && params.property_type !== 'all') query.set('property_type', params.property_type);
  if (params.min_rent !== undefined && params.min_rent !== '' && !isNaN(Number(params.min_rent))) {
    query.set('min_rent', params.min_rent);
  }
  if (params.max_rent !== undefined && params.max_rent !== '' && params.max_rent !== 'any' && !isNaN(Number(params.max_rent))) {
    query.set('max_rent', params.max_rent);
  }
  if (params.max_deposit !== undefined && params.max_deposit !== '' && params.max_deposit !== 'any' && !isNaN(Number(params.max_deposit))) {
    query.set('max_deposit', params.max_deposit);
  }
  if (params.available_from && String(params.available_from).trim()) {
    query.set('available_from', String(params.available_from).trim());
  }
  if (params.occupancy_type && params.occupancy_type !== 'all') {
    query.set('occupancy_type', params.occupancy_type);
  }
  if (params.food_available !== undefined && params.food_available !== '' && params.food_available !== 'all') {
    query.set('food_available', String(params.food_available));
  }
  if (params.amenity && String(params.amenity).trim()) {
    query.set('amenity', String(params.amenity).trim());
  }
  if (params.target_tenant && params.target_tenant !== 'any') query.set('target_tenant', params.target_tenant);
  if (params.furnishing && params.furnishing !== 'all') query.set('furnishing', params.furnishing);
  if (params.college_id) query.set('college_id', params.college_id);
  if (params.sort) query.set('sort', params.sort);

  const qs = query.toString();
  const res = await apiRequest(`/properties${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });

  if (res.success && Array.isArray(res.data)) {
    const list = res.data;
    res.properties = list;
    try {
      res.data.properties = list;
      res.data.pagination = res.pagination;
    } catch (_) { }
  }

  return res;
}

export async function fetchOwnerProperties(params = {}) {
  const query = new URLSearchParams();
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.search && String(params.search).trim()) query.set('search', String(params.search).trim());
  const qs = query.toString();

  const res = await apiRequest(`/properties/owner/my-listings${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
  if (res.success && res.data) {
    const list = Array.isArray(res.data?.properties)
      ? res.data.properties
      : (Array.isArray(res.data) ? res.data : []);
    res.properties = list;
    try {
      if (typeof res.data === 'object' && res.data !== null) {
        res.data.properties = list;
      }
    } catch (_) { }
  }
  return res;
}

export async function fetchPropertyById(id) {
  return await apiRequest(`/properties/${id}`, {
    method: 'GET'
  });
}

export async function createProperty(payload) {
  return await apiRequest('/properties', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateProperty(id, payload) {
  return await apiRequest(`/properties/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export async function updatePropertyStatus(id, status) {
  return await apiRequest(`/properties/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}

export async function deleteProperty(id) {
  return await apiRequest(`/properties/${id}`, {
    method: 'DELETE'
  });
}

// -----------------------------------------------------------------------------
// Admin Property Moderation Endpoints (Step 3.6)
// -----------------------------------------------------------------------------
export async function fetchAdminProperties(params = {}) {
  const query = new URLSearchParams();

  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.search && params.search.trim()) query.set('search', params.search.trim());

  const qs = query.toString();
  return await apiRequest(`/admin/properties${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

export async function fetchAdminPropertyStats() {
  return await apiRequest('/admin/properties/stats', {
    method: 'GET'
  });
}

export async function fetchAdminPropertyById(id) {
  return await apiRequest(`/admin/properties/${id}`, {
    method: 'GET'
  });
}

export async function updateAdminPropertyStatus(id, status, rejectionReason = null) {
  const payload = { status };
  if (rejectionReason && rejectionReason.trim()) {
    payload.rejection_reason = rejectionReason.trim();
  }
  return await apiRequest(`/admin/properties/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

// -----------------------------------------------------------------------------
// Database-Backed Saved Properties & Favourites Endpoints (Step 3.7)
// -----------------------------------------------------------------------------
export async function fetchSavedProperties(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);

  const qs = query.toString();
  return await apiRequest(`/saved-properties${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

export async function fetchSavedPropertyIds() {
  return await apiRequest('/saved-properties/ids', {
    method: 'GET'
  });
}

export async function savePropertyToFavorites(propertyId) {
  return await apiRequest(`/saved-properties/${propertyId}`, {
    method: 'POST'
  });
}

export async function removePropertyFromFavorites(propertyId) {
  return await apiRequest(`/saved-properties/${propertyId}`, {
    method: 'DELETE'
  });
}

export async function syncLocalFavorites(propertyIds = []) {
  return await apiRequest('/saved-properties/sync', {
    method: 'POST',
    body: JSON.stringify({ propertyIds })
  });
}

// -----------------------------------------------------------------------------
// In-App Enquiry Management Endpoints (Stage 6)
// -----------------------------------------------------------------------------

/**
 * Submit an in-app enquiry for a property listing (students / faculty)
 * @param {object} payload - { propertyId, message }
 */
export async function createEnquiry(payload) {
  return await apiRequest('/enquiries', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

/**
 * Fetch enquiries submitted by the authenticated student or faculty member
 * @param {object} params - { page, limit }
 */
export async function fetchMyEnquiries(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.status && params.status !== 'all') query.set('status', params.status);

  const qs = query.toString();
  return await apiRequest(`/enquiries/my${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

/**
 * Fetch enquiries received for properties owned by the authenticated room owner
 * @param {object} params - { page, limit, status, propertyId }
 */
export async function fetchOwnerEnquiries(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.propertyId) query.set('propertyId', params.propertyId);

  const qs = query.toString();
  return await apiRequest(`/enquiries/owner${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

/**
 * Submit a host response to an enquiry
 * @param {number|string} enquiryId
 * @param {string} response
 */
export async function respondToEnquiry(enquiryId, response) {
  return await apiRequest(`/enquiries/${enquiryId}/respond`, {
    method: 'PATCH',
    body: JSON.stringify({ response })
  });
}

/**
 * Update the status of an enquiry (pending, responded, closed)
 * @param {number|string} enquiryId
 * @param {string} status
 */
export async function updateEnquiryStatus(enquiryId, status) {
  return await apiRequest(`/enquiries/${enquiryId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}

/**
 * Fetch single enquiry details
 * @param {number|string} enquiryId
 */
export async function fetchEnquiryById(enquiryId) {
  return await apiRequest(`/enquiries/${enquiryId}`, {
    method: 'GET'
  });
}

/**
 * Fetch summary statistics for admin enquiry monitoring (Stage 10)
 */
export async function fetchAdminEnquiryStats() {
  return await apiRequest('/admin/enquiries/stats', {
    method: 'GET'
  });
}

/**
 * Fetch paginated enquiries for administrator monitoring (Stage 10)
 * @param {object} params - { page, limit, status, search }
 */
export async function fetchAdminEnquiries(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.search) query.set('search', params.search);

  const qs = query.toString();
  return await apiRequest(`/admin/enquiries${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

// -----------------------------------------------------------------------------
// Property Reviews & Ratings Endpoints (Stage 7)
// -----------------------------------------------------------------------------

/**
 * Submit a property review and rating (students and faculty only)
 * @param {{ propertyId: number|string, rating: number, comment: string }} payload
 */
export async function createReview(payload) {
  return await apiRequest('/reviews', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

/**
 * Fetch public reviews and rating stats for a property listing
 * @param {number|string} propertyId
 * @param {{ page?: number, limit?: number }} params
 */
export async function fetchReviewsByProperty(propertyId, params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);

  const qs = query.toString();
  return await apiRequest(`/reviews/property/${propertyId}${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

/**
 * Fetch reviews authored by the currently logged-in student/teacher
 * @param {{ page?: number, limit?: number }} params
 */
export async function fetchMyReviews(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);

  const qs = query.toString();
  return await apiRequest(`/reviews/my${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

/**
 * Update own review (rating and/or comment)
 * @param {number|string} reviewId
 * @param {{ rating?: number, comment?: string }} payload
 */
export async function updateReview(reviewId, payload) {
  return await apiRequest(`/reviews/${reviewId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

/**
 * Delete own review (author) or delete review (admin)
 * @param {number|string} reviewId
 */
export async function deleteReview(reviewId) {
  return await apiRequest(`/reviews/${reviewId}`, {
    method: 'DELETE'
  });
}

/**
 * Fetch reviews across all properties owned by logged-in room owner
 * @param {{ page?: number, limit?: number, propertyId?: number|string }} params
 */
export async function fetchOwnerReviews(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.propertyId) query.set('propertyId', params.propertyId);

  const qs = query.toString();
  return await apiRequest(`/properties/owner/reviews${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

/**
 * Fetch all platform reviews for administrative moderation
 * @param {{ page?: number, limit?: number, status?: string, search?: string }} params
 */
export async function fetchAdminReviews(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.search && params.search.trim()) query.set('search', params.search.trim());

  const qs = query.toString();
  return await apiRequest(`/admin/reviews${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

/**
 * Admin: Update review moderation status (hide or restore)
 * @param {number|string} reviewId
 * @param {boolean} isModerated
 */
export async function moderateReview(reviewId, isModerated) {
  return await apiRequest(`/admin/reviews/${reviewId}/moderation`, {
    method: 'PATCH',
    body: JSON.stringify({ isModerated })
  });
}

/**
 * Admin: Permanently delete an inappropriate review
 * @param {number|string} reviewId
 */
export async function deleteReviewAdmin(reviewId) {
  return await apiRequest(`/admin/reviews/${reviewId}`, {
    method: 'DELETE'
  });
}

// -----------------------------------------------------------------------------
// Admin User Management Endpoints (Stage 8)
// -----------------------------------------------------------------------------

/**
 * Fetch all platform users with search, role, status filters, and pagination
 * @param {{ page?: number, limit?: number, role?: string, status?: string, search?: string }} params
 */
export async function fetchAdminUsers(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.role && params.role !== 'all') query.set('role', params.role);
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.search && params.search.trim()) query.set('search', params.search.trim());

  const qs = query.toString();
  return await apiRequest(`/admin/users${qs ? `?${qs}` : ''}`, {
    method: 'GET'
  });
}

/**
 * Fetch platform user statistics for metric cards
 */
export async function fetchAdminUserStats() {
  return await apiRequest('/admin/users/stats', {
    method: 'GET'
  });
}

/**
 * Fetch single user full details and activity inspection for admin
 * @param {number|string} userId
 */
export async function fetchAdminUserById(userId) {
  return await apiRequest(`/admin/users/${userId}`, {
    method: 'GET'
  });
}

/**
 * Activate or deactivate user account
 * @param {number|string} userId
 * @param {boolean} isActive
 */
export async function updateAdminUserStatus(userId, isActive) {
  return await apiRequest(`/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive })
  });
}

// -----------------------------------------------------------------------------
// Property Image Management Endpoints (Stage 12)
// -----------------------------------------------------------------------------

/**
 * Fetch all images for a property
 * @param {number|string} propertyId
 */
export async function fetchPropertyImages(propertyId) {
  return await apiRequest(`/properties/${propertyId}/images`, {
    method: 'GET'
  });
}

/**
 * Upload one or more image files for a property
 * @param {number|string} propertyId
 * @param {File[]|FileList} files
 * @param {string[]} captions
 */
export async function uploadPropertyImages(propertyId, files, captions = []) {
  const formData = new FormData();
  const fileArray = Array.from(files);
  for (const file of fileArray) {
    formData.append('images', file);
  }
  if (Array.isArray(captions) && captions.length > 0) {
    formData.append('captions', JSON.stringify(captions));
  }

  return await apiRequest(`/properties/${propertyId}/images`, {
    method: 'POST',
    body: formData
  });
}

/**
 * Set a specific image as the primary cover photo for a property
 * @param {number|string} propertyId
 * @param {number|string} imageId
 */
export async function setPrimaryPropertyImage(propertyId, imageId) {
  return await apiRequest(`/properties/${propertyId}/images/${imageId}/primary`, {
    method: 'PATCH'
  });
}

/**
 * Delete a property image
 * @param {number|string} propertyId
 * @param {number|string} imageId
 */
export async function deletePropertyImage(propertyId, imageId) {
  return await apiRequest(`/properties/${propertyId}/images/${imageId}`, {
    method: 'DELETE'
  });
}

/**
 * Reorder property images
 * @param {number|string} propertyId
 * @param {Array<{ id: number, displayOrder: number }|number>} order
 */
export async function reorderPropertyImages(propertyId, order) {
  return await apiRequest(`/properties/${propertyId}/images/order`, {
    method: 'PATCH',
    body: JSON.stringify({ order })
  });
}

// -----------------------------------------------------------------------------
// Reports & Grievances Endpoints (Stage 13)
// -----------------------------------------------------------------------------

/**
 * Submit a new grievance report (student/teacher only)
 * @param {{ reason: string, description?: string, property_id?: number }} payload
 */
export async function submitReport(payload) {
  return await apiRequest('/reports', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

/**
 * Fetch the authenticated user's own reports (paginated)
 * @param {{ page?: number, limit?: number, status?: string }} params
 */
export async function fetchMyReports(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.status && params.status !== 'all') query.set('status', params.status);
  const qs = query.toString();
  return await apiRequest(`/reports/me${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

/**
 * Admin: Fetch all reports with filters
 * @param {{ page?: number, limit?: number, status?: string, reason?: string, search?: string }} params
 */
export async function fetchAdminReports(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.reason && params.reason !== 'all') query.set('reason', params.reason);
  if (params.search) query.set('search', params.search);
  const qs = query.toString();
  return await apiRequest(`/admin/reports${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

/**
 * Admin: Get full detail of a single report
 * @param {number|string} reportId
 */
export async function fetchAdminReportById(reportId) {
  return await apiRequest(`/admin/reports/${reportId}`, { method: 'GET' });
}

/**
 * Admin: Update report status and optional resolution notes
 * @param {number|string} reportId
 * @param {{ status: string, resolution_notes?: string }} payload
 */
export async function updateAdminReportStatus(reportId, payload) {
  return await apiRequest(`/admin/reports/${reportId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}
