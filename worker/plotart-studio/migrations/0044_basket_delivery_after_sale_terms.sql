-- PlotArt Studio · migration 0044 · Issue the delivery-after-sale basket text revisions.
-- ADDITIVE: append-only terms. Existing accepted texts and acceptance records are unchanged.
-- The R2 texts remove the impossible requirement to name an actual carrier, tracking number and shipment-specific
-- insurance confirmation before a buyer and delivery address exist. Artists still commit before sale to delivery included
-- in the displayed price and full-value transit cover, and record the actual shipment details before dispatch.
INSERT INTO basket_terms (doc_id, kind, title, html_sha256, effective_at, created_at) VALUES
  ('PA-BAA-2026-12-R2', 'artist_basket_addendum', 'PlotArt Artist Basket Addendum', '086148eb97b9a86723b0b144f74d423e197665cb955a4e2757cc73064992456e', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('PA-BBT-2026-12-R2', 'buyer_basket_terms', 'PlotArt Basket Purchase Terms', '291b1636dc23f0c546653bd8fdb63c35a1f0222e25bc844ac529b9bcd853e9ae', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
