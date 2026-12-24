CREATE TABLE customer_profiles (
  customer_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL
);

CREATE TABLE customer_sessions (
  token_hash TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX customer_sessions_expiry ON customer_sessions(expires_at);

CREATE TABLE customer_saves (
  customer_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('building', 'discovery', 'link')),
  item_key TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  PRIMARY KEY (customer_id, kind, item_key)
);
