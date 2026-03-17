const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Get shift requests
router.get('/', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        let query, params = [];

        if (req.user.role === 'student') {
            query = `SELECT sr.*, 
               cr.room_number as current_room_number, ch.name as current_hostel_name,
               pr.room_number as preferred_room_number, ph.name as preferred_hostel_name,
               nr.room_number as new_room_number, nh.name as new_hostel_name
               FROM room_shift_requests sr
               JOIN rooms cr ON sr.current_room_id = cr.id
               JOIN hostels ch ON cr.hostel_id = ch.id
               LEFT JOIN rooms pr ON sr.preferred_room_id = pr.id
               LEFT JOIN hostels ph ON pr.hostel_id = ph.id
               LEFT JOIN rooms nr ON sr.new_room_id = nr.id
               LEFT JOIN hostels nh ON nr.hostel_id = nh.id
               WHERE sr.student_id = ? ORDER BY sr.created_at DESC`;
            params = [req.user.id];
        } else {
            query = `SELECT sr.*, u.full_name as student_name, s.roll_number,
               cr.room_number as current_room_number, ch.name as current_hostel_name,
               pr.room_number as preferred_room_number, ph.name as preferred_hostel_name,
               nr.room_number as new_room_number, nh.name as new_hostel_name
               FROM room_shift_requests sr
               JOIN users u ON sr.student_id = u.id
               LEFT JOIN students s ON u.id = s.user_id
               JOIN rooms cr ON sr.current_room_id = cr.id
               JOIN hostels ch ON cr.hostel_id = ch.id
               LEFT JOIN rooms pr ON sr.preferred_room_id = pr.id
               LEFT JOIN hostels ph ON pr.hostel_id = ph.id
               LEFT JOIN rooms nr ON sr.new_room_id = nr.id
               LEFT JOIN hostels nh ON nr.hostel_id = nh.id
               ORDER BY sr.created_at DESC`;
        }

        const requests = db.prepare(query).all(...params);
        db.close();
        res.json(requests);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch shift requests.' });
    }
});

// Create shift request (student)
router.post('/', authenticateToken, authorize('student'), (req, res) => {
    try {
        const { preferred_room_id, reason } = req.body;
        const db = getDb();

        // Get current allocation
        const allocation = db.prepare("SELECT * FROM allocations WHERE student_id = ? AND is_active = 1").get(req.user.id);
        if (!allocation) {
            db.close();
            return res.status(400).json({ error: 'You do not have a current room allocation.' });
        }

        // Check for pending shift request
        const pending = db.prepare("SELECT id FROM room_shift_requests WHERE student_id = ? AND status = 'pending'").get(req.user.id);
        if (pending) {
            db.close();
            return res.status(400).json({ error: 'You already have a pending shift request.' });
        }

        const result = db.prepare(
            'INSERT INTO room_shift_requests (student_id, current_room_id, preferred_room_id, reason) VALUES (?, ?, ?, ?)'
        ).run(req.user.id, allocation.room_id, preferred_room_id || null, reason);

        db.close();
        res.status(201).json({ message: 'Shift request submitted.', id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: 'Failed to submit shift request.' });
    }
});

// Review shift request (warden/admin)
router.put('/:id', authenticateToken, authorize('warden', 'admin'), (req, res) => {
    try {
        const { status, new_room_id, review_notes } = req.body;
        const db = getDb();

        const request = db.prepare('SELECT * FROM room_shift_requests WHERE id = ?').get(req.params.id);
        if (!request) {
            db.close();
            return res.status(404).json({ error: 'Shift request not found.' });
        }

        if (status === 'approved' && new_room_id) {
            // Deallocate old room
            db.prepare('UPDATE allocations SET is_active = 0 WHERE student_id = ? AND is_active = 1').run(request.student_id);
            db.prepare('UPDATE rooms SET current_occupancy = MAX(0, current_occupancy - 1) WHERE id = ?').run(request.current_room_id);
            db.prepare("UPDATE rooms SET status = 'available' WHERE id = ? AND status = 'full'").run(request.current_room_id);

            // Allocate new room
            const newRoom = db.prepare('SELECT * FROM rooms WHERE id = ?').get(new_room_id);
            db.prepare('INSERT INTO allocations (student_id, room_id, hostel_id, allocated_by) VALUES (?, ?, ?, ?)')
                .run(request.student_id, new_room_id, newRoom.hostel_id, req.user.id);
            db.prepare('UPDATE rooms SET current_occupancy = current_occupancy + 1 WHERE id = ?').run(new_room_id);

            const updatedRoom = db.prepare('SELECT * FROM rooms WHERE id = ?').get(new_room_id);
            if (updatedRoom.current_occupancy >= updatedRoom.capacity) {
                db.prepare("UPDATE rooms SET status = 'full' WHERE id = ?").run(new_room_id);
            }
        }

        db.prepare(
            'UPDATE room_shift_requests SET status = ?, new_room_id = ?, review_notes = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(status, new_room_id || null, review_notes, req.user.id, req.params.id);

        db.close();
        res.json({ message: `Shift request ${status}.` });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update shift request.' });
    }
});

module.exports = router;
