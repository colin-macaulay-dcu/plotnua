-- PlotArt Studio · migration 0041 · Everyday: the fourth permanent gallery (development 15 Dec 2026)
-- PROPOSAL FOR FOUNDER APPROVAL. NOT RUN against any real database.
-- Everyday (animals, still life, familiar objects, boats and scenes of ordinary life) joins Contemporary, Spaces and Being.
-- Its permanent identifier is 'everyday', in these CHECK constraints, the Studio, the launch switches and the public page
-- (plotart/everyday/, served at plotart.ie/everyday/).
--
-- Why a migration: SQLite cannot change a CHECK constraint in place, and every gallery table names the three existing
-- galleries in one (migrations 0023/0024, 0028, 0029, 0037). The ten tables are rebuilt with 'everyday' added and nothing else
-- changed: the same columns in the same order, the same keys, defaults, foreign keys, indexes and refusal-only guards.
--
-- FORWARD-ONLY AND LOSSLESS. Unlike 0024 these tables hold live records (memberships, placements, order, Curate, Artists in
-- Focus, image-use consents and their audit history), so nothing is emptied or re-entered:
--   1 the new tables are built BESIDE the old ones (<name>_new);
--   2 every row is copied column by column, unchanged;
--   3 a guard proves, table by table, that each copy holds exactly the same rows as its original (row count, and no row in
--     one that is not in the other); if any table differs the migration fails there, before anything is dropped;
--   4 only then are the originals dropped (children first);
--   5 the original indexes and refusal-only guards are recreated under their original names on the new tables;
--   6 the new tables take the original names (SQLite rewrites the names inside the guards and the image-use foreign key);
--   7 a closing check proves the result inside the same run: all ten tables carry 'everyday', no <name>_new table is left,
--     every index and guard is back, and nothing still points at a <name>_new name.
-- wrangler d1 execute --remote --file sends the whole file through D1's import API, which returns the database to its
-- original state if any statement fails; the guards make every failure explicit.
--
-- Everyday is OPEN from the moment the Studio that knows it is deployed: its status is 'open' by default in code (no row is
-- written here), and the new constraint CHECK (gallery_id <> 'everyday' OR status = 'open') means it can never be recorded
-- as in preparation or paused, exactly like Contemporary. Readiness targets stay advisory only.
--
-- What does NOT change: every existing Contemporary, Spaces and Being membership, artwork placement, order position,
-- Curate place, opening work, display choice, Artists in Focus entry, image-use request and consent, with their dates,
-- actors and provenance; gallery positions 01-25; artists, artworks, images, agreements, commission terms, payments and
-- the audit log (no row is written to audit). No artist is placed in Everyday by this migration.
--
-- Class: DESTRUCTIVE in the migration check's terms (it drops and recreates tables that already exist), so it runs in the
-- environment "studio-database" and waits for the founder's own Approve in GitHub, after the Time Travel restore point and
-- the encrypted export, and the fingerprint check that only the declared tables changed.
-- Declared tables (twenty): the ten below and their ten <name>_new working copies.
--
-- Preconditions before anyone runs it:
--   (1) migrations up to 0040 have run;
--   (2) the founder has approved this exact file (SHA-256);
--   (3) it runs through studio-d1-migration; the Studio that knows Everyday is deployed only after it (the Studio before it
--       ignores the new gallery, so the order is safe either way for existing galleries).
-- Rollback: the Time Travel restore point. A later forward migration would be needed to remove Everyday once it holds records.
-- Proven by test/prove-migration-0041.mjs (synthetic records in all ten tables; the copy is exact, guards and foreign keys work).

