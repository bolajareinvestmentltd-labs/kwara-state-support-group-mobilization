# Support Group APP — Project Guide & Starter Source
**Public Service Office:** Office of the Special Adviser (SA) on Support Group Mobilization, Kwara State Government  
**Principal Patron:** His Excellency, Mallam AbdulRahman AbdulRazaq (Sardauna Geri, CON), Executive Governor of Kwara State  
**Special Adviser:** Hon. Ibrahim Kehinde MAGAJI  
**Stack:** Vanilla HTML/CSS/ES modules frontend; Node.js + Express API and SQLite backend.

---

## 1. Workspace Status & How to Run

The runnable frontend and backend files are materialized in this workspace. The source blocks later in this document are an older starter snapshot retained for reference; do not copy them over the current implementation. The actual project files and [README.md](./README.md) are canonical.

Run the backend from `backend/` with `npm.cmd install` and `npm.cmd start` after configuring `.env`, then open `http://127.0.0.1:3000/`. Admin dashboard URL: `http://127.0.0.1:3000/admin.html` (redirects to `/pages/admin.html`). The server provides SQLite persistence, authenticated role-protected APIs, CSRF/session controls, request rate limiting, and validated group-logo uploads.

The user-supplied APC and Kwara State logo images are in `assets/` and displayed in the header; confirm they are approved official artwork before launch. The backend hierarchy remains explicitly non-authoritative and lacks the complete LGA/ward/polling-unit source. Login supports a server-side “Remember me” session and one-time email password resets when a verified Resend sender is configured. This SQLite deployment is still a development/testing baseline, not a high-traffic production service. Do not enter real member or voter data until authoritative data, managed database/storage, HTTPS, privacy review, and production security controls are approved.

### Open in VS Code
1. Open the existing `SGM-HUB` workspace folder in **VS Code**.
2. Install the **Live Server** extension by Ritwick Dey if it is not already installed.
3. Configure the API URL and trusted Live Server origin as described in [README.md](./README.md), then start the backend and use its same-origin frontend at `http://127.0.0.1:3000/`.

### Export to Google Docs / Word
1. Copy or upload this `.md` document.
2. Open **Google Docs** (`File → Open → Upload`) or **Microsoft Word**, or paste directly into your document editor to export as `.docx` or `.pdf`.

---

## 2. Project File Tree

```text
SGM-HUB/
├── index.html
├── admin.html
├── register.html
├── login.html
├── forgot-password.html
├── reset-password.html
├── manifest.json
├── sw.js
├── assets/
│   ├── app-icon.svg
│   ├── apc-logo.png
│   └── kwara-state-logo.png
├── pages/
│   ├── leader.html
│   ├── admin.html
│   ├── member.html
│   └── info.html
├── css/
│   ├── tokens.css
│   ├── base.css
│   └── components.css
└── js/
    ├── api.js
    ├── config.js
    ├── site-config.js
    ├── data.js
    ├── ui.js
    └── pages/
        ├── index.page.js
        ├── register.page.js
        ├── login.page.js
        ├── member.page.js
        ├── leader.page.js
        └── admin.page.js
├── backend/
│   ├── server.js
│   ├── schema.sql
│   ├── package.json
│   ├── .env.example
│   ├── seed/hierarchy.json
│   └── README.md
```

---

## 3. Original Starter Source Snapshot (Reference Only)

The code blocks below document the starter supplied with the project brief. They predate the current implementation and do not include every current feature or file. Use the actual project files in the workspace when running or changing the app.

### `manifest.json`
```json
{
  "name": "Support Group APP — SA Support Group Mobilization",
  "short_name": "Support Group",
  "start_url": "./index.html",
  "display": "standalone",
  "background_color": "#FAF8F5",
  "theme_color": "#F97316",
  "description": "Grassroots Membership Data Capturing, Group Leader Referral & Mobilization Portal for Kwara State."
}
```

### `sw.js`
```javascript
const CACHE_NAME = "support-group-app-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./register.html",
  "./login.html",
  "./manifest.json",
  "./css/tokens.css",
  "./css/base.css",
  "./css/components.css",
  "./js/data.js",
  "./js/store.js",
  "./js/ui.js",
  "./js/pages/index.page.js",
  "./js/pages/register.page.js",
  "./js/pages/login.page.js",
  "./js/pages/leader.page.js",
  "./js/pages/admin.page.js",
  "./pages/leader.html",
  "./pages/admin.html",
  "./pages/member.html",
  "./pages/info.html"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request)
          .then((res) => {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
            return res;
          })
          .catch(() => caches.match("./index.html"))
    )
  );
});
```

### `css/tokens.css`
```css
:root {
  --bg-warm: #FAF8F5;
  --bg-white: #FFFFFF;
  --brand-orange: #F97316;
  --brand-orange-dark: #EA580C;
  --brand-orange-tint: #FFF7ED;
  --brand-orange-border: #FED7AA;
  --ink-primary: #0F172A;
  --ink-secondary: #475569;
  --border-light: #E2E8F0;
  --status-green: #16A34A;
  --status-amber: #D97706;
  --status-red: #DC2626;
  --radius-pill: 9999px;
  --radius-card: 16px;
  --shadow-float: 0 10px 30px rgba(15, 23, 42, 0.12);
}
```

### `css/base.css`
```css
*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  scroll-behavior: smooth;
  font-size: 16px;
}

body {
  font-family: "Plus Jakarta Sans", "Segoe UI", Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  background-color: var(--bg-warm);
  color: var(--ink-primary);
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
  padding-bottom: 108px;
  overflow-x: hidden;
}

img,
svg,
video {
  display: block;
  max-width: 100%;
}

a {
  color: inherit;
  text-decoration: none;
}

button,
input,
select,
textarea {
  font-family: inherit;
  color: inherit;
}

button {
  cursor: pointer;
  border: none;
  background: transparent;
}

.container {
  width: 100%;
  max-width: 780px;
  margin: 0 auto;
  padding: 0 20px;
}

.section-warm {
  background-color: var(--bg-warm);
  padding: 48px 0;
}

.section-white {
  background-color: var(--bg-white);
  padding: 48px 0;
}

.eyebrow {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--brand-orange-dark);
  margin-bottom: 10px;
}

.hero-title {
  font-size: clamp(2rem, 7vw, 2.75rem);
  font-weight: 800;
  line-height: 1.12;
  letter-spacing: -0.025em;
  color: var(--ink-primary);
  margin-bottom: 16px;
}

.section-title {
  font-size: clamp(1.5rem, 5.5vw, 2rem);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--ink-primary);
  margin-bottom: 12px;
}

.lead-copy {
  font-size: 1.03rem;
  color: var(--ink-secondary);
  line-height: 1.6;
  margin-bottom: 24px;
}

.muted-note {
  font-size: 0.85rem;
  color: var(--ink-secondary);
}

.stack-gap-sm > * + * {
  margin-top: 12px;
}

.stack-gap-md > * + * {
  margin-top: 16px;
}

.grid-2 {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

.grid-3 {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}

@media (min-width: 680px) {
  .grid-2 {
    grid-template-columns: repeat(2, 1fr);
  }
  .grid-3 {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

### `css/components.css`
```css
.top-bar {
  position: sticky;
  top: 0;
  z-index: 40;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-light);
}

.top-bar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 64px;
  gap: 12px;
}

.brand-lockup {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.brand-name {
  font-size: 0.95rem;
  font-weight: 800;
  line-height: 1.15;
  color: var(--ink-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-sub {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--brand-orange-dark);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hamburger-btn {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  border: 1px solid var(--brand-orange-border);
  background: var(--brand-orange-tint);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.jump-bar {
  position: sticky;
  top: 64px;
  z-index: 30;
  background: var(--bg-white);
  border-bottom: 1px solid var(--border-light);
  padding: 10px 0;
}

.jump-bar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.jump-select {
  appearance: none;
  background: var(--bg-warm) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%230F172A' stroke-width='2.2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 12px center;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-pill);
  padding: 8px 36px 8px 16px;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--ink-primary);
}

.btn-solid-orange {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 48px;
  padding: 12px 22px;
  border-radius: var(--radius-pill);
  background: var(--brand-orange);
  color: #FFFFFF;
  font-size: 0.95rem;
  font-weight: 700;
  transition: background 0.15s ease;
}

.btn-solid-orange:hover {
  background: var(--brand-orange-dark);
}

.btn-solid-orange.btn-compact {
  width: auto;
  min-height: 38px;
  padding: 8px 16px;
  font-size: 0.84rem;
}

.btn-outline-dark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 48px;
  padding: 12px 22px;
  border-radius: var(--radius-pill);
  background: var(--bg-white);
  color: var(--ink-primary);
  border: 1.5px solid var(--ink-primary);
  font-size: 0.95rem;
  font-weight: 700;
}

.btn-outline-dark:hover {
  background: var(--brand-orange-tint);
}

.btn-outline-dark.btn-compact {
  width: auto;
  min-height: 38px;
  padding: 8px 16px;
  font-size: 0.84rem;
}

.icon-link-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--ink-primary);
  padding: 6px 2px;
}

