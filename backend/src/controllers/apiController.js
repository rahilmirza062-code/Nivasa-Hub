const { checkDbConnection } = require('../config/db');

/**
 * Controller for root API endpoint: GET /api
 */
function getApiInfo(req, res) {
  res.status(200).json({
    success: true,
    name: 'Nivasa Hub API',
    description: 'REST API for Nivasa Hub student and faculty accommodation platform',
    version: '1.0.0',
    status: 'active',
    environment: process.env.NODE_ENV || 'development',
    documentation: '/docs/api-plan.md',
    endpoints: {
      root: '/api',
      health: '/api/health',
      auth: {
        register: '/api/auth/register',
        login: '/api/auth/login',
        logout: '/api/auth/logout',
        me: '/api/auth/me'
      },
      users: {
        profile: '/api/users/profile'
      },
      properties: {
        public: '/api/properties',
        ownerListings: '/api/properties/owner/my-listings'
      },
      admin: {
        listings: '/api/admin/properties',
        stats: '/api/admin/stats',
        statusUpdate: '/api/admin/properties/:id/status'
      },
      savedProperties: {
        list: '/api/saved-properties',
        ids: '/api/saved-properties/ids',
        save: '/api/saved-properties/:propertyId',
        remove: '/api/saved-properties/:propertyId',
        sync: '/api/saved-properties/sync'
      }
    },
    timestamp: new Date().toISOString()
  });
}

/**
 * Controller for health check endpoint: GET /api/health
 */
async function getHealthStatus(req, res) {
  const dbHealth = await checkDbConnection();

  const healthData = {
    success: true,
    status: 'ok',
    service: 'nivasa-hub-backend',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    database: {
      connected: dbHealth.connected,
      message: dbHealth.message
    }
  };

  res.status(200).json(healthData);
}

module.exports = {
  getApiInfo,
  getHealthStatus
};
