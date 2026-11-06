const enquiryService = require('../services/enquiryService');
const {
  validateCreateEnquiryInput,
  validateEnquiryResponseInput,
  validateEnquiryStatusInput,
  validateEnquiryIdParam,
  validateEnquiryQuery,
  validateAdminEnquiryQuery
} = require('../validators/enquiryValidators');

/**
 * Controller creating a student/teacher enquiry: POST /api/enquiries
 */
async function createEnquiry(req, res, next) {
  try {
    const validation = validateCreateEnquiryInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const enquiry = await enquiryService.createEnquiry(req.user.id, validation.sanitized);

    return res.status(201).json({
      success: true,
      message: 'Enquiry submitted successfully. The host will be notified.',
      data: {
        enquiry
      }
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving authenticated student's enquiries: GET /api/enquiries/my
 */
async function getStudentEnquiries(req, res, next) {
  try {
    const result = await enquiryService.getStudentEnquiries(req.user.id, req.query);

    return res.status(200).json({
      success: true,
      data: result.enquiries,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving room owner's property enquiries: GET /api/enquiries/owner
 */
async function getOwnerEnquiries(req, res, next) {
  try {
    const queryValidation = validateEnquiryQuery(req.query);
    if (!queryValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: queryValidation.errors[0],
        errors: queryValidation.errors
      });
    }

    const result = await enquiryService.getOwnerEnquiries(req.user.id, queryValidation.sanitized);

    return res.status(200).json({
      success: true,
      data: result.enquiries,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving single enquiry details: GET /api/enquiries/:id
 */
async function getEnquiryById(req, res, next) {
  try {
    const idValidation = validateEnquiryIdParam(req.params);
    if (!idValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: idValidation.error
      });
    }

    const enquiry = await enquiryService.getEnquiryById(
      idValidation.enquiryId,
      req.user.id,
      req.user.role
    );

    return res.status(200).json({
      success: true,
      data: {
        enquiry
      }
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller responding to an enquiry: PATCH /api/enquiries/:id/respond
 */
async function respondToEnquiry(req, res, next) {
  try {
    const idValidation = validateEnquiryIdParam(req.params);
    if (!idValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: idValidation.error
      });
    }

    const payloadValidation = validateEnquiryResponseInput(req.body);
    if (!payloadValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: payloadValidation.errors[0],
        errors: payloadValidation.errors
      });
    }

    const updated = await enquiryService.respondToEnquiry(
      idValidation.enquiryId,
      req.user.id,
      payloadValidation.sanitized.response
    );

    return res.status(200).json({
      success: true,
      message: 'Response sent successfully.',
      data: {
        enquiry: updated
      }
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller updating enquiry status: PATCH /api/enquiries/:id/status
 */
async function updateEnquiryStatus(req, res, next) {
  try {
    const idValidation = validateEnquiryIdParam(req.params);
    if (!idValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: idValidation.error
      });
    }

    const payloadValidation = validateEnquiryStatusInput(req.body);
    if (!payloadValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: payloadValidation.errors[0],
        errors: payloadValidation.errors
      });
    }

    const updated = await enquiryService.updateEnquiryStatus(
      idValidation.enquiryId,
      req.user.id,
      payloadValidation.sanitized.status
    );

    return res.status(200).json({
      success: true,
      message: 'Enquiry status updated successfully.',
      data: {
        enquiry: updated
      }
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving enquiry metrics for admin monitoring: GET /api/admin/enquiries/stats
 */
async function getAdminEnquiryStats(req, res, next) {
  try {
    const stats = await enquiryService.getAdminEnquiryStats();
    return res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Controller retrieving paginated enquiries for admin monitoring: GET /api/admin/enquiries
 */
async function getAdminEnquiries(req, res, next) {
  try {
    const queryValidation = validateAdminEnquiryQuery(req.query);
    if (!queryValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: queryValidation.errors[0],
        errors: queryValidation.errors
      });
    }

    const result = await enquiryService.getAdminEnquiries(queryValidation.sanitized);
    return res.status(200).json({
      success: true,
      data: result.enquiries,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.name || 'RequestError',
        message: error.message
      });
    }
    next(error);
  }
}

module.exports = {
  createEnquiry,
  getStudentEnquiries,
  getOwnerEnquiries,
  getEnquiryById,
  respondToEnquiry,
  updateEnquiryStatus,
  getAdminEnquiryStats,
  getAdminEnquiries
};
