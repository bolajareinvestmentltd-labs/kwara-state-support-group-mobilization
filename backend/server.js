import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(backendDir, "..");
const databasePath = path.resolve(backendDir, process.env.DATABASE_PATH || "./data/support-group.sqlite");
const uploadDir = path.resolve(backendDir, process.env.UPLOAD_DIR || "./uploads");
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
const publicBaseUrl = String(process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://127.0.0.1:${port}`).replace(/\/$/, "");
const sessionHours = Math.max(1, Number(process.env.SESSION_HOURS || 8));
const rememberSessionDays = Math.min(30, Math.max(1, Number(process.env.REMEMBER_SESSION_DAYS || 14)));
const resendApiKey = String(process.env.RESEND_API_KEY || "");
const emailFrom = String(process.env.EMAIL_FROM || "");
const maxLogoBytes = Math.min(5 * 1024 * 1024, Math.max(1024, Number(process.env.MAX_LOGO_BYTES || 2 * 1024 * 1024)));
const sessionCookie = "sgm_session";
const csrfCookie = "sgm_csrf";
const allowedOrigins = new Set((process.env.FRONTEND_ORIGIN || `${publicBaseUrl},http://127.0.0.1:${port},http://localhost:${port}`)
  .split(",").map((origin) => origin.trim()).filter(Boolean));
const app = express();

await mkdir(path.dirname(databasePath), { recursive: true });
await mkdir(uploadDir, { recursive: true });

const db = new DatabaseSync(databasePath);
db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
db.exec(await readFile(path.join(backendDir, "schema.sql"), "utf8"));
const userColumns = new Set(db.prepare("PRAGMA table_info(users)").all().map((column) => column.name));
if (!userColumns.has("email")) db.exec("ALTER TABLE users ADD COLUMN email TEXT");
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique
  ON users(lower(email)) WHERE email IS NOT NULL AND trim(email) <> '';
  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_password_reset_user ON password_reset_tokens(user_id);
`);
db.exec(`CREATE TABLE IF NOT EXISTS hierarchy_metadata (id INTEGER PRIMARY KEY CHECK(id=1), authoritative INTEGER NOT NULL DEFAULT 0);`);
db.prepare("INSERT OR IGNORE INTO hierarchy_metadata (id, authoritative) VALUES (1, 0)").run();

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const normalizeVin = (value = "") => String(value).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
const normalizePhone = (value = "") => {
  const digits = String(value).replace(/\D/g, "");
  return digits.startsWith("234") && digits.length === 13 ? `0${digits.slice(3)}` : digits;
};
function normalizeEmail(value = "") {
  const email = String(value).trim().toLowerCase();
  if (!email) return "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail(400, "Enter a valid recovery email address.");
  }
  return email;
}
const passwordHash = (password) => {
  const salt = randomBytes(16);
  const digest = scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${digest.toString("hex")}`;
};
function verifyPassword(password, encoded) {
  const [saltHex, digestHex] = String(encoded || "").split(":");
  if (!saltHex || !digestHex) return false;
  const expected = Buffer.from(digestHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
function validateVin(value) {
  const vin = normalizeVin(value);
  if (!/^[A-Z0-9]{10,22}$/.test(vin) || /^(.)\1+$/.test(vin) || /(?:0123456789|1234567890|9876543210)/.test(vin)) {
    return null;
  }
  return vin;
}
function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}
function safeUser(row) {
  return row ? {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    groupId: row.group_id
  } : null;
}
function getGroupRow(groupId) {
  return db.prepare(`
    SELECT g.*, d.name AS district_name, l.name AS lga_name, l.code AS lga_code,
      w.name AS ward_name, p.name AS polling_unit_name, p.code AS polling_unit_code,
      u.display_name AS leader_name, u.username AS leader_phone
    FROM groups g
    LEFT JOIN districts d ON d.id = g.district_id
    LEFT JOIN lgas l ON l.id = g.lga_id
    LEFT JOIN wards w ON w.id = g.ward_id
    LEFT JOIN polling_units p ON p.id = g.polling_unit_id
    LEFT JOIN users u ON u.id = g.leader_id
    WHERE g.id = ?
  `).get(groupId);
}
function publicGroup(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    senatorialDistrict: row.district_name || "",
    lga: row.lga_name || "",
    lgaCode: row.lga_code || "",
    ward: row.ward_name || "",
    pollingUnit: row.polling_unit_code || row.polling_unit_name || "",
    pollingUnitName: row.polling_unit_name || "",
    logoUrl: row.logo_url || "",
    referralCode: row.referral_code,
    status: row.status,
    leaderName: row.leader_name || "",
    createdAt: row.created_at
  };
}
function lookupLocation({ district, lga, ward, pollingUnit }) {
  if (!district || !lga || !ward) return fail(400, "Select a valid Senatorial District, LGA, and ward.");
  const location = db.prepare(`
    SELECT d.id AS district_id, d.name AS district_name,
      l.id AS lga_id, l.name AS lga_name, l.code AS lga_code,
      w.id AS ward_id, w.name AS ward_name,
      p.id AS polling_unit_id, p.name AS polling_unit_name, p.code AS polling_unit_code
    FROM districts d
    JOIN lgas l ON l.district_id = d.id
    JOIN wards w ON w.lga_id = l.id
    LEFT JOIN polling_units p ON p.ward_id = w.id AND (? != '' AND (p.code = ? OR p.name = ?))
    WHERE d.name = ? AND l.name = ? AND w.name = ?
  `).get(pollingUnit || "", pollingUnit || "", pollingUnit || "", district, lga, ward);
  if (!location || (pollingUnit && !location.polling_unit_id)) {
    return fail(400, "The selected location is not present in the configured hierarchy.");
  }
  return location;
}
function locationGroupFields(row) {
  return {
    district_id: row.district_id,
    lga_id: row.lga_id,
    ward_id: row.ward_id,
    polling_unit_id: row.polling_unit_id || null
  };
}