.icon-sq-badge {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--brand-orange);
  color: #FFFFFF;
  display: grid;
  place-items: center;
  font-weight: 800;
  flex-shrink: 0;
}

.pill-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 4px 0 18px;
}

.pill-strip::-webkit-scrollbar {
  display: none;
}

.pill-tab {
  white-space: nowrap;
  padding: 9px 16px;
  border-radius: var(--radius-pill);
  font-size: 0.88rem;
  font-weight: 700;
  border: 1px solid var(--border-light);
  background: var(--bg-white);
  color: var(--ink-primary);
  flex-shrink: 0;
}

.pill-tab.is-active {
  background: var(--brand-orange);
  border-color: var(--brand-orange);
  color: #FFFFFF;
}

.pill-next-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1.5px solid var(--ink-primary);
  background: var(--bg-white);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.accordion-list {
  border-top: 1px solid var(--border-light);
}

.accordion-item {
  border-bottom: 1px solid var(--border-light);
}

.accordion-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 2px;
  text-align: left;
  font-size: 1.12rem;
  font-weight: 700;
  color: var(--ink-primary);
}

.accordion-panel {
  padding: 0 2px 20px;
  color: var(--ink-secondary);
  font-size: 0.96rem;
}

.accordion-panel[hidden] {
  display: none;
}

.clean-card {
  background: var(--bg-white);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-card);
  padding: 20px;
}

.role-tag {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--brand-orange-dark);
  background: var(--brand-orange-tint);
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  margin-bottom: 10px;
}

.stat-value {
  font-size: 1.65rem;
  font-weight: 800;
  color: var(--ink-primary);
}

.floating-dock-wrap {
  position: fixed;
  left: 16px;
  right: 16px;
  bottom: 16px;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.floating-dock {
  pointer-events: auto;
  width: 100%;
  max-width: 520px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.dock-menu-pill {
  height: 54px;
  padding: 0 20px;
  border-radius: var(--radius-pill);
  background: var(--ink-primary);
  color: #FFFFFF;
  font-size: 0.92rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-shadow: var(--shadow-float);
  flex-shrink: 0;
}

.dock-action-bar {
  flex: 1;
  height: 54px;
  padding: 6px 8px 6px 16px;
  border-radius: var(--radius-pill);
  background: var(--bg-white);
  border: 1px solid var(--border-light);
  box-shadow: var(--shadow-float);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.dock-brand-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--ink-primary);
}

.dock-plus-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--brand-orange);
  color: #FFFFFF;
  font-size: 1.35rem;
  font-weight: 600;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.sheet-backdrop[hidden] {
  display: none;
}

.sheet-card {
  width: 100%;
  max-width: 560px;
  max-height: 85vh;
  overflow-y: auto;
  background: var(--bg-white);
  border-radius: 24px 24px 0 0;
  padding: 24px 20px 32px;
}

.sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.sheet-close-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1.5px solid var(--ink-primary);
  display: grid;
  place-items: center;
  font-weight: 700;
}

.drawer-nav-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.drawer-nav-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 14px;
  border-radius: 12px;
  font-weight: 600;
  color: var(--ink-primary);
  background: var(--bg-warm);
}

.drawer-nav-link:hover {
  background: var(--brand-orange-tint);
  color: var(--brand-orange-dark);
}

.form-group {
  margin-bottom: 16px;
}

.form-label {
  display: block;
  font-size: 0.88rem;
  font-weight: 700;
  margin-bottom: 6px;
  color: var(--ink-primary);
}

.form-control {
  width: 100%;
  min-height: 46px;
  padding: 11px 14px;
  border-radius: 12px;
  border: 1px solid var(--border-light);
  background: var(--bg-white);
  font-size: 0.95rem;
}

.form-control:focus {
  outline: 2px solid var(--brand-orange);
  border-color: var(--brand-orange);
}

.alert-box {
  padding: 12px 14px;
  border-radius: 12px;
  font-size: 0.88rem;
  font-weight: 600;
  margin-bottom: 14px;
}

.alert-error {
  background: #FEF2F2;
  color: #991B1B;
  border: 1px solid #FECACA;
}

.alert-success {
  background: #F0FDF4;
  color: #166534;
  border: 1px solid #BBF7D0;
}
```

### `js/data.js`
```javascript
export const OFFICE_INFO = {
  appName: "Support Group APP",
  appSubtitle: "SA Support Group Mobilization",
  parastatal: "Office of the Special Adviser on Support Group Mobilization, Kwara State Government",
  patronName: "His Excellency, Mallam AbdulRahman AbdulRazaq (Sardauna Geri, CON)",
  patronTitle: "Executive Governor of Kwara State",
  saName: "Hon. Ibrahim Kehinde MAGAJI",
  saTitle: "Special Adviser on Support Group Mobilization, Kwara State"
};

export const KWARA_LGAS = [
  { code: "ILW", name: "Ilorin West", wards: ["Ajikobi", "Alanamu", "Magaji Are", "Oloje", "Ubandawaki"] },
  { code: "ILE", name: "Ilorin East", wards: ["Gambari", "Ibagun", "Marafa", "Saboline", "Zango"] },
  { code: "ILS", name: "Ilorin South", wards: ["Akanbi", "Balogun Fulani", "Fufu", "Okaka", "Tankke"] },
  { code: "OFF", name: "Offa", wards: ["Balogun", "Essa", "Igbonna", "Ojoku", "Shawo"] },
  { code: "OYN", name: "Oyun", wards: ["Ilemona", "Igbonna", "Ijagbo", "Ira", "Ojoku"] },
  { code: "EDU", name: "Edu", wards: ["Lafiagi", "Tsaragi", "Bacita", "Gbugbu", "Shonga"] },
  { code: "PTG", name: "Patigi", wards: ["Patigi", "Kpada", "Lade", "Rani", "Dzakan"] },
  { code: "BRT", name: "Baruten", wards: ["Okuta", "Gwanara", "Ilesha-Baruba", "Yashikira", "Kosubosu"] },
  { code: "KAI", name: "Kaiama", wards: ["Kaiama", "Wawa", "Kemanji", "Gwaria", "Wojibe"] },
  { code: "MOR", name: "Moro", wards: ["Bode Saadu", "Jebba", "Lanwa", "Malete", "Shao"] },
  { code: "ASA", name: "Asa", wards: ["Afon", "Budo-Egba", "Onire", "Owode", "Sosoki"] },
  { code: "IFL", name: "Ifelodun", wards: ["Share", "Idofian", "Igbaja", "Omupo", "Oro-Ago"] },
  { code: "IRP", name: "Irepodun", wards: ["Omu-Aran", "Ajasse-Ipo", "Esie", "Idofian", "Oro"] },
  { code: "ISN", name: "Isin", wards: ["Owu-Isin", "Alla", "Iji-Isin", "Oke-Onigbin", "Pamo"] },
  { code: "EKT", name: "Ekiti", wards: ["Araromi-Opin", "Isolo-Opin", "Obbo-Aiyegunle", "Obbo-Ile", "Osi"] },
  { code: "OKE", name: "Oke-Ero", wards: ["Ilofa", "Idofin-Isanlu", "Imode", "Ayedun", "Erinmope"] }
];

export const INITIAL_GROUPS = [
  {
    id: "GRP-001",
    name: "Kwara Grassroots Vanguard",
    lga: "Ilorin West",
    ward: "Ajikobi",
    leaderName: "Musa Abdullahi",
    leaderPhone: "08030001101",
    referralCode: "KWSGM-ILW-001",
    status: "Active"
  },
  {
    id: "GRP-002",
    name: "Unity Youth Mobilizers",
    lga: "Ilorin South",
    ward: "Tankke",
    leaderName: "Amina Yusuf",
    leaderPhone: "08030001102",
    referralCode: "KWSGM-ILS-002",
    status: "Active"
  },
  {
    id: "GRP-003",
    name: "Offa Progressive Women Forum",
    lga: "Offa",
    ward: "Igbonna",
    leaderName: "Folake Adeyemi",
    leaderPhone: "08030001103",
    referralCode: "KWSGM-OFF-003",
    status: "Active"
  }
];

