// PlotArt · enquiry relay live-settings check (F2, 6 Nov 2026). READ-ONLY on Cloudflare: one GET of the relay Worker's
// settings. Compares them with what the deploy would set (enquiry-expected.json, written by render-enquiry-config.py) and
// stops the deploy if anything would change: a variable with a different value, a live variable or binding the deploy would
// drop, a different database, or a missing secret the configuration needs (e.g. RESEND_API_KEY when MAILER=resend).
// Prints only switch names and values, binding names and PASS/FAIL: never a secret, the database identifier or the account.
//   node relay-settings.mjs <enquiry-expected.json> [before|after]
// Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID (the deploy job's existing token). Local tests may point
// CF_API_BASE at 127.0.0.1 only.
import { readFileSync } from 'node:fs';
const [file, when = 'before'] = process.argv.slice(2);
const E = process.env, SCRIPT = 'plotart-enquiry';
const SHOWN = ['ENQUIRIES_ENABLED', 'MAILER', 'GARDEN_ENQUIRIES_ENABLED', 'BUSINESS_ENQUIRIES_ENABLED', 'HIRE_ENQUIRIES_ENABLED', 'HIRE_TERMS_ENABLED', 'HIRE_SCREEN_USE', 'ENVIRONMENT', 'ORIGIN', 'MAIL_FROM', 'REPLY_TO', 'EXTRA_ORIGINS', 'PUBLIC_GALLERY_URL'];
const fail = m => { console.log('FAIL  ' + m); process.exit(1); };
const base = E.CF_API_BASE && /^http:\/\/127\.0\.0\.1:\d+$/.test(E.CF_API_BASE) ? E.CF_API_BASE : 'https://api.cloudflare.com/client/v4';
if (!E.CLOUDFLARE_API_TOKEN || !/^[0-9a-f]{32}$/.test(E.CLOUDFLARE_ACCOUNT_ID || '')) fail('the Cloudflare token or account is not available: nothing was deployed');
const want = JSON.parse(readFileSync(file, 'utf8'));
let j;
try {
  const r = await fetch(`${base}/accounts/${E.CLOUDFLARE_ACCOUNT_ID}/workers/scripts/${SCRIPT}/settings`, { headers: { Authorization: 'Bearer ' + E.CLOUDFLARE_API_TOKEN } });
  j = await r.json();
  if (!r.ok || !j.success || !Array.isArray(j.result?.bindings)) throw new Error('HTTP ' + r.status + ' ' + (j.errors || []).map(e => e.code).join(','));
} catch (e) { fail(`the live settings of ${SCRIPT} could not be read (${String(e.message).replace(/[A-Za-z0-9_-]{24,}/g, '[redacted]')}): nothing was deployed`); }
const B = j.result.bindings, problems = [];
const plain = Object.fromEntries(B.filter(b => b.type === 'plain_text').map(b => [b.name, b.text]));
const secrets = B.filter(b => b.type === 'secret_text').map(b => b.name).sort();
const d1 = B.filter(b => b.type === 'd1');
const other = B.filter(b => !['plain_text', 'secret_text', 'd1'].includes(b.type));
console.log(`live ${SCRIPT} (${when} deploy):`);
for (const k of SHOWN) console.log(`  ${k} = ${k in plain ? JSON.stringify(plain[k]) : '(not set)'}`);
for (const k of Object.keys(plain).filter(k => !SHOWN.includes(k))) console.log(`  ${k} = (set; not shown)`);
console.log(`  secrets: ${secrets.join(', ') || 'none'} (names only) · database bindings: ${d1.map(b => b.name).join(', ') || 'none'}${other.length ? ' · other bindings: ' + other.map(b => b.type + ':' + b.name).join(', ') : ''}`);
// Only this switch may be ADDED, and only as "false": the relay deployed on 29 Oct predates the Borrowed Garden route, and an
// absent switch already means closed, so adding it as "false" changes nothing. After the deploy it must be present.
// Art for Hire (Stage 3B-5): its three switches likewise predate nothing live; each is closed unless exactly "true", so adding
// them as "false" changes nothing. Any other value, or changing one already set, is refused as before.
const ADDABLE = { GARDEN_ENQUIRIES_ENABLED: 'false', HIRE_ENQUIRIES_ENABLED: 'false', HIRE_TERMS_ENABLED: 'false', HIRE_SCREEN_USE: 'false',
  // Commercial inbound (29 Nov 2026): lead capture, business enquiries and host-register forwarding are each refused (503) unless
  // exactly "true" (commercial-inbound.js), so adding them as "false" changes nothing; switching one on is a separate founder step.
  LEAD_CAPTURE_ENABLED: 'false', BUSINESS_ENQUIRIES_ENABLED: 'false', HOST_REGISTER_ENABLED: 'false' }, added = [];