-- 1 · build the new tables beside the old ones: identical columns, column order, keys, defaults and foreign keys, with
--     'everyday' added to every gallery CHECK (and Everyday always open in gallery_settings, as Contemporary is)
CREATE TABLE gallery_settings_new (
  gallery_id TEXT PRIMARY KEY CHECK (gallery_id IN ('contemporary', 'spaces', 'being', 'everyday')),
  status TEXT NOT NULL CHECK (status IN ('in_preparation', 'open', 'paused')),
  target_artists INTEGER NOT NULL CHECK (target_artists BETWEEN 0 AND 500),
  target_works INTEGER NOT NULL CHECK (target_works BETWEEN 0 AND 5000),
  opened_at TEXT,
  opened_by TEXT,
  updated_at TEXT NOT NULL CHECK (length(updated_at) BETWEEN 20 AND 30),
  updated_by TEXT NOT NULL,
  CHECK (gallery_id <> 'contemporary' OR status = 'open'),
  CHECK (gallery_id <> 'everyday' OR status = 'open'),
  CHECK (status <> 'open' OR (opened_at IS NOT NULL AND opened_by IS NOT NULL))
);

CREATE TABLE gallery_memberships_new (
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  gallery_id TEXT NOT NULL CHECK (gallery_id IN ('contemporary', 'spaces', 'being', 'everyday')),
  state TEXT NOT NULL CHECK (state IN ('proposed', 'founder_approved', 'artist_accepted', 'live', 'declined', 'refused', 'withdrawn')),
  source TEXT NOT NULL CHECK (source IN ('existing_contemporary', 'founder_invitation', 'application', 'founder_curation', 'artist_request')),
  application_ref TEXT CHECK (application_ref IS NULL OR length(application_ref) BETWEEN 8 AND 40),
  proposed_by TEXT NOT NULL,
  proposed_at TEXT NOT NULL,
  founder_approved_by TEXT,
  founder_approved_at TEXT,
  artist_accepted_at TEXT,
  closed_by TEXT,
  closed_at TEXT,
  updated_at TEXT NOT NULL CHECK (length(updated_at) BETWEEN 20 AND 30), founder_placed_at TEXT CHECK (founder_placed_at IS NULL OR length(founder_placed_at) BETWEEN 20 AND 30),
  PRIMARY KEY (artist_id, gallery_id),
  CHECK (source <> 'application' OR application_ref IS NOT NULL),
  CHECK (state NOT IN ('founder_approved', 'live') OR (founder_approved_at IS NOT NULL AND founder_approved_by IS NOT NULL)),
  CHECK (state NOT IN ('artist_accepted', 'live') OR artist_accepted_at IS NOT NULL),
  CHECK (state NOT IN ('declined', 'refused', 'withdrawn') OR (closed_at IS NOT NULL AND closed_by IS NOT NULL))
);

CREATE TABLE artwork_placements_new (
  artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  gallery_id TEXT NOT NULL CHECK (gallery_id IN ('contemporary', 'spaces', 'being', 'everyday')),
  state TEXT NOT NULL CHECK (state IN ('proposed', 'founder_approved', 'artist_accepted', 'live', 'declined', 'refused', 'withdrawn')),
  proposed_by TEXT NOT NULL,
  proposed_at TEXT NOT NULL,
  founder_approved_by TEXT,
  founder_approved_at TEXT,
  artist_accepted_at TEXT,
  closed_by TEXT,
  closed_at TEXT,
  updated_at TEXT NOT NULL CHECK (length(updated_at) BETWEEN 20 AND 30), founder_placed_at TEXT CHECK (founder_placed_at IS NULL OR length(founder_placed_at) BETWEEN 20 AND 30),
  PRIMARY KEY (artwork_id, gallery_id),
  CHECK (gallery_id <> 'contemporary' OR state = 'withdrawn'),
  CHECK (state NOT IN ('founder_approved', 'live') OR (founder_approved_at IS NOT NULL AND founder_approved_by IS NOT NULL)),
  CHECK (state NOT IN ('artist_accepted', 'live') OR artist_accepted_at IS NOT NULL),
  CHECK (state NOT IN ('declined', 'refused', 'withdrawn') OR (closed_at IS NOT NULL AND closed_by IS NOT NULL))
);

