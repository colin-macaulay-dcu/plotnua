// STRIPE TEST-MODE CHECK PACK · card and Klarna · PlotArt managed checkout (development 4 Dec 2026, non-production branch).
// NOT ACTIVE. NOT AUTHORISED. Online payments are suspended (since 2 Dec 2026) and Klarna is not authorised. This pack only
// gathers evidence for the AML founder checklist (plotart-aml/10): Stage 1 item 8 (artists able to take payments), item 9
// (purchase measurement) and Stage 2 K3 (Stripe TEST-mode check: Klarna capability; Model B reads Klarna's fee and VAT),
// with supporting evidence for K2 (switch) and K4 (refund wording). Runbook: KLARNA-TEST-PACK.md.
//
//   node test/stripe-testmode-klarna.mjs --mock
//       Offline. A stateful MOCK of Stripe's TEST API (test/mock-stripe-klarna.mjs) replaces fetch and refuses every other
//       host. Proves the script itself. Every provider result is labelled "mock", never "stripe-test-api".
//   STRIPE_SECRET_KEY=<sk_test_…|rk_test_…> CHECKOUT_TEST_ACCOUNT=<acct_… onboarded TEST account> node test/stripe-testmode-klarna.mjs
//       Real Stripe TEST mode. Refuses anything but a TEST key before any request (src/stripe.js stripeMode). Never prints the
//       key. Creates only TEST objects: one harness account (onboarding link only), payments, refunds and fee refunds on the
//       TEST connected account, and (unless KLARNA_REQUEST=0) a klarna_payments capability request on that TEST account.
//
// Phases (default: all, in this order): mechanism switch onboarding capabilities card klarna modelb refunds webhook ga4
//   node test/stripe-testmode-klarna.mjs --mock card klarna modelb
// Optional: KLARNA_AUTHORISE=playwright (needs PLAYWRIGHT_FROM=<dir with node_modules/playwright>) clicks Stripe's TEST
// "Authorise test payment" page headlessly; otherwise the link is written to the evidence folder and the run waits up to
// KLARNA_WAIT_SECONDS (default 0) for someone to click it, then records INCONCLUSIVE.
// Evidence: stripe-test-evidence/klarna/evidence.{json,md} (git-ignored). No secrets, no personal data (reserved
// .invalid addresses only).
import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const HERE = new URL('..', import.meta.url).pathname;
const ROOT = join(HERE, '..', '..') + '/';
const ARGS = process.argv.slice(2);
const MOCK = ARGS.includes('--mock');
const ALL = ['mechanism', 'switch', 'onboarding', 'capabilities', 'card', 'klarna', 'modelb', 'refunds', 'webhook', 'ga4'];
const PHASES = ARGS.filter(a => !a.startsWith('--')).length ? ARGS.filter(a => !a.startsWith('--')) : ALL;
const OUT = HERE + 'stripe-test-evidence/klarna' + (MOCK ? '-mock' : '') + '/';
mkdirSync(OUT, { recursive: true });
const RUN = 'kl' + Date.now().toString(36);
const SRC = MOCK ? 'mock' : 'stripe-test-api';
const sleep = ms => new Promise(r => setTimeout(r, ms));

let mock = null;
if (MOCK) {
  const { installMockStripe } = await import(HERE + 'test/mock-stripe-klarna.mjs');
  const sc = process.env.KLARNA_MOCK_SCENARIO || '';   // negative controls only (prove-klarna-test-pack.mjs)
  mock = installMockStripe({ platformCannotRequestKlarna: sc === 'artist-must-enable', vat: sc !== 'no-vat' });
  process.env.STRIPE_SECRET_KEY = 'sk_test_' + 'mockOfflineOnly0000';
  process.env.CHECKOUT_TEST_ACCOUNT = mock.onboardedAccount;
}
const KEY = process.env.STRIPE_SECRET_KEY || '';
const ACCOUNT = process.env.CHECKOUT_TEST_ACCOUNT || '';

const S = await import(HERE + 'src/stripe.js');
const C = await import(HERE + 'src/checkout.js');
const PM = await import(HERE + 'src/payment-methods.js');
const SE = await import(HERE + 'src/sale-event.js');

// ---------------------------------------------------------------- results; each mapped to the checklist item it evidences
const results = [];
const rec = (id, maps, name, source, status, detail = {}) => {
  results.push({ id, maps, name, source, status, detail });
  console.log(`  ${status.padEnd(4)} [${source}] ${id} (${maps}) ${name}${status === 'FAIL' || status === 'INCONCLUSIVE' ? '  ' + JSON.stringify(scrub(detail)).slice(0, 400) : ''}`);
};
const scrub = o => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'string' && /^(sk|rk)_(test|live)_|^whsec_|client_secret|_secret_/.test(v) ? '[redacted]' : v)));
function finish() {
  const n = s => results.filter(r => r.status === s).length;
  const ev = scrub({ run: RUN, at: new Date().toISOString(), mode: MOCK ? 'mock (offline)' : 'stripe-test', phases: PHASES, connected_test_account: ACCOUNT || null, results,
    mock_network: mock ? { calls: mock.state.calls.length, hosts: [...new Set(mock.state.calls.map(c => new URL(c.url).host))] } : undefined });
  writeFileSync(OUT + 'evidence.json', JSON.stringify(ev, null, 1));
  const md = [`# Stripe ${MOCK ? 'MOCK (offline)' : 'TEST-mode'} check pack · card and Klarna · ${ev.at}`, '',
    `Run ${RUN}; phases ${PHASES.join(', ')}; connected TEST account ${ACCOUNT || '(none)'}.${MOCK ? ` **Mock run${process.env.KLARNA_MOCK_SCENARIO ? ` (scenario ${process.env.KLARNA_MOCK_SCENARIO})` : ''}: proves the script only, not Stripe.**` : ''}`, '',
    `PASS ${n('PASS')} · FAIL ${n('FAIL')} · SKIP ${n('SKIP')} · INFO ${n('INFO')} · INCONCLUSIVE ${n('INCONCLUSIVE')}`, '',
    '| id | evidences | check | source | result | observed |', '|---|---|---|---|---|---|',
    ...results.map(r => `| ${r.id} | ${r.maps} | ${r.name} | ${r.source} | ${r.status} | ${JSON.stringify(scrub(r.detail)).replace(/\|/g, '/').slice(0, 300)} |`)].join('\n');
  writeFileSync(OUT + 'evidence.md', md + '\n');
  console.log(`\nKLARNA/CARD ${MOCK ? 'MOCK' : 'TEST'} PACK · ${results.length} checks · PASS ${n('PASS')} · FAIL ${n('FAIL')} · SKIP ${n('SKIP')} · INFO ${n('INFO')} · INCONCLUSIVE ${n('INCONCLUSIVE')}`);
  if (mock) mock.restore();
  process.exit(n('FAIL') ? 1 : 0);
}

