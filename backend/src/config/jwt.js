require('./env');

const JWT_SECRET = process.env.JWT_SECRET || 'nivasa_hub_secure_jwt_secret_dev_2026_key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const COOKIE_NAME = process.env.COOKIE_NAME || 'nivasa_token';

if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('dev_2026'))) {
  console.warn('[Security Warning] JWT_SECRET is using default development value in production environment!');
}

/**
 * Returns options for setting secure HTTP-only authentication cookie.
 * Supports configurable overrides for diverse hosting architectures (same-domain vs cross-domain).
 */
function getCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  const secure = process.env.COOKIE_SECURE !== undefined
    ? process.env.COOKIE_SECURE === 'true'
    : isProduction;
  const sameSite = process.env.COOKIE_SAME_SITE
    ? process.env.COOKIE_SAME_SITE.toLowerCase()
    : (isProduction ? 'none' : 'lax');

  const options = {
    httpOnly: true,
    secure,
    sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/'
  };

  if (process.env.COOKIE_DOMAIN) {
    options.domain = process.env.COOKIE_DOMAIN;
  }

  return options;
}

module.exports = {
  JWT_SECRET,
  JWT_EXPIRES_IN,
  COOKIE_NAME,
  getCookieOptions
};
