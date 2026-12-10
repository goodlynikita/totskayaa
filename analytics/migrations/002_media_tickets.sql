CREATE TABLE IF NOT EXISTS playback_media_tokens (
  ticket_hash TEXT PRIMARY KEY,
  session_hash TEXT NOT NULL UNIQUE REFERENCES playback_sessions(token_hash) ON DELETE CASCADE
);