export const INITIAL_MEMBERS = [
  {
    memberId: "KW-SGM-ILW-000101",
    fullName: "Musa Abdullahi",
    phone: "08030001101",
    vin: "90F5128492017463821",
    lga: "Ilorin West",
    ward: "Ajikobi",
    groupId: "GRP-001",
    groupName: "Kwara Grassroots Vanguard",
    position: "Group Leader / Coordinator",
    referralCodeUsed: "DIRECT-LEADER",
    status: "Active",
    createdAt: "2026-11-15"
  },
  {
    memberId: "KW-SGM-ILS-000102",
    fullName: "Amina Yusuf",
    phone: "08030001102",
    vin: "90F5128492017463822",
    lga: "Ilorin South",
    ward: "Tankke",
    groupId: "GRP-002",
    groupName: "Unity Youth Mobilizers",
    position: "Group Leader / Coordinator",
    referralCodeUsed: "DIRECT-LEADER",
    status: "Active",
    createdAt: "2026-11-16"
  }
];

export const INITIAL_ADVERTS = [
  {
    id: "AD-1",
    title: "Grassroots Mobilization Drive Across All 16 LGAs",
    caption: "Register under your ward support group and receive your official Support Group APP membership ID.",
    ctaText: "Register Now",
    ctaLink: "register.html",
    active: true
  },
  {
    id: "AD-2",
    title: "Group Leaders: Share Your Referral Link",
    caption: "Every registered leader gets a dedicated dashboard, referral link/code, and manual member entry tools.",
    ctaText: "Open Leader Portal",
    ctaLink: "login.html",
    active: true
  }
];

export const ACCORDION_ITEMS = [
  {
    id: "acc-1",
    title: "Together in one place",
    body: "Manage grassroots registration, group leaders, LGA and ward structure, and campaign announcements from one mobile-first platform under the Office of the SA Support Group Mobilization."
  },
  {
    id: "acc-2",
    title: "Group Leader referral link & manual entry",
    body: "Each group leader gets a dedicated dashboard with a shareable referral code/link plus a form to add members manually when mobilizers are in the field."
  },
  {
    id: "acc-3",
    title: "Compulsory VIN & single-group lock",
    body: "Every member must provide a normalized Voter's Identification Number (VIN). Once a VIN is registered, it cannot be duplicated in the same group or used to register across multiple groups."
  },
  {
    id: "acc-4",
    title: "LGA → Ward → Group → Member hierarchy",
    body: "Members can join via a leader's referral link or search for their group name directly, tying every record cleanly to its Local Government Area, Ward, and Grassroots Group."
  }
];
```

### `js/store.js`
```javascript
import { INITIAL_GROUPS, INITIAL_MEMBERS, INITIAL_ADVERTS, KWARA_LGAS } from "./data.js";

const KEYS = {
  GROUPS: "sg_kwara_groups_v1",
  MEMBERS: "sg_kwara_members_v1",
  ADVERTS: "sg_kwara_adverts_v1",
  SESSION: "sg_kwara_session_v1",
  LAST_SUBMIT: "sg_kwara_last_submit_v1"
};

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function seedInitialData() {
  if (!localStorage.getItem(KEYS.GROUPS)) writeStore(KEYS.GROUPS, INITIAL_GROUPS);
  if (!localStorage.getItem(KEYS.MEMBERS)) writeStore(KEYS.MEMBERS, INITIAL_MEMBERS);
  if (!localStorage.getItem(KEYS.ADVERTS)) writeStore(KEYS.ADVERTS, INITIAL_ADVERTS);
}

export function resetAllData() {
  writeStore(KEYS.GROUPS, INITIAL_GROUPS);
  writeStore(KEYS.MEMBERS, INITIAL_MEMBERS);
  writeStore(KEYS.ADVERTS, INITIAL_ADVERTS);
}

export function getGroups() {
  return readStore(KEYS.GROUPS, INITIAL_GROUPS);
}

export function getMembers() {
  return readStore(KEYS.MEMBERS, INITIAL_MEMBERS);
}

export function getAdverts() {
  return readStore(KEYS.ADVERTS, INITIAL_ADVERTS);
}

export function addAdvert({ title, caption, ctaText = "Learn More", ctaLink = "register.html" }) {
  const list = getAdverts();
  list.unshift({
    id: `AD-${Date.now()}`,
    title: title.trim(),
    caption: caption.trim(),
    ctaText: ctaText.trim() || "Learn More",
    ctaLink: ctaLink.trim() || "register.html",
    active: true
  });
  writeStore(KEYS.ADVERTS, list);
  return list;
}

export function toggleAdvertActive(id) {
  const list = getAdverts().map((a) => (a.id === id ? { ...a, active: !a.active } : a));
  writeStore(KEYS.ADVERTS, list);
  return list;
}

export function getSession() {
  return readStore(KEYS.SESSION, null);
}

export function setSession(user) {
  writeStore(KEYS.SESSION, user);
}

export function clearSession() {
  localStorage.removeItem(KEYS.SESSION);
}

export function normalizeVin(rawVin = "") {
  return String(rawVin).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function normalizePhone(rawPhone = "") {
  const digits = String(rawPhone).replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length === 13) {
    return "0" + digits.slice(3);
  }
  return digits;
}

export function validateVinFormat(vin) {
  if (!vin) return "Voter's Card VIN is compulsory.";
  if (vin.length < 10 || vin.length > 22) {
    return "Enter a valid Voter's Card VIN (10 to 22 characters).";
  }
  if (/^(.)\1+$/.test(vin) || /^(0123456789|1234567890|9876543210)/.test(vin)) {
    return "Invalid or scripted VIN pattern detected.";
  }
  return null;
}

export function findGroupByReferral(code = "") {
  const clean = String(code).trim().toUpperCase();
  if (!clean) return null;
  return getGroups().find((g) => g.referralCode.toUpperCase() === clean) || null;
}

export function generateMemberId(lgaName) {
  const match = KWARA_LGAS.find((l) => l.name === lgaName);
  const code = match ? match.code : "KWS";
  const count = getMembers().length + 101;
  return `KW-SGM-${code}-${String(count).padStart(6, "0")}`;
}

export function createGroupAndLeader({ groupName, lga, ward, leaderName, leaderPhone, vin }) {
  const cleanVin = normalizeVin(vin);
  const vinError = validateVinFormat(cleanVin);
  if (vinError) return { ok: false, error: vinError };

  const cleanPhone = normalizePhone(leaderPhone);
  if (cleanPhone.length < 10) return { ok: false, error: "Enter a valid leader phone number." };

  const members = getMembers();
  if (members.some((m) => normalizeVin(m.vin) === cleanVin)) {
    return { ok: false, error: "This VIN is already registered on the platform and cannot be reused." };
  }

  const groups = getGroups();
  const lgaObj = KWARA_LGAS.find((l) => l.name === lga);
  const lgaCode = lgaObj ? lgaObj.code : "KWS";
  const seq = String(groups.length + 1).padStart(3, "0");
  const groupId = `GRP-${seq}`;
  const referralCode = `KWSGM-${lgaCode}-${seq}`;

  const newGroup = {
    id: groupId,
    name: groupName.trim(),
    lga,
    ward,
    leaderName: leaderName.trim(),
    leaderPhone: cleanPhone,
    referralCode,
    status: "Active"
  };

  const leaderMember = {
    memberId: generateMemberId(lga),
    fullName: leaderName.trim(),
    phone: cleanPhone,
    vin: cleanVin,
    lga,
    ward,
    groupId,
    groupName: newGroup.name,
    position: "Group Leader / Coordinator",
    referralCodeUsed: "LEADER-ONBOARDING",
    status: "Active",
    createdAt: new Date().toISOString().slice(0, 10)
  };

  groups.push(newGroup);
  members.push(leaderMember);
  writeStore(KEYS.GROUPS, groups);
  writeStore(KEYS.MEMBERS, members);

  return { ok: true, group: newGroup, member: leaderMember };
}

