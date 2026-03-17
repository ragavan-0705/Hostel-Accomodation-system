// ============ WARDEN MODULE ============
const WardenModule = {
    async render(page) {
        const content = document.getElementById('page-content');
        try {
            switch (page) {
                case 'dashboard': await this.dashboard(content); break;
                case 'applications': await this.applications(content); break;
                case 'rooms': await this.rooms(content); break;
                case 'shifts': await this.shifts(content); break;
                case 'complaints': await this.complaints(content); break;
                case 'lostfound': await this.lostfound(content); break;
                case 'notices': await this.notices(content); break;
                default: content.innerHTML = '<div class="empty-state"><div class="icon">📄</div><h3>Page not found</h3></div>';
            }
        } catch (err) {
            content.innerHTML = `<div class="alert alert-error">Error: ${err.message}</div>`;
        }
    },

    // ============ DASHBOARD ============
    async dashboard(el) {
        const stats = await api.get('/reports/dashboard');
        el.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card indigo"><div class="stat-icon">👥</div><div class="stat-info"><h4>${stats.totalStudents}</h4><p>Total Students</p></div></div>
        <div class="stat-card teal"><div class="stat-icon">🏠</div><div class="stat-info"><h4>${stats.totalRooms}</h4><p>Total Rooms</p></div></div>
        <div class="stat-card emerald"><div class="stat-icon">✅</div><div class="stat-info"><h4>${stats.availableRooms}</h4><p>Available Rooms</p></div></div>
        <div class="stat-card amber"><div class="stat-icon">📝</div><div class="stat-info"><h4>${stats.pendingApplications}</h4><p>Pending Applications</p></div></div>
        <div class="stat-card rose"><div class="stat-icon">🔄</div><div class="stat-info"><h4>${stats.pendingShifts}</h4><p>Pending Shifts</p></div></div>
        <div class="stat-card blue"><div class="stat-icon">📢</div><div class="stat-info"><h4>${stats.openComplaints}</h4><p>Open Complaints</p></div></div>
      </div>
      <div class="card">
        <div class="card-header"><h3>📊 Occupancy Overview</h3></div>
        <div class="card-body">
          <div style="font-size:14px;color:var(--text-secondary);margin-bottom:12px">
            Overall: ${stats.totalOccupancy} / ${stats.totalCapacity} beds occupied
            (${stats.totalCapacity > 0 ? Math.round(stats.totalOccupancy / stats.totalCapacity * 100) : 0}%)
          </div>
          <div class="progress-bar" style="height:10px">
            <div class="progress-bar-fill" style="width:${stats.totalCapacity > 0 ? Math.round(stats.totalOccupancy / stats.totalCapacity * 100) : 0}%"></div>
          </div>
        </div>
      </div>`;
    },

    // ============ APPLICATIONS ============
    async applications(el) {
        const [applications, rooms] = await Promise.all([
            api.get('/applications'),
            api.get('/rooms/available').catch(() => [])
        ]);
        this._rooms = rooms;

        el.innerHTML = `
      <div class="page-header"><div><h2>Hostel Applications</h2><p class="subtitle">Review and manage student applications</p></div></div>
      ${applications.length ? `
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Student</th><th>Roll No</th><th>Hostel Pref.</th><th>Room Type</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${applications.map(a => `<tr>
                <td>${App.formatDate(a.created_at)}</td>
                <td><strong>${a.student_name}</strong><br><small style="color:var(--text-muted)">${a.student_email}</small></td>
                <td>${a.roll_number || '-'}</td>
                <td>${a.hostel_name || 'Any'}</td>
                <td>${App.badge(a.preferred_room_type)}</td>
                <td>${a.reason || '-'}</td>
                <td>${App.badge(a.status)}</td>
                <td>${a.status === 'pending' ? `
                  <div class="flex gap-8">
                    <button class="btn btn-success btn-sm" onclick="WardenModule.reviewApp(${a.id}, ${a.student_id}, 'approved')">✓ Approve</button>
                    <button class="btn btn-danger btn-sm" onclick="WardenModule.reviewApp(${a.id}, ${a.student_id}, 'rejected')">✕ Reject</button>
                  </div>` : '-'}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>` : '<div class="empty-state"><div class="icon">📝</div><h3>No Applications</h3></div>'}`;
    },

    async reviewApp(appId, studentId, status) {
        if (status === 'approved') {
            const rooms = this._rooms || [];
            App.showModal('Approve & Allocate Room', `
        <form onsubmit="WardenModule.approveApp(event, ${appId}, ${studentId})">
          <div class="form-group">
            <label>Assign Room</label>
            <select class="form-control" id="alloc-room" required>
              <option value="">Select a room</option>
              ${rooms.map(r => `<option value="${r.id}">${r.room_number} - ${r.hostel_name} (${r.room_type}, Capacity: ${r.capacity - r.current_occupancy} left)</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Notes</label>
            <input type="text" class="form-control" id="alloc-notes" placeholder="Optional notes">
          </div>
          <button type="submit" class="btn btn-success btn-block">Approve & Allocate</button>
        </form>`);
        } else {
            App.showModal('Reject Application', `
        <form onsubmit="WardenModule.rejectApp(event, ${appId})">
          <div class="form-group">
            <label>Reason for Rejection</label>
            <textarea class="form-control" id="reject-notes" required placeholder="Explain why the application is rejected"></textarea>
          </div>
          <button type="submit" class="btn btn-danger btn-block">Reject Application</button>
        </form>`);
        }
    },

    async approveApp(e, appId, studentId) {
        e.preventDefault();
        try {
            const roomId = document.getElementById('alloc-room').value;
            const notes = document.getElementById('alloc-notes').value;
            await api.put(`/applications/${appId}`, { status: 'approved', review_notes: notes });
            await api.post('/allocations', { student_id: studentId, room_id: parseInt(roomId) });
            App.closeModal();
            App.toast('Application approved and room allocated!');
            App.navigate('warden-applications');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    async rejectApp(e, appId) {
        e.preventDefault();
        try {
            await api.put(`/applications/${appId}`, { status: 'rejected', review_notes: document.getElementById('reject-notes').value });
            App.closeModal();
            App.toast('Application rejected.');
            App.navigate('warden-applications');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ ROOMS ============
    async rooms(el) {
        const rooms = await api.get('/rooms');
        el.innerHTML = `
      <div class="page-header">
        <div><h2>Room Management</h2><p class="subtitle">View and manage room allocations</p></div>
      </div>
      <div class="filter-bar">
        <select class="form-control" onchange="WardenModule.filterRooms(this.value)" id="room-filter">
          <option value="all">All Status</option>
          <option value="available">Available</option>
          <option value="full">Full</option>
          <option value="maintenance">Maintenance</option>
        </select>
      </div>
      <div class="rooms-grid" id="rooms-list">
        ${rooms.map(r => this.renderRoomCard(r)).join('')}
      </div>`;
        this._allRooms = rooms;
    },

    renderRoomCard(r) {
        const occupancyPct = r.capacity > 0 ? Math.round(r.current_occupancy / r.capacity * 100) : 0;
        return `
      <div class="room-card" data-status="${r.status}">
        <div class="room-card-header">
          <h4>${r.room_number}</h4>
          ${App.badge(r.status)}
        </div>
        <div class="room-card-info">
          <span>🏢 ${r.hostel_name}</span>
          <span>📐 ${App.badge(r.room_type)}</span>
          <span>👥 ${r.current_occupancy}/${r.capacity}</span>
          <span>💰 ${App.formatCurrency(r.fee_per_semester)}</span>
        </div>
        <div class="progress-bar mt-8">
          <div class="progress-bar-fill" style="width:${occupancyPct}%;${occupancyPct >= 100 ? 'background:var(--danger)' : ''}"></div>
        </div>
      </div>`;
    },

    filterRooms(status) {
        const rooms = this._allRooms || [];
        const filtered = status === 'all' ? rooms : rooms.filter(r => r.status === status);
        document.getElementById('rooms-list').innerHTML = filtered.length ?
            filtered.map(r => this.renderRoomCard(r)).join('') :
            '<div class="empty-state" style="grid-column:1/-1"><div class="icon">🏠</div><h3>No rooms matching filter</h3></div>';
    },

    // ============ SHIFTS ============
    async shifts(el) {
        const [shifts, rooms] = await Promise.all([
            api.get('/shifts'),
            api.get('/rooms/available').catch(() => [])
        ]);
        this._shiftRooms = rooms;

        el.innerHTML = `
      <div class="page-header"><div><h2>Room Shift Requests</h2><p class="subtitle">Review and manage room shift requests</p></div></div>
      ${shifts.length ? `
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Student</th><th>Current Room</th><th>Preferred</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${shifts.map(s => `<tr>
                <td>${App.formatDate(s.created_at)}</td>
                <td><strong>${s.student_name}</strong><br><small style="color:var(--text-muted)">${s.roll_number || ''}</small></td>
                <td>${s.current_room_number} (${s.current_hostel_name})</td>
                <td>${s.preferred_room_number ? s.preferred_room_number : 'Any'}</td>
                <td>${s.reason}</td>
                <td>${App.badge(s.status)}</td>
                <td>${s.status === 'pending' ? `
                  <div class="flex gap-8">
                    <button class="btn btn-success btn-sm" onclick="WardenModule.reviewShift(${s.id}, 'approved')">✓</button>
                    <button class="btn btn-danger btn-sm" onclick="WardenModule.reviewShift(${s.id}, 'rejected')">✕</button>
                  </div>` : (s.new_room_number || '-')}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>` : '<div class="empty-state"><div class="icon">🔄</div><h3>No Shift Requests</h3></div>'}`;
    },

    reviewShift(id, status) {
        if (status === 'approved') {
            const rooms = this._shiftRooms || [];
            App.showModal('Approve Shift Request', `
        <form onsubmit="WardenModule.processShift(event, ${id}, 'approved')">
          <div class="form-group">
            <label>Assign New Room</label>
            <select class="form-control" id="shift-new-room" required>
              <option value="">Select room</option>
              ${rooms.map(r => `<option value="${r.id}">${r.room_number} - ${r.hostel_name} (${r.room_type})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Notes</label>
            <input type="text" class="form-control" id="shift-notes" placeholder="Optional notes">
          </div>
          <button type="submit" class="btn btn-success btn-block">Approve & Assign</button>
        </form>`);
        } else {
            App.showModal('Reject Shift Request', `
        <form onsubmit="WardenModule.processShift(event, ${id}, 'rejected')">
          <div class="form-group">
            <label>Rejection Reason</label>
            <textarea class="form-control" id="shift-notes" required placeholder="Explain why"></textarea>
          </div>
          <button type="submit" class="btn btn-danger btn-block">Reject</button>
        </form>`);
        }
    },

    async processShift(e, id, status) {
        e.preventDefault();
        try {
            const data = { status, review_notes: document.getElementById('shift-notes').value };
            if (status === 'approved') data.new_room_id = parseInt(document.getElementById('shift-new-room').value);
            await api.put(`/shifts/${id}`, data);
            App.closeModal();
            App.toast(`Shift request ${status}!`);
            App.navigate('warden-shifts');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ COMPLAINTS ============
    async complaints(el) {
        const complaints = await api.get('/complaints');
        el.innerHTML = `
      <div class="page-header"><div><h2>Complaint Management</h2><p class="subtitle">Review and resolve student complaints</p></div></div>
      ${complaints.length ? `
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Student</th><th>Category</th><th>Subject</th><th>Description</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${complaints.map(c => `<tr>
                <td>${App.formatDate(c.created_at)}</td>
                <td><strong>${c.student_name}</strong></td>
                <td>${App.badge(c.category)}</td>
                <td>${c.subject}</td>
                <td><small>${c.description.substring(0, 60)}...</small></td>
                <td>${App.badge(c.status)}</td>
                <td>${c.status !== 'resolved' && c.status !== 'closed' ? `
                  <button class="btn btn-success btn-sm" onclick="WardenModule.resolveComplaint(${c.id})">Resolve</button>` :
                `<small>${c.resolution_notes || 'Resolved'}</small>`}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>` : '<div class="empty-state"><div class="icon">📢</div><h3>No Complaints</h3></div>'}`;
    },

    resolveComplaint(id) {
        App.showModal('Resolve Complaint', `
      <form onsubmit="WardenModule.processComplaint(event, ${id})">
        <div class="form-group">
          <label>Status</label>
          <select class="form-control" id="comp-status">
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <div class="form-group">
          <label>Resolution Notes</label>
          <textarea class="form-control" id="comp-notes" required placeholder="Describe the resolution"></textarea>
        </div>
        <button type="submit" class="btn btn-success btn-block">Update Status</button>
      </form>`);
    },

    async processComplaint(e, id) {
        e.preventDefault();
        try {
            await api.put(`/complaints/${id}`, {
                status: document.getElementById('comp-status').value,
                resolution_notes: document.getElementById('comp-notes').value
            });
            App.closeModal();
            App.toast('Complaint updated!');
            App.navigate('warden-complaints');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ LOST & FOUND ============
    async lostfound(el) {
        const items = await api.get('/lostfound');
        el.innerHTML = `
      <div class="page-header"><div><h2>Lost & Found Management</h2><p class="subtitle">Verify and manage lost & found items</p></div></div>
      ${items.length ? `
      <div class="items-grid">
        ${items.map(item => `
          <div class="item-card">
            <div class="item-card-image">
              ${item.photo_url ? `<img src="${item.photo_url}" alt="${item.item_name}">` :
                `<div class="no-image">${item.item_type === 'lost' ? '🔴' : '🟢'}</div>`}
            </div>
            <div class="item-card-body">
              <h4>${item.item_name}</h4>
              <p>📍 ${item.location || 'N/A'}</p>
              <p>${item.description || ''}</p>
              <p style="font-size:12px;color:var(--text-muted)">By: ${item.reported_by_name} • ${App.formatDate(item.created_at)}</p>
            </div>
            <div class="item-card-footer">
              <div>${App.badge(item.item_type)} ${App.badge(item.status)}</div>
              ${item.status === 'open' ? `
                <div class="flex gap-8">
                  <button class="btn btn-success btn-sm" onclick="WardenModule.updateItem(${item.id}, 'verified')">✓ Verify</button>
                  <button class="btn btn-primary btn-sm" onclick="WardenModule.updateItem(${item.id}, 'returned')">↩ Returned</button>
                </div>` : ''}
              ${item.status === 'verified' ? `
                <button class="btn btn-primary btn-sm" onclick="WardenModule.updateItem(${item.id}, 'returned')">↩ Mark Returned</button>` : ''}
            </div>
          </div>`).join('')}
      </div>` : '<div class="empty-state"><div class="icon">🔍</div><h3>No Items</h3></div>'}`;
    },

    async updateItem(id, status) {
        try {
            await api.put(`/lostfound/${id}`, { status });
            App.toast(`Item marked as ${status}!`);
            App.navigate('warden-lostfound');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ NOTICES ============
    async notices(el) {
        const notices = await api.get('/notices');
        el.innerHTML = `
      <div class="page-header">
        <div><h2>Notice Board</h2><p class="subtitle">Post and manage notices</p></div>
        <button class="btn btn-primary" onclick="WardenModule.showNoticeForm()">+ Post Notice</button>
      </div>
      ${notices.length ? notices.map(n => `
        <div class="notice-card priority-${n.priority}">
          <h4>${n.title} ${App.badge(n.priority)}</h4>
          <p>${n.content}</p>
          <div class="notice-meta">
            <span>By: ${n.posted_by_name} • ${App.formatDate(n.created_at)}</span>
            <span>Audience: ${App.badge(n.target_audience)}</span>
          </div>
        </div>
      `).join('') : '<div class="empty-state"><div class="icon">📋</div><h3>No Notices</h3></div>'}`;
    },

    showNoticeForm() {
        App.showModal('Post Notice', `
      <form onsubmit="WardenModule.postNotice(event)">
        <div class="form-group">
          <label>Title</label>
          <input type="text" class="form-control" id="notice-title" required placeholder="Notice title">
        </div>
        <div class="form-group">
          <label>Content</label>
          <textarea class="form-control" id="notice-content" required placeholder="Notice content"></textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Target Audience</label>
            <select class="form-control" id="notice-audience">
              <option value="all">All</option>
              <option value="students">Students Only</option>
            </select>
          </div>
          <div class="form-group">
            <label>Priority</label>
            <select class="form-control" id="notice-priority">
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
                title: document.getElementById('notice-title').value,
                content: document.getElementById('notice-content').value,
                target_audience: document.getElementById('notice-audience').value,
                priority: document.getElementById('notice-priority').value
            });
            App.closeModal();
            App.toast('Notice posted!');
            App.navigate('warden-notices');
        } catch (err) { App.toast(err.message, 'error'); }
    }
};
