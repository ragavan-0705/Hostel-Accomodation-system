const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Get applications
router.get('/', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        let query, params = [];

        if (req.user.role === 'student') {
            query = `SELECT a.*, h.name as hostel_name FROM applications a 
               LEFT JOIN hostels h ON a.preferred_hostel_id = h.id 
               WHERE a.student_id = ? ORDER BY a.created_at DESC`;
            params = [req.user.id];
        } else {
            query = `SELECT a.*, h.name as hostel_name, u.full_name as student_name, u.email as student_email,
               s.roll_number, s.department
               FROM applications a 
               LEFT JOIN hostels h ON a.preferred_hostel_id = h.id
               JOIN users u ON a.student_id = u.id
               LEFT JOIN students s ON u.id = s.user_id
               ORDER BY a.created_at DESC`;
        }

        const applications = db.prepare(query).all(...params);
        db.close();
        res.json(applications);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch applications.' });
    }
});

// Create application (student only)
router.post('/', authenticateToken, authorize('student'), (req, res) => {
    try {
        const { preferred_hostel_id, preferred_room_type, reason } = req.body;
        const db = getDb();

        // Check if student already has a pending application
        const existing = db.prepare("SELECT id FROM applications WHERE student_id = ? AND status = 'pending'").get(req.user.id);
        if (existing) {
            db.close();
            return res.status(400).json({ error: 'You already have a pending application.' });
        }

        // Check if student already has an active allocation
        const allocation = db.prepare("SELECT id FROM allocations WHERE student_id = ? AND is_active = 1").get(req.user.id);
        if (allocation) {
            db.close();
            return res.status(400).json({ error: 'You already have a room allocated.' });
        }

        const result = db.prepare(
            'INSERT INTO applications (student_id, preferred_hostel_id, preferred_room_type, reason) VALUES (?, ?, ?, ?)'
        ).run(req.user.id, preferred_hostel_id, preferred_room_type || 'shared', reason);
        db.close();
        res.status(201).json({ message: 'Application submitted successfully.', id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: 'Failed to submit application.' });
    }
});

// Review application (warden/admin)
router.put('/:id', authenticateToken, authorize('warden', 'admin'), (req, res) => {
    try {
        const { status, review_notes } = req.body;
        const db = getDb();

        db.prepare(
            'UPDATE applications SET status = ?, review_notes = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(status, review_notes, req.user.id, req.params.id);

        db.close();
        res.json({ message: `Application ${status}.` });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update application.' });
    }
});

module.exports = router;
