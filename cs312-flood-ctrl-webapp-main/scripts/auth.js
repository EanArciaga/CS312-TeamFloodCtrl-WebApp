// scripts/auth.js - Authentication routes with enhanced security
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const pool = require('../server/database');
const { sanitize } = require('../middleware/security');

// In-memory store for login attempts (use Redis in production)
const loginAttempts = new Map();
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

// Helper function to check if account is locked
const isAccountLocked = (username) => {
  const attempts = loginAttempts.get(username);
  if (!attempts) return false;

  if (attempts.count >= MAX_LOGIN_ATTEMPTS) {
    const timeSinceLock = Date.now() - attempts.lockedAt;
    if (timeSinceLock < LOCKOUT_DURATION) {
      return {
        locked: true,
        remainingTime: Math.ceil((LOCKOUT_DURATION - timeSinceLock) / 60000)
      };
    } else {
      // Lock expired, reset attempts
      loginAttempts.delete(username);
      return false;
    }
  }
  return false;
};

// Helper function to record failed login attempt
const recordFailedAttempt = (username) => {
  const attempts = loginAttempts.get(username) || { count: 0, lockedAt: null };
  attempts.count += 1;

  if (attempts.count >= MAX_LOGIN_ATTEMPTS) {
    attempts.lockedAt = Date.now();
    console.warn(`Account locked for ${username} due to multiple failed attempts`);
  }

  loginAttempts.set(username, attempts);
};

// Helper function to clear login attempts on successful login
const clearLoginAttempts = (username) => {
  loginAttempts.delete(username);
};

