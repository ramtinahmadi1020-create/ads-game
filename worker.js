// ============================================================================
// worker.js  —  "Watch Ads & Earn"  (single Cloudflare Worker: API + D1 + SPA)
// ----------------------------------------------------------------------------
// This ONE Worker serves both the JSON API (/api/*) and the built React app
// (every other route, via the ASSETS Static Assets binding with SPA fallback).
// Frontend and backend share one origin, so there are no CORS issues and the
// OAuth redirect_uri is simply <worker-origin>/api/auth/callback.
//
// Bindings / env (set in wrangler.toml + dashboard secrets):
//   GOOGLE_CLIENT_ID        — Google OAuth 2.0 client id          (var)
//   GOOGLE_CLIENT_SECRET    — Google OAuth 2.0 client secret      (secret)
//   JWT_SECRET              — HMAC secret for session JWTs         (secret)
//   ADMIN_PASSWORD          — admin panel password (default "ram90tin") (secret)
//   DB                      — D1 binding                            (binding)
//   ASSETS                  — Static Assets binding → ./frontend/dist (binding)
//
// Deploy:  npm run deploy   (builds frontend, then `wrangler deploy`)
// ============================================================================

const REWARD_PER_VIEW = 50;          // Tomans credited per fully-watched ad
const MIN_WITHDRAWAL   = 50000;      // Tomans — minimum withdrawal amount
const CREDIT_COOLDOWN_MS = 30_000;   // min gap between two /api/credit calls / user
const CREDIT_DAILY_CAP   = 100;      // max rewarded views / user / calendar day
const JWT_TTL_SEC        = 7 * 24 * 3600;

const DEFAULT_ADMIN_PASSWORD = 'ram90tin';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function corsHeaders(env) {
  const origin = env.FRONTEND_URL || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Password',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function json(data, status = 200, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(env ? corsHeaders(env) : {}) },
  });
}

function redirect(url, env) {
  return new Response(null, {
    status: 302,
    headers: { Location: url, ...(env ? corsHeaders(env) : {}) },
  });
}

function b64urlEncode(bytes) {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  const bin = atob(str);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function strToBytes(s) {
  return new TextEncoder().encode(s);
}

function bytesToStr(b) {
  return new TextDecoder().decode(b);
}

// ---- JWT (HS256, Web Crypto) ----------------------------------------------

async function signJWT(payload, secret) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const data =
    b64urlEncode(strToBytes(JSON.stringify(header))) + '.' +
    b64urlEncode(strToBytes(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    'raw', strToBytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, strToBytes(data)));
  return data + '.' + b64urlEncode(sig);
}

async function verifyJWT(token, secret) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  const key = await crypto.subtle.importKey(
    'raw', strToBytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
  );
  const ok = await crypto.subtle.verify('HMAC', key, b64urlDecode(s), strToBytes(`${h}.${p}`));
  if (!ok) return null;
  let payload;
  try { payload = JSON.parse(bytesToStr(b64urlDecode(p))); } catch { return null; }
  if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) return null;
  return payload;
}

// ---- Auth middleware -------------------------------------------------------

async function getUserFromRequest(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const m = auth.match(/^Bearer (.+)$/);
  if (!m) return null;
  const payload = await verifyJWT(m[1], env.JWT_SECRET);
  if (!payload || !payload.uid) return null;
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(payload.uid).first();
  return row;
}

// ---- Google OAuth ----------------------------------------------------------

async function exchangeCodeForTokens(code, env, origin) {
  const redirectUri = `${origin}/api/auth/callback`;
  const body = new URLSearchParams({
    code,
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`token exchange failed: ${res.status} ${t}`);
  }
  return res.json();
}

function decodeIdToken(idToken) {
  // id_token is a signed JWT from Google. We obtained it over a trusted
  // server-to-server exchange, so decoding (without signature verification)
  // is acceptable for this demo. For production, verify against Google JWKS.
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('bad id_token');
  return JSON.parse(bytesToStr(b64urlDecode(parts[1])));
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

async function handleGoogleAuth(request, env) {
  const origin = new URL(request.url).origin;
  const state = crypto.randomUUID();
  const redirectUri = `${origin}/api/auth/callback`;
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, env);
}

