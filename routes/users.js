const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all users (admin only)
router.get('/', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const db = getDb();
        const users = db.prepare(`
      SELECT u.id, u.email, u.role, u.full_name, u.phone, u.is_active, u.created_at,
             s.roll_number, s.department, s.year_of_study, s.gender
      FROM users u
      LEFT JOIN students s ON u.id = s.user_id
      ORDER BY u.created_at DESC
    `).all();
        db.close();
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch users.' });
    }
});

// Get single user
router.get('/:id', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        const user = db.prepare(`
      SELECT u.id, u.email, u.role, u.full_name, u.phone, u.is_active, u.created_at,
             s.roll_number, s.department, s.year_of_study, s.gender, s.guardian_name, s.guardian_phone, s.address
      FROM users u
      LEFT JOIN students s ON u.id = s.user_id
      WHERE u.id = ?
    `).get(req.params.id);
        db.close();
        if (!user) return res.status(404).json({ error: 'User not found.' });
        res.json(user);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch user.' });
    }
});

// Create user (admin only)
router.post('/', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const { email, password, role, full_name, phone, roll_number, department, year_of_study, gender, employee_id, assigned_hostel_id } = req.body;
        const db = getDb();

        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        if (existing) {
            db.close();
            return res.status(400).json({ error: 'Email already exists.' });
        }

        const hashedPassword = bcrypt.hashSync(password || 'password123', 10);
        const result = db.prepare(
            'INSERT INTO users (email, password, role, full_name, phone) VALUES (?, ?, ?, ?, ?)'
        ).run(email, hashedPassword, role, full_name, phone || null);

        if (role === 'student') {
            db.prepare(
                'INSERT INTO students (user_id, roll_number, department, year_of_study, gender) VALUES (?, ?, ?, ?, ?)'
            ).run(result.lastInsertRowid, roll_number || `STU${Date.now()}`, department, year_of_study || 1, gender);
        } else if (role === 'warden') {
            db.prepare(
                'INSERT INTO wardens (user_id, employee_id, assigned_hostel_id) VALUES (?, ?, ?)'
            ).run(result.lastInsertRowid, employee_id || `EMP${Date.now()}`, assigned_hostel_id || null);
        }

        db.close();
        res.status(201).json({ message: 'User created successfully.', id: result.lastInsertRowid });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to create user.' });
    }
});

// Update user
router.put('/:id', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const { full_name, phone, is_active, department, year_of_study } = req.body;
        const db = getDb();

        db.prepare('UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone), is_active = COALESCE(?, is_active) WHERE id = ?')
            .run(full_name, phone, is_active, req.params.id);

        if (department || year_of_study) {
            db.prepare('UPDATE students SET department = COALESCE(?, department), year_of_study = COALESCE(?, year_of_study) WHERE user_id = ?')
                .run(department, year_of_study, req.params.id);
        }

        db.close();
        res.json({ message: 'User updated successfully.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update user.' });
    }
});

// Delete user (admin only)
router.delete('/:id', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const db = getDb();
        db.prepare('DELETE FROM users WHERE id = ? AND role != ?').run(req.params.id, 'admin');
        db.close();
        res.json({ message: 'User deleted successfully.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete user.' });
    }
});

module.exports = router;
