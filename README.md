# Support Group APP

Purpose: support authorized capture and management of support-group membership data across Kwara State using approved sources and privacy controls.

Responsive, static HTML/CSS/ES-module frontend with an Express API and managed PostgreSQL database for group onboarding, referrals, member registration, membership lookup, leader tools, and an authenticated admin dashboard.

## Run locally

1. Install Node.js 22.13+ and create a managed PostgreSQL database (Neon is the configured target).
2. In PowerShell, configure the database URL and start the backend:

   ```powershell
   cd backend
   Copy-Item .env.example .env
   # Set DATABASE_URL from Neon and replace ADMIN_PASSWORD with a unique secret (16+ characters).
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
- The backend now includes all 16 Kwara LGAs and 193 wards from INEC's [2026 Kwara polling-unit list](https://www.inecnigeria.org/documents/uploads/2026/11/a1c04638-01d0-474d-be90-7ce1c0d3c1a9-26-kwara.pdf). Polling units are intentionally not populated because that document lists only selected units, not the complete directory. Confirm the district mapping and location data with the Office before collecting real registrations.
- No production groups, members, or accounts are seeded. Create the first Super Admin with environment credentials; new Group Leader accounts become usable after their group is approved.
- Read [backend/README.md](./backend/README.md) for API details, local setup, hierarchy format, security controls, and production deployment checklist.

Do not use real member or voter information until Office authorization, official data and logos, HTTPS, secret management, backups, reviewed access policies, and privacy/compliance approval are in place.

## Public deployment path

The backend uses managed PostgreSQL, and the Node server also serves the static frontend. The service stores uploaded logos on its local filesystem and uses an in-memory rate limiter; keep it to one Node service instance until uploads move to durable object storage and rate limiting uses a shared store. Do not deploy this Express server to Vercel Functions or Cloudflare Workers unchanged.

For free dynamic testing, `render.yaml` defines a single-origin Node service with a health check and Neon `DATABASE_URL` secret. In Render, create a Blueprint from this repository and branch, provide `DATABASE_URL`, a unique `ADMIN_USERNAME`, and a strong `ADMIN_PASSWORD`, and use the Render HTTPS URL for the frontend and API. The existing Cloudflare Pages project can remain a static preview; it is not needed for the dynamic app, so there is no need to delete it. Render's free service sleeps when idle, takes time to wake, and has ephemeral local files; uploaded group logos are not durable. Neon Free also sleeps when idle and has usage limits. Use synthetic test data only, and check both providers' current usage/pricing limits before launch.

This free Blueprint is for testing and is not the final high-traffic architecture. In Render, set both Neon secrets: pooled `DATABASE_URL` for application traffic and direct `DATABASE_URL_UNPOOLED` for migrations. Logo uploads need durable object storage and the process-local rate limiter needs a shared store before scaling. Avoid adding paid services without reviewing their plans and usage limits. If later hosting the frontend on Cloudflare Pages while using a separate API, add a same-origin Pages Functions proxy for API and uploaded-asset requests or deliberately redesign session/cookie handling. Simply placing a different API URL in the frontend is not sufficient for reliable cross-site authentication.

For another Node host, set `NODE_ENV=production`, `HOST=0.0.0.0`, `TRUST_PROXY=1` behind its trusted proxy, `PUBLIC_BASE_URL` to the assigned HTTPS URL, and `FRONTEND_ORIGIN` to the exact allowed browser origins. Store credentials in the host's environment settings, not in Git.

Email recovery requires a Resend API key and a sender address verified with the email provider. Optional account email fields are not enough by themselves to deliver email. For production traffic, use a verified organization-owned sender/domain and test delivery, abuse limits, and recovery procedures. Never recover passwords with a VIN: it is sensitive data, not proof of account ownership.

The app handles VINs alongside support-group membership, which can reveal sensitive political association. Before public launch, an authorized organization must approve the data purpose, lawful basis, notices/consent, retention/deletion, access controls, encryption/key management, incident response, and an independent security assessment. This repository cannot be declared permanently production-ready without those operational and legal controls.