CREATE TABLE gallery_order_new (
  gallery_id TEXT NOT NULL CHECK (gallery_id IN ('contemporary', 'spaces', 'being', 'everyday')),
  position INTEGER NOT NULL CHECK (position >= 1 AND position <= 100000),
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  updated_at TEXT NOT NULL CHECK (length(updated_at) BETWEEN 20 AND 30),
  updated_by TEXT NOT NULL,
  PRIMARY KEY (gallery_id, position),
  UNIQUE (gallery_id, artist_id),
  CHECK (gallery_id <> 'contemporary' OR position >= 26)
);

CREATE TABLE gallery_features_new (
  gallery_id TEXT NOT NULL CHECK (gallery_id IN ('spaces', 'being', 'everyday')),
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 6),
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  updated_at TEXT NOT NULL CHECK (length(updated_at) BETWEEN 20 AND 30),
  updated_by TEXT NOT NULL,
  PRIMARY KEY (gallery_id, position),
  UNIQUE (gallery_id, artist_id)
);

CREATE TABLE image_use_requests_new (
  id TEXT PRIMARY KEY,
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('homepage_feature', 'promotional_campaign', 'social_media', 'editorial_feature', 'video_feature')),
  gallery_id TEXT CHECK (gallery_id IS NULL OR gallery_id IN ('contemporary', 'spaces', 'being', 'everyday')),
  artwork_ids TEXT NOT NULL CHECK (length(artwork_ids) BETWEEN 2 AND 2000),
  purpose TEXT NOT NULL CHECK (length(purpose) BETWEEN 10 AND 600),
  channels TEXT NOT NULL CHECK (length(channels) BETWEEN 2 AND 300),
  valid_until TEXT,
  request_text_sha256 TEXT NOT NULL CHECK (length(request_text_sha256) = 64),
  status TEXT NOT NULL CHECK (status IN ('open', 'answered', 'cancelled')),
  requested_by TEXT NOT NULL,
  requested_at TEXT NOT NULL CHECK (length(requested_at) BETWEEN 20 AND 30),
  closed_at TEXT,
  CHECK (status = 'open' OR closed_at IS NOT NULL)
);

CREATE TABLE image_use_consents_new (
  id TEXT PRIMARY KEY,
  request_id TEXT REFERENCES image_use_requests_new(id) ON DELETE CASCADE,
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('homepage_feature', 'promotional_campaign', 'social_media', 'editorial_feature', 'video_feature')),
  gallery_id TEXT CHECK (gallery_id IS NULL OR gallery_id IN ('contemporary', 'spaces', 'being', 'everyday')),
  artwork_ids TEXT NOT NULL CHECK (length(artwork_ids) BETWEEN 2 AND 2000),
  purpose TEXT NOT NULL CHECK (length(purpose) BETWEEN 10 AND 600),
  channels TEXT NOT NULL CHECK (length(channels) BETWEEN 2 AND 300),
  valid_until TEXT,
  answer TEXT NOT NULL CHECK (answer IN ('yes', 'no')),
  method TEXT NOT NULL CHECK (method IN ('studio', 'email_logged_by_founder')),
  request_text_sha256 TEXT NOT NULL CHECK (length(request_text_sha256) = 64),
  recorded_by TEXT NOT NULL,
  created_at TEXT NOT NULL CHECK (length(created_at) BETWEEN 20 AND 30)
);

CREATE TABLE gallery_showcase_new (
  gallery_id TEXT NOT NULL CHECK (gallery_id IN ('contemporary', 'spaces', 'being', 'everyday')),
  stage TEXT NOT NULL CHECK (stage IN ('draft', 'published')),
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 3),
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  updated_at TEXT NOT NULL CHECK (length(updated_at) BETWEEN 20 AND 30),
  updated_by TEXT NOT NULL CHECK (length(updated_by) BETWEEN 3 AND 200),
  PRIMARY KEY (gallery_id, stage, position),
  UNIQUE (gallery_id, stage, artwork_id)
);

