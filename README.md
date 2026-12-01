# Support Group APP

Purpose: support authorized capture and management of support-group membership data across Kwara State using approved sources and privacy controls.

Responsive, static HTML/CSS/ES-module frontend with an Express API and SQLite backend for group onboarding, referrals, member registration, membership lookup, leader tools, and an authenticated admin dashboard.

## Run locally

1. Install Node.js 22.13+.
2. In PowerShell, configure and start the backend:

   ```powershell
   cd backend
   Copy-Item .env.example .env
   # Edit .env and replace ADMIN_PASSWORD with a unique secret (16+ characters).
   npm.cmd install
   npm.cmd start
   ```

3. Open `http://127.0.0.1:3000/`.
4. Sign in at `/login.html` using `ADMIN_USERNAME` and `ADMIN_PASSWORD`.
5. Admin dashboard direct URL: `http://127.0.0.1:3000/admin.html` (redirects to `/pages/admin.html`). The API independently enforces admin authorization.

Leader recovery email is optional. Configure `RESEND_API_KEY`, `EMAIL_FROM` (a sender verified with Resend), `ADMIN_EMAIL`, and `PUBLIC_BASE_URL` in `backend/.env` to enable password reset links. Without a recovery email or working mail configuration, an administrator must recover the account after verifying identity. VIN is never accepted as a password-reset secret. “Remember me” extends the server-side session for up to 14 days; it does not cache profile or member data in the browser.

For VS Code Live Server on port 5500, `js/site-config.js` automatically points the API to port 3000. Ensure the exact Live Server origin is listed in `backend/.env` as `FRONTEND_ORIGIN`, and use the same hostname (`127.0.0.1` or `localhost`) for both services.

## Configuration and readiness

- The APC and Kwara State logo images supplied for this project are stored in `assets/` and configured in `js/site-config.js`. Confirm that these are the approved official artwork before public launch.
- Supplied Governor and Special Adviser portraits appear in the landing-page leadership section. Confirm image attribution and approval for public display before launch.
- The backend hierarchy is intentionally non-authoritative and has district names only. Populate `backend/seed/hierarchy.json` with the supplied district/LGA/ward/polling-unit source before using location-dependent registration.
- No production groups, members, or accounts are seeded. Create the first Super Admin with environment credentials; new Group Leader accounts become usable after their group is approved.
- Read [backend/README.md](./backend/README.md) for API details, local setup, hierarchy format, security controls, and production deployment checklist.

Do not use real member or voter information until Office authorization, official data and logos, HTTPS, secret management, backups, reviewed access policies, and privacy/compliance approval are in place.

## Public deployment path

The current backend uses local SQLite and the Node server also serves the static frontend. This is suitable for local development and controlled testing, not a high-traffic serverless production deployment: ephemeral filesystems lose SQLite data, and the in-memory rate limiter is not shared across instances. Do not deploy this version to Vercel Functions or Cloudflare Workers unchanged.

Recommended next architecture: move the API to a persistent Node.js hosting service (for example Render) and migrate SQLite to a managed PostgreSQL service (for example Neon or the host's PostgreSQL). Use managed object storage for uploaded group logos and a shared Redis-compatible rate-limit store before adding multiple API instances. The host-provided HTTPS URL is sufficient for a test deployment; no custom domain is required. For the first deployment, keep this frontend and API on the same host/origin so the secure session cookies work without cross-site-cookie changes. Set `NODE_ENV=production`, `TRUST_PROXY=1`, `FRONTEND_ORIGIN`, and `PUBLIC_BASE_URL` to the platform's assigned HTTPS URL in its secret/environment settings. Cloudflare Pages or Vercel can host the static frontend separately, but then configure the API origin, CORS allowlist, and cookie policy deliberately; do not assume the present cross-origin session setup will work across unrelated `*.vercel.app` and API hostnames.

Email recovery requires a Resend API key and a sender address verified with the email provider. Optional account email fields are not enough by themselves to deliver email. For production traffic, use a verified organization-owned sender/domain and test delivery, abuse limits, and recovery procedures. Never recover passwords with a VIN: it is sensitive data, not proof of account ownership.

The app handles VINs alongside support-group membership, which can reveal sensitive political association. Before public launch, an authorized organization must approve the data purpose, lawful basis, notices/consent, retention/deletion, access controls, encryption/key management, incident response, and an independent security assessment. This repository cannot be declared permanently production-ready without those operational and legal controls.
