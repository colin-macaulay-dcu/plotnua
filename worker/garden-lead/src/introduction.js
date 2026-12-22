/* PlotNua — INTRODUCTION REQUESTS  (PACKAGE N · SHIPS CLOSED)
 * ===========================================================================
 * POST /v1/introduction records a homeowner's request for an introduction and
 * (optionally) tells the founder that one has arrived. Nothing else.
 *
 * FOUNDER-APPROVED PRINCIPLES THIS FILE ENFORCES
 *   - Free to homeowners, no obligation. The Worker takes no payment field.
 *   - Supplier-specific requests are accepted ONLY for a supplier on
 *     INTRO_SUPPLIERS, and a supplier is added there only after a WRITTEN
 *     agreement to receive introductions exists. The list ships EMPTY, so
 *     today every request is a GENERAL request.
 *   - A general request gives PlotNua permission to review and reply. It is
 *     NOT permission to share with a supplier; that needs separate, later
 *     consent, recorded outside this Worker.
 *   - No automatic supplier forwarding. There is no supplier address in this
 *     file. The one email this file can send goes to the founder, and carries
 *     the reference, supplier, county and timeframe only — never the
 *     homeowner's name, email or words.
 *   - Status ceiling: RECEIVED. Every later status is a human act.
 *   - Retention: every record carries delete_after = created + 12 months.
 *
 * FOUR INDEPENDENT SWITCHES, ALL SHIPPING 'false' / ABSENT
 *   INTRO_PUBLIC_ENABLED   public route. Off -> only the preview secret gets in.
 *   INTRO_WRITES_ENABLED   off -> nothing is written (plus token and base).
 *   INTRO_NOTIFY_ENABLED   off -> no email (plus RESEND_API_KEY, NOTIFY_TO,
 *                          NOTIFY_FROM).
 *   INTRO_SUPPLIERS        empty -> no supplier-specific request is possible.
 *
 * The Yard Box Phase A route in index.js is untouched and keeps its own
 * switches; opening one route never opens the other.
 * ========================================================================= */

export const INTRO_PATH = '/v1/introduction';
export const T_INTROS = 'Introduction Requests';
export const INTRO_STATUS = 'RECEIVED';
export const RETENTION_MONTHS = 12;
export const MIN_FILL_MS = 3000;          /* a form completed faster is a bot */

const MAX_BODY_BYTES = 6 * 1024;
const MAX_NAME = 80, MAX_EMAIL = 120, MAX_DESC = 1000;

/* -------------------------------------------------------------- wording --
   The exact sentences the page renders. Hashed and compared: a page whose
   wording drifts is refused rather than recording consent to unapproved text. */
export const SUPPLIER_CONSENT_TEMPLATE =
  'I agree that PlotNua may share my enquiry and contact details with [supplier name] so they can contact me about this project.';
export const GENERAL_CONSENT =
  'I agree that PlotNua may use the information I provide to review my enquiry and contact me about my project. My contact details will not be shared with a supplier without my further permission.';
export const supplierConsent = (name) => SUPPLIER_CONSENT_TEMPLATE.replace('[supplier name]', name);

/* -------------------------------------------------------- the allow-list --
   EMPTY BY DESIGN. Adding an entry is the act that lets a homeowner ask for
   their details to go to that supplier. It requires: a written agreement with
   the supplier to receive introductions, founder authorisation, and the same
   supplier added to atlas-tools/release/plotnua-introductions.json.
   Shape: 'supplier-slug': { name: 'Trading Name', agreement: 'ref/date',
                             products: ['recAtlasProductId', ...] }
   products (optional, 22 Dec 2026): the Atlas product ids the written agreement
   covers, for "Get a quote through PlotNua" on a product view. A request naming
   a product is accepted only for a listed supplier whose products include it.
   NAMES MUST BE UNIQUE (proved by I57): a record identifies its supplier by
   supplier_name alone, and its consent_text_hash must equal
   sha256(supplierConsent(supplier_name)), so the record proves on its own which
   supplier the homeowner agreed to. created_at is also the moment of consent. */