export function registerMember({
  fullName,
  phone,
  vin,
  lga,
  ward,
  groupId,
  position = "Member",
  referralCodeUsed = "GROUP-SEARCH",
  honeypot = "",
  enforceCooldown = true
}) {
  if (honeypot && honeypot.trim().length > 0) {
    return { ok: false, error: "Automated submission blocked." };
  }

  const now = Date.now();
  const lastSubmit = Number(localStorage.getItem(KEYS.LAST_SUBMIT) || 0);
  if (enforceCooldown && now - lastSubmit < 5000) {
    return { ok: false, error: "Please wait a few seconds before submitting another registration." };
  }

  if (!fullName || fullName.trim().length < 2) {
    return { ok: false, error: "Full name is required." };
  }

  const cleanPhone = normalizePhone(phone);
  if (cleanPhone.length < 10) {
    return { ok: false, error: "Enter a valid phone number." };
  }

  const cleanVin = normalizeVin(vin);
  const vinError = validateVinFormat(cleanVin);
  if (vinError) {
    return { ok: false, error: vinError };
  }

  const members = getMembers();

  const existingVinRecord = members.find((m) => normalizeVin(m.vin) === cleanVin);
  if (existingVinRecord) {
    if (existingVinRecord.groupId === groupId) {
      return {
        ok: false,
        error: `This VIN is already registered under "${existingVinRecord.groupName}". Duplicate registration is not allowed.`
      };
    }
    return {
      ok: false,
      error: `Multi-group restriction: This VIN is already registered under "${existingVinRecord.groupName}" (${existingVinRecord.lga}). A member cannot register under more than one group.`
    };
  }

  const existingPhoneRecord = members.find(
    (m) => normalizePhone(m.phone) === cleanPhone && m.groupId !== groupId
  );
  if (existingPhoneRecord) {
    return {
      ok: false,
      error: `This phone number is already linked to "${existingPhoneRecord.groupName}". Multiple group registrations are restricted.`
    };
  }

  const group = getGroups().find((g) => g.id === groupId);
  if (!group) {
    return { ok: false, error: "Please select a valid Grassroots Support Group." };
  }

  const record = {
    memberId: generateMemberId(lga || group.lga),
    fullName: fullName.trim(),
    phone: cleanPhone,
    vin: cleanVin,
    lga: lga || group.lga,
    ward: ward || group.ward,
    groupId: group.id,
    groupName: group.name,
    position,
    referralCodeUsed,
    status: "Active",
    createdAt: new Date().toISOString().slice(0, 10)
  };

  members.push(record);
  writeStore(KEYS.MEMBERS, members);
  localStorage.setItem(KEYS.LAST_SUBMIT, String(now));

  return { ok: true, member: record };
}

export function exportMembersToCsv(filename, rows) {
  const headers = ["Member ID", "Full Name", "Phone", "VIN", "LGA", "Ward", "Group Name", "Position", "Referral", "Date"];
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [r.memberId, r.fullName, r.phone, r.vin, r.lga, r.ward, r.groupName, r.position, r.referralCodeUsed, r.createdAt]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",")
    )
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
```

### `js/ui.js`
```javascript
import { OFFICE_INFO } from "./data.js";

export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderAppLogoSvg(size = 38) {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="#F97316"/>
      <circle cx="24" cy="24" r="17" fill="#FFFFFF" fill-opacity="0.18"/>
      <path d="M24 10L27.5 17H20.5L24 10Z" fill="#FFFFFF"/>
      <rect x="22.3" y="17" width="3.4" height="11" rx="1.7" fill="#FFFFFF"/>
      <path d="M15 28H33L36 37.5C36.3 38.5 35.5 39.5 34.4 39.5H13.6C12.5 39.5 11.7 38.5 12 37.5L15 28Z" fill="#FFFFFF"/>
      <line x1="18.5" y1="29" x2="17" y2="38.5" stroke="#F97316" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="24" y1="29" x2="24" y2="38.5" stroke="#F97316" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="29.5" y1="29" x2="31" y2="38.5" stroke="#F97316" stroke-width="1.5" stroke-linecap="round"/>
    </svg>
  `;
}

export function renderApcHamburgerSvg(size = 24) {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M14 3L16 7H12L14 3Z" fill="#EA580C"/>
      <rect x="13" y="7" width="2" height="6" rx="1" fill="#0F172A"/>
      <path d="M8.5 13H19.5L21.5 18.5H6.5L8.5 13Z" fill="#EA580C"/>
      <line x1="5" y1="22" x2="23" y2="22" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="8" y1="25.5" x2="20" y2="25.5" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `;
}

export function mountChrome(rootPrefix = "") {
  const topEl = document.getElementById("app-top-bar");
  const dockEl = document.getElementById("app-floating-dock");

  if (topEl) {
    topEl.className = "top-bar";
    topEl.innerHTML = `
      <div class="container top-bar-inner">
        <a href="${rootPrefix}index.html" class="brand-lockup">
          ${renderAppLogoSvg(38)}
          <span class="brand-text">
            <span class="brand-name">${escapeHtml(OFFICE_INFO.appName)}</span>
            <span class="brand-sub">${escapeHtml(OFFICE_INFO.appSubtitle)}</span>
          </span>
        </a>
        <button type="button" class="hamburger-btn" id="openDrawerBtn" aria-label="Open navigation menu">
          ${renderApcHamburgerSvg(24)}
        </button>
      </div>
    `;
  }

  if (dockEl) {
    dockEl.className = "floating-dock-wrap";
    dockEl.innerHTML = `
      <div class="floating-dock">
        <button type="button" class="dock-menu-pill" id="dockMenuBtn">
          ${renderApcHamburgerSvg(20)}
          <span>Menu</span>
        </button>
        <div class="dock-action-bar">
          <a href="${rootPrefix}index.html" class="dock-brand-label">
            ${renderAppLogoSvg(26)}
            <span>${escapeHtml(OFFICE_INFO.appName)}</span>
          </a>
          <button type="button" class="dock-plus-btn" id="dockPlusBtn" aria-label="Quick mobilization actions">+</button>
        </div>
      </div>

      <div class="sheet-backdrop" id="drawerSheet" hidden>
        <div class="sheet-card" role="dialog" aria-label="Navigation Menu">
          <div class="sheet-header">
            <div>
              <p class="eyebrow" style="margin-bottom:2px;">Kwara State Government</p>
              <strong>${escapeHtml(OFFICE_INFO.appName)}</strong>
            </div>
            <button type="button" class="sheet-close-btn" id="closeDrawerBtn" aria-label="Close menu">✕</button>
          </div>
          <div class="drawer-nav-list">
            <a class="drawer-nav-link" href="${rootPrefix}index.html"><span>Home & Overview</span><span>→</span></a>
            <a class="drawer-nav-link" href="${rootPrefix}register.html"><span>Register as Member</span><span>→</span></a>
            <a class="drawer-nav-link" href="${rootPrefix}register.html?role=leader"><span>Register as Group Leader</span><span>→</span></a>
            <a class="drawer-nav-link" href="${rootPrefix}pages/leader.html"><span>Group Leader Dashboard</span><span>→</span></a>
            <a class="drawer-nav-link" href="${rootPrefix}pages/admin.html"><span>Super Admin Dashboard</span><span>→</span></a>
            <a class="drawer-nav-link" href="${rootPrefix}pages/member.html"><span>Member Digital ID Portal</span><span>→</span></a>
            <a class="drawer-nav-link" href="${rootPrefix}login.html"><span>Sign In / Switch Role</span><span>→</span></a>
            <a class="drawer-nav-link" href="${rootPrefix}pages/info.html"><span>About Office, Contact & Privacy</span><span>→</span></a>
          </div>
        </div>
      </div>

      <div class="sheet-backdrop" id="quickActionSheet" hidden>
        <div class="sheet-card" role="dialog" aria-label="Quick Actions">
          <div class="sheet-header">
            <div>
              <p class="eyebrow" style="margin-bottom:2px;">Quick Actions</p>
              <strong>Support Group Mobilization</strong>
            </div>
            <button type="button" class="sheet-close-btn" id="closeQuickBtn" aria-label="Close quick actions">✕</button>
          </div>
          <div class="stack-gap-sm">
            <a class="btn-solid-orange" href="${rootPrefix}register.html">Register Member (Search Group / VIN)</a>
            <a class="btn-outline-dark" href="${rootPrefix}register.html?role=leader">Become a Group Leader</a>
            <a class="btn-outline-dark" href="${rootPrefix}pages/leader.html">Open Leader Referral & Manual Add</a>
          </div>
        </div>
      </div>
    `;
  }

  const drawer = document.getElementById("drawerSheet");
  const quickSheet = document.getElementById("quickActionSheet");
  const openDrawer = () => { if (drawer) drawer.hidden = false; };
  const closeDrawer = () => { if (drawer) drawer.hidden = true; };
  const openQuick = () => { if (quickSheet) quickSheet.hidden = false; };
  const closeQuick = () => { if (quickSheet) quickSheet.hidden = true; };

  document.getElementById("openDrawerBtn")?.addEventListener("click", openDrawer);
  document.getElementById("dockMenuBtn")?.addEventListener("click", openDrawer);
  document.getElementById("closeDrawerBtn")?.addEventListener("click", closeDrawer);
  document.getElementById("dockPlusBtn")?.addEventListener("click", openQuick);
  document.getElementById("closeQuickBtn")?.addEventListener("click", closeQuick);

  drawer?.addEventListener("click", (e) => { if (e.target === drawer) closeDrawer(); });
  quickSheet?.addEventListener("click", (e) => { if (e.target === quickSheet) closeQuick(); });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register(`${rootPrefix}sw.js`).catch(() => {});
  }
}
```

### `index.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#F97316" />
  <title>Support Group APP — Office of the SA Support Group Mobilization</title>
  <link rel="manifest" href="manifest.json" />
  <link rel="stylesheet" href="css/tokens.css" />
  <link rel="stylesheet" href="css/base.css" />
  <link rel="stylesheet" href="css/components.css" />
