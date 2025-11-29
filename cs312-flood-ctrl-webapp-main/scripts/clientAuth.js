// scripts/clientAuth.js - Client authentication routes
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const pool = require('../server/database');
const { sanitize } = require('../middleware/security');

// Track login attempts for rate limiting
const loginAttempts = new Map();
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

// POST /api/client/auth/signin - Client login
router.post('/signin', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validate input
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required',
        code: 'MISSING_CREDENTIALS'
      });
    }

    // Sanitize inputs
    const sanitizedUsername = sanitize(username);

    // Check for account lockout
    const attemptKey = req.ip;
    const attempts = loginAttempts.get(attemptKey);

    if (attempts && attempts.count >= MAX_LOGIN_ATTEMPTS) {
      const timeLeft = attempts.lockedUntil - Date.now();
      if (timeLeft > 0) {
        return res.status(429).json({
          success: false,
          message: `Too many failed login attempts. Try again in ${Math.ceil(timeLeft / 60000)} minutes.`,
          code: 'ACCOUNT_LOCKED',
          retryAfter: Math.ceil(timeLeft / 1000)
        });
      } else {
        // Lockout period expired, reset attempts
        loginAttempts.delete(attemptKey);
      }
    }

    // Query user from database
    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE username = ? AND role = ?',
      [sanitizedUsername, 'client']
    );

    if (rows.length === 0) {
      // Track failed attempt
      if (!attempts) {
        loginAttempts.set(attemptKey, { count: 1, lockedUntil: null });
      } else {
        attempts.count++;
        if (attempts.count >= MAX_LOGIN_ATTEMPTS) {
          attempts.lockedUntil = Date.now() + LOCKOUT_DURATION;
        }
      }

      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
        code: 'INVALID_CREDENTIALS'
      });
    }

    const user = rows[0];

    // Verify password (supports both hashed and plain passwords)
    let isPasswordValid = false;

    if (user.password && user.password.startsWith('$2')) {
      // Password is hashed
      isPasswordValid = await bcrypt.compare(password, user.password);
    } else {
      // Plain text password (legacy)
      isPasswordValid = (password === user.password);

      // Auto-migrate to hashed password
      if (isPasswordValid) {
        const hashedPassword = await bcrypt.hash(password, 10);
        await pool.execute(
          'UPDATE users SET password = ? WHERE id = ?',
          [hashedPassword, user.id]
        );
      }
    }

    if (!isPasswordValid) {
      // Track failed attempt
      if (!attempts) {
        loginAttempts.set(attemptKey, { count: 1, lockedUntil: null });
      } else {
        attempts.count++;
        if (attempts.count >= MAX_LOGIN_ATTEMPTS) {
          attempts.lockedUntil = Date.now() + LOCKOUT_DURATION;
        }
      }

      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
        code: 'INVALID_CREDENTIALS'
      });
    }

    // Reset login attempts on successful login
    loginAttempts.delete(attemptKey);

    // Create session
    req.session.regenerate((err) => {
      if (err) {
        console.error('Session regeneration error:', err);
        return res.status(500).json({
          success: false,
          message: 'Session error',
          code: 'SESSION_ERROR'
        });
      }

      req.session.user = {
        id: user.id,
        username: user.username,
        role: user.role
      };
      req.session.isClient = true;

      req.session.save((err) => {
        if (err) {
          console.error('Session save error:', err);
          return res.status(500).json({
            success: false,
            message: 'Session save error',
            code: 'SESSION_SAVE_ERROR'
          });
        }

        console.log(`✅ Client login successful: ${user.username} (ID: ${user.id})`);

        return res.json({
          success: true,
          message: 'Login successful',
          user: {
            id: user.id,
            username: user.username,
            role: user.role
          }
        });
      });
    });

  } catch (error) {
    console.error('Client signin error:', error);
    return res.status(500).json({
      success: false,
      message: 'An error occurred during login',
      code: 'SERVER_ERROR'
    });
  }
});

// GET /api/client/auth/check - Check client session
router.get('/check', (req, res) => {
  if (req.session && req.session.user && req.session.isClient) {
    return res.json({
      success: true,
      user: req.session.user
    });
  }

  return res.json({
    success: false,
    message: 'Not authenticated'
  });
});

// POST /api/client/auth/signout - Client logout
router.post('/signout', (req, res) => {
  if (req.session) {
    req.session.destroy((err) => {
      if (err) {
        console.error('Signout error:', err);
        return res.status(500).json({
          success: false,
          message: 'Error signing out'
        });
      }

      res.clearCookie('connect.sid');
      return res.json({
        success: true,
        message: 'Signed out successfully'
      });
    });
  } else {
    return res.json({
      success: true,
      message: 'No active session'
    });
  }
});

module.exports = router;
