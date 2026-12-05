-- PlotArt Studio · migration 0034 · Standing business-rental permission per artwork (founder approval, Option A, 29 Nov 2026)
-- PROPOSAL FOR FOUNDER APPROVAL. NOT RUN against any real database.
-- Adds ONE new table and two refusal-only triggers. No existing table, row, agreement, commission, Founding status, gallery,
-- artwork or commercial record changes.
--
-- PA-BHR-2026-11 v1.1 (the agreed business rental model) requires each work's express approval by its artist; Studio
-- interests ("artwork rental") and the gallery agreements are expressly not that permission (PA-GAA R2, PA-BHR). This
-- records it ONCE per work, in the artist's own Studio: approve all eligible works, choose works, or withdraw a work from
-- future rental consideration. It is permission to OFFER the work to businesses on PA-BHR terms; each actual placement still
-- gets the artist's one-tap approval (commercial_selections) and the signed hire agreement, as PA-BHR requires.
--   rental_permissions  one row per artwork: approved or withdrawn, the terms version shown, who decided and when.
CREATE TABLE IF NOT EXISTS rental_permissions (
  artwork_id TEXT PRIMARY KEY REFERENCES artworks(id) ON DELETE CASCADE,
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('approved', 'withdrawn')),
  terms_version TEXT NOT NULL CHECK (length(terms_version) BETWEEN 6 AND 40),
  decided_by TEXT NOT NULL,
  decided_at TEXT NOT NULL CHECK (length(decided_at) BETWEEN 20 AND 30),
  updated_at TEXT NOT NULL CHECK (length(updated_at) BETWEEN 20 AND 30)
);
CREATE INDEX IF NOT EXISTS rental_permissions_artist ON rental_permissions(artist_id, status);
-- The database refuses a permission recorded against another artist's work.
CREATE TRIGGER IF NOT EXISTS rental_permissions_own_work BEFORE INSERT ON rental_permissions
  WHEN NOT EXISTS (SELECT 1 FROM artworks w WHERE w.id = NEW.artwork_id AND w.artist_id = NEW.artist_id)
  BEGIN SELECT RAISE(ABORT, 'rental_permissions: the work must belong to the artist'); END;
CREATE TRIGGER IF NOT EXISTS rental_permissions_own_work_upd BEFORE UPDATE ON rental_permissions
  WHEN NEW.artist_id <> OLD.artist_id OR NEW.artwork_id <> OLD.artwork_id
  BEGIN SELECT RAISE(ABORT, 'rental_permissions: a permission cannot move to another work or artist'); END;
