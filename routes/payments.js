const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Get payments
router.get('/', authenticateToken, (req, res) => {
    try {
        const db = getDb();
        let query, params = [];

        if (req.user.role === 'student') {
            query = `SELECT p.*, r.room_number, h.name as hostel_name
               FROM payments p
               LEFT JOIN allocations al ON p.allocation_id = al.id
               LEFT JOIN rooms r ON al.room_id = r.id
               LEFT JOIN hostels h ON al.hostel_id = h.id
               WHERE p.student_id = ? ORDER BY p.paid_at DESC`;
            params = [req.user.id];
        } else {
            query = `SELECT p.*, u.full_name as student_name, u.email as student_email, s.roll_number,
               r.room_number, h.name as hostel_name
               FROM payments p
               JOIN users u ON p.student_id = u.id
               LEFT JOIN students s ON u.id = s.user_id
               LEFT JOIN allocations al ON p.allocation_id = al.id
               LEFT JOIN rooms r ON al.room_id = r.id
               LEFT JOIN hostels h ON al.hostel_id = h.id
               ORDER BY p.paid_at DESC`;
        }

        const payments = db.prepare(query).all(...params);
        db.close();
        res.json(payments);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch payments.' });
    }
});

// Get fee details for student
router.get('/fee-details', authenticateToken, authorize('student'), (req, res) => {
    try {
        const db = getDb();
        const allocation = db.prepare(`
      SELECT al.*, r.room_number, r.fee_per_semester, r.room_type, h.name as hostel_name
      FROM allocations al
      JOIN rooms r ON al.room_id = r.id
      JOIN hostels h ON al.hostel_id = h.id
      WHERE al.student_id = ? AND al.is_active = 1
    `).get(req.user.id);

        const payments = db.prepare(`
      SELECT * FROM payments WHERE student_id = ? ORDER BY paid_at DESC
    `).all(req.user.id);

        db.close();
        res.json({ allocation, payments });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch fee details.' });
    }
});

// Make payment (demo - student)
router.post('/', authenticateToken, authorize('student'), (req, res) => {
    try {
        const { amount, payment_method, semester } = req.body;
        const db = getDb();

        const allocation = db.prepare("SELECT * FROM allocations WHERE student_id = ? AND is_active = 1").get(req.user.id);

        const transactionId = 'TXN' + Date.now() + Math.random().toString(36).substr(2, 6).toUpperCase();

        const result = db.prepare(
            "INSERT INTO payments (student_id, allocation_id, amount, payment_method, transaction_id, status, semester) VALUES (?, ?, ?, ?, ?, 'completed', ?)"
        ).run(req.user.id, allocation ? allocation.id : null, amount, payment_method || 'online', transactionId, semester || 'Current');

        db.close();
        res.status(201).json({ message: 'Payment successful!', transaction_id: transactionId, id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: 'Payment failed.' });
    }
});

module.exports = router;
