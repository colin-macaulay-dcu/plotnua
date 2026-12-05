-- PlotArt Studio · migration 0035 · artist-requested public address correction: PIGSY (founder instruction 30 Nov 2026).
-- Changes ONE value: the public gallery address (artists.slug) of artist aks1ttuiytg, from ciaran-mccoy to pigsy, and
-- records the change in the audit log. Nothing else: the artist id, Studio account, email, agreements and acceptances,
-- Founding status and number, artworks, versions, enquiries, commissions, gallery positions, curation and memberships
-- are all keyed by artist id and are not touched. Guarded: it changes the row only if it still carries the old address
-- and no artist already holds the new one, so running it twice, or on a different database, changes nothing.
-- The website side (the move, the 301s and the redirect pages) is in the same release: worker/plotart-site/redirects.json.

UPDATE artists
   SET slug = 'pigsy', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
 WHERE id = 'aks1ttuiytg'
   AND slug = 'ciaran-mccoy'
   AND NOT EXISTS (SELECT 1 FROM artists o WHERE o.slug = 'pigsy');

INSERT INTO audit (at, actor, role, action, artist_id, detail)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'migration-0035', 'founder', 'gallery_address', 'aks1ttuiytg',
       '{"from":"ciaran-mccoy","to":"pigsy","reason":"artist-requested identity correction (founder instruction 30 Nov 2026)"}'
 WHERE EXISTS (SELECT 1 FROM artists WHERE id = 'aks1ttuiytg' AND slug = 'pigsy')
   AND NOT EXISTS (SELECT 1 FROM audit WHERE action = 'gallery_address' AND artist_id = 'aks1ttuiytg');
