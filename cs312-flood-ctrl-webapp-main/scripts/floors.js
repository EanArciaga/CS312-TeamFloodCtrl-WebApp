const express = require('express');
const router = express.Router();
const pool = require('../server/database');
const { checkSession } = require('../middleware/auth');
const { sanitize } = require('../middleware/security');

router.use(checkSession);

const imageMap = {
  '3rd Floor': '../res/images/3rd floor.drawio.png',
  '4th Floor': '../res/images/4th floor.drawio.png',
  '5th Floor': '../res/images/5th floor.drawio.png',
  '6th Floor': '../res/images/6th floor.drawio.png'
};

const defaultFloorImage = '../res/images/default-floor.png';

const handleError = (error, routeName, res) => {
  console.error(`${routeName} error:`, error);
  return res.status(500).json({
    success: false,
    error: error.message
  });
};

const validateFields = (fields, res) => {
  for (const [field, value] of Object.entries(fields)) {
    if (!value) {
      return res.status(400).json({
        success: false,
        error: `${field} is required`
      });
    }
  }
  return null;
};

const sendSuccess = (data = null, message = 'Operation successful') => ({
  success: true,
  message,
  ...(data && { data })
});

// GET /api/admin/floors - Get all floors
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute('CALL sp_GetAllFloors()');
    let floors = [];

    if (Array.isArray(rows) && rows.length > 0) {
      floors = Array.isArray(rows[0]) ? rows[0] : rows;
    }

    return res.json(sendSuccess(floors));

  } catch (error) {
    handleError(error, 'Get floors', res);
  }
});

// POST /api/admin/floors/add - Add a floor
router.post('/add', async (req, res) => {
  try {
    const { name } = req.body;

    const validationError = validateFields({ name }, res);
    if (validationError) return validationError;

    const floorName = sanitize(name);

    const [result] = await pool.execute('CALL sp_AddFloor(?)', [floorName]);
    const newId = result[0] ? result[0].new_floor_id : null;

    return res.json(sendSuccess(
      { id: newId },
      'Floor added successfully'
    ));

  } catch (error) {
    handleError(error, 'Add floor', res);
  }
});

// POST /api/admin/floors/update - Update floor
router.post('/update', async (req, res) => {
  try {
    const { id, name } = req.body;

    const validationError = validateFields({ id, name }, res);
    if (validationError) return validationError;

    const floorId = parseInt(id);
    const floorName = name ? sanitize(name) : null;

    await pool.execute('UPDATE floors SET name = ? WHERE id = ?', [floorName, floorId]);

    return res.json(sendSuccess(null, 'Floor updated successfully'));

  } catch (error) {
    handleError(error, 'Update floor', res);
  }
});

// POST /api/admin/floors/delete - Delete floor
router.post('/delete', async (req, res) => {
  try {
    const { id } = req.body;

    const validationError = validateFields({ id }, res);
    if (validationError) return validationError;

    const floorId = parseInt(id);

    const [rows] = await pool.execute('CALL sp_DeleteFloor(?)', [floorId]);
    const result = rows?.[0]?.[0] || null;

    if (result && result.success == 1) {
      return res.json(sendSuccess(null, result.message));
    } else {
      return res.json({
        success: false,
        error: result ? result.message : 'Failed to delete floor'
      });
    }

  } catch (error) {
    handleError(error, 'Delete floor', res);
  }
});

// FLOOR IMAGE UTILITIES
router.get('/image-map', (req, res) => {
  res.json(sendSuccess(imageMap));
});

module.exports = router;
module.exports.imageMap = imageMap; // Export the image map
module.exports.defaultFloorImage = defaultFloorImage; // Export default image

module.exports.floorImageUtils = {
  getFloorImagePath: (floorName) => {
    return imageMap[floorName] || defaultFloorImage;
  },

  escapeHtml: (s) => {
    return String(s || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }
};