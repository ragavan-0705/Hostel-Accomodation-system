const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Get complaints
router.get('/', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        let query, params = [];

        if (req.user.role === 'student') {
            query = `SELECT c.*, ru.full_name as resolved_by_name
               FROM complaints c
               LEFT JOIN users ru ON c.resolved_by = ru.id
               WHERE c.student_id = ? ORDER BY c.created_at DESC`;
            params = [req.user.id];
        } else {
            query = `SELECT c.*, u.full_name as student_name, u.email as student_email, s.roll_number,
               ru.full_name as resolved_by_name
               FROM complaints c
               JOIN users u ON c.student_id = u.id
               LEFT JOIN students s ON u.id = s.user_id
               LEFT JOIN users ru ON c.resolved_by = ru.id
               ORDER BY c.created_at DESC`;
        }

        const complaints = db.prepare(query).all(...params);
        db.close();
        res.json(complaints);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch complaints.' });
    }
});

// Create complaint (student)
router.post('/', authenticateToken, authorize('student'), (req, res) => {
    try {
        const { category, subject, description } = req.body;
        const db = getDb();
        const result = db.prepare(
            'INSERT INTO complaints (student_id, category, subject, description) VALUES (?, ?, ?, ?)'
        ).run(req.user.id, category || 'general', subject, description);
        db.close();
        res.status(201).json({ message: 'Complaint submitted.', id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: 'Failed to submit complaint.' });
    }
});

// Update complaint status (warden/admin)
router.put('/:id', authenticateToken, authorize('warden', 'admin'), (req, res) => {
    try {
        const { status, resolution_notes } = req.body;
        const db = getDb();
        db.prepare(
            'UPDATE complaints SET status = ?, resolution_notes = ?, resolved_by = ?, resolved_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(status, resolution_notes, req.user.id, req.params.id);
        db.close();
        res.json({ message: `Complaint marked as ${status}.` });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update complaint.' });
    }
});

module.exports = router;
