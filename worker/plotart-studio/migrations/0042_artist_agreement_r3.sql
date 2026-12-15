-- PlotArt Studio · migration 0042 · Artist Agreement PA-GAA-2026-12-R3 for NEW Gallery Artist invitations (development 15 Dec 2026)
-- PROPOSAL FOR FOUNDER APPROVAL. NOT RUN against any real database. Separate from migration 0041 so each can be approved on
-- its own; it needs 0041 only in the sense that R3 names Everyday, which 0041 creates.
--
-- Why: PA-GAA-2026-11-R2 clause 2.1 says "PlotArt curates Irish art across three galleries: Contemporary, Spaces and Being".
-- R2 has been accepted by artists, so its text, identifier, fingerprints and every acceptance stay exactly as they are
-- (agreements/build.cjs rule: a changed text is a new identifier). R3 is identical to R2 except:
--   - identifier PA-GAA-2026-12-R3 and "Text of 15 December 2026";
--   - clause 2.1: "PlotArt curates Irish art across four galleries: Contemporary, Spaces, Being and Everyday.";
--   - the acceptance statement names PA-GAA-2026-12-R3 (the Image Licence stays PA-GPIL-2026-11-R2, unchanged).
-- Its files and fingerprints are agreements/issued/PA-GAA-2026-12-R3.{html,pdf} and agreements/issued/fingerprints.json.
--
-- What this does:
--   1 installs the fixed R3 text record in gallery_agreement_documents (its fingerprints; the table's own guards keep it
--     unchangeable), which is what makes the Studio offer R3 to NEW Gallery Artist invitations from then on;
--   2 widens the version lock artist_agreement_versions (0030) from R2 only to R2 or R3, rebuilding it the lossless way
--     (SQLite cannot change a CHECK in place): built beside the original, every row copied unchanged, the copy proved
--     identical before the original is dropped, the three refusal-only guards recreated under their original names, then
--     renamed into place, with a closing check. The guards are recreated only AFTER the copy, so the copy itself is never
--     mistaken for a new invitation.
-- What it does NOT do: change any artist's agreement version, acceptance, fingerprint, licence, commission or programme.
-- Every artist already holding R2 (or the Founding Artist Agreement, or PA-GAA-2026-11, or the licence alone) keeps it; the
-- version lock still refuses any change to an existing row and still allows a version only at the moment of invitation.
--
-- Class: DESTRUCTIVE in the migration check's terms (it recreates an existing table and writes to an existing one), so it runs
-- in "studio-database" and waits for the founder's own Approve, after both backups.
-- Declared tables: artist_agreement_versions, artist_agreement_versions_new, gallery_agreement_documents.
-- Preconditions: migrations up to 0041 have run; the founder has approved this exact file (SHA-256) and the R3 text.
-- Rollback: the Time Travel restore point, and only before any artist has accepted R3.
-- Proven by test/prove-migration-0042.mjs.

-- 1 · the fixed R3 text (identical to agreements/issued; fingerprints in agreements/issued/fingerprints.json)
INSERT INTO gallery_agreement_documents (doc_id, kind, title, text_status, html_sha256, pdf_sha256, effective_at, created_at)
VALUES ('PA-GAA-2026-12-R3', 'gallery_artist_agreement', 'PlotArt Artist Agreement', 'fixed', '4af4c2e9fe9fd5a081a3e57d64db07e5b5aa6f3b29fd65e977f070b718bbc488', '05b425149d596327411309a751cf17a40915c31a037fdaa07b0019a7cd611bc1', strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now'));

-- 2 · the version lock, rebuilt to allow R2 or R3
CREATE TABLE artist_agreement_versions_new (
  artist_id         TEXT PRIMARY KEY REFERENCES artists(id),
  agreement_version TEXT NOT NULL CHECK (agreement_version IN ('PA-GAA-2026-11-R2', 'PA-GAA-2026-12-R3')),
  licence_version   TEXT NOT NULL CHECK (licence_version = 'PA-GPIL-2026-11-R2'),
  assigned_by       TEXT NOT NULL,
  assigned_at       TEXT NOT NULL
);

INSERT INTO artist_agreement_versions_new (artist_id, agreement_version, licence_version, assigned_by, assigned_at)
  SELECT artist_id, agreement_version, licence_version, assigned_by, assigned_at FROM artist_agreement_versions;

SELECT CASE WHEN (SELECT COUNT(*) FROM artist_agreement_versions) = (SELECT COUNT(*) FROM artist_agreement_versions_new)
  AND NOT EXISTS (SELECT * FROM artist_agreement_versions EXCEPT SELECT * FROM artist_agreement_versions_new)
  AND NOT EXISTS (SELECT * FROM artist_agreement_versions_new EXCEPT SELECT * FROM artist_agreement_versions)
  THEN 'artist_agreement_versions copied exactly' ELSE json('REFUSED: artist_agreement_versions was not copied exactly; migration 0042 stopped before dropping anything') END AS copy_guard;

DROP TABLE artist_agreement_versions;

-- (its refusal-only guards, recreated with their original names and messages on the new table)
CREATE TRIGGER artist_agreement_versions_at_invitation BEFORE INSERT ON artist_agreement_versions_new
WHEN NOT EXISTS (SELECT 1 FROM artists a WHERE a.id = NEW.artist_id AND a.created_at = NEW.assigned_at AND a.founding = 0)
  OR EXISTS (SELECT 1 FROM agreement_acceptances x WHERE x.artist_id = NEW.artist_id)
  OR EXISTS (SELECT 1 FROM gallery_agreement_acceptances y WHERE y.artist_id = NEW.artist_id)
BEGIN SELECT RAISE(ABORT, 'an agreement version is fixed only when the artist is invited'); END;
CREATE TRIGGER artist_agreement_versions_no_delete BEFORE DELETE ON artist_agreement_versions_new
WHEN NOT EXISTS (SELECT 1 FROM record_retention r WHERE r.artist_id = OLD.artist_id AND julianday(r.delete_after) <= julianday('now'))
BEGIN SELECT RAISE(ABORT, 'artist_agreement_versions is kept until its retention period has ended'); END;
CREATE TRIGGER artist_agreement_versions_no_update BEFORE UPDATE ON artist_agreement_versions_new
BEGIN SELECT RAISE(ABORT, 'an artist''s agreement version never changes: a different agreement needs a new, expressly accepted text'); END;

ALTER TABLE artist_agreement_versions_new RENAME TO artist_agreement_versions;

-- 3 · the closing check
SELECT CASE WHEN (SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'artist_agreement_versions' AND sql LIKE '%PA-GAA-2026-12-R3%') = 1
  AND (SELECT COUNT(*) FROM sqlite_master WHERE name = 'artist_agreement_versions_new' OR sql LIKE '%artist_agreement_versions_new%') = 0
  AND (SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'artist_agreement_versions' AND name IN ('artist_agreement_versions_at_invitation', 'artist_agreement_versions_no_delete', 'artist_agreement_versions_no_update')) = 3
  AND (SELECT COUNT(*) FROM gallery_agreement_documents WHERE doc_id = 'PA-GAA-2026-12-R3' AND html_sha256 = '4af4c2e9fe9fd5a081a3e57d64db07e5b5aa6f3b29fd65e977f070b718bbc488' AND pdf_sha256 = '05b425149d596327411309a751cf17a40915c31a037fdaa07b0019a7cd611bc1') = 1
  THEN 'migration 0042 complete' ELSE json('REFUSED: migration 0042 did not complete as declared') END AS closing_check;
