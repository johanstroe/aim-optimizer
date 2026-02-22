// Local API client - direct fetch calls to the Express server
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

function getAuthToken() {
  return localStorage.getItem('auth_token');
}

function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('auth_token', token);
  } else {
    localStorage.removeItem('auth_token');
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export interface User {
  id: string;
  email: string;
}

export const api = {
  // Auth
  async signUp(email: string, password: string) {
    try {
      const data = await request<{ user: User; token: string }>('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (data.token) setAuthToken(data.token);
      return { data: { user: data.user }, error: null };
    } catch (err: any) {
      return { data: { user: null }, error: { message: err.message } };
    }
  },

  async signIn(email: string, password: string) {
    try {
      const data = await request<{ user: User; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (data.token) setAuthToken(data.token);
      return { data: { user: data.user, session: { access_token: data.token, user: data.user } }, error: null };
    } catch (err: any) {
      return { data: { user: null, session: null }, error: { message: err.message } };
    }
  },

  async signOut() {
    setAuthToken(null);
    return { error: null };
  },

  async getSession(): Promise<{ user: User | null }> {
    const token = getAuthToken();
    if (!token) return { user: null };
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return { user: { id: payload.userId, email: '' } };
    } catch {
      setAuthToken(null);
      return { user: null };
    }
  },

  // Profile
  async getProfile() {
    return request<{ dpi: number; current_sensitivity: number; username?: string }>('/profile');
  },

  async updateProfile(data: Partial<{ dpi: number; current_sensitivity: number; username: string; stats_profile_url: string }>) {
    return request<any>('/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Matches
  async getMatches() {
    return request<any[]>('/matches');
  },

  async addMatch(data: {
    user_id: string;
    sensitivity: number;
    dpi: number;
    hs_percentage: number;
    accuracy: number;
    spray_control: number;
    avg_reaction_ms: number;
    rating: number;
    performance_score: number;
    map?: string;
    game?: string;
  }) {
    return request<any>('/matches', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async addMatches(rows: any[]) {
    for (const row of rows) {
      await this.addMatch(row);
    }
  },

  async deleteMatch(id: string) {
    return request<void>(`/matches/${id}`, { method: 'DELETE' });
  },

  async deleteAllMatches() {
    return request<void>('/matches', { method: 'DELETE' });
  },

  async leetifySync(steamId: string) {
    return request<{ synced: number; steamId: string }>('/leetify-sync', {
      method: 'POST',
      body: JSON.stringify({ steamId }),
    });
  },
};

