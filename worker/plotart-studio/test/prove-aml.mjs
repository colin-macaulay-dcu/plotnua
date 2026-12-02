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

const S = await start({ port: 8895, env: { MAILER: 'capture', COMPLIANCE_NOTIFY_EMAIL: 'compliance@plotnua.invalid' } });
const { db } = S;
try {
await db.prepare('CREATE TABLE IF NOT EXISTS mail_capture (at TEXT, to_addr TEXT, reply_to TEXT, subject TEXT, body TEXT)').run();
const env = { DB: db, ENVIRONMENT: 'local', MAILER: 'capture', COMPLIANCE_NOTIFY_EMAIL: 'compliance@plotnua.invalid' };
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
await AML.gate(env, tx(600_000, buyer(7, { email: 'Jane.Doe+art@gmail.com' })));
e = await held(tx(600_000, buyer(70, { email: 'janedoe@googlemail.com' })));
check('L4 a different spelling of the same Gmail address (dots, +tag, googlemail) is the same buyer', e && e.code === 'aml_review');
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
check('S2 an offline (enquiry-led) sale recorded on the desk links with a later online purchase: EUR 7,200 + 3,000 held', sale.held === false && e && e.code === 'aml_review', sale);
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

/* N · notification and audit */
const mails = await q('SELECT * FROM mail_capture');
check('N1 the compliance administrator is notified of each new case, with no buyer details in the email', mails.length >= 5 && mails.every(m => /needs review/.test(m.subject) && !/@example\.test|Buyer \d/.test(m.body)), mails.length);
const ev = await q("SELECT action FROM aml_events WHERE case_id = ?", c4.id);
check('N2 each case has its audit history (opened, notified, transaction held)', ['case_opened', 'administrator_notified', 'transaction_held'].every(a => ev.some(x => x.action === a)), ev);
let upd = null; try { await db.prepare('UPDATE aml_events SET action = ? WHERE id = 1').bind('tampered').run(); } catch (x) { upd = x.message; }
let del = null; try { await db.prepare('DELETE FROM aml_events WHERE id = 1').run(); } catch (x) { del = x.message; }
check('N3 the audit history is append-only: UPDATE and DELETE are refused by the database', /append-only/.test(upd || '') && /append-only/.test(del || ''), { upd, del });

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
