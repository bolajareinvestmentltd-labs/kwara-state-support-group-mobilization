import { OFFICE_INFO } from "./data.js";
import { APP_CONFIG } from "./config.js";

const THEME_STORAGE_KEY = "sgm-theme";

function getInitialTheme() {
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
  } catch (error) {
    console.warn("Theme preference could not be read from local storage.", error);
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll(".theme-toggle").forEach((button) => {
    const isDark = theme === "dark";
    button.textContent = isDark ? "☀" : "☾";
    button.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
    button.setAttribute("aria-pressed", String(isDark));
    button.title = `Switch to ${isDark ? "light" : "dark"} theme`;
  });
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = theme === "dark" ? "#111827" : "#F97316";
}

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
  let theme = getInitialTheme();
  applyTheme(theme);
  const topEl = document.getElementById("app-top-bar");
  const dockEl = document.getElementById("app-floating-dock");

  if (topEl) {
    topEl.className = "top-bar";
    topEl.innerHTML = `
      <div class="container top-bar-inner">
        <div class="official-mark official-mark-apc" aria-label="${APP_CONFIG.branding.apcLogo ? "Official APC logo" : "APC logo placeholder; official asset pending"}">
          ${APP_CONFIG.branding.apcLogo
            ? `<img src="${escapeHtml(APP_CONFIG.branding.apcLogo)}" alt="Official APC logo" />`
            : '<span aria-hidden="true">APC<br><small>logo asset pending</small></span>'}
        </div>
        <a href="${rootPrefix}index.html" class="brand-lockup">
          ${renderAppLogoSvg(38)}
          <span class="brand-text">
            <span class="brand-name">${escapeHtml(OFFICE_INFO.appName)}</span>
            <span class="brand-sub">${escapeHtml(OFFICE_INFO.appSubtitle)}</span>
          </span>
        </a>
        <div class="official-mark official-mark-kwara" aria-label="${APP_CONFIG.branding.kwaraLogo ? "Kwara State official logo" : "Kwara State crest placeholder; official asset pending"}">
          ${APP_CONFIG.branding.kwaraLogo
            ? `<img src="${escapeHtml(APP_CONFIG.branding.kwaraLogo)}" alt="Kwara State official logo" />`
            : '<span aria-hidden="true">KWARA<br><small>crest asset pending</small></span>'}
        </div>
        <button type="button" class="theme-toggle" id="themeToggleBtn" aria-label="Switch theme"></button>
        <button type="button" class="hamburger-btn" id="openDrawerBtn" aria-label="Open navigation menu">
          ${renderApcHamburgerSvg(24)}
        </button>
      </div>
    `;
    applyTheme(theme);
    document.getElementById("themeToggleBtn")?.addEventListener("click", () => {
      theme = theme === "dark" ? "light" : "dark";
      applyTheme(theme);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch (error) {
        console.warn("Theme preference could not be saved to local storage.", error);
      }
    });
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

      <div class="sheet-backdrop drawer-backdrop" id="drawerSheet" hidden>
        <div class="sheet-card drawer-card" role="dialog" aria-modal="true" aria-label="Navigation Menu">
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
            <a class="btn-solid-orange" href="${rootPrefix}register.html?flow=referral#referralCodeInput">Join with Referral Code</a>
            <a class="btn-outline-dark" href="${rootPrefix}register.html?flow=search#groupSearchInput">Find My Group</a>
            <a class="btn-outline-dark" href="${rootPrefix}pages/member.html">Check My Member ID</a>
          </div>
        </div>
      </div>
    `;
  }

  if (dockEl && !document.querySelector(".site-footer")) {
    const footer = document.createElement("footer");
    footer.className = "site-footer";
    footer.innerHTML = `
      <div class="container site-footer-inner">
        <span>© ${new Date().getFullYear()} Office of the SA Support Group Mobilization</span>
        <span>Developed by <a href="https://jclabs-portfolio.vercel.app/" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Jares Choice Labs</a></span>
      </div>
    `;
    dockEl.before(footer);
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
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeDrawer();
      closeQuick();
    }
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register(`${rootPrefix}sw.js`).catch((error) => {
      console.error("Service worker registration failed.", error);
    });
  }
}
