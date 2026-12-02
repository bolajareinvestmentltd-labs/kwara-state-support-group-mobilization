# Support Group APP backend

The backend is a same-origin Express service using managed PostgreSQL, server-side VIN/phone uniqueness, password hashing, opaque cookie sessions, CSRF checks, role-based authorization, request throttling, and validated group-logo uploads. It is a runnable integration baseline, not a production security or legal certification.

## Requirements and setup

- Node.js 22.13 or newer.
- A managed PostgreSQL database, such as a Neon project. Use the pooled URL as `DATABASE_URL` for application traffic and the direct/unpooled URL as `DATABASE_URL_UNPOOLED` for schema migrations. Keep both secret.
- Copy `.env.example` to `.env`; set both database URLs, a long unique `ADMIN_PASSWORD`, and an admin username. Never commit `.env`.
- `ADMIN_EMAIL` is optional and is used for administrator password recovery.
- Install packages and launch from this directory:

```powershell
cd backend
Copy-Item .env.example .env
# Edit .env and set DATABASE_URL (pooled) and DATABASE_URL_UNPOOLED (direct) from Neon.
npm.cmd install
npm.cmd start
```

On first start, the versioned PostgreSQL migrations create the schema and the location seed is upserted into PostgreSQL. The same idempotent seed sync runs on later starts so new LGAs and wards are added even if district rows already exist. Open `http://127.0.0.1:3000/`. Admin dashboard URL: `http://127.0.0.1:3000/admin.html` (canonical page: `/pages/admin.html`). Sign in with the exact configured admin username and password. `npm.cmd run dev` enables Node watch mode.

Group logo uploads are stored in `backend/uploads` by default and can be relocated with `UPLOAD_DIR`. In production, use durable object storage or a persistent volume for uploads. The PostgreSQL database is managed separately by Neon.

## Import an existing local SQLite database

The one-time import command copies supported application records from the existing local SQLite file into an **empty** PostgreSQL database. Back up the source database first and stop the app so records are not changing during import.

```powershell
cd backend
Copy-Item .env.example .env
# Set DATABASE_URL to the new, empty Neon database in .env.
npm.cmd install
npm.cmd run migrate:sqlite
```

By default the source is `backend/data/support-group.sqlite`; set `SOURCE_SQLITE_PATH` if it is elsewhere. The import refuses to run if application tables in the PostgreSQL target are already populated. User sessions and password-reset tokens are deliberately not copied, so users must sign in again. Database rows that reference uploaded logos are copied, but the logo files themselves are not: copy them to the new `UPLOAD_DIR` or move them to object storage before switching over. This local script cannot access a SQLite file on a remote Render disk; export that data from the host first. Do not run the import against an existing live database.

## Login and password recovery

The login form's “Remember me” option keeps the server-side session for up to `REMEMBER_SESSION_DAYS` (14 by default); without it, the browser session cookie is backed by an eight-hour server expiry. No member/profile data is stored in browser local storage. Leader recovery email and `ADMIN_EMAIL` are optional account fields. To send recovery links, configure `RESEND_API_KEY`, `EMAIL_FROM` with a verified sender, and `PUBLIC_BASE_URL` as the public app URL. Reset tokens are random, hashed at rest, one-use, and expire after 30 minutes; a successful reset revokes that account's sessions. Password recovery does not use a VIN. If an account has no usable recovery email, an administrator must verify identity and handle recovery through an approved process.

## Configure official content

- `seed/hierarchy.json` contains the 16 Kwara LGAs and 193 wards listed in INEC's [polling-unit list for the 28 November 2026 mock accreditation](https://www.inecnigeria.org/documents/uploads/2026/11/a1c04638-01d0-474d-be90-7ce1c0d3c1a9-26-kwara.pdf). The document identifies the ward names but includes only selected polling units, so polling-unit arrays are empty rather than presenting a partial list as complete. The LGA-to-senatorial-district mapping should be confirmed by the Office before real registrations.
- The seed sync uses conflict-safe upserts and does not delete location rows or alter existing member/group foreign keys. Edit the JSON and deploy to add or correct locations. Removing, renaming, or merging locations with existing records requires a reviewed database migration and backup; never delete the live database to refresh the seed.
- The APC and Kwara State images supplied for this project are in the website `assets/` directory and configured in `js/site-config.js`. Confirm the artwork is officially approved before public launch.
- No member or polling-unit records are fabricated or seeded.