async function seedHierarchyFile() {
  const contents = JSON.parse(await readFile(path.join(backendDir, "seed", "hierarchy.json"), "utf8"));
  const existing = db.prepare("SELECT COUNT(*) AS count FROM districts").get().count;
  if (existing > 0) return;
  const insertDistrict = db.prepare("INSERT INTO districts (name) VALUES (?)");
  const insertLga = db.prepare("INSERT INTO lgas (district_id, code, name) VALUES (?, ?, ?)");
  const insertWard = db.prepare("INSERT INTO wards (lga_id, code, name) VALUES (?, ?, ?)");
  const insertPollingUnit = db.prepare("INSERT INTO polling_units (ward_id, code, name) VALUES (?, ?, ?)");
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const district of contents.districts || []) {
      const districtResult = insertDistrict.run(district.name);
      for (const lga of district.lgas || []) {
        const lgaResult = insertLga.run(Number(districtResult.lastInsertRowid), lga.code, lga.name);
        for (const ward of lga.wards || []) {
          const wardResult = insertWard.run(Number(lgaResult.lastInsertRowid), ward.code, ward.name);
          for (const unit of ward.pollingUnits || []) {
            insertPollingUnit.run(Number(wardResult.lastInsertRowid), unit.code, unit.name);
          }
        }
      }
    }
    db.prepare("UPDATE hierarchy_metadata SET authoritative = ? WHERE id = 1").run(contents.authoritative ? 1 : 0);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function bootstrapAdmin() {
  const username = String(process.env.ADMIN_USERNAME || "").trim();
  const password = String(process.env.ADMIN_PASSWORD || "");
  const email = normalizeEmail(process.env.ADMIN_EMAIL || "");
  if (!username || password.length < 16 || password === "replace-with-a-random-password-of-at-least-16-characters") {
    throw new Error("Set ADMIN_USERNAME and a unique ADMIN_PASSWORD of at least 16 characters in backend/.env before starting.");
  }
  const current = db.prepare("SELECT id, email FROM users WHERE username = ?").get(username);
  if (!current) {
    db.prepare("INSERT INTO users (id, username, display_name, email, password_hash, role) VALUES (?, ?, ?, ?, ?, 'admin')")
      .run(randomUUID(), username, "Super Admin", email || null, passwordHash(password));
  } else if (email && !current.email) {
    db.prepare("UPDATE users SET email = ? WHERE id = ?").run(email, current.id);
  }
}

async function sendPasswordResetEmail(email, resetUrl) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [email],
      subject: "Reset your Support Group APP password",
      text: `Use this one-time link to reset your password. It expires in 30 minutes: ${resetUrl}\n\nIf you did not request this, ignore this email.`,
      html: `<p>Use this one-time link to reset your password. It expires in 30 minutes.</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, ignore this email.</p>`
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`Email delivery provider returned HTTP ${response.status}.`);
}

await seedHierarchyFile();
bootstrapAdmin();

app.disable("x-powered-by");
app.set("trust proxy", process.env.TRUST_PROXY === "1" ? 1 : false);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      mediaSrc: ["'self'", "blob:", "https:"],
      connectSrc: ["'self'", ...allowedOrigins],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS."));
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "X-CSRF-Token"]
}));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use((req, res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("origin");
    if (origin && !allowedOrigins.has(origin)) return res.status(403).json({ error: "Request origin is not allowed." });
  }
  next();
});

const apiLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please retry later." }
});
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please wait before trying again." }
});
const passwordResetLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many recovery attempts. Please wait before trying again." }
});
const registerLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many registration requests. Please wait before trying again." }
});
app.use("/api", apiLimit);

