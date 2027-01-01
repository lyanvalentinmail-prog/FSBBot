// FSBBot - API Client
const API_BASE = '/api';

const api = {
  // ========== AUTH ==========
  async register(data) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Error en registro');
    return json;
  },

  async login(login, password) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login, password })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Error en login');
    return json;
  },

  async logout() {
    const res = await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: this.authHeaders()
    });
    if (!res.ok) throw new Error('Error al cerrar sesión');
    localStorage.removeItem('fsbbot_token');
    return true;
  },

  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: this.authHeaders()
    });
    if (res.status === 401) {
      localStorage.removeItem('fsbbot_token');
      throw new Error('Sesión expirada');
    }
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async updateProfile(data) {
    const res = await fetch(`${API_BASE}/auth/me`, {
      method: 'PATCH',
      headers: this.authHeaders(),
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  // ========== STATS ==========
  async getStats() {
    const res = await fetch(`${API_BASE}/stats`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async getTopCommands(limit = 10) {
    const res = await fetch(`${API_BASE}/stats/top-commands?limit=${limit}`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  // ========== COMMANDS ==========
  async getCommands(category = null) {
    const url = category
      ? `${API_BASE}/commands?category=${category}`
      : `${API_BASE}/commands`;
    const res = await fetch(url);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async getCommandCategories() {
    const res = await fetch(`${API_BASE}/commands/categories`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  // ========== BOTS ==========
  async getPublicBots() {
    const res = await fetch(`${API_BASE}/bots`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async getMyBots() {
    const res = await fetch(`${API_BASE}/bots/mine`, {
      headers: this.authHeaders()
    });
    if (res.status === 401) throw new Error('No autenticado');
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async createBot(data) {
    const res = await fetch(`${API_BASE}/bots`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async updateBot(id, data) {
    const res = await fetch(`${API_BASE}/bots/${id}`, {
      method: 'PATCH',
      headers: this.authHeaders(),
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async deleteBot(id) {
    const res = await fetch(`${API_BASE}/bots/${id}`, {
      method: 'DELETE',
      headers: this.authHeaders()
    });
    if (!res.ok) {
      const json = await res.json();
      throw new Error(json.error);
    }
    return true;
  },

  async logCommand(botId, commandName, userPhone = null, groupId = null) {
    const res = await fetch(`${API_BASE}/bots/${botId}/log-command`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify({
        command_name: commandName,
        user_phone: userPhone,
        group_id: groupId
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  // ========== GROUPS ==========
  async getGroups() {
    const res = await fetch(`${API_BASE}/groups`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async getGroupByCode(code) {
    const res = await fetch(`${API_BASE}/groups/${code}`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async createGroup(data) {
    const res = await fetch(`${API_BASE}/groups`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async updateGroup(id, data) {
    const res = await fetch(`${API_BASE}/groups/${id}`, {
      method: 'PATCH',
      headers: this.authHeaders(),
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    return json;
  },

  async deleteGroup(id) {
    const res = await fetch(`${API_BASE}/groups/${id}`, {
      method: 'DELETE',
      headers: this.authHeaders()
    });
    if (!res.ok) {
      const json = await res.json();
      throw new Error(json.error);
    }
    return true;
  },

  // ========== HELPERS ==========
  getToken() {
    return localStorage.getItem('fsbbot_token');
  },

  setToken(token) {
    localStorage.setItem('fsbbot_token', token);
  },

  isAuthenticated() {
    return !!this.getToken();
  },

  authHeaders() {
    const token = this.getToken();
    return token
      ? { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
      : { 'Content-Type': 'application/json' };
  }
};

// Exportar global
window.api = api;