// Domain migration R1 (26 Nov 2026): these two may be added or changed, but only to exactly these values. Empty means
// today's behaviour; "https://plotart.ie" is set only by a founder-approved release and this deploy's own approval.
// Commercial capture (founder, 29 Nov 2026): these two switches follow enquiry-production.json, which only a founder-approved
// release can change, and this deploy waits for his approval too. Each may move between "false" and "true" (both 503 until their
// token or Google audience is installed by commercial-capture-config.yml); every change is printed. The Gmail capture account
// may be added, but only as exactly colin@plotnua.ie (it does nothing until LEAD_CAPTURE_GOOGLE_AUD is set).
// Art for Business (founder brief, 15 Dec 2026): the business-enquiry route may likewise move between "false" and "true", and
// only through a founder-approved change to enquiry-production.json and this deploy's own approval; every change is printed.
const SWITCHED = ['LEAD_CAPTURE_ENABLED', 'HOST_REGISTER_ENABLED', 'BUSINESS_ENQUIRIES_ENABLED'], switched = [];
ADDABLE.LEAD_CAPTURE_GOOGLE_EMAIL = 'colin@plotnua.ie';
const DOMAIN = { EXTRA_ORIGINS: ['', 'https://plotart.ie'], PUBLIC_GALLERY_URL: ['', 'https://plotart.ie'] }, domain = [];
for (const [k, v] of Object.entries(want.vars)) {
  if (plain[k] === v) continue;
  if (when === 'before' && SWITCHED.includes(k) && ['true', 'false'].includes(v) && (!(k in plain) || ['true', 'false'].includes(plain[k]))) { switched.push(`${k} ${k in plain ? plain[k] : '(not set)'} → ${v}`); continue; }
  if (when === 'before' && k in DOMAIN && DOMAIN[k].includes(v) && (!(k in plain) || DOMAIN[k].includes(plain[k]))) { domain.push(`${k}=${JSON.stringify(v)}`); continue; }
  if (when === 'before' && !(k in plain) && ADDABLE[k] === v) { added.push(`${k}=${JSON.stringify(v)}`); continue; }
  problems.push(`${k} would change from ${k in plain ? JSON.stringify(plain[k]) : '(not set)'} to ${JSON.stringify(v)}`);
}
if (domain.length) console.log(`  domain migration setting (approved values only): ${domain.join(', ')}`);
if (switched.length) console.log(`  founder-approved switch (enquiry-production.json): ${switched.join(', ')}`);
if (added.length) console.log(`  will be added, with no change in behaviour: ${added.join(', ')}`);
for (const k of Object.keys(plain)) if (!(k in want.vars)) problems.push(`live variable ${k} would be removed`);
for (const b of d1) if (want.d1[b.name] !== b.id) problems.push(`database binding ${b.name} would ${b.name in want.d1 ? 'point elsewhere' : 'be removed'}`);
for (const n of Object.keys(want.d1)) if (!d1.some(b => b.name === n)) problems.push(`database binding ${n} would be added`);
for (const b of other) problems.push(`live ${b.type} binding ${b.name} would be removed`);
for (const s of want.secrets_required || []) if (!secrets.includes(s)) problems.push(`secret ${s} is not set on the live relay`);
if (want.vars.MAILER === 'resend' && !secrets.includes('RESEND_API_KEY')) problems.push('MAILER=resend needs the secret RESEND_API_KEY');
if (problems.length) fail((when === 'before' ? 'the deploy would change the live relay: ' : 'the live relay does not have the expected settings: ') + problems.join('; '));
console.log(when === 'before' ? 'PASS  the deploy keeps every live setting (open, email on, same database, secrets kept)' : 'PASS  the live relay has exactly the expected settings');
