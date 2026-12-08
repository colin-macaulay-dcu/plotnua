-- PlotArt Studio · migration 0040 · Review Desk archive (founder instruction, 8 Dec 2026)
-- Adds one founder-only table of hidden Review Desk rows. It never deletes or changes an artist account, Studio, artwork,
-- image, agreement, gallery record, publication, application or audit history. Existing artists remain visible.
-- Removing a row from this table restores the artist to the Review Desk; it does not remove any artist data.
CREATE TABLE IF NOT EXISTS review_desk_archives (
  artist_id    TEXT PRIMARY KEY REFERENCES artists(id),
  archived_by  TEXT NOT NULL,
  archived_at  TEXT NOT NULL CHECK (length(archived_at) BETWEEN 20 AND 30)
);