async function handleCallback(request, env) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');

  if (error) return redirect(`/?login_error=${encodeURIComponent(error)}`, env);
  if (!code) return redirect(`/?login_error=no_code`, env);

  let tokens;
  try {
    tokens = await exchangeCodeForTokens(code, env, new URL(request.url).origin);
  } catch (e) {
    return redirect(`/?login_error=${encodeURIComponent('token_exchange')}`, env);
  }

  let guser;
  try {
    guser = decodeIdToken(tokens.id_token);
  } catch {
    return redirect(`/?login_error=bad_id_token`, env);
  }

  const email = guser.email;
  if (!email) return redirect(`/?login_error=no_email`, env);

  // Find or create user
  let user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  if (!user) {
    const res = await env.DB.prepare(
      'INSERT INTO users (email, full_name, balance) VALUES (?, ?, 0)'
    ).bind(email, guser.name || null).run();
    user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(res.meta.last_row_id).first();
  }

  const token = await signJWT(
    { uid: user.id, email: user.email, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + JWT_TTL_SEC },
    env.JWT_SECRET
  );

  const needsProfile = !user.username;
  const dest = needsProfile ? `/complete-profile` : `/home`;
  return redirect(`${dest}?token=${token}`, env);
}

async function handleGetUser(request, env) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, env);

  const withdrawals = await env.DB.prepare(
    'SELECT id, amount, card_number, status, created_at FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC'
  ).bind(user.id).all();

  return json({
    id: user.id,
    email: user.email,
    username: user.username,
    full_name: user.full_name,
    balance: user.balance,
    created_at: user.created_at,
    withdrawals: withdrawals.results || [],
  }, 200, env);
}

async function handleSetProfile(request, env) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, env);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_body' }, 400, env); }

  const username = (body.username || '').toString().trim();
  const fullName = (body.full_name || '').toString().trim();

  if (!username || username.length < 3) return json({ error: 'username_too_short' }, 400, env);
  if (username.length > 32) return json({ error: 'username_too_long' }, 400, env);
  if (!/^[a-zA-Z0-9_.-]+$/.test(username)) return json({ error: 'username_invalid' }, 400, env);

  // Ensure unique username
  const taken = await env.DB.prepare('SELECT id FROM users WHERE username = ? AND id != ?').bind(username, user.id).first();
  if (taken) return json({ error: 'username_taken' }, 409, env);

  await env.DB.prepare('UPDATE users SET username = ?, full_name = ? WHERE id = ?')
    .bind(username, fullName || null, user.id).run();

  const fresh = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
  return json({
    id: fresh.id, email: fresh.email, username: fresh.username,
    full_name: fresh.full_name, balance: fresh.balance, created_at: fresh.created_at,
  }, 200, env);
}

// Server-side validated reward. The client calls this only after Tapsell's
// onRewarded fires; the server still enforces a cooldown + daily cap so a
// tampered client cannot mint unlimited credit.
async function handleCredit(request, env) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, env);
  if (!user.username) return json({ error: 'profile_incomplete' }, 400, env);

  const now = Date.now();
  const last = await env.DB.prepare(
    'SELECT created_at FROM credit_log WHERE user_id = ? ORDER BY created_at DESC LIMIT 1'
  ).bind(user.id).first();

  if (last) {
    const lastTs = Date.parse(last.created_at.replace(' ', 'T') + 'Z');
    if (now - lastTs < CREDIT_COOLDOWN_MS) {
      return json({ error: 'cooldown', retry_in: CREDIT_COOLDOWN_MS - (now - lastTs) }, 429, env);
    }
  }

  // Daily cap based on UTC day boundary
  const today = new Date().toISOString().slice(0, 10);
  const dayCount = await env.DB.prepare(
    `SELECT COUNT(*) AS c FROM credit_log WHERE user_id = ? AND created_at >= ?`
  ).bind(user.id, today + ' 00:00:00').first();
  if (dayCount && dayCount.c >= CREDIT_DAILY_CAP) {
    return json({ error: 'daily_cap', cap: CREDIT_DAILY_CAP }, 429, env);
  }

  // Atomic: increment balance + log credit
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').bind(REWARD_PER_VIEW, user.id),
    env.DB.prepare('INSERT INTO credit_log (user_id, amount) VALUES (?, ?)').bind(user.id, REWARD_PER_VIEW),
  ]);

  const fresh = await env.DB.prepare('SELECT balance FROM users WHERE id = ?').bind(user.id).first();
  return json({ credited: REWARD_PER_VIEW, balance: fresh.balance }, 200, env);
}

