// Thin fetch wrapper. JWT is kept in localStorage; every request carries it
// as a Bearer header. A 401 clears the session and redirects to /login.
const BASE = import.meta.env.VITE_API_BASE_URL || '';

export function getToken() {
  return localStorage.getItem('pvo_token');
}

export function setSession(token, user) {
  localStorage.setItem('pvo_token', token);
  localStorage.setItem('pvo_user', JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem('pvo_token');
  localStorage.removeItem('pvo_user');
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('pvo_user'));
  } catch {
    return null;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON response */
  }

  if (res.status === 401 && !path.startsWith('/api/auth/login')) {
    clearSession();
    window.location.href = '/login';
    throw new Error('Session expired');
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}