export const INTRO_SUPPLIERS = Object.freeze({});

export const TIMEFRAMES = Object.freeze({
  'within-3-months': 'Within 3 months',
  '3-6-months': '3 to 6 months',
  '6-12-months': '6 to 12 months',
  'over-12-months': 'More than 12 months',
  'not-sure': 'Not sure yet'
});

/* The island of Ireland, as the page's select lists them. */
export const COUNTIES = Object.freeze([
  'Antrim', 'Armagh', 'Carlow', 'Cavan', 'Clare', 'Cork', 'Derry', 'Donegal',
  'Down', 'Dublin', 'Fermanagh', 'Galway', 'Kerry', 'Kildare', 'Kilkenny',
  'Laois', 'Leitrim', 'Limerick', 'Longford', 'Louth', 'Mayo', 'Meath',
  'Monaghan', 'Offaly', 'Roscommon', 'Sligo', 'Tipperary', 'Tyrone',
  'Waterford', 'Westmeath', 'Wexford', 'Wicklow'
]);

const PAGE_RE = /^\/[a-z0-9][a-z0-9\-\/]{0,100}\.html$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;
const PRODUCT_RE = /^rec[A-Za-z0-9]{14}$/;   /* an Atlas product record id */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ------------------------------------------------------------- helpers --- */
const enc = new TextEncoder();
export async function sha256Hex(s) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(String(s)));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function sameString(a, b) {
  const A = String(a), B = String(b);
  if (A.length !== B.length) return false;
  let diff = 0;
  for (let i = 0; i < A.length; i++) diff |= A.charCodeAt(i) ^ B.charCodeAt(i);
  return diff === 0;
}
function cleanText(v, max) {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  if (!t) return null;
  return t.length > max ? t.slice(0, max) : t;
}
function cleanDesc(v) {
  if (v === undefined || v === null || v === '') return '';
  if (typeof v !== 'string') return null;
  const t = v.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
  return t.length > MAX_DESC ? t.slice(0, MAX_DESC) : t;
}
const utcStamp = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

export function deleteAfter(now) {
  const d = new Date(now.getTime());
  d.setUTCMonth(d.getUTCMonth() + RETENTION_MONTHS);
  return d.toISOString().slice(0, 10);
}

export function mintIntroId(now) {
  const d = utcStamp(now).slice(0, 10).replace(/-/g, '');
  const r = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  return 'PNI-' + d + '-' + r;
}

/* --------------------------------------------------------------- gates ---- */
export function introOpen(env, request) {
  if (env.INTRO_PUBLIC_ENABLED === 'true') return true;
  const key = env.LEAD_PREVIEW_KEY;
  if (typeof key !== 'string' || key.length < 16) return false;
  return sameString(key, request.headers.get('x-plotnua-lead-preview') || '');
}
export function introWritesEnabled(env) {
  return env.INTRO_WRITES_ENABLED === 'true' && !!env.AIRTABLE_TOKEN && !!env.AIRTABLE_BASE;
}
export function notifyEnabled(env) {
  return env.INTRO_NOTIFY_ENABLED === 'true' && !!env.RESEND_API_KEY &&
         !!env.NOTIFY_TO && !!env.NOTIFY_FROM;
}

const hits = new Map();

/* ------------------------------------------------- duplicate submissions ---
   A second submission of the same request (same email, same supplier, same
   product) within DUP_WINDOW_MS returns the FIRST request's reference and writes
   nothing. Checked twice: in this isolate's memory (catches a double tap whose
   first row is still being written) and in Airtable (catches a repeat that
   reaches another isolate). If the Airtable check cannot be made, the request is
   recorded: losing a homeowner's request is worse than a duplicate row the
   founder can see. The page also sends only once (single-flight).            */
