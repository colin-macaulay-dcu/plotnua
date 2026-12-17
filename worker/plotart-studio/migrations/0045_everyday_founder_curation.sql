-- PlotArt Studio · migration 0045 · Everyday uses founder-controlled curation (17 Dec 2026)
-- PROPOSAL FOR FOUNDER APPROVAL. NOT RUN against any real database.
--
-- Everyday originally created a pending invitation when the founder selected an artist. The founder has now confirmed that
-- Everyday follows the same curatorial operating model as the other PlotArt galleries: a founder placement is live at once,
-- without asking or emailing the artist. Artists retain their normal Studio controls to leave a gallery or remove work.
--
-- This one-time data correction promotes existing Everyday rows that record a completed founder decision but are still in
-- `founder_approved`. It records the founder-placement provenance and an audit entry. A legacy pending MOVE-FROM row is left
-- untouched because completing a move must also close and clean the source gallery; the Review Desk shows it as an earlier
-- invitation with a Place now action, and current Studio code completes that move safely when chosen.
--
-- It does NOT change or delete any agreement, agreement version, acceptance, Everyday consent record, artist, artwork, image,
-- price, commission, Stripe record, curation order or public page. Earlier Everyday consent records remain immutable history.
--
-- Class: DESTRUCTIVE in the migration check's terms because it updates existing membership rows. It must run through
-- studio-d1-migration after the founder approves this exact file and its SHA-256, with the normal Time Travel restore point
-- and encrypted export. Declared tables: gallery_memberships and audit.
-- Preconditions: migrations 0033 and 0041 have run. A second run is harmless, but the migration ledger prevents one.
-- Rollback: the Time Travel restore point. Proven by test/prove-migration-0045.mjs.

INSERT INTO audit (at, actor, role, action, artist_id, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
       m.founder_approved_by,
       'founder',
       'gallery_membership_placed',
       m.artist_id,
       '{"gallery":"everyday","was":"founder_approved","migration":"0045","reason":"founder-controlled curation"}'
  FROM gallery_memberships m
 WHERE m.gallery_id = 'everyday'
   AND m.state = 'founder_approved'
   AND m.founder_approved_by IS NOT NULL
   AND (m.application_ref IS NULL OR m.application_ref NOT LIKE 'MOVE-FROM-%');

UPDATE gallery_memberships
   SET state = 'live',
       artist_accepted_at = COALESCE(artist_accepted_at, founder_approved_at, proposed_at),
       founder_placed_at = COALESCE(founder_placed_at, founder_approved_at, proposed_at),
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
 WHERE gallery_id = 'everyday'
   AND state = 'founder_approved'
   AND founder_approved_by IS NOT NULL
   AND (application_ref IS NULL OR application_ref NOT LIKE 'MOVE-FROM-%');

SELECT CASE WHEN NOT EXISTS (
         SELECT 1 FROM gallery_memberships
          WHERE gallery_id = 'everyday'
            AND state = 'founder_approved'
            AND founder_approved_by IS NOT NULL
            AND (application_ref IS NULL OR application_ref NOT LIKE 'MOVE-FROM-%')
       )
       AND NOT EXISTS (
         SELECT 1 FROM gallery_memberships
          WHERE gallery_id = 'everyday'
            AND state = 'live'
            AND founder_placed_at IS NULL
            AND source <> 'artist_request'
            AND EXISTS (
              SELECT 1 FROM audit a
               WHERE a.artist_id = gallery_memberships.artist_id
                 AND a.action = 'gallery_membership_placed'
                 AND a.detail LIKE '%"migration":"0045"%'
            )
       )
  THEN 'migration 0045 complete'
  ELSE json('REFUSED: migration 0045 did not convert every eligible pending Everyday founder placement') END AS closing_check;
