// PROVE · AML transaction gate and Compliance Desk (migration 0038, src/aml.js, 2 Dec 2026).
// Local Miniflare D1 with the current schema (0038 included), synthetic people only. Nothing reaches Stripe, email or
// any real person: the mailer runs in local capture mode. The online basket path is proved in prove-basket.mjs (AB*).
//   node test/prove-aml.mjs
import { readFileSync } from 'node:fs';
import { start, token, FOUNDER } from './local.mjs';
import * as AML from '../src/aml.js';
import { statements } from './sql.mjs';

const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600)}]` : ''}`); };
const HERE = new URL('..', import.meta.url).pathname;
console.log('PROVE · AML transaction gate and Compliance Desk');

const S = await start({ port: 8895, env: { MAILER: 'capture', COMPLIANCE_NOTIFY_EMAIL: 'compliance@plotnua.invalid', STUDIO_PUBLIC_URL: 'https://studio.example.invalid' } });
const { db } = S;
try {
await db.prepare('CREATE TABLE IF NOT EXISTS mail_capture (at TEXT, to_addr TEXT, reply_to TEXT, subject TEXT, body TEXT)').run();
const env = { DB: db, ENVIRONMENT: 'local', MAILER: 'capture', COMPLIANCE_NOTIFY_EMAIL: 'compliance@plotnua.invalid', STUDIO_PUBLIC_URL: 'https://studio.example.invalid' };
const one = (sql, ...a) => db.prepare(sql).bind(...a).first();
const q = async (sql, ...a) => (await db.prepare(sql).bind(...a).all()).results;
let n = 0;
const buyer = (k, extra = {}) => ({ name: `Buyer ${k}`, email: `buyer${k}@example.test`, phone: `+353 87 000 ${String(1000 + k)}`, eircode: `D0${k % 10} X${k}YZ`, town: `Town ${k}`, ...extra });
const tx = (cents, b, extra = {}) => ({ source: 'online_basket', source_ref: `b-test-${++n}`, artist_ids: ['a1'], artwork_cents: cents, delivery_cents: 0, buyer: b, ...extra });
const held = async t => { try { await AML.gate(env, t); return null; } catch (e) { return e; } };

/* M · migration */
const mig = readFileSync(HERE + 'migrations/0038_aml_compliance.sql', 'utf8');
let again = null; for (const s of statements(mig)) { try { await db.prepare(s).run(); } catch (e) { again = e.message; } }
check('M1 migration 0038 is installed by schema.sql and re-runnable (IF NOT EXISTS throughout)', !again && await AML.installed(env), again);
check('M2 migration 0038 is additive (CREATE only; no DROP, ALTER, UPDATE or DELETE of existing tables)', !/\b(DROP|ALTER)\b/i.test(mig.replace(/--.*$/gm, '')) && !/^\s*(UPDATE|DELETE)\b/im.test(mig.replace(/--.*$/gm, '')));

/* T · required thresholds (delivery and related charges included) */
let e = await held(tx(999_900, buyer(1)));
check('T1 EUR 9,999 completes normally (no case, no friction)', e === null && !(await q('SELECT * FROM aml_cases')).length, e && e.message);
e = await held(tx(1_000_000, buyer(2)));
check('T2 exactly EUR 10,000 is held (the threshold is inclusive) with the approved customer message, code aml_review, 409', e && e.status === 409 && e.code === 'aml_review' && e.message === AML.CUSTOMER_MESSAGE, e && e.message);
e = await held(tx(1_250_000, buyer(3)));
check('T3 above EUR 10,000 is held', e && e.code === 'aml_review');
e = await held(tx(980_000, buyer(4), { delivery_cents: 30_000 }));
const c4 = await one("SELECT * FROM aml_cases WHERE buyer_email = 'buyer4@example.test'");
check('T4 EUR 9,800 artwork + EUR 300 delivery (EUR 10,100) is held: delivery counts towards the threshold', e && e.code === 'aml_review' && c4 && c4.aggregate_cents === 1_010_000 && c4.trigger === 'threshold', c4);
e = await held(tx(970_000, buyer(5), { delivery_cents: 10_000, other_cents: 20_000 }));
check('T4b related charges (packing, installation, VAT) count too: EUR 9,700 + 100 + 200 is held', e && e.code === 'aml_review');
check('T4c the customer message does not suggest wrongdoing', !/suspect|fraud|launder(ing)? (you|your)|refused|declined|crime/i.test(AML.CUSTOMER_MESSAGE) && /We will contact you/.test(AML.CUSTOMER_MESSAGE));

/* L · linked transactions */
e = await held(tx(600_000, buyer(6)));
check('L1 a first EUR 6,000 purchase completes', e === null);
e = await held(tx(600_000, buyer(6), { artist_ids: ['a2'] }));
const c6 = await one("SELECT * FROM aml_cases WHERE buyer_email = 'buyer6@example.test'");
check('L2 a second EUR 6,000 purchase by the same buyer is held as linked (EUR 12,000 aggregate)', e && e.code === 'aml_review' && c6.trigger === 'linked' && c6.aggregate_cents === 1_200_000, c6);
check('L3 across different artists: the linked case covers both transactions, each with its reason', (await q('SELECT * FROM aml_case_items WHERE case_id = ?', c6.id)).length === 2);
await AML.gate(env, tx(600_000, buyer(7, { email: 'Jane.Doe+art@Example.test' })));
e = await held(tx(600_000, buyer(70, { email: 'jane.doe@example.test' })));
const amlSrcL4 = readFileSync(HERE + 'src/aml.js', 'utf8');
check('L4 a different spelling of the same email (capitals, +tag) is the same buyer; the Gmail dots and googlemail rules are in the normaliser (fixtures use reserved domains only)',
  e && e.code === 'aml_review' && /googlemail\.com'\) d = 'gmail\.com'/.test(amlSrcL4) && /if \(d === 'gmail\.com'\) u = u\.replace\(\/\\\.\/g, ''\)/.test(amlSrcL4));
await AML.gate(env, tx(500_000, buyer(8)));
e = await held(tx(500_000, buyer(80, { eircode: 'D08 X8YZ' })));
check('L5 different email, same Eircode (household or agent): linked at EUR 10,000', e && e.code === 'aml_review');
await AML.gate(env, tx(500_000, buyer(9)));
e = await held(tx(500_000, buyer(90, { phone: '087 000 1009' })));
check('L6 different email and address, same telephone number: linked', e && e.code === 'aml_review');
await AML.gate(env, tx(400_000, buyer(11)));
e = await held(tx(300_000, buyer(12)));
check('L7 unrelated buyers are never aggregated', e === null);

/* S · split payments, other channels, bypass */
await AML.gate(env, tx(400_000, buyer(13), { source: 'online_quote' }));
await AML.gate(env, tx(400_000, buyer(13), { source: 'online_basket' }));
e = await held(tx(300_000, buyer(13, { email: 'other13@example.test' }), { source: 'online_basket' }));
check('S1 a split across a quote and two baskets (one under another email, same Eircode) is aggregated: EUR 11,000 held', e && e.code === 'aml_review');
const sale = await AML.recordOfflineSale(env, 'founder@plotnua.invalid', { artist_name: 'Off Artist', artwork_title: 'Offline Work', artwork_eur: '7000', delivery_eur: '200', buyer_name: 'Buyer 14', buyer_email: 'buyer14@example.test' });
e = await held(tx(300_000, buyer(14)));
check('S2 an offline (enquiry-led) sale checked on the desk before completion links with a later online purchase: EUR 7,200 + 3,000 held', sale.held === false && sale.sale.status === 'proposed' && e && e.code === 'aml_review', sale);
const big = await AML.recordOfflineSale(env, 'founder@plotnua.invalid', { artist_name: 'Off Artist', artwork_title: 'Big Work', artwork_eur: '9900', delivery_eur: '150', buyer_name: 'Buyer 15', buyer_email: 'buyer15@example.test' });
check('S3 an offline sale of EUR 10,050 is recorded as awaiting compliance with a case', big.held === true && big.sale.status === 'awaiting_compliance' && /^PA-AML-/.test(big.case.reference), big);
const basketSrc = readFileSync(HERE + 'src/basket.js', 'utf8'), checkoutSrc = readFileSync(HERE + 'src/checkout.js', 'utf8'), commSrc = readFileSync(HERE + 'src/commercial.js', 'utf8');
check('S4 every online route is gated server-side: basket opening, basket capture, quote issue, quote checkout; totals come from the server, never the browser',
  /AML\.gate\(env, \{ source: 'online_basket'/.test(basketSrc) && /AML\.recheck\(env, 'online_basket'/.test(basketSrc) && /AML\.gate\(env, \{ source: 'online_quote'/.test(checkoutSrc)
  && /AML\.recheck\(env, 'online_quote'/.test(checkoutSrc) && /artwork_cents: lines\.reduce/.test(basketSrc) && !/b\.total|b\.amount/.test(basketSrc.split('AML.gate')[1].slice(0, 400)));
check('S5 commercial sale invoices are gated; there is no setting that lets online checkout complete above the threshold',
  /AML\.assess\(env, \{ source: 'commercial_invoice'/.test(commSrc) && !/ONLINE.*ENABLE|ALLOW_ABOVE|AML_BYPASS/i.test(readFileSync(HERE + 'src/aml.js', 'utf8')));
// concurrent split: two baskets assessed before either completes, then rechecked before capture
await AML.gate(env, tx(550_000, buyer(16), { source_ref: 'b-race-1' }));
await AML.gate(env, tx(550_000, buyer(16, { email: 'race16@example.test' }), { source_ref: 'b-race-2' })).catch(() => {});
let rc = null; try { await AML.recheck(env, 'online_basket', 'b-race-1'); } catch (x) { rc = x; }
check('S6 purchases opened at the same moment are re-aggregated before capture: the first basket is held at capture time', rc && rc.code === 'aml_review', rc && rc.message);

// simultaneous purchases: 8 baskets of EUR 3,000 by one buyer, all assessed at once, then all rechecked at once (capture)
const race = await Promise.all(Array.from({ length: 8 }, (_, i) => held(tx(300_000, buyer(90), { source_ref: `b-race8-${i}` }))));
const passedOpen = race.filter(x => x === null).length;
const cap = await Promise.all(Array.from({ length: 8 }, (_, i) => race[i] === null ? AML.recheck(env, 'online_basket', `b-race8-${i}`).then(() => null, x => x) : Promise.resolve('held')));
const passedCap = cap.filter(x => x === null).length;
check('S8 simultaneous purchases cannot slip through between aggregation and capture: of 8 x EUR 3,000 opened at once, at most EUR 9,999 worth passes, and capture re-checks again',
  passedOpen * 300_000 < 1_000_000 && passedCap * 300_000 < 1_000_000 && passedCap <= passedOpen, { passedOpen, passedCap });
const idx = readFileSync(HERE + 'src/index.js', 'utf8'), amlSrc = readFileSync(HERE + 'src/aml.js', 'utf8');
check('S7 notifications are sent by the Studio scheduler only (every run; overdue reminders in the daily run); the gate has no send call',
  /async scheduled\(event, env\)[\s\S]{0,900}AML\.notifyPending\(env, \{ daily: amlDaily \}\)/.test(idx) && !/await send\(/.test(amlSrc.split('async function sendOnce')[0]));
/* N · notification and audit. Nothing is sent from inside the gate (the public checkout); the Studio's scheduled job sends. */
const before = (await q('SELECT * FROM mail_capture')).length;
const openNow = (await q("SELECT id FROM aml_cases WHERE status = 'review_required' AND trigger <> 'concern'")).length;
const n1 = await AML.notifyPending(env);
const mails = await q('SELECT * FROM mail_capture');
check('N0 the gate itself sends nothing (the public checkout never emails); the scheduled job does', before === 0 && n1.opened === openNow && openNow >= 5, { before, n1, openNow });
check('N1 one email per new case: case reference, general status and a link to the case in the Studio; no customer name, email, address or amount',
  mails.length === openNow && mails.every(m => m.to_addr === 'compliance@plotnua.invalid' && /needs review/.test(m.subject) && /Case: PA-AML-/.test(m.body) && /Status: Review required/.test(m.body)
    && /https:\/\/studio\.example\.invalid\/admin\/compliance#\/case\/ac/.test(m.body) && !/@example\.test|Buyer \d|Town|D0\d|€|EUR|\d{3},\d{3}/.test(m.body)), mails.map(m => m.body).slice(0, 1));
await held(tx(200_000, buyer(6)));
const n1b = await AML.notifyPending(env);
check('N1b no repeat emails about the same unresolved case, even when another linked transaction is added to it', n1b.opened === 0 && (await q('SELECT * FROM mail_capture')).length === mails.length, n1b);
const ev = await q("SELECT action FROM aml_events WHERE case_id = ?", c4.id);
check('N2 each case has its audit history (opened, notified, transaction held)', ['case_opened', 'administrator_notified', 'transaction_held'].every(a => ev.some(x => x.action === a)), ev);
let upd = null; try { await db.prepare('UPDATE aml_events SET action = ? WHERE id = 1').bind('tampered').run(); } catch (x) { upd = x.message; }
let del = null; try { await db.prepare('DELETE FROM aml_events WHERE id = 1').run(); } catch (x) { del = x.message; }
check('N3 the audit history cannot be edited, and cannot be deleted before its retention period has ended (database triggers)', /append-only/.test(upd || '') && /retention period/.test(del || ''), { upd, del });

/* D · desk decisions */
let r = null; try { await AML.updateCase(env, 'founder@plotnua.invalid', c4.id, { status: 'cleared', reason: 'x' }); } catch (x) { r = x.message; }
check('D1 a case cannot be cleared without a risk rating', /risk rating/.test(r || ''), r);
r = null; try { await AML.updateCase(env, 'founder@plotnua.invalid', c4.id, { status: 'cleared', risk_rating: 'low', reason: 'x' }); } catch (x) { r = x.message; }
check('D2 nor without verified customer due diligence', /due diligence/.test(r || ''), r);
r = null; try { await AML.updateCase(env, 'founder@plotnua.invalid', c4.id, { status: 'cleared', risk_rating: 'high', cdd_status: 'verified', reason: 'x' }); } catch (x) { r = x.message; }
check('D3 a high-risk case cannot be cleared on the desk', /high-risk/.test(r || ''), r);
r = null; try { await AML.updateCase(env, 'founder@plotnua.invalid', c4.id, { status: 'cleared', risk_rating: 'low', cdd_status: 'verified' }); } catch (x) { r = x.message; }
check('D4 clearing needs a written reason', /reason/.test(r || ''), r);
const ok4 = await AML.updateCase(env, 'founder@plotnua.invalid', c4.id, { status: 'cleared', risk_rating: 'low', cdd_status: 'verified', reason: 'Identity and source of funds verified (test)' });
check('D5 a cleared decision records who decided and when, in the audit history', ok4.case.status === 'cleared' && ok4.case.decided_by === 'founder@plotnua.invalid' && ok4.history.some(h => h.action === 'status_cleared'));
e = await held(tx(980_000, buyer(4), { source_ref: 'b-test-retry', delivery_cents: 30_000 }));
check('D6 clearing never completes a qualifying ONLINE purchase: a new attempt is held again', e && e.code === 'aml_review');
await AML.addNote(env, 'founder@plotnua.invalid', c6.id, { note: 'Called the buyer (test)' });
const v6 = await AML.caseView(env, c6.id);
check('D7 internal notes are kept in the case history; the case view hides the normalised linking keys', v6.history.some(h => h.action === 'note') && !v6.items.some(i => 'key_email' in i));
const man = await AML.manualCase(env, 'founder@plotnua.invalid', { summary: 'Buyer asked to pay in cash in instalments (test)', value_cents: 50_000 });
check('D8 a case can be opened manually at any value (the threshold is not an exemption)', man.case.trigger === 'concern' && man.case.status === 'review_required');
const sCase = (await q("SELECT c.* FROM aml_cases c WHERE c.buyer_email = 'buyer15@example.test'"))[0];
await AML.updateCase(env, 'founder@plotnua.invalid', sCase.id, { status: 'declined', reason: 'Due diligence not provided (test)' });
check('D9 declining an offline sale marks it declined and it stops counting', (await one('SELECT status FROM aml_offline_sales WHERE id = ?', big.sale.id)).status === 'declined'
  && (await one("SELECT state FROM aml_ledger WHERE source = 'offline_sale' AND source_ref = ?", big.sale.id)).state === 'void');
const desk = await AML.desk(env);
check('D10 the desk lists open cases first, offline sales and outstanding actions', desk.counts.open >= 5 && desk.offline.length === 2 && desk.outstanding.length === desk.counts.open);

/* R · deadlines and failed notifications: told again only when something meaningful happens */
const mc = async () => (await q('SELECT * FROM mail_capture')).length;
await AML.notifyPending(env);   // cases opened since N1 (e.g. D6) are sent here
let m0 = await mc();
check('R0 the manually opened case (D8) sends no email about itself', !(await one("SELECT 1 AS x FROM aml_events WHERE case_id = ? AND action = 'administrator_notified'", man.case.id)));
await AML.updateCase(env, 'founder@plotnua.invalid', c6.id, { next_action_due: '2020-01-01' });
await AML.notifyPending(env);
const r1 = await mc() - m0;
await AML.notifyPending(env, { daily: true });
const od = (await q('SELECT * FROM mail_capture')).slice(m0);
await AML.notifyPending(env, { daily: true });
check('R1 an overdue next action sends one reminder (daily run only), never twice for the same date', r1 === 0 && od.length >= 1 && od.every(m => /overdue/.test(m.subject) && /due on 2020-01-01|due on/.test(m.body)) && (await mc()) === m0 + od.length, od.map(m => m.subject));
const quiet = { ...env, COMPLIANCE_NOTIFY_EMAIL: '' };
e = await held(tx(1_100_000, buyer(40)));
const c40 = await one("SELECT * FROM aml_cases WHERE buyer_email = 'buyer40@example.test'");
await AML.notifyPending(quiet); await AML.notifyPending(quiet);
const ns = await q("SELECT * FROM aml_events WHERE case_id = ? AND action = 'notification_not_sent'", c40.id);
const st40 = await one("SELECT state FROM aml_ledger WHERE case_id = ?", c40.id);
m0 = await mc(); await AML.notifyPending(env);
check('R2 a failed notification never releases the transaction, is recorded once a day (not every run), and is retried until sent', e && e.code === 'aml_review' && ns.length === 1 && st40.state === 'blocked'
  && (await mc()) === m0 + 1 && (await one("SELECT 1 AS x FROM aml_events WHERE case_id = ? AND action = 'administrator_notified'", c40.id)), { ns: ns.length, st40 });

/* W · no look-back exemption (founder decision 2 Dec 2026) */
await AML.gate(env, tx(600_000, buyer(41)));
await db.prepare("UPDATE aml_ledger SET created_at = '2023-06-01T10:00:00.000Z' WHERE buyer_email = 'buyer41@example.test'").run();
e = await held(tx(500_000, buyer(41)));
check('W1 a linked transaction from more than 365 days ago still counts: EUR 6,000 (2023) + EUR 5,000 now is held', AML.WINDOW_DAYS === null && e && e.code === 'aml_review', e && e.message);

/* U · counted once, never twice, never left out */
await db.prepare(`INSERT INTO checkout_orders (id, reference, artist_id, artwork_id, enquiry_ref, status, payment_status, artwork_cents, delivery_cents, buyer_email, created_by, created_at, updated_at)
  VALUES ('o-legacy-42', 'PA-O-LEGACY42', 'a9', 'w9', 'PA-E-X', 'paid', 'paid', 350000, 0, 'buyer42@example.test', 'test', '2026-11-20T10:00:00.000Z', '2026-11-20T10:00:00.000Z')`).run();
await AML.recordOfflineSale(env, 'founder@plotnua.invalid', { artist_name: 'A', artwork_title: 'Eircode link', artwork_eur: '6000', buyer_name: 'Other Person', buyer_email: 'other42@example.test', buyer_eircode: 'D02 X42YZ' });
e = await held(tx(60_000, buyer(42)));
check('U1 history from both sources is added, not the larger of the two: EUR 3,500 (earlier order, email) + EUR 6,000 (offline, same Eircode) + EUR 600 is held', e && e.code === 'aml_review', e && e.message);
await db.prepare(`INSERT INTO checkout_orders (id, reference, artist_id, artwork_id, enquiry_ref, status, payment_status, artwork_cents, delivery_cents, buyer_email, created_by, created_at, updated_at)
  VALUES ('o-q-43', 'PA-O-Q43', 'a9', 'w9', 'PA-E-Y', 'quoted', 'none', 500000, 0, 'buyer43@example.test', 'test', '2026-12-01T10:00:00.000Z', '2026-12-01T10:00:00.000Z')`).run();
await AML.gate(env, tx(500_000, buyer(43), { source: 'online_quote', source_ref: 'o-q-43' }));
e = await held(tx(450_000, buyer(43)));
check('U2 a quote is counted once (its ledger row), not again as an earlier order: EUR 5,000 + EUR 4,500 = EUR 9,500 proceeds', e === null, e && e.message);
await AML.gate(env, tx(450_000, buyer(43), { source: 'online_quote', source_ref: 'o-q-43' }));
const r43 = await q("SELECT * FROM aml_ledger WHERE source_ref = 'o-q-43'");
check('U3 a retry of the same transaction updates its record, it does not add a second one', r43.length === 1 && r43[0].total_cents === 450_000);

/* X · cancelled, failed, refunded and incomplete transactions */
await db.prepare("UPDATE checkout_orders SET status = 'expired', payment_status = 'none' WHERE id = 'o-q-43'").run();
const before44 = (await one("SELECT state FROM aml_ledger WHERE source_ref = 'o-q-43'")).state;
e = await held(tx(500_000, buyer(43)));
const after44 = (await one("SELECT state FROM aml_ledger WHERE source_ref = 'o-q-43'")).state;
check('X1 an expired or cancelled unpaid quote stops counting (void): EUR 4,500 earlier + EUR 5,000 now proceeds', before44 === 'pending' && after44 === 'void' && e === null, { before44, after44, e: e && e.message });
await db.prepare(`INSERT INTO checkout_orders (id, reference, artist_id, artwork_id, enquiry_ref, status, payment_status, artwork_cents, delivery_cents, buyer_email, created_by, created_at, updated_at)
  VALUES ('o-r-45', 'PA-O-R45', 'a9', 'w9', 'PA-E-Z', 'paid', 'refunded', 700000, 0, 'buyer45@example.test', 'test', '2026-11-10T10:00:00.000Z', '2026-11-10T10:00:00.000Z')`).run();
await AML.gate(env, tx(700_000, buyer(45), { source: 'online_quote', source_ref: 'o-r-45' }));
e = await held(tx(400_000, buyer(45)));
check('X2 a paid purchase that was later refunded still counts (PlotArt safeguard: refunds are not a way to reset the total)', e && e.code === 'aml_review'
  && (await one("SELECT state FROM aml_ledger WHERE source_ref = 'o-r-45'")).state === 'completed', e && e.message);
await AML.gate(env, tx(700_000, buyer(46), { source_ref: 'b-pending-46' }));
e = await held(tx(400_000, buyer(46)));
check('X3 an incomplete purchase still in progress counts until it ends (it could still complete)', e && e.code === 'aml_review');

/* O · offline sales are assessed before completion, and re-checked when they complete */
const p1 = await AML.recordOfflineSale(env, 'founder@plotnua.invalid', { artist_name: 'A', artwork_title: 'Proposed', artwork_eur: '5000', buyer_name: 'Buyer 47', buyer_email: 'buyer47@example.test' });
const st47 = await one("SELECT state FROM aml_ledger WHERE source_ref = ?", p1.sale.id);
check('O1 a sale checked before completion below the threshold may go ahead; it counts at once (pending)', p1.sale.status === 'proposed' && st47.state === 'pending');
const on47 = await held(tx(600_000, buyer(47)));
const c47 = await AML.completeOfflineSale(env, 'founder@plotnua.invalid', p1.sale.id);
const cases47 = await q("SELECT DISTINCT case_id FROM aml_ledger WHERE buyer_email = 'buyer47@example.test' AND case_id IS NOT NULL");
check('O2 confirming completion re-checks it: an online attempt meanwhile takes the buyer to EUR 11,000; both are held, in ONE case',
  on47 && on47.code === 'aml_review' && c47.held === true && (await one('SELECT status FROM aml_offline_sales WHERE id = ?', p1.sale.id)).status === 'awaiting_compliance' && cases47.length === 1, cases47);
let o3 = null; try { await AML.completeOfflineSale(env, 'founder@plotnua.invalid', p1.sale.id); } catch (x) { o3 = x; }
check('O3 a held sale cannot be confirmed as completed', o3 && o3.status === 409 && /must not complete/.test(o3.message), o3 && o3.message);
const case47 = (await one("SELECT case_id FROM aml_ledger WHERE source_ref = ?", p1.sale.id)).case_id;
await AML.updateCase(env, 'founder@plotnua.invalid', case47, { status: 'cleared', risk_rating: 'low', cdd_status: 'verified', reason: 'Verified (test)' });
const s47 = await one('SELECT status FROM aml_offline_sales WHERE id = ?', p1.sale.id), l47 = await one("SELECT state FROM aml_ledger WHERE source_ref = ?", p1.sale.id);
const c47b = await AML.completeOfflineSale(env, 'founder@plotnua.invalid', p1.sale.id);
check('O4 once the case is cleared the sale may go ahead (still counting), and can then be confirmed completed',
  s47.status === 'cleared' && l47.state === 'pending' && c47b.held === false && (await one('SELECT status FROM aml_offline_sales WHERE id = ?', p1.sale.id)).status === 'completed'
  && (await one("SELECT state FROM aml_ledger WHERE source_ref = ?", p1.sale.id)).state === 'completed', { s47, l47, c47b });
const p2 = await AML.recordOfflineSale(env, 'founder@plotnua.invalid', { artist_name: 'A', artwork_title: 'Fell through', artwork_eur: '8000', buyer_name: 'Buyer 48', buyer_email: 'buyer48@example.test' });
await AML.stopOfflineSale(env, 'founder@plotnua.invalid', p2.sale.id);
e = await held(tx(500_000, buyer(48)));
check('O5 a checked sale that does not go ahead stops counting', e === null && (await one('SELECT status FROM aml_offline_sales WHERE id = ?', p2.sale.id)).status === 'not_proceeding');
const p3 = await AML.recordOfflineSale(env, 'founder@plotnua.invalid', { stage: 'completed', artist_name: 'A', artwork_title: 'Past', artwork_eur: '3000', buyer_name: 'Buyer 49' });
check('O6 a sale already completed can still be recorded (and counts as completed), only by choosing so', p3.sale.status === 'recorded' && (await one("SELECT state FROM aml_ledger WHERE source_ref = ?", p3.sale.id)).state === 'completed');

/* E · high-value enquiries are visible before any sale (read from the existing enquiry log; no new register) */
await db.prepare("INSERT OR IGNORE INTO artists (id, slug, email, display_name, created_at, updated_at) VALUES ('aml-a1', 'aml-test-painter', 'aml-a1@example.test', 'Test Painter', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')").run().catch(x => console.log('artist fixture:', x.message));
await db.prepare("INSERT INTO artworks (id, artist_id, slug, title, price_eur, ord, created_at, updated_at) VALUES ('aml-w1','aml-a1','big-one','Big One',12000,1,'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z'), ('aml-w2','aml-a1','small-one','Small One',900,2,'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z')").run();
const ts = new Date().toISOString();
await db.prepare(`INSERT INTO enquiry_log (id, reference, artist_id, artwork_id, route, introduced_at, founding, logged_by, logged_at) VALUES ('el1','PA-E-AML1','aml-a1','aml-w1','relay',?,0,'relay',?), ('el2','PA-E-AML2','aml-a1','aml-w2','relay',?,0,'relay',?)`).bind(ts, ts, ts, ts).run();
const hv = (await AML.desk(env)).high_value_enquiries;
check('E1 an enquiry for an artwork listed at EUR 10,000 or more appears on the desk (no buyer details); a EUR 900 one does not', hv.length === 1 && hv[0].reference === 'PA-E-AML1' && hv[0].artist_name === 'Test Painter' && !('buyer_email' in hv[0]), hv);

/* K · retention: kept for 5 years (s.55), then deleted (GDPR); legal hold keeps a case; nothing deleted early */
const k4 = await one('SELECT * FROM aml_cases WHERE id = ?', c4.id);
const yrs = x => (new Date(x) - Date.now()) / (365.25 * 86400_000);
const voidRow = await one("SELECT retain_until FROM aml_ledger WHERE source_ref = 'o-q-43'");
const doneRow = await one("SELECT retain_until FROM aml_ledger WHERE source_ref = 'o-r-45'");
check('K1 decided cases and completed transactions are kept 5 years; an unpaid attempt outside any case 12 months; open cases and live transactions get no date yet',
  k4.retain_until && Math.abs(yrs(k4.retain_until) - 5) < 0.01 && doneRow.retain_until && Math.abs(yrs(doneRow.retain_until) - 5) < 0.01
  && voidRow.retain_until && Math.abs(yrs(voidRow.retain_until) - 1) < 0.01
  && !(await one('SELECT retain_until FROM aml_cases WHERE id = ?', c40.id)).retain_until, { k4: k4.retain_until, voidRow, doneRow });
const tryDel = async sql => { try { await db.prepare(sql).run(); return null; } catch (x) { return x.message; } };
const d1 = await tryDel(`DELETE FROM aml_cases WHERE id = '${c4.id}'`), d2 = await tryDel(`DELETE FROM aml_ledger WHERE source_ref = 'o-q-43'`), d3 = await tryDel(`DELETE FROM aml_case_items WHERE case_id = '${c4.id}'`);
check('K2 nothing can be deleted before its retention date (case, transaction, case items)', [d1, d2, d3].every(m => /kept/.test(m || '')), { d1, d2, d3 });
await AML.updateCase(env, 'founder@plotnua.invalid', c40.id, { status: 'str_under_consideration', reason: 'Unusual pattern (test)' });
const h40 = await one('SELECT * FROM aml_cases WHERE id = ?', c40.id);
let lh = null; try { await AML.updateCase(env, 'founder@plotnua.invalid', c40.id, { legal_hold: 0 }); } catch (x) { lh = x.message; }
check('K3 a case under consideration for a suspicious transaction report is placed under legal hold automatically; lifting a hold needs a reason', h40.legal_hold === 1 && /reason/.test(lh || ''), { hold: h40.legal_hold, lh });
await db.prepare("UPDATE aml_cases SET retain_until = '2020-01-01T00:00:00.000Z' WHERE id IN (?, ?)").bind(c4.id, c40.id).run();
await db.prepare("UPDATE aml_ledger SET retain_until = '2020-01-01T00:00:00.000Z' WHERE source_ref = 'o-q-43'").run();
const n4 = { items: (await q('SELECT * FROM aml_case_items WHERE case_id = ?', c4.id)).length, ev: (await q('SELECT * FROM aml_events WHERE case_id = ?', c4.id)).length };
const casesBefore = (await q('SELECT id FROM aml_cases')).length, ledgerBefore = (await q('SELECT id FROM aml_ledger')).length;
const sw = await AML.sweep(env);
const gone4 = !(await one('SELECT 1 AS x FROM aml_cases WHERE id = ?', c4.id)) && !(await q('SELECT * FROM aml_case_items WHERE case_id = ?', c4.id)).length && !(await q('SELECT * FROM aml_events WHERE case_id = ?', c4.id)).length;
check('K4 once the retention date has passed, the daily job deletes the case with its items and history, and the finished transaction no retained case covers',
  n4.items > 0 && n4.ev > 0 && gone4 && !(await one("SELECT 1 AS x FROM aml_ledger WHERE source_ref = 'o-q-43'")) && sw.cases === 1, { n4, sw });
check('K5 a case under legal hold is kept even after its date; nothing else is deleted',
  !!(await one('SELECT 1 AS x FROM aml_cases WHERE id = ?', c40.id)) && (await q('SELECT id FROM aml_cases')).length === casesBefore - 1 && (await q('SELECT id FROM aml_ledger')).length === ledgerBefore - 1,
  { cases: (await q('SELECT id FROM aml_cases')).length, casesBefore });
/* F · fail closed */
const broken = { DB: { prepare: () => ({ bind() { return this; }, all: async () => { throw new Error('D1 unavailable'); }, first: async () => { throw new Error('D1 unavailable'); }, run: async () => { throw new Error('D1 unavailable'); } }) } };
let f1 = null; try { await AML.gate(broken, tx(10_000, buyer(20))); } catch (x) { f1 = x; }
check('F1 database failure: even a small purchase is refused (503), never waved through', f1 && f1.status === 503 && f1.code === 'aml_unavailable', f1 && f1.message);
await db.prepare('ALTER TABLE aml_cases RENAME TO aml_cases_off').run();
let f2 = null; try { await AML.gate(env, tx(1_200_000, buyer(21))); } catch (x) { f2 = x; }
await db.prepare('ALTER TABLE aml_cases_off RENAME TO aml_cases').run();
check('F2 compliance tables missing (migration not run): refused with 503', f2 && f2.status === 503, f2 && f2.message);
let f3 = null; try { await AML.recheck(env, 'online_basket', 'never-assessed'); } catch (x) { f3 = x; }
check('F3 a capture with no gate record is refused (cannot reach payment without passing the gate)', f3 && f3.status === 503);

/* A · access to the desk (HTTP, real Studio Worker) */
const api = async (method, path, body, email = FOUNDER) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json' }; if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const res = await S.mf.dispatchFetch(S.url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await res.text(); let j = {}; try { j = JSON.parse(t); } catch {} return { s: res.status, j, t };
};
await db.prepare("INSERT OR IGNORE INTO artists (id, slug, name, email, account_status, created_at, updated_at) VALUES ('aart','art-test','Art Test','artist@example.test','active',?,?)").bind(new Date().toISOString(), new Date().toISOString()).run().catch(() => {});
const anon = await api('GET', '/api/admin/compliance', undefined, null), art = await api('GET', '/api/admin/compliance', undefined, 'artist@example.test');
const fd = await api('GET', '/api/admin/compliance'), pg = await api('GET', '/admin/compliance');
check('A1 no sign-in and an artist are refused; a compliance administrator sees the desk', anon.s >= 400 && art.s >= 400 && fd.s === 200 && fd.j.cases.length >= 5, `${anon.s} ${art.s} ${fd.s}`);
check('A2 the desk page loads its own script, with the Compliance tab current', pg.s === 200 && pg.t.includes('/assets/compliance.js') && /data-t="compliance" aria-current="page"/.test(pg.t));
const caseApi = await api('POST', `/api/admin/compliance/cases/${c6.id}/notes`, { note: 'via API' }, 'artist@example.test');
check('A3 an artist cannot read or write a case through the API', caseApi.s >= 400);
/* C · commercial sale invoices (HTTP) */
const lead = await api('POST', '/api/admin/commercial/leads', { business: 'AML Test Hotel', sector: 'hotel', contact_name: 'Pat Buyer', contact_email: 'pat@hotel.example.test', source: 'email', interest: 'purchase' });
const lid = lead.j.lead && lead.j.lead.id;
let inv = await api('POST', `/api/admin/commercial/leads/${lid}/documents`, { kind: 'invoice', number: 'INV-AML-1', status: 'draft', amount: '6000' });
check('C1 a EUR 6,000 sale invoice is recorded normally and enters the ledger', inv.s === 200 && await one("SELECT * FROM aml_ledger WHERE source = 'commercial_invoice' AND source_ref = 'invoice:INV-AML-1'"), inv.t.slice(0, 300));
inv = await api('POST', `/api/admin/commercial/leads/${lid}/documents`, { kind: 'invoice', number: 'INV-AML-2', status: 'draft', amount: '4000', vat: '920' });
const ic = await one("SELECT c.* FROM aml_cases c JOIN aml_ledger l ON l.case_id = c.id WHERE l.source_ref = 'invoice:INV-AML-2'");
check('C2 a second invoice to the same client taking the total (VAT included) to EUR 10,920 is refused and held as a case', inv.s === 409 && /Compliance Desk/.test(inv.j.error) && ic && ic.trigger === 'linked' && !(await one("SELECT * FROM commercial_documents WHERE number = 'INV-AML-2'")), inv.j);
await AML.updateCase(env, 'founder@plotnua.invalid', ic.id, { status: 'cleared', risk_rating: 'low', cdd_status: 'verified', reason: 'Business verified (test)' });
inv = await api('POST', `/api/admin/commercial/leads/${lid}/documents`, { kind: 'invoice', number: 'INV-AML-2', status: 'draft', amount: '4000', vat: '920' });
check('C3 once the case is cleared on the desk, the same invoice can be recorded', inv.s === 200 && await one("SELECT * FROM commercial_documents WHERE number = 'INV-AML-2'"), inv.j);
await S.mf.dispose();
const S2 = await start({ port: 8896, env: { COMPLIANCE_EMAILS: 'compliance-officer@plotnua.invalid' } });
const other = await S2.mf.dispatchFetch(S2.url + '/api/admin/compliance', { headers: { 'X-Studio': '1', 'Cf-Access-Jwt-Assertion': token(FOUNDER) } });
check('A4 when COMPLIANCE_EMAILS is set, an administrator not on it is refused (403)', other.status === 403, other.status);
await S2.mf.dispose();
check('A5 AML.isComplianceAdmin: founder only by default; artists never', AML.isComplianceAdmin({}, { role: 'founder', email: 'x@y' }) && !AML.isComplianceAdmin({}, { role: 'artist', email: 'x@y' })
  && !AML.isComplianceAdmin({ COMPLIANCE_EMAILS: 'a@b' }, { role: 'founder', email: 'x@y' }) && AML.isComplianceAdmin({ COMPLIANCE_EMAILS: 'a@b, X@Y' }, { role: 'founder', email: 'x@y' }));

console.log(`\nAML GATE · ${results.length} checks, ${results.filter(Boolean).length} passed, ${results.filter(x => !x).length} failed`);
process.exitCode = results.every(Boolean) ? 0 : 1;
} catch (err) { console.error(err); process.exitCode = 1; await S.mf.dispose().catch(() => {}); }
