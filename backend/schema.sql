PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  email TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'leader')),
  group_id TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS districts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS lgas (
  id INTEGER PRIMARY KEY,
  district_id INTEGER NOT NULL REFERENCES districts(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE (district_id, name),
  UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS wards (
  id INTEGER PRIMARY KEY,
  lga_id INTEGER NOT NULL REFERENCES lgas(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE (lga_id, name)
);

CREATE TABLE IF NOT EXISTS polling_units (
  id INTEGER PRIMARY KEY,
  ward_id INTEGER NOT NULL REFERENCES wards(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE (ward_id, code)
);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  district_id INTEGER REFERENCES districts(id),
  lga_id INTEGER REFERENCES lgas(id),
  ward_id INTEGER REFERENCES wards(id),
  polling_unit_id INTEGER REFERENCES polling_units(id),
  logo_url TEXT,
  referral_code TEXT NOT NULL UNIQUE,
  leader_id TEXT REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('Pending Approval', 'Active', 'Suspended')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  vin TEXT NOT NULL UNIQUE,
  district_id INTEGER REFERENCES districts(id),
  lga_id INTEGER REFERENCES lgas(id),
  ward_id INTEGER REFERENCES wards(id),
  polling_unit_id INTEGER REFERENCES polling_units(id),
  group_id TEXT NOT NULL REFERENCES groups(id),
  position TEXT NOT NULL DEFAULT 'Member',
  role TEXT NOT NULL DEFAULT 'member',
  referral_code_used TEXT,
  verification_status TEXT NOT NULL DEFAULT 'Pending Audit',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS adverts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  caption TEXT NOT NULL,
  media_url TEXT,
  media_type TEXT NOT NULL CHECK (media_type IN ('banner', 'video', 'notice')),
  cta_text TEXT NOT NULL DEFAULT 'Learn more',
  cta_link TEXT NOT NULL DEFAULT 'register.html',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS member_id_counters (
  lga_code TEXT PRIMARY KEY,
  next_value INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_groups_location ON groups(district_id, lga_id, ward_id, polling_unit_id, category, status);
CREATE INDEX IF NOT EXISTS idx_members_group ON members(group_id, created_at);
CREATE INDEX IF NOT EXISTS idx_members_location ON members(district_id, lga_id, ward_id, polling_unit_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_password_reset_user ON password_reset_tokens(user_id);
