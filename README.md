# Watch Ads & Earn

> Users watch rewarded video ads via the **Tapsell Web SDK**; 50% of the ad
> revenue is credited to a demo wallet; users can withdraw once their balance
> reaches **50,000 Tomans**.
>
> **Stack:** one Cloudflare **Worker** (API + D1 + static React app) • React
> (Vite) + Tailwind + IconScout • Google OAuth 2.0 • Vazirmatn (Persian) •
> palette black `#0F172A` / blue `#2563EB`.

## 🚀 One-click deploy to Cloudflare

The whole app (frontend + backend + D1 database) is a **single Worker** that
also serves the built React app via Workers Static Assets — so it deploys in
one click.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/ramtinahmadi1020-create/ads-game)

> Replace `USERNAME/REPOSITORY` above with your GitHub repo path, then click.

When you click the button, Cloudflare will:

1. Fork/clone the repo into your GitHub account.
2. Ask you to **create a D1 database** (named `watch_ads_earn`) — accept it;
   the binding is already wired in `wrangler.toml`.
3. Run `npm run deploy` → installs frontend deps, builds the React app, and
   deploys the Worker (serving both `/api/*` and the SPA).

After it finishes, copy your Worker URL (e.g.
`https://watch-ads-earn.<your-subdomain>.workers.dev`) and do the **one-time
post-deploy setup** below — the deploy button cannot set OAuth secrets for you.

### One-time post-deploy setup (required)

**A. Create Google OAuth credentials**

1. Go to [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth client ID** (type: *Web application*).
3. Under **Authorized redirect URIs**, add:
   `https://<your-worker-url>/api/auth/callback`
   (and for local dev: `http://localhost:8787/api/auth/callback`).
4. Note the **Client ID** and **Client secret**.

**B. Set the Worker secrets + Google Client ID**

In the Cloudflare dashboard → your Worker → **Settings → Variables and
Secrets**, add (or use `npx wrangler secret put ...`):

| Name | Value | Type |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | your Google OAuth client id | Text (var) |
| `GOOGLE_CLIENT_SECRET` | your Google OAuth client secret | Secret |
| `JWT_SECRET` | a long random string (e.g. `openssl rand -hex 32`) | Secret |
| `ADMIN_PASSWORD` | `ram90tin` (or your own) | Secret |

> `GOOGLE_CLIENT_ID` can also be set in `wrangler.toml` `[vars]` before deploy.

**C. Apply the D1 schema** (creates the tables):

```bash
npx wrangler d1 execute watch_ads_earn --remote --command "$(cat schema.sql)"
```
…or from the dashboard → D1 → `watch_ads_earn` → **Console**, paste the
contents of `schema.sql` and run.

**D. (Optional) Tapsell live ads** — set these as the Worker's `[vars]` (or
rebuild the frontend with them in `frontend/.env`):

| Var | Meaning |
| --- | --- |
| `VITE_TAPSELL_DOMAIN` | Mediaad publisher domain for the loader URL |
| `VITE_TAPSELL_ZONE_ID` | rewarded video zone id |
| `VITE_TAPSELL_SIMULATE` | `1` = simulate (default, no live ads), `0` = real |

Open your Worker URL — you should see the landing page with **ورود با Google**.

---

## If the button doesn't run the build for you

Some Deploy-button flows skip the frontend build step. If the deployed site is
blank or the assets are missing, redeploy from a terminal instead (this always
works):

```bash
git clone https://github.com/USERNAME/REPOSITORY.git
cd REPOSITORY
npm install            # installs wrangler at the root
npm run deploy         # builds frontend + deploys the Worker
npx wrangler d1 execute watch_ads_earn --remote --file=./schema.sql
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put JWT_SECRET
npx wrangler secret put ADMIN_PASSWORD
```

Then set `GOOGLE_CLIENT_ID` in `wrangler.toml` `[vars]` and redeploy.

---

## Local development

```bash
# backend secrets for local dev
cp .dev.vars.example .dev.vars        # fill in GOOGLE_* / JWT_SECRET / ADMIN_PASSWORD

# create + init local D1
npx wrangler d1 create watch_ads_earn
npx wrangler d1 execute watch_ads_earn --local --file=./schema.sql

npm run dev                           # builds frontend, then `wrangler dev` at :8787
```