## Admin account and session security

At startup the configured admin account is created if absent. The initial `ADMIN_PASSWORD` is stored as a one-way hash; changing the Render environment value later does not reset an already-created account. Use the account's approved recovery procedure to change a password, and never reuse a database password as the admin password. Leader accounts are created on group onboarding and can sign in with their registered phone number only after their group is approved. Passwords are stored with scrypt; sessions use an opaque, HTTP-only `SameSite=Lax` cookie with a server-side hash and expiry. Non-GET API requests require the CSRF double-submit token. Set `NODE_ENV=production` behind HTTPS so cookies use `Secure`.

The app's admin and leader HTML pages are static shells. All sensitive data and every mutation are enforced at API routes; hiding a page or changing browser storage is not an authorization control. Use HTTPS, a restrictive firewall, managed secrets, backups, audit/monitoring, least-privilege database/file permissions, and a reviewed privacy/retention policy before production use.

Neon PostgreSQL is the managed database. The current service still stores uploaded logos on a local disk and uses a process-local rate limiter, so keep it to one persistent Node.js instance for now. Before scaling for high traffic, move uploads to durable object storage and replace the process-local rate limiter with a shared store. Keep the API on a persistent Node.js service unless it is deliberately ported to a serverless/edge runtime.

## API summary

- `GET /api/health`, `GET /api/hierarchy`, `GET /api/groups`, `GET /api/adverts`
- `POST /api/groups/onboard` (multipart form, optional `logo`)
- `POST /api/members/register`; `GET /api/members/lookup?memberId=...`
- `GET /api/auth/csrf`, `GET /api/auth/me`, `POST /api/auth/login`, `POST /api/auth/logout`
- `POST /api/auth/password/forgot`, `POST /api/auth/password/reset`
- `GET /api/leader/dashboard`, `POST /api/leader/members`
- `GET /api/admin/overview`, `GET /api/admin/members` (page/filter/search), `GET /api/admin/members/export` (all matching records)
- `POST /api/admin/groups`, `PATCH /api/admin/groups/:id/status`
- `GET /api/admin/adverts`, `POST /api/adverts`, `PATCH /api/adverts/:id`

The frontend is served by this same-origin server. If using VS Code Live Server on port 5500 instead, `js/site-config.js` automatically sets the API origin to port 3000; keep the exact Live Server origin listed in `FRONTEND_ORIGIN`. Use the same hostname (`127.0.0.1` or `localhost`) for both services during local testing; production frontend/API origins should remain same-site and HTTPS. Set `PUBLIC_BASE_URL` to the canonical public URL in deployment.

For a persistent Node host, let the platform set `PORT`, bind to `0.0.0.0` (the production default), set `NODE_ENV=production` and `TRUST_PROXY=1` behind its trusted proxy, and set `FRONTEND_ORIGIN` and `PUBLIC_BASE_URL` to the assigned HTTPS app URL. Store secrets in the host's environment settings, not in Git.

For the repository's Render Blueprint, see the root `render.yaml`. It requests the Neon connection URL as a secret and asks you to provide the admin username/password during setup. Render's `RENDER_EXTERNAL_URL` is used as the public URL and default allowed origin. The free Render web service sleeps when idle and has an ephemeral filesystem, so uploaded group logos may disappear after restarts/redeploys. This is for testing only; use durable object storage, reliable backups, and a shared rate-limit store before production or scaling.

The admin dashboard reads member records from PostgreSQL in pages of 100 and applies search/location/group filters on the server. Its CSV export contains every record matching those filters, not only the current page. VINs are intentionally excluded from dashboard exports because they are sensitive identifiers. Store exports securely and share them only with authorized staff.

## Before production

Supply official logos and the verified district/LGA/ward/polling-unit directory, run the focused integration checks, perform a security review and penetration test on an authorized deployment, test recovery/backups, and obtain privacy/legal and Office approval. Do not use real voter/member information until those controls and the public privacy notice are approved.
