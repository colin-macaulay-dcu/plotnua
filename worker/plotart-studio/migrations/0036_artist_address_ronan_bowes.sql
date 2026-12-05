-- PlotArt Studio · migration 0036 · verified data correction (release/studio/correction.py): artist a3jjn4e00tq public address
-- r-o-n-a-n-b -> ronan-bowes, with its audit row. Founder instruction 1 Dec 2026 (SEO audit approved): searchable public address /artists/ronan-bowes/; only the address changes; artist id, Studio account, agreements, artworks, rental permissions and enquiries untouched.

UPDATE artists SET slug = 'ronan-bowes', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
 WHERE id = 'a3jjn4e00tq' AND slug = 'r-o-n-a-n-b'
   AND NOT EXISTS (SELECT 1 FROM artists o WHERE o.slug = 'ronan-bowes');

INSERT INTO audit (at, actor, role, action, artist_id, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'migration-0036', 'automation', 'data_correction', 'a3jjn4e00tq', '{"table":"artists","column":"slug","from":"r-o-n-a-n-b","to":"ronan-bowes","migration":"0036"}'
 WHERE EXISTS (SELECT 1 FROM artists WHERE id = 'a3jjn4e00tq' AND slug = 'ronan-bowes')
   AND NOT EXISTS (SELECT 1 FROM audit WHERE action = 'data_correction' AND artist_id = 'a3jjn4e00tq' AND detail = '{"table":"artists","column":"slug","from":"r-o-n-a-n-b","to":"ronan-bowes","migration":"0036"}');