</head>
<body>
  <div id="app-top-bar"></div>

  <div class="jump-bar">
    <div class="container jump-bar-inner">
      <select id="jumpSelect" class="jump-select" aria-label="Jump to section">
        <option value="#overview">Overview</option>
        <option value="#features">Key benefits</option>
        <option value="#adverts">Announcements</option>
        <option value="#leadership">Leadership</option>
        <option value="#structure">Kwara LGAs</option>
      </select>
      <a href="register.html" class="btn-solid-orange btn-compact">Register Now</a>
    </div>
  </div>

  <section id="overview" class="section-warm">
    <div class="container">
      <span class="eyebrow">OFFICE OF THE SA SUPPORT GROUP MOBILIZATION • KWARA STATE</span>
      <h1 class="hero-title">Grassroots mobilization, organized in one place.</h1>
      <p class="lead-copy">
        Official membership registration, group leader referral tracking, and structure coordination
        across Kwara State under the public service mandate of the Office of the Special Adviser on
        Support Group Mobilization.
      </p>

      <div class="stack-gap-sm">
        <a href="register.html" class="btn-solid-orange">Register as Member</a>
        <a href="login.html" class="btn-outline-dark">Leader & Admin Portal</a>
        <a href="register.html?role=leader" class="icon-link-row">
          <span class="icon-sq-badge">&gt;</span>
          <span>Register as a Group Leader</span>
        </a>
      </div>
    </div>
  </section>

  <section id="features" class="section-white">
    <div class="container">
      <div class="pill-strip" id="pillStrip">
        <button type="button" class="pill-tab is-active" data-target="acc-1">Key benefits</button>
        <button type="button" class="pill-tab" data-target="acc-2">Leader tools</button>
        <button type="button" class="pill-tab" data-target="acc-3">VIN & group lock</button>
        <button type="button" class="pill-tab" data-target="acc-4">Hierarchy</button>
        <button type="button" class="pill-next-btn" id="pillNextBtn" aria-label="Next tab">&gt;</button>
      </div>

      <div class="accordion-list" id="accordionContainer"></div>
    </div>
  </section>

  <section id="adverts" class="section-warm">
    <div class="container">
      <span class="eyebrow">MOBILIZATION BULLETINS</span>
      <h2 class="section-title">Active Updates & Drives</h2>
      <div id="advertsList" class="stack-gap-sm"></div>
    </div>
  </section>

  <section id="leadership" class="section-white">
    <div class="container">
      <span class="eyebrow">PUBLIC SERVICE LEADERSHIP</span>
      <h2 class="section-title">Kwara State Mobilization Mandate</h2>
      <p class="lead-copy">
        Coordinating grassroots support groups across all Local Government Areas in Kwara State.
      </p>

      <div class="grid-2">
        <article class="clean-card">
          <span class="role-tag">Executive Governor of Kwara State</span>
          <h3 style="font-size:1.08rem; margin-bottom:6px;">His Excellency, Mallam AbdulRahman AbdulRazaq (Sardauna Geri, CON)</h3>
          <p class="muted-note">Principal Patron & Executive Governor of Kwara State.</p>
        </article>

        <article class="clean-card">
          <span class="role-tag">Special Adviser • Support Group Mobilization</span>
          <h3 style="font-size:1.08rem; margin-bottom:6px;">Hon. Ibrahim Kehinde MAGAJI</h3>
          <p class="muted-note">Special Adviser on Support Group Mobilization, Kwara State Government.</p>
        </article>
      </div>
    </div>
  </section>

  <section id="structure" class="section-warm">
    <div class="container">
      <span class="eyebrow">GRASSROOTS STRUCTURE</span>
      <h2 class="section-title">LGA → Ward → Group → Member</h2>
      <p class="lead-copy" id="liveStatsText">Loading Kwara mobilization figures...</p>
      <div id="groupsDirectory" class="stack-gap-sm"></div>
    </div>
  </section>

  <div id="app-floating-dock"></div>
  <script type="module" src="js/pages/index.page.js"></script>
</body>
</html>
```

### `js/pages/index.page.js`
```javascript
import { ACCORDION_ITEMS, KWARA_LGAS } from "../data.js";
import { seedInitialData, getGroups, getMembers, getAdverts } from "../store.js";
import { mountChrome, escapeHtml } from "../ui.js";

seedInitialData();
mountChrome("");

const accordionContainer = document.getElementById("accordionContainer");
let openId = ACCORDION_ITEMS[0]?.id || null;

function renderAccordions() {
  accordionContainer.innerHTML = ACCORDION_ITEMS.map((item) => {
    const isOpen = item.id === openId;
    return `
      <div class="accordion-item">
        <button type="button" class="accordion-trigger" data-acc-id="${escapeHtml(item.id)}" aria-expanded="${isOpen}">
          <span>${escapeHtml(item.title)}</span>
          <span>${isOpen ? "⌃" : "⌄"}</span>
        </button>
        <div class="accordion-panel" ${isOpen ? "" : "hidden"}>
          <p>${escapeHtml(item.body)}</p>
        </div>
      </div>
    `;
  }).join("");

  accordionContainer.querySelectorAll(".accordion-trigger").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.accId;
      openId = openId === id ? null : id;
      renderAccordions();
    });
  });
}

renderAccordions();

const tabs = Array.from(document.querySelectorAll(".pill-tab"));
tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.remove("is-active"));
    tab.classList.add("is-active");
    openId = tab.dataset.target;
    renderAccordions();
  });
});

document.getElementById("pillNextBtn")?.addEventListener("click", () => {
  const currentIdx = tabs.findIndex((t) => t.classList.contains("is-active"));
  const nextTab = tabs[(currentIdx + 1) % tabs.length];
  nextTab?.click();
});

document.getElementById("jumpSelect")?.addEventListener("change", (e) => {
  const target = document.querySelector(e.target.value);
  target?.scrollIntoView({ behavior: "smooth" });
});

const activeAds = getAdverts().filter((a) => a.active);
document.getElementById("advertsList").innerHTML = activeAds.length
  ? activeAds.map((ad) => `
      <div class="clean-card" style="background:var(--brand-orange-tint); border-color:var(--brand-orange-border);">
        <span class="role-tag">Official Bulletin</span>
        <h3 style="font-size:1.05rem; margin-bottom:6px;">${escapeHtml(ad.title)}</h3>
        <p class="muted-note" style="margin-bottom:12px;">${escapeHtml(ad.caption)}</p>
        <a href="${escapeHtml(ad.ctaLink)}" class="btn-solid-orange btn-compact">${escapeHtml(ad.ctaText)}</a>
      </div>
    `).join("")
  : `<p class="muted-note">No active bulletins right now.</p>`;

const members = getMembers();
const groups = getGroups();
document.getElementById("liveStatsText").textContent =
  `${KWARA_LGAS.length} LGAs configured • ${groups.length} active support groups • ${members.length} registered members.`;

document.getElementById("groupsDirectory").innerHTML = groups.map((g) => `
  <div class="clean-card" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
    <div>
      <strong>${escapeHtml(g.name)}</strong>
      <p class="muted-note">${escapeHtml(g.lga)} LGA • ${escapeHtml(g.ward)} Ward • Leader: ${escapeHtml(g.leaderName)}</p>
    </div>
    <a href="register.html?groupId=${encodeURIComponent(g.id)}" class="btn-solid-orange btn-compact">Join Group</a>
  </div>
`).join("");
```

### `register.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#F97316" />
  <title>Register — Support Group APP</title>
  <link rel="manifest" href="manifest.json" />
  <link rel="stylesheet" href="css/tokens.css" />
  <link rel="stylesheet" href="css/base.css" />
  <link rel="stylesheet" href="css/components.css" />
