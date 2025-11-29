const express = require('express');
const router = express.Router();
const pool = require('../server/database');
const { checkSession } = require('../middleware/auth');
const { sanitize } = require('../middleware/security');

// GET /api/admin/locations - Get all locations
router.get('/', async (req, res) => {
  try {
    const { type } = req.query;
    const locationType = type ? sanitize(type) : null;

    const [rows] = await pool.execute('CALL sp_GetLocations(?)', [
      locationType || ''
    ]);

    let locations = [];
    if (Array.isArray(rows) && rows.length > 0) {
      locations = Array.isArray(rows[0]) ? rows[0] : rows;
    }

    return res.json({ success: true, data: locations });

  } catch (error) {
    console.error('Get locations error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

router.use(checkSession);

// POST /api/admin/locations/add - Add a location with floor handling
router.post('/add', async (req, res) => {
  try {
    const { room_number, type, latitude, longitude, floor } = req.body;

    if (!room_number || !type || !floor) {
      return res.status(400).json({
        success: false,
        error: 'Room number, type, and floor are required'
      });
    }

    const roomNumber = sanitize(room_number);
    const locationType = sanitize(type);
    const floorName = sanitize(floor);
    const lat = latitude !== undefined ? parseFloat(latitude) : null;
    const lng = longitude !== undefined ? parseFloat(longitude) : null;

    // Get or create floor and get its ID
    const [floorResult] = await pool.execute('CALL sp_GetOrCreateFloor(?)', [floorName]);
    const floorId = floorResult[0][0].id;

    // Add location with floor_id
    const [addResult] = await pool.execute('CALL sp_AddLocation(?, ?, ?, ?, ?)', [
      roomNumber, locationType, lat, lng, floorId
    ]);

    const newId = addResult[0] ? addResult[0].new_location_id : null;

    return res.json({
      success: true,
      id: newId,
      message: 'Location added successfully'
    });

  } catch (error) {
    console.error('Add location error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/admin/locations/update - Update location
router.post('/update', async (req, res) => {
  try {
    const { id, room_number, type, latitude, longitude, floor } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Location ID is required.'
      });
    }

    const locationId = parseInt(id);
    const roomNumber = room_number ? sanitize(room_number) : null;
    const locationType = type ? sanitize(type) : null;
    const floorName = floor ? sanitize(floor) : null;
    const lat = latitude !== undefined ? parseFloat(latitude) : null;
    const lng = longitude !== undefined ? parseFloat(longitude) : null;

    let floorId = null;

    // If floor is provided, get or create it
    if (floorName) {
      const [floorResult] = await pool.execute('CALL sp_GetOrCreateFloor(?)', [floorName]);
      floorId = floorResult[0][0].id;
    }

    // Stored procedure call
    const [rows] = await pool.execute(
      'CALL sp_UpdateLocation(?, ?, ?, ?, ?, ?)',
      [locationId, roomNumber, locationType, lat, lng, floorId]
    );

    // Read the result from the first resultset
    const result = rows?.[0]?.[0];

    if (result && result.success == 1) {
      return res.json({ success: true, message: result.message });
    } else {
      return res.json({
        success: false,
        message: result ? result.message : 'Update failed.'
      });
    }

  } catch (error) {
    console.error('Update location error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/admin/locations/delete - Delete location
router.post('/delete', async (req, res) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Location ID is required'
      });
    }

    const locationId = parseInt(id);

    const [rows] = await pool.execute('CALL sp_DeleteLocation(?)', [locationId]);

    const result = rows?.[0]?.[0] || null;

    if (result && result.success == 1) {
      return res.json({ success: true, message: result.message });
    } else {
      return res.json({
        success: false,
        error: result ? result.message : 'Failed to delete location'
      });
    }

  } catch (error) {
    console.error('Delete location error:', error);
    return res.status(500).json({
      success: false,
      error: 'Database error: ' + error.message
    });
  }
});

module.exports = router;