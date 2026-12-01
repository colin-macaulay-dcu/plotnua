-- PlotArt Studio · migration 0037 · Deliberate display-only curation choices (founder instruction, 1 Dec 2026, 22:37)
-- Adds ONE new table, gallery_display_choices, and one index. No trigger. No existing table, row, artwork, availability,
-- price, image permission, exclusivity, agreement, gallery membership, placement, Founding status or arrangement changes.
--
-- Why: the founder curates PlotArt as a gallery, not a stock list. When she DELIBERATELY chooses a published artwork with
-- public display permission that is not for sale (sold, or not for sale) to represent an artist, in the opening row or in
-- places 4 onwards, that choice stands even if the artist has available work. Automatic selection still prefers available
-- work, and a work chosen while available that later sells still falls back automatically as before. The two cases
-- can only be told apart by recording the founder's intent when she saves, which is what this table holds:
--   one row per gallery, stage and artist whose saved artwork was a deliberate display-only choice. Saving the draft
--   replaces the draft rows; Publish copies them to the published stage in the same batch as the arrangement.
-- Nothing here offers a work for sale: gallery cards never show price or availability, and the artwork's own record
-- (availability, price, purchase restrictions) is only read.
--
-- Safe to run again: CREATE ... IF NOT EXISTS. Rollback: remove the new table gallery_display_choices (choices then revert to the
-- earlier automatic behaviour; no other data is affected).
-- Compatibility: the live Studio never reads this table; the new Studio uses it only once it exists.
CREATE TABLE IF NOT EXISTS gallery_display_choices (
  gallery_id TEXT NOT NULL CHECK (gallery_id IN ('contemporary', 'spaces', 'being')),
  stage TEXT NOT NULL CHECK (stage IN ('draft', 'published')),
  artist_id TEXT NOT NULL,
  artwork_id TEXT NOT NULL,
  chosen_at TEXT NOT NULL CHECK (length(chosen_at) BETWEEN 20 AND 30),
  chosen_by TEXT NOT NULL,
  PRIMARY KEY (gallery_id, stage, artist_id)
);
CREATE INDEX IF NOT EXISTS gallery_display_choices_work ON gallery_display_choices(artwork_id);
