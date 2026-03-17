// ============ STUDENT MODULE ============
const StudentModule = {
    async render(page) {
        const content = document.getElementById('page-content');
        try {
            switch (page) {
                case 'dashboard': await this.dashboard(content); break;
                case 'apply': await this.apply(content); break;
                case 'room': await this.room(content); break;
                case 'shift': await this.shift(content); break;
                case 'fees': await this.fees(content); break;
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
        const [allocations, applications, notices, complaints] = await Promise.all([
            api.get('/allocations').catch(() => []),
            api.get('/applications').catch(() => []),
            api.get('/notices').catch(() => []),
            api.get('/complaints').catch(() => [])
        ]);
        const alloc = allocations[0];
        const pendingApps = applications.filter(a => a.status === 'pending').length;
        const openComplaints = complaints.filter(c => c.status === 'open' || c.status === 'in_progress').length;

        el.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card indigo">
          <div class="stat-icon">🏠</div>
          <div class="stat-info">
            <h4>${alloc ? alloc.room_number : 'N/A'}</h4>
            <p>${alloc ? alloc.hostel_name : 'No Room Assigned'}</p>
          </div>
        </div>
        <div class="stat-card teal">
          <div class="stat-icon">📝</div>
          <div class="stat-info">
            <h4>${applications.length}</h4>
            <p>Applications (${pendingApps} pending)</p>
          </div>
        </div>
        <div class="stat-card amber">
          <div class="stat-icon">📢</div>
          <div class="stat-info">
            <h4>${openComplaints}</h4>
            <p>Open Complaints</p>
          </div>
        </div>
        <div class="stat-card rose">
          <div class="stat-icon">📋</div>
          <div class="stat-info">
            <h4>${notices.length}</h4>
            <p>Active Notices</p>
          </div>
        </div>
      </div>

      ${alloc ? `
      <div class="card mb-24">
        <div class="card-header"><h3>🏠 My Room Details</h3></div>
        <div class="card-body">
          <ul class="detail-list">
            <li><span class="label">Hostel</span><span class="value">${alloc.hostel_name} (${alloc.block_code})</span></li>
            <li><span class="label">Room</span><span class="value">${alloc.room_number}</span></li>
            <li><span class="label">Type</span><span class="value">${App.badge(alloc.room_type)}</span></li>
            <li><span class="label">Fee / Semester</span><span class="value">${App.formatCurrency(alloc.fee_per_semester)}</span></li>
          </ul>
        </div>
      </div>` : `
      <div class="card mb-24">
        <div class="card-body">
          <div class="empty-state" style="padding:30px">
            <div class="icon">🏠</div>
            <h3>No Room Allocated</h3>
            <p>Apply for hostel accommodation to get a room assigned.</p>
            <button class="btn btn-primary mt-16" onclick="App.navigate('student-apply')">Apply Now</button>
          </div>
        </div>
      </div>`}

      <div class="card">
        <div class="card-header"><h3>📋 Recent Notices</h3></div>
        <div class="card-body">
          ${notices.length ? notices.slice(0, 3).map(n => `
            <div class="notice-card priority-${n.priority}">
              <h4>${n.title} ${App.badge(n.priority)}</h4>
              <p>${n.content}</p>
              <div class="notice-meta">
                <span>By: ${n.posted_by_name}</span>
                <span>${App.formatDate(n.created_at)}</span>
              </div>
            </div>
          `).join('') : '<p style="color:var(--text-muted)">No notices available.</p>'}
        </div>
      </div>`;
    },

    // ============ APPLY ============
    async apply(el) {
        const [hostels, applications] = await Promise.all([
            api.get('/hostels'),
            api.get('/applications')
        ]);
        const pending = applications.find(a => a.status === 'pending');
        const alloc = (await api.get('/allocations').catch(() => []))[0];

        el.innerHTML = `
      <div class="page-header"><div><h2>Apply for Hostel</h2><p class="subtitle">Submit your hostel accommodation request</p></div></div>

      ${alloc ? `<div class="alert alert-info">ℹ You already have a room allocated (${alloc.room_number} at ${alloc.hostel_name}).</div>` : ''}
      ${pending ? `<div class="alert alert-warning">⚠ You already have a pending application. Please wait for it to be reviewed.</div>` : ''}

      ${!alloc && !pending ? `
      <div class="card">
        <div class="card-header"><h3>Application Form</h3></div>
        <div class="card-body">
          <form onsubmit="StudentModule.submitApplication(event)">
            <div class="form-group">
              <label>Preferred Hostel</label>
              <select class="form-control" id="app-hostel" required>
                <option value="">Select hostel</option>
                ${hostels.map(h => `<option value="${h.id}">${h.name} (${h.block_code}) - ${h.gender}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Preferred Room Type</label>
              <select class="form-control" id="app-roomtype">
                <option value="shared">Shared Room</option>
                <option value="single">Single Room</option>
              </select>
            </div>
            <div class="form-group">
              <label>Reason / Additional Info</label>
              <textarea class="form-control" id="app-reason" placeholder="Why do you need hostel accommodation?"></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Submit Application</button>
          </form>
        </div>
      </div>` : ''}

      ${applications.length ? `
      <div class="card mt-24">
        <div class="card-header"><h3>My Applications</h3></div>
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Hostel</th><th>Room Type</th><th>Status</th><th>Notes</th></tr></thead>
              <tbody>
                ${applications.map(a => `<tr>
                  <td>${App.formatDate(a.created_at)}</td>
                  <td>${a.hostel_name || 'Any'}</td>
                  <td>${App.badge(a.preferred_room_type)}</td>
                  <td>${App.badge(a.status)}</td>
                  <td>${a.review_notes || '-'}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>` : ''}`;
    },

    async submitApplication(e) {
        e.preventDefault();
        try {
            await api.post('/applications', {
                preferred_hostel_id: document.getElementById('app-hostel').value,
                preferred_room_type: document.getElementById('app-roomtype').value,
                reason: document.getElementById('app-reason').value
            });
            App.toast('Application submitted successfully!');
            App.navigate('student-apply');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ MY ROOM ============
    async room(el) {
        const allocations = await api.get('/allocations').catch(() => []);
        const alloc = allocations[0];

        if (!alloc) {
            el.innerHTML = `<div class="empty-state"><div class="icon">🏠</div><h3>No Room Allocated</h3>
        <p>You don't have a room yet. Apply for hostel accommodation first.</p>
        <button class="btn btn-primary mt-16" onclick="App.navigate('student-apply')">Apply Now</button></div>`;
            return;
        }

        el.innerHTML = `
      <div class="card">
        <div class="card-header"><h3>🏠 Room Allocation Details</h3></div>
        <div class="card-body">
          <ul class="detail-list">
            <li><span class="label">Hostel Name</span><span class="value">${alloc.hostel_name}</span></li>
            <li><span class="label">Block Code</span><span class="value">${alloc.block_code}</span></li>
            <li><span class="label">Room Number</span><span class="value">${alloc.room_number}</span></li>
            <li><span class="label">Room Type</span><span class="value">${App.badge(alloc.room_type)}</span></li>
            <li><span class="label">Fee Per Semester</span><span class="value">${App.formatCurrency(alloc.fee_per_semester)}</span></li>
            <li><span class="label">Allocated On</span><span class="value">${App.formatDate(alloc.allocated_at)}</span></li>
          </ul>
        </div>
        <div class="card-footer">
          <button class="btn btn-warning btn-sm" onclick="App.navigate('student-shift')">🔄 Request Room Shift</button>
          <button class="btn btn-primary btn-sm" onclick="App.navigate('student-fees')">💰 Pay Fees</button>
        </div>
      </div>`;
    },

    // ============ ROOM SHIFT ============
    async shift(el) {
        const [shifts, rooms] = await Promise.all([
            api.get('/shifts').catch(() => []),
            api.get('/rooms/available').catch(() => [])
        ]);

        el.innerHTML = `
      <div class="page-header">
        <div><h2>Room Shifting</h2><p class="subtitle">Request a room change</p></div>
        <button class="btn btn-primary" onclick="StudentModule.showShiftForm()">+ New Shift Request</button>
      </div>
      <div id="shift-form-area"></div>
      ${shifts.length ? `
      <div class="card">
        <div class="card-header"><h3>My Shift Requests</h3></div>
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Current Room</th><th>Preferred Room</th><th>Reason</th><th>Status</th><th>New Room</th></tr></thead>
              <tbody>${shifts.map(s => `<tr>
                <td>${App.formatDate(s.created_at)}</td>
                <td>${s.current_room_number} (${s.current_hostel_name})</td>
                <td>${s.preferred_room_number ? s.preferred_room_number + ' (' + s.preferred_hostel_name + ')' : 'Any'}</td>
                <td>${s.reason}</td>
                <td>${App.badge(s.status)}</td>
                <td>${s.new_room_number ? s.new_room_number + ' (' + s.new_hostel_name + ')' : '-'}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>` : '<div class="empty-state"><div class="icon">🔄</div><h3>No Shift Requests</h3><p>You haven\'t made any room shift requests yet.</p></div>'}`;

        // Store rooms for form
        this._availableRooms = rooms;
    },

    showShiftForm() {
        const rooms = this._availableRooms || [];
        document.getElementById('shift-form-area').innerHTML = `
      <div class="card mb-24">
        <div class="card-header"><h3>New Shift Request</h3></div>
        <div class="card-body">
          <form onsubmit="StudentModule.submitShift(event)">
            <div class="form-group">
              <label>Preferred Room (Optional)</label>
              <select class="form-control" id="shift-room">
                <option value="">Any available room</option>
                ${rooms.map(r => `<option value="${r.id}">${r.room_number} - ${r.hostel_name} (${r.room_type}, ${App.formatCurrency(r.fee_per_semester)})</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Reason for Shifting</label>
              <textarea class="form-control" id="shift-reason" required placeholder="Explain why you need a room change"></textarea>
            </div>
            <div class="flex gap-8">
              <button type="submit" class="btn btn-primary">Submit Request</button>
              <button type="button" class="btn btn-secondary" onclick="document.getElementById('shift-form-area').innerHTML=''">Cancel</button>
            </div>
          </form>
        </div>
      </div>`;
    },

    async submitShift(e) {
        e.preventDefault();
        try {
            await api.post('/shifts', {
                preferred_room_id: document.getElementById('shift-room').value || null,
                reason: document.getElementById('shift-reason').value
            });
            App.toast('Shift request submitted!');
            App.navigate('student-shift');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ FEES ============
    async fees(el) {
        const data = await api.get('/payments/fee-details').catch(() => ({ allocation: null, payments: [] }));
        const { allocation, payments } = data;

        el.innerHTML = `
      <div class="page-header"><div><h2>Fee Payment</h2><p class="subtitle">View and pay hostel fees</p></div></div>

      ${allocation ? `
      <div class="card mb-24">
        <div class="card-header"><h3>💰 Fee Details</h3></div>
        <div class="card-body">
          <ul class="detail-list">
            <li><span class="label">Hostel</span><span class="value">${allocation.hostel_name}</span></li>
            <li><span class="label">Room</span><span class="value">${allocation.room_number} (${allocation.room_type})</span></li>
            <li><span class="label">Fee Per Semester</span><span class="value" style="font-size:20px;color:var(--primary-light)">${App.formatCurrency(allocation.fee_per_semester)}</span></li>
          </ul>
        </div>
        <div class="card-footer">
          <button class="btn btn-primary" onclick="StudentModule.showPaymentModal(${allocation.fee_per_semester})">💳 Make Payment</button>
        </div>
      </div>` : '<div class="alert alert-info">ℹ No active allocation. Get a room allocated to view fee details.</div>'}

      <div class="card">
        <div class="card-header"><h3>Payment History</h3></div>
        <div class="card-body">
          ${payments.length ? `
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Transaction ID</th><th>Semester</th><th>Status</th></tr></thead>
              <tbody>${payments.map(p => `<tr>
                <td>${App.formatDate(p.paid_at)}</td>
                <td><strong>${App.formatCurrency(p.amount)}</strong></td>
                <td>${p.payment_method}</td>
                <td><code style="font-size:12px;color:var(--primary-light)">${p.transaction_id || '-'}</code></td>
                <td>${p.semester || '-'}</td>
                <td>${App.badge(p.status)}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>` : '<p style="color:var(--text-muted)">No payment records found.</p>'}
        </div>
      </div>`;
    },

    showPaymentModal(amount) {
        App.showModal('Make Payment', `
      <form onsubmit="StudentModule.makePayment(event)">
        <div class="form-group">
          <label>Amount (₹)</label>
          <input type="number" class="form-control" id="pay-amount" value="${amount}" required>
        </div>
        <div class="form-group">
          <label>Payment Method</label>
          <select class="form-control" id="pay-method">
            <option value="online">Online Banking</option>
            <option value="upi">UPI</option>
            <option value="card">Credit/Debit Card</option>
            <option value="wallet">Digital Wallet</option>
          </select>
        </div>
        <div class="form-group">
          <label>Semester</label>
          <select class="form-control" id="pay-semester">
            <option value="Odd Semester 2024-25">Odd Semester 2024-25</option>
            <option value="Even Semester 2024-25">Even Semester 2024-25</option>
            <option value="Odd Semester 2025-26">Odd Semester 2025-26</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary btn-block">💳 Pay ${App.formatCurrency(amount)}</button>
      </form>
    `);
    },

    async makePayment(e) {
        e.preventDefault();
        try {
            const res = await api.post('/payments', {
                amount: parseFloat(document.getElementById('pay-amount').value),
                payment_method: document.getElementById('pay-method').value,
                semester: document.getElementById('pay-semester').value
            });
            App.closeModal();
            App.toast(`Payment successful! Transaction: ${res.transaction_id}`);
            App.navigate('student-fees');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ COMPLAINTS ============
    async complaints(el) {
        const complaints = await api.get('/complaints').catch(() => []);

        el.innerHTML = `
      <div class="page-header">
        <div><h2>Complaints</h2><p class="subtitle">Submit and track complaints</p></div>
        <button class="btn btn-primary" onclick="StudentModule.showComplaintForm()">+ New Complaint</button>
      </div>
      <div id="complaint-form-area"></div>
      ${complaints.length ? `
      <div class="card">
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>Date</th><th>Category</th><th>Subject</th><th>Status</th><th>Resolution</th></tr></thead>
              <tbody>${complaints.map(c => `<tr>
                <td>${App.formatDate(c.created_at)}</td>
                <td>${App.badge(c.category)}</td>
                <td><strong>${c.subject}</strong><br><small style="color:var(--text-muted)">${c.description.substring(0, 80)}...</small></td>
                <td>${App.badge(c.status)}</td>
                <td>${c.resolution_notes || '-'}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>` : '<div class="empty-state"><div class="icon">📢</div><h3>No Complaints</h3><p>You haven\'t submitted any complaints yet.</p></div>'}`;
    },

    showComplaintForm() {
        document.getElementById('complaint-form-area').innerHTML = `
      <div class="card mb-24">
        <div class="card-header"><h3>New Complaint</h3></div>
        <div class="card-body">
          <form onsubmit="StudentModule.submitComplaint(event)">
            <div class="form-row">
              <div class="form-group">
                <label>Category</label>
                <select class="form-control" id="comp-category">
                  <option value="maintenance">Maintenance</option>
                  <option value="cleanliness">Cleanliness</option>
                  <option value="security">Security</option>
                  <option value="water">Water Supply</option>
                  <option value="electricity">Electricity</option>
                  <option value="furniture">Furniture</option>
                  <option value="noise">Noise</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div class="form-group">
                <label>Subject</label>
                <input type="text" class="form-control" id="comp-subject" required placeholder="Brief subject">
              </div>
            </div>
            <div class="form-group">
              <label>Description</label>
              <textarea class="form-control" id="comp-desc" required placeholder="Describe your complaint in detail"></textarea>
            </div>
            <div class="flex gap-8">
              <button type="submit" class="btn btn-primary">Submit Complaint</button>
              <button type="button" class="btn btn-secondary" onclick="document.getElementById('complaint-form-area').innerHTML=''">Cancel</button>
            </div>
          </form>
        </div>
      </div>`;
    },

    async submitComplaint(e) {
        e.preventDefault();
        try {
            await api.post('/complaints', {
                category: document.getElementById('comp-category').value,
                subject: document.getElementById('comp-subject').value,
                description: document.getElementById('comp-desc').value
            });
            App.toast('Complaint submitted!');
            App.navigate('student-complaints');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ LOST & FOUND ============
    async lostfound(el) {
        const items = await api.get('/lostfound').catch(() => []);

        el.innerHTML = `
      <div class="page-header">
        <div><h2>Lost & Found</h2><p class="subtitle">Report lost items or items you've found</p></div>
        <div class="flex gap-8">
          <button class="btn btn-danger btn-sm" onclick="StudentModule.showItemForm('lost')">🔴 Report Lost</button>
          <button class="btn btn-success btn-sm" onclick="StudentModule.showItemForm('found')">🟢 Report Found</button>
        </div>
      </div>

      <div class="tabs" id="lf-tabs">
        <button class="tab active" onclick="StudentModule.filterLF('all')">All Items</button>
        <button class="tab" onclick="StudentModule.filterLF('lost')">Lost</button>
        <button class="tab" onclick="StudentModule.filterLF('found')">Found</button>
      </div>

      <div class="items-grid" id="lf-items">
        ${items.length ? items.map(item => this.renderItemCard(item)).join('') :
                '<div class="empty-state" style="grid-column:1/-1"><div class="icon">🔍</div><h3>No Items</h3><p>No lost or found items reported yet.</p></div>'}
      </div>`;

        this._lfItems = items;
    },

    renderItemCard(item) {
        return `
      <div class="item-card" data-type="${item.item_type}">
        <div class="item-card-image">
          ${item.photo_url ? `<img src="${item.photo_url}" alt="${item.item_name}">` :
                `<div class="no-image">${item.item_type === 'lost' ? '🔴' : '🟢'}</div>`}
        </div>
        <div class="item-card-body">
          <h4>${item.item_name}</h4>
          <p>📍 ${item.location || 'Not specified'}</p>
          <p>${item.description || ''}</p>
          <p style="font-size:12px;color:var(--text-muted)">Reported by: ${item.reported_by_name} • ${App.formatDate(item.created_at)}</p>
        </div>
        <div class="item-card-footer">
          ${App.badge(item.item_type)}
          ${App.badge(item.status)}
        </div>
      </div>`;
    },

    filterLF(type) {
        document.querySelectorAll('#lf-tabs .tab').forEach(t => t.classList.remove('active'));
        event.target.classList.add('active');
        const items = this._lfItems || [];
        const filtered = type === 'all' ? items : items.filter(i => i.item_type === type);
        document.getElementById('lf-items').innerHTML = filtered.length ?
            filtered.map(i => this.renderItemCard(i)).join('') :
            '<div class="empty-state" style="grid-column:1/-1"><div class="icon">🔍</div><h3>No items found</h3></div>';
    },

    showItemForm(type) {
        App.showModal(`Report ${type === 'lost' ? 'Lost' : 'Found'} Item`, `
      <form onsubmit="StudentModule.submitItem(event, '${type}')" enctype="multipart/form-data">
        <div class="form-group">
          <label>Item Name</label>
          <input type="text" class="form-control" id="item-name" required placeholder="e.g. Blue water bottle">
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea class="form-control" id="item-desc" placeholder="Describe the item in detail"></textarea>
        </div>
        <div class="form-group">
          <label>Location</label>
          <input type="text" class="form-control" id="item-location" placeholder="Where was it ${type}?">
        </div>
        <div class="form-group">
          <label>Photo (Optional)</label>
          <input type="file" class="form-control" id="item-photo" accept="image/*">
        </div>
        <button type="submit" class="btn ${type === 'lost' ? 'btn-danger' : 'btn-success'} btn-block">Report ${type === 'lost' ? 'Lost' : 'Found'} Item</button>
      </form>
    `);
    },

    async submitItem(e, type) {
        e.preventDefault();
        try {
            const formData = new FormData();
            formData.append('item_type', type);
            formData.append('item_name', document.getElementById('item-name').value);
            formData.append('description', document.getElementById('item-desc').value);
            formData.append('location', document.getElementById('item-location').value);
            const photo = document.getElementById('item-photo').files[0];
            if (photo) formData.append('photo', photo);
            await api.post('/lostfound', formData, true);
            App.closeModal();
            App.toast(`${type === 'lost' ? 'Lost' : 'Found'} item reported!`);
            App.navigate('student-lostfound');
        } catch (err) { App.toast(err.message, 'error'); }
    },

    // ============ NOTICES ============
    async notices(el) {
        const notices = await api.get('/notices').catch(() => []);
        el.innerHTML = `
      <div class="page-header"><div><h2>Notice Board</h2><p class="subtitle">Stay updated with hostel announcements</p></div></div>
      ${notices.length ? notices.map(n => `
        <div class="notice-card priority-${n.priority}">
          <h4>${n.title} ${App.badge(n.priority)}</h4>
          <p>${n.content}</p>
          <div class="notice-meta">
            <span>Posted by: ${n.posted_by_name}</span>
            <span>Audience: ${App.badge(n.target_audience)} • ${App.formatDate(n.created_at)}</span>
          </div>
        </div>
      `).join('') : '<div class="empty-state"><div class="icon">📋</div><h3>No Notices</h3><p>No active notices at the moment.</p></div>'}`;
    }
};
