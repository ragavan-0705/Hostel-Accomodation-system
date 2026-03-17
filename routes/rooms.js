const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all rooms (with optional hostel filter)
router.get('/', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        let query = `SELECT r.*, h.name as hostel_name, h.block_code FROM rooms r JOIN hostels h ON r.hostel_id = h.id`;
        const params = [];

        if (req.query.hostel_id) {
            query += ' WHERE r.hostel_id = ?';
            params.push(req.query.hostel_id);
        }
        if (req.query.status) {
            query += params.length ? ' AND' : ' WHERE';
            query += ' r.status = ?';
            params.push(req.query.status);
        }

        query += ' ORDER BY h.name, r.room_number';
        const rooms = db.prepare(query).all(...params);
        db.close();
        res.json(rooms);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch rooms.' });
    }
});

// Get available rooms
router.get('/available', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        const rooms = db.prepare(`
      SELECT r.*, h.name as hostel_name, h.block_code 
      FROM rooms r JOIN hostels h ON r.hostel_id = h.id 
      WHERE r.current_occupancy < r.capacity AND r.status = 'available'
      ORDER BY h.name, r.room_number
    `).all();
        db.close();
        res.json(rooms);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch available rooms.' });
    }
});

// Create room (admin only)
router.post('/', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const { hostel_id, room_number, floor, room_type, capacity, fee_per_semester } = req.body;
        const db = getDb();
        const result = db.prepare(
            'INSERT INTO rooms (hostel_id, room_number, floor, room_type, capacity, fee_per_semester) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(hostel_id, room_number, floor || 0, room_type || 'shared', capacity || 2, fee_per_semester || 0);
        db.close();
        res.status(201).json({ message: 'Room created.', id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: 'Failed to create room.' });
    }
});

// Update room
router.put('/:id', authenticateToken, authorize('admin', 'warden'), (req, res) => {
    try {
        const { room_number, floor, room_type, capacity, fee_per_semester, status } = req.body;
        const db = getDb();
        db.prepare(`UPDATE rooms SET 
      room_number=COALESCE(?,room_number), floor=COALESCE(?,floor), room_type=COALESCE(?,room_type),
      capacity=COALESCE(?,capacity), fee_per_semester=COALESCE(?,fee_per_semester), status=COALESCE(?,status)
      WHERE id=?`
        ).run(room_number, floor, room_type, capacity, fee_per_semester, status, req.params.id);
        db.close();
        res.json({ message: 'Room updated.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update room.' });
    }
});

// Delete room
router.delete('/:id', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const db = getDb();
        db.prepare('DELETE FROM rooms WHERE id = ?').run(req.params.id);
        db.close();
        res.json({ message: 'Room deleted.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete room.' });
    }
});

module.exports = router;