// ---------------------------------------------------------------- an in-memory stand-in for the Studio's D1 (local checks only)
function fakeDB({ optedIn = true, acct = null, accountsById = {} } = {}) {
  const log = [];
  const answer = (sql, b) => {
    if (/FROM payment_pilot_events WHERE artist_id = \? AND kind IN \('opted_in'/.test(sql)) return optedIn ? { kind: 'opted_in', doc_id: 'PA-PAY-2026-11', at: '2026-11-25T10:00:00Z' } : null;
    if (/FROM payment_pilot_events/.test(sql)) return null;
    if (/SELECT \* FROM payment_accounts WHERE artist_id = \?/.test(sql)) return acct;
    if (/SELECT artist_id FROM payment_accounts WHERE account_id = \?/.test(sql)) return accountsById[b[0]] || null;
    if (/FROM payment_events WHERE event_id/.test(sql)) return null;
    return null;
  };
  return { log, prepare(sql) { return { bind(...b) {
    return { first: async () => (log.push({ sql, b }), answer(sql, b)), all: async () => (log.push({ sql, b }), { results: [] }),
      run: async () => (log.push({ sql, b }), { meta: { changes: 1 } }) };
  }, all: async () => ({ results: [] }) }; } };
}
const sign = (secret, raw, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`;
const LIVE_ENV = { ENVIRONMENT: 'production', CHECKOUT_LIVE: 'true', STRIPE_SECRET_KEY: 'sk_live_' + 'dummyNeverSent00' };   // format only; never used for a request
const NOKEY_ENV = { ENVIRONMENT: 'production' };                                                                          // production after 2 Dec: no key
const cachedLive = (x = {}) => ({ artist_id: 'artist_x', account_id: 'acct_cachedLive01', country: 'IE', livemode: 1, charges_enabled: 1, payouts_enabled: 1, details_submitted: 1, requirements_due: '[]', checked_at: '2026-12-01T09:00:00Z', ...x });

// ---------------------------------------------------------------- phase: mechanism (item 8; always local, no network)
if (PHASES.includes('mechanism')) {
  console.log('— mechanism (item 8): what removing the Studio key does to "able to take payments"; local only');
  const before = globalThis.fetch; let fetched = 0; globalThis.fetch = async () => { fetched++; throw new Error('no network in the mechanism phase'); };
  try {
    rec('M1', '8', 'with no Stripe key the Studio reports mode "refused" (switches().mode)', 'local', C.switches(NOKEY_ENV).mode === 'refused' && C.switches(NOKEY_ENV).key_problem === 'STRIPE_SECRET_KEY is not set' ? 'PASS' : 'FAIL', C.switches(NOKEY_ENV));
    const mLive = await C.membership({ ...LIVE_ENV, DB: fakeDB({ acct: cachedLive() }) }, 'artist_x');
    const mNoKey = await C.membership({ ...NOKEY_ENV, DB: fakeDB({ acct: cachedLive() }) }, 'artist_x');
    rec('M2', '8', 'the SAME cached live account (charges_enabled 1, details_submitted 1) is ready with the live key and NOT ready with no key: removing the key alone makes every artist "not ready"', 'local',
      mLive.ready === true && mNoKey.ready === false && mNoKey.account.charges_enabled === true ? 'PASS' : 'FAIL', { with_live_key: mLive.ready, no_key: mNoKey.ready, cached_flag_still_shown: mNoKey.account.charges_enabled });
    const mNotOnboarded = await C.membership({ ...LIVE_ENV, DB: fakeDB({ acct: cachedLive({ charges_enabled: 0, details_submitted: 0, requirements_due: '["external_account"]' }) }) }, 'artist_x');
    const mNoAcct = await C.membership({ ...LIVE_ENV, DB: fakeDB({ acct: null }) }, 'artist_x');
    rec('M3', '8', 'an account whose cached charges_enabled is 0, or an artist with NO account, is not ready even WITH the key: onboarding is a separate cause', 'local',
      mNotOnboarded.ready === false && mNoAcct.ready === false && mNoAcct.account === null ? 'PASS' : 'FAIL', { not_onboarded: mNotOnboarded.ready, no_account: mNoAcct.ready });
    let refused = null; try { await C.refreshAccount({ ...NOKEY_ENV, DB: fakeDB({ acct: cachedLive() }) }, 'artist_x'); } catch (e) { refused = e; }
    rec('M4', '8', 'with no key, refreshing an artist\'s Stripe status is refused before any request (cached flags cannot be updated)', 'local',
      refused && refused.code === 'not_configured' && fetched === 0 ? 'PASS' : 'FAIL', { error: refused && refused.message, requests: fetched });
    const WH = 'whsec_' + 'localProofOnly0000';
    const raw = JSON.stringify({ id: 'evt_local1', type: 'account.updated', livemode: true, account: 'acct_cachedLive01', created: 1, data: { object: { id: 'acct_cachedLive01', object: 'account', charges_enabled: false, details_submitted: true } } });
    const wh = await C.webhook({ ...NOKEY_ENV, STRIPE_WEBHOOK_SECRET: WH, DB: fakeDB() }, raw, sign(WH, raw));
    rec('M5', '8', 'with no key, a correctly signed account.updated is answered 503 and NOT applied: since 2 Dec the cached flags are frozen at their last value', 'local',
      wh.status === 503 ? 'PASS' : 'FAIL', wh);
    const mTestAcctLive = await C.membership({ ...LIVE_ENV, DB: fakeDB({ acct: cachedLive({ livemode: 0 }) }) }, 'artist_x');
    rec('M6', '8', 'a TEST key is refused in production, and a TEST-mode account is never ready in live mode: TEST keys cannot show the production artists\' live status', 'local',
      !S.stripeMode({ ENVIRONMENT: 'production', STRIPE_SECRET_KEY: 'sk_test_' + 'x'.repeat(12) }).ok && mTestAcctLive.ready === false ? 'PASS' : 'FAIL',
      { test_key_in_production: S.stripeMode({ ENVIRONMENT: 'production', STRIPE_SECRET_KEY: 'sk_test_' + 'x'.repeat(12) }).reason, test_account_in_live_mode_ready: mTestAcctLive.ready });
    const src = readFileSync(HERE + 'src/stripe.js', 'utf8'), create = src.slice(src.indexOf('export const createAccount'), src.indexOf('export const accountLink'));
    rec('M7', 'K3', 'artist accounts are created with dashboard "full" (Standard-type, not Express) and request card_payments ONLY: klarna_payments is never requested by the code', 'local',
      /dashboard: 'full'/.test(create) && /card_payments: \{ requested: true \}/.test(create) && !/klarna/.test(create) ? 'PASS' : 'FAIL', { requested: (create.match(/(\w+): \{ requested: true \}/g) || []) });
  } finally { globalThis.fetch = before; }
}

// ---------------------------------------------------------------- the TEST key gate (real runs) and shared helpers
const env = { STRIPE_SECRET_KEY: KEY, ENVIRONMENT: 'stripe-test-harness' };
const needsStripe = PHASES.some(p => !['mechanism', 'switch', 'ga4'].includes(p));
if (needsStripe) {
  rec('L1', 'safety', 'a Stripe LIVE key is refused before any request', 'local', !S.stripeMode({ ...env, STRIPE_SECRET_KEY: 'sk_live_' + 'x'.repeat(20) }).ok ? 'PASS' : 'FAIL');
  const g = S.stripeMode(env);
  if (!g.ok || g.live) { rec('L2', 'safety', 'a Stripe TEST key is configured (value never printed)', 'local', 'FAIL', { reason: g.reason || 'not a test key' }); finish(); }
  rec('L2', 'safety', 'a Stripe TEST key is configured (value never printed)', 'local', 'PASS', { mock: MOCK });
}
async function stripe(method, path, body = null, account = null, idem = null) {
  const v2 = path.startsWith('/v2/');
  const h = { Authorization: `Bearer ${KEY}`, 'Stripe-Version': v2 ? S.V2_API_VERSION : S.V1_API_VERSION };
  if (account) h['Stripe-Account'] = account;
  if (idem) h['Idempotency-Key'] = idem;
  if (body) h['Content-Type'] = v2 ? 'application/json' : 'application/x-www-form-urlencoded';
  const r = await fetch('https://api.stripe.com' + path, { method, headers: h, body: body ? (v2 ? JSON.stringify(body) : S.form(body)) : undefined });
  const j = await r.json();
  if (j.livemode === true) throw new Error('a live-mode object was returned to the TEST pack');
  return { ok: r.ok, status: r.status, j };
}
const TOTAL = 107500, ARTWORK = 100000, DELIVERY = 7500, FEE = 15000;   // €1,000 artwork + €75 delivery; 15% commission on the artwork
const ORDER = (x = {}) => ({ id: 'harness-' + RUN, reference: 'PA-O-HARNESS-' + RUN.toUpperCase(), quote_version: 1, enquiry_ref: 'PA-E-261204-HARN', currency: 'eur',
  artwork_cents: ARTWORK, delivery_cents: DELIVERY, commission_bp: 1500, commission_cents: FEE, commission_basis: 'gallery_artist_agreement', exclusion: null,
  entitlement: JSON.stringify({ intro: { reference: 'PA-E-261204-HARN', founding: 0 }, rate_bp: 1500 }), ...x });
const ON = { CHECKOUT_KLARNA: 'true' }, OFF = {};
const BUYER = 'klarna-test-buyer@example.invalid';
const ctx = {};

// ---------------------------------------------------------------- phase: switch (K2; local)
if (PHASES.includes('switch')) {
  console.log('— switch (K2): CHECKOUT_KLARNA off means card only; on adds Klarna only to an eligible order');
  rec('K2a', 'K2', 'switch OFF (unset): an eligible single-artwork order is card only', 'local', JSON.stringify(PM.sessionPaymentMethods(OFF, ORDER())) === '["card"]' ? 'PASS' : 'FAIL');
  rec('K2b', 'K2', 'switch ON: the same order offers card and Klarna (€1,075, within Pay in 3)', 'local', JSON.stringify(PM.sessionPaymentMethods(ON, ORDER())) === '["card","klarna"]' && PM.klarnaEligibility(ON, ORDER()).pay_in_3 === true ? 'PASS' : 'FAIL', PM.klarnaEligibility(ON, ORDER()));
  const above = ORDER({ artwork_cents: 395000, commission_cents: 59250, delivery_cents: 10000 });
  rec('K2c', 'K2', 'switch ON: a €4,050 total is card only (above Klarna\'s €4,000 Irish limit); €2,500 is pay in full only', 'local',
    JSON.stringify(PM.sessionPaymentMethods(ON, above)) === '["card"]' && PM.klarnaEligibility(ON, ORDER({ artwork_cents: 240000, commission_cents: 36000, delivery_cents: 10000 })).pay_in_3 === false ? 'PASS' : 'FAIL');
  rec('K2d', 'K2', 'switch ON: Founding (commission-free), Art for Hire, basket and business orders stay card only', 'local',
    ['PA-H-1', 'PA-B-1', 'PA-CL-1'].every(r => PM.sessionPaymentMethods(ON, ORDER({ enquiry_ref: r }))[1] === undefined)
      && PM.sessionPaymentMethods(ON, ORDER({ commission_bp: 0, commission_cents: 0, commission_basis: 'founding' })).length === 1 ? 'PASS' : 'FAIL');
}

// ---------------------------------------------------------------- phase: onboarding (item 8)
if (PHASES.includes('onboarding')) {
  console.log('— onboarding (item 8): Accounts v2 configuration, onboarding link, and what "ready" reads on an onboarded TEST account');
  try {
    const a = await S.createAccount(env, { email: `harness+${RUN}@plotnua.invalid`, country: 'IE', artistId: 'harness-' + RUN });
    ctx.harnessAccount = a.id;
    rec('O1', '8', 'a new artist account is created with the pilot configuration (full Dashboard = Standard-type; artist pays Stripe fees; Stripe carries losses)', SRC,
      a.object === 'v2.core.account' && S.accountConfigProblems(a).length === 0 ? 'PASS' : 'FAIL', { account: a.id, dashboard: a.dashboard, responsibilities: a.defaults && a.defaults.responsibilities, problems: S.accountConfigProblems(a) });
    const l = await S.accountLink(env, { account: a.id, refreshUrl: 'https://example.invalid/checkout-pilot?onboarding=refresh', returnUrl: 'https://example.invalid/checkout-pilot?onboarding=return' });
    rec('O2', '8', 'a Stripe-hosted onboarding link is created (Account Links v2)', SRC, /(^|\.)stripe\.com$/.test(new URL(l.url).host) ? 'PASS' : 'FAIL', { host: new URL(l.url).host, expires_at: l.expires_at });
    const fresh = await S.getAccount(env, a.id);
    rec('O3', '8', 'before onboarding a new account cannot take charges and lists what Stripe still needs (the "onboarding" cause)', SRC,
      fresh.charges_enabled === false ? 'PASS' : 'FAIL', { charges_enabled: fresh.charges_enabled, details_submitted: fresh.details_submitted, currently_due_count: ((fresh.requirements || {}).currently_due || []).length });
  } catch (e) { rec('O1', '8', 'account creation and onboarding link', SRC, 'FAIL', { error: e.message, code: e.code }); }
  if (!ACCOUNT) rec('O4', '8', 'onboarded TEST account', 'local', 'SKIP', { reason: 'CHECKOUT_TEST_ACCOUNT not set: complete the O2 link once (Stripe TEST data), then set it' });
  else try {
    const v1 = await S.getAccount(env, ACCOUNT), v2 = await S.getAccountV2(env, ACCOUNT);
    ctx.v1 = v1;
    rec('O4', '8', 'the onboarded TEST account: charges_enabled, details_submitted and payouts_enabled true; nothing currently or past due; pilot configuration intact', SRC,
      v1.charges_enabled && v1.details_submitted && v1.payouts_enabled && !((v1.requirements || {}).currently_due || []).length && !((v1.requirements || {}).past_due || []).length && !S.accountConfigProblems(v2).length ? 'PASS' : 'FAIL',
      { charges_enabled: v1.charges_enabled, details_submitted: v1.details_submitted, payouts_enabled: v1.payouts_enabled, currently_due: (v1.requirements || {}).currently_due, problems: S.accountConfigProblems(v2) });
    const db = fakeDB({ acct: { artist_id: 'harness', account_id: ACCOUNT, country: 'IE', livemode: 0, charges_enabled: 0, details_submitted: 0, payouts_enabled: 0, requirements_due: '[]' } });
    await C.applyAccount({ DB: db }, v1);
    const upd = db.log.find(x => /UPDATE payment_accounts SET charges_enabled/.test(x.sql));
    const cached = { artist_id: 'harness', account_id: ACCOUNT, country: 'IE', livemode: 0, charges_enabled: upd.b[0], payouts_enabled: upd.b[1], details_submitted: upd.b[2], requirements_due: upd.b[3] };
    const withKey = await C.membership({ ...env, DB: fakeDB({ acct: cached }) }, 'harness');
    const noKey = await C.membership({ ENVIRONMENT: 'stripe-test-harness', DB: fakeDB({ acct: cached }) }, 'harness');
    rec('O5', '8', 'the Studio\'s own mapping (applyAccount, then membership) makes that account READY with the TEST key and NOT ready without it', SRC,
      withKey.ready === true && noKey.ready === false ? 'PASS' : 'FAIL', { cached_written: { charges_enabled: upd.b[0], details_submitted: upd.b[2], payouts_enabled: upd.b[1] }, ready_with_key: withKey.ready, ready_without_key: noKey.ready });
  } catch (e) { rec('O4', '8', 'onboarded TEST account read', SRC, 'FAIL', { error: e.message, code: e.code }); }
}

// ---------------------------------------------------------------- phase: capabilities (K3, item 8)
if (PHASES.includes('capabilities')) {
  console.log('— capabilities (K3): card_payments, transfers, klarna_payments on the TEST connected account');
  if (!ACCOUNT) rec('C0', 'K3', 'capabilities', 'local', 'SKIP', { reason: 'CHECKOUT_TEST_ACCOUNT not set' });
  else try {
    const v1 = await S.getAccount(env, ACCOUNT), caps = v1.capabilities || {};
    rec('C1', '8', 'card_payments is active on the TEST connected account (needed for every direct charge)', SRC, caps.card_payments === 'active' ? 'PASS' : 'FAIL', { card_payments: caps.card_payments });
    rec('C2', '8', 'transfers capability as is (not needed: direct charges pay the artist\'s own account; PlotArt is paid by application fee)', SRC, 'INFO', { transfers: caps.transfers || 'not requested' });
    rec('C3', 'K3', 'klarna_payments BEFORE any request (the code never requests it)', SRC, 'INFO', { klarna_payments: caps.klarna_payments || 'not requested' });
    ctx.klarnaBefore = caps.klarna_payments || null;
    if (process.env.KLARNA_REQUEST === '0') rec('C4', 'K3', 'klarna_payments request skipped (KLARNA_REQUEST=0)', 'local', 'SKIP');
    else {
      const r = await stripe('POST', `/v2/core/accounts/${encodeURIComponent(ACCOUNT)}`, { configuration: { merchant: { capabilities: { klarna_payments: { requested: true } } } }, include: ['configuration.merchant', 'requirements'] });
      const st = r.ok && r.j.configuration && r.j.configuration.merchant && r.j.configuration.merchant.capabilities && r.j.configuration.merchant.capabilities.klarna_payments;
      rec('C4', 'K3', 'the PLATFORM can request klarna_payments on a full-Dashboard (Standard-type) artist account (Accounts v2 merchant configuration)', SRC,
        r.ok ? 'PASS' : 'INCONCLUSIVE', r.ok ? { klarna_payments: st, requirements_count: ((r.j.requirements || {}).entries || []).length } : { http: r.status, error: r.j.error && r.j.error.message,
          meaning: 'Stripe did not let the platform request it: each artist would have to turn Klarna on in their own Stripe Dashboard (artist action, founder to decide how to ask)' });
      let after = null;
      for (let i = 0; i < 10; i++) { after = (await S.getAccount(env, ACCOUNT)).capabilities || {}; if (after.klarna_payments === 'active') break; await sleep(MOCK ? 0 : 3000); }
      rec('C5', 'K3', 'klarna_payments is ACTIVE without the artist being asked to accept anything further (no new requirement)', SRC,
        after.klarna_payments === 'active' ? 'PASS' : 'INCONCLUSIVE', { klarna_payments: after.klarna_payments || 'not requested',
          currently_due: (((await S.getAccount(env, ACCOUNT)).requirements) || {}).currently_due || [] });
      ctx.klarnaActive = after.klarna_payments === 'active';
    }
  } catch (e) { rec('C1', 'K3', 'capabilities', SRC, 'FAIL', { error: e.message, code: e.code }); }
}

// ---------------------------------------------------------------- shared: a direct charge on the TEST connected account
async function directCharge(kind, tag, amount = TOTAL, fee = FEE) {
  const base = { amount, currency: 'eur', confirm: 'true', application_fee_amount: fee, metadata: { plotart_order: 'harness-' + tag, run: RUN }, expand: ['latest_charge.balance_transaction'] };
  const body = kind === 'card' ? { ...base, payment_method: 'pm_card_ie', allowed_payment_method_types: ['card'] }
    : { ...base, allowed_payment_method_types: ['klarna'], return_url: 'https://example.invalid/klarna-return',
        payment_method_data: { type: 'klarna', billing_details: { email: BUYER, address: { country: 'IE' } } } };
  const r = await stripe('POST', '/v1/payment_intents', body, ACCOUNT, `harness-${RUN}-${tag}`);
  if (!r.ok) throw Object.assign(new Error(r.j.error && r.j.error.message), { code: r.j.error && r.j.error.code });
  return r.j;
}
async function settled(pi) {   // wait for the charge, its balance transaction and the application fee (asynchronous for direct charges)
  let ch = null;
  for (let i = 0; i < 30; i++) {
    const p = await S.getPaymentIntent(env, { account: ACCOUNT, id: pi.id });
    ch = p.latest_charge && typeof p.latest_charge === 'object' ? await S.getCharge(env, { account: ACCOUNT, id: p.latest_charge.id, expandBalance: true }) : null;
    if (p.status === 'succeeded' && ch && ch.balance_transaction && typeof ch.balance_transaction === 'object' && ch.application_fee) return { pi: p, ch };
    await sleep(MOCK ? 0 : 2000);
  }
  return { pi: await S.getPaymentIntent(env, { account: ACCOUNT, id: pi.id }), ch };
}
async function authoriseKlarna(url) {
  if (MOCK) { const r = await fetch(url); return r.ok ? 'mock-authorised' : 'mock-failed'; }
  if (process.env.KLARNA_AUTHORISE === 'playwright' && process.env.PLAYWRIGHT_FROM) {
    try {
      const { chromium } = createRequire(join(process.env.PLAYWRIGHT_FROM, 'package.json'))('playwright');
      const b = await chromium.launch(); const pg = await b.newPage();
      await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await pg.getByRole('button', { name: /authori[sz]e test payment/i }).first().click({ timeout: 60000 });
      await pg.waitForURL(/example\.invalid/, { timeout: 60000 }).catch(() => {});
      await b.close(); return 'playwright-clicked';
    } catch (e) { return 'playwright-failed: ' + e.message.slice(0, 120); }
  }
  writeFileSync(OUT + 'klarna-authorise-link.txt', url + '\n');
  return 'manual-link-written';
}

// ---------------------------------------------------------------- phase: card (item 8; Stage 1 card checkout)
if (PHASES.includes('card') && ACCOUNT) {
  console.log('— card (item 8): the card-only pilot path, unchanged with CHECKOUT_KLARNA off');
  try {
    const o = ORDER(), args = { account: ACCOUNT, idem: `harness-${RUN}-cs-card`, order: o, title: 'Harness artwork (TEST)', artworkCents: ARTWORK, deliveryCents: DELIVERY, feeCents: FEE,
      expiresAt: new Date(Date.now() + 40 * 60000).toISOString(), buyerEmail: BUYER, successUrl: 'https://example.invalid/s', cancelUrl: 'https://example.invalid/c', statement: 'PA-O harness · TEST' };
    const s = await S.createSession(env, { ...args, paymentMethods: PM.sessionPaymentMethods(OFF, o) });
    rec('PC1', '8', 'switch OFF: Stripe opens a card-only Checkout Session for €1,075 on the artist\'s TEST account (direct charge, €150 application fee)', SRC,
      s.amount_total === TOTAL && JSON.stringify(s.payment_method_types) === '["card"]' ? 'PASS' : 'FAIL', { session: s.id, amount_total: s.amount_total, payment_method_types: s.payment_method_types });
    await S.expireSession(env, { account: ACCOUNT, id: s.id }).catch(() => {});
    const { pi, ch } = await settled(await directCharge('card', 'card'));
    ctx.card = { pi, ch };
    rec('PC2', '8', 'a card payment (Irish TEST card) succeeds as a direct charge with the €150 application fee', SRC,
      pi.status === 'succeeded' && ch && ch.application_fee_amount === FEE ? 'PASS' : 'FAIL', { payment_intent: pi.id, status: pi.status, application_fee: ch && ch.application_fee });
    const P = C.processingFromBalance(ch.balance_transaction);
    rec('PC3', '8', 'Model B reads the card fee and its VAT from the balance transaction (no excluded fees)', SRC, P.cost > 0 && P.excluded_fees === 0 ? 'PASS' : 'FAIL', P);
  } catch (e) { rec('PC1', '8', 'card checkout and payment', SRC, 'FAIL', { error: e.message, code: e.code }); }
} else if (PHASES.includes('card')) rec('PC0', '8', 'card payment', 'local', 'SKIP', { reason: 'CHECKOUT_TEST_ACCOUNT not set' });

// ---------------------------------------------------------------- phase: klarna (K3)
if (PHASES.includes('klarna') && ACCOUNT) {
  console.log('— klarna (K3): the switched-on session path and a Klarna direct charge on the TEST connected account');
  try {
    const o = ORDER(), methods = PM.sessionPaymentMethods(ON, o);
    const r = await (async () => { try { return { s: await S.createSession({ ...env, ...ON }, { account: ACCOUNT, idem: `harness-${RUN}-cs-klarna`, order: o, title: 'Harness artwork (TEST)',
      artworkCents: ARTWORK, deliveryCents: DELIVERY, feeCents: FEE, expiresAt: new Date(Date.now() + 40 * 60000).toISOString(), buyerEmail: BUYER, successUrl: 'https://example.invalid/s',
      cancelUrl: 'https://example.invalid/c', statement: 'PA-O harness · TEST', paymentMethods: methods }) }; } catch (e) { return { e }; } })();
    rec('PK1', 'K3', 'switch ON: Stripe accepts the card + Klarna Checkout Session the pilot would create, on the artist\'s account', SRC,
      r.s && r.s.payment_method_types.includes('klarna') ? 'PASS' : 'FAIL', r.s ? { session: r.s.id, payment_method_types: r.s.payment_method_types } : { error: r.e.message, code: r.e.code,
        meaning: ctx.klarnaActive === false ? 'klarna_payments is not active on this account (see C4/C5)' : undefined });
    if (r.s) await S.expireSession(env, { account: ACCOUNT, id: r.s.id }).catch(() => {});
    const pi0 = await directCharge('klarna', 'klarna');
    const url = pi0.next_action && pi0.next_action.redirect_to_url && pi0.next_action.redirect_to_url.url;
    rec('PK2', 'K3', 'a Klarna PaymentIntent (direct charge, €150 application fee) asks the buyer to authorise at Klarna (requires_action, redirect)', SRC,
      pi0.status === 'requires_action' && !!url ? 'PASS' : 'FAIL', { payment_intent: pi0.id, status: pi0.status, next_action: pi0.next_action && pi0.next_action.type });
    const how = url ? await authoriseKlarna(url) : 'no-url';
    let waited = 0, cur = pi0;
    const limit = MOCK ? 0 : Number(process.env.KLARNA_WAIT_SECONDS || (how === 'playwright-clicked' ? 60 : 0));
    do { cur = await S.getPaymentIntent(env, { account: ACCOUNT, id: pi0.id }); if (cur.status === 'succeeded' || waited >= limit) break; await sleep(5000); waited += 5; } while (true);
    if (cur.status !== 'succeeded') {
      rec('PK3', 'K3', 'the TEST Klarna payment is authorised and succeeds', SRC, 'INCONCLUSIVE', { status: cur.status, how, next: 'open stripe-test-evidence/klarna/klarna-authorise-link.txt, click "Authorise test payment", then re-run: KLARNA_PI=' + pi0.id });
    } else {
      const { pi, ch } = await settled(cur);
      ctx.klarna = { pi, ch };
      rec('PK3', 'K3', 'the TEST Klarna payment is authorised and succeeds; the charge is a klarna charge with the €150 application fee', SRC,
        pi.status === 'succeeded' && ch && ch.payment_method_details && ch.payment_method_details.type === 'klarna' && ch.application_fee_amount === FEE ? 'PASS' : 'FAIL',
        { payment_intent: pi.id, how, method: ch && ch.payment_method_details && ch.payment_method_details.type, category: ch && ch.payment_method_details && ch.payment_method_details.klarna && ch.payment_method_details.klarna.payment_method_category, application_fee: ch && ch.application_fee });
    }
    const big = await stripe('POST', '/v1/payment_intents', { amount: 450000, currency: 'eur', allowed_payment_method_types: ['klarna'], confirm: 'true', return_url: 'https://example.invalid/r',
      payment_method_data: { type: 'klarna', billing_details: { email: BUYER, address: { country: 'IE' } } } }, ACCOUNT, `harness-${RUN}-klarna-big`);
    rec('PK4', 'K3', '€4,500 by Klarna: Stripe or Klarna refuses or cannot complete it (above the €4,000 Irish limit), which the switch already enforces (K2c)', SRC,
      !big.ok || big.j.status !== 'succeeded' ? 'INFO' : 'FAIL', big.ok ? { status: big.j.status } : { error: big.j.error && big.j.error.message });
  } catch (e) { rec('PK1', 'K3', 'Klarna checkout and payment', SRC, 'FAIL', { error: e.message, code: e.code }); }
} else if (PHASES.includes('klarna')) rec('PK0', 'K3', 'Klarna payment', 'local', 'SKIP', { reason: 'CHECKOUT_TEST_ACCOUNT not set' });

// ---------------------------------------------------------------- phase: modelb (K3)
const published = total => { const fee = Math.round(total * 0.0499) + 40, vat = Math.round(fee * 0.23); return { fee, vat, cost: fee + vat }; };
if (PHASES.includes('modelb')) {
  console.log('— modelb (K3): PlotArt reimburses Klarna\'s actual fee and its VAT from its commission');
  const p1 = published(ARTWORK), p2 = published(TOTAL);
  rec('MB0', 'K3', 'arithmetic: 4.99% + €0.40 plus 23% VAT is 6.14% + €0.49; €1,000 with no delivery costs €61.87 (41.2% of the €150 commission); with €75 delivery €66.47 (44.3%)', 'local',
    p1.cost === 6187 && p2.cost === 6647 ? 'PASS' : 'FAIL', { artwork_only: p1, with_delivery: p2, share_of_commission: { artwork_only: +(p1.cost / FEE * 100).toFixed(1), with_delivery: +(p2.cost / FEE * 100).toFixed(1) } });
  if (!ctx.klarna) rec('MB1', 'K3', 'Model B on a real Klarna charge', 'local', 'SKIP', { reason: 'no succeeded Klarna payment in this run (see PK3)' });
  else try {
    const { ch } = ctx.klarna, bt = ch.balance_transaction, P = C.processingFromBalance(bt);
    const lines = t => (bt.fee_details || []).filter(d => d.type === t).reduce((a, d) => a + d.amount, 0);
    rec('MB1', 'K3', 'processingFromBalance classes the whole Klarna fee as processing (nothing excluded) and reads its VAT line', SRC,
      P.stripe_fee === lines('stripe_fee') && P.excluded_fees === 0 && P.vat === lines('tax') && P.cost > 0 ? 'PASS' : 'FAIL', { fee_details: bt.fee_details, computed: P });
    rec('MB2', 'K3', 'VAT on the Klarna fee is 23% of the fee (Irish account; ±1 cent)', SRC,
      lines('tax') === 0 ? 'INCONCLUSIVE' : Math.abs(P.vat - Math.round(P.stripe_fee * 0.23)) <= 1 ? 'PASS' : 'FAIL',
      { fee: P.stripe_fee, vat: P.vat, note: lines('tax') === 0 ? 'no VAT line in this TEST balance transaction: confirm VAT on the first live statement' : undefined });
    rec('MB3', 'K3', 'the fee Stripe charged against the published 4.99% + €0.40 (TEST pricing can differ from live)', SRC,
      'INFO', { charged: { fee: P.stripe_fee, vat: P.vat, cost: P.cost }, published: p2, difference_cents: P.cost - p2.cost });
    const fee = ch.application_fee;
    const fr = await S.refundFee(env, { fee, amount: P.cost, idem: `harness-${RUN}-klarna-proc`, metadata: { plotart_order: 'harness-klarna', plotart_kind: 'processing_reimbursement' } });
    const again = await S.refundFee(env, { fee, amount: P.cost, idem: `harness-${RUN}-klarna-proc`, metadata: { plotart_order: 'harness-klarna', plotart_kind: 'processing_reimbursement' } });
    const f = (await stripe('GET', `/v1/application_fees/${fee}`)).j;
    rec('MB4', 'K3', 'Model B reimbursement: a partial application-fee refund of exactly the Klarna fee + VAT succeeds once (idempotent); PlotArt keeps the rest of its €150', SRC,
      fr.amount === P.cost && again.id === fr.id && f.amount_refunded === P.cost ? 'PASS' : 'FAIL', { reimbursed: fr.amount, plotart_keeps: FEE - P.cost, fee_amount_refunded: f.amount_refunded });
    ctx.feeLeft = FEE - P.cost; ctx.fee = fee;
  } catch (e) { rec('MB1', 'K3', 'Model B on a Klarna charge', SRC, 'FAIL', { error: e.message, code: e.code }); }
}

// ---------------------------------------------------------------- phase: refunds (K4 wording; BPT 8, PAY 7)
if (PHASES.includes('refunds')) {
  console.log('— refunds (K4): refunds of a Klarna payment and of a card payment');
  if (!ctx.klarna) rec('RF1', 'K4', 'Klarna refunds', 'local', 'SKIP', { reason: 'no succeeded Klarna payment in this run' });
  else try {
    const pi = ctx.klarna.pi.id;
    const r1 = await S.refund(env, { account: ACCOUNT, paymentIntent: pi, amount: DELIVERY, idem: `harness-${RUN}-klarna-rf1`, metadata: { plotart_refund: 'harness-klarna-partial' } });
    rec('RF1', 'K4', 'a partial refund (€75) of a Klarna payment is accepted through Stripe; PlotArt\'s application fee is NOT refunded automatically', SRC,
      ['succeeded', 'pending'].includes(r1.status) ? 'PASS' : 'FAIL', { refund: r1.id, status_at_creation: r1.status });
    const r2 = await S.refund(env, { account: ACCOUNT, paymentIntent: pi, amount: TOTAL - DELIVERY, idem: `harness-${RUN}-klarna-rf2`, metadata: { plotart_refund: 'harness-klarna-rest' } });
    let s2 = r2.status; for (let i = 0; i < 24 && s2 === 'pending'; i++) { await sleep(MOCK ? 0 : 5000); s2 = (await S.getRefund(env, { account: ACCOUNT, id: r2.id })).status; }
    const ch = await S.getCharge(env, { account: ACCOUNT, id: ctx.klarna.ch.id });
    rec('RF2', 'K4', 'the rest is refunded; the Klarna refund may be pending at first and reaches "succeeded" (Klarna then cancels the buyer\'s remaining instalments)', SRC,
      s2 === 'succeeded' && ch.refunded === true ? 'PASS' : s2 === 'pending' ? 'INCONCLUSIVE' : 'FAIL', { status_at_creation: r2.status, status_now: s2, charge_refunded: ch.refunded });
    if (ctx.fee !== undefined) {
      const f0 = (await stripe('GET', `/v1/application_fees/${ctx.fee}`)).j;
      const fr = ctx.feeLeft > 0 ? await S.refundFee(env, { fee: ctx.fee, amount: ctx.feeLeft, idem: `harness-${RUN}-klarna-comm`, metadata: { plotart_kind: 'commission_refund' } }) : null;
      const over = await stripe('POST', `/v1/application_fees/${ctx.fee}/refunds`, { amount: 100 }, null, `harness-${RUN}-klarna-over`);
      rec('RF3', 'K4', 'after a full refund only the commission left after Model B (€150 − fee + VAT) can be returned through Stripe; any more is refused (the rest is a shortfall paid directly, PA-PAY 3.5)', SRC,
        f0.amount_refunded === FEE - ctx.feeLeft && (!fr || fr.amount === ctx.feeLeft) && !over.ok ? 'PASS' : 'FAIL', { before: f0.amount_refunded, returned: fr && fr.amount, further_refused: !over.ok });
    }
  } catch (e) { rec('RF1', 'K4', 'Klarna refunds', SRC, 'FAIL', { error: e.message, code: e.code }); }
  if (ctx.card) try {
    const r = await S.refund(env, { account: ACCOUNT, paymentIntent: ctx.card.pi.id, amount: TOTAL, idem: `harness-${RUN}-card-rf`, metadata: { plotart_refund: 'harness-card' } });
    rec('RF4', '8', 'a full card refund succeeds (unchanged card behaviour)', SRC, r.status === 'succeeded' ? 'PASS' : 'FAIL', { status: r.status });
  } catch (e) { rec('RF4', '8', 'card refund', SRC, 'FAIL', { error: e.message, code: e.code }); }
  rec('RF5', 'K4', 'Klarna disputes cannot be simulated in Stripe TEST mode; the dispute flow (debit from the artist\'s balance, Stripe dispute fees) is the card flow already proven by P13–P15 in stripe-testmode-checks.mjs', 'local', 'INFO',
    { buyer_window: 'Klarna: buyer raises a dispute in the Klarna app within 180 days (records: register A, "Refunds, cancellations and disputes")' });
}

// ---------------------------------------------------------------- phase: webhook (item 8; K3)
if (PHASES.includes('webhook')) {
  console.log('— webhook: account.updated keeps the cached "able to take charges" flags current; Klarna payment events');
  const WH = 'whsec_' + 'harnessLocalOnly000';
  const obj = ctx.v1 || { id: ACCOUNT || 'acct_harness', object: 'account', charges_enabled: true, details_submitted: true, payouts_enabled: true, requirements: { currently_due: [], past_due: [] } };
  const raw = JSON.stringify({ id: 'evt_harness_' + RUN, object: 'event', type: 'account.updated', livemode: false, account: obj.id, created: Math.floor(Date.now() / 1000), data: { object: obj } });
  const db = fakeDB({ accountsById: { [obj.id]: { artist_id: 'harness' } } });
  const out = await C.webhook({ ...env, STRIPE_WEBHOOK_SECRET: WH, DB: db }, raw, sign(WH, raw));
  const upd = db.log.find(x => /UPDATE payment_accounts SET charges_enabled/.test(x.sql));
  rec('W1', '8', 'a signed TEST account.updated (carrying the TEST account as Stripe returned it) is processed and writes charges_enabled / details_submitted / payouts_enabled', ctx.v1 ? SRC : 'local',
    out.status === 200 && upd && upd.b[0] === (obj.charges_enabled ? 1 : 0) && upd.b[6] === obj.id ? 'PASS' : 'FAIL', { response: out, written: upd && { charges_enabled: upd.b[0], payouts_enabled: upd.b[1], details_submitted: upd.b[2] } });
  const liveRaw = JSON.stringify({ id: 'evt_harness_live', type: 'account.updated', livemode: true, data: { object: obj } });
  const lo = await C.webhook({ ...env, STRIPE_WEBHOOK_SECRET: WH, DB: fakeDB() }, liveRaw, sign(WH, liveRaw));
  rec('W2', 'safety', 'a LIVE-mode event is refused by the TEST-mode Studio', 'local', lo.status === 400 ? 'PASS' : 'FAIL', lo);
  const wf = readFileSync(ROOT + '.github/workflows/plotart-checkout-stripe-test.yml', 'utf8');
  const listened = (wf.match(/--events ([a-z_.,]+)/) || [])[1] || '';
  const handled = readFileSync(HERE + 'src/checkout.js', 'utf8');
  const need = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed', 'charge.refunded', 'refund.updated', 'refund.failed', 'charge.dispute.created', 'charge.dispute.closed', 'account.updated'];
  rec('W3', 'K3', 'every event a Klarna checkout can produce (including the asynchronous success/failure) is handled by the Studio and forwarded by the TEST workflow\'s listener', 'local',
    need.every(e => handled.includes(`'${e}'`) && listened.split(',').includes(e)) ? 'PASS' : 'FAIL', { missing_handler: need.filter(e => !handled.includes(`'${e}'`)), missing_listener: need.filter(e => !listened.split(',').includes(e)) });
  if (ACCOUNT && (ctx.klarna || MOCK)) try {
    const since = Math.floor(Date.now() / 1000) - 3600;
    const evs = await stripe('GET', `/v1/events?limit=100&created[gte]=${since}`, null, ACCOUNT);
    const types = [...new Set((evs.j.data || []).map(e => e.type))];
    rec('W4', 'K3', 'events Stripe generated on the TEST connected account during this run (for the webhook replay in the e2e phase)', SRC, 'INFO', { types });
  } catch (e) { rec('W4', 'K3', 'events list', SRC, 'INFO', { error: e.message }); }
}

// ---------------------------------------------------------------- phase: ga4 (item 9; built, not connected)
if (PHASES.includes('ga4')) {
  console.log('— ga4 (item 9): the confirmed-sale (purchase) event for a Klarna-paid order; not connected to any page');
  const paid = { status: 'paid', payment_status: 'paid', paid_at: new Date().toISOString(), currency: 'eur', artwork_id: 'harnessArtwork1', artwork_cents: ARTWORK, delivery_cents: DELIVERY,
    payment_intent: (ctx.klarna && ctx.klarna.pi.id) || 'pi_harness', buyer_email: BUYER, reference: 'PA-O-HARNESS', enquiry_ref: 'PA-E-261204-HARN', provider_account: ACCOUNT || 'acct_harness' };
  const e = SE.confirmedSaleEvent(paid), js = JSON.stringify(e);
  rec('G1', '9', 'a Studio-confirmed Klarna sale gives purchase {EUR, value 1000, shipping 75, one item}: payment method, buyer, order reference and Stripe ids are never in the payload', 'local',
    e && e.currency === 'EUR' && e.value === 1000 && e.shipping === 75 && e.items.length === 1 && !/klarna|pi_|acct_|@|PA-O|PA-E|transaction_id/.test(js) ? 'PASS' : 'FAIL', e);
  rec('G2', '9', 'no event for an order that is not confirmed paid (open, failed, refunded)', 'local',
    ['checkout_open', 'payment_failed', 'refunded'].every(s => SE.confirmedSaleEvent({ ...paid, status: s, payment_status: s === 'refunded' ? 'refunded' : 'open' }) === null) ? 'PASS' : 'FAIL');
  const files = [];
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (/node_modules|\.git$|stripe-test-evidence|\.basket-fixture/.test(p)) continue; const s = statSync(p); if (s.isDirectory()) walk(p); else if (/\.(js|mjs|html)$/.test(f)) files.push(p); } };
  walk(HERE + 'src'); for (const d of ['site', 'plotart', 'worker/plotart-checkout'].map(x => ROOT + x)) { try { statSync(d); walk(d); } catch {} }
  const users = files.filter(f => !f.endsWith('sale-event.js') && /sale-event\.js|PURCHASE_SCRIPT|data-pa-confirmed-sale/.test(readFileSync(f, 'utf8')));
  rec('G3', '9', 'the purchase event is NOT connected: no Worker module or page imports sale-event.js or carries its script or data block', 'local', users.length === 0 ? 'PASS' : 'FAIL', { files_scanned: files.length, users: users.map(f => f.replace(ROOT, '')) });
}

finish();
