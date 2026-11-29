-- PlotArt Studio · migration 0033 · Founder placement provenance (founder approval to prepare, 29 Nov 2026)
-- PROPOSAL FOR FOUNDER APPROVAL. NOT RUN against any real database.
--
-- Why: founder-controlled curation (Studio 7286b2d, live 29 Nov 2026) makes a founder's gallery placement live at once. The
-- tables (migration 0023) require a date in artist_accepted_at for every live row, so a founder placement currently writes
-- its placement date there. That date must never read as the artist's consent. This migration records, explicitly, which
-- live rows are founder curatorial placements, so artist_accepted_at is genuine artist acceptance ONLY where
-- founder_placed_at IS NULL.
--
-- What it changes (two tables, additive columns plus a one-off marking; nothing else):
--   gallery_memberships.founder_placed_at  TEXT, NULL  = when the founder placed the artist (curatorial; not consent)
--   artwork_placements.founder_placed_at   TEXT, NULL  = when the founder placed the work (curatorial; not consent)
-- and marks the rows the live Studio has already written as founder placements. A founder placement is the only writer
-- that stores artist_accepted_at equal, to the millisecond, to founder_approved_at, and only from 29 Nov 2026 14:00 UTC
-- (when 7286b2d reached main); a genuine artist acceptance is always a separate, later or earlier, request.
-- No row is added or deleted; no state, source, date, artist, artwork, agreement, Founding status, commission, Curate place,
-- order, feature or position changes. artist_accepted_at is left exactly as it is (the table's CHECK needs it); the new
-- column qualifies it.
--
-- Safe to run again: ADD COLUMN fails on a second run (the migration preflight already refuses a re-run); the UPDATEs only
-- touch rows whose new column is still NULL.
-- Rollback: the columns are ignored by the current live Studio; to undo, set them back to NULL
--   (UPDATE gallery_memberships SET founder_placed_at = NULL; UPDATE artwork_placements SET founder_placed_at = NULL;)
--   or restore the Time Travel bookmark / encrypted export the migration workflow takes first. No data is lost either way.
ALTER TABLE gallery_memberships ADD COLUMN founder_placed_at TEXT CHECK (founder_placed_at IS NULL OR length(founder_placed_at) BETWEEN 20 AND 30);
ALTER TABLE artwork_placements ADD COLUMN founder_placed_at TEXT CHECK (founder_placed_at IS NULL OR length(founder_placed_at) BETWEEN 20 AND 30);

UPDATE gallery_memberships SET founder_placed_at = founder_approved_at
  WHERE founder_placed_at IS NULL AND state = 'live' AND source IN ('founder_curation', 'founder_invitation', 'application')
    AND founder_approved_at IS NOT NULL AND artist_accepted_at = founder_approved_at AND founder_approved_at >= '2026-11-29T14:00:00.000Z';

UPDATE artwork_placements SET founder_placed_at = founder_approved_at
  WHERE founder_placed_at IS NULL AND state = 'live'
    AND founder_approved_at IS NOT NULL AND artist_accepted_at = founder_approved_at AND founder_approved_at >= '2026-11-29T14:00:00.000Z';