Add `http://localhost:8787/api/auth/callback` to Google Console redirect URIs.
Open `http://localhost:8787`.

---

## Repository layout

```
watch-ads-earn/
├── worker.js              # ONE Worker: /api/* + serves ./frontend/dist (SPA)
├── schema.sql             # D1 schema (users, withdrawals, credit_log)
├── wrangler.toml          # Worker + D1 + Static Assets config
├── package.json           # build / dev / deploy scripts
├── .dev.vars.example      # local secrets template → .dev.vars
└── frontend/              # React (Vite) app, built into ./frontend/dist
    ├── index.html         # RTL, Vazirmatn, Tapsell loader snippet
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── .env.example
    ├── public/_redirects  # (kept for a split Pages deploy if ever needed)
    └── src/
        ├── main.jsx
        ├── App.jsx         # router + user context + auth gate
        ├── index.css       # Tailwind + brand components
        ├── api.js          # Worker API client (relative URLs)
        ├── auth.js         # JWT storage + post-OAuth token capture
        ├── tapsell.js      # Tapsell wrapper (onRewarded contract)
        └── components/
            ├── Layout.jsx          # balance (top-left) / profile (top-right) / Withdraw (bottom-left)
            ├── Landing.jsx         # Sign in with Google
            ├── CompleteProfile.jsx # set username + full name
            ├── Home.jsx            # "Watch Video Ad" button + balance
            ├── WithdrawModal.jsx   # amount / card / terms form
            ├── Profile.jsx         # user info + withdrawal history
            ├── Terms.jsx           # static terms page
            ├── AdminLogin.jsx      # password gate (ram90tin)
            └── AdminPanel.jsx      # list / approve / reject withdrawals
```

---

## Reward & security rules

- Each fully-watched rewarded video credits **`REWARD_PER_VIEW = 50`** Tomans.
- **The wallet is credited ONLY when the Tapsell `onRewarded` callback fires**
  (video watched to completion) — see `frontend/src/Home.jsx`.
- The credit is then validated server-side in `POST /api/credit` (30s cooldown +
  100 views/day per user), so a spoofed client cannot mint unlimited credit.
- Minimum withdrawal: **50,000 Tomans** (`MIN_WITHDRAWAL` in `worker.js`).
- Admin password default: `ram90tin` — change it via the `ADMIN_PASSWORD` secret.

## API endpoints

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/auth/google` | — | Redirect to Google consent |
| GET | `/api/auth/callback` | — | Exchange code → JWT, redirect to SPA |
| GET | `/api/user` | JWT | Balance + withdrawal history |
| POST | `/api/user/profile` | JWT | Set username + full name (new users) |
| POST | `/api/credit` | JWT | Add reward after `onRewarded` (server-validated) |
| POST | `/api/withdraw` | JWT | Create pending withdrawal, deduct balance |
| GET | `/api/admin/withdrawals` | `X-Admin-Password` | List all withdrawals + user details |
| POST | `/api/admin/withdrawals/:id/approve` | `X-Admin-Password` | Mark completed |
| POST | `/api/admin/withdrawals/:id/reject` | `X-Admin-Password` | Refund + mark failed |
| GET | `/api/health` | — | Liveness probe |

## Tapsell Web SDK — important note

Tapsell's **public Web SDK** (Mediaad loader, `https://s1.mediaad.org/serve/<domain>/loader.js`)
is a slot/widget loader; it has **no documented programmatic rewarded-video API
with an `onRewarded` callback on the web** (that callback model is from
Tapsell's *mobile* SDKs). See `https://developer.tapsell.ir/fa/docs/web-sdk/`.

To honour the spec's `onRewarded` contract on the web, `frontend/src/tapsell.js`:
loads the real Tapsell loader when `VITE_TAPSELL_DOMAIN` is set, builds a
rewarded-video experience on top that fires `onRewarded` only after a completed
view, and ships a clearly-labeled **simulation mode**
(`VITE_TAPSELL_SIMULATE=1`, the default) so the demo runs end-to-end without
live inventory. Security never depends on the client: `POST /api/credit` enforces
the cooldown + daily cap server-side. When Tapsell ships a documented web
rewarded-video API, swap only `realRewarded()` in `tapsell.js`.
