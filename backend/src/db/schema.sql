-- PVO SiteGuard — SQLite schema
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin', 'monitor', 'client', 'technician')),
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sites (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  site_name      TEXT NOT NULL,
  address        TEXT,
  contact_person TEXT,
  contact_number TEXT,
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cameras (
  id                       INTEGER PRIMARY KEY AUTOINCREMENT,
  site_id                  INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  camera_name              TEXT NOT NULL,
  camera_model             TEXT,
  chipset                  TEXT,
  firmware_version         TEXT,
  rtsp_url_encrypted       TEXT,
  onvif_host               TEXT,
  onvif_port               INTEGER,
  onvif_username_encrypted TEXT,
  onvif_password_encrypted TEXT,
  mediamtx_path            TEXT UNIQUE,
  stream_status            TEXT NOT NULL DEFAULT 'unknown'
                             CHECK (stream_status IN ('unknown', 'online', 'offline', 'error')),
  ptz_supported            INTEGER NOT NULL DEFAULT 0,
  audio_supported          INTEGER NOT NULL DEFAULT 0,
  recording_enabled        INTEGER NOT NULL DEFAULT 0,
  created_at               TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_camera_access (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  camera_id        INTEGER NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
  can_view         INTEGER NOT NULL DEFAULT 1,
  can_listen_audio INTEGER NOT NULL DEFAULT 0,
  can_control_ptz  INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, camera_id)
);

CREATE TABLE IF NOT EXISTS pairing_tokens (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  token      TEXT NOT NULL UNIQUE,
  site_id    INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  status     TEXT NOT NULL DEFAULT 'active'
               CHECK (status IN ('active', 'used', 'expired', 'revoked'))
);

CREATE TABLE IF NOT EXISTS event_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  camera_id     INTEGER REFERENCES cameras(id) ON DELETE CASCADE,
  event_type    TEXT NOT NULL,
  event_message TEXT,
  severity      TEXT NOT NULL DEFAULT 'info'
                  CHECK (severity IN ('info', 'warning', 'error', 'critical')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Audit trail of user actions (login, camera view, PTZ, registration, user changes)
CREATE TABLE IF NOT EXISTS audit_logs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,
  target     TEXT,
  detail     TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Short-lived tokens authorizing playback of a single MediaMTX path
CREATE TABLE IF NOT EXISTS stream_tokens (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  token         TEXT NOT NULL UNIQUE,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  camera_id     INTEGER NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
  mediamtx_path TEXT NOT NULL,
  expires_at    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cameras_site        ON cameras(site_id);
CREATE INDEX IF NOT EXISTS idx_uca_user            ON user_camera_access(user_id);
CREATE INDEX IF NOT EXISTS idx_uca_camera          ON user_camera_access(camera_id);
CREATE INDEX IF NOT EXISTS idx_events_camera       ON event_logs(camera_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_user          ON audit_logs(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_stream_tokens_token ON stream_tokens(token);
CREATE INDEX IF NOT EXISTS idx_pairing_token       ON pairing_tokens(token);
