const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { initializeDatabase } = require('./database/init');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Initialize database and start server
async function startServer() {
    await initializeDatabase();
    console.log('📦 Database initialized.');

    // API Routes
    app.use('/api/auth', require('./routes/auth'));
    app.use('/api/users', require('./routes/users'));
    app.use('/api/hostels', require('./routes/hostels'));
    app.use('/api/rooms', require('./routes/rooms'));
    app.use('/api/applications', require('./routes/applications'));
    app.use('/api/allocations', require('./routes/allocations'));
    app.use('/api/shifts', require('./routes/shifts'));
    app.use('/api/payments', require('./routes/payments'));
    app.use('/api/complaints', require('./routes/complaints'));
    app.use('/api/lostfound', require('./routes/lostfound'));
    app.use('/api/notices', require('./routes/notices'));
    app.use('/api/reports', require('./routes/reports'));

    // SPA fallback - serve index.html for all non-API routes
    app.get('*', (req, res) => {
        if (!req.path.startsWith('/api')) {
            res.sendFile(path.join(__dirname, 'public', 'index.html'));
        }
    });

    app.listen(PORT, () => {
        console.log(`\n🏠 Hostel Accommodation System`);
        console.log(`🚀 Server running at http://localhost:${PORT}`);
        console.log(`\n📋 Default Accounts:`);
        console.log(`   Admin:   admin@hostel.com   / admin123`);
        console.log(`   Warden:  warden@hostel.com  / warden123`);
        console.log(`   Student: student@hostel.com / student123\n`);
    });
}

startServer().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
});