function issueCsrf(res, priorToken = "") {
  const token = priorToken || randomBytes(32).toString("base64url");
  res.cookie(csrfCookie, token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/"
  });
  return token;
}
function csrfRequired(req, res, next) {
  const cookieToken = req.cookies[csrfCookie];
  const headerToken = req.get("x-csrf-token");
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: "Request security token is missing or invalid. Reload and retry." });
  }
  next();
}
function loadSession(req, res, next) {
  const rawToken = req.cookies[sessionCookie];
  if (!rawToken) return next();
  const session = db.prepare(`
    SELECT s.csrf_token, s.expires_at, u.*
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(sha256(rawToken));
  if (!session || session.expires_at <= Date.now() || !session.active) {
    if (session) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(rawToken));
    res.clearCookie(sessionCookie, { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    return next();
  }
  req.auth = { user: safeUser(session), csrfToken: session.csrf_token };
  next();
}
app.use(loadSession);
function requireAuth(req, res, next) {
  if (!req.auth) return res.status(401).json({ error: "Sign in is required." });
  next();
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth) return res.status(401).json({ error: "Sign in is required." });
    if (!roles.includes(req.auth.user.role)) return res.status(403).json({ error: "This account is not authorized for this operation." });
    next();
  };
}
function requireSessionCsrf(req, res, next) {
  if (req.auth && req.auth.csrfToken !== req.get("x-csrf-token")) {
    return res.status(403).json({ error: "Session security token is invalid. Reload and retry." });
  }
  return csrfRequired(req, res, next);
}
const adminOnly = [requireAuth, requireRole("admin")];
const adminMutation = [requireAuth, requireRole("admin"), requireSessionCsrf];
const leaderOnly = [requireAuth, requireRole("leader")];
const leaderMutation = [requireAuth, requireRole("leader"), requireSessionCsrf];
const publicMutation = [requireSessionCsrf];

app.get("/api/health", (req, res) => res.json({ ok: true, service: "support-group-app", time: new Date().toISOString() }));
app.get("/api/auth/csrf", (req, res) => res.json({ csrfToken: issueCsrf(res, req.cookies[csrfCookie]) }));
app.get("/api/auth/me", (req, res) => res.json({ user: req.auth?.user || null }));

app.post("/api/auth/login", authLimit, csrfRequired, (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  if (!username || !password) return res.status(400).json({ error: "Enter your account name and password." });
  const user = db.prepare("SELECT * FROM users WHERE username = ? AND active = 1").get(username);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: "Account name or password is incorrect." });
  }
  if (user.role === "leader") {
    const group = db.prepare("SELECT status FROM groups WHERE id = ?").get(user.group_id);
    if (!group || group.status !== "Active") return res.status(403).json({ error: "Leader access is unavailable until the group is approved." });
  }

  const token = randomBytes(32).toString("base64url");
  const csrfToken = issueCsrf(res, req.cookies[csrfCookie]);
  const rememberMe = req.body?.rememberMe === true;
  const durationMs = rememberMe
    ? rememberSessionDays * 24 * 60 * 60 * 1000
    : sessionHours * 60 * 60 * 1000;
  const expiresAt = Date.now() + durationMs;
  db.prepare("INSERT INTO sessions (token_hash, user_id, csrf_token, expires_at) VALUES (?, ?, ?, ?)")
    .run(sha256(token), user.id, csrfToken, expiresAt);
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/"
  };
  if (rememberMe) cookieOptions.maxAge = durationMs;
  res.cookie(sessionCookie, token, cookieOptions);
  return res.json({ user: safeUser(user) });
});

app.post("/api/auth/password/forgot", passwordResetLimit, ...publicMutation, async (req, res) => {
  if (!resendApiKey || !emailFrom) {
    return res.status(503).json({ error: "Email recovery is not configured. Contact the system administrator." });
  }
  const email = normalizeEmail(req.body?.email || "");
  if (!email) return res.status(400).json({ error: "Enter the recovery email address for your account." });

  const user = db.prepare("SELECT id, email FROM users WHERE lower(email) = ? AND active = 1").get(email);
  db.prepare("DELETE FROM password_reset_tokens WHERE expires_at <= ?").run(Date.now());
  if (user) {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = sha256(token);
    db.prepare("DELETE FROM password_reset_tokens WHERE user_id = ?").run(user.id);
    db.prepare("INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
      .run(tokenHash, user.id, Date.now() + 30 * 60 * 1000);
    const resetUrl = `${publicBaseUrl}/reset-password.html?token=${encodeURIComponent(token)}`;
    try {
      await sendPasswordResetEmail(user.email, resetUrl);
    } catch (error) {
      db.prepare("DELETE FROM password_reset_tokens WHERE token_hash = ?").run(tokenHash);
      console.error("Password reset email delivery failed.", { userId: user.id, error: error.message });
    }
  }
  return res.json({ message: "If an active account uses that email, a password reset link will be sent." });
});

app.post("/api/auth/password/reset", passwordResetLimit, ...publicMutation, (req, res) => {
  const token = String(req.body?.token || "").trim();
  const password = String(req.body?.password || "");
  if (password.length < 12 || password.length > 128) {
    return res.status(400).json({ error: "Choose a password between 12 and 128 characters." });
  }
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    return res.status(400).json({ error: "This password-reset link is invalid or expired. Request a new one." });
  }
  const tokenHash = sha256(token);
  const reset = db.prepare(`
    SELECT t.user_id, t.expires_at
    FROM password_reset_tokens t JOIN users u ON u.id = t.user_id
    WHERE t.token_hash = ? AND u.active = 1
  `).get(tokenHash);
  if (!reset || reset.expires_at <= Date.now()) {
    if (reset) db.prepare("DELETE FROM password_reset_tokens WHERE token_hash = ?").run(tokenHash);
    return res.status(400).json({ error: "This password-reset link is invalid or expired. Request a new one." });
  }
  transaction(() => {
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ? AND active = 1")
      .run(passwordHash(password), reset.user_id);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(reset.user_id);
    db.prepare("DELETE FROM password_reset_tokens WHERE user_id = ?").run(reset.user_id);
  });
  res.clearCookie(sessionCookie, { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  return res.json({ ok: true });
});

app.post("/api/auth/logout", requireSessionCsrf, (req, res) => {
  const token = req.cookies[sessionCookie];
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
  res.clearCookie(sessionCookie, { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  issueCsrf(res);
  return res.json({ ok: true });
});

app.get("/api/hierarchy", (req, res) => {
  const districts = db.prepare("SELECT id, name FROM districts ORDER BY name").all().map((district) => ({
    name: district.name,
    lgas: db.prepare("SELECT id, code, name FROM lgas WHERE district_id = ? ORDER BY name").all(district.id).map((lga) => ({
      code: lga.code,
      name: lga.name,
      wards: db.prepare("SELECT id, code, name FROM wards WHERE lga_id = ? ORDER BY name").all(lga.id).map((ward) => ({
        code: ward.code,
        name: ward.name,
        pollingUnits: db.prepare("SELECT code, name FROM polling_units WHERE ward_id = ? ORDER BY name").all(ward.id)
      }))
    }))
  }));
  const metadata = db.prepare("SELECT authoritative FROM hierarchy_metadata WHERE id = 1").get();
  return res.json({ hierarchy: { authoritative: Boolean(metadata?.authoritative), districts } });
});

app.get("/api/groups", (req, res) => {
  const filters = {
    q: String(req.query.q || "").trim(),
    district: String(req.query.senatorialDistrict || "").trim(),
    lga: String(req.query.lga || "").trim(),
    ward: String(req.query.ward || "").trim(),
    pollingUnit: String(req.query.pollingUnit || "").trim(),
    category: String(req.query.category || "").trim(),
    status: "Active"
  };
  const clauses = [];
  const params = [];
  if (filters.status) { clauses.push("g.status = ?"); params.push(filters.status); }
  if (filters.district) { clauses.push("d.name = ?"); params.push(filters.district); }
  if (filters.lga) { clauses.push("l.name = ?"); params.push(filters.lga); }
  if (filters.ward) { clauses.push("w.name = ?"); params.push(filters.ward); }
  if (filters.pollingUnit) { clauses.push("(p.code = ? OR p.name = ?)"); params.push(filters.pollingUnit, filters.pollingUnit); }
  if (filters.category) { clauses.push("g.category = ?"); params.push(filters.category); }
  if (filters.q) {
    const term = `%${filters.q}%`;
    clauses.push("(g.name LIKE ? OR g.category LIKE ? OR d.name LIKE ? OR l.name LIKE ? OR w.name LIKE ? OR p.name LIKE ? OR p.code LIKE ?)");
    params.push(term, term, term, term, term, term, term);
  }
  const rows = db.prepare(`
    SELECT g.id FROM groups g
    LEFT JOIN districts d ON d.id=g.district_id
    LEFT JOIN lgas l ON l.id=g.lga_id
    LEFT JOIN wards w ON w.id=g.ward_id
    LEFT JOIN polling_units p ON p.id=g.polling_unit_id
    ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
    ORDER BY g.name LIMIT 1000
  `).all(...params);
  return res.json({ groups: rows.map((row) => publicGroup(getGroupRow(row.id))) });
});

app.get("/api/adverts", (req, res) => {
  const rows = db.prepare("SELECT * FROM adverts WHERE active=1 ORDER BY created_at DESC LIMIT 100").all();
  return res.json({ adverts: rows.map((row) => ({
    id: row.id, title: row.title, caption: row.caption, mediaUrl: row.media_url || "",
    mediaType: row.media_type, ctaText: row.cta_text, ctaLink: row.cta_link, active: Boolean(row.active)
  })) });
});

function checkHoneypot(req) {
  if (String(req.body?.honeypot || req.body?.website_url || "").trim()) fail(400, "Automated submission blocked.");
}
function createMemberId(location) {
  const lgaCode = location?.lga_code || "KWS";
  const sequence = db.prepare(`
    INSERT INTO member_id_counters (lga_code, next_value) VALUES (?, 2)
    ON CONFLICT(lga_code) DO UPDATE SET next_value = next_value + 1
    RETURNING next_value - 1 AS allocated
  `).get(lgaCode).allocated;
  return `KW-SGM-${lgaCode}-${String(sequence).padStart(6, "0")}`;
}
function insertMember({ fullName, phone, vin, group, location, referralCodeUsed, position = "Member", role = "member" }) {
  const name = String(fullName || "").trim();
  const cleanPhone = normalizePhone(phone);
  const cleanVin = validateVin(vin);
  if (name.length < 2 || name.length > 120) fail(400, "Enter a valid full name.");
  if (!/^\d{10,15}$/.test(cleanPhone)) fail(400, "Enter a valid phone number.");
  if (!cleanVin) fail(400, "Enter a valid VIN format.");
  if (db.prepare("SELECT 1 FROM members WHERE vin = ?").get(cleanVin)) fail(409, "This VIN is already linked to a membership and cannot join another group.");
  if (db.prepare("SELECT 1 FROM members WHERE phone = ?").get(cleanPhone)) fail(409, "This phone number is already registered.");
  const id = randomUUID();
  const memberId = createMemberId(location);
  db.prepare(`
    INSERT INTO members (id, member_id, full_name, phone, vin, district_id, lga_id, ward_id,
      polling_unit_id, group_id, position, role, referral_code_used, verification_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Audit')
  `).run(id, memberId, name, cleanPhone, cleanVin, group.district_id, group.lga_id, group.ward_id,
    group.polling_unit_id, group.id, position, role, referralCodeUsed || "");
  return db.prepare(`
    SELECT m.id, m.member_id AS memberId, m.full_name AS fullName, m.phone, m.group_id AS groupId,
      m.position, m.verification_status AS verificationStatus, m.created_at AS createdAt,
      d.name AS senatorialDistrict, l.name AS lga, w.name AS ward,
      p.code AS pollingUnit, g.name AS groupName
    FROM members m JOIN groups g ON g.id=m.group_id
    LEFT JOIN districts d ON d.id=m.district_id LEFT JOIN lgas l ON l.id=m.lga_id
    LEFT JOIN wards w ON w.id=m.ward_id LEFT JOIN polling_units p ON p.id=m.polling_unit_id
    WHERE m.id = ?
  `).get(id);
}
function transaction(work) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxLogoBytes, files: 1 },
  fileFilter(req, file, callback) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)) {
      const error = new Error("Upload a PNG, JPEG, or WebP group logo.");
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  }
}).single("logo");

function imageExtension(buffer) {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return ".png";
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return ".jpg";
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return ".webp";
  return "";
}
async function saveLogo(file) {
  if (!file) return "";
  const extension = imageExtension(file.buffer);
  if (!extension) fail(400, "The uploaded file is not a valid PNG, JPEG, or WebP image.");
  const filename = `${randomUUID()}${extension}`;
  await writeFile(path.join(uploadDir, filename), file.buffer, { flag: "wx" });
  return `/uploads/${filename}`;
}
async function removeLogo(url) {
  if (url && url.startsWith("/uploads/")) {
    try { await unlink(path.join(uploadDir, path.basename(url))); } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}
function newReferralCode(lgaCode) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = `KWSGM-${lgaCode}-${randomBytes(3).toString("hex").toUpperCase()}`;
    if (!db.prepare("SELECT 1 FROM groups WHERE referral_code = ?").get(code)) return code;
  }
  return fail(500, "Could not generate a unique referral code.");
}

app.post("/api/groups/onboard", registerLimit, ...publicMutation, (req, res, next) => {
  uploadMiddleware(req, res, (error) => error ? next(error) : next());
}, async (req, res) => {
  checkHoneypot(req);
  const groupName = String(req.body.groupName || "").trim();
  const leaderName = String(req.body.leaderName || "").trim();
  const phone = normalizePhone(req.body.phone);
  const email = normalizeEmail(req.body.email || "");
  const password = String(req.body.password || "");
  const vin = validateVin(req.body.vin);
  const category = String(req.body.category || "").trim();
  if (groupName.length < 2 || groupName.length > 120) fail(400, "Enter a valid group name.");
  if (leaderName.length < 2 || leaderName.length > 120) fail(400, "Enter a valid leader name.");
  if (!/^\d{10,15}$/.test(phone)) fail(400, "Enter a valid phone number.");
  if (!vin) fail(400, "Enter a valid leader VIN.");
  if (password.length < 12 || password.length > 128) fail(400, "Choose a password between 12 and 128 characters.");
  if (!["Youth", "Women", "Artisans", "Ward Mobilizers", "General"].includes(category)) fail(400, "Select a valid group category.");
  if (db.prepare("SELECT 1 FROM users WHERE username = ? OR (? <> '' AND lower(email) = ?)").get(phone, email, email) ||
      db.prepare("SELECT 1 FROM members WHERE phone = ? OR vin = ?").get(phone, vin)) {
    fail(409, "The leader phone number, recovery email, or VIN is already registered.");
  }
  const location = lookupLocation({
    district: req.body.senatorialDistrict,
    lga: req.body.lga,
    ward: req.body.ward,
    pollingUnit: req.body.pollingUnit
  });
  const logoUrl = await saveLogo(req.file);
  try {
    const result = transaction(() => {
      const userId = randomUUID();
      const groupId = randomUUID();
      const referralCode = newReferralCode(location.lga_code);
      db.prepare("INSERT INTO users (id, username, display_name, email, password_hash, role, group_id) VALUES (?, ?, ?, ?, ?, 'leader', ?)")
        .run(userId, phone, leaderName, email || null, passwordHash(password), groupId);
      db.prepare(`
        INSERT INTO groups (id, name, category, district_id, lga_id, ward_id, polling_unit_id,
          logo_url, referral_code, leader_id, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Approval')
      `).run(groupId, groupName, category, location.district_id, location.lga_id, location.ward_id,
        location.polling_unit_id || null, logoUrl || null, referralCode, userId);
      const group = db.prepare("SELECT * FROM groups WHERE id = ?").get(groupId);
      const member = insertMember({
        fullName: leaderName, phone, vin, group, location,
        referralCodeUsed: "LEADER-ONBOARDING",
        position: "Group Leader / Coordinator",
        role: "leader"
      });
      return { user: { id: userId, username: phone, role: "leader" }, group: publicGroup(getGroupRow(groupId)), member };
    });
    return res.status(201).json({
      ...result,
      referralLink: `${publicBaseUrl}/register.html?ref=${encodeURIComponent(result.group.referralCode)}`
    });
  } catch (error) {
    await removeLogo(logoUrl);
    throw error;
  }
});

app.post("/api/members/register", registerLimit, ...publicMutation, (req, res) => {
  checkHoneypot(req);
  const group = getGroupRow(String(req.body.groupId || ""));
  if (!group || group.status !== "Active") fail(400, "Select an approved group.");
  if (req.body.referralCodeUsed && req.body.referralCodeUsed !== "GROUP-SEARCH" &&
      String(req.body.referralCodeUsed).toUpperCase() !== group.referral_code.toUpperCase()) {
    fail(400, "Referral code and selected group do not match.");
  }
  const created = transaction(() => insertMember({
    fullName: req.body.fullName,
    phone: req.body.phone,
    vin: req.body.vin,
    group,
    location: group,
    referralCodeUsed: String(req.body.referralCodeUsed || "GROUP-SEARCH").slice(0, 80)
  }));
  return res.status(201).json({ member: created });
});

app.get("/api/members/lookup", registerLimit, (req, res) => {
  const memberId = String(req.query.memberId || "").trim().toUpperCase();
  const phoneLast4 = String(req.query.phoneLast4 || "").replace(/\D/g, "");
  if (!/^KW-SGM-[A-Z0-9-]{6,32}$/.test(memberId)) fail(400, "Enter a valid membership ID.");
  if (!/^\d{4}$/.test(phoneLast4)) fail(400, "Enter the last four digits of the phone number used during registration.");
  const member = db.prepare(`
    SELECT m.member_id AS memberId, m.full_name AS fullName,
      m.verification_status AS verificationStatus, d.name AS senatorialDistrict,
      l.name AS lga, w.name AS ward, p.code AS pollingUnit, g.name AS groupName, g.logo_url AS groupLogoUrl
    FROM members m JOIN groups g ON g.id=m.group_id
    LEFT JOIN districts d ON d.id=m.district_id LEFT JOIN lgas l ON l.id=m.lga_id
    LEFT JOIN wards w ON w.id=m.ward_id LEFT JOIN polling_units p ON p.id=m.polling_unit_id
    WHERE UPPER(m.member_id) = ? AND substr(m.phone, -4) = ?
  `).get(memberId, phoneLast4);
  return member ? res.json({ member }) : res.status(404).json({ error: "No membership record found." });
});

app.get("/api/leader/dashboard", ...leaderOnly, (req, res) => {
  const groupRow = getGroupRow(req.auth.user.groupId);
  if (!groupRow) fail(404, "Group not found for this account.");
  const members = db.prepare(`
    SELECT m.member_id AS memberId, m.full_name AS fullName, m.phone,
      m.verification_status AS verificationStatus, m.created_at AS createdAt,
      l.name AS lga, w.name AS ward, p.code AS pollingUnit
    FROM members m LEFT JOIN lgas l ON l.id=m.lga_id LEFT JOIN wards w ON w.id=m.ward_id
    LEFT JOIN polling_units p ON p.id=m.polling_unit_id
    WHERE m.group_id = ? ORDER BY m.created_at DESC
  `).all(groupRow.id);
  const referralStats = { totalMembers: members.length };
  return res.json({
    dashboard: {
      group: publicGroup(groupRow),
      members,
      referralStats,
      referralLink: `${publicBaseUrl}/register.html?ref=${encodeURIComponent(groupRow.referral_code)}`
    }
  });
});

app.post("/api/leader/members", ...leaderMutation, (req, res) => {
  checkHoneypot(req);
  const group = getGroupRow(req.auth.user.groupId);
  if (!group || group.status !== "Active") fail(403, "Manual member entry is unavailable until the group is approved.");
  const member = transaction(() => insertMember({
    fullName: req.body.fullName,
    phone: req.body.phone,
    vin: req.body.vin,
    group,
    location: group,
    referralCodeUsed: `LEADER-MANUAL:${group.referral_code}`
  }));
  return res.status(201).json({ member });
});

app.get("/api/admin/overview", ...adminOnly, (req, res) => {
  const memberRows = db.prepare(`
    SELECT m.member_id AS memberId, m.full_name AS fullName, m.phone, m.group_id AS groupId,
      m.verification_status AS verificationStatus, m.created_at AS createdAt,
      d.name AS senatorialDistrict, l.name AS lga, w.name AS ward, p.code AS pollingUnit, g.name AS groupName
    FROM members m JOIN groups g ON g.id=m.group_id
    LEFT JOIN districts d ON d.id=m.district_id LEFT JOIN lgas l ON l.id=m.lga_id
    LEFT JOIN wards w ON w.id=m.ward_id LEFT JOIN polling_units p ON p.id=m.polling_unit_id
    ORDER BY m.created_at DESC LIMIT 10000
  `).all();
  const groups = db.prepare("SELECT id FROM groups ORDER BY created_at DESC").all().map((row) => publicGroup(getGroupRow(row.id)));
  const districts = db.prepare(`
    SELECT d.name, COUNT(m.id) AS count FROM districts d
    LEFT JOIN members m ON m.district_id=d.id GROUP BY d.id ORDER BY d.name
  `).all();
  return res.json({
    overview: {
      totalMembers: db.prepare("SELECT COUNT(*) AS count FROM members").get().count,
      activeGroups: db.prepare("SELECT COUNT(*) AS count FROM groups WHERE status='Active'").get().count,
      districts,
      members: memberRows,
      groups
    }
  });
});

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
app.get("/api/admin/members/export", ...adminOnly, (req, res) => {
  const filters = {
    district: String(req.query.district || ""),
    lga: String(req.query.lga || ""),
    ward: String(req.query.ward || ""),
    pollingUnit: String(req.query.pollingUnit || ""),
    groupId: String(req.query.groupId || "")
  };
  const clauses = [];
  const params = [];
  for (const [field, column] of [
    ["district", "d.name"], ["lga", "l.name"], ["ward", "w.name"],
    ["pollingUnit", "p.code"], ["groupId", "g.id"]
  ]) {
    if (filters[field]) { clauses.push(`${column} = ?`); params.push(filters[field]); }
  }
  const rows = db.prepare(`
    SELECT m.member_id, m.full_name, m.phone, d.name AS district, l.name AS lga,
      w.name AS ward, p.code AS polling_unit, g.name AS group_name, m.position,
      m.referral_code_used, m.verification_status, m.created_at
    FROM members m JOIN groups g ON g.id=m.group_id
    LEFT JOIN districts d ON d.id=m.district_id LEFT JOIN lgas l ON l.id=m.lga_id
    LEFT JOIN wards w ON w.id=m.ward_id LEFT JOIN polling_units p ON p.id=m.polling_unit_id
    ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
    ORDER BY m.created_at DESC LIMIT 100000
  `).all(...params);
  const headers = ["Member ID", "Full Name", "Phone", "Senatorial District", "LGA", "Ward", "Polling Unit", "Group", "Position", "Referral", "Verification", "Created At"];
  const lines = [headers, ...rows.map((row) => [
    row.member_id, row.full_name, row.phone, row.district, row.lga, row.ward,
    row.polling_unit, row.group_name, row.position, row.referral_code_used,
    row.verification_status, row.created_at
  ])].map((line) => line.map(csvCell).join(",")).join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="support-group-members.csv"');
  return res.send(`\uFEFF${lines}`);
});

app.post("/api/admin/groups", ...adminMutation, (req, res) => {
  const name = String(req.body.name || "").trim();
  const category = String(req.body.category || "").trim();
  if (name.length < 2 || name.length > 120) fail(400, "Enter a valid group name.");
  if (!["Youth", "Women", "Artisans", "Ward Mobilizers", "General"].includes(category)) fail(400, "Select a valid group category.");
  const location = lookupLocation({
    district: req.body.senatorialDistrict,
    lga: req.body.lga,
    ward: req.body.ward,
    pollingUnit: req.body.pollingUnit
  });
  const referralCode = transaction(() => {
    const code = newReferralCode(location.lga_code);
    const groupId = randomUUID();
    db.prepare(`
      INSERT INTO groups (id, name, category, district_id, lga_id, ward_id, polling_unit_id, referral_code, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active')
    `).run(groupId, name, category, location.district_id, location.lga_id, location.ward_id,
      location.polling_unit_id || null, code);
    return code;
  });
  const group = db.prepare("SELECT id FROM groups WHERE referral_code = ?").get(referralCode);
  return res.status(201).json({ group: publicGroup(getGroupRow(group.id)) });
});

app.patch("/api/admin/groups/:id/status", ...adminMutation, (req, res) => {
  const status = String(req.body.status || "");
  if (!["Active", "Suspended"].includes(status)) fail(400, "Group status must be Active or Suspended.");
  const result = db.prepare("UPDATE groups SET status = ? WHERE id = ?").run(status, req.params.id);
  if (!result.changes) fail(404, "Group not found.");
  return res.json({ group: publicGroup(getGroupRow(req.params.id)) });
});

app.get("/api/admin/adverts", ...adminOnly, (req, res) => {
  const adverts = db.prepare("SELECT * FROM adverts ORDER BY created_at DESC LIMIT 500").all().map((row) => ({
    id: row.id, title: row.title, caption: row.caption, mediaUrl: row.media_url || "",
    mediaType: row.media_type, ctaText: row.cta_text, ctaLink: row.cta_link, active: Boolean(row.active)
  }));
  return res.json({ adverts });
});

function safeAdvertLink(value, fallback) {
  const link = String(value || fallback).trim();
  if (/^https:\/\//i.test(link) || /^\/uploads\/[A-Za-z0-9._-]+$/.test(link) ||
      /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(link) && !link.includes("..")) return link;
  fail(400, "Links must be HTTPS or a safe project-relative path.");
}
app.post("/api/adverts", ...adminMutation, (req, res) => {
  const title = String(req.body.title || "").trim();
  const caption = String(req.body.caption || "").trim();
  const mediaType = String(req.body.mediaType || "notice");
  if (!title || title.length > 180 || !caption || caption.length > 4000) fail(400, "Enter a title and message within the allowed length.");
  if (!["banner", "video", "notice"].includes(mediaType)) fail(400, "Choose a supported media type.");
  const mediaUrl = req.body.mediaUrl ? safeAdvertLink(req.body.mediaUrl, "") : "";
  const ctaLink = safeAdvertLink(req.body.ctaLink || "register.html", "register.html");
  const id = randomUUID();
  db.prepare("INSERT INTO adverts (id, title, caption, media_url, media_type, cta_text, cta_link, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)")
    .run(id, title, caption, mediaUrl, mediaType, String(req.body.ctaText || "Learn more").slice(0, 80), ctaLink);
  return res.status(201).json({ id });
});

app.patch("/api/adverts/:id", ...adminMutation, (req, res) => {
  if (typeof req.body.active !== "boolean") fail(400, "An active boolean is required.");
  const result = db.prepare("UPDATE adverts SET active = ? WHERE id = ?").run(req.body.active ? 1 : 0, req.params.id);
  if (!result.changes) fail(404, "Announcement not found.");
  return res.json({ ok: true });
});

app.use("/uploads", express.static(uploadDir, {
  dotfiles: "deny",
  fallthrough: true,
  immutable: true,
  maxAge: "1y",
  setHeaders(res) { res.setHeader("X-Content-Type-Options", "nosniff"); }
}));
app.get("/favicon.ico", (req, res) => res.sendFile(path.join(projectDir, "assets", "app-icon.svg")));
app.use("/backend", (req, res) => res.status(404).send("Not found."));
app.use(express.static(projectDir, {
  dotfiles: "deny",
  index: "index.html",
  setHeaders(res, filePath) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (filePath.endsWith(".html")) res.setHeader("Cache-Control", "no-cache");
  }
}));
app.use((req, res) => {
  if (req.path.startsWith("/api/")) return res.status(404).json({ error: "API endpoint not found." });
  return res.status(404).send("Not found.");
});
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE" ? "Group logo exceeds the configured size limit." : "Invalid group-logo upload.";
    return res.status(400).json({ error: message });
  }
  const status = Number(error.status) || (error.message === "Origin is not allowed by CORS." ? 403 : 500);
  if (status >= 500) console.error("Request failed:", error);
  return res.status(status).json({ error: status >= 500 ? "The request could not be completed." : error.message });
});

app.listen(port, host, () => {
  console.log(`Support Group APP API and frontend listening on http://${host}:${port}`);
});
