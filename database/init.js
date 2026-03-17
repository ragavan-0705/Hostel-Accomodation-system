const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, '..', 'hostel.db');

let _db = null;

async function initializeDatabase() {
  const SQL = await initSqlJs();

  // Load existing database or create new one
  let db;
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run('PRAGMA foreign_keys = ON');

  // Create all tables
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student','warden','admin')),
      full_name TEXT NOT NULL,
      phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      is_active INTEGER DEFAULT 1
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      roll_number TEXT UNIQUE NOT NULL,
      department TEXT,
      year_of_study INTEGER,
      gender TEXT CHECK(gender IN ('male','female','other')),
      guardian_name TEXT,
      guardian_phone TEXT,
      address TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS hostels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      block_code TEXT UNIQUE NOT NULL,
      gender TEXT CHECK(gender IN ('male','female','co-ed')),
      total_rooms INTEGER DEFAULT 0,
      address TEXT,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS wardens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      employee_id TEXT UNIQUE,
      assigned_hostel_id INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_hostel_id) REFERENCES hostels(id) ON DELETE SET NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hostel_id INTEGER NOT NULL,
      room_number TEXT NOT NULL,
      floor INTEGER DEFAULT 0,
      room_type TEXT CHECK(room_type IN ('single','shared')) DEFAULT 'shared',
      capacity INTEGER DEFAULT 2,
      current_occupancy INTEGER DEFAULT 0,
      fee_per_semester REAL DEFAULT 0,
      status TEXT CHECK(status IN ('available','full','maintenance')) DEFAULT 'available',
      FOREIGN KEY (hostel_id) REFERENCES hostels(id) ON DELETE CASCADE,
      UNIQUE(hostel_id, room_number)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      preferred_hostel_id INTEGER,
      preferred_room_type TEXT CHECK(preferred_room_type IN ('single','shared')),
      reason TEXT,
      status TEXT CHECK(status IN ('pending','approved','rejected')) DEFAULT 'pending',
      reviewed_by INTEGER,
      review_notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      reviewed_at DATETIME,
      FOREIGN KEY (student_id) REFERENCES users(id),
      FOREIGN KEY (preferred_hostel_id) REFERENCES hostels(id),
      FOREIGN KEY (reviewed_by) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS allocations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      room_id INTEGER NOT NULL,
      hostel_id INTEGER NOT NULL,
      allocated_by INTEGER,
      allocated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      is_active INTEGER DEFAULT 1,
      FOREIGN KEY (student_id) REFERENCES users(id),
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (hostel_id) REFERENCES hostels(id),
      FOREIGN KEY (allocated_by) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      allocation_id INTEGER,
      amount REAL NOT NULL,
      payment_method TEXT DEFAULT 'online',
      transaction_id TEXT,
      status TEXT CHECK(status IN ('pending','completed','failed')) DEFAULT 'pending',
      semester TEXT,
      paid_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES users(id),
      FOREIGN KEY (allocation_id) REFERENCES allocations(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      category TEXT,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT CHECK(status IN ('open','in_progress','resolved','closed')) DEFAULT 'open',
      resolved_by INTEGER,
      resolution_notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      resolved_at DATETIME,
      FOREIGN KEY (student_id) REFERENCES users(id),
      FOREIGN KEY (resolved_by) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS room_shift_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      current_room_id INTEGER NOT NULL,
      preferred_room_id INTEGER,
      reason TEXT NOT NULL,
      status TEXT CHECK(status IN ('pending','approved','rejected')) DEFAULT 'pending',
      reviewed_by INTEGER,
      new_room_id INTEGER,
      review_notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      reviewed_at DATETIME,
      FOREIGN KEY (student_id) REFERENCES users(id),
      FOREIGN KEY (current_room_id) REFERENCES rooms(id),
      FOREIGN KEY (preferred_room_id) REFERENCES rooms(id),
      FOREIGN KEY (new_room_id) REFERENCES rooms(id),
      FOREIGN KEY (reviewed_by) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS lost_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reported_by INTEGER NOT NULL,
      item_type TEXT CHECK(item_type IN ('lost','found')) NOT NULL,
      item_name TEXT NOT NULL,
      description TEXT,
      location TEXT,
      photo_url TEXT,
      status TEXT CHECK(status IN ('open','verified','returned','closed')) DEFAULT 'open',
      verified_by INTEGER,
      returned_to INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME,
      FOREIGN KEY (reported_by) REFERENCES users(id),
      FOREIGN KEY (verified_by) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      posted_by INTEGER NOT NULL,
      target_audience TEXT CHECK(target_audience IN ('all','students','wardens')) DEFAULT 'all',
      priority TEXT CHECK(priority IN ('low','normal','high','urgent')) DEFAULT 'normal',
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      FOREIGN KEY (posted_by) REFERENCES users(id)
    )
  `);

  // Seed data
  seedData(db);

  _db = db;
  saveDb();
  return db;
}

function seedData(db) {
  const result = db.exec("SELECT id FROM users WHERE email = 'admin@hostel.com'");
  if (result.length > 0 && result[0].values.length > 0) return;

  const adminPass = bcrypt.hashSync('admin123', 10);
  const wardenPass = bcrypt.hashSync('warden123', 10);
  const studentPass = bcrypt.hashSync('student123', 10);

  // Create Admin
  db.run("INSERT INTO users (email, password, role, full_name, phone) VALUES (?, ?, 'admin', 'System Administrator', '9999999999')",
    ['admin@hostel.com', adminPass]);

  // Create Warden
  db.run("INSERT INTO users (email, password, role, full_name, phone) VALUES (?, ?, 'warden', 'Dr. Ramesh Kumar', '8888888888')",
    ['warden@hostel.com', wardenPass]);

  // Create Student
  db.run("INSERT INTO users (email, password, role, full_name, phone) VALUES (?, ?, 'student', 'Rahul Sharma', '7777777777')",
    ['student@hostel.com', studentPass]);

  // Get IDs
  const wardenId = db.exec("SELECT id FROM users WHERE email = 'warden@hostel.com'")[0].values[0][0];
  const studentId = db.exec("SELECT id FROM users WHERE email = 'student@hostel.com'")[0].values[0][0];

  // Student profile
  db.run("INSERT INTO students (user_id, roll_number, department, year_of_study, gender, guardian_name, guardian_phone, address) VALUES (?, 'CS2024001', 'Computer Science', 2, 'male', 'Mr. Sharma', '6666666666', '123 Main Street, Delhi')",
    [studentId]);

  // Hostels
  db.run("INSERT INTO hostels (name, block_code, gender, total_rooms, address, description) VALUES ('Vivekananda Hostel', 'BLK-A', 'male', 20, 'North Campus', 'Premium boys hostel with modern amenities')");
  db.run("INSERT INTO hostels (name, block_code, gender, total_rooms, address, description) VALUES ('Sarojini Hostel', 'BLK-B', 'female', 20, 'South Campus', 'Girls hostel with 24/7 security and Wi-Fi')");

  // Warden profile
  db.run("INSERT INTO wardens (user_id, employee_id, assigned_hostel_id) VALUES (?, 'EMP001', 1)", [wardenId]);

  // Rooms for Block A
  const roomsA = [
    ['A-101', 1, 'shared', 2, 15000], ['A-102', 1, 'shared', 2, 15000],
    ['A-103', 1, 'single', 1, 25000], ['A-104', 1, 'shared', 3, 12000],
    ['A-105', 1, 'shared', 2, 15000], ['A-201', 2, 'shared', 2, 15000],
    ['A-202', 2, 'single', 1, 25000], ['A-203', 2, 'shared', 2, 15000],
    ['A-204', 2, 'shared', 3, 12000], ['A-205', 2, 'single', 1, 25000]
  ];
  for (const [num, floor, type, cap, fee] of roomsA) {
    db.run("INSERT INTO rooms (hostel_id, room_number, floor, room_type, capacity, fee_per_semester) VALUES (1, ?, ?, ?, ?, ?)",
      [num, floor, type, cap, fee]);
  }

  // Rooms for Block B
  const roomsB = [
    ['B-101', 1, 'shared', 2, 16000], ['B-102', 1, 'shared', 2, 16000],
    ['B-103', 1, 'single', 1, 26000], ['B-104', 1, 'shared', 3, 13000],
    ['B-105', 1, 'shared', 2, 16000], ['B-201', 2, 'shared', 2, 16000],
    ['B-202', 2, 'single', 1, 26000], ['B-203', 2, 'shared', 2, 16000],
    ['B-204', 2, 'shared', 3, 13000], ['B-205', 2, 'single', 1, 26000]
  ];
  for (const [num, floor, type, cap, fee] of roomsB) {
    db.run("INSERT INTO rooms (hostel_id, room_number, floor, room_type, capacity, fee_per_semester) VALUES (2, ?, ?, ?, ?, ?)",
      [num, floor, type, cap, fee]);
  }

  // Sample notices
  db.run("INSERT INTO notices (title, content, posted_by, target_audience, priority) VALUES ('Welcome to New Semester', 'All students are welcome to the new academic semester 2024-25. Please complete hostel registration before the deadline.', 1, 'all', 'high')");
  db.run("INSERT INTO notices (title, content, posted_by, target_audience, priority) VALUES ('Hostel Fee Payment Deadline', 'Last date for hostel fee payment is March 15, 2025. Late payment will attract a fine of Rs. 500.', 1, 'students', 'urgent')");
  db.run("INSERT INTO notices (title, content, posted_by, target_audience, priority) VALUES ('Wi-Fi Upgrade Notice', 'The hostel Wi-Fi infrastructure is being upgraded. Expect intermittent connectivity on weekends.', 1, 'all', 'normal')");

  console.log('✅ Database seeded successfully!');
}

function saveDb() {
  if (_db) {
    const data = _db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

function getDb() {
  // Return a wrapper that mimics better-sqlite3 API for our routes
  return {
    prepare: function (sql) {
      return {
        get: function (...params) {
          try {
            const stmt = _db.prepare(sql);
            if (params.length) stmt.bind(params);
            if (stmt.step()) {
              const cols = stmt.getColumnNames();
              const vals = stmt.get();
              stmt.free();
              const obj = {};
              cols.forEach((c, i) => obj[c] = vals[i]);
              return obj;
            }
            stmt.free();
            return undefined;
          } catch (e) {
            console.error('DB get error:', e.message, sql);
            return undefined;
          }
        },
        all: function (...params) {
          try {
            const results = [];
            const stmt = _db.prepare(sql);
            if (params.length) stmt.bind(params);
            while (stmt.step()) {
              const cols = stmt.getColumnNames();
              const vals = stmt.get();
              const obj = {};
              cols.forEach((c, i) => obj[c] = vals[i]);
              results.push(obj);
            }
            stmt.free();
            return results;
          } catch (e) {
            console.error('DB all error:', e.message, sql);
            return [];
          }
        },
        run: function (...params) {
          try {
            _db.run(sql, params);
            saveDb();
            const lastId = _db.exec("SELECT last_insert_rowid()")[0].values[0][0];
            const changes = _db.getRowsModified();
            return { lastInsertRowid: lastId, changes };
          } catch (e) {
            console.error('DB run error:', e.message, sql);
            return { lastInsertRowid: 0, changes: 0 };
          }
        }
      };
    },
    exec: function (sql) {
      _db.run(sql);
      saveDb();
    },
    close: function () {
      // No-op - we keep one connection
    }
  };
}

module.exports = { initializeDatabase, getDb };
