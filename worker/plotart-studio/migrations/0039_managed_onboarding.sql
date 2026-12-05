-- PlotArt Studio · migration 0039 · Founder-managed onboarding (founder instruction, 2 Dec 2026, 17:31)
-- Adds ONE new table, managed_onboarding, and no trigger. No existing table, row, agreement, acceptance, artwork, image,
-- gallery, placement, programme, commission or publication record changes.
--
-- Why: some artists (or the gallery representing them) ask PlotArt to prepare their first gallery for them. Studio only let
-- artists write their own drafts. This table records, per artist, that the founder may prepare that artist's DRAFT
-- (profile, artworks, photographs and photograph details) on their behalf, and the written request it rests on.
-- What it never allows: accepting any agreement or licence (the artist does that in their own Studio), changing
-- availability, commissions, opportunities, checkout, hire or galleries, or touching an artist whose gallery has been
-- published. Every managed change is audited under the founder's own address, marked with the artist it was made for.
--
-- Safe to run again: CREATE ... IF NOT EXISTS. Rollback: remove the new table managed_onboarding (managed preparation then
-- stops; nothing already saved is affected).
CREATE TABLE IF NOT EXISTS managed_onboarding (
  artist_id     TEXT PRIMARY KEY REFERENCES artists(id),
  authority     TEXT NOT NULL CHECK (length(authority) BETWEEN 10 AND 500),   -- the written request, e.g. "Email from …, 2 Dec 2026"
  enabled_by    TEXT NOT NULL,
  enabled_at    TEXT NOT NULL CHECK (length(enabled_at) BETWEEN 20 AND 30),
  ended_at      TEXT CHECK (ended_at IS NULL OR length(ended_at) BETWEEN 20 AND 30)
);
