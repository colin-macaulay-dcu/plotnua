-- Apply only to plotart-customer-orders-staging. All rows are fictional.
CREATE TABLE IF NOT EXISTS checkout_orders (
  reference TEXT PRIMARY KEY,
  enquiry_ref TEXT,
  status TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  fulfilment_status TEXT NOT NULL,
  paid_at TEXT,
  currency TEXT NOT NULL,
  artwork_snapshot TEXT NOT NULL,
  seller TEXT NOT NULL,
  amount_received_cents INTEGER,
  buyer_email TEXT NOT NULL,
  livemode INTEGER NOT NULL
);
INSERT OR IGNORE INTO checkout_orders VALUES
  ('PA-O-STAGING-ONE', 'PA-B-STAGING-ONE', 'delivered', 'paid', 'delivered',
   '2026-12-24T12:00:00.000Z', 'eur', '{"title":"Winter Light"}', '{"name":"Sample Artist"}',
   120000, 'buyer@example.test', 1),
  ('PA-O-STAGING-TWO', NULL, 'refunded', 'refunded', 'none',
   '2026-12-23T12:00:00.000Z', 'eur', '{"title":"Harbour Study"}', '{"name":"Sample Artist"}',
   55000, 'other@example.test', 1);
