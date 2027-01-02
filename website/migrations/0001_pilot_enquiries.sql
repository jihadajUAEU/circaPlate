-- SaveEveryBite pilot & partner enquiries
-- Retention policy: automatically purged after 90 days by scheduled Worker cron.

CREATE TABLE IF NOT EXISTS pilot_enquiries (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL DEFAULT (datetime('now', '+90 days')),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  organization TEXT NOT NULL,
  org_type TEXT NOT NULL,
  country TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'en',
  cf_country TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_pilot_enquiries_expires_at
  ON pilot_enquiries (expires_at);
