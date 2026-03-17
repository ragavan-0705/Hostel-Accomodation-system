// ============ MAIN APP ============
const App = {
  currentPage: null,

  init() {
    try {
      const user = api.getUser();
      if (user) {
        this.showDashboard(user);
      } else {
        this.showAuth();
      }
    } catch (err) {
      console.error('App init error:', err);
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      this.showAuth();
    }
  },

  // ============ TOAST ============
  toast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = { success: '✓', error: '✕', warning: '⚠' };
    toast.innerHTML = `<span>${icons[type] || '•'}</span> ${message}`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3500);
  },

  // ============ AUTH ============
  showAuth() {
    document.getElementById('app').innerHTML = `
      <div class="auth-container">
        <div class="auth-card">
          <div class="logo">
            <div class="logo-icon">🏠</div>
            <h1>Hostel System</h1>
            <p class="subtitle">Accommodation Management Portal</p>
          </div>
          <div class="auth-tabs">
            <button class="auth-tab active" onclick="App.switchAuthTab('login')">Login</button>
            <button class="auth-tab" onclick="App.switchAuthTab('register')">Register</button>
          </div>
          <div id="auth-alert"></div>
          <div id="auth-form"></div>
        </div>
      </div>`;
    this.switchAuthTab('login');
  },

  switchAuthTab(tab) {
    document.querySelectorAll('.auth-tab').forEach((t, i) => {
      t.classList.toggle('active', (tab === 'login' && i === 0) || (tab === 'register' && i === 1));
    });
    if (tab === 'login') this.showLoginForm();
    else this.showRegisterForm();
  },

  showLoginForm() {
    document.getElementById('auth-form').innerHTML = `
      <form onsubmit="App.login(event)">
        <div class="form-group">
          <label>Email Address</label>
          <input type="email" class="form-control" id="login-email" placeholder="Enter your email" required>
        </div>
        <div class="form-group">
          <label>Password</label>
          <input type="password" class="form-control" id="login-password" placeholder="Enter password" required>
        </div>
        <button type="submit" class="btn btn-primary btn-block" id="login-btn">Sign In</button>
      </form>
      <div style="margin-top:16px; text-align:center; font-size:12px; color:var(--text-muted)">
        Demo: admin@hostel.com / admin123
      </div>`;
  },

  showRegisterForm() {
    document.getElementById('auth-form').innerHTML = `
      <form onsubmit="App.register(event)">
        <div class="form-group">
          <label>Full Name</label>
          <input type="text" class="form-control" id="reg-name" placeholder="Enter your full name" required>
        </div>
        <div class="form-group">
          <label>Email Address</label>
          <input type="email" class="form-control" id="reg-email" placeholder="Enter your email" required>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Password</label>
            <input type="password" class="form-control" id="reg-password" placeholder="Min 6 characters" required minlength="6">
          </div>
          <div class="form-group">
            <label>Phone</label>
            <input type="tel" class="form-control" id="reg-phone" placeholder="Phone number">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Roll Number</label>
            <input type="text" class="form-control" id="reg-roll" placeholder="e.g. CS2024001" required>
          </div>
          <div class="form-group">
            <label>Department</label>
            <select class="form-control" id="reg-dept">
              <option value="Computer Science">Computer Science</option>
              <option value="Electronics">Electronics</option>
              <option value="Mechanical">Mechanical</option>
              <option value="Civil">Civil</option>
              <option value="Electrical">Electrical</option>
              <option value="Information Technology">IT</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Year of Study</label>
            <select class="form-control" id="reg-year">
              <option value="1">1st Year</option>
              <option value="2">2nd Year</option>
              <option value="3">3rd Year</option>
              <option value="4">4th Year</option>
            </select>
          </div>
          <div class="form-group">
            <label>Gender</label>
            <select class="form-control" id="reg-gender">
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block" id="reg-btn">Create Account</button>
      </form>`;
  },

  async login(e) {
    e.preventDefault();
    const btn = document.getElementById('login-btn');
    btn.disabled = true; btn.textContent = 'Signing in...';
    try {
      const res = await api.post('/auth/login', {
        email: document.getElementById('login-email').value,
        password: document.getElementById('login-password').value
      });
      localStorage.setItem('token', res.token);
      localStorage.setItem('user', JSON.stringify(res.user));
      this.toast('Welcome back, ' + res.user.full_name + '!');
      this.showDashboard(res.user);
    } catch (err) {
      document.getElementById('auth-alert').innerHTML = `<div class="alert alert-error">✕ ${err.message}</div>`;
      btn.disabled = false; btn.textContent = 'Sign In';
    }
  },

  async register(e) {
    e.preventDefault();
    const btn = document.getElementById('reg-btn');
    btn.disabled = true; btn.textContent = 'Creating account...';
    try {
      await api.post('/auth/register', {
        full_name: document.getElementById('reg-name').value,
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value,
        phone: document.getElementById('reg-phone').value,
        roll_number: document.getElementById('reg-roll').value,
        department: document.getElementById('reg-dept').value,
        year_of_study: parseInt(document.getElementById('reg-year').value),
        gender: document.getElementById('reg-gender').value,
        role: 'student'
      });
      this.toast('Registration successful! Please login.');
      this.switchAuthTab('login');
    } catch (err) {
      document.getElementById('auth-alert').innerHTML = `<div class="alert alert-error">✕ ${err.message}</div>`;
      btn.disabled = false; btn.textContent = 'Create Account';
    }
  },

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.showAuth();
    this.toast('Logged out successfully');
  },

  // ============ DASHBOARD LAYOUT ============
  showDashboard(user) {
    const navItems = this.getNavItems(user.role);
    document.getElementById('app').innerHTML = `
      <div class="app-layout">
        <div class="sidebar-overlay" id="sidebar-overlay" onclick="App.toggleSidebar()"></div>
        <aside class="sidebar" id="sidebar">
          <div class="sidebar-header">
            <div class="sidebar-logo">🏠</div>
            <div class="sidebar-brand">
              Hostel System
              <small>${user.role} Panel</small>
            </div>
          </div>
          <nav class="sidebar-nav">
            ${navItems}
          </nav>
          <div class="sidebar-footer">
            <div class="user-info">
              <div class="user-avatar">${user.full_name.charAt(0).toUpperCase()}</div>
              <div class="user-details">
                <div class="user-name">${user.full_name}</div>
                <div class="user-role">${user.role}</div>
              </div>
            </div>
          </div>
        </aside>
        <main class="main-content">
          <header class="top-header">
            <div class="flex items-center gap-8">
              <button class="hamburger" onclick="App.toggleSidebar()">☰</button>
              <h1 class="page-title" id="page-title">Dashboard</h1>
            </div>
            <div class="header-actions">
              <button class="btn-logout" onclick="App.logout()">⏻ Logout</button>
            </div>
          </header>
          <div class="page-content" id="page-content">
            <div class="page-loading"><div class="spinner"></div></div>
          </div>
        </main>
      </div>`;

    // Navigate to dashboard
    this.navigate(user.role + '-dashboard');
  },

  getNavItems(role) {
    const items = {
      student: [
        {
          section: 'Main', items: [
            { id: 'student-dashboard', icon: '📊', label: 'Dashboard' },
            { id: 'student-apply', icon: '📝', label: 'Apply for Hostel' },
            { id: 'student-room', icon: '🏠', label: 'My Room' },
            { id: 'student-shift', icon: '🔄', label: 'Room Shifting' },
          ]
        },
        {
          section: 'Services', items: [
            { id: 'student-fees', icon: '💰', label: 'Fee Payment' },
            { id: 'student-complaints', icon: '📢', label: 'Complaints' },
            { id: 'student-lostfound', icon: '🔍', label: 'Lost & Found' },
            { id: 'student-notices', icon: '📋', label: 'Notices' },
          ]
        }
      ],
      warden: [
        {
          section: 'Main', items: [
            { id: 'warden-dashboard', icon: '📊', label: 'Dashboard' },
            { id: 'warden-applications', icon: '📝', label: 'Applications' },
            { id: 'warden-rooms', icon: '🏠', label: 'Rooms' },
            { id: 'warden-shifts', icon: '🔄', label: 'Shift Requests' },
          ]
        },
        {
          section: 'Management', items: [
            { id: 'warden-complaints', icon: '📢', label: 'Complaints' },
            { id: 'warden-lostfound', icon: '🔍', label: 'Lost & Found' },
            { id: 'warden-notices', icon: '📋', label: 'Notices' },
          ]
        }
      ],
      admin: [
        {
          section: 'Main', items: [
            { id: 'admin-dashboard', icon: '📊', label: 'Dashboard' },
            { id: 'admin-users', icon: '👥', label: 'Users' },
            { id: 'admin-hostels', icon: '🏢', label: 'Hostels' },
            { id: 'admin-rooms', icon: '🏠', label: 'Rooms' },
          ]
        },
        {
          section: 'Management', items: [
            { id: 'admin-applications', icon: '📝', label: 'Applications' },
            { id: 'admin-payments', icon: '💰', label: 'Payments' },
            { id: 'admin-complaints', icon: '📢', label: 'Complaints' },
            { id: 'admin-lostfound', icon: '🔍', label: 'Lost & Found' },
            { id: 'admin-notices', icon: '📋', label: 'Notices' },
            { id: 'admin-reports', icon: '📈', label: 'Reports' },
          ]
        }
      ]
    };

    return (items[role] || []).map(section => `
      <div class="nav-section">
        <div class="nav-section-title">${section.section}</div>
        ${section.items.map(item => `
          <div class="nav-item" data-page="${item.id}" onclick="App.navigate('${item.id}')">
            <span class="icon">${item.icon}</span>
            <span>${item.label}</span>
          </div>
        `).join('')}
      </div>
    `).join('');
  },

  toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebar-overlay').classList.toggle('show');
  },

  navigate(pageId) {
    this.currentPage = pageId;
    // Update active nav
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === pageId);
    });
    // Close mobile sidebar
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-overlay')?.classList.remove('show');

    // Update page title
    const titleMap = {
      'student-dashboard': 'Dashboard', 'student-apply': 'Apply for Hostel', 'student-room': 'My Room',
      'student-shift': 'Room Shifting', 'student-fees': 'Fee Payment', 'student-complaints': 'Complaints',
      'student-lostfound': 'Lost & Found', 'student-notices': 'Notices',
      'warden-dashboard': 'Dashboard', 'warden-applications': 'Applications', 'warden-rooms': 'Room Management',
      'warden-shifts': 'Shift Requests', 'warden-complaints': 'Complaints', 'warden-lostfound': 'Lost & Found',
      'warden-notices': 'Notices',
      'admin-dashboard': 'Dashboard', 'admin-users': 'User Management', 'admin-hostels': 'Hostel Management',
      'admin-rooms': 'Room Management', 'admin-applications': 'Applications', 'admin-payments': 'Payments',
      'admin-complaints': 'Complaints', 'admin-lostfound': 'Lost & Found', 'admin-notices': 'Notices',
      'admin-reports': 'Reports & Analytics'
    };
    const titleEl = document.getElementById('page-title');
    if (titleEl) titleEl.textContent = titleMap[pageId] || 'Dashboard';

    // Show loading
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="page-loading"><div class="spinner"></div></div>';

    // Route to handler
    const [role, page] = pageId.split('-');
    try {
      if (role === 'student') StudentModule.render(page);
      else if (role === 'warden') WardenModule.render(page);
      else if (role === 'admin') AdminModule.render(page);
    } catch (err) {
      content.innerHTML = `<div class="empty-state"><div class="icon">⚠️</div><h3>Error loading page</h3><p>${err.message}</p></div>`;
    }
  },

  // ============ UTILITY ============
  formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  },

  formatCurrency(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  },

  badge(value) {
    return `<span class="badge badge-${(value || '').replace(/\s/g, '_')}">${value || 'N/A'}</span>`;
  },

  showModal(title, bodyHtml, footerHtml = '') {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>${title}</h3>
          <button class="modal-close" onclick="App.closeModal()">✕</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>`;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) App.closeModal(); });
    document.body.appendChild(overlay);
  },

  closeModal() {
    const m = document.getElementById('modal-overlay');
    if (m) m.remove();
  }
};

// Start the app
document.addEventListener('DOMContentLoaded', () => App.init());
