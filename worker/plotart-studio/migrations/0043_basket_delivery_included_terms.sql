-- PlotArt Studio · migration 0043 · Issue delivery-included basket texts.
-- ADDITIVE: append-only terms. Existing artists must expressly accept the new artist addendum before immediate
-- online purchase resumes. Their gallery, enquiries, direct sales and underlying agreement are unaffected.
INSERT INTO basket_terms (doc_id, kind, title, html_sha256, effective_at, created_at) VALUES
  ('PA-BAA-2026-12', 'artist_basket_addendum', 'PlotArt Artist Basket Addendum', '1e5eddf9d10fae11dfaff54faa7675c07d800dd2980a185e4715fa094a3f3bc4', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('PA-BBT-2026-12', 'buyer_basket_terms', 'PlotArt Basket Purchase Terms', 'b1b34b6d7f42f74ee8ec7842246e574f8ca05bde8c768e0e3fbef7a6c2d0e89b', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
