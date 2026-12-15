-- PlotArt Studio · migration 0042 · Artist Agreement R3 for NEW invitations, and the identified Everyday acceptance records
-- for EXISTING artists (development 15 Dec 2026; revision 2 after the founder's review of PR 222).
-- PROPOSAL FOR FOUNDER APPROVAL. NOT RUN against any real database.
--
-- REQUIRED before any Everyday invitation or placement: the Studio refuses every Everyday membership action until this
-- migration (and 0041) is installed. The public Everyday page may be released before it, open and empty.
--
-- Why: PA-GAA-2026-11-R2 clause 2.1 says "PlotArt curates Irish art across three galleries: Contemporary, Spaces and Being".
-- No historical agreement, identifier, fingerprint or acceptance changes here. Instead:
--   1 R3: PA-GAA-2026-12-R3, identical to R2 except its identifier and date, clause 2.1 ("PlotArt curates Irish art across
--     four galleries: Contemporary, Spaces, Being and Everyday.") and its acceptance statement. Installed so that NEW Gallery
--     Artist invitations are fixed on R3 and accept it in the ordinary agreement flow.
--   2 The version lock artist_agreement_versions (0030) is widened from R2 only to R2 or R3, rebuilt losslessly (built beside
--     the original, every row copied, the copy proved identical BEFORE the original is dropped, its three refusal-only guards
--     recreated only after the copy, closing check). An existing artist can still never be moved between versions.
--   3 everyday_consent_documents: the two fixed, fingerprinted texts an existing artist may accept for Everyday:
--       PA-EVV-2026-12  Everyday Variation to PA-GAA-2026-11-R2 (adds Everyday to clause 2.1; nothing else changes), for R2
--                       Gallery Artists only;
--       PA-EVC-2026-12  Everyday Placement Consent (permission to include the gallery in Everyday; nothing else changes), for
--                       Founding, PA-GAA-2026-11, licence-only and other earlier artists only.
--   4 everyday_consents: the append-only record of each acceptance (document identifier, HTML and PDF fingerprints, the
--     exact statement ticked, artist, Studio account, names, time, method) and of each withdrawal (leaving Everyday). The
--     database itself refuses a row whose document or fingerprints are not the installed text, the wrong document for the
--     artist's agreement, any change and any deletion before the retention period has ended.
-- Texts and fingerprints: agreements/issued/{PA-GAA-2026-12-R3,PA-EVV-2026-12,PA-EVC-2026-12}.{html,pdf} and
-- agreements/issued/fingerprints.json (no earlier entry changed).
--
-- What it does NOT do: change any artist's agreement version, acceptance, fingerprint, licence, commission or programme;
-- write any consent; place anyone in Everyday.
--
-- Class: DESTRUCTIVE in the migration check's terms (it recreates an existing table and writes to an existing one), so it runs
-- in "studio-database" and waits for the founder's own Approve, after both backups.
-- Declared tables: artist_agreement_versions, artist_agreement_versions_new, gallery_agreement_documents,
-- everyday_consent_documents, everyday_consents.
-- Preconditions: migration 0041 has run; the founder has approved this exact file (SHA-256) and the three texts.
-- A second run is refused: the workflow's preflight refuses a file already applied, and the SQL itself fails on its first
-- statement (R3 is already installed) and changes nothing. Rollback: the Time Travel restore point, and only before anyone
-- has accepted R3 or an Everyday text.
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

-- 3 · the identified Everyday texts for existing artists (fixed; the guards keep each row unchangeable)
CREATE TABLE everyday_consent_documents (
  doc_id       TEXT PRIMARY KEY CHECK (doc_id IN ('PA-EVV-2026-12', 'PA-EVC-2026-12')),
  kind         TEXT NOT NULL CHECK (kind IN ('everyday_variation_r2', 'everyday_placement_consent')),
  title        TEXT NOT NULL,
  text_status  TEXT NOT NULL CHECK (text_status IN ('fixed')),
  html_sha256  TEXT NOT NULL CHECK (length(html_sha256) = 64),
  pdf_sha256   TEXT NOT NULL CHECK (length(pdf_sha256) = 64),
  effective_at TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  CHECK ((doc_id = 'PA-EVV-2026-12') = (kind = 'everyday_variation_r2'))
);
INSERT INTO everyday_consent_documents (doc_id, kind, title, text_status, html_sha256, pdf_sha256, effective_at, created_at)
VALUES ('PA-EVV-2026-12', 'everyday_variation_r2', 'PlotArt Everyday Variation', 'fixed', 'f05389294446502cf773e4c7497a3fc2e114cabaa98585d9c526c4b940e04560', '114b5f7699ade92aac4e2b1d7ca3aac27a0e749e8a596816c9788b01944ec19a', strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now'));
INSERT INTO everyday_consent_documents (doc_id, kind, title, text_status, html_sha256, pdf_sha256, effective_at, created_at)
VALUES ('PA-EVC-2026-12', 'everyday_placement_consent', 'PlotArt Everyday Placement Consent', 'fixed', 'a918cff32f3030a3d63858977f455f379e649267a5f4e25029d3dbb836345074', '4c3c3e8db605d87cde75b50bf8a65d0188c656c7c6e53e2a536ec3c89a068dec', strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now'));
CREATE TRIGGER everyday_consent_documents_no_update BEFORE UPDATE ON everyday_consent_documents
BEGIN SELECT RAISE(ABORT, 'everyday_consent_documents rows never change: install a new identifier'); END;
CREATE TRIGGER everyday_consent_documents_no_delete BEFORE DELETE ON everyday_consent_documents
BEGIN SELECT RAISE(ABORT, 'everyday_consent_documents rows are never removed'); END;

-- 4 · the append-only acceptance record (and withdrawals, when an artist leaves Everyday)
CREATE TABLE everyday_consents (
  id            TEXT PRIMARY KEY,
  artist_id     TEXT NOT NULL REFERENCES artists(id),
  action        TEXT NOT NULL CHECK (action IN ('accepted', 'withdrawn')),
  doc_id        TEXT NOT NULL REFERENCES everyday_consent_documents(doc_id),
  doc_sha256    TEXT NOT NULL CHECK (length(doc_sha256) = 64),      -- the HTML fingerprint of the exact text shown
  pdf_sha256    TEXT NOT NULL CHECK (length(pdf_sha256) = 64),      -- the PDF fingerprint offered for download
  statement     TEXT CHECK (statement IS NULL OR length(statement) BETWEEN 20 AND 400),   -- the exact words ticked
  account_email TEXT NOT NULL CHECK (length(account_email) BETWEEN 3 AND 200),
  display_name  TEXT NOT NULL CHECK (length(display_name) BETWEEN 1 AND 200),
  legal_name    TEXT CHECK (legal_name IS NULL OR length(legal_name) BETWEEN 2 AND 120),
  method        TEXT NOT NULL CHECK (method IN ('studio_checkbox', 'studio_leave')),
  recorded_at   TEXT NOT NULL CHECK (length(recorded_at) BETWEEN 20 AND 30),
  CHECK ((action = 'accepted' AND method = 'studio_checkbox' AND statement IS NOT NULL)
      OR (action = 'withdrawn' AND method = 'studio_leave' AND statement IS NULL AND legal_name IS NULL))
);
CREATE INDEX everyday_consents_artist ON everyday_consents(artist_id, recorded_at);
CREATE TRIGGER everyday_consents_valid BEFORE INSERT ON everyday_consents
WHEN NOT EXISTS (SELECT 1 FROM everyday_consent_documents d WHERE d.doc_id = NEW.doc_id AND d.html_sha256 = NEW.doc_sha256 AND d.pdf_sha256 = NEW.pdf_sha256)
  OR NOT EXISTS (SELECT 1 FROM artists a WHERE a.id = NEW.artist_id)
  OR (NEW.doc_id = 'PA-EVV-2026-12' AND NOT EXISTS (SELECT 1 FROM artist_agreement_versions v WHERE v.artist_id = NEW.artist_id AND v.agreement_version = 'PA-GAA-2026-11-R2'))
  OR (NEW.doc_id = 'PA-EVC-2026-12' AND EXISTS (SELECT 1 FROM artist_agreement_versions v WHERE v.artist_id = NEW.artist_id))
  OR (NEW.action = 'withdrawn' AND NOT EXISTS (SELECT 1 FROM everyday_consents c WHERE c.artist_id = NEW.artist_id AND c.doc_id = NEW.doc_id AND c.action = 'accepted'))
BEGIN SELECT RAISE(ABORT, 'everyday_consents: not the installed text, or not the right Everyday text for this artist''s agreement'); END;
CREATE TRIGGER everyday_consents_no_update BEFORE UPDATE ON everyday_consents
BEGIN SELECT RAISE(ABORT, 'everyday_consents rows never change: a withdrawal is a new row'); END;
CREATE TRIGGER everyday_consents_no_delete BEFORE DELETE ON everyday_consents
WHEN NOT EXISTS (SELECT 1 FROM record_retention r WHERE r.artist_id = OLD.artist_id AND julianday(r.delete_after) <= julianday('now'))
BEGIN SELECT RAISE(ABORT, 'everyday_consents is kept until its retention period has ended'); END;

-- 5 · the closing check
SELECT CASE WHEN (SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'artist_agreement_versions' AND sql LIKE '%PA-GAA-2026-12-R3%') = 1
  AND (SELECT COUNT(*) FROM sqlite_master WHERE name = 'artist_agreement_versions_new' OR sql LIKE '%artist_agreement_versions_new%') = 0
  AND (SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'artist_agreement_versions' AND name IN ('artist_agreement_versions_at_invitation', 'artist_agreement_versions_no_delete', 'artist_agreement_versions_no_update')) = 3
  AND (SELECT COUNT(*) FROM gallery_agreement_documents WHERE doc_id = 'PA-GAA-2026-12-R3' AND html_sha256 = '4af4c2e9fe9fd5a081a3e57d64db07e5b5aa6f3b29fd65e977f070b718bbc488' AND pdf_sha256 = '05b425149d596327411309a751cf17a40915c31a037fdaa07b0019a7cd611bc1') = 1
  AND (SELECT COUNT(*) FROM everyday_consent_documents WHERE (doc_id = 'PA-EVV-2026-12' AND html_sha256 = 'f05389294446502cf773e4c7497a3fc2e114cabaa98585d9c526c4b940e04560' AND pdf_sha256 = '114b5f7699ade92aac4e2b1d7ca3aac27a0e749e8a596816c9788b01944ec19a')
       OR (doc_id = 'PA-EVC-2026-12' AND html_sha256 = 'a918cff32f3030a3d63858977f455f379e649267a5f4e25029d3dbb836345074' AND pdf_sha256 = '4c3c3e8db605d87cde75b50bf8a65d0188c656c7c6e53e2a536ec3c89a068dec')) = 2
  AND (SELECT COUNT(*) FROM everyday_consents) = 0
  AND (SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger' AND name IN ('everyday_consent_documents_no_update', 'everyday_consent_documents_no_delete',
       'everyday_consents_valid', 'everyday_consents_no_update', 'everyday_consents_no_delete')) = 5
  THEN 'migration 0042 complete' ELSE json('REFUSED: migration 0042 did not complete as declared') END AS closing_check;
