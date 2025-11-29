// scripts/users.js - User management routes
const express = require('express');
const router = express.Router();
const pool = require('../server/database');
const { checkSession } = require('../middleware/auth');
const { sanitize } = require('../middleware/security');

// Apply session check to all routes
router.use(checkSession);

// GET /api/admin/users - Fetch all users
router.get('/', async (req, res) => {
  try {
    // MySQL2 stored procedures return multiple result sets
    const [rows] = await pool.execute('CALL sp_GetAllUsers()');
    
    // MySQL stored procedures return results as nested arrays
    // The actual data is in rows[0] which is an array of result sets
    // For single result set procedures, use rows[0] or rows[0][0]
    const users = (Array.isArray(rows) && rows.length > 0 && Array.isArray(rows[0])) 
      ? rows[0] 
      : rows;

    return res.json({
      success: true,
      users: users
    });
  } catch (error) {
    console.error('Get users error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch users',
      error: error.message
    });
  }
});

// POST /api/admin/users - Handle user actions (add, delete, reset, save)
router.post('/', async (req, res) => {
  try {
    const { action } = req.body;

    switch (action) {
      case 'add':
        return await handleAddUser(req, res);
      case 'delete':
        return await handleDeleteUser(req, res);
      case 'reset':
        return await handleResetPassword(req, res);
      case 'save':
        return await handleUpdateUsername(req, res);
      default:
        return res.status(400).json({
          success: false,
          message: 'Unknown action'
        });
    }
  } catch (error) {
    console.error('User action error:', error);
    return res.status(500).json({
      success: false,
      message: 'Database query failed',
      error: error.message
    });
  }
});

// Add new user
async function handleAddUser(req, res) {
  const { username, role } = req.body;

  if (!username || !username.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Username is required'
    });
  }

  // Use provided role or default to 'admin'
  const userRole = role && ['admin', 'user'].includes(role) ? role : 'admin';
  const defaultPassword = '123'; // In production, consider hashing this

  try {
    // MySQL2 stored procedures return multiple result sets
    const [rows] = await pool.execute(
      'CALL sp_AddUser(?, ?, ?)',
      [username.trim(), userRole, defaultPassword]
    );

    // Get the new user ID from the stored procedure result
    // For procedures returning result sets, check rows[0] or rows[0][0]
    let newUserId = null;
    if (Array.isArray(rows) && rows.length > 0) {
      const resultSet = Array.isArray(rows[0]) ? rows[0] : rows;
      newUserId = resultSet[0] ? resultSet[0].new_user_id : null;
    }

    return res.json({
      success: true,
      message: `User added successfully (role: ${userRole}, password: 123)`,
      new_user_id: newUserId
    });
  } catch (error) {
    throw error;
  }
}

// Delete user
async function handleDeleteUser(req, res) {
  const { id } = req.body;

  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'User ID required'
    });
  }

  try {
    await pool.execute('CALL sp_DeleteUser(?)', [parseInt(id)]);
    return res.json({
      success: true,
      message: 'User deleted'
    });
  } catch (error) {
    throw error;
  }
}

// Reset user password
async function handleResetPassword(req, res) {
  const { id } = req.body;

  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'User ID required'
    });
  }

  const resetPassword = '123'; // In production, consider hashing this

  try {
    await pool.execute('CALL sp_ResetUserPassword(?, ?)', [
      parseInt(id),
      resetPassword
    ]);

    return res.json({
      success: true,
      message: 'Password reset to 123'
    });
  } catch (error) {
    throw error;
  }
}

// Update username
async function handleUpdateUsername(req, res) {
  const { id, username } = req.body;

  if (!id || !username || !username.trim()) {
    return res.status(400).json({
      success: false,
      message: 'User ID and username required'
    });
  }

  try {
    await pool.execute('CALL sp_UpdateUsername(?, ?)', [
      parseInt(id),
      username.trim()
    ]);

    return res.json({
      success: true,
      message: 'Username updated'
    });
  } catch (error) {
    throw error;
  }
}

module.exports = router;