</head>
<body>
  <div id="app-top-bar"></div>

  <section class="section-warm">
    <div class="container">
      <span class="eyebrow">MEMBERSHIP & GROUP LEADER ONBOARDING</span>
      <h1 class="section-title">Join a Support Group</h1>
      <p class="lead-copy">
        Use a leader's referral code, search for your group by name or LGA, or register as a new Group Leader.
      </p>

      <div id="feedbackBox"></div>

      <div style="display:flex; gap:10px; margin-bottom:20px; flex-wrap:wrap;">
        <button type="button" class="pill-tab is-active" id="modeMemberBtn">Member Registration</button>
        <button type="button" class="pill-tab" id="modeLeaderBtn">Register Group Leader</button>
      </div>

      <form id="memberRegForm" class="clean-card" novalidate>
        <input type="text" name="website_url" id="honeypotInput" style="display:none;" tabindex="-1" autocomplete="off" />

        <div class="form-group">
          <label class="form-label" for="referralCodeInput">Referral Code (Optional — Auto-locks Group)</label>
          <input type="text" id="referralCodeInput" class="form-control" placeholder="e.g. KWSGM-ILW-001" />
        </div>

        <div class="form-group">
          <label class="form-label" for="groupSearchInput">Search & Select Support Group</label>
          <input type="search" id="groupSearchInput" class="form-control" placeholder="Type group name, LGA, or ward..." style="margin-bottom:8px;" />
          <select id="groupSelect" class="form-control" required></select>
        </div>

        <div class="form-group">
          <label class="form-label" for="memberName">Full Name *</label>
          <input type="text" id="memberName" class="form-control" required placeholder="Enter full name" />
        </div>

        <div class="form-group">
          <label class="form-label" for="memberPhone">Phone Number *</label>
          <input type="tel" id="memberPhone" class="form-control" required placeholder="080..." />
        </div>

        <div class="form-group">
          <label class="form-label" for="memberVin">Voter's Card VIN (Compulsory & Unique) *</label>
          <input type="text" id="memberVin" class="form-control" required placeholder="Enter Voter's Identification Number" />
        </div>

        <button type="submit" class="btn-solid-orange">Complete Registration</button>
      </form>

      <form id="leaderRegForm" class="clean-card" hidden novalidate>
        <div class="form-group">
          <label class="form-label" for="leaderName">Leader Full Name *</label>
          <input type="text" id="leaderName" class="form-control" required placeholder="Enter leader full name" />
        </div>
        <div class="form-group">
          <label class="form-label" for="leaderPhone">Leader Phone Number *</label>
          <input type="tel" id="leaderPhone" class="form-control" required placeholder="080..." />
        </div>
        <div class="form-group">
          <label class="form-label" for="leaderVin">Leader Voter's Card VIN (Compulsory) *</label>
          <input type="text" id="leaderVin" class="form-control" required placeholder="Enter VIN" />
        </div>
        <div class="form-group">
          <label class="form-label" for="leaderLga">Local Government Area (LGA) *</label>
          <select id="leaderLga" class="form-control" required></select>
        </div>
        <div class="form-group">
          <label class="form-label" for="leaderWard">Ward *</label>
          <select id="leaderWard" class="form-control" required></select>
        </div>
        <div class="form-group">
          <label class="form-label" for="leaderGroupName">Grassroots Group Name *</label>
          <input type="text" id="leaderGroupName" class="form-control" required placeholder="e.g. Ilorin West Youth Mobilizers" />
        </div>
        <button type="submit" class="btn-solid-orange">Create Group & Get Referral Code</button>
      </form>

      <div id="resultCard" style="margin-top:20px;"></div>
    </div>
  </section>

  <div id="app-floating-dock"></div>
  <script type="module" src="js/pages/register.page.js"></script>
</body>
</html>
```

### `js/pages/register.page.js`
```javascript
import { KWARA_LGAS } from "../data.js";
import {
  seedInitialData,
  getGroups,
  findGroupByReferral,
  registerMember,
  createGroupAndLeader,
  setSession
} from "../store.js";
import { mountChrome, escapeHtml } from "../ui.js";

seedInitialData();
mountChrome("");

const params = new URLSearchParams(window.location.search);
const presetRole = params.get("role");
const presetRef = params.get("ref") || "";
const presetGroupId = params.get("groupId") || "";

const memberForm = document.getElementById("memberRegForm");
const leaderForm = document.getElementById("leaderRegForm");
const modeMemberBtn = document.getElementById("modeMemberBtn");
const modeLeaderBtn = document.getElementById("modeLeaderBtn");
const feedbackBox = document.getElementById("feedbackBox");
const resultCard = document.getElementById("resultCard");

const refInput = document.getElementById("referralCodeInput");
const searchInput = document.getElementById("groupSearchInput");
const groupSelect = document.getElementById("groupSelect");

function setMode(mode) {
  const isLeader = mode === "leader";
  memberForm.hidden = isLeader;
  leaderForm.hidden = !isLeader;
  modeLeaderBtn.classList.toggle("is-active", isLeader);
  modeMemberBtn.classList.toggle("is-active", !isLeader);
  feedbackBox.innerHTML = "";
  resultCard.innerHTML = "";
}

modeMemberBtn.addEventListener("click", () => setMode("member"));
modeLeaderBtn.addEventListener("click", () => setMode("leader"));
if (presetRole === "leader") setMode("leader");

function populateGroupDropdown(filterText = "", selectedId = "") {
  const q = filterText.trim().toLowerCase();
  const filtered = getGroups().filter(
    (g) =>
      !q ||
      g.name.toLowerCase().includes(q) ||
      g.lga.toLowerCase().includes(q) ||
      g.ward.toLowerCase().includes(q)
  );

  groupSelect.innerHTML = filtered.length
    ? filtered
        .map(
          (g) => `
        <option value="${escapeHtml(g.id)}" ${g.id === selectedId ? "selected" : ""}>
          ${escapeHtml(g.name)} (${escapeHtml(g.lga)} — ${escapeHtml(g.ward)})
        </option>
      `
        )
        .join("")
    : `<option value="">No matching support group found</option>`;
}

populateGroupDropdown("", presetGroupId);

if (presetRef) {
  refInput.value = presetRef;
  const matched = findGroupByReferral(presetRef);
  if (matched) {
    populateGroupDropdown("", matched.id);
    groupSelect.disabled = true;
  }
}

refInput.addEventListener("input", () => {
  const matched = findGroupByReferral(refInput.value);
  if (matched) {
    populateGroupDropdown("", matched.id);
    groupSelect.disabled = true;
  } else {
    groupSelect.disabled = false;
  }
});

searchInput.addEventListener("input", () => {
  if (!groupSelect.disabled) {
    populateGroupDropdown(searchInput.value, groupSelect.value);
  }
});

function showAlert(type, message) {
  feedbackBox.innerHTML = `<div class="alert-box ${type === "error" ? "alert-error" : "alert-success"}">${escapeHtml(message)}</div>`;
}

memberForm.addEventListener("submit", (e) => {
  e.preventDefault();
  resultCard.innerHTML = "";

  const chosenGroup = getGroups().find((g) => g.id === groupSelect.value);
  const res = registerMember({
    fullName: document.getElementById("memberName").value,
    phone: document.getElementById("memberPhone").value,
    vin: document.getElementById("memberVin").value,
    lga: chosenGroup?.lga || "",
    ward: chosenGroup?.ward || "",
    groupId: groupSelect.value,
    referralCodeUsed: refInput.value.trim().toUpperCase() || "GROUP-SEARCH",
    honeypot: document.getElementById("honeypotInput").value
  });

  if (!res.ok) {
    showAlert("error", res.error);
    return;
  }

  showAlert("success", "Registration successful. Your unique membership ID is ready.");
  memberForm.reset();
  groupSelect.disabled = false;
  populateGroupDropdown();

  const m = res.member;
  resultCard.innerHTML = `
    <div class="clean-card" style="border-color: var(--brand-orange); background: var(--brand-orange-tint);">
      <span class="role-tag">Official Membership Card</span>
      <h3 style="font-size:1.2rem; margin-bottom:6px;">${escapeHtml(m.fullName)}</h3>
      <p><strong>Membership ID:</strong> ${escapeHtml(m.memberId)}</p>
      <p><strong>Group:</strong> ${escapeHtml(m.groupName)} (${escapeHtml(m.lga)} / ${escapeHtml(m.ward)})</p>
      <p><strong>Position:</strong> ${escapeHtml(m.position)}</p>
      <p class="muted-note" style="margin-top:8px;">VIN locked to this single group record.</p>
    </div>
  `;
});

const leaderLga = document.getElementById("leaderLga");
const leaderWard = document.getElementById("leaderWard");

leaderLga.innerHTML = KWARA_LGAS.map((l) => `<option value="${escapeHtml(l.name)}">${escapeHtml(l.name)}</option>`).join("");

function syncLeaderWards() {
  const lgaObj = KWARA_LGAS.find((l) => l.name === leaderLga.value) || KWARA_LGAS[0];
  leaderWard.innerHTML = lgaObj.wards.map((w) => `<option value="${escapeHtml(w)}">${escapeHtml(w)}</option>`).join("");
}
syncLeaderWards();
leaderLga.addEventListener("change", syncLeaderWards);