export const DUP_WINDOW_MS = 15 * 60_000;
const recent = new Map();
export const resetIntroDuplicates = () => recent.clear();
const dupKey = (email, supplierName, product) => sha256Hex([email.toLowerCase(), supplierName, product].join('\u0000'));
const af = (v) => "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
export function duplicateFormula(email, supplierName, product, sinceIso) {
  return 'AND(LOWER({homeowner_email})=' + af(email.toLowerCase()) + ',{supplier_name}=' + af(supplierName) +
    ',{product_id}=' + af(product) + ',IS_AFTER({created_at},DATETIME_PARSE(' + af(sinceIso) + ')))';
}
async function findDuplicate(env, email, supplierName, product, now) {
  const since = utcStamp(new Date(now.getTime() - DUP_WINDOW_MS));
  try {
    const q = new URLSearchParams({ filterByFormula: duplicateFormula(email, supplierName, product, since), pageSize: '1' });
    q.append('fields[]', 'request_id');
    const r = await fetch('https://api.airtable.com/v0/' + env.AIRTABLE_BASE + '/' + encodeURIComponent(T_INTROS) + '?' + q, {
      method: 'GET', headers: { authorization: 'Bearer ' + env.AIRTABLE_TOKEN } });
    if (!r.ok) return null;
    const j = await r.json();
    const f = j && j.records && j.records[0] && j.records[0].fields;
    return f && typeof f.request_id === 'string' && /^PNI-\d{8}-[0-9A-F]{8}$/.test(f.request_id) ? f.request_id : null;
  } catch { return null; }
}
function tooMany(now) {
  const rec = hits.get('intro');
  if (!rec || now - rec.t > 60_000) { hits.set('intro', { t: now, n: 1 }); return false; }
  rec.n += 1;
  return rec.n > 10;
}
export const resetIntroRateLimit = () => hits.clear();

/* ----------------------------------------------------- founder notice ---- */
/* MINIMAL BY CONSTRUCTION: built only from the reference, the kind, the
   supplier name, the county and the timeframe label. The homeowner's name,
   email and description are not parameters of this function. */
export function founderNotice(ref, kind, supplierName, county, timeframeLabel, product) {
  const who = kind === 'supplier' ? supplierName : 'General (no supplier named)';
  return {
    subject: 'PlotNua introduction request ' + ref,
    text: [
      'A new introduction request has been recorded.',
      '',
      'Reference: ' + ref,
      'Supplier:  ' + who,
      'County:    ' + county,
      'Timeframe: ' + timeframeLabel,
      ...(product ? ['Product:   ' + product, '', 'Quote the reference on the introduction to the supplier: it is the',
                     'referral ID used to reconcile a completed sale.'] : []),
      '',
      'Contact details are not included in this email. Review the request in the',
      'Airtable table "' + T_INTROS + '". Nothing has been sent to any supplier.'
    ].join('\n')
  };
}

async function sendFounderNotice(env, notice) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.NOTIFY_FROM, to: [env.NOTIFY_TO], subject: notice.subject, text: notice.text })
  });
  return r.ok;
}

