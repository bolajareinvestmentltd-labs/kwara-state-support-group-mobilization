import { APP_CONFIG } from "./config.js";

let csrfToken;

function apiUrl(path) {
  return `${APP_CONFIG.apiBaseUrl.replace(/\/$/, "")}${path}`;
}

async function getCsrfToken() {
  if (!csrfToken) {
    const response = await fetch(apiUrl("/api/auth/csrf"), {
      credentials: "include",
      headers: { Accept: "application/json" }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.csrfToken) {
      throw new Error(payload.error || "Could not establish a secure session token.");
    }
    csrfToken = payload.csrfToken;
  }
  return csrfToken;
}

export async function apiRequest(path, { method = "GET", body, headers = {}, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");
  if (body && !(body instanceof FormData)) requestHeaders.set("Content-Type", "application/json");

  const upperMethod = method.toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(upperMethod)) {
    requestHeaders.set("X-CSRF-Token", await getCsrfToken());
  }

  const response = await fetch(apiUrl(path), {
    ...options,
    method: upperMethod,
    credentials: "include",
    headers: requestHeaders,
    body: body && !(body instanceof FormData) ? JSON.stringify(body) : body
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) csrfToken = undefined;
    throw new Error(payload?.error || `Request failed (${response.status}).`);
  }
  return payload;
}

export async function getCurrentUser() {
  const result = await apiRequest("/api/auth/me");
  return result.user || null;
}

export async function login(username, password, rememberMe = false) {
  csrfToken = undefined;
  return apiRequest("/api/auth/login", { method: "POST", body: { username, password, rememberMe } });
}

export async function logout() {
  const result = await apiRequest("/api/auth/logout", { method: "POST", body: {} });
  csrfToken = undefined;
  return result;
}

export async function downloadCsv(path, filename) {
  const response = await fetch(apiUrl(path), { credentials: "include" });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || `CSV export failed (${response.status}).`);
  }
  const blob = await response.blob();
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function uploadedAssetUrl(path) {
  if (!path) return "";
  if (/^https:\/\//i.test(path)) return path;
  return apiUrl(path.startsWith("/") ? path : `/${path}`);
}
