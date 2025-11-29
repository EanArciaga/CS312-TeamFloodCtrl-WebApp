// middleware/security.js - Enhanced security utilities and middleware

/**
 * Sanitize input string to prevent XSS attacks
 * @param {string} data - Input data to sanitize
 * @returns {string} - Sanitized data
 */
function sanitize(data) {
  if (typeof data !== 'string') {
    return data;
  }

  // Remove HTML tags, script tags, and dangerous characters
  let sanitized = data
    .replace(/<script[^>]*>.*?<\/script>/gi, '') // Remove script tags
    .replace(/<[^>]*>/g, '') // Remove all HTML tags
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+\s*=/gi, '') // Remove event handlers (onclick, onload, etc.)
    .trim();

  return sanitized;
}

/**
 * Advanced input validation with exception handling
 * @param {string} input - Input to validate
 * @param {object} rules - Validation rules
 * @returns {object} - { valid: boolean, errors: array }
 */
function validateInput(input, rules = {}) {
  const errors = [];

  try {
    // Type check
    if (rules.type && typeof input !== rules.type) {
      errors.push(`Expected type ${rules.type}, got ${typeof input}`);
    }

    // String validations
    if (typeof input === 'string') {
      // Min length
      if (rules.minLength && input.length < rules.minLength) {
        errors.push(`Minimum length is ${rules.minLength} characters`);
      }

      // Max length
      if (rules.maxLength && input.length > rules.maxLength) {
        errors.push(`Maximum length is ${rules.maxLength} characters`);
      }

      // Pattern matching
      if (rules.pattern && !rules.pattern.test(input)) {
        errors.push(rules.patternMessage || 'Invalid format');
      }

      // No SQL injection patterns
      if (rules.noSQLInjection) {
        const sqlPatterns = /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE|UNION|DECLARE)\b)/gi;
        if (sqlPatterns.test(input)) {
          errors.push('Potentially dangerous SQL keywords detected');
        }
      }

      // No XSS patterns
      if (rules.noXSS) {
        const xssPatterns = /<script|javascript:|onerror=|onload=/gi;
        if (xssPatterns.test(input)) {
          errors.push('Potentially dangerous XSS patterns detected');
        }
      }
    }

    // Required field
    if (rules.required && (!input || (typeof input === 'string' && input.trim() === ''))) {
      errors.push('This field is required');
    }

  } catch (error) {
    console.error('Validation error:', error);
    errors.push('Validation failed due to unexpected error');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean} - True if valid email
 */
function validateEmail(email) {
  if (typeof email !== 'string') return false;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {object} - { valid: boolean, strength: string, errors: array }
 */
function validatePassword(password) {
  const errors = [];
  let strength = 'weak';

  try {
    if (typeof password !== 'string') {
      return { valid: false, strength: 'invalid', errors: ['Password must be a string'] };
    }

    // Minimum length
    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }

    // Maximum length (prevent DoS)
    if (password.length > 128) {
      errors.push('Password must not exceed 128 characters');
    }

    // Check for complexity
    const hasUppercase = /[A-Z]/.test(password);
    const hasLowercase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    // Calculate strength
    let complexityScore = 0;
    if (hasUppercase) complexityScore++;
    if (hasLowercase) complexityScore++;
    if (hasNumber) complexityScore++;
    if (hasSpecial) complexityScore++;

    if (password.length >= 12 && complexityScore >= 3) {
      strength = 'strong';
    } else if (password.length >= 8 && complexityScore >= 2) {
      strength = 'medium';
    }

    // Recommendations (not strict requirements)
    if (!hasUppercase || !hasLowercase) {
      errors.push('Recommended: Use both uppercase and lowercase letters');
    }
    if (!hasNumber) {
      errors.push('Recommended: Include at least one number');
    }
    if (!hasSpecial) {
      errors.push('Recommended: Include at least one special character');
    }

  } catch (error) {
    console.error('Password validation error:', error);
    return { valid: false, strength: 'error', errors: ['Password validation failed'] };
  }

  return {
    valid: errors.filter(e => e.includes('must')).length === 0,
    strength,
    errors
  };
}

/**
 * Middleware to check if user is authenticated with exception handling
 */
function requireAuth(req, res, next) {
  try {
    if (!req.session) {
      return res.status(401).json({
        success: false,
        message: 'No session found. Please login.',
        code: 'NO_SESSION'
      });
    }

    if (!req.session.user_id) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access. Please login.',
        code: 'NOT_AUTHENTICATED'
      });
    }

    // Check session timeout
    const SESSION_TIMEOUT = 24 * 60 * 60 * 1000; // 24 hours
    const lastActivity = req.session.lastActivity || Date.now();

    if (Date.now() - lastActivity > SESSION_TIMEOUT) {
      req.session.destroy((err) => {
        if (err) console.error('Error destroying expired session:', err);
      });

      return res.status(401).json({
        success: false,
        message: 'Session expired. Please login again.',
        code: 'SESSION_EXPIRED'
      });
    }

    // Update last activity
    req.session.lastActivity = Date.now();

    next();

  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication error',
      code: 'AUTH_MIDDLEWARE_ERROR'
    });
  }
}

/**
 * Sanitize object recursively
 * @param {object} obj - Object to sanitize
 * @returns {object} - Sanitized object
 */
function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;

  const sanitized = Array.isArray(obj) ? [] : {};

  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      if (typeof obj[key] === 'string') {
        sanitized[key] = sanitize(obj[key]);
      } else if (typeof obj[key] === 'object') {
        sanitized[key] = sanitizeObject(obj[key]);
      } else {
        sanitized[key] = obj[key];
      }
    }
  }

  return sanitized;
}

module.exports = {
  sanitize,
  sanitizeObject,
  validateInput,
  validateEmail,
  validatePassword,
  requireAuth
};

