-- PlotArt Studio · migration 0038 · AML compliance framework (development 2 Dec 2026). ADDITIVE ONLY.
-- Regulatory reference: AMLCU (Department of Justice, Home Affairs and Migration), Áine Sheehan, 2 Dec 2026:
-- PlotArt is an art intermediary under s.25(1)(ib) CJA 2010 for transactions of EUR 10,000 or more (one transaction or a
-- series that appear to be linked), delivery and related charges included. Obligations: CDD, record keeping, risk
-- assessment, suspicious transaction reporting. Everything else in these tables is a PROVISIONAL OPERATIONAL choice.
--
-- aml_ledger      every value PlotArt facilitates (online quote, online basket, offline/enquiry sale, commercial invoice),
--                 with normalised linking keys, so the gate can aggregate apparently linked transactions across artists,
--                 channels and buyer identifiers. A row stops counting only when voided (expired or cancelled unpaid).
-- aml_cases       one review per transaction (or linked group) that reaches the threshold or raises a concern.
-- aml_case_items  the ledger rows a case covers.
-- aml_events      audit history: never edited; deleted only with its case or transaction once retention has ended.
-- No identity documents are stored here.
-- Retention (s.55 CJA 2010: records kept for not less than 5 years; GDPR: no longer than necessary): each case,
-- transaction and offline sale gets retain_until when it reaches a final state (5 years later). A case under legal hold
-- (a suspicious transaction report, an investigation or a Garda direction under s.55) is kept until the hold is lifted.
-- The refusal-only triggers below stop any deletion before then; afterwards the Studio's daily job deletes the records.
-- "Append-only" protects integrity during retention; it does not mean personal data is kept indefinitely.

CREATE TABLE IF NOT EXISTS aml_ledger (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL CHECK (source IN ('online_quote', 'online_basket', 'offline_sale', 'commercial_invoice')),
  source_ref TEXT NOT NULL,                       -- order id, basket id, offline sale id or commercial document id
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'completed', 'blocked', 'void')),
  artist_ids TEXT NOT NULL DEFAULT '[]',          -- JSON array
  artwork_cents INTEGER NOT NULL CHECK (artwork_cents >= 0),
  delivery_cents INTEGER NOT NULL DEFAULT 0 CHECK (delivery_cents >= 0),
  other_cents INTEGER NOT NULL DEFAULT 0 CHECK (other_cents >= 0),     -- packing, installation, VAT or other related charges
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  buyer_name TEXT,
  buyer_email TEXT,
  key_email TEXT,                                 -- normalised email (lower case, no +tag, Gmail dots removed)
  key_eircode TEXT,                               -- normalised Eircode or postcode
  key_phone TEXT,                                 -- last 9 digits
  key_name_town TEXT,                             -- normalised name + town
  case_id TEXT,
  retain_until TEXT,                              -- set when the row reaches completed or void: + 5 years
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (source, source_ref)
);
CREATE INDEX IF NOT EXISTS aml_ledger_email ON aml_ledger(key_email);
CREATE INDEX IF NOT EXISTS aml_ledger_eircode ON aml_ledger(key_eircode);
CREATE INDEX IF NOT EXISTS aml_ledger_phone ON aml_ledger(key_phone);
CREATE INDEX IF NOT EXISTS aml_ledger_nametown ON aml_ledger(key_name_town);
CREATE INDEX IF NOT EXISTS aml_ledger_created ON aml_ledger(created_at);