leaderForm.addEventListener("submit", (e) => {
  e.preventDefault();
  resultCard.innerHTML = "";

  const res = createGroupAndLeader({
    leaderName: document.getElementById("leaderName").value,
    leaderPhone: document.getElementById("leaderPhone").value,
    vin: document.getElementById("leaderVin").value,
    lga: leaderLga.value,
    ward: leaderWard.value,
    groupName: document.getElementById("leaderGroupName").value
  });

  if (!res.ok) {
    showAlert("error", res.error);
    return;
  }

  setSession({ role: "leader", groupId: res.group.id, name: res.group.leaderName });
  showAlert("success", "Group Leader account and referral code created.");
  leaderForm.reset();

  const inviteUrl = `${window.location.origin}/register.html?ref=${encodeURIComponent(res.group.referralCode)}`;
  resultCard.innerHTML = `
    <div class="clean-card" style="border-color: var(--brand-orange); background: var(--brand-orange-tint);">
      <span class="role-tag">Group Leader Ready</span>
      <h3 style="margin-bottom:6px;">${escapeHtml(res.group.name)}</h3>
      <p><strong>Referral Code:</strong> ${escapeHtml(res.group.referralCode)}</p>
      <p class="muted-note" style="word-break:break-all; margin:6px 0 12px;">Invite Link: ${escapeHtml(inviteUrl)}</p>
      <a href="pages/leader.html" class="btn-solid-orange">Open Dedicated Leader Dashboard</a>
    </div>
  `;
});
```

### `login.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#F97316" />
  <title>Sign In — Support Group APP</title>
  <link rel="manifest" href="manifest.json" />
  <link rel="stylesheet" href="css/tokens.css" />
  <link rel="stylesheet" href="css/base.css" />
  <link rel="stylesheet" href="css/components.css" />
</head>
<body>
  <div id="app-top-bar"></div>

  <section class="section-warm">
    <div class="container">
      <span class="eyebrow">ROLE ACCESS PORTAL</span>
      <h1 class="section-title">Sign in to Support Group APP</h1>
      <p class="lead-copy">
        Access your Group Leader dashboard, Super Admin analytics, or Member ID record.
      </p>

      <div class="clean-card stack-gap-sm">
        <button type="button" class="btn-solid-orange" id="demoLeaderBtn">Continue as Group Leader (GRP-001)</button>
        <button type="button" class="btn-outline-dark" id="demoAdminBtn">Continue as Super Admin (Office of SA)</button>
        <a href="pages/member.html" class="btn-outline-dark">Lookup Member ID / Card</a>
      </div>
    </div>
  </section>

  <div id="app-floating-dock"></div>
  <script type="module" src="js/pages/login.page.js"></script>
</body>
</html>
```

### `js/pages/login.page.js`
```javascript
import { seedInitialData, getGroups, setSession } from "../store.js";
import { mountChrome } from "../ui.js";

seedInitialData();
mountChrome("");

document.getElementById("demoLeaderBtn")?.addEventListener("click", () => {
  const firstGroup = getGroups()[0];
  setSession({
    role: "leader",
    groupId: firstGroup?.id || "GRP-001",
    name: firstGroup?.leaderName || "Musa Abdullahi"
  });
  window.location.href = "pages/leader.html";
});

document.getElementById("demoAdminBtn")?.addEventListener("click", () => {
  setSession({
    role: "admin",
    name: "Office of SA Mobilization Admin"
  });
  window.location.href = "pages/admin.html";
});
```

### `pages/leader.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#F97316" />
  <title>Group Leader Dashboard — Support Group APP</title>
  <link rel="manifest" href="../manifest.json" />
  <link rel="stylesheet" href="../css/tokens.css" />
  <link rel="stylesheet" href="../css/base.css" />
  <link rel="stylesheet" href="../css/components.css" />
</head>
<body>
  <div id="app-top-bar"></div>

  <section class="section-warm">
    <div class="container">
      <span class="eyebrow">GROUP LEADER CONTROL PANEL</span>
      <h1 class="section-title" id="leaderGroupTitle">Support Group Dashboard</h1>
      <p class="lead-copy" id="leaderMeta"></p>

      <div class="clean-card" style="margin-bottom:20px; background:var(--brand-orange-tint); border-color:var(--brand-orange-border);">
        <span class="role-tag">Referral Link & Code</span>
        <p style="margin-bottom:6px;"><strong>Referral Code:</strong> <span id="refCodeDisplay"></span></p>
        <p class="muted-note" id="refLinkDisplay" style="word-break:break-all; margin-bottom:12px;"></p>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn-solid-orange btn-compact" id="copyRefBtn">Copy Invite Link</button>
          <a href="#" target="_blank" rel="noopener" class="btn-outline-dark btn-compact" id="waShareLink">Share on WhatsApp</a>
          <button type="button" class="btn-outline-dark btn-compact" id="exportGroupCsvBtn">Export Group CSV</button>
        </div>
      </div>

      <div id="leaderFeedback"></div>

      <form id="manualAddForm" class="clean-card" style="margin-bottom:24px;">
        <h2 style="font-size:1.15rem; margin-bottom:14px;">Manually Add Group Member</h2>
        <div class="form-group">
          <label class="form-label" for="mFullName">Member Full Name *</label>
          <input type="text" id="mFullName" class="form-control" required placeholder="Enter member full name" />
        </div>
        <div class="form-group">
          <label class="form-label" for="mPhone">Phone Number *</label>
          <input type="tel" id="mPhone" class="form-control" required placeholder="080..." />
        </div>
        <div class="form-group">
          <label class="form-label" for="mVin">Voter's Card VIN (Compulsory & Unique) *</label>
          <input type="text" id="mVin" class="form-control" required placeholder="Enter VIN" />
        </div>
        <button type="submit" class="btn-solid-orange">Add Member to Group</button>
      </form>

      <h2 style="font-size:1.15rem; margin-bottom:12px;">Group Members (<span id="groupMemberCount">0</span>)</h2>
      <div id="groupRoster" class="stack-gap-sm"></div>
    </div>
  </section>

  <div id="app-floating-dock"></div>
  <script type="module" src="../js/pages/leader.page.js"></script>
</body>
</html>
```

### `js/pages/leader.page.js`
```javascript
import { seedInitialData, getGroups, getMembers, getSession, registerMember, exportMembersToCsv } from "../store.js";
import { mountChrome, escapeHtml } from "../ui.js";

seedInitialData();
mountChrome("../");

const session = getSession();
const groups = getGroups();
const group = groups.find((g) => g.id === session?.groupId) || groups[0];

document.getElementById("leaderGroupTitle").textContent = group.name;
document.getElementById("leaderMeta").textContent =
  `${group.lga} LGA • ${group.ward} Ward • Leader: ${group.leaderName}`;

const inviteUrl = `${window.location.origin}/register.html?ref=${encodeURIComponent(group.referralCode)}`;
document.getElementById("refCodeDisplay").textContent = group.referralCode;
document.getElementById("refLinkDisplay").textContent = inviteUrl;

const waText = encodeURIComponent(
  `Join ${group.name} (${group.lga} LGA) under the Office of the SA Support Group Mobilization. Register with code ${group.referralCode}: ${inviteUrl}`
);
document.getElementById("waShareLink").href = `https://wa.me/?text=${waText}`;

document.getElementById("copyRefBtn")?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(inviteUrl);
    alert("Referral invite link copied.");
  } catch {
    alert(inviteUrl);
  }
});

const feedback = document.getElementById("leaderFeedback");
const rosterEl = document.getElementById("groupRoster");
const countEl = document.getElementById("groupMemberCount");

function renderRoster() {
  const list = getMembers().filter((m) => m.groupId === group.id);
  countEl.textContent = String(list.length);
  rosterEl.innerHTML = list.length
    ? list
        .map(
          (m) => `
        <div class="clean-card">
          <strong>${escapeHtml(m.fullName)}</strong> <span class="muted-note">(${escapeHtml(m.memberId)})</span>
          <p class="muted-note">Phone: ${escapeHtml(m.phone)} • VIN: ${escapeHtml(m.vin)}</p>
        </div>
      `
        )
        .join("")
    : `<p class="muted-note">No members registered in this group yet.</p>`;
}

renderRoster();

document.getElementById("exportGroupCsvBtn")?.addEventListener("click", () => {
  const list = getMembers().filter((m) => m.groupId === group.id);
  exportMembersToCsv(`${group.referralCode}-members.csv`, list);
});

document.getElementById("manualAddForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  feedback.innerHTML = "";

  const res = registerMember({
    fullName: document.getElementById("mFullName").value,
    phone: document.getElementById("mPhone").value,
    vin: document.getElementById("mVin").value,
    lga: group.lga,
    ward: group.ward,
    groupId: group.id,
    referralCodeUsed: `LEADER-MANUAL:${group.referralCode}`,
    enforceCooldown: false
  });

  if (!res.ok) {
    feedback.innerHTML = `<div class="alert-box alert-error">${escapeHtml(res.error)}</div>`;
    return;
  }

  feedback.innerHTML = `<div class="alert-box alert-success">Added ${escapeHtml(res.member.fullName)} (${escapeHtml(res.member.memberId)}).</div>`;
  e.target.reset();
  renderRoster();
});
```

### `pages/admin.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#F97316" />
  <title>Super Admin Dashboard — Support Group APP</title>
  <link rel="manifest" href="../manifest.json" />
  <link rel="stylesheet" href="../css/tokens.css" />
  <link rel="stylesheet" href="../css/base.css" />
  <link rel="stylesheet" href="../css/components.css" />