/* ------------------------------------------------------------- handler ---- */
export async function handleIntroduction(request, env, now, cors, json) {
  const REFUSED = (field) => json(400, { ok: false, state: 'refused', ...(field ? { field } : {}) }, cors);
  const NOT_OPEN = () => json(503, { ok: false, state: 'not_open' }, cors);
  const UNAVAILABLE = () => json(503, { ok: false, state: 'unavailable' }, cors);

  /* gate before the body is read */
  if (!introOpen(env, request)) return NOT_OPEN();
  if (tooMany(Date.now())) return json(429, { ok: false, state: 'slow_down' }, cors);

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return REFUSED('body');
  let b;
  try { b = JSON.parse(raw); } catch { return REFUSED('body'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return REFUSED('body');

  /* closed payload: no phone, no Eircode, no address, nothing unexpected */
  const ALLOWED = ['name', 'email', 'county', 'timeframe', 'description', 'supplier',
                   'page', 'consent', 'consent_text', 'elapsed_ms', 'gotcha', 'product'];
  for (const k of Object.keys(b)) if (!ALLOWED.includes(k)) return REFUSED('unexpected_field');

  /* honeypot and timing, before any field is considered */
  if (cleanText(b.gotcha, 200)) return REFUSED('gotcha');
  if (typeof b.elapsed_ms !== 'number' || !(b.elapsed_ms >= MIN_FILL_MS)) return REFUSED('timing');

  /* supplier: absent = general; present = must be on the written-agreement list */
  let kind = 'general', supplierName = '', slug = '';
  if (b.supplier !== undefined && b.supplier !== null && b.supplier !== '') {
    const s = cleanText(b.supplier, 41);
    if (!s || !SLUG_RE.test(s) || !Object.prototype.hasOwnProperty.call(INTRO_SUPPLIERS, s)) return REFUSED('supplier');
    kind = 'supplier'; supplierName = INTRO_SUPPLIERS[s].name; slug = s;
  }
  /* product (optional): an Atlas product id the supplier's written agreement covers */
  let product = '';
  if (b.product !== undefined && b.product !== null && b.product !== '') {
    const p = cleanText(b.product, 17);
    const covered = slug && Array.isArray(INTRO_SUPPLIERS[slug].products) ? INTRO_SUPPLIERS[slug].products : [];
    if (!p || !PRODUCT_RE.test(p) || !covered.includes(p)) return REFUSED('product');
    product = p;
  }

  const name = cleanText(b.name, MAX_NAME);
  const email = cleanText(b.email, MAX_EMAIL);
  const county = cleanText(b.county, 20);
  const timeframe = cleanText(b.timeframe, 20);
  const description = cleanDesc(b.description);
  const page = cleanText(b.page, 120);

  if (!name) return REFUSED('name');
  if (!email || !EMAIL_RE.test(email)) return REFUSED('email');
  if (!county || !COUNTIES.includes(county)) return REFUSED('county');
  if (!timeframe || !Object.prototype.hasOwnProperty.call(TIMEFRAMES, timeframe)) return REFUSED('timeframe');
  if (description === null) return REFUSED('description');
  if (!page || !PAGE_RE.test(page)) return REFUSED('page');

  /* consent: an explicit true, and the exact approved sentence for this kind */
  if (b.consent !== true) return REFUSED('consent');
  const canonical = kind === 'supplier' ? supplierConsent(supplierName) : GENERAL_CONSENT;
  const canonicalHash = await sha256Hex(canonical);
  const sentHash = await sha256Hex(cleanText(b.consent_text, 400) || '');
  if (!sameString(canonicalHash, sentHash)) return REFUSED('consent_text');

  if (!introWritesEnabled(env)) return NOT_OPEN();

  /* the same request again: the first reference, nothing written */
  const dk = await dupKey(email, supplierName, product);
  const mem = recent.get(dk);
  if (mem && now.getTime() - mem.t < DUP_WINDOW_MS) return json(200, { ok: true, state: 'received', reference: mem.ref, duplicate: true }, cors);
  const prior = await findDuplicate(env, email, supplierName, product, now);
  if (prior) { recent.set(dk, { t: now.getTime(), ref: prior }); return json(200, { ok: true, state: 'received', reference: prior, duplicate: true }, cors); }

  const ref = mintIntroId(now);
  recent.set(dk, { t: now.getTime(), ref });
  const stamp = utcStamp(now);
  const fields = {
    request_id: ref,
    created_at: stamp,
    kind,
    supplier_name: supplierName,
    homeowner_name: name,
    homeowner_email: email,
    county,
    timeframe: TIMEFRAMES[timeframe],
    description,
    page,
    consent_text_hash: canonicalHash,
    privacy_version: env.INTRO_PRIVACY_VERSION || '',
    status: INTRO_STATUS,
    delete_after: deleteAfter(now),
    test_record: env.INTRO_PUBLIC_ENABLED !== 'true',
    /* the product the quote is for (founder decision needed: the field exists in Airtable only once approved) */
    ...(product ? { product_id: product } : {})
  };

  let recId = null;
  try {
    const r = await fetch('https://api.airtable.com/v0/' + env.AIRTABLE_BASE + '/' + encodeURIComponent(T_INTROS), {
      method: 'POST',
      headers: { authorization: 'Bearer ' + env.AIRTABLE_TOKEN, 'content-type': 'application/json' },
      body: JSON.stringify({ records: [{ fields }], typecast: false })
    });
    if (r.ok) { const j = await r.json(); recId = j && j.records && j.records[0] && j.records[0].id; }
  } catch { recId = null; }
  /* success requires a persisted row */
  if (!recId) { recent.delete(dk); return UNAVAILABLE(); }

  /* founder notice: best effort, AFTER the row exists, never blocking the reply */
  if (notifyEnabled(env)) {
    try { await sendFounderNotice(env, founderNotice(ref, kind, supplierName, county, TIMEFRAMES[timeframe], product)); }
    catch { /* the row exists; the founder sees it in Airtable */ }
  }

  return json(200, { ok: true, state: 'received', reference: ref }, cors);
}

/* ============================================================ retention ===
   delete_after IS ENFORCED, NOT JUST RECORDED. A daily cron (wrangler.toml
   [triggers]) calls purgeExpired(), which DELETES every row in
   "Introduction Requests" whose delete_after is in the past, unless the founder
   has written a retain_reason (an active request, or a legal or accounting
   record). Deleting, not anonymising: nothing of the row is kept.

   Runs only when INTRO_RETENTION_ENABLED or INTRO_WRITES_ENABLED is 'true' and
   the Airtable token and base are bound, so it starts no later than the first
   real write and keeps running if writes are later switched off (set
   INTRO_RETENTION_ENABLED='true' before switching writes off).

   Touches ONLY T_INTROS. Every candidate is re-checked here against its own
   delete_after and retain_reason before it is deleted, so a mistyped Airtable
   formula cannot widen the deletion. Airtable keeps deleted rows in its trash
   for a limited period; see governance/PACKAGE-N-INTRODUCTIONS.md.          */
export const RETENTION_FORMULA =
  "AND({delete_after}, IS_BEFORE({delete_after}, TODAY()), NOT({retain_reason}))";
const PURGE_MAX_PAGES = 10;            /* up to 1,000 rows per run */

export function retentionEnabled(env) {
  return (env.INTRO_RETENTION_ENABLED === 'true' || env.INTRO_WRITES_ENABLED === 'true') &&
         !!env.AIRTABLE_TOKEN && !!env.AIRTABLE_BASE;
}

export async function purgeExpired(env, now) {
  const out = { ran: false, examined: 0, deleted: 0, kept: 0, failed: 0 };
  if (!retentionEnabled(env)) return out;
  out.ran = true;
  const today = now.toISOString().slice(0, 10);
  const base = 'https://api.airtable.com/v0/' + env.AIRTABLE_BASE + '/' + encodeURIComponent(T_INTROS);
  const auth = { authorization: 'Bearer ' + env.AIRTABLE_TOKEN };
  const due = [];
  let offset = '';
  for (let page = 0; page < PURGE_MAX_PAGES; page++) {
    const q = new URLSearchParams({ filterByFormula: RETENTION_FORMULA, pageSize: '100' });
    q.append('fields[]', 'delete_after'); q.append('fields[]', 'retain_reason');
    if (offset) q.set('offset', offset);
    let j;
    try {
      const r = await fetch(base + '?' + q.toString(), { method: 'GET', headers: auth });
      if (!r.ok) { out.failed++; break; }
      j = await r.json();
    } catch { out.failed++; break; }
    for (const rec of (j.records || [])) {
      out.examined++;
      const f = rec.fields || {};
      const expired = typeof f.delete_after === 'string' && f.delete_after < today;
      const retained = typeof f.retain_reason === 'string' && f.retain_reason.trim() !== '';
      if (expired && !retained && /^rec[A-Za-z0-9]{14}$/.test(rec.id)) due.push(rec.id); else out.kept++;
    }
    if (!j.offset) break;
    offset = j.offset;
  }
  for (let i = 0; i < due.length; i += 10) {
    const q = new URLSearchParams();
    for (const id of due.slice(i, i + 10)) q.append('records[]', id);
    try {
      const r = await fetch(base + '?' + q.toString(), { method: 'DELETE', headers: auth });
      if (r.ok) out.deleted += due.slice(i, i + 10).length; else out.failed++;
    } catch { out.failed++; }
  }
  return out;
}
