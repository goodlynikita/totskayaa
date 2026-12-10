CREATE TABLE IF NOT EXISTS reviews (
  order_id TEXT PRIMARY KEY REFERENCES orders,
  status TEXT NOT NULL CHECK(status IN (
    'paid','access_granted','awaiting_materials','materials_received','reviewing','feedback_sent','completed'
  )),
  assignee TEXT,
  materials_received_at TEXT,
  support_started_at TEXT,
  support_due_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS events_mode_period ON events(mode,event_at,event_name);
