CREATE TABLE IF NOT EXISTS contacts (
  contact_id TEXT PRIMARY KEY,
  telegram_user_id TEXT UNIQUE,
  bothelp_id TEXT UNIQUE,
  cuser_id TEXT UNIQUE,
  name TEXT, username TEXT,
  first_at TEXT, first_source TEXT, first_content_id TEXT,
  last_at TEXT, last_source TEXT, last_content_id TEXT,
  active_lm TEXT, subscription_status TEXT, warmup_status TEXT,
  CHECK(telegram_user_id IS NOT NULL OR bothelp_id IS NOT NULL OR cuser_id IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS events (
  event_id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL,
  contact_id TEXT REFERENCES contacts,
  event_at TEXT NOT NULL,
  source_system TEXT NOT NULL,
  event_name TEXT NOT NULL,
  funnel_id TEXT, block_id TEXT, button_id TEXT, content_id TEXT,
  lm TEXT, order_id TEXT, confirmation TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('test','live')),
  payload TEXT NOT NULL,
  UNIQUE(source_system,idempotency_key)
);
CREATE INDEX IF NOT EXISTS events_contact ON events(contact_id,event_at);
CREATE INDEX IF NOT EXISTS events_report ON events(event_at,lm,event_name);
CREATE TABLE IF NOT EXISTS orders (
  order_id TEXT PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES contacts,
  lm TEXT NOT NULL,
  tariff TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  provider_order_id TEXT UNIQUE,
  request_key TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  refunded_minor INTEGER DEFAULT 0 NOT NULL,
  source TEXT, content_id TEXT, block_id TEXT
);
CREATE TABLE IF NOT EXISTS access (
  access_id TEXT PRIMARY KEY,
  order_id TEXT UNIQUE NOT NULL REFERENCES orders,
  contact_id TEXT NOT NULL REFERENCES contacts,
  tariff TEXT NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  error TEXT
);
CREATE TABLE IF NOT EXISTS payment_exceptions (
  reference TEXT PRIMARY KEY,
  order_id TEXT, provider_order_id TEXT,
  received_at TEXT NOT NULL,
  reason TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS content (
  content_id TEXT PRIMARY KEY, platform TEXT, url TEXT, published_at TEXT,
  topic TEXT, hook TEXT, audience TEXT, problem TEXT, product TEXT, keyword TEXT,
  lm TEXT, funnel_id TEXT, cta TEXT, views INTEGER, reach INTEGER, retention REAL,
  avg_watch_seconds REAL, likes INTEGER, comments INTEGER, saves INTEGER,
  shares INTEGER, platform_follows INTEGER, sample_at TEXT
);
CREATE TABLE IF NOT EXISTS lessons (
  lesson_id TEXT PRIMARY KEY, lm TEXT NOT NULL,
  duration_seconds REAL NOT NULL, completion_percent INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS playback (
  user_id TEXT NOT NULL, lesson_id TEXT NOT NULL REFERENCES lessons,
  intervals TEXT NOT NULL DEFAULT '[]',
  total_ms INTEGER NOT NULL DEFAULT 0, position_ms INTEGER NOT NULL DEFAULT 0,
  starts INTEGER NOT NULL DEFAULT 0, opens INTEGER NOT NULL DEFAULT 0, sessions INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL,
  PRIMARY KEY(user_id,lesson_id)
);
CREATE TABLE IF NOT EXISTS playback_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL, lesson_id TEXT NOT NULL REFERENCES lessons,
  seen REAL NOT NULL, expires REAL NOT NULL, seq INTEGER NOT NULL DEFAULT 0,
  started INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS integration_jobs (
  job_id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders, kind TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sheet_state (
  event_id TEXT PRIMARY KEY, delivered_at TEXT
);
CREATE TABLE IF NOT EXISTS bothelp_tag_delivery (
  contact_id TEXT NOT NULL REFERENCES contacts,
  lm TEXT NOT NULL,
  delivered_at TEXT NOT NULL,
  PRIMARY KEY(contact_id,lm)
);
