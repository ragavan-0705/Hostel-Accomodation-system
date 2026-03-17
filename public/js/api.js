// ============ API HELPER ============
const API_BASE = '/api';

const api = {
    getToken() {
        return localStorage.getItem('token');
    },

    getUser() {
        const user = localStorage.getItem('user');
        return user ? JSON.parse(user) : null;
    },

    headers(isFormData = false) {
        const h = {};
        if (!isFormData) h['Content-Type'] = 'application/json';
        const token = this.getToken();
        if (token) h['Authorization'] = `Bearer ${token}`;
        return h;
    },

    async request(method, endpoint, data = null, isFormData = false) {
        const opts = {
            method,
            headers: this.headers(isFormData),
        };
        if (data) {
            opts.body = isFormData ? data : JSON.stringify(data);
        }
        const res = await fetch(API_BASE + endpoint, opts);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Request failed');
        return json;
    },

    get(endpoint) { return this.request('GET', endpoint); },
    post(endpoint, data, isFormData = false) { return this.request('POST', endpoint, data, isFormData); },
    put(endpoint, data) { return this.request('PUT', endpoint, data); },
    delete(endpoint) { return this.request('DELETE', endpoint); },
};
