// src/api.js — thin client for the Worker API.
import { getToken } from './auth.js';

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function request(path, { method = 'GET', body, adminPassword, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const t = getToken();
    if (t) headers['Authorization'] = `Bearer ${t}`;
  }
  if (adminPassword) headers['X-Admin-Password'] = adminPassword;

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

  if (res.status === 401) {
    // session expired
    localStorage.removeItem('wae_token');
  }
  return { ok: res.ok, status: res.status, data };
}

export const api = {
  BASE,
  googleLoginUrl: () => `${BASE}/api/auth/google`,
  getUser: () => request('/api/user'),
  setProfile: (username, fullName) =>
    request('/api/user/profile', { method: 'POST', body: { username, full_name: fullName } }),
  credit: () => request('/api/credit', { method: 'POST' }),
  withdraw: (amount, cardNumber) =>
    request('/api/withdraw', { method: 'POST', body: { amount, card_number: cardNumber } }),
  adminList: (pw) => request('/api/admin/withdrawals', { adminPassword: pw, auth: false }),
  adminApprove: (pw, id) =>
    request(`/api/admin/withdrawals/${id}/approve`, { method: 'POST', adminPassword: pw, auth: false }),
  adminReject: (pw, id) =>
    request(`/api/admin/withdrawals/${id}/reject`, { method: 'POST', adminPassword: pw, auth: false }),
};
