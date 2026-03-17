const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Get allocations
router.get('/', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        let query, params = [];

        if (req.user.role === 'student') {
            query = `SELECT al.*, r.room_number, r.room_type, r.fee_per_semester, h.name as hostel_name, h.block_code
               FROM allocations al
               JOIN rooms r ON al.room_id = r.id
               JOIN hostels h ON al.hostel_id = h.id
               WHERE al.student_id = ? AND al.is_active = 1`;
            params = [req.user.id];
        } else {
            query = `SELECT al.*, r.room_number, r.room_type, r.fee_per_semester, h.name as hostel_name, h.block_code,
               u.full_name as student_name, u.email as student_email, s.roll_number
               FROM allocations al
               JOIN rooms r ON al.room_id = r.id
               JOIN hostels h ON al.hostel_id = h.id
               JOIN users u ON al.student_id = u.id
               LEFT JOIN students s ON u.id = s.user_id
               WHERE al.is_active = 1
               ORDER BY al.allocated_at DESC`;
        }

        const allocations = db.prepare(query).all(...params);
        db.close();
        res.json(allocations);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch allocations.' });
    }
});

// Allocate room (warden/admin)
router.post('/', authenticateToken, authorize('warden', 'admin'), (req, res) => {
    try {
        const { student_id, room_id } = req.body;
        const db = getDb();

        // Check if student already has an allocation
        const existing = db.prepare("SELECT id FROM allocations WHERE student_id = ? AND is_active = 1").get(student_id);
        if (existing) {
            db.close();
            return res.status(400).json({ error: 'Student already has an active room allocation.' });
        }

        // Get room details
        const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(room_id);
        if (!room) {
            db.close();
            return res.status(404).json({ error: 'Room not found.' });
        }
        if (room.current_occupancy >= room.capacity) {
            db.close();
            return res.status(400).json({ error: 'Room is already at full capacity.' });
        }

        // Create allocation
        const result = db.prepare(
            'INSERT INTO allocations (student_id, room_id, hostel_id, allocated_by) VALUES (?, ?, ?, ?)'
        ).run(student_id, room_id, room.hostel_id, req.user.id);

        // Update room occupancy
        db.prepare('UPDATE rooms SET current_occupancy = current_occupancy + 1 WHERE id = ?').run(room_id);

        // Update room status if full
        const updatedRoom = db.prepare('SELECT * FROM rooms WHERE id = ?').get(room_id);
        if (updatedRoom.current_occupancy >= updatedRoom.capacity) {
            db.prepare("UPDATE rooms SET status = 'full' WHERE id = ?").run(room_id);
        }

        // Update application status to approved if exists
        db.prepare("UPDATE applications SET status = 'approved', reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP WHERE student_id = ? AND status = 'pending'")
            .run(req.user.id, student_id);

        db.close();
        res.status(201).json({ message: 'Room allocated successfully.', id: result.lastInsertRowid });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to allocate room.' });
    }
});

// Deallocate (admin/warden)
router.delete('/:id', authenticateToken, authorize('warden', 'admin'), (req, res) => {
    try {
        const db = getDb();
        const allocation = db.prepare('SELECT * FROM allocations WHERE id = ? AND is_active = 1').get(req.params.id);
        if (!allocation) {
            db.close();
            return res.status(404).json({ error: 'Allocation not found.' });
        }

        db.prepare('UPDATE allocations SET is_active = 0 WHERE id = ?').run(req.params.id);
        db.prepare('UPDATE rooms SET current_occupancy = MAX(0, current_occupancy - 1) WHERE id = ?').run(allocation.room_id);
        db.prepare("UPDATE rooms SET status = 'available' WHERE id = ? AND status = 'full'").run(allocation.room_id);

        db.close();
        res.json({ message: 'Room deallocated successfully.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to deallocate room.' });
    }
});

module.exports = router;
