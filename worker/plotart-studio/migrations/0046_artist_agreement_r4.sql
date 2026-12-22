-- PlotArt Studio: revised 12-month attribution and matched image licence, 22 December 2026.
-- Founder approval of this exact migration and new texts required before D1 release.
-- Existing document, acceptance and invitation records are untouched. A separate offer record
-- preserves prior unsigned R2/R3 invitations while proposing R4 for fresh acceptance.
INSERT INTO gallery_agreement_documents (doc_id, kind, title, text_status, html_sha256, pdf_sha256, effective_at, created_at)
VALUES ('PA-GAA-2026-12-R4', 'gallery_artist_agreement', 'PlotArt Artist Agreement', 'fixed', '220fcb285eb1752b2f2aa88b8966c7c7a1e207bcc72325ca127580e198c46b48', 'c71a0c38eadb8f819a360f7c87af2ba600e450dbd6ebbecdd6e9fa987ecb703e', strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now'));
INSERT INTO agreement_documents (doc_id, kind, title, text_status, html_sha256, pdf_sha256, effective_at, created_at)
VALUES ('PA-GPIL-2026-12-R3', 'gallery_licence', 'PlotArt Gallery Publication and Image Licence', 'fixed', '880e2c2e61ea1470763115a7ba8d7e6eb54a4fe69a09b4c895e7515e7336863e', 'a127c4ec202bf9a5566a0016139a3cd8ecbda7851dc555cca07666f12a30b9f4', strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now'));
CREATE TABLE artist_agreement_r4_offers (
  artist_id TEXT PRIMARY KEY REFERENCES artists(id),
  agreement_version TEXT NOT NULL CHECK (agreement_version = 'PA-GAA-2026-12-R4'),
  licence_version TEXT NOT NULL CHECK (licence_version = 'PA-GPIL-2026-12-R3'),
  assigned_by TEXT NOT NULL,
  assigned_at TEXT NOT NULL
);
CREATE TRIGGER artist_agreement_r4_offers_unsigned BEFORE INSERT ON artist_agreement_r4_offers
WHEN NOT EXISTS (SELECT 1 FROM artists a JOIN artist_terms t ON t.artist_id = a.id
  WHERE a.id = NEW.artist_id AND a.founding = 0 AND t.track = 'gallery_artist'
    AND a.first_published_at IS NULL AND a.licence_accepted_at IS NULL
    AND (a.created_at = NEW.assigned_at OR EXISTS (SELECT 1 FROM artist_agreement_versions v WHERE v.artist_id = a.id)))
  OR EXISTS (SELECT 1 FROM agreement_acceptances x WHERE x.artist_id = NEW.artist_id)
  OR EXISTS (SELECT 1 FROM gallery_agreement_acceptances x WHERE x.artist_id = NEW.artist_id)
BEGIN SELECT RAISE(ABORT, 'R4 may only be offered before any agreement or licence acceptance'); END;
CREATE TRIGGER artist_agreement_r4_offers_no_update BEFORE UPDATE ON artist_agreement_r4_offers
BEGIN SELECT RAISE(ABORT, 'R4 offer records never change'); END;
CREATE TRIGGER artist_agreement_r4_offers_no_delete BEFORE DELETE ON artist_agreement_r4_offers
WHEN NOT EXISTS (SELECT 1 FROM record_retention r WHERE r.artist_id = OLD.artist_id AND julianday(r.delete_after) <= julianday('now'))
BEGIN SELECT RAISE(ABORT, 'R4 offer records are kept until retention ends'); END;
-- New offer for artists who have not accepted or published, including James if still unsigned.
INSERT INTO artist_agreement_r4_offers (artist_id, agreement_version, licence_version, assigned_by, assigned_at)
SELECT a.id, 'PA-GAA-2026-12-R4', 'PA-GPIL-2026-12-R3', 'founder-approved R4 revision', strftime('%Y-%m-%dT%H:%M:%SZ','now')
FROM artists a JOIN artist_terms t ON t.artist_id=a.id JOIN artist_agreement_versions v ON v.artist_id=a.id
WHERE a.founding=0 AND t.track='gallery_artist' AND a.first_published_at IS NULL AND a.licence_accepted_at IS NULL
AND a.account_status IN ('invited','active')
AND NOT EXISTS (SELECT 1 FROM agreement_acceptances x WHERE x.artist_id=a.id)
AND NOT EXISTS (SELECT 1 FROM gallery_agreement_acceptances x WHERE x.artist_id=a.id);