CREATE TABLE gallery_curation_new (
  gallery_id TEXT NOT NULL CHECK (gallery_id IN ('contemporary', 'spaces', 'being', 'everyday')),
  stage TEXT NOT NULL CHECK (stage IN ('draft', 'published')),
  position INTEGER NOT NULL CHECK (position BETWEEN 4 AND 100000),
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  artwork_id TEXT REFERENCES artworks(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL CHECK (length(updated_at) BETWEEN 20 AND 30),
  updated_by TEXT NOT NULL CHECK (length(updated_by) BETWEEN 3 AND 200),
  PRIMARY KEY (gallery_id, stage, position),
  UNIQUE (gallery_id, stage, artist_id)
);

CREATE TABLE gallery_display_choices_new (
  gallery_id TEXT NOT NULL CHECK (gallery_id IN ('contemporary', 'spaces', 'being', 'everyday')),
  stage TEXT NOT NULL CHECK (stage IN ('draft', 'published')),
  artist_id TEXT NOT NULL,
  artwork_id TEXT NOT NULL,
  chosen_at TEXT NOT NULL CHECK (length(chosen_at) BETWEEN 20 AND 30),
  chosen_by TEXT NOT NULL,
  PRIMARY KEY (gallery_id, stage, artist_id)
);

-- 2 · copy every row, column by column (nothing is transformed)
INSERT INTO gallery_settings_new (gallery_id, status, target_artists, target_works, opened_at, opened_by, updated_at, updated_by)
  SELECT gallery_id, status, target_artists, target_works, opened_at, opened_by, updated_at, updated_by FROM gallery_settings;
INSERT INTO gallery_memberships_new (artist_id, gallery_id, state, source, application_ref, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, closed_by, closed_at, updated_at, founder_placed_at)
  SELECT artist_id, gallery_id, state, source, application_ref, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, closed_by, closed_at, updated_at, founder_placed_at FROM gallery_memberships;
INSERT INTO artwork_placements_new (artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, closed_by, closed_at, updated_at, founder_placed_at)
  SELECT artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, closed_by, closed_at, updated_at, founder_placed_at FROM artwork_placements;
INSERT INTO gallery_order_new (gallery_id, position, artist_id, updated_at, updated_by)
  SELECT gallery_id, position, artist_id, updated_at, updated_by FROM gallery_order;
INSERT INTO gallery_features_new (gallery_id, position, artist_id, artwork_id, updated_at, updated_by)
  SELECT gallery_id, position, artist_id, artwork_id, updated_at, updated_by FROM gallery_features;
INSERT INTO image_use_requests_new (id, artist_id, scope, gallery_id, artwork_ids, purpose, channels, valid_until, request_text_sha256, status, requested_by, requested_at, closed_at)
  SELECT id, artist_id, scope, gallery_id, artwork_ids, purpose, channels, valid_until, request_text_sha256, status, requested_by, requested_at, closed_at FROM image_use_requests;
INSERT INTO image_use_consents_new (id, request_id, artist_id, scope, gallery_id, artwork_ids, purpose, channels, valid_until, answer, method, request_text_sha256, recorded_by, created_at)
  SELECT id, request_id, artist_id, scope, gallery_id, artwork_ids, purpose, channels, valid_until, answer, method, request_text_sha256, recorded_by, created_at FROM image_use_consents;
INSERT INTO gallery_showcase_new (gallery_id, stage, position, artist_id, artwork_id, updated_at, updated_by)
  SELECT gallery_id, stage, position, artist_id, artwork_id, updated_at, updated_by FROM gallery_showcase;
INSERT INTO gallery_curation_new (gallery_id, stage, position, artist_id, artwork_id, updated_at, updated_by)
  SELECT gallery_id, stage, position, artist_id, artwork_id, updated_at, updated_by FROM gallery_curation;
INSERT INTO gallery_display_choices_new (gallery_id, stage, artist_id, artwork_id, chosen_at, chosen_by)
  SELECT gallery_id, stage, artist_id, artwork_id, chosen_at, chosen_by FROM gallery_display_choices;

-- 3 · the copy guard: every table's new copy holds exactly the same rows as the original, or the whole migration fails
--     here (json() refuses the malformed text) BEFORE anything is dropped, and D1 returns the database to its original state
SELECT CASE WHEN (SELECT COUNT(*) FROM gallery_settings) = (SELECT COUNT(*) FROM gallery_settings_new)
  AND NOT EXISTS (SELECT * FROM gallery_settings EXCEPT SELECT * FROM gallery_settings_new) AND NOT EXISTS (SELECT * FROM gallery_settings_new EXCEPT SELECT * FROM gallery_settings)
  THEN 'gallery_settings copied exactly' ELSE json('REFUSED: gallery_settings was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_gallery_settings;
SELECT CASE WHEN (SELECT COUNT(*) FROM gallery_memberships) = (SELECT COUNT(*) FROM gallery_memberships_new)
  AND NOT EXISTS (SELECT * FROM gallery_memberships EXCEPT SELECT * FROM gallery_memberships_new) AND NOT EXISTS (SELECT * FROM gallery_memberships_new EXCEPT SELECT * FROM gallery_memberships)
  THEN 'gallery_memberships copied exactly' ELSE json('REFUSED: gallery_memberships was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_gallery_memberships;
SELECT CASE WHEN (SELECT COUNT(*) FROM artwork_placements) = (SELECT COUNT(*) FROM artwork_placements_new)
  AND NOT EXISTS (SELECT * FROM artwork_placements EXCEPT SELECT * FROM artwork_placements_new) AND NOT EXISTS (SELECT * FROM artwork_placements_new EXCEPT SELECT * FROM artwork_placements)
  THEN 'artwork_placements copied exactly' ELSE json('REFUSED: artwork_placements was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_artwork_placements;
SELECT CASE WHEN (SELECT COUNT(*) FROM gallery_order) = (SELECT COUNT(*) FROM gallery_order_new)
  AND NOT EXISTS (SELECT * FROM gallery_order EXCEPT SELECT * FROM gallery_order_new) AND NOT EXISTS (SELECT * FROM gallery_order_new EXCEPT SELECT * FROM gallery_order)
  THEN 'gallery_order copied exactly' ELSE json('REFUSED: gallery_order was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_gallery_order;
SELECT CASE WHEN (SELECT COUNT(*) FROM gallery_features) = (SELECT COUNT(*) FROM gallery_features_new)
  AND NOT EXISTS (SELECT * FROM gallery_features EXCEPT SELECT * FROM gallery_features_new) AND NOT EXISTS (SELECT * FROM gallery_features_new EXCEPT SELECT * FROM gallery_features)
  THEN 'gallery_features copied exactly' ELSE json('REFUSED: gallery_features was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_gallery_features;
SELECT CASE WHEN (SELECT COUNT(*) FROM image_use_requests) = (SELECT COUNT(*) FROM image_use_requests_new)
  AND NOT EXISTS (SELECT * FROM image_use_requests EXCEPT SELECT * FROM image_use_requests_new) AND NOT EXISTS (SELECT * FROM image_use_requests_new EXCEPT SELECT * FROM image_use_requests)
  THEN 'image_use_requests copied exactly' ELSE json('REFUSED: image_use_requests was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_image_use_requests;
SELECT CASE WHEN (SELECT COUNT(*) FROM image_use_consents) = (SELECT COUNT(*) FROM image_use_consents_new)
  AND NOT EXISTS (SELECT * FROM image_use_consents EXCEPT SELECT * FROM image_use_consents_new) AND NOT EXISTS (SELECT * FROM image_use_consents_new EXCEPT SELECT * FROM image_use_consents)
  THEN 'image_use_consents copied exactly' ELSE json('REFUSED: image_use_consents was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_image_use_consents;
SELECT CASE WHEN (SELECT COUNT(*) FROM gallery_showcase) = (SELECT COUNT(*) FROM gallery_showcase_new)
  AND NOT EXISTS (SELECT * FROM gallery_showcase EXCEPT SELECT * FROM gallery_showcase_new) AND NOT EXISTS (SELECT * FROM gallery_showcase_new EXCEPT SELECT * FROM gallery_showcase)
  THEN 'gallery_showcase copied exactly' ELSE json('REFUSED: gallery_showcase was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_gallery_showcase;
SELECT CASE WHEN (SELECT COUNT(*) FROM gallery_curation) = (SELECT COUNT(*) FROM gallery_curation_new)
  AND NOT EXISTS (SELECT * FROM gallery_curation EXCEPT SELECT * FROM gallery_curation_new) AND NOT EXISTS (SELECT * FROM gallery_curation_new EXCEPT SELECT * FROM gallery_curation)
  THEN 'gallery_curation copied exactly' ELSE json('REFUSED: gallery_curation was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_gallery_curation;
SELECT CASE WHEN (SELECT COUNT(*) FROM gallery_display_choices) = (SELECT COUNT(*) FROM gallery_display_choices_new)
  AND NOT EXISTS (SELECT * FROM gallery_display_choices EXCEPT SELECT * FROM gallery_display_choices_new) AND NOT EXISTS (SELECT * FROM gallery_display_choices_new EXCEPT SELECT * FROM gallery_display_choices)
  THEN 'gallery_display_choices copied exactly' ELSE json('REFUSED: gallery_display_choices was not copied exactly; migration 0041 stopped before dropping anything') END AS guard_gallery_display_choices;

-- 4 · drop the originals, children first (their indexes and triggers go with them)
DROP TABLE image_use_consents;
DROP TABLE image_use_requests;
DROP TABLE gallery_curation;
DROP TABLE gallery_showcase;
DROP TABLE gallery_features;
DROP TABLE gallery_order;
DROP TABLE artwork_placements;
DROP TABLE gallery_memberships;
DROP TABLE gallery_settings;
DROP TABLE gallery_display_choices;

-- 5 · the indexes and refusal-only guards, recreated with their original names on the new tables (SQLite carries them
--     with the table through the rename in step 6, and rewrites the table names they mention)
CREATE INDEX gallery_memberships_gallery ON gallery_memberships_new(gallery_id, state);
CREATE INDEX artwork_placements_artist ON artwork_placements_new(artist_id);
CREATE INDEX artwork_placements_gallery ON artwork_placements_new(gallery_id, state);
CREATE INDEX image_use_requests_artist ON image_use_requests_new(artist_id, status);
CREATE INDEX image_use_consents_artist ON image_use_consents_new(artist_id, scope, created_at);
CREATE INDEX gallery_display_choices_work ON gallery_display_choices_new(artwork_id);
CREATE TRIGGER gallery_showcase_artist_insert BEFORE INSERT ON gallery_showcase_new
  WHEN NOT EXISTS (SELECT 1 FROM artworks WHERE id = NEW.artwork_id AND artist_id = NEW.artist_id)
  BEGIN SELECT RAISE(ABORT, 'gallery_showcase: the artwork does not belong to that artist'); END;
CREATE TRIGGER gallery_showcase_artist_update BEFORE UPDATE OF artist_id, artwork_id ON gallery_showcase_new
  WHEN NOT EXISTS (SELECT 1 FROM artworks WHERE id = NEW.artwork_id AND artist_id = NEW.artist_id)
  BEGIN SELECT RAISE(ABORT, 'gallery_showcase: the artwork does not belong to that artist'); END;
CREATE TRIGGER gallery_curation_artist_insert BEFORE INSERT ON gallery_curation_new
  WHEN NEW.artwork_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM artworks WHERE id = NEW.artwork_id AND artist_id = NEW.artist_id)
  BEGIN SELECT RAISE(ABORT, 'gallery_curation: the artwork does not belong to that artist'); END;
CREATE TRIGGER gallery_curation_artist_update BEFORE UPDATE OF artist_id, artwork_id ON gallery_curation_new
  WHEN NEW.artwork_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM artworks WHERE id = NEW.artwork_id AND artist_id = NEW.artist_id)
  BEGIN SELECT RAISE(ABORT, 'gallery_curation: the artwork does not belong to that artist'); END;
CREATE TRIGGER gallery_curation_once BEFORE INSERT ON gallery_curation_new
  WHEN EXISTS (SELECT 1 FROM gallery_showcase_new s WHERE s.gallery_id = NEW.gallery_id AND s.stage = NEW.stage AND s.artist_id = NEW.artist_id)
  BEGIN SELECT RAISE(ABORT, 'gallery_curation: that artist already holds an opening-row place in this gallery'); END;

-- 6 · give the new tables the original names
ALTER TABLE gallery_settings_new RENAME TO gallery_settings;
ALTER TABLE gallery_memberships_new RENAME TO gallery_memberships;
ALTER TABLE artwork_placements_new RENAME TO artwork_placements;
ALTER TABLE gallery_order_new RENAME TO gallery_order;
ALTER TABLE gallery_features_new RENAME TO gallery_features;
ALTER TABLE image_use_requests_new RENAME TO image_use_requests;
ALTER TABLE image_use_consents_new RENAME TO image_use_consents;
ALTER TABLE gallery_showcase_new RENAME TO gallery_showcase;
ALTER TABLE gallery_curation_new RENAME TO gallery_curation;
ALTER TABLE gallery_display_choices_new RENAME TO gallery_display_choices;

-- 7 · the closing check (inside the same run): the result is complete, or the whole migration is undone
SELECT CASE WHEN (SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('gallery_settings', 'gallery_memberships', 'artwork_placements', 'gallery_order', 'gallery_features', 'image_use_requests', 'image_use_consents', 'gallery_showcase', 'gallery_curation', 'gallery_display_choices') AND sql LIKE '%''everyday''%') = 10
  AND (SELECT COUNT(*) FROM sqlite_master WHERE name LIKE '%\_new' ESCAPE '\') = 0
  AND (SELECT COUNT(*) FROM sqlite_master WHERE sql LIKE '%\_new%' ESCAPE '\' AND (name IN ('gallery_settings', 'gallery_memberships', 'artwork_placements', 'gallery_order', 'gallery_features', 'image_use_requests', 'image_use_consents', 'gallery_showcase', 'gallery_curation', 'gallery_display_choices') OR tbl_name IN ('gallery_settings', 'gallery_memberships', 'artwork_placements', 'gallery_order', 'gallery_features', 'image_use_requests', 'image_use_consents', 'gallery_showcase', 'gallery_curation', 'gallery_display_choices'))) = 0
  AND (SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger' AND name IN ('gallery_showcase_artist_insert', 'gallery_showcase_artist_update', 'gallery_curation_artist_insert', 'gallery_curation_artist_update', 'gallery_curation_once')) = 5
  AND (SELECT COUNT(*) FROM sqlite_master WHERE type = 'index' AND name IN ('gallery_memberships_gallery', 'artwork_placements_artist', 'artwork_placements_gallery', 'image_use_requests_artist', 'image_use_consents_artist', 'gallery_display_choices_work')) = 6
  AND (SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'gallery_settings' AND sql LIKE '%gallery_id <> ''everyday'' OR status = ''open''%') = 1
  THEN 'migration 0041 complete' ELSE json('REFUSED: migration 0041 did not complete as declared') END AS closing_check;