CREATE TABLE IF NOT EXISTS aml_cases (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,                 -- PA-AML-YYMMDD-XXXX
  status TEXT NOT NULL DEFAULT 'review_required' CHECK (status IN
    ('review_required', 'cdd_in_progress', 'cleared', 'declined', 'str_under_consideration', 'closed')),
  trigger TEXT NOT NULL CHECK (trigger IN ('threshold', 'linked', 'concern', 'manual')),
  channel TEXT NOT NULL,                          -- online_quote | online_basket | offline_sale | commercial_invoice | manual
  aggregate_cents INTEGER NOT NULL,               -- value that triggered the case (this transaction + linked)
  risk_rating TEXT NOT NULL DEFAULT 'not_assessed' CHECK (risk_rating IN ('not_assessed', 'low', 'medium', 'high')),
  cdd_status TEXT NOT NULL DEFAULT 'not_started' CHECK (cdd_status IN ('not_started', 'requested', 'received', 'verified', 'not_possible')),
  buyer_name TEXT,
  buyer_email TEXT,
  summary TEXT NOT NULL,                          -- plain description of why the case exists (no accusation)
  next_action TEXT,
  next_action_due TEXT,
  decided_by TEXT,
  decided_at TEXT,
  retain_until TEXT,                              -- set when decided (cleared, declined, closed): + 5 years
  legal_hold INTEGER NOT NULL DEFAULT 0 CHECK (legal_hold IN (0, 1)),   -- kept regardless of retain_until while 1
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS aml_cases_status ON aml_cases(status);

CREATE TABLE IF NOT EXISTS aml_case_items (
  case_id TEXT NOT NULL REFERENCES aml_cases(id),
  ledger_id TEXT NOT NULL REFERENCES aml_ledger(id),
  link_reason TEXT NOT NULL,                      -- 'this transaction' or e.g. 'same Eircode'
  PRIMARY KEY (case_id, ledger_id)
);

CREATE TABLE IF NOT EXISTS aml_offline_sales (
  id TEXT PRIMARY KEY,
  sale_date TEXT NOT NULL,
  artist_id TEXT,
  artist_name TEXT NOT NULL,
  artwork_title TEXT NOT NULL,
  route TEXT NOT NULL CHECK (route IN ('enquiry', 'commercial', 'event', 'other')),
  artwork_cents INTEGER NOT NULL CHECK (artwork_cents >= 0),
  delivery_cents INTEGER NOT NULL DEFAULT 0 CHECK (delivery_cents >= 0),
  other_cents INTEGER NOT NULL DEFAULT 0 CHECK (other_cents >= 0),
  buyer_name TEXT NOT NULL,
  buyer_email TEXT,
  buyer_phone TEXT,
  buyer_eircode TEXT,
  buyer_town TEXT,
  status TEXT NOT NULL CHECK (status IN ('proposed', 'awaiting_compliance', 'cleared', 'completed', 'not_proceeding', 'declined', 'recorded')),
  recorded_by TEXT NOT NULL,
  retain_until TEXT,                              -- set when completed, recorded, not proceeding or declined: + 5 years
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS aml_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  case_id TEXT,
  ledger_id TEXT,
  actor TEXT NOT NULL,                            -- 'system', 'buyer', or the administrator's email
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS aml_events_case ON aml_events(case_id, at);
CREATE TRIGGER IF NOT EXISTS aml_events_no_update BEFORE UPDATE ON aml_events BEGIN SELECT RAISE(ABORT, 'aml_events is append-only'); END;
CREATE TRIGGER IF NOT EXISTS aml_events_no_delete BEFORE DELETE ON aml_events
WHEN NOT ((OLD.case_id IS NOT NULL AND EXISTS (SELECT 1 FROM aml_cases c WHERE c.id = OLD.case_id AND c.legal_hold = 0 AND c.retain_until IS NOT NULL AND julianday(c.retain_until) <= julianday('now')))
  OR (OLD.case_id IS NULL AND EXISTS (SELECT 1 FROM aml_ledger l WHERE l.id = OLD.ledger_id AND l.retain_until IS NOT NULL AND julianday(l.retain_until) <= julianday('now'))))
BEGIN SELECT RAISE(ABORT, 'aml_events is kept until its retention period has ended'); END;
CREATE TRIGGER IF NOT EXISTS aml_cases_no_delete BEFORE DELETE ON aml_cases
WHEN NOT (OLD.legal_hold = 0 AND OLD.retain_until IS NOT NULL AND julianday(OLD.retain_until) <= julianday('now'))
BEGIN SELECT RAISE(ABORT, 'aml_cases is kept until its retention period has ended'); END;
CREATE TRIGGER IF NOT EXISTS aml_case_items_no_delete BEFORE DELETE ON aml_case_items
WHEN NOT EXISTS (SELECT 1 FROM aml_cases c WHERE c.id = OLD.case_id AND c.legal_hold = 0 AND c.retain_until IS NOT NULL AND julianday(c.retain_until) <= julianday('now'))
BEGIN SELECT RAISE(ABORT, 'aml_case_items is kept with its case'); END;
CREATE TRIGGER IF NOT EXISTS aml_ledger_no_delete BEFORE DELETE ON aml_ledger
WHEN NOT (OLD.retain_until IS NOT NULL AND julianday(OLD.retain_until) <= julianday('now')
  AND NOT EXISTS (SELECT 1 FROM aml_case_items i JOIN aml_cases c ON c.id = i.case_id WHERE i.ledger_id = OLD.id
    AND NOT (c.legal_hold = 0 AND c.retain_until IS NOT NULL AND julianday(c.retain_until) <= julianday('now'))))
BEGIN SELECT RAISE(ABORT, 'aml_ledger is kept until its retention period has ended'); END;
CREATE TRIGGER IF NOT EXISTS aml_offline_sales_no_delete BEFORE DELETE ON aml_offline_sales
WHEN NOT (OLD.retain_until IS NOT NULL AND julianday(OLD.retain_until) <= julianday('now')
  AND NOT EXISTS (SELECT 1 FROM aml_ledger l WHERE l.source = 'offline_sale' AND l.source_ref = OLD.id))
BEGIN SELECT RAISE(ABORT, 'aml_offline_sales is kept until its retention period has ended'); END;
