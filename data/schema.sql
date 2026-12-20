PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS contractors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'supervisor', 'worker', 'student')),
  phone TEXT NOT NULL,
  department TEXT NOT NULL,
  has_smartphone INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS zones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  zone_code TEXT NOT NULL UNIQUE,
  short_pin TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  block TEXT NOT NULL CHECK (block IN ('MB', 'EB', 'AB', 'SH', 'CY')),
  floor TEXT NOT NULL,
  zone_type TEXT NOT NULL,
  frequency_mins INTEGER NOT NULL DEFAULT 120,
  contractor_id INTEGER NOT NULL,
  last_cleaned_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (contractor_id) REFERENCES contractors(id)
);

CREATE TABLE IF NOT EXISTS cleaning_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  zone_id INTEGER NOT NULL,
  worker_id INTEGER NOT NULL,
  supervisor_id INTEGER,
  capture_mode TEXT NOT NULL CHECK (capture_mode IN ('qr_photo', 'supervisor_proxy', 'sms_pin')),
  photo_url TEXT,
  is_offline_synced INTEGER NOT NULL DEFAULT 0,
  cleaned_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (zone_id) REFERENCES zones(id),
  FOREIGN KEY (worker_id) REFERENCES users(id),
  FOREIGN KEY (supervisor_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  zone_id INTEGER NOT NULL,
  reported_by_code TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  upvotes INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'resolved')),
  assigned_to INTEGER,
  sla_deadline TEXT NOT NULL,
  resolved_photo_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT,
  FOREIGN KEY (zone_id) REFERENCES zones(id),
  FOREIGN KEY (assigned_to) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_zones_code ON zones(zone_code);
CREATE INDEX IF NOT EXISTS idx_zones_pin ON zones(short_pin);
CREATE INDEX IF NOT EXISTS idx_zones_block ON zones(block);
CREATE INDEX IF NOT EXISTS idx_users_staff_code ON users(staff_code);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_cleaning_logs_zone_cleaned ON cleaning_logs(zone_id, cleaned_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_zone_status ON complaints(zone_id, status);
