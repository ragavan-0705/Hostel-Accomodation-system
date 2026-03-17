// ============ ADMIN MODULE ============
const AdminModule = {
    async render(page) {
        const content = document.getElementById('page-content');
        try {
            switch (page) {
                case 'dashboard': await this.dashboard(content); break;
                case 'users': await this.users(content); break;
                case 'hostels': await this.hostels(content); break;
                case 'rooms': await this.rooms(content); break;
                case 'applications': await this.applications(content); break;
                case 'payments': await this.payments(content); break;
                case 'complaints': await this.complaints(content); break;
                case 'lostfound': await this.lostfound(content); break;
                case 'notices': await this.notices(content); break;
                case 'reports': await this.reports(content); break;
                default: content.innerHTML = '<div class="empty-state"><div class="icon">📄</div><h3>Page not found</h3></div>';
            }
        } catch (err) {
            content.innerHTML = `<div class="alert alert-error">Error: ${err.message}</div>`;
        }
    },

    // ============ DASHBOARD ============
    async dashboard(el) {
        const stats = await api.get('/reports/dashboard');
        const occupancyPct = stats.totalCapacity > 0 ? Math.round(stats.totalOccupancy / stats.totalCapacity * 100) : 0;
        el.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card indigo"><div class="stat-icon">👥</div><div class="stat-info"><h4>${stats.totalStudents}</h4><p>Total Students</p></div></div>
        <div class="stat-card teal"><div class="stat-icon">🎓</div><div class="stat-info"><h4>${stats.totalWardens}</h4><p>Wardens</p></div></div>
        <div class="stat-card emerald"><div class="stat-icon">🏢</div><div class="stat-info"><h4>${stats.totalHostels}</h4><p>Hostels</p></div></div>
        <div class="stat-card blue"><div class="stat-icon">🏠</div><div class="stat-info"><h4>${stats.totalRooms}</h4><p>Total Rooms</p></div></div>
        <div class="stat-card amber"><div class="stat-icon">✅</div><div class="stat-info"><h4>${stats.availableRooms}</h4><p>Available Rooms</p></div></div>
        <div class="stat-card rose"><div class="stat-icon">📝</div><div class="stat-info"><h4>${stats.pendingApplications}</h4><p>Pending Apps</p></div></div>
      </div>

      <div class="stats-grid">
        <div class="card" style="grid-column: span 2">
          <div class="card-header"><h3>📊 System Overview</h3></div>
          <div class="card-body">
            <ul class="detail-list">
              <li><span class="label">Overall Occupancy</span><span class="value">${stats.totalOccupancy} / ${stats.totalCapacity} (${occupancyPct}%)</span></li>
              <li><span class="label">Pending Shift Requests</span><span class="value">${stats.pendingShifts}</span></li>
              <li><span class="label">Open Complaints</span><span class="value">${stats.openComplaints}</span></li>
              <li><span class="label">Total Revenue</span><span class="value" style="color:var(--success)">${App.formatCurrency(stats.totalPayments)}</span></li>
              <li><span class="label">Open Lost Items</span><span class="value">${stats.openLostItems}</span></li>
            </ul>
          </div>
        </div>
      </div>`;
    },

    // ============ USERS ============
    async users(el) {
        const users = await api.get('/users');
        el.innerHTML = `
      <div class="page-header">
        <div><h2>User Management</h2><p class="subtitle">Manage students and wardens</p></div>
        <button class="btn btn-primary" onclick="AdminModule.showUserForm()">+ Add User</button>
      </div>
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Details</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${users.map(u => `<tr>
                <td><strong>${u.full_name}</strong></td>
                <td>${u.email}</td>
                <td>${App.badge(u.role)}</td>
                <td>${u.roll_number ? `Roll: ${u.roll_number}<br>Dept: ${u.department || '-'}` : '-'}</td>
                <td>${u.is_active ? '<span class="badge badge-available">Active</span>' : '<span class="badge badge-maintenance">Inactive</span>'}</td>
                <td>${u.role !== 'admin' ? `
                  <div class="flex gap-8">
                    <button class="btn btn-secondary btn-sm" onclick="AdminModule.toggleUser(${u.id}, ${u.is_active})">${u.is_active ? 'Deactivate' : 'Activate'}</button>
                    <button class="btn btn-danger btn-sm" onclick="AdminModule.deleteUser(${u.id})">Delete</button>
                  </div>` : '<small style="color:var(--text-muted)">System Admin</small>'}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>`;
    },

    showUserForm() {
        App.showModal('Add New User', `
      <form onsubmit="AdminModule.createUser(event)">
        <div class="form-group">
          <label>Full Name</label>
          <input type="text" class="form-control" id="user-name" required>
        </div>
        <div class="form-group">
          <label>Email</label>
          <input type="email" class="form-control" id="user-email" required>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Password</label>
            <input type="password" class="form-control" id="user-password" value="password123">
          </div>
          <div class="form-group">
            <label>Role</label>
            <select class="form-control" id="user-role" onchange="AdminModule.toggleUserFields()">
              <option value="student">Student</option>
              <option value="warden">Warden</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Phone</label>
          <input type="tel" class="form-control" id="user-phone">
        </div>
        <div id="student-fields">
          <div class="form-row">
            <div class="form-group">
              <label>Roll Number</label>
              <input type="text" class="form-control" id="user-roll">
            </div>
            <div class="form-group">
              <label>Department</label>
              <input type="text" class="form-control" id="user-dept">
            </div>
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Create User</button>
      </form>`);
    },

    toggleUserFields() {
        const role = document.getElementById('user-role').value;
        document.getElementById('student-fields').style.display = role === 'student' ? 'block' : 'none';
    },

    async createUser(e) {
        e.preventDefault();
        try {
            await api.post('/users', {
                full_name: document.getElementById('user-name').value,
                email: document.getElementById('user-email').value,
                password: document.getElementById('user-password').value,
                role: document.getElementById('user-role').value,
                phone: document.getElementById('user-phone').value,
                roll_number: document.getElementById('user-roll')?.value,
                department: document.getElementById('user-dept')?.value,
            });
            App.closeModal();
            App.toast('User created!');
            App.navigate('admin-users');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    async toggleUser(id, isActive) {
        try {
            await api.put(`/users/${id}`, { is_active: isActive ? 0 : 1 });
            App.toast(`User ${isActive ? 'deactivated' : 'activated'}!`);
            App.navigate('admin-users');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    async deleteUser(id) {
        if (!confirm('Are you sure you want to delete this user?')) return;
        try {
            await api.delete(`/users/${id}`);
            App.toast('User deleted!');
            App.navigate('admin-users');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ HOSTELS ============
    async hostels(el) {
        const hostels = await api.get('/hostels');
        el.innerHTML = `
      <div class="page-header">
        <div><h2>Hostel Management</h2><p class="subtitle">Manage hostel blocks</p></div>
        <button class="btn btn-primary" onclick="AdminModule.showHostelForm()">+ Add Hostel</button>
      </div>
      <div class="items-grid">
        ${hostels.map(h => {
            const occPct = h.total_capacity > 0 ? Math.round(h.total_occupancy / h.total_capacity * 100) : 0;
            return `
          <div class="card">
            <div class="card-header">
              <h3>${h.name}</h3>
              ${App.badge(h.gender)}
            </div>
            <div class="card-body">
              <ul class="detail-list">
                <li><span class="label">Block Code</span><span class="value">${h.block_code}</span></li>
                <li><span class="label">Address</span><span class="value">${h.address || 'N/A'}</span></li>
                <li><span class="label">Rooms</span><span class="value">${h.total_rooms}</span></li>
                <li><span class="label">Occupancy</span><span class="value">${h.total_occupancy} / ${h.total_capacity}</span></li>
              </ul>
              <div class="progress-bar mt-8">
                <div class="progress-bar-fill" style="width:${occPct}%"></div>
              </div>
            </div>
            <div class="card-footer">
              <button class="btn btn-secondary btn-sm" onclick="AdminModule.editHostel(${h.id}, '${h.name}', '${h.block_code}', '${h.gender}', '${h.address || ''}', '${(h.description || '').replace(/'/g, "\\'")}')">✏ Edit</button>
              <button class="btn btn-danger btn-sm" onclick="AdminModule.deleteHostel(${h.id})">🗑 Delete</button>
            </div>
          </div>`;
        }).join('')}
      </div>`;
    },

    showHostelForm(data = {}) {
        App.showModal(data.id ? 'Edit Hostel' : 'Add Hostel', `
      <form onsubmit="AdminModule.saveHostel(event, ${data.id || 'null'})">
        <div class="form-group">
          <label>Hostel Name</label>
          <input type="text" class="form-control" id="hostel-name" required value="${data.name || ''}" placeholder="e.g. Vivekananda Hostel">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Block Code</label>
            <input type="text" class="form-control" id="hostel-code" required value="${data.block_code || ''}" placeholder="e.g. BLK-C">
          </div>
          <div class="form-group">
            <label>Gender</label>
            <select class="form-control" id="hostel-gender">
              <option value="male" ${data.gender === 'male' ? 'selected' : ''}>Male</option>
              <option value="female" ${data.gender === 'female' ? 'selected' : ''}>Female</option>
              <option value="co-ed" ${data.gender === 'co-ed' ? 'selected' : ''}>Co-Ed</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Address</label>
          <input type="text" class="form-control" id="hostel-address" value="${data.address || ''}" placeholder="Location">
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea class="form-control" id="hostel-desc" placeholder="Brief description">${data.description || ''}</textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${data.id ? 'Update' : 'Create'} Hostel</button>
      </form>`);
    },

    editHostel(id, name, block_code, gender, address, description) {
        this.showHostelForm({ id, name, block_code, gender, address, description });
    },

    async saveHostel(e, id) {
        e.preventDefault();
        try {
            const data = {
                name: document.getElementById('hostel-name').value,
                block_code: document.getElementById('hostel-code').value,
                gender: document.getElementById('hostel-gender').value,
                address: document.getElementById('hostel-address').value,
                description: document.getElementById('hostel-desc').value
            };
            if (id) await api.put(`/hostels/${id}`, data);
            else await api.post('/hostels', data);
            App.closeModal();
            App.toast(`Hostel ${id ? 'updated' : 'created'}!`);
            App.navigate('admin-hostels');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    async deleteHostel(id) {
        if (!confirm('Delete this hostel? All rooms in it will also be deleted.')) return;
        try {
            await api.delete(`/hostels/${id}`);
            App.toast('Hostel deleted!');
            App.navigate('admin-hostels');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ ROOMS ============
    async rooms(el) {
        const [rooms, hostels] = await Promise.all([api.get('/rooms'), api.get('/hostels')]);
        this._hostels = hostels;

        el.innerHTML = `
      <div class="page-header">
        <div><h2>Room Management</h2><p class="subtitle">Manage all rooms across hostels</p></div>
        <button class="btn btn-primary" onclick="AdminModule.showRoomForm()">+ Add Room</button>
      </div>
      <div class="filter-bar">
        <select class="form-control" id="room-hostel-filter" onchange="AdminModule.filterAdminRooms()">
          <option value="all">All Hostels</option>
          ${hostels.map(h => `<option value="${h.id}">${h.name}</option>`).join('')}
        </select>
        <select class="form-control" id="room-status-filter" onchange="AdminModule.filterAdminRooms()">
          <option value="all">All Status</option>
          <option value="available">Available</option>
          <option value="full">Full</option>
          <option value="maintenance">Maintenance</option>
        </select>
      </div>
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Room</th><th>Hostel</th><th>Floor</th><th>Type</th><th>Capacity</th><th>Occupancy</th><th>Fee</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody id="admin-rooms-list">${rooms.map(r => this.renderRoomRow(r)).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>`;
        this._allAdminRooms = rooms;
    },

    renderRoomRow(r) {
        return `<tr data-hostel="${r.hostel_id}" data-status="${r.status}">
      <td><strong>${r.room_number}</strong></td>
      <td>${r.hostel_name}</td>
      <td>${r.floor}</td>
      <td>${App.badge(r.room_type)}</td>
      <td>${r.capacity}</td>
      <td>${r.current_occupancy}/${r.capacity}</td>
      <td>${App.formatCurrency(r.fee_per_semester)}</td>
      <td>${App.badge(r.status)}</td>
      <td>
        <div class="flex gap-8">
          <button class="btn btn-secondary btn-sm" onclick="AdminModule.editRoom(${r.id})">✏</button>
          <button class="btn btn-danger btn-sm" onclick="AdminModule.deleteRoom(${r.id})">🗑</button>
        </div>
      </td>
    </tr>`;
    },

    filterAdminRooms() {
        const hostel = document.getElementById('room-hostel-filter').value;
        const status = document.getElementById('room-status-filter').value;
        const rooms = this._allAdminRooms || [];
        const filtered = rooms.filter(r => {
            if (hostel !== 'all' && r.hostel_id != hostel) return false;
            if (status !== 'all' && r.status !== status) return false;
            return true;
        });
        document.getElementById('admin-rooms-list').innerHTML = filtered.length ?
            filtered.map(r => this.renderRoomRow(r)).join('') :
            '<tr><td colspan="9" class="text-center" style="padding:40px;color:var(--text-muted)">No rooms match the filter.</td></tr>';
    },

    showRoomForm(data = {}) {
        const hostels = this._hostels || [];
        App.showModal(data.id ? 'Edit Room' : 'Add Room', `
      <form onsubmit="AdminModule.saveRoom(event, ${data.id || 'null'})">
        <div class="form-group">
          <label>Hostel</label>
          <select class="form-control" id="room-hostel" required ${data.id ? 'disabled' : ''}>
            ${hostels.map(h => `<option value="${h.id}" ${data.hostel_id == h.id ? 'selected' : ''}>${h.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Room Number</label>
            <input type="text" class="form-control" id="room-number" required value="${data.room_number || ''}" placeholder="e.g. A-301">
          </div>
          <div class="form-group">
            <label>Floor</label>
            <input type="number" class="form-control" id="room-floor" value="${data.floor || 0}" min="0">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Room Type</label>
            <select class="form-control" id="room-type">
              <option value="shared" ${data.room_type === 'shared' ? 'selected' : ''}>Shared</option>
              <option value="single" ${data.room_type === 'single' ? 'selected' : ''}>Single</option>
            </select>
          </div>
          <div class="form-group">
            <label>Capacity</label>
            <input type="number" class="form-control" id="room-capacity" value="${data.capacity || 2}" min="1" max="10">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Fee Per Semester (₹)</label>
            <input type="number" class="form-control" id="room-fee" value="${data.fee_per_semester || 0}" min="0">
          </div>
          <div class="form-group">
            <label>Status</label>
            <select class="form-control" id="room-status">
              <option value="available" ${data.status === 'available' ? 'selected' : ''}>Available</option>
              <option value="full" ${data.status === 'full' ? 'selected' : ''}>Full</option>
              <option value="maintenance" ${data.status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${data.id ? 'Update' : 'Create'} Room</button>
      </form>`);
    },

    editRoom(id) {
        const room = (this._allAdminRooms || []).find(r => r.id === id);
        if (room) this.showRoomForm(room);
    },

    async saveRoom(e, id) {
        e.preventDefault();
        try {
            const data = {
                hostel_id: parseInt(document.getElementById('room-hostel').value),
                room_number: document.getElementById('room-number').value,
                floor: parseInt(document.getElementById('room-floor').value),
                room_type: document.getElementById('room-type').value,
                capacity: parseInt(document.getElementById('room-capacity').value),
                fee_per_semester: parseFloat(document.getElementById('room-fee').value),
                status: document.getElementById('room-status').value
            };
            if (id) await api.put(`/rooms/${id}`, data);
            else await api.post('/rooms', data);
            App.closeModal();
            App.toast(`Room ${id ? 'updated' : 'created'}!`);
            App.navigate('admin-rooms');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    async deleteRoom(id) {
        if (!confirm('Delete this room?')) return;
        try {
            await api.delete(`/rooms/${id}`);
            App.toast('Room deleted!');
            App.navigate('admin-rooms');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ APPLICATIONS ============
    async applications(el) {
        const [applications, rooms] = await Promise.all([
            api.get('/applications'),
            api.get('/rooms/available').catch(() => [])
        ]);
        this._rooms = rooms;

        el.innerHTML = `
      <div class="page-header"><div><h2>All Applications</h2><p class="subtitle">Manage hostel applications</p></div></div>
      ${applications.length ? `
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Student</th><th>Roll No</th><th>Hostel</th><th>Type</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${applications.map(a => `<tr>
                <td>${App.formatDate(a.created_at)}</td>
                <td><strong>${a.student_name}</strong></td>
                <td>${a.roll_number || '-'}</td>
                <td>${a.hostel_name || 'Any'}</td>
                <td>${App.badge(a.preferred_room_type)}</td>
                <td>${App.badge(a.status)}</td>
                <td>${a.status === 'pending' ? `
                  <div class="flex gap-8">
                    <button class="btn btn-success btn-sm" onclick="AdminModule.reviewApp(${a.id}, ${a.student_id}, 'approved')">✓</button>
                    <button class="btn btn-danger btn-sm" onclick="AdminModule.reviewApp(${a.id}, ${a.student_id}, 'rejected')">✕</button>
                  </div>` : (a.review_notes || '-')}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>` : '<div class="empty-state"><div class="icon">📝</div><h3>No Applications</h3></div>'}`;
    },

    async reviewApp(appId, studentId, status) {
        if (status === 'approved') {
            const rooms = this._rooms || [];
            App.showModal('Approve & Allocate', `
        <form onsubmit="AdminModule.approveApp(event, ${appId}, ${studentId})">
          <div class="form-group">
            <label>Assign Room</label>
            <select class="form-control" id="admin-alloc-room" required>
              <option value="">Select room</option>
              ${rooms.map(r => `<option value="${r.id}">${r.room_number} - ${r.hostel_name} (${r.room_type})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Notes</label>
            <input type="text" class="form-control" id="admin-alloc-notes">
          </div>
          <button type="submit" class="btn btn-success btn-block">Approve & Allocate</button>
        </form>`);
        } else {
            try {
                await api.put(`/applications/${appId}`, { status: 'rejected', review_notes: 'Rejected by admin' });
                App.toast('Application rejected.');
                App.navigate('admin-applications');
            } catch (err) { App.toast(err.message, 'error'); }
        }
    },

    async approveApp(e, appId, studentId) {
        e.preventDefault();
        try {
            await api.put(`/applications/${appId}`, { status: 'approved', review_notes: document.getElementById('admin-alloc-notes').value });
            await api.post('/allocations', { student_id: studentId, room_id: parseInt(document.getElementById('admin-alloc-room').value) });
            App.closeModal();
            App.toast('Application approved & room allocated!');
            App.navigate('admin-applications');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ PAYMENTS ============
    async payments(el) {
        const payments = await api.get('/payments');
        const total = payments.filter(p => p.status === 'completed').reduce((s, p) => s + p.amount, 0);

        el.innerHTML = `
      <div class="page-header"><div><h2>Payment Records</h2><p class="subtitle">View all hostel fee payments</p></div></div>
      <div class="stats-grid">
        <div class="stat-card emerald"><div class="stat-icon">💰</div><div class="stat-info"><h4>${App.formatCurrency(total)}</h4><p>Total Collected</p></div></div>
        <div class="stat-card blue"><div class="stat-icon">📊</div><div class="stat-info"><h4>${payments.length}</h4><p>Total Transactions</p></div></div>
      </div>
      ${payments.length ? `
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Student</th><th>Roll No</th><th>Room</th><th>Amount</th><th>Method</th><th>Transaction</th><th>Status</th></tr></thead>
              <tbody>${payments.map(p => `<tr>
                <td>${App.formatDate(p.paid_at)}</td>
                <td><strong>${p.student_name}</strong></td>
                <td>${p.roll_number || '-'}</td>
                <td>${p.room_number ? `${p.room_number} (${p.hostel_name})` : '-'}</td>
                <td><strong>${App.formatCurrency(p.amount)}</strong></td>
                <td>${p.payment_method}</td>
                <td><code style="font-size:11px;color:var(--primary-light)">${p.transaction_id || '-'}</code></td>
                <td>${App.badge(p.status)}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>` : '<div class="empty-state"><div class="icon">💰</div><h3>No Payments</h3></div>'}`;
    },

    // ============ COMPLAINTS ============
    async complaints(el) {
        const complaints = await api.get('/complaints');
        el.innerHTML = `
      <div class="page-header"><div><h2>Complaint Management</h2><p class="subtitle">Manage all student complaints</p></div></div>
      ${complaints.length ? `
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Student</th><th>Category</th><th>Subject</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${complaints.map(c => `<tr>
                <td>${App.formatDate(c.created_at)}</td>
                <td><strong>${c.student_name}</strong></td>
                <td>${App.badge(c.category)}</td>
                <td>${c.subject}</td>
                <td>${App.badge(c.status)}</td>
                <td>${c.status !== 'resolved' && c.status !== 'closed' ? `
                  <button class="btn btn-success btn-sm" onclick="AdminModule.resolveComplaint(${c.id})">Resolve</button>` :
                `<small>${c.resolution_notes || 'Done'}</small>`}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>` : '<div class="empty-state"><div class="icon">📢</div><h3>No Complaints</h3></div>'}`;
    },

    resolveComplaint(id) {
        App.showModal('Resolve Complaint', `
      <form onsubmit="AdminModule.processComplaint(event, ${id})">
        <div class="form-group">
          <label>Status</label>
          <select class="form-control" id="admin-comp-status">
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <div class="form-group">
          <label>Notes</label>
          <textarea class="form-control" id="admin-comp-notes" required></textarea>
        </div>
        <button type="submit" class="btn btn-success btn-block">Update</button>
      </form>`);
    },

    async processComplaint(e, id) {
        e.preventDefault();
        try {
            await api.put(`/complaints/${id}`, {
                status: document.getElementById('admin-comp-status').value,
                resolution_notes: document.getElementById('admin-comp-notes').value
            });
            App.closeModal();
            App.toast('Complaint updated!');
            App.navigate('admin-complaints');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ LOST & FOUND ============
    async lostfound(el) {
        const items = await api.get('/lostfound');
        el.innerHTML = `
      <div class="page-header"><div><h2>Lost & Found</h2><p class="subtitle">Manage all lost and found items</p></div></div>
      ${items.length ? `
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Type</th><th>Item</th><th>Location</th><th>Reported By</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${items.map(i => `<tr>
                <td>${App.formatDate(i.created_at)}</td>
                <td>${App.badge(i.item_type)}</td>
                <td><strong>${i.item_name}</strong><br><small>${i.description || ''}</small></td>
                <td>${i.location || '-'}</td>
                <td>${i.reported_by_name}</td>
                <td>${App.badge(i.status)}</td>
                <td>
                  <div class="flex gap-8">
                    ${i.status !== 'returned' ? `
                      <button class="btn btn-success btn-sm" onclick="AdminModule.updateLF(${i.id}, 'returned')">↩ Return</button>` : ''}
                    <button class="btn btn-danger btn-sm" onclick="AdminModule.deleteLF(${i.id})">🗑</button>
                  </div>
                </td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>` : '<div class="empty-state"><div class="icon">🔍</div><h3>No Items</h3></div>'}`;
    },

    async updateLF(id, status) {
        try {
            await api.put(`/lostfound/${id}`, { status });
            App.toast('Item updated!');
            App.navigate('admin-lostfound');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    async deleteLF(id) {
        if (!confirm('Delete this item?')) return;
        try {
            await api.delete(`/lostfound/${id}`);
            App.toast('Item deleted!');
            App.navigate('admin-lostfound');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ NOTICES ============
    async notices(el) {
        const notices = await api.get('/notices');
        el.innerHTML = `
      <div class="page-header">
        <div><h2>Notice Board</h2><p class="subtitle">Post and manage announcements</p></div>
        <button class="btn btn-primary" onclick="AdminModule.showNoticeForm()">+ Post Notice</button>
      </div>
      ${notices.length ? notices.map(n => `
        <div class="notice-card priority-${n.priority}">
          <h4>${n.title} ${App.badge(n.priority)}</h4>
          <p>${n.content}</p>
          <div class="notice-meta">
            <span>By: ${n.posted_by_name} • ${App.formatDate(n.created_at)}</span>
            <div class="flex gap-8">
              ${App.badge(n.target_audience)}
              <button class="btn btn-danger btn-sm" onclick="AdminModule.deleteNotice(${n.id})" style="padding:4px 8px;font-size:11px">🗑 Delete</button>
            </div>
          </div>
        </div>
      `).join('') : '<div class="empty-state"><div class="icon">📋</div><h3>No Notices</h3></div>'}`;
    },

    showNoticeForm() {
        App.showModal('Post Notice', `
      <form onsubmit="AdminModule.postNotice(event)">
        <div class="form-group">
          <label>Title</label>
          <input type="text" class="form-control" id="admin-notice-title" required>
        </div>
        <div class="form-group">
          <label>Content</label>
          <textarea class="form-control" id="admin-notice-content" required></textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Audience</label>
            <select class="form-control" id="admin-notice-audience">
              <option value="all">All</option>
              <option value="students">Students</option>
              <option value="wardens">Wardens</option>
            </select>
          </div>
          <div class="form-group">
            <label>Priority</label>
            <select class="form-control" id="admin-notice-priority">
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Post Notice</button>
      </form>`);
    },

    async postNotice(e) {
        e.preventDefault();
        try {
            await api.post('/notices', {
                title: document.getElementById('admin-notice-title').value,
                content: document.getElementById('admin-notice-content').value,
                target_audience: document.getElementById('admin-notice-audience').value,
                priority: document.getElementById('admin-notice-priority').value
            });
            App.closeModal();
            App.toast('Notice posted!');
            App.navigate('admin-notices');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    async deleteNotice(id) {
        if (!confirm('Delete this notice?')) return;
        try {
            await api.delete(`/notices/${id}`);
            App.toast('Notice deleted!');
            App.navigate('admin-notices');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ REPORTS ============
    async reports(el) {
        const [occupancy, paymentReport, complaintReport, shiftReport, lfReport] = await Promise.all([
            api.get('/reports/occupancy').catch(() => []),
            api.get('/reports/payments').catch(() => ({ summary: {}, monthly: [] })),
            api.get('/reports/complaints').catch(() => ({ summary: {}, byCategory: [] })),
            api.get('/reports/shifts').catch(() => ({})),
            api.get('/reports/lostfound').catch(() => ({}))
        ]);

        el.innerHTML = `
      <div class="page-header"><div><h2>Reports & Analytics</h2><p class="subtitle">System-wide reports and statistics</p></div></div>

      <div class="tabs" id="report-tabs">
        <button class="tab active" onclick="AdminModule.showReportTab('occupancy')">Occupancy</button>
        <button class="tab" onclick="AdminModule.showReportTab('payments')">Payments</button>
        <button class="tab" onclick="AdminModule.showReportTab('complaints')">Complaints</button>
        <button class="tab" onclick="AdminModule.showReportTab('shifts')">Room Shifts</button>
        <button class="tab" onclick="AdminModule.showReportTab('lostfound')">Lost & Found</button>
      </div>

      <div id="report-occupancy" class="report-panel">
        <div class="card">
          <div class="card-header"><h3>📊 Hostel Occupancy Report</h3></div>
          <div class="card-body">
            <div class="table-container">
              <table>
                <thead><tr><th>Hostel</th><th>Block</th><th>Rooms</th><th>Capacity</th><th>Occupied</th><th>Occupancy Rate</th></tr></thead>
                <tbody>${occupancy.map(o => `<tr>
                  <td><strong>${o.hostel_name}</strong></td>
                  <td>${o.block_code}</td>
                  <td>${o.total_rooms}</td>
                  <td>${o.total_capacity}</td>
                  <td>${o.total_occupancy}</td>
                  <td>
                    <div class="flex items-center gap-8">
                      <div class="progress-bar" style="width:100px;height:8px">
                        <div class="progress-bar-fill" style="width:${o.occupancy_rate || 0}%"></div>
                      </div>
                      <strong>${o.occupancy_rate || 0}%</strong>
                    </div>
                  </td>
                </tr>`).join('')}</tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div id="report-payments" class="report-panel hidden">
        <div class="stats-grid">
          <div class="stat-card emerald"><div class="stat-icon">💰</div><div class="stat-info"><h4>${App.formatCurrency(paymentReport.summary?.total_collected || 0)}</h4><p>Total Collected</p></div></div>
          <div class="stat-card amber"><div class="stat-icon">⏳</div><div class="stat-info"><h4>${App.formatCurrency(paymentReport.summary?.total_pending || 0)}</h4><p>Pending</p></div></div>
          <div class="stat-card blue"><div class="stat-icon">📊</div><div class="stat-info"><h4>${paymentReport.summary?.total_transactions || 0}</h4><p>Transactions</p></div></div>
        </div>
        ${paymentReport.monthly?.length ? `
        <div class="card">
          <div class="card-header"><h3>Monthly Breakdown</h3></div>
          <div class="card-body">
            <div class="table-container">
              <table>
                <thead><tr><th>Month</th><th>Amount</th></tr></thead>
                <tbody>${paymentReport.monthly.map(m => `<tr><td>${m.month}</td><td><strong>${App.formatCurrency(m.total)}</strong></td></tr>`).join('')}</tbody>
              </table>
            </div>
          </div>
        </div>` : ''}
      </div>

      <div id="report-complaints" class="report-panel hidden">
        <div class="stats-grid">
          <div class="stat-card blue"><div class="stat-icon">📊</div><div class="stat-info"><h4>${complaintReport.summary?.total || 0}</h4><p>Total Complaints</p></div></div>
          <div class="stat-card amber"><div class="stat-icon">🔓</div><div class="stat-info"><h4>${complaintReport.summary?.open_count || 0}</h4><p>Open</p></div></div>
          <div class="stat-card indigo"><div class="stat-icon">⏳</div><div class="stat-info"><h4>${complaintReport.summary?.in_progress_count || 0}</h4><p>In Progress</p></div></div>
          <div class="stat-card emerald"><div class="stat-icon">✅</div><div class="stat-info"><h4>${complaintReport.summary?.resolved_count || 0}</h4><p>Resolved</p></div></div>
        </div>
        ${complaintReport.byCategory?.length ? `
        <div class="card">
          <div class="card-header"><h3>By Category</h3></div>
          <div class="card-body">
            <div class="table-container">
              <table>
                <thead><tr><th>Category</th><th>Count</th></tr></thead>
                <tbody>${complaintReport.byCategory.map(c => `<tr><td>${App.badge(c.category)}</td><td><strong>${c.count}</strong></td></tr>`).join('')}</tbody>
              </table>
            </div>
          </div>
        </div>` : ''}
      </div>

      <div id="report-shifts" class="report-panel hidden">
        <div class="stats-grid">
          <div class="stat-card blue"><div class="stat-icon">📊</div><div class="stat-info"><h4>${shiftReport.total || 0}</h4><p>Total Requests</p></div></div>
          <div class="stat-card amber"><div class="stat-icon">⏳</div><div class="stat-info"><h4>${shiftReport.pending_count || 0}</h4><p>Pending</p></div></div>
          <div class="stat-card emerald"><div class="stat-icon">✅</div><div class="stat-info"><h4>${shiftReport.approved_count || 0}</h4><p>Approved</p></div></div>
          <div class="stat-card rose"><div class="stat-icon">✕</div><div class="stat-info"><h4>${shiftReport.rejected_count || 0}</h4><p>Rejected</p></div></div>
        </div>
      </div>

      <div id="report-lostfound" class="report-panel hidden">
        <div class="stats-grid">
          <div class="stat-card blue"><div class="stat-icon">📊</div><div class="stat-info"><h4>${lfReport.total || 0}</h4><p>Total Items</p></div></div>
          <div class="stat-card rose"><div class="stat-icon">🔴</div><div class="stat-info"><h4>${lfReport.lost_count || 0}</h4><p>Lost</p></div></div>
          <div class="stat-card emerald"><div class="stat-icon">🟢</div><div class="stat-info"><h4>${lfReport.found_count || 0}</h4><p>Found</p></div></div>
          <div class="stat-card teal"><div class="stat-icon">↩</div><div class="stat-info"><h4>${lfReport.returned_count || 0}</h4><p>Returned</p></div></div>
        </div>
      </div>`;
    },

    showReportTab(tab) {
        document.querySelectorAll('#report-tabs .tab').forEach(t => t.classList.remove('active'));
        event.target.classList.add('active');
        document.querySelectorAll('.report-panel').forEach(p => p.classList.add('hidden'));
        document.getElementById(`report-${tab}`).classList.remove('hidden');
    }
};
