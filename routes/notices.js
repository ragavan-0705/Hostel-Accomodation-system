const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Get notices
router.get('/', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        let query = `SELECT n.*, u.full_name as posted_by_name
                 FROM notices n
                 JOIN users u ON n.posted_by = u.id
                 WHERE n.is_active = 1`;

        if (req.user.role === 'student') {
            query += " AND (n.target_audience = 'all' OR n.target_audience = 'students')";
        }

        query += ' ORDER BY n.priority DESC, n.created_at DESC';
        const notices = db.prepare(query).all();
        db.close();
        res.json(notices);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch notices.' });
    }
});

// Create notice (warden/admin)
router.post('/', authenticateToken, authorize('warden', 'admin'), (req, res) => {
    try {
        const { title, content, target_audience, priority, expires_at } = req.body;
        const db = getDb();
        const result = db.prepare(
            'INSERT INTO notices (title, content, posted_by, target_audience, priority, expires_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(title, content, req.user.id, target_audience || 'all', priority || 'normal', expires_at || null);
        db.close();
        res.status(201).json({ message: 'Notice posted.', id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: 'Failed to post notice.' });
    }
});

// Update notice
router.put('/:id', authenticateToken, authorize('warden', 'admin'), (req, res) => {
    try {
        const { title, content, target_audience, priority, is_active } = req.body;
        const db = getDb();
        db.prepare(
            'UPDATE notices SET title=COALESCE(?,title), content=COALESCE(?,content), target_audience=COALESCE(?,target_audience), priority=COALESCE(?,priority), is_active=COALESCE(?,is_active) WHERE id=?'
        ).run(title, content, target_audience, priority, is_active, req.params.id);
        db.close();
        res.json({ message: 'Notice updated.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update notice.' });
    }
});

// Delete notice
router.delete('/:id', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const db = getDb();
        db.prepare('DELETE FROM notices WHERE id = ?').run(req.params.id);
        db.close();
        res.json({ message: 'Notice deleted.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete notice.' });
    }
});

module.exports = router;
