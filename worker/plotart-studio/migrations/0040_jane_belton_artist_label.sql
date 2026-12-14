-- Founder-directed profile correction, 14 Dec 2026.
-- Jane Belton's practice was saved as "Painter". The founder asked for "Artist" in both her gallery heading and
-- gallery-card thumbnail. Both labels are rendered from artist.practice, while the public website is rendered from
-- the latest approved version snapshot. This migration therefore corrects the working profile and creates one new
-- reviewed version, held for the founder's normal Publish action. It changes no artwork, price, image or agreement.
--
-- The write is deliberately pinned to Jane's exact artist id, slug, name, current value and live version. If any of
-- those facts has changed, or a newer version now exists, it makes no change instead of overwriting newer work.

INSERT INTO versions (artist_id, version, snapshot, source, created_at, ai_decisions)
SELECT v.artist_id,
       3,
       json_set(v.snapshot, '$.artist.practice', 'Artist'),
       'correction:0040_jane_belton_artist_label',
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
       v.ai_decisions
  FROM versions v
  JOIN artists a ON a.id = v.artist_id
 WHERE a.id = 'a098t1q52ef'
   AND a.slug = 'jane-belton'
   AND a.display_name = 'Jane Belton'
   AND a.practice = 'Painter'
   AND a.account_status = 'active'
   AND v.version = 2
   AND json_extract(v.snapshot, '$.artist.practice') = 'Painter'
   AND NOT EXISTS (
         SELECT 1 FROM versions newer
          WHERE newer.artist_id = a.id AND newer.version > 2
       );

INSERT INTO publish_queue (id, artist_id, version, kind, status, detail, created_at, updated_at)
SELECT 'qjanebeltonartist0040',
       'a098t1q52ef',
       3,
       'reviewed',
       'awaiting_founder',
       'Founder-directed profile correction: Painter to Artist',
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
 WHERE EXISTS (
         SELECT 1 FROM versions
          WHERE artist_id = 'a098t1q52ef'
            AND version = 3
            AND source = 'correction:0040_jane_belton_artist_label'
            AND json_extract(snapshot, '$.artist.practice') = 'Artist'
       )
   AND NOT EXISTS (
         SELECT 1 FROM publish_queue
          WHERE artist_id = 'a098t1q52ef'
            AND version = 3
       );

UPDATE artists
   SET practice = 'Artist',
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
 WHERE id = 'a098t1q52ef'
   AND slug = 'jane-belton'
   AND display_name = 'Jane Belton'
   AND practice = 'Painter'
   AND account_status = 'active'
   AND EXISTS (
         SELECT 1 FROM versions
          WHERE artist_id = 'a098t1q52ef'
            AND version = 3
            AND source = 'correction:0040_jane_belton_artist_label'
            AND json_extract(snapshot, '$.artist.practice') = 'Artist'
       )
   AND EXISTS (
         SELECT 1 FROM publish_queue
          WHERE id = 'qjanebeltonartist0040'
            AND artist_id = 'a098t1q52ef'
            AND version = 3
            AND kind = 'reviewed'
            AND status = 'awaiting_founder'
       );

INSERT INTO audit (at, actor, role, action, artist_id, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
       'founder-correction-0040',
       'automation',
       'profile_practice_corrected',
       'a098t1q52ef',
       '{"field":"practice","from":"Painter","to":"Artist","version":3,"migration":"0040"}'
 WHERE EXISTS (
         SELECT 1 FROM artists
          WHERE id = 'a098t1q52ef' AND practice = 'Artist'
       )
   AND NOT EXISTS (
         SELECT 1 FROM audit
          WHERE action = 'profile_practice_corrected'
            AND artist_id = 'a098t1q52ef'
            AND detail = '{"field":"practice","from":"Painter","to":"Artist","version":3,"migration":"0040"}'
       );
