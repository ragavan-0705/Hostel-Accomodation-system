const express = require('express');
const multer = require('multer');
const path = require('path');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Configure multer for image uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '..', 'uploads'));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// Get lost & found items
router.get('/', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        let query = `SELECT li.*, u.full_name as reported_by_name,
                 vu.full_name as verified_by_name
                 FROM lost_items li
                 JOIN users u ON li.reported_by = u.id
                 LEFT JOIN users vu ON li.verified_by = vu.id`;
        const params = [];

        if (req.query.type) {
            query += ' WHERE li.item_type = ?';
            params.push(req.query.type);
        }

        query += ' ORDER BY li.created_at DESC';
        const items = db.prepare(query).all(...params);
        db.close();
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch items.' });
    }
});

// Report lost/found item
router.post('/', authenticateToken, upload.single('photo'), (req, res) => {
    try {
        const { item_type, item_name, description, location } = req.body;
        const photo_url = req.file ? '/uploads/' + req.file.filename : null;
        const db = getDb();

        const result = db.prepare(
            'INSERT INTO lost_items (reported_by, item_type, item_name, description, location, photo_url) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(req.user.id, item_type, item_name, description, location, photo_url);

        db.close();
        res.status(201).json({ message: `${item_type === 'lost' ? 'Lost' : 'Found'} item reported.`, id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: 'Failed to report item.' });
    }
});

// Update item status (warden/admin)
router.put('/:id', authenticateToken, authorize('warden', 'admin'), (req, res) => {
    try {
        const { status, returned_to } = req.body;
        const db = getDb();

        db.prepare(
            'UPDATE lost_items SET status = ?, verified_by = ?, returned_to = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(status, req.user.id, returned_to || null, req.params.id);

        db.close();
        res.json({ message: `Item marked as ${status}.` });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update item.' });
    }
});

// Delete item (admin)
router.delete('/:id', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const db = getDb();
        db.prepare('DELETE FROM lost_items WHERE id = ?').run(req.params.id);
        db.close();
        res.json({ message: 'Item deleted.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete item.' });
    }
});

module.exports = router;
