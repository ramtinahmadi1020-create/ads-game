// src/auth.js — token storage + post-OAuth capture

const TOKEN_KEY = 'wae_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// After the Worker redirect, the JWT arrives as ?token=... in the URL.
// Capture it, clean the URL, return true if a token was found.
export function captureTokenFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  if (token) {
    setToken(token);
    params.delete('token');
    const q = params.toString();
    const clean = window.location.pathname + (q ? `?${q}` : '') + window.location.hash;
    window.history.replaceState({}, '', clean);
    return true;
  }
  return false;
}

export function getLoginError() {
  const e = new URLSearchParams(window.location.search).get('login_error');
  if (e) {
    const p = new URLSearchParams(window.location.search);
    p.delete('login_error');
    const q = p.toString();
    window.history.replaceState({}, '', window.location.pathname + (q ? `?${q}` : ''));
  }
  return e;
}