</head>
<body>
  <div id="app-top-bar"></div>

  <section class="section-warm">
    <div class="container">
      <span class="eyebrow">OFFICE OF THE SA SUPPORT GROUP MOBILIZATION</span>
      <h1 class="section-title">Super Admin Overview</h1>

      <div class="grid-3" style="margin-bottom:24px;">
        <div class="clean-card">
          <p class="muted-note">Total Members</p>
          <p class="stat-value" id="kpiMembers">0</p>
        </div>
        <div class="clean-card">
          <p class="muted-note">Active Groups</p>
          <p class="stat-value" id="kpiGroups">0</p>
        </div>
        <div class="clean-card">
          <p class="muted-note">Kwara LGAs</p>
          <p class="stat-value" id="kpiLgas">16</p>
        </div>
      </div>

      <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:20px;">
        <button type="button" class="btn-solid-orange btn-compact" id="exportAllCsvBtn">Export All Members CSV</button>
        <button type="button" class="btn-outline-dark btn-compact" id="resetDemoBtn">Reset Sample Data</button>
      </div>

      <div class="form-group">
        <input type="search" id="adminSearchInput" class="form-control" placeholder="Search members by name, VIN, LGA, or group..." />
      </div>

      <div id="adminMembersList" class="stack-gap-sm" style="margin-bottom:28px;"></div>

      <div class="clean-card">
        <h2 style="font-size:1.15rem; margin-bottom:12px;">Publish Bulletin / Advert</h2>
        <form id="adForm">
          <div class="form-group">
            <label class="form-label" for="adTitle">Title *</label>
            <input type="text" id="adTitle" class="form-control" required placeholder="Announcement headline" />
          </div>
          <div class="form-group">
            <label class="form-label" for="adCaption">Message *</label>
            <textarea id="adCaption" class="form-control" rows="2" required placeholder="Short mobilization notice"></textarea>
          </div>
          <button type="submit" class="btn-solid-orange">Publish Bulletin</button>
        </form>
      </div>
    </div>
  </section>

  <div id="app-floating-dock"></div>
  <script type="module" src="../js/pages/admin.page.js"></script>
</body>
</html>
```

### `js/pages/admin.page.js`
```javascript
import { KWARA_LGAS } from "../data.js";
import { seedInitialData, getMembers, getGroups, addAdvert, exportMembersToCsv, resetAllData } from "../store.js";
import { mountChrome, escapeHtml } from "../ui.js";

seedInitialData();
mountChrome("../");

document.getElementById("kpiLgas").textContent = String(KWARA_LGAS.length);
document.getElementById("kpiGroups").textContent = String(getGroups().length);

const listEl = document.getElementById("adminMembersList");
const searchEl = document.getElementById("adminSearchInput");

function renderMembers() {
  const members = getMembers();
  document.getElementById("kpiMembers").textContent = String(members.length);

  const q = searchEl.value.trim().toLowerCase();
  const filtered = members.filter(
    (m) =>
      !q ||
      m.fullName.toLowerCase().includes(q) ||
      m.vin.toLowerCase().includes(q) ||
      m.lga.toLowerCase().includes(q) ||
      m.groupName.toLowerCase().includes(q)
  );

  listEl.innerHTML = filtered.length
    ? filtered
        .map(
          (m) => `
        <div class="clean-card">
          <strong>${escapeHtml(m.fullName)}</strong> <span class="muted-note">• ${escapeHtml(m.memberId)}</span>
          <p class="muted-note">Group: ${escapeHtml(m.groupName)} (${escapeHtml(m.lga)} / ${escapeHtml(m.ward)})</p>
          <p class="muted-note">VIN: ${escapeHtml(m.vin)} • Phone: ${escapeHtml(m.phone)}</p>
        </div>
      `
        )
        .join("")
    : `<p class="muted-note">No matching member records.</p>`;
}

renderMembers();
searchEl.addEventListener("input", renderMembers);

document.getElementById("exportAllCsvBtn")?.addEventListener("click", () => {
  exportMembersToCsv("kwara-support-group-members.csv", getMembers());
});

document.getElementById("resetDemoBtn")?.addEventListener("click", () => {
  resetAllData();
  renderMembers();
  alert("Sample data restored.");
});

document.getElementById("adForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  addAdvert({
    title: document.getElementById("adTitle").value,
    caption: document.getElementById("adCaption").value
  });
  e.target.reset();
  alert("Bulletin published to home page.");
});
```

### `pages/member.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#F97316" />
  <title>Member Lookup — Support Group APP</title>
  <link rel="manifest" href="../manifest.json" />
  <link rel="stylesheet" href="../css/tokens.css" />
  <link rel="stylesheet" href="../css/base.css" />
  <link rel="stylesheet" href="../css/components.css" />
</head>
<body>
  <div id="app-top-bar"></div>

  <section class="section-warm">
    <div class="container">
      <span class="eyebrow">MEMBER RECORD LOOKUP</span>
      <h1 class="section-title">Check Membership Status</h1>
      <p class="lead-copy">Enter your Voter's Card VIN or Membership ID to view your registered group.</p>

      <div class="clean-card" style="margin-bottom:20px;">
        <div class="form-group">
          <label class="form-label" for="lookupQuery">VIN or Membership ID</label>
          <input type="text" id="lookupQuery" class="form-control" placeholder="e.g. 90F5128492017463821 or KW-SGM-ILW-000101" />
        </div>
        <button type="button" class="btn-solid-orange" id="lookupBtn">Find Member Card</button>
      </div>

      <div id="lookupResult"></div>
    </div>
  </section>

  <div id="app-floating-dock"></div>
  <script type="module">
    import { seedInitialData, getMembers, normalizeVin } from "../js/store.js";
    import { mountChrome, escapeHtml } from "../js/ui.js";

    seedInitialData();
    mountChrome("../");

    document.getElementById("lookupBtn")?.addEventListener("click", () => {
      const raw = document.getElementById("lookupQuery").value.trim();
      const normVin = normalizeVin(raw);
      const match = getMembers().find(
        (m) => m.memberId.toUpperCase() === raw.toUpperCase() || normalizeVin(m.vin) === normVin
      );

      const out = document.getElementById("lookupResult");
      if (!match) {
        out.innerHTML = `<div class="alert-box alert-error">No member record found for that VIN or Membership ID.</div>`;
        return;
      }

      out.innerHTML = `
        <div class="clean-card" style="background:var(--brand-orange-tint); border-color:var(--brand-orange);">
          <span class="role-tag">Verified Registered Member</span>
          <h3 style="font-size:1.2rem; margin-bottom:6px;">${escapeHtml(match.fullName)}</h3>
          <p><strong>Membership ID:</strong> ${escapeHtml(match.memberId)}</p>
          <p><strong>Group:</strong> ${escapeHtml(match.groupName)} (${escapeHtml(match.lga)} / ${escapeHtml(match.ward)})</p>
          <p><strong>Position:</strong> ${escapeHtml(match.position)}</p>
          <p class="muted-note" style="margin-top:8px;">VIN locked to this group.</p>
        </div>
      `;
    });
  </script>
</body>
</html>
```

### `pages/info.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#F97316" />
  <title>About & Privacy — Support Group APP</title>
  <link rel="manifest" href="../manifest.json" />
  <link rel="stylesheet" href="../css/tokens.css" />
  <link rel="stylesheet" href="../css/base.css" />
  <link rel="stylesheet" href="../css/components.css" />
</head>
<body>
  <div id="app-top-bar"></div>

  <section class="section-warm">
    <div class="container stack-gap-md">
      <div>
        <span class="eyebrow">PUBLIC SERVICE MANDATE</span>
        <h1 class="section-title">Office of the SA Support Group Mobilization</h1>
        <p class="lead-copy">
          Serving grassroots support groups across Kwara State under the leadership of His Excellency,
          Mallam AbdulRahman AbdulRazaq (Sardauna Geri, CON), Executive Governor of Kwara State, and
          Hon. Ibrahim Kehinde MAGAJI, Special Adviser on Support Group Mobilization.
        </p>
      </div>

      <div class="clean-card">
        <h2 style="font-size:1.1rem; margin-bottom:8px;">Data Privacy & Single-Group Integrity</h2>
        <p class="muted-note">
          Voter's Card VINs are normalized and enforced uniquely across the platform so each citizen is
          registered once without duplicate entries or multi-group conflicts, in alignment with the
          Nigeria Data Protection Act (NDPA 2023).
        </p>
      </div>
    </div>
  </section>

  <div id="app-floating-dock"></div>
  <script type="module">
    import { seedInitialData } from "../js/store.js";
    import { mountChrome } from "../js/ui.js";
    seedInitialData();
    mountChrome("../");
  </script>
</body>
</html>
```