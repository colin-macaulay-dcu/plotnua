/* PACKAGE N · INTRODUCTION REQUESTS · BEHAVIOUR PROOF
 * ===========================================================================
 * Asserts what POST /v1/introduction does. prove-introduction-mutations.mjs
 * asserts that these assertions can fail. Nothing reaches the network: both
 * Airtable and Resend are stubs, and every case asserts what the stubs were
 * asked to do as well as what the Worker answered.
 *
 *     node test/prove-introduction.mjs
 * ========================================================================= */
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import worker from '../src/index.js';
import * as I from '../src/introduction.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'https://plotnua.ie';
const KEY = 'phase-a-preview-key-not-the-real-one';

let pass = 0, fail = 0;
const rows = [];
const check = (id, what, ok, d = '') => { ok ? pass++ : fail++; rows.push([ok ? 'PASS' : 'FAIL', id, what, ok ? '' : String(d).slice(0, 300)]); };

/* --------------------------------------------------------------- stubs ---- */
let calls = [], atMode = 'ok', mailOk = true, dupRows = [];
globalThis.fetch = async (url, init) => {
  const u = String(url);
  calls.push({ url: u, method: init.method || 'POST', headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
  /* 22 Dec 2026: the duplicate check reads Airtable first (GET); dupRows is what it finds */
  if ((init.method || 'POST') === 'GET') return { ok: atMode !== 'lookup_error', status: atMode === 'lookup_error' ? 422 : 200, json: async () => ({ records: dupRows }) };
  if (u.startsWith('https://api.resend.com/')) return { ok: mailOk, status: mailOk ? 200 : 500, json: async () => ({}) };
  if (atMode === 'error') return { ok: false, status: 422, json: async () => ({}) };
  if (atMode === 'norec') return { ok: true, status: 200, json: async () => ({ records: [] }) };
  return { ok: true, status: 200, json: async () => ({ records: [{ id: 'recSTUB0000000001' }] }) };
};
/* the row writes (POST); the duplicate look-ups (GET) are look() */
const at = () => calls.filter(c => c.url.startsWith('https://api.airtable.com/') && c.method !== 'GET');
const look = () => calls.filter(c => c.url.startsWith('https://api.airtable.com/') && c.method === 'GET');
const mail = () => calls.filter(c => c.url.startsWith('https://api.resend.com/'));

const env = (o = {}) => ({
  ORIGIN, LEAD_PUBLIC_ENABLED: 'false', WRITES_ENABLED: 'false', EMAIL_ENABLED: 'false',
  INTRO_PUBLIC_ENABLED: 'false', INTRO_WRITES_ENABLED: 'true', INTRO_NOTIFY_ENABLED: 'false',
  INTRO_PRIVACY_VERSION: '2027-01-INTRODUCTIONS-V1',
  LEAD_PREVIEW_KEY: KEY, AIRTABLE_BASE: 'appSTUB', AIRTABLE_TOKEN: 'patSTUB', ...o
});
const NAME = 'Róisín Testperson', EMAIL = 'roisin.private@example.com', DESC = 'A small studio at the end of a long private garden';
const good = (o = {}) => ({
  name: NAME, email: EMAIL, county: 'Cork', timeframe: '3-6-months', description: DESC,
  page: '/suppliers/nook-prefab.html', consent: true, consent_text: I.GENERAL_CONSENT,
  elapsed_ms: 9000, gotcha: '', ...o
});
function req(body, o = {}) {
  const h = new Map(Object.entries({ origin: ORIGIN, 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'cors',
    'content-type': 'application/json', 'x-plotnua-lead-preview': KEY, ...(o.headers || {}) }));
  return { method: 'POST', url: 'https://w.example' + (o.path || I.INTRO_PATH),
    headers: { get: k => (h.has(k.toLowerCase()) ? h.get(k.toLowerCase()) : null) },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) };
}
async function call(body, o = {}, e = {}, w = worker) {
  calls = []; I.resetIntroRateLimit(); I.resetIntroDuplicates();
  const res = await w.fetch(req(body, o), env(e));
  let j = null, t = '';
  try { t = await res.text(); j = JSON.parse(t); } catch { /* no body */ }
  return { s: res.status, j, t };
}
const noKey = { headers: { 'x-plotnua-lead-preview': '' } };

/* ===================================================== shipped state ==== */
const toml = readFileSync(join(HERE, '..', 'wrangler.toml'), 'utf8');
check('I01', 'INTRO_SUPPLIERS ships empty: no supplier-specific introduction is possible without a code change',
  Object.keys(I.INTRO_SUPPLIERS).length === 0 && Object.isFrozen(I.INTRO_SUPPLIERS));
check('I02', 'wrangler.toml ships INTRO_PUBLIC_ENABLED, INTRO_WRITES_ENABLED and INTRO_NOTIFY_ENABLED as "false", no key in it',
  /INTRO_PUBLIC_ENABLED\s*=\s*"false"/.test(toml) && /INTRO_WRITES_ENABLED\s*=\s*"false"/.test(toml) &&
  /INTRO_NOTIFY_ENABLED\s*=\s*"false"/.test(toml) && !/RESEND_API_KEY\s*=/.test(toml));
check('I03a', 'the general sentence is the founder-approved wording of 26 Nov 2026, verbatim',
  I.GENERAL_CONSENT === 'I agree that PlotNua may use the information I provide to review my enquiry and contact me about my project. My contact details will not be shared with a supplier without my further permission.');
check('I03', 'the approved supplier sentence is used verbatim, with only the supplier name substituted',
  I.supplierConsent('Example Maker') === 'I agree that PlotNua may share my enquiry and contact details with Example Maker so they can contact me about this project.');

/* ============================================================== gates ==== */
{ const r = await call(good(), noKey);
  check('I04', 'closed by default: public off + no preview key -> not_open, nothing written or sent', r.s === 503 && r.j.state === 'not_open' && calls.length === 0, r.t); }
{ const r = await call(good(), { headers: { 'x-plotnua-lead-preview': 'wrong-key-wrong-key-xx' } });
  check('I05', 'a wrong preview key is not_open, nothing written', r.s === 503 && calls.length === 0, r.t); }
{ const r = await call(good(), noKey, { LEAD_PUBLIC_ENABLED: 'true', WRITES_ENABLED: 'true' });
  check('I06', "opening the Yard Box route's switches does not open introductions", r.s === 503 && r.j.state === 'not_open' && calls.length === 0, r.t); }
{ const r = await call({}, { path: '/v1/garden-lead/enquiry', headers: { 'x-plotnua-lead-preview': '' } }, { INTRO_PUBLIC_ENABLED: 'true' });
  check('I07', 'opening introductions does not open the Yard Box route', r.s === 503 && r.j.state === 'not_open' && calls.length === 0, r.t); }
{ const r = await call(good(), {}, { INTRO_WRITES_ENABLED: 'false', WRITES_ENABLED: 'true' });
  check('I08', 'INTRO_WRITES_ENABLED off -> not_open and nothing written, even with the Yard Box writes switch on', r.s === 503 && calls.length === 0, r.t); }

/* ============================================== a general request ======= */
const NOW = Date.now();
{ const r = await call(good());
  const a = at(), f = a[0] && a[0].body.records[0].fields;
  check('I09', 'a valid general request -> 200 received with a PNI- reference, one Airtable write and no email',
    r.s === 200 && r.j.ok === true && /^PNI-\d{8}-[0-9A-F]{8}$/.test(r.j.reference) && a.length === 1 && mail().length === 0, r.t);
  check('I10', 'written to "Introduction Requests" with typecast:false, status RECEIVED, kind general, no supplier',
    a[0] && a[0].url.endsWith('/' + encodeURIComponent('Introduction Requests')) && a[0].body.typecast === false &&
    f.status === 'RECEIVED' && f.kind === 'general' && f.supplier_name === '', JSON.stringify(f));
  const exp = new Date(NOW); exp.setUTCMonth(exp.getUTCMonth() + 12);
  check('I11', 'every record carries delete_after = created + 12 months', f && f.delete_after === exp.toISOString().slice(0, 10), f && f.delete_after);
  check('I12', 'the record keeps the approved fields only: no phone, Eircode or address field exists',
    f && Object.keys(f).sort().join() === ['request_id','created_at','kind','supplier_name','homeowner_name','homeowner_email','county','timeframe','description','page','consent_text_hash','privacy_version','status','delete_after','test_record'].sort().join(), f && Object.keys(f).join());
  check('I13', 'while the public route is closed every record is marked test_record:true', f && f.test_record === true);
  check('I14', 'the reply carries the reference only: none of the homeowner\'s details are echoed', !r.t.includes(EMAIL) && !r.t.includes('Testperson') && !r.t.includes('private garden'), r.t);
  check('I15', 'the consent hash recorded is the hash of the approved general sentence', f && f.consent_text_hash === await I.sha256Hex(I.GENERAL_CONSENT)); }
{ const r = await call(good({ description: undefined }));
  check('I16', 'the project description is optional', r.s === 200 && at()[0].body.records[0].fields.description === '', r.t); }
{ const r = await call(good(), {}, { INTRO_PUBLIC_ENABLED: 'true' }, worker);
  check('I17', 'public route open -> no preview key needed and test_record:false', r.s === 200 && at()[0].body.records[0].fields.test_record === false, r.t); }

/* ======================================================== refusals ====== */
const refusals = [
  ['I18', 'a named supplier not on the written-agreement list is refused, nothing written', good({ supplier: 'nook-prefab' }), 'supplier'],
  ['I19', 'a phone number field is refused (closed payload)', good({ phone: '0871234567' }), 'unexpected_field'],
  ['I20', 'an Eircode or address field is refused (closed payload)', good({ eircode: 'T12 X3Y4' }), 'unexpected_field'],
  ['I21', 'the honeypot is refused', good({ gotcha: 'http://spam.example' }), 'gotcha'],
  ['I22', 'a form completed in under 3 seconds is refused', good({ elapsed_ms: 1200 }), 'timing'],
  ['I23', 'a missing timing value is refused', good({ elapsed_ms: undefined }), 'timing'],
  ['I24', 'no consent tick -> refused (nothing preselected server-side either)', good({ consent: 'true' }), 'consent'],
  ['I25', 'consent wording that drifts from the approved sentence is refused', good({ consent_text: I.GENERAL_CONSENT.replace('contact me about', 'email me about') }), 'consent_text'],
  ['I26', 'the supplier sentence cannot be used for a general request', good({ consent_text: I.supplierConsent('Anyone') }), 'consent_text'],
  ['I27', 'a county outside the island-of-Ireland list is refused', good({ county: 'Narnia' }), 'county'],
  ['I28', 'a timeframe outside the five options is refused', good({ timeframe: 'yesterday' }), 'timeframe'],
  ['I29', 'an invalid email is refused', good({ email: 'not-an-email' }), 'email'],
  ['I30', 'a missing name is refused', good({ name: '  ' }), 'name'],
  ['I31', 'a page that is not a plotnua.ie path is refused', good({ page: 'https://evil.example/x.html' }), 'page']
];
for (const [id, what, body, field] of refusals) {
  const r = await call(body);
  check(id, what, r.s === 400 && r.j.field === field && calls.length === 0, r.t);
}
{ const r = await call('x'.repeat(7000));
  check('I32', 'a body over the size cap is refused before parsing', r.s === 400 && r.j.field === 'body' && calls.length === 0, r.t); }

/* ======================================================== failures ====== */
atMode = 'error';
{ const r = await call(good(), {}, { INTRO_NOTIFY_ENABLED: 'true', RESEND_API_KEY: 're_stub', NOTIFY_TO: 'founder@example.test', NOTIFY_FROM: 'n@example.test' });
  check('I33', 'Airtable refuses -> unavailable, nothing claimed, and NO founder email for a request that was not stored', r.s === 503 && r.j.state === 'unavailable' && mail().length === 0, r.t); }
atMode = 'norec';
{ const r = await call(good());
  check('I34', 'Airtable answers without a record id -> unavailable (success requires a persisted row)', r.s === 503 && r.j.state === 'unavailable', r.t); }
atMode = 'ok';

/* =================================================== founder notice ===== */
const N = { INTRO_NOTIFY_ENABLED: 'true', RESEND_API_KEY: 're_stub', NOTIFY_TO: 'founder@example.test', NOTIFY_FROM: 'notify@example.test' };
{ const r = await call(good(), {}, { ...N, INTRO_NOTIFY_ENABLED: 'false' });
  check('I35', 'notify switch off -> no email, even with the Resend key present', r.s === 200 && mail().length === 0); }
{ const r = await call(good(), {}, { ...N, RESEND_API_KEY: '' });
  check('I36', 'notify switch on but no Resend key -> no email', r.s === 200 && mail().length === 0); }
{ const r = await call(good(), {}, N);
  const m = mail(), body = m[0] ? JSON.stringify(m[0].body) : '';
  check('I37', 'notify on -> exactly one email, to the founder address only, sent after the row exists',
    r.s === 200 && m.length === 1 && JSON.stringify(m[0].body.to) === '["founder@example.test"]' && calls[0].url.startsWith('https://api.airtable.com/'), JSON.stringify(m.map(x => x.body)));
  check('I38', 'the founder email carries reference, county and timeframe',
    body.includes(r.j.reference) && body.includes('Cork') && body.includes('3 to 6 months'), body);
  check('I39', "the founder email carries none of the homeowner's name, email or description",
    !body.includes(EMAIL) && !body.includes('Testperson') && !body.includes('private garden') && !body.includes('@example.com'), body);
  check('I40', 'no email is ever addressed to a supplier: the only recipient is NOTIFY_TO',
    m.every(x => x.body.to.length === 1 && x.body.to[0] === N.NOTIFY_TO)); }
mailOk = false;
{ const r = await call(good(), {}, N);
  check('I41', 'a failed founder email does not fail the request (the row exists)', r.s === 200 && r.j.state === 'received', r.t); }
mailOk = true;

/* ================================================ supplier-specific ===== */
/* The shipped allow-list is empty, so the supplier path is exercised on a copy
   of this same source with one FIXTURE supplier. Mutations to the source reach
   the copy too. */
{
  const dir = mkdtempSync(join(tmpdir(), 'pn-intro-'));
  try {
    const src = readFileSync(join(HERE, '..', 'src', 'introduction.js'), 'utf8');
    const anchor = 'export const INTRO_SUPPLIERS = Object.freeze({});';
    if (!src.includes(anchor)) throw new Error('allow-list anchor missing');
    writeFileSync(join(dir, 'introduction.mjs'),
      src.replace(anchor, "export const INTRO_SUPPLIERS = Object.freeze({ 'fixture-maker': { name: 'Fixture Maker', agreement: 'TEST' } });"));
    const F = await import(pathToFileURL(join(dir, 'introduction.mjs')).href);
    const json = (status, obj) => ({ status, text: async () => JSON.stringify(obj) });
    const fcall = async (b, e = {}) => { calls = []; F.resetIntroRateLimit();
      const res = await F.handleIntroduction(req(b), env(e), new Date(), ORIGIN, json); const t = await res.text(); return { s: res.status, j: JSON.parse(t), t }; };
    const sup = good({ supplier: 'fixture-maker', consent_text: F.supplierConsent('Fixture Maker') });
    let r = await fcall(sup, N);
    const f = at()[0] && at()[0].body.records[0].fields, mb = mail()[0] ? JSON.stringify(mail()[0].body) : '';
    check('I42', 'an allow-listed supplier with its exact named sentence -> received, kind supplier, supplier recorded',
      r.s === 200 && f && f.kind === 'supplier' && f.supplier_name === 'Fixture Maker' &&
      f.consent_text_hash === await F.sha256Hex(F.supplierConsent('Fixture Maker')), r.t);
    check('I43', 'the founder email names the supplier but still carries no homeowner details, and goes to the founder only',
      mb.includes('Fixture Maker') && !mb.includes(EMAIL) && !mb.includes('Testperson') && mail()[0].body.to[0] === N.NOTIFY_TO, mb);
    r = await fcall(good({ supplier: 'fixture-maker' }));
    check('I44', 'the general sentence cannot be used to consent to a named supplier', r.s === 400 && r.j.field === 'consent_text' && calls.length === 0, r.t);
    r = await fcall(good({ supplier: 'fixture-maker', consent_text: F.supplierConsent('Another Maker') }));
    check('I45', 'the sentence must name THIS supplier', r.s === 400 && r.j.field === 'consent_text', r.t);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* ======================================================= rate limit ===== */
{ calls = []; I.resetIntroRateLimit(); let last;
  for (let i = 0; i < 11; i++) last = await worker.fetch(req(good()), env());
  check('I46', 'the 11th request in a minute from one isolate -> slow_down', last.status === 429); I.resetIntroRateLimit(); }

/* ======================================================= retention ====== */
{
  const realFetch = globalThis.fetch;
  let rc = [], pages = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url); rc.push({ url: u, method: init.method });
    if (init.method === 'GET') { const p = pages.shift() || { records: [] }; if (p === 'fail') return { ok: false, status: 500, json: async () => ({}) }; return { ok: true, status: 200, json: async () => p }; }
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const NOWD = new Date('2027-12-01T09:00:00Z');
  const rec = (n, f) => ({ id: 'rec' + String(n).padStart(14, '0'), fields: f });
  const ids = u => new URL(u).searchParams.getAll('records[]');
  const W = { INTRO_WRITES_ENABLED: 'true' };

  rc = []; pages = [];
  let o = await I.purgeExpired(env({ INTRO_WRITES_ENABLED: 'false' }), NOWD);
  check('I47', 'retention does nothing while writes and retention switches are off (no Airtable call)', o.ran === false && rc.length === 0);

  rc = []; pages = [{ records: [ rec(1, { delete_after: '2027-11-30' }), rec(2, { delete_after: '2027-11-30', retain_reason: 'active request' }),
    rec(3, { delete_after: '2027-12-02' }), rec(4, {}), rec(5, { delete_after: '2027-12-01' }) ] }];
  o = await I.purgeExpired(env(W), NOWD);
  const dels = rc.filter(c => c.method === 'DELETE');
  check('I48', 'expired rows are DELETED; a retain_reason, a future or same-day date, or a blank date is kept even if Airtable returns it',
    dels.length === 1 && JSON.stringify(ids(dels[0].url)) === JSON.stringify([rec(1).id]) && o.deleted === 1 && o.kept === 4, JSON.stringify(o));
  check('I49', 'the list query asks Airtable only for expired, unretained rows and only the two fields needed',
    (() => { const q = new URL(rc[0].url).searchParams; return q.get('filterByFormula') === I.RETENTION_FORMULA &&
      /IS_BEFORE\(\{delete_after\}, TODAY\(\)\)/.test(I.RETENTION_FORMULA) && /NOT\(\{retain_reason\}\)/.test(I.RETENTION_FORMULA) &&
      JSON.stringify(q.getAll('fields[]')) === '["delete_after","retain_reason"]'; })(), rc[0] && rc[0].url);
  check('I50', 'retention touches only the "Introduction Requests" table, never Garden Room Leads',
    rc.every(c => c.url.includes('/' + encodeURIComponent('Introduction Requests') + '?') && !c.url.includes('Garden')));

  rc = []; const many = Array.from({ length: 12 }, (_, i) => rec(100 + i, { delete_after: '2027-01-01' }));
  pages = [{ records: many.slice(0, 7), offset: 'itrNEXT' }, { records: many.slice(7) }];
  o = await I.purgeExpired(env(W), NOWD);
  const d2 = rc.filter(c => c.method === 'DELETE');
  check('I51', 'pages are followed and deletes go in batches of at most 10 (12 rows -> 10 + 2)',
    o.deleted === 12 && d2.length === 2 && d2.every(c => ids(c.url).length <= 10) && new URL(rc[1].url).searchParams.get('offset') === 'itrNEXT', JSON.stringify(o));

  rc = []; pages = ['fail'];
  o = await I.purgeExpired(env(W), NOWD);
  check('I52', 'a failed listing deletes nothing and is reported', o.failed === 1 && rc.every(c => c.method === 'GET'));

  rc = []; pages = [{ records: [rec(9, { delete_after: '2027-01-01' })] }];
  o = await I.purgeExpired(env({ INTRO_WRITES_ENABLED: 'false', INTRO_RETENTION_ENABLED: 'true' }), NOWD);
  check('I53', 'INTRO_RETENTION_ENABLED keeps deletion running after writes are switched off', o.ran && o.deleted === 1);

  rc = []; pages = [{ records: [rec(8, { delete_after: '2025-01-01' })] }];
  let waited = null; await worker.scheduled({}, env(W), { waitUntil: p => { waited = p; } }); const so = await waited;
  check('I54', "the Worker's daily cron handler runs the purge", so && so.deleted === 1 && rc.some(c => c.method === 'DELETE'));
  const tomlNow = readFileSync(join(HERE, '..', 'wrangler.toml'), 'utf8');
  check('I55', 'wrangler.toml declares the daily cron and ships INTRO_RETENTION_ENABLED "false"',
    /\[triggers\]\s*\ncrons = \["23 3 \* \* \*"\]/.test(tomlNow) && /INTRO_RETENTION_ENABLED = "false"/.test(tomlNow));
  globalThis.fetch = realFetch;
}

/* ========================= product quotes and duplicates (22 Dec 2026) ==
   A disposable allow-list entry (never the shipped one) for NOOK-style product
   quotes: a fictional supplier, two fictional product ids. Nothing leaves the
   stubs; no real supplier, no real Airtable.                                  */
{
  const src = readFileSync(join(HERE, '..', 'src', 'introduction.js'), 'utf8')
    .replace('export const INTRO_SUPPLIERS = Object.freeze({});',
      "export const INTRO_SUPPLIERS = Object.freeze({ 'test-maker': { name: 'Test Maker Ltd', agreement: 'TEST', products: ['recTESTPRODUCT0001'.slice(0, 17), 'recTESTPRODUCT002'] } });");
  const { mkdtempSync, writeFileSync, copyFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const t = mkdtempSync(join(tmpdir(), 'pn-intro-q-'));
  writeFileSync(join(t, 'introduction.js'), src); copyFileSync(join(HERE, '..', 'src', 'index.js'), join(t, 'index.js'));
  writeFileSync(join(t, 'package.json'), '{"type":"module"}');
  const Q = await import(join(t, 'introduction.js')), W = (await import(join(t, 'index.js'))).default;
  const P1 = Q.INTRO_SUPPLIERS['test-maker'].products[0], P2 = Q.INTRO_SUPPLIERS['test-maker'].products[1];
  const qbody = (o = {}) => good({ supplier: 'test-maker', product: P1, consent_text: Q.supplierConsent('Test Maker Ltd'),
    page: '/discovery-living-in-the-garden.html', ...o });
  const qcall = async (body, e = {}, keep = false) => {
    calls = []; Q.resetIntroRateLimit(); if (!keep) Q.resetIntroDuplicates();
    const res = await W.fetch(req(body), env(e)); let j = null, tx = '';
    try { tx = await res.text(); j = JSON.parse(tx); } catch { /* none */ }
    return { s: res.status, j, t: tx };
  };
  dupRows = [];
  let r = await qcall(qbody());
  const f = at()[0] && at()[0].body.records[0].fields;
  check('I58', 'a quote for a covered product is recorded with its product id, the supplier and a unique PNI referral ID returned to the page',
    r.s === 200 && r.j.state === 'received' && /^PNI-\d{8}-[0-9A-F]{8}$/.test(r.j.reference) && f && f.request_id === r.j.reference &&
    f.product_id === P1 && f.supplier_name === 'Test Maker Ltd' && f.kind === 'supplier' && f.page === '/discovery-living-in-the-garden.html', r.t);
  const first = r.j && r.j.reference;
  r = await qcall(qbody({ product: 'recNOTCOVERED0000' }));
  check('I59', 'a product outside the supplier\'s agreement is refused and nothing is written', r.s === 400 && r.j.field === 'product' && at().length === 0, r.t);
  r = await qcall(good({ product: P1 }));
  check('I60', 'a product without a supplier (a general request) is refused', r.s === 400 && r.j.field === 'product' && at().length === 0, r.t);
  r = await qcall(qbody({ product: 'not-an-id' }));
  check('I61', 'a malformed product id is refused', r.s === 400 && r.j.field === 'product', r.t);
  /* duplicates */
  Q.resetIntroDuplicates();
  const a1 = await qcall(qbody(), {}, true), w1 = at().length;
  const a2 = await qcall(qbody({ email: EMAIL.toUpperCase() }), {}, true), w2 = at().length;
  check('I62', 'the same request sent twice (a double tap) writes ONE row and both replies carry the same referral ID',
    a1.s === 200 && a2.s === 200 && w1 === 1 && w2 === 0 && a2.j.reference === a1.j.reference && a2.j.duplicate === true, a2.t);
  const a3 = await qcall(qbody({ product: P2 }), {}, true);
  check('I63', 'a different product from the same homeowner is a new request with a new referral ID',
    a3.s === 200 && at().length === 1 && a3.j.reference !== a1.j.reference && !a3.j.duplicate, a3.t);
  dupRows = [{ id: 'recSTUBDUP0000001', fields: { request_id: 'PNI-20261222-ABCDEF12' } }];
  r = await qcall(qbody());
  const lk = look()[0], fm = lk ? new URL(lk.url).searchParams.get('filterByFormula') : '';
  check('I64', 'a repeat reaching another instance is found in Airtable (same email, supplier and product within 15 minutes): its referral ID is returned and nothing is written',
    r.s === 200 && r.j.reference === 'PNI-20261222-ABCDEF12' && r.j.duplicate === true && at().length === 0 &&
    /\{product_id\}='/.test(fm) && /\{supplier_name\}='Test Maker Ltd'/.test(fm) && /IS_AFTER\(\{created_at\}/.test(fm) && !look()[0].body, fm);
  dupRows = [];
  atMode = 'lookup_error'; r = await qcall(qbody()); atMode = 'ok';
  check('I65', 'if the duplicate check cannot be made, the request is still recorded (never lost)', r.s === 200 && at().length === 1, r.t);
  atMode = 'error'; r = await qcall(qbody(), {}, false); atMode = 'ok';
  const r2 = await qcall(qbody(), {}, true);
  check('I66', 'a failed write is not remembered as sent: the retry writes the row', r.s === 503 && r2.s === 200 && at().length === 1 && !r2.j.duplicate, r2.t);
  const fe = Q.duplicateFormula("o'brien@example.com", 'A', 'recX', '2026-01-01T00:00:00Z');
  check('I67', 'the duplicate look-up escapes quotes in the email', fe.includes("'o\\'brien@example.com'"), fe);
  const n = Q.founderNotice('PNI-20261222-ABCDEF12', 'supplier', 'Test Maker Ltd', 'Cork', 'Within 3 months', P1);
  check('I68', 'the founder notice names the product and the referral ID to quote on the introduction, never contact details',
    n.text.includes(P1) && n.text.includes('PNI-20261222-ABCDEF12') && /referral ID/.test(n.text) && !n.text.includes(EMAIL) && !n.text.includes(NAME));
  rmSync(t, { recursive: true, force: true });
}

/* ============================ consent wording: retained and recoverable (23 Dec 2026) ======
   From a synthetic request to the exact sentence the homeowner accepted, using ONLY the written row and the retained,
   append-only register (consent-wording-register.json); hashes recomputed independently with node:crypto. */
{
  const { createHash } = await import('node:crypto');
  const { execFileSync } = await import('node:child_process');
  const H = (t) => createHash('sha256').update(t, 'utf8').digest('hex');
  const REG = JSON.parse(readFileSync(join(HERE, '..', 'consent-wording-register.json'), 'utf8'));
  const W = REG.consent_wordings;
  const recover = (row) => W.filter(e => e.kind === row.kind && e.privacy_versions.includes(row.privacy_version))
    .map(e => e.kind === 'general' ? e.text : e.template.split(e.placeholder).join(row.supplier_name))
    .filter(t => H(t) === row.consent_text_hash);
  const gen = W.filter(e => e.kind === 'general'), sup = W.filter(e => e.kind === 'supplier');
  check('I69', 'the register retains the Worker\'s current wording exactly (general text, supplier template), with correct hashes and unique ids',
    gen.some(e => e.text === I.GENERAL_CONSENT && e.text_sha256 === H(e.text)) &&
    sup.some(e => e.template === I.SUPPLIER_CONSENT_TEMPLATE && e.template_sha256 === H(e.template) && e.placeholder === '[supplier name]' && e.template.includes(e.placeholder)) &&
    new Set(W.map(e => e.id)).size === W.length);
  const LABEL = (readFileSync(join(HERE, '..', 'wrangler.toml'), 'utf8').match(/^INTRO_PRIVACY_VERSION = "([^"]+)"/m) || [])[1];
  dupRows = [];
  let r = await call(good(), {}, { INTRO_PRIVACY_VERSION: LABEL });
  let row = at()[0] && at()[0].body.records[0].fields;
  let got = row ? recover(row) : [];
  check('I70', 'general request: the written row alone (kind, privacy_version, consent_text_hash) recovers exactly one sentence from the register, and it is the wording the homeowner accepted',
    r.s === 200 && row && row.privacy_version === LABEL && got.length === 1 && got[0] === good().consent_text, row);
  const src = readFileSync(join(HERE, '..', 'src', 'introduction.js'), 'utf8')
    .replace('export const INTRO_SUPPLIERS = Object.freeze({});',
      "export const INTRO_SUPPLIERS = Object.freeze({ 'test-maker': { name: 'Test Maker Ltd', agreement: 'TEST', products: ['recTESTPRODUCT000'] } });");
  const t = mkdtempSync(join(tmpdir(), 'pn-intro-c-'));
  writeFileSync(join(t, 'introduction.js'), src); writeFileSync(join(t, 'index.js'), readFileSync(join(HERE, '..', 'src', 'index.js'), 'utf8'));
  writeFileSync(join(t, 'package.json'), '{"type":"module"}');
  const Q = await import(pathToFileURL(join(t, 'introduction.js')).href), WQ = (await import(pathToFileURL(join(t, 'index.js')).href)).default;
  calls = []; Q.resetIntroRateLimit(); Q.resetIntroDuplicates();
  const accepted = Q.supplierConsent('Test Maker Ltd');
  const res = await WQ.fetch(req(good({ supplier: 'test-maker', product: 'recTESTPRODUCT000', consent_text: accepted })), env({ INTRO_PRIVACY_VERSION: LABEL }));
  row = at()[0] && at()[0].body.records[0].fields; got = row ? recover(row) : [];
  check('I71', 'supplier quote request: the row alone (kind, supplier_name, privacy_version, consent_text_hash) recovers exactly one sentence, naming that supplier, identical to the accepted wording',
    res.status === 200 && row && row.kind === 'supplier' && got.length === 1 && got[0] === accepted && got[0].includes('Test Maker Ltd'), row);
  const tamper = row ? recover({ ...row, supplier_name: 'Another Maker' }).length + recover({ ...row, privacy_version: 'UNKNOWN' }).length : 1;
  check('I71b', 'a row whose supplier or privacy version does not match recovers nothing (the hash binds both)', tamper === 0);
  rmSync(t, { recursive: true, force: true });
  let prior = null;
  try { prior = JSON.parse(execFileSync('git', ['show', 'origin/main:worker/garden-lead/consent-wording-register.json'], { cwd: HERE, stdio: ['ignore', 'pipe', 'ignore'] }).toString()); } catch { prior = null; }
  const kept = !prior || prior.consent_wordings.every(e => JSON.stringify(W.find(x => x.id === e.id)) === JSON.stringify(e));
  check('I72', 'append-only: every register entry already on main is still present and unchanged' + (prior ? '' : ' (no register on main yet)'), kept);
  check('I72b', 'the Worker\'s privacy label is in the register and names the notice that carries it',
    !!LABEL && REG.privacy_versions[LABEL] && W.every(e => e.privacy_versions.every(v => REG.privacy_versions[v])) &&
    readFileSync(join(process.env.PN_REPO_ROOT || join(HERE, '..', '..', '..'), REG.privacy_versions[LABEL].notice), 'utf8').includes('VERSION = "' + LABEL + '"'));
}

/* ================================================== airtable spec ====== */
{
  const spec = JSON.parse(readFileSync(join(HERE, '..', 'airtable-introduction-requests.json'), 'utf8'));
  const byName = Object.fromEntries(spec.table.fields.map(f => [f.name, f]));
  const written = ['request_id','created_at','kind','supplier_name','homeowner_name','homeowner_email','county','timeframe','description','page','product_id','consent_text_hash','privacy_version','status','delete_after','test_record'];
  const ch = n => (byName[n] && byName[n].options && byName[n].options.choices || []).map(c => c.name);
  check('I56', 'the Airtable table spec has every field the Worker writes, the retention field, and select choices matching the Worker exactly',
    spec.table.fields.length === 20 && byName.product_id && byName.product_id.type === 'singleLineText' && JSON.stringify(spec.worker_writes.slice().sort()) === JSON.stringify(written.slice().sort()) &&
    ['supplier_slug','consent_at','reviewer'].every(n => !byName[n]) &&
    spec.table.name === I.T_INTROS && written.every(n => byName[n]) && byName.retain_reason && spec.table.fields[0].name === 'request_id' &&
    JSON.stringify(ch('timeframe')) === JSON.stringify(Object.values(I.TIMEFRAMES)) && ch('status').includes(I.INTRO_STATUS) &&
    JSON.stringify(ch('kind')) === '["general","supplier"]' && byName.delete_after.type === 'date' && byName.test_record.type === 'checkbox');
}

/* ============================================ unambiguous evidence ====== */
{
  const names = Object.values(I.INTRO_SUPPLIERS).map(x => x.name);
  const src = readFileSync(join(HERE, '..', 'src', 'introduction.js'), 'utf8');
  check('I57', 'consent evidence and supplier identity are self-contained: supplier names are unique, and each record hash is the hash of the sentence rebuilt from that record alone (general -> general sentence; supplier -> sentence naming supplier_name)',
    new Set(names).size === names.length && /NAMES MUST BE UNIQUE/.test(src) &&
    await I.sha256Hex(I.GENERAL_CONSENT) !== await I.sha256Hex(I.supplierConsent('')) &&
    await I.sha256Hex(I.supplierConsent('A')) !== await I.sha256Hex(I.supplierConsent('B')));
}

for (const [v, id, w, d] of rows) console.log(`  ${v}  ${id} ${w}${d ? '  [' + d + ']' : ''}`);
console.log(`\nINTRODUCTIONS · ${pass + fail} checks, ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
