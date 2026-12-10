CREATE TABLE IF NOT EXISTS sheet_delivery (
  destination TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES events(event_id),
  delivered_at TEXT NOT NULL,
  PRIMARY KEY(destination, event_id)
);
