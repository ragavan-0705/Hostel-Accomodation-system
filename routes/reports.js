const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// Dashboard stats
router.get('/dashboard', authenticateToken, authorize('admin', 'warden'), (req, res) => {
    try {
        const db = getDb();

        const totalStudents = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get().count;
        const totalWardens = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'warden'").get().count;
        const totalHostels = db.prepare("SELECT COUNT(*) as count FROM hostels").get().count;
        const totalRooms = db.prepare("SELECT COUNT(*) as count FROM rooms").get().count;
        const availableRooms = db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'available' AND current_occupancy < capacity").get().count;
        const totalOccupancy = db.prepare("SELECT COALESCE(SUM(current_occupancy), 0) as count FROM rooms").get().count;
        const totalCapacity = db.prepare("SELECT COALESCE(SUM(capacity), 0) as count FROM rooms").get().count;
        const pendingApplications = db.prepare("SELECT COUNT(*) as count FROM applications WHERE status = 'pending'").get().count;
        const pendingShifts = db.prepare("SELECT COUNT(*) as count FROM room_shift_requests WHERE status = 'pending'").get().count;
        const openComplaints = db.prepare("SELECT COUNT(*) as count FROM complaints WHERE status IN ('open', 'in_progress')").get().count;
        const totalPayments = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE status = 'completed'").get().total;
        const openLostItems = db.prepare("SELECT COUNT(*) as count FROM lost_items WHERE status = 'open'").get().count;

        db.close();
        res.json({
            totalStudents, totalWardens, totalHostels, totalRooms, availableRooms,
            totalOccupancy, totalCapacity, pendingApplications, pendingShifts,
            openComplaints, totalPayments, openLostItems
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch dashboard stats.' });
    }
});

// Occupancy report
router.get('/occupancy', authenticateToken, authorize('admin', 'warden'), (req, res) => {
    try {
        const db = getDb();
        const report = db.prepare(`
      SELECT h.name as hostel_name, h.block_code, 
        COUNT(r.id) as total_rooms,
        SUM(r.capacity) as total_capacity,
        SUM(r.current_occupancy) as total_occupancy,
        ROUND(CAST(SUM(r.current_occupancy) AS FLOAT) / NULLIF(SUM(r.capacity), 0) * 100, 1) as occupancy_rate
      FROM hostels h
      LEFT JOIN rooms r ON h.id = r.hostel_id
      GROUP BY h.id
    `).all();
        db.close();
        res.json(report);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch occupancy report.' });
    }
});

// Payment report
router.get('/payments', authenticateToken, authorize('admin'), (req, res) => {
    try {
        const db = getDb();
        const report = db.prepare(`
      SELECT 
        COUNT(*) as total_transactions,
        SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_collected,
        SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) as total_pending,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_count,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_count
      FROM payments
    `).get();

        const monthly = db.prepare(`
      SELECT strftime('%Y-%m', paid_at) as month, SUM(amount) as total
      FROM payments WHERE status = 'completed'
      GROUP BY strftime('%Y-%m', paid_at)
      ORDER BY month DESC LIMIT 12
    `).all();

        db.close();
        res.json({ summary: report, monthly });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch payment report.' });
    }
});

// Complaint report
router.get('/complaints', authenticateToken, authorize('admin', 'warden'), (req, res) => {
    try {
        const db = getDb();
        const report = db.prepare(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'open' THEN 1 END) as open_count,
        COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_count,
        COUNT(CASE WHEN status = 'resolved' THEN 1 END) as resolved_count,
        COUNT(CASE WHEN status = 'closed' THEN 1 END) as closed_count
      FROM complaints
    `).get();

        const byCategory = db.prepare(`
      SELECT category, COUNT(*) as count FROM complaints GROUP BY category ORDER BY count DESC
    `).all();

        db.close();
        res.json({ summary: report, byCategory });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch complaint report.' });
    }
});

// Shift history report
router.get('/shifts', authenticateToken, authorize('admin', 'warden'), (req, res) => {
    try {
        const db = getDb();
        const report = db.prepare(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_count,
        COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_count,
        COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_count
      FROM room_shift_requests
    `).get();
        db.close();
        res.json(report);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch shift report.' });
    }
});

// Lost & found report
router.get('/lostfound', authenticateToken, authorize('admin', 'warden'), (req, res) => {
    try {
        const db = getDb();
        const report = db.prepare(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN item_type = 'lost' THEN 1 END) as lost_count,
        COUNT(CASE WHEN item_type = 'found' THEN 1 END) as found_count,
        COUNT(CASE WHEN status = 'returned' THEN 1 END) as returned_count,
        COUNT(CASE WHEN status = 'open' THEN 1 END) as open_count
      FROM lost_items
    `).get();
        db.close();
        res.json(report);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch lost & found report.' });
    }
});

module.exports = router;
