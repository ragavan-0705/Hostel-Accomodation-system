const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all hostels
router.get('/', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        const hostels = db.prepare(`
      SELECT h.*, 
        (SELECT COUNT(*) FROM rooms WHERE hostel_id = h.id) as total_rooms,
        (SELECT COALESCE(SUM(current_occupancy), 0) FROM rooms WHERE hostel_id = h.id) as total_occupancy,
        (SELECT COALESCE(SUM(capacity), 0) FROM rooms WHERE hostel_id = h.id) as total_capacity
      FROM hostels h ORDER BY h.name
    `).all();
        db.close();
        res.json(hostels);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch hostels.' });
    }
});

// Get single hostel
router.get('/:id', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        const hostel = db.prepare('SELECT * FROM hostels WHERE id = ?').get(req.params.id);
        const rooms = db.prepare('SELECT * FROM rooms WHERE hostel_id = ? ORDER BY room_number').all(req.params.id);
        db.close();
        if (!hostel) return res.status(404).json({ error: 'Hostel not found.' });
        res.json({ ...hostel, rooms });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch hostel.' });
    }
});

// Create hostel (admin only)
router.post('/', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const { name, block_code, gender, address, description } = req.body;
        const db = getDb();
        const result = db.prepare(
            'INSERT INTO hostels (name, block_code, gender, address, description) VALUES (?, ?, ?, ?, ?)'
        ).run(name, block_code, gender || 'co-ed', address, description);
        db.close();
        res.status(201).json({ message: 'Hostel created.', id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: 'Failed to create hostel.' });
    }
});

// Update hostel
router.put('/:id', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const { name, block_code, gender, address, description } = req.body;
        const db = getDb();
        db.prepare('UPDATE hostels SET name=COALESCE(?,name), block_code=COALESCE(?,block_code), gender=COALESCE(?,gender), address=COALESCE(?,address), description=COALESCE(?,description) WHERE id=?')
            .run(name, block_code, gender, address, description, req.params.id);
        db.close();
        res.json({ message: 'Hostel updated.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update hostel.' });
    }
});

// Delete hostel
router.delete('/:id', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const db = getDb();
        db.prepare('DELETE FROM hostels WHERE id = ?').run(req.params.id);
        db.close();
        res.json({ message: 'Hostel deleted.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete hostel.' });
    }
});

module.exports = router;