async function handleWithdraw(request, env) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, env);
  if (!user.username) return json({ error: 'profile_incomplete' }, 400, env);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_body' }, 400, env); }

  const amount = Math.floor(Number(body.amount));
  const cardNumber = (body.card_number || '').toString().replace(/\s+/g, '');

  if (!Number.isFinite(amount) || amount < MIN_WITHDRAWAL) {
    return json({ error: 'min_amount', min: MIN_WITHDRAWAL }, 400, env);
  }
  if (!/^\d{16}$/.test(cardNumber)) {
    return json({ error: 'bad_card' }, 400, env);
  }
  if (amount > user.balance) {
    return json({ error: 'insufficient', balance: user.balance }, 400, env);
  }

  // Deduct + create pending request atomically
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET balance = balance - ? WHERE id = ?').bind(amount, user.id),
    env.DB.prepare(
      'INSERT INTO withdrawals (user_id, amount, card_number, status) VALUES (?, ?, ?, ?)'
    ).bind(user.id, amount, cardNumber, 'pending'),
  ]);

  const fresh = await env.DB.prepare('SELECT balance FROM users WHERE id = ?').bind(user.id).first();
  return json({ ok: true, balance: fresh.balance }, 200, env);
}

function adminOk(request, env) {
  const pw = request.headers.get('X-Admin-Password') || '';
  return pw === (env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD);
}

async function handleAdminList(request, env) {
  if (!adminOk(request, env)) return json({ error: 'forbidden' }, 403, env);
  const rows = await env.DB.prepare(
    `SELECT w.id, w.user_id, w.amount, w.card_number, w.status, w.created_at,
            u.email, u.username, u.full_name
       FROM withdrawals w
       JOIN users u ON u.id = w.user_id
       ORDER BY w.created_at DESC`
  ).all();
  return json({ withdrawals: rows.results || [] }, 200, env);
}

async function handleAdminApprove(request, env, id) {
  if (!adminOk(request, env)) return json({ error: 'forbidden' }, 403, env);
  const w = await env.DB.prepare('SELECT * FROM withdrawals WHERE id = ?').bind(id).first();
  if (!w) return json({ error: 'not_found' }, 404, env);
  if (w.status !== 'pending') return json({ error: 'not_pending' }, 400, env);
  await env.DB.prepare("UPDATE withdrawals SET status = 'completed' WHERE id = ?").bind(id).run();
  return json({ ok: true }, 200, env);
}

async function handleAdminReject(request, env, id) {
  if (!adminOk(request, env)) return json({ error: 'forbidden' }, 403, env);
  const w = await env.DB.prepare('SELECT * FROM withdrawals WHERE id = ?').bind(id).first();
  if (!w) return json({ error: 'not_found' }, 404, env);
  if (w.status !== 'pending') return json({ error: 'not_pending' }, 400, env);
  // Refund + mark failed atomically
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').bind(w.amount, w.user_id),
    env.DB.prepare("UPDATE withdrawals SET status = 'failed' WHERE id = ?").bind(id),
  ]);
  return json({ ok: true, refunded: w.amount }, 200, env);
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    try {
      if (path === '/api/auth/google' && method === 'GET')
        return await handleGoogleAuth(request, env);

      if (path === '/api/auth/callback' && method === 'GET')
        return await handleCallback(request, env);

      if (path === '/api/user' && method === 'GET')
        return await handleGetUser(request, env);

      if (path === '/api/user/profile' && method === 'POST')
        return await handleSetProfile(request, env);

      if (path === '/api/credit' && method === 'POST')
        return await handleCredit(request, env);

      if (path === '/api/withdraw' && method === 'POST')
        return await handleWithdraw(request, env);

      if (path === '/api/admin/withdrawals' && method === 'GET')
        return await handleAdminList(request, env);

      let m;
      if ((m = path.match(/^\/api\/admin\/withdrawals\/(\d+)\/approve$/)) && method === 'POST')
        return await handleAdminApprove(request, env, Number(m[1]));

      if ((m = path.match(/^\/api\/admin\/withdrawals\/(\d+)\/reject$/)) && method === 'POST')
        return await handleAdminReject(request, env, Number(m[1]));

      if (path === '/api/health' && method === 'GET')
        return json({ ok: true, t: Date.now() }, 200, env);

      // Non-API routes → serve the built React app (Workers Static Assets,
      // single-page-application fallback configured in wrangler.toml).
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return json({ error: 'not_found', path }, 404, env);
    } catch (e) {
      return json({ error: 'server_error', message: e.message }, 500, env);
    }
  },
};
