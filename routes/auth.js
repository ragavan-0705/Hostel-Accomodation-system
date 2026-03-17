const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDb } = require('../database/init');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', (req, res) => {
    try {
        const { email, password, full_name, phone, role, roll_number, department, year_of_study, gender, guardian_name, guardian_phone, address } = req.body;

        if (!email || !password || !full_name) {
            return res.status(400).json({ error: 'Email, password, and full name are required.' });
        }

        const db = getDb();
        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        if (existing) {
            db.close();
            return res.status(400).json({ error: 'Email already registered.' });
        }

        const hashedPassword = bcrypt.hashSync(password, 10);
        const userRole = role || 'student';

        const result = db.prepare(
            'INSERT INTO users (email, password, role, full_name, phone) VALUES (?, ?, ?, ?, ?)'
        ).run(email, hashedPassword, userRole, full_name, phone || null);

        if (userRole === 'student') {
            db.prepare(
                `INSERT INTO students (user_id, roll_number, department, year_of_study, gender, guardian_name, guardian_phone, address) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
                result.lastInsertRowid,
                roll_number || `STU${Date.now()}`,
                department || null,
                year_of_study || 1,
                gender || null,
                guardian_name || null,
                guardian_phone || null,
                address || null
            );
        }

        db.close();
        res.status(201).json({ message: 'Registration successful! Please login.' });
    } catch (err) {
        console.error('Register error:', err);
        res.status(500).json({ error: 'Registration failed.' });
    }
});

// Login
router.post('/login', (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        const db = getDb();
        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        db.close();

        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        if (!user.is_active) {
            return res.status(401).json({ error: 'Account is deactivated. Contact admin.' });
        }

        const validPassword = bcrypt.compareSync(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role, full_name: user.full_name },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            message: 'Login successful!',
            token,
            user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name }
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Login failed.' });
    }
});

module.exports = router;
