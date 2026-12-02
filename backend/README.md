# Support Group APP backend

The backend is a same-origin Express service with SQLite persistence, server-side VIN/phone uniqueness, password hashing, opaque cookie sessions, CSRF checks, role-based authorization, request throttling, and validated group-logo uploads. It is a runnable integration baseline, not a production security or legal certification.

## Requirements and setup

- Node.js 22.13 or newer (the server uses Node's built-in `node:sqlite`).
- Copy `.env.example` to `.env`; set a long, unique `ADMIN_PASSWORD` and an admin username. Never commit `.env`.
- `ADMIN_EMAIL` is optional and is used for administrator password recovery.
- Install packages and launch from this directory:

```powershell
cd backend
Copy-Item .env.example .env
npm.cmd install
npm.cmd start
```

Open `http://127.0.0.1:3000/`. Admin dashboard URL: `http://127.0.0.1:3000/admin.html` (canonical page: `/pages/admin.html`). Sign in using the configured admin credentials. `npm.cmd run dev` enables Node watch mode.

The database is created at `backend/data/support-group.sqlite`; uploads are stored in `backend/uploads`. Both paths can be changed through `.env`. Back up and protect both directories.

## Login and password recovery

The login form's “Remember me” option keeps the server-side session for up to `REMEMBER_SESSION_DAYS` (14 by default); without it, the browser session cookie is backed by an eight-hour server expiry. No member/profile data is stored in browser local storage. Leader recovery email and `ADMIN_EMAIL` are optional account fields. To send recovery links, configure `RESEND_API_KEY`, `EMAIL_FROM` with a verified sender, and `PUBLIC_BASE_URL` as the public app URL. Reset tokens are random, hashed at rest, one-use, and expire after 30 minutes; a successful reset revokes that account's sessions. Password recovery does not use a VIN. If an account has no usable recovery email, an administrator must verify identity and handle recovery through an approved process.

## Configure official content

- Replace `seed/hierarchy.json` with the supplied authoritative hierarchy, preserving `{ "authoritative": true, "districts": [...] }`. Each district includes `lgas`; each LGA includes `code`, `name`, and `wards`; each ward includes `code`, `name`, and `pollingUnits`; each polling unit includes `code` and `name`.
- To import a replacement hierarchy, stop the server, delete only the local database file, then restart. This recreates empty application tables and imports the current hierarchy. Do not remove a live database without a verified backup and approved migration.
- The APC and Kwara State images supplied for this project are in the website `assets/` directory and configured in `js/site-config.js`. Confirm the artwork is officially approved before public launch.
- The supplied hierarchy is still non-authoritative; no polling units or made-up member records are seeded.

## Admin account and session security

At startup the configured admin account is created if absent. Rotate `ADMIN_PASSWORD` using the organization's credential-management procedure; never use the example value. Leader accounts are created on group onboarding and can sign in only after their group is approved. Passwords are stored with scrypt; sessions use an opaque, HTTP-only `SameSite=Lax` cookie with a server-side hash and expiry. Non-GET API requests require the CSRF double-submit token. Set `NODE_ENV=production` behind HTTPS so cookies use `Secure`.

The app's admin and leader HTML pages are static shells. All sensitive data and every mutation are enforced at API routes; hiding a page or changing browser storage is not an authorization control. Use HTTPS, a restrictive firewall, managed secrets, backups, audit/monitoring, least-privilege database/file permissions, and a reviewed privacy/retention policy before production use.

This SQLite version is a local/testing baseline, not a horizontally scaled or serverless database setup. Before a high-traffic launch, migrate to managed PostgreSQL, move uploads to durable object storage, and replace the process-local rate limiter with a shared store. Keep the API on a persistent Node.js service unless it is deliberately ported to a serverless/edge runtime.

## API summary

- `GET /api/health`, `GET /api/hierarchy`, `GET /api/groups`, `GET /api/adverts`
- `POST /api/groups/onboard` (multipart form, optional `logo`)
- `POST /api/members/register`; `GET /api/members/lookup?memberId=...`
- `GET /api/auth/csrf`, `GET /api/auth/me`, `POST /api/auth/login`, `POST /api/auth/logout`
- `POST /api/auth/password/forgot`, `POST /api/auth/password/reset`
- `GET /api/leader/dashboard`, `POST /api/leader/members`
- `GET /api/admin/overview`, `GET /api/admin/members/export`
- `POST /api/admin/groups`, `PATCH /api/admin/groups/:id/status`
- `GET /api/admin/adverts`, `POST /api/adverts`, `PATCH /api/adverts/:id`

The frontend is served by this same-origin server. If using VS Code Live Server on port 5500 instead, `js/site-config.js` automatically sets the API origin to port 3000; keep the exact Live Server origin listed in `FRONTEND_ORIGIN`. Use the same hostname (`127.0.0.1` or `localhost`) for both services during local testing; production frontend/API origins should remain same-site and HTTPS. Set `PUBLIC_BASE_URL` to the canonical public URL in deployment.

For a persistent Node host, let the platform set `PORT`, bind to `0.0.0.0` (the production default), set `NODE_ENV=production` and `TRUST_PROXY=1` behind its trusted proxy, and set `FRONTEND_ORIGIN` and `PUBLIC_BASE_URL` to the assigned HTTPS app URL. Store secrets in the host's environment settings, not in Git.

For the repository's Render Blueprint, see the root `render.yaml`. It attaches a persistent disk for the SQLite database and group-logo uploads and asks you to provide the admin username/password during setup. Render's `RENDER_EXTERNAL_URL` is used as the public URL and default allowed origin. Review the selected plan and disk cost before applying the Blueprint. This is a single-instance test deployment; move to managed PostgreSQL, object storage, and a shared rate-limit store before serving production traffic.

## Before production

Supply official logos and the verified district/LGA/ward/polling-unit directory, run the focused integration checks, perform a security review and penetration test on an authorized deployment, test recovery/backups, and obtain privacy/legal and Office approval. Do not use real voter/member information until those controls and the public privacy notice are approved.
