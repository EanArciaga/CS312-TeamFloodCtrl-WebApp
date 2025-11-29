// middleware/auth.js - Authentication middleware
/**
 * Check if session exists and user is authenticated
 */
function checkSession(req, res, next) {
  if (!req.session || !req.session.user_id) {
    return res.status(401).json({
      success: false,  // Consistent with other API responses
      message: 'Unauthorized access'
    });
  }
  next();
}

module.exports = {
  checkSession
};