// POST /api/admin/auth/signin
router.post('/signin', async (req, res) => {
  let connection;

  try {
    const { username, password } = req.body;

    // ===== VALIDATION EXCEPTIONS =====

    // Check for missing fields
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required',
        code: 'MISSING_CREDENTIALS'
      });
    }

    // Check for empty strings after trim
    if (username.trim() === '' || password.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Username and password cannot be empty',
        code: 'EMPTY_CREDENTIALS'
      });
    }

    // Validate username length
    if (username.length < 3 || username.length > 50) {
      return res.status(400).json({
        success: false,
        message: 'Username must be between 3 and 50 characters',
        code: 'INVALID_USERNAME_LENGTH'
      });
    }

    // Validate password length (relaxed for legacy passwords)
    if (password.length < 3 || password.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Password must be between 3 and 100 characters',
        code: 'INVALID_PASSWORD_LENGTH'
      });
    }

    // Sanitize input to prevent XSS
    const loginUsername = sanitize(username.trim());
    const loginPassword = password; // Don't sanitize password (bcrypt handles it)

    // ===== RATE LIMITING CHECK =====

    const lockStatus = isAccountLocked(loginUsername);
    if (lockStatus && lockStatus.locked) {
      return res.status(429).json({
        success: false,
        message: `Too many failed login attempts. Account locked for ${lockStatus.remainingTime} more minutes.`,
        code: 'ACCOUNT_LOCKED',
        remainingMinutes: lockStatus.remainingTime
      });
    }

    // ===== DATABASE QUERY WITH ERROR HANDLING =====

    try {
      connection = await pool.getConnection();
    } catch (dbError) {
      console.error('Database connection error:', dbError);
      return res.status(503).json({
        success: false,
        message: 'Database service unavailable. Please try again later.',
        code: 'DB_CONNECTION_FAILED'
      });
    }

    let rows;
    try {
      [rows] = await connection.execute(
        'SELECT id, username, password, role FROM users WHERE username = ? LIMIT 1',
        [loginUsername]
      );
    } catch (queryError) {
      console.error('Database query error:', queryError);
      return res.status(500).json({
        success: false,
        message: 'Error querying user database',
        code: 'DB_QUERY_FAILED'
      });
    } finally {
      if (connection) connection.release();
    }

    // ===== USER NOT FOUND EXCEPTION =====

    if (!rows || rows.length === 0) {
      recordFailedAttempt(loginUsername);

      // Use generic message to prevent username enumeration
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
        code: 'INVALID_CREDENTIALS'
      });
    }

    const user = rows[0];

    // ===== PASSWORD VERIFICATION WITH EXCEPTION HANDLING =====

    let isPasswordValid = false;

    try {
      // Check if password is hashed (bcrypt hashes start with $2a$, $2b$, or $2y$)
      if (user.password && user.password.startsWith('$2')) {
        // Compare hashed password
        isPasswordValid = await bcrypt.compare(loginPassword, user.password);
      } else {
        // Fallback: Plain text comparison (for migration period)
        // TODO: Remove this after all passwords are migrated
        isPasswordValid = (loginPassword === user.password);

        // If login successful with plain text, hash the password
        if (isPasswordValid) {
          try {
            const hashedPassword = await bcrypt.hash(loginPassword, 10);
            await pool.execute(
              'UPDATE users SET password = ? WHERE id = ?',
              [hashedPassword, user.id]
            );
            console.log(`Password hashed for user: ${user.username}`);
          } catch (hashError) {
            console.error('Error auto-hashing password:', hashError);
            // Continue with login even if hashing fails
          }
        }
      }
    } catch (bcryptError) {
      console.error('Password verification error:', bcryptError);
      return res.status(500).json({
        success: false,
        message: 'Error verifying password',
        code: 'PASSWORD_VERIFICATION_FAILED'
      });
    }

    // ===== PASSWORD MISMATCH EXCEPTION =====

    if (!isPasswordValid) {
      recordFailedAttempt(loginUsername);

      const attempts = loginAttempts.get(loginUsername);
      const remainingAttempts = MAX_LOGIN_ATTEMPTS - (attempts?.count || 0);

      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
        code: 'INVALID_CREDENTIALS',
        remainingAttempts: remainingAttempts > 0 ? remainingAttempts : 0
      });
    }

    // ===== SESSION CREATION WITH EXCEPTION HANDLING =====

    // Clear failed login attempts on successful login
    clearLoginAttempts(loginUsername);

    // Regenerate session ID to prevent session fixation attacks
    req.session.regenerate((regenerateErr) => {
      if (regenerateErr) {
        console.error('Session regeneration error:', regenerateErr);
        return res.status(500).json({
          success: false,
          message: 'Error creating secure session',
          code: 'SESSION_REGENERATION_FAILED'
        });
      }

      // Set session data
      req.session.user_id = user.id;
      req.session.username = user.username;
      req.session.role = user.role;
      req.session.loginTime = new Date().toISOString();
      req.session.lastActivity = Date.now();

      // Save session
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error('Session save error:', saveErr);
          return res.status(500).json({
            success: false,
            message: 'Error saving session',
            code: 'SESSION_SAVE_FAILED'
          });
        }

        // Log successful login
        console.log(`✅ User logged in: ${user.username} (ID: ${user.id}) at ${new Date().toISOString()}`);

        // Send success response
        res.json({
          success: true,
          message: 'Login successful',
          user: {
            id: user.id,
            username: user.username,
            role: user.role
          },
          sessionId: req.sessionID, // For debugging
          timestamp: new Date().toISOString()
        });
      });
    });

  } catch (error) {
    // ===== UNEXPECTED ERROR EXCEPTION =====

    console.error('❌ Unexpected signin error:', error);

    // Release connection if still held
    if (connection) {
      try {
        connection.release();
      } catch (releaseErr) {
        console.error('Error releasing connection:', releaseErr);
      }
    }

    return res.status(500).json({
      success: false,
      message: 'An unexpected error occurred. Please try again.',
      code: 'UNEXPECTED_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// POST /api/admin/auth/signout
router.post('/signout', (req, res) => {
  try {
    // ===== SESSION EXISTENCE CHECK =====

    if (!req.session) {
      return res.status(400).json({
        success: false,
        message: 'No active session found',
        code: 'NO_SESSION'
      });
    }

    const username = req.session.username || 'Unknown user';
    const userId = req.session.user_id;

    // ===== SESSION DESTRUCTION WITH EXCEPTION HANDLING =====

    req.session.destroy((err) => {
      if (err) {
        console.error('Session destruction error:', err);
        return res.status(500).json({
          success: false,
          message: 'Error signing out. Please try again.',
          code: 'SESSION_DESTROY_FAILED'
        });
      }

      // Clear the session cookie
      res.clearCookie('connect.sid');

      console.log(`✅ User signed out: ${username} (ID: ${userId}) at ${new Date().toISOString()}`);

      res.json({
        success: true,
        message: 'Signed out successfully',
        timestamp: new Date().toISOString()
      });
    });

  } catch (error) {
    // ===== UNEXPECTED SIGNOUT ERROR =====

    console.error('❌ Unexpected signout error:', error);
    return res.status(500).json({
      success: false,
      message: 'An unexpected error occurred during signout',
      code: 'UNEXPECTED_ERROR'
    });
  }
});

// GET /api/admin/auth/check
router.get('/check', (req, res) => {
  try {
    console.log('Session check - Session ID:', req.sessionID);
    console.log('Session check - Has session:', !!req.session);
    console.log('Session check - User ID:', req.session?.user_id);

    // ===== SESSION VALIDATION =====

    if (!req.session) {
      return res.status(401).json({
        success: false,
        message: 'No session found',
        code: 'NO_SESSION'
      });
    }

    if (!req.session.user_id) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated',
        code: 'NOT_AUTHENTICATED',
        sessionExists: true
      });
    }

    // ===== SESSION TIMEOUT CHECK =====

    const SESSION_TIMEOUT = 24 * 60 * 60 * 1000; // 24 hours
    const lastActivity = req.session.lastActivity || Date.now();
    const timeSinceActivity = Date.now() - lastActivity;

    if (timeSinceActivity > SESSION_TIMEOUT) {
      // Session expired
      req.session.destroy((err) => {
        if (err) console.error('Error destroying expired session:', err);
      });

      return res.status(401).json({
        success: false,
        message: 'Session expired. Please login again.',
        code: 'SESSION_EXPIRED'
      });
    }

    // Update last activity timestamp
    req.session.lastActivity = Date.now();

    // ===== SUCCESSFUL SESSION CHECK =====

    return res.json({
      success: true,
      user: {
        id: req.session.user_id,
        username: req.session.username,
        role: req.session.role
      },
      sessionInfo: {
        loginTime: req.session.loginTime,
        lastActivity: new Date(req.session.lastActivity).toISOString()
      }
    });

  } catch (error) {
    // ===== UNEXPECTED SESSION CHECK ERROR =====

    console.error('❌ Session check error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error checking session',
      code: 'SESSION_CHECK_FAILED'
    });
  }
});

module.exports = router;

