/* PlotArt Studio · Worker (Phase 2, 29 Oct 2026). NOT DEPLOYED. Local tests only until the founder approves
   the Cloudflare resources (D1 database, EU R2 bucket, Access application).

   /              the artist's Studio (single page app)          /admin   the founder's review and publishing desk
   /preview/...   the artist's private gallery preview           /admin/preview/<submission>/...  a submission
   /api/...       JSON API (artist and founder)                  /api/pipeline/...  the publishing pipeline (bearer token)

   Security: Cloudflare Access signs people in; every request is re-verified here (auth.js). An artist can only ever
   reach rows WHERE artist_id = their own id, taken from the verified token. State changes need same-origin requests
   with the X-Studio header. Images are private (R2) and served only to their artist and the founder. */
import { verifyAccess, who } from './auth.js';
import { artistInvitationOrigin, artistLogin, usesArtistLogin } from './artist-login.js';
import * as L from './lib.js';
import * as AG from './agreement.js';
import * as GAR from './gallery-application-review.js';
import { REVIEW_JS } from './application-review-ui.js';
import * as H from './hire.js';
import * as BK from './basket.js';
import * as DP from './delivery-price.js';
import * as BP from './basket-public.js';
import * as BG from './basket-staging-gallery.js';     // multi-artist basket on the same checkout (development 21 Nov 2026): test mode only, off by default
import * as CO from './checkout.js';   // managed checkout pilot (development 16 Nov 2026): test mode only, off by default
import * as O from './opportunities.js';   // Opportunities & delivery (development 13 Nov 2026): expressions of interest only
import * as G from './galleries.js';
import * as RN from './rental.js';   // business rental: standing per-work permission and one-tap placement answers (0034)   // Three galleries (Phase B, migration 0023): memberships, placements, order, Artists in Focus, image-use consent
import * as LOC from './location.js';   // Artist location and delivery coverage (Phase C, migration 0025), kept apart
import * as T from './test-artists.js';
import * as SC from './showcase.js';
import * as CU from './curation.js';   // unified gallery curation (migration 0029): one arrangement per gallery, opening row + the rest   // Gallery Showcase (Report 37, migration 0028): the three opening artworks of each gallery   // internal test artist accounts (26 Nov 2026): TEST_ARTIST_IDS, never published
import * as HP from './featured.js';   // Featured Artists in the Artists' Gallery (17 Nov 2026; was Homepage curation; migration 0016 unchanged): founder-only
import { artistBody, artworkBody, previewPage, shown } from './render.js';
import * as A from './assets.js';
import * as AML from './aml.js';
import { outcomes as OUTCOMES } from './outcomes.js';   // founder-only aggregate commercial outcomes (Sprint 1, 26 Nov 2026)
import { send } from './mailer.js';
import * as MG from './managed.js';   // founder-managed onboarding (migration 0039, 2 Dec 2026)
import * as CM from './commercial.js';   // commercial leads and placements (migration 0032, 27 Nov 2026)
import { AREAS as IDEA_AREAS, clean as ideaClean, problem as ideaProblem } from './ideas-rules.js';
import { KINDS as G_KINDS, SPACE_TYPES as G_SPACE, AVAILABILITY as G_AVAIL, LISTING_DAYS as G_DAYS, clean as gClean, textProblem as gTextProblem, areaProblem as gAreaProblem } from './garden-rules.js';

const { Bad, now, rid } = L;
const SEC = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-store',
};
// the approved PlotArt logo files (decoded once; public, no data)
const bin = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
const LOGO = { '/assets/brand/plotart-p-48.webp': [bin(A.LOGO_48_B64), 'image/webp'], '/assets/brand/plotart-p-96.webp': [bin(A.LOGO_96_B64), 'image/webp'],
  '/assets/brand/plotart-favicon-32.png': [bin(A.FAVICON_32_B64), 'image/png'], '/assets/brand/plotart-apple-touch-180.png': [bin(A.TOUCH_180_B64), 'image/png'],
  '/assets/brand/plotart-logo-stacked.svg': [A.LOGO_HEADER_SVG, 'image/svg+xml'] };   // Organic P stacked header logo (19 Nov 2026)
const res = (body, type, status = 200, extra = {}) => new Response(body, { status, headers: { 'Content-Type': type, ...SEC, ...extra } });
const json = (o, status = 200) => res(JSON.stringify(o), 'application/json; charset=utf-8', status);
/* Sandbox (founder testing, 18 Nov 2026): a separate Worker with its own empty database and image store
   (wrangler.sandbox.toml, SANDBOX = "true"). Every page says so; it never starts publishing, never sends email and
   has no publishing pipeline; "Publish" only simulates the result so the founder can see the whole artist journey. */
let SANDBOX = false;
const SANDBOX_BANNER = '<div role="note" style="position:sticky;top:0;z-index:99;background:#F2E2A8;color:#1B1C1E;font:600 14px/1.4 system-ui,sans-serif;padding:8px 16px;text-align:center">PlotArt Studio SANDBOX · test data only · nothing here is published or emailed · not the real Studio</div>';
const html = (h, status = 200) => res(SANDBOX ? String(h).replace(/<body([^>]*)>/i, m => m + SANDBOX_BANNER) : h, 'text/html; charset=utf-8', status);

const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const founderEmails = env => String(env.FOUNDER_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
// audit entries keep a recognisable but partial address (le…@gmail.com), so the log does not hold a second full copy
const maskEmail = e => { const [u, d] = String(e).split('@'); return (u.length <= 2 ? u[0] + '…' : u.slice(0, 2) + '…') + '@' + (d || ''); };

async function audit(env, actor, role, action, artistId, detail) {
  // Founder-managed onboarding (src/managed.js): a change made through an artist route on the artist's behalf is recorded
  // under the founder's own address, never as the artist's
  if (env.MANAGED_BY && role === 'artist') { actor = env.MANAGED_BY; role = 'founder'; detail = { ...(detail || {}), managed_for: artistId, via: 'managed_onboarding' }; }
  await env.DB.prepare('INSERT INTO audit (at, actor, role, action, artist_id, detail) VALUES (?,?,?,?,?,?)')
    .bind(now(), actor, role, action, artistId || null, detail ? JSON.stringify(detail).slice(0, 4000) : null).run();
}

/* ---------------------------------------------------------------- data access (always scoped by artist id) */
const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
async function load(env, artistId) {
  const artist = await one(env, 'SELECT * FROM artists WHERE id = ?', artistId);
  const works = await all(env, 'SELECT * FROM artworks WHERE artist_id = ? ORDER BY ord', artistId);
  const images = await all(env, 'SELECT * FROM images WHERE artist_id = ? AND deleted_at IS NULL ORDER BY ord', artistId);
  // the kinds of opportunity the artist has chosen to show (migration 0015): the only Opportunities data a snapshot carries
  if (artist) artist.open_to = await O.publicFor(env, artistId);
  // where the artist is based (Phase C, migration 0025): ONLY the public view, and only when the artist has ticked it
  if (artist) {
    let loc = null; try { loc = await one(env, 'SELECT * FROM artist_locations WHERE artist_id = ?', artistId); } catch { /* 0025 not applied */ }
    // Report 35 (26 Nov 2026): one public-location consent. Where the older "show my county" and the newer "show where I'm
    // based" disagree, the more private answer applies until the artist confirms in "Where you're based" (which sets both).
    if (loc && !(loc.show_location && artist.county_public)) { artist.county_public = 0; loc = { ...loc, show_location: 0 }; }
    artist.location = LOC.publicLocation(loc);
  }
  return { artist, works, images };
}
/* Open for Commissions (founder approval 13 Nov 2026). Migration 0011 adds artists.open_for_commissions. Until it has run,
   Studio keeps working exactly as before and the switch is reported as not available yet. */
// Migration 0027 (Report 36): how a sold or hired work travels, and "Same as my general delivery" for placements.
async function transportInstalled(env) {
  try { await env.DB.prepare('SELECT methods FROM artist_delivery LIMIT 1').all(); await env.DB.prepare('SELECT placement_area FROM artist_opportunities LIMIT 1').all(); return true; } catch { return false; }
}
async function locationInstalled(env) {
  try { await env.DB.prepare('SELECT artist_id FROM artist_locations LIMIT 1').all(); await env.DB.prepare('SELECT artist_id FROM artist_delivery LIMIT 1').all(); return true; } catch { return false; }
}
const needLocation = async env => { if (!(await locationInstalled(env))) throw new Bad('Location and delivery aren’t available just yet. Please try again later.', 503); };
async function locationOf(env, artistId) {
  return { location: await one(env, 'SELECT * FROM artist_locations WHERE artist_id = ?', artistId), delivery: await one(env, 'SELECT * FROM artist_delivery WHERE artist_id = ?', artistId) };
}
async function commissionsInstalled(env) {
  try { await env.DB.prepare('SELECT open_for_commissions FROM artists LIMIT 1').all(); return true; } catch { return false; }
}
/* Exhibitions & Achievements (Phase C, 25 Nov 2026): available once migration 0026 has added artists.exhibitions. Until
   then the Studio hides the editor and refuses the field, and everything else works exactly as before. */
async function exhibitionsInstalled(env) {
  try { await env.DB.prepare('SELECT exhibitions FROM artists LIMIT 1').all(); return true; } catch { return false; }
}
async function latestVersion(env, artistId) {
  const v = await one(env, 'SELECT * FROM versions WHERE artist_id = ? ORDER BY version DESC LIMIT 1', artistId);
  return v ? { ...v, snap: JSON.parse(v.snapshot) } : null;
}
async function liveVersion(env, artistId) {
  const q = await one(env, "SELECT version FROM publish_queue WHERE artist_id = ? AND status = 'published' ORDER BY version DESC LIMIT 1", artistId);
  return q ? q.version : 0;
}
/* The artwork photo minimum (2,000 px). A LOWER value is honoured ONLY in the local test environment, so the founder's
   existing small test photographs can be shown in local screenshots; anywhere else it is refused. */
function minLong(env) {
  if (env.TEST_MIN_LONG_EDGE === undefined) return L.MIN_LONG_EDGE;
  if (env.ENVIRONMENT !== 'local') throw new Bad('Studio configuration error', 500);
  return Number(env.TEST_MIN_LONG_EDGE);
}
const blocked = images => new Set(images.filter(i => JSON.parse(i.checks).blocks.length).map(i => i.id));

async function status(env, artist) {
  const d = await load(env, artist.id);
  const snap = L.snapshot(d.artist, d.works, d.images);
  const lv = await latestVersion(env, artist.id);
  const cs = L.changes(lv && lv.snap, snap);
  const pending = await one(env, "SELECT id, created_at, tier, note FROM submissions WHERE artist_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1", artist.id);
  // what has been saved since that submission (18 Nov 2026): so the Studio can say whether anything is NOT in it
  const pendingSnap = pending && await one(env, 'SELECT snapshot FROM submissions WHERE id = ?', pending.id);
  const sinceSubmission = pendingSnap ? L.changes(JSON.parse(pendingSnap.snapshot), snap).filter(c => c.tier !== 'instant') : null;
  const last = await one(env, "SELECT id, status, founder_message, decided_at FROM submissions WHERE artist_id = ? AND status IN ('changes_requested','declined','approved') ORDER BY decided_at DESC LIMIT 1", artist.id);
  const queue = await all(env, "SELECT id, version, kind, status, updated_at FROM publish_queue WHERE artist_id = ? AND status IN ('awaiting_founder','ready','exporting') ORDER BY version", artist.id);
  const live = await liveVersion(env, artist.id);
  const ag = await agreementState(env, d.artist);
  const unsubmittedTier = L.tierOf(cs.filter(c => c.tier !== 'instant'));
  // the agreement item appears only when it is needed now: a first publication, or full-review changes waiting to be submitted
  const needAgreement = !ag.accepted && (!lv || unsubmittedTier === 'full');
  const list = L.checklist(snap, { founding: !!d.artist.founding, programme: ag.programme, firstPublication: !lv, licenceOk: !needAgreement, imageBlocks: blocked(d.images) });
  const problems = list.map(i => i.text);
  let state;
  if (pending) state = 'in_review';
  else if (queue.length) state = 'publishing';
  else if (last && last.status === 'changes_requested' && (!lv || last.decided_at > lv.created_at)) state = 'changes_requested';
  else if (live) state = 'live';
  else if (lv) state = 'approved';
  else state = 'draft';
  return {
    state, live_version: live, latest_version: lv ? lv.version : 0, pending, last_decision: last, queue,
    changes: cs, unsubmitted: cs.filter(c => c.tier !== 'instant'), tier: L.tierOf(cs.filter(c => c.tier !== 'instant')), since_submission: sinceSubmission,
    problems, checklist: list, licence_ok: ag.accepted, licence_version: ag.licence ? ag.licence.version : null,
    agreement: agreementSummary(ag),
    counts: { works: snap.works.length, archived: d.works.filter(w => w.archived).length },
  };
}

/* ---------------------------------------------------------------- Founding Artist Agreement (development 6 Nov 2026)
   The texts are bundled (assets.js, fingerprint-checked at build). They can be accepted only once migration 0005 has
   installed the same fingerprints in agreement_documents; until then Studio works exactly as before for everything else. */
async function agreementDocs(env) {
  let docs;
  try { docs = await all(env, 'SELECT doc_id, kind, title, text_status, html_sha256, pdf_sha256, effective_at FROM agreement_documents ORDER BY effective_at, doc_id'); }
  catch { return null; }   // migration 0005 not applied
  // Gallery Artist Agreement texts (migration 0012; the approved text is installed by 0013). Absent: nothing added.
  try { docs = docs.concat(await all(env, 'SELECT doc_id, kind, title, text_status, html_sha256, pdf_sha256, effective_at FROM gallery_agreement_documents ORDER BY effective_at, doc_id')); } catch { /* 0012 not applied */ }
  return docs;
}
/* Gallery Artist terms (migration 0012). null when the artist has none (every Founding Artist) or 0012 has not run. */
async function termsFor(env, artistId) {
  let t;
  try { t = await one(env, 'SELECT * FROM artist_terms WHERE artist_id = ?', artistId); } catch { return null; }
  if (t) t.agreement_version = await agreementVersionFor(env, artistId);
  return t;
}
/* The agreement version fixed for an artist at invitation (migration 0030). The row is written only in the invitation
   batch and never changes (refusal-only guards in 0030). No row: the artist keeps the agreement they were invited under. */
async function agreementVersionFor(env, artistId) {
  // Preserve old locks and, if an old worker accepted an old offer during migration/deploy, honour that acceptance.
  try {
    const o = await one(env, `SELECT agreement_version FROM artist_agreement_r4_offers o WHERE artist_id = ?
      AND NOT EXISTS (SELECT 1 FROM gallery_agreement_acceptances x WHERE x.artist_id=o.artist_id AND x.doc_id<>?)
      AND NOT EXISTS (SELECT 1 FROM agreement_acceptances x WHERE x.artist_id=o.artist_id AND x.doc_id<>?)`, artistId, AG.GAA_R4, AG.GPIL_R3);
    if (o) return o.agreement_version;
  } catch { /* 0046 not installed */ }
  try { const r = await one(env, 'SELECT agreement_version FROM artist_agreement_versions WHERE artist_id = ?', artistId); return r ? r.agreement_version : null; }
  catch { return null; }   // migration 0030 not applied
}
async function termsInstalled(env) {
  try { await env.DB.prepare('SELECT 1 FROM artist_terms LIMIT 1').all(); return true; } catch { return false; }
}
// Migration 0031 keeps numbers above 25 in an additive table so no historical artist row or Founding 25 record changes.
async function openFoundingNumbers(env) {
  try { return await all(env, 'SELECT artist_id, founding_number FROM founding_artist_numbers'); } catch { return []; }
}
async function openFoundingNumbersInstalled(env) {
  try { await env.DB.prepare('SELECT 1 FROM founding_artist_numbers LIMIT 1').all(); return true; } catch { return false; }
}
const applyOpenFoundingNumbers = (rows, numbers) => {
  const byArtist = new Map(numbers.map(r => [r.artist_id, r.founding_number]));
  return rows.map(r => byArtist.has(r.id || r.artist_id) ? { ...r, founding_number: byArtist.get(r.id || r.artist_id) } : r);
};
async function acceptanceRows(env, artistId) {
  const rows = await all(env, 'SELECT * FROM agreement_acceptances WHERE artist_id = ? ORDER BY accepted_at, id', artistId);
  let gaa = [];
  try { gaa = await all(env, 'SELECT * FROM gallery_agreement_acceptances WHERE artist_id = ? ORDER BY accepted_at, id', artistId); } catch { /* 0012 not applied */ }
  return gaa.length ? rows.concat(gaa).sort((x, y) => String(x.accepted_at).localeCompare(String(y.accepted_at)) || String(x.id).localeCompare(String(y.id))) : rows;
}
function agreementPairInstalled(docs, req) {
  return !!docs && req.every(id => { const r = docs.find(d => d.doc_id === id), b = AG.doc(id);
    return r && b && r.text_status === 'fixed' && r.html_sha256 === b.html_sha256 && r.pdf_sha256 === b.pdf_sha256; });
}
async function agreementState(env, artist) {
  const docs = await agreementDocs(env);
  const terms = await termsFor(env, artist.id);
  const req = AG.required(artist, terms);
  const installed = agreementPairInstalled(docs, req);
  const rows = docs ? await acceptanceRows(env, artist.id) : [];
  const current = id => rows.filter(r => r.doc_id === id && r.method === 'studio_checkbox' && AG.doc(id) && r.doc_sha256 === AG.doc(id).html_sha256).pop();
  const accepted = installed && req.every(id => current(id));
  const last = accepted ? current(req[0]) : null;
  const newest = rows.filter(r => r.method === 'studio_checkbox' && r.doc_id.startsWith('PA-GPIL-')).pop();
  return {
    installed, required: req, accepted, accepted_at: last ? last.accepted_at : null, event_id: last ? last.event_id : null, legal_name: last ? last.legal_name : null,
    statement: AG.statementFor(artist, terms), history: rows, programme: AG.programmeOf(artist, terms),
    legacy: artist.licence_version && artist.licence_accepted_at ? { version: artist.licence_version, accepted_at: artist.licence_accepted_at, migrated: rows.some(r => r.method === 'migrated_from_artists_table' && r.doc_id === artist.licence_version) } : null,
    // the licence the publishing pipeline carries: the newest Studio acceptance, else the label recorded before 0005
    licence: newest ? { version: newest.doc_id, accepted_at: newest.accepted_at } : artist.licence_version ? { version: artist.licence_version, accepted_at: artist.licence_accepted_at } : null,
    founding_year: artist.founding ? AG.foundingYear(artist.first_published_at) : null,
    first_published_at: artist.first_published_at || null, founding: !!artist.founding,
  };
}
const agreementSummary = ag => ({ installed: ag.installed, required: ag.required, accepted: ag.accepted, accepted_at: ag.accepted_at, legal_name_given: !!ag.legal_name, programme: ag.programme,
  statement: ag.statement, legacy: ag.legacy, licence: ag.licence, founding_year: ag.founding_year, first_published_at: ag.first_published_at, founding: ag.founding,
  status: ag.accepted ? 'accepted' : ag.legacy ? 'legacy_licence_only' : 'not_accepted' });

async function acceptAgreement(env, artist, body) {
  const a = await one(env, 'SELECT * FROM artists WHERE id=?', artist.id);
  const ag = await agreementState(env, a);
  if (!ag.installed) throw new Bad('The agreement can’t be accepted just yet. Please try again later, or email hello@plotnua.ie.', 503);
  if (ag.accepted) throw new Bad('You have already accepted these documents.', 409);
  if (body.accept !== true) throw new Bad('Tick the box to accept.');
  const shown = body.documents && typeof body.documents === 'object' ? body.documents : {};
  if (Object.keys(shown).length !== ag.required.length || ag.required.some(id => shown[id] !== AG.doc(id).html_sha256) || body.statement !== ag.statement)
    throw new Bad('The documents have changed since you opened this page. Please reload it and read them again.', 409);
  const legal = body.legal_name === undefined || body.legal_name === null || String(body.legal_name).trim() === '' ? null : L.text(body.legal_name, 2, 120, 'Legal name');
  // an earlier licence acceptance must already be held in the permanent record before anything new is added beside it
  if (ag.legacy && !ag.legacy.migrated) throw new Bad('The agreement can’t be accepted just yet. Please try again later, or email hello@plotnua.ie.', 503);
  const event = rid('evt'), at = now();
  // one tick, one event: each document in its own record table (PA-GAA in gallery_agreement_acceptances, 0012), same event_id
  await env.DB.batch(ag.required.map(id => env.DB.prepare(`INSERT INTO ${AG.acceptanceTable(id)} (id, event_id, artist_id, doc_id, doc_sha256, pdf_sha256, accepted_at,
      account_email, display_name, legal_name, method, statement, note, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(rid('acc'), event, a.id, id, AG.doc(id).html_sha256, AG.doc(id).pdf_sha256, at, artist.email, a.display_name, legal, 'studio_checkbox', ag.statement, null, at)));
  await audit(env, artist.email, 'artist', 'agreement_accepted', a.id, { event, documents: ag.required, legal_name_given: !!legal });
  return { event_id: event, accepted_at: at, documents: ag.required };
}

/* ---------------------------------------------------------------- enquiry log (founder; agreement 5.4)
   Relay enquiries are logged by the relay itself (enquiry.js). "Log enquiry" records an enquiry PlotArt introduced by
   email: artist, optional artwork, the Irish date it was introduced, an optional short note. Never buyer contact details.
   Nothing is edited or deleted: a correction is a new row that points at the row it corrects. */
const ENQ_FLOOR = '2026-10-01';      // PlotArt was not introducing enquiries before October 2026
async function enquiryLog(env) {
  if (!(await agreementDocs(env))) return { installed: false, items: [], artists: [] };
  const items = await all(env, `SELECT l.*, a.display_name, w.title AS artwork_title FROM enquiry_log l JOIN artists a ON a.id = l.artist_id
    LEFT JOIN artworks w ON w.id = l.artwork_id ORDER BY l.introduced_at DESC, l.logged_at DESC LIMIT 500`);
  const artists = await all(env, "SELECT id, display_name, founding, first_published_at FROM artists WHERE account_status <> 'ended' ORDER BY display_name");
  const works = await all(env, 'SELECT id, artist_id, title FROM artworks WHERE title IS NOT NULL ORDER BY artist_id, ord');
  return { installed: true, today: AG.dublinToday(), floor: ENQ_FLOOR, late_after_days: 7,
    items: items.map(i => ({ ...i, logged_by: i.logged_by === 'relay' || i.logged_by.startsWith('migration') ? i.logged_by : 'founder' })),
    artists: artists.map(a => ({ id: a.id, display_name: a.display_name, founding: !!a.founding, founding_year: a.founding ? AG.foundingYear(a.first_published_at) : null,
      works: works.filter(w => w.artist_id === a.id).map(w => ({ id: w.id, title: w.title })) })) };
}
async function logEnquiry(env, founder, b) {
  if (!(await agreementDocs(env))) throw new Bad('The enquiry log isn’t installed yet (migration 0005).', 503);
  const a = await one(env, 'SELECT * FROM artists WHERE id=?', String(b.artist_id || ''));
  if (!a) throw new Bad('Choose the artist');
  T.refuse(env, a.id, 'no genuine enquiry or commission record is made for it.');
  let work = null;
  if (b.artwork_id) { work = await one(env, 'SELECT id, title FROM artworks WHERE id=? AND artist_id=?', String(b.artwork_id), a.id); if (!work) throw new Bad('That artwork isn’t one of this artist’s'); }
  const day = String(b.introduced_on || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || AG.addDays(day, 0) !== day) throw new Bad('Enter the date the enquiry was introduced');
  const today = AG.dublinToday();
  if (day > today) throw new Bad('The date can’t be in the future');
  if (day < ENQ_FLOOR) throw new Bad('PlotArt wasn’t introducing enquiries before October 2026: check the date');
  let note = null;
  if (b.note !== undefined && b.note !== null && String(b.note).trim()) {
    note = String(b.note).trim();
    if (note.length > 280) throw new Bad('Keep the note to 280 characters');
    if (/[<>]/.test(note) || /@/.test(note) || L.privateHint(note)) throw new Bad('The note looks as if it contains an email address, phone number or Eircode. Never record a buyer’s contact details here.');
  }
  let corrects = null;
  if (b.corrects) { const c = await one(env, 'SELECT id, artist_id FROM enquiry_log WHERE id=?', String(b.corrects)); if (!c) throw new Bad('The entry being corrected wasn’t found'); corrects = c.id; }
  if (!corrects && b.confirm !== true) throw new Bad('Confirm that PlotArt introduced this enquiry to the artist');
  const introducedAt = AG.dublinMidnightUtc(day);
  const f = AG.foundingAt(a, introducedAt);
  const late = day < AG.addDays(today, -7) ? 1 : 0;
  const ref = `PA-EM-${today.slice(2).replace(/-/g, '')}-${[...crypto.getRandomValues(new Uint8Array(3))].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  const id = rid('l'), at = now();
  await env.DB.prepare(`INSERT INTO enquiry_log (id, reference, artist_id, artwork_id, route, introduced_at, founding, founding_year_end, logged_by, logged_at, late_entry, corrects, note)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, ref, a.id, work ? work.id : null, 'email', introducedAt, f.founding, f.year_end, founder, at, late, corrects, note).run();
  await audit(env, founder, 'founder', corrects ? 'enquiry_log_correction' : 'enquiry_logged', a.id, { reference: ref, introduced_on: day, founding: f.founding, late_entry: late, corrects });
  return { reference: ref, founding: f.founding, founding_year_end: f.year_end, late_entry: late, ...(await enquiryLog(env)) };
}

/* Any relay enquiry the enquiry Worker did not log (for example one received before the relay was updated, or between
   migration 0005 and the Studio deployment) is logged by the Studio's daily run, from the relay record, BEFORE that record
   can reach its 24-month deletion. Reference, artist, artwork and time only; never buyer details. */
async function logMissingRelayEnquiries(env) {
  if (!(await agreementDocs(env))) return 0;
  const miss = await all(env, `SELECT e.id, e.reference, e.artist_id, e.artwork_id, e.created_at FROM enquiries e
    WHERE NOT EXISTS (SELECT 1 FROM enquiry_log l WHERE l.reference = e.reference)`);
  let n = 0;
  for (const e of miss) {
    const a = await one(env, 'SELECT id, founding, first_published_at FROM artists WHERE id = ?', e.artist_id);
    if (!a) continue;
    const f = AG.foundingAt(a, e.created_at);
    await env.DB.prepare(`INSERT INTO enquiry_log (id, reference, artist_id, artwork_id, route, introduced_at, founding, founding_year_end, logged_by, logged_at, late_entry)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind('l' + e.id.slice(1), e.reference, a.id, e.artwork_id, 'relay', e.created_at, f.founding, f.year_end, 'studio daily check', now(), 0).run();
    n++;
  }
  return n;
}

/* ---------------------------------------------------------------- acceptance record corrections (founder, 6 Nov 2026)
   A mistyped legal name, professional name or address in a recorded acceptance is corrected by SEPARATE linked rows
   (acceptance_corrections), one per document row of the acceptance, with a reason and a time. The acceptance itself
   (documents, versions, fingerprints, time, statement) is never changed, and a correction is never an acceptance. */
const CORR_FIELDS = { legal_name: 'Legal name', display_name: 'Professional name', account_email: 'Studio email address' };
function effectiveRows(rows, corr) {
  return rows.map(r => {
    const mine = corr.filter(c => c.acceptance_id === r.id).sort((a, b) => a.corrected_at.localeCompare(b.corrected_at));
    const out = { ...r, corrections: mine, original: { legal_name: r.legal_name, display_name: r.display_name, account_email: r.account_email } };
    for (const c of mine) out[c.field] = c.corrected_value;
    out.corrected = mine.length > 0;
    return out;
  });
}
async function corrections(env, artistId) {
  try { return await all(env, 'SELECT * FROM acceptance_corrections WHERE artist_id = ? ORDER BY corrected_at, id', artistId); } catch { return []; }
}
async function correctAcceptance(env, founder, artistId, b) {
  if (!(await agreementDocs(env))) throw new Bad('Acceptance records aren’t installed yet (migration 0005).', 503);
  const rows = await all(env, 'SELECT * FROM agreement_acceptances WHERE artist_id = ? AND event_id = ? ORDER BY doc_id', artistId, String(b.event_id || ''));
  if (!rows.length) throw new Bad('That acceptance wasn’t found for this artist', 404);
  const field = String(b.field || '');
  if (!CORR_FIELDS[field]) throw new Bad('Choose what to correct: legal name, professional name or Studio email address');
  if (rows[0].method !== 'studio_checkbox' && field !== 'display_name') throw new Bad('This earlier record was carried over as a label only: it never held a legal name or an address, so none can be added to it.');
  let value = b.value === undefined || b.value === null ? '' : String(b.value).trim();
  if (field === 'legal_name') value = value ? L.text(value, 2, 120, 'Legal name') : null;
  else if (field === 'display_name') value = L.text(value, 2, 80, 'Professional name');
  else value = L.artistEmail(value);
  const reason = String(b.reason || '').trim();
  if (reason.length < 10 || reason.length > 280) throw new Bad('Give the reason for the correction (10–280 characters)');
  if (L.privateHint(reason) && field !== 'account_email') throw new Bad('Keep contact details out of the reason');
  if (!['artist', 'founder'].includes(b.requested_by)) throw new Bad('Say who asked for the correction: the artist or you');
  if (b.confirm !== true) throw new Bad('Confirm the correction before saving');
  const eff = effectiveRows(rows, await corrections(env, artistId));
  if (eff.every(r => (r[field] ?? null) === value)) throw new Bad('That is already the recorded value');
  const group = rid('cg'), at = now();
  await env.DB.batch(eff.map(r => env.DB.prepare(`INSERT INTO acceptance_corrections (id, acceptance_id, artist_id, correction_group, field, previous_value, corrected_value, reason,
      requested_by, corrected_by, corrected_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind(rid('cor'), r.id, artistId, group, field, r[field] ?? null, value, reason, b.requested_by, founder, at)));
  await audit(env, founder, 'founder', 'acceptance_corrected', artistId, { event: b.event_id, field, group, requested_by: b.requested_by });
  return { correction_group: group, corrected_at: at, rows: eff.length };
}

/* ---------------------------------------------------------------- ending participation (founder decision 6 Nov 2026)
   The artist may ask to leave at any time (Studio or email). The founder ends participation: from that moment the
   artist's pending submissions are withdrawn, nothing of theirs waits to publish, their gallery is queued for removal from
   plotnua.ie (licence 6.1: within 14 days), sign-in and enquiries stop, and the deletion dates are fixed:
     12 months after ending  original photographs, Studio account details, works and drafts (licence 6.5; privacy notice)
     6 years after ending    acceptance records, corrections, the enquiry log and the publication record (agreement 11.2)
   Deletion runs only when PARTICIPATION_DELETION is 'on' (off by default: switching it on is a release step). Every step
   is scoped to the one artist and recorded in participation_events and the audit log. Published web images remain in the
   private repository history and its audit branches (licence 6.6): listed for the founder, never touched automatically. */
const ENDING = { removal_days: 14, originals_months: 12, records_years: 6 };
const plusMonths = (iso, n) => { const d = new Date(iso); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString(); };
async function participationEvents(env, artistId) {
  try { return await all(env, 'SELECT * FROM participation_events WHERE artist_id = ? ORDER BY at, id', artistId); } catch { return null; }
}
async function participation(env, a) {
  const ev = await participationEvents(env, a.id);
  if (!ev) return { installed: false };
  const ended = ev.find(e => e.kind === 'ended') || null;
  const reqs = ev.filter(e => e.kind === 'leave_requested'), wd = ev.filter(e => e.kind === 'leave_request_withdrawn');
  const lastReq = reqs[reqs.length - 1], lastWd = wd[wd.length - 1];
  const request = lastReq && (!lastWd || lastWd.at < lastReq.at) ? { at: lastReq.at, actor: lastReq.actor, reason: lastReq.reason, due: new Date(Date.parse(lastReq.at) + ENDING.removal_days * 86400_000).toISOString() } : null;
  const out = { installed: true, request: ended ? null : request, ended: null, events: ev };
  if (!ended) return out;
  const d = JSON.parse(ended.detail || '{}');
  const from = d.notice_at || ended.at;   // agreement 10.1: the 14 days, the 12 months and the six years run from when the artist told PlotArt
  const rq = d.removal_queue ? await one(env, 'SELECT id, status, updated_at FROM publish_queue WHERE id = ?', d.removal_queue) : null;
  const ret = await one(env, 'SELECT * FROM record_retention WHERE artist_id = ?', a.id);
  const orig = ev.find(e => e.kind === 'originals_deleted');
  const stored = await one(env, "SELECT COUNT(*) AS n FROM images WHERE artist_id = ? AND r2_key <> 'erased'", a.id);
  const counts = { images: stored.n, works: (await one(env, 'SELECT COUNT(*) AS n FROM artworks WHERE artist_id = ?', a.id)).n,
    acceptances: (await one(env, 'SELECT COUNT(*) AS n FROM agreement_acceptances WHERE artist_id = ?', a.id)).n,
    enquiry_log: (await one(env, 'SELECT COUNT(*) AS n FROM enquiry_log WHERE artist_id = ?', a.id)).n,
    versions: (await one(env, 'SELECT COUNT(*) AS n FROM versions WHERE artist_id = ?', a.id)).n };
  const nowIso = now(), removalDue = new Date(Date.parse(from) + ENDING.removal_days * 86400_000).toISOString();
  out.ended = { at: ended.at, notice_at: from, by: ended.actor, reason: ended.reason, source: d.source || null, counts, schedule: [
    { key: 'gallery', what: 'Public gallery, artwork pages and Virtual Gallery card on plotnua.ie', rule: `Removed within ${ENDING.removal_days} days (licence 6.1)`, due: removalDue,
      state: !d.removal_queue ? 'not_published' : rq && rq.status === 'published' ? 'done' : nowIso > removalDue ? 'overdue' : 'pending', done_at: rq && rq.status === 'published' ? rq.updated_at : null, queue: rq },
    { key: 'originals', what: `Original photographs in Studio storage (${counts.images} now), Studio profile and contact details, works and drafts`, rule: `${ENDING.originals_months} months after ending (licence 6.5; privacy notice), or sooner on request`,
      due: plusMonths(from, ENDING.originals_months), state: orig ? 'done' : nowIso >= plusMonths(from, ENDING.originals_months) ? (env.PARTICIPATION_DELETION === 'on' ? 'due' : 'due_job_off') : 'scheduled', done_at: orig ? orig.at : null },
    { key: 'records', what: `Acceptance records and corrections (${counts.acceptances}), enquiry log (${counts.enquiry_log}), publication record (${counts.versions} versions), this ending record`, rule: `${ENDING.records_years} years after ending (agreement 11.2 and 5.5)`,
      due: ret ? ret.delete_after : null, state: ret && nowIso >= ret.delete_after ? (env.PARTICIPATION_DELETION === 'on' ? 'due' : 'due_job_off') : 'scheduled', done_at: null },
    { key: 'history', what: 'Web versions of published photographs in the website repository history (publicly viewable on GitHub)', rule: 'Kept and not used for anything else (licence 6.6; privacy notice V16 describes the history accurately); removing them would need a history rewrite your release rules forbid', due: null, state: 'manual',
      branches: `content/plotart-${a.id}-v*` },
    { key: 'others', what: 'Copies made by others (search engine caches, screenshots, shares)', rule: 'Outside PlotArt’s control (licence 6.8): ask search engines to refresh', due: null, state: 'manual' },
    ...(a.application_ref ? [{ key: 'application', what: `${a.application_ref.startsWith('PA-AP-') ? 'PlotArt' : 'Founding 25'} application images (${a.application_ref})`, rule: 'Erase from Applications when no longer needed', due: null, state: 'manual' }] : []),
  ] };
  return out;
}
async function requestLeave(env, artist, b) {
  const a = await one(env, 'SELECT * FROM artists WHERE id = ?', artist.id);
  const pt = await participation(env, a);
  if (!pt.installed) throw new Bad('Please email hello@plotnua.ie to leave PlotArt.', 503);
  if (pt.request) throw new Bad('Your request to leave has already been received.', 409);
  if (b.confirm !== true) throw new Bad('Tick the box to confirm that you want to leave PlotArt');
  const reason = b.reason ? L.text(b.reason, 2, 280, 'Your reason', { optional: true }) : null;
  await env.DB.prepare('INSERT INTO participation_events (id, artist_id, kind, at, actor, reason, detail) VALUES (?,?,?,?,?,?,?)').bind(rid('pe'), a.id, 'leave_requested', now(), artist.email, reason, null).run();
  await audit(env, artist.email, 'artist', 'leave_requested', a.id, {});
  return { requested: true };
}
async function withdrawLeave(env, artist) {
  const a = await one(env, 'SELECT * FROM artists WHERE id = ?', artist.id);
  const pt = await participation(env, a);
  if (!pt.installed || !pt.request) throw new Bad('There is no request to withdraw', 409);
  await env.DB.prepare('INSERT INTO participation_events (id, artist_id, kind, at, actor, reason, detail) VALUES (?,?,?,?,?,?,?)').bind(rid('pe'), a.id, 'leave_request_withdrawn', now(), artist.email, null, null).run();
  await audit(env, artist.email, 'artist', 'leave_request_withdrawn', a.id, {});
  return { withdrawn: true };
}
async function endParticipation(env, founder, artistId, b) {
  const a = await one(env, 'SELECT * FROM artists WHERE id = ?', artistId);
  if (!a) throw new Bad('Artist not found', 404);
  const pt = await participation(env, a);
  if (!pt.installed) throw new Bad('Ending participation needs migration 0005.', 503);
  if (pt.ended) throw new Bad('Participation has already ended for this artist', 409);
  if (String(b.confirm_name || '').trim() !== a.display_name) throw new Bad(`Type the artist’s name exactly (${a.display_name}) to confirm`);
  const source = b.source === 'artist_request' ? 'artist_request' : b.source === 'founder' ? 'founder' : null;
  if (!source) throw new Bad('Say whether the artist asked to leave or you are ending it');
  const reason = String(b.reason || '').trim();
  if (reason.length < 10 || reason.length > 280) throw new Bad('Give the reason (10–280 characters)');
  const at = now();
  // When the artist told PlotArt (agreement 10.1): their Studio request, or the date of their email (Irish date), never
  // later than now. The founder ending it is the moment itself.
  let noticeAt = at;
  if (source === 'artist_request') {
    if (b.told_on) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.told_on)) || AG.addDays(String(b.told_on), 0) !== String(b.told_on)) throw new Bad('Enter the date the artist told PlotArt');
      noticeAt = AG.dublinMidnightUtc(String(b.told_on));
      if (noticeAt > at) throw new Bad('That date is in the future');
      if (Date.parse(at) - Date.parse(noticeAt) > 90 * 86400_000) throw new Bad('That date is more than 90 days ago: check it');
    } else if (pt.request) noticeAt = pt.request.at;
  }
  const lv = await latestVersion(env, a.id);
  const visible = (await all(env, VISIBLE_SQL)).some(r => r.artist_id === a.id);
  const pending = (await all(env, "SELECT id FROM publish_queue WHERE artist_id = ? AND status IN ('awaiting_founder','ready')", a.id)).length;
  const stmts = [
    env.DB.prepare("UPDATE submissions SET status='withdrawn', decided_at=? WHERE artist_id=? AND status='pending'").bind(at, a.id),
    env.DB.prepare("UPDATE publish_queue SET status='superseded', updated_at=? WHERE artist_id=? AND status IN ('awaiting_founder','ready')").bind(at, a.id),
  ];
  let removal = null;
  if (lv && (visible || pending || await one(env, "SELECT id FROM publish_queue WHERE artist_id=? AND status IN ('exporting','published') AND kind<>'remove' LIMIT 1", a.id))) {
    const v = lv.version + 1; removal = rid('q');
    stmts.push(env.DB.prepare('INSERT INTO versions (artist_id, version, snapshot, source, created_at) VALUES (?,?,?,?,?)').bind(a.id, v, JSON.stringify({ ...lv.snap, works: [] }), 'ended', at),
      env.DB.prepare('INSERT INTO publish_queue (id, artist_id, version, kind, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?)').bind(removal, a.id, v, 'remove', 'ready', at, at));
  }
  stmts.push(
    env.DB.prepare("UPDATE artists SET account_status='ended', updated_at=? WHERE id=?").bind(at, a.id),
    env.DB.prepare('INSERT INTO participation_events (id, artist_id, kind, at, actor, reason, detail) VALUES (?,?,?,?,?,?,?)')
      .bind(rid('pe'), a.id, 'ended', at, founder, reason, JSON.stringify({ source, notice_at: noticeAt, removal_queue: removal, pending_superseded: pending })),
    env.DB.prepare('INSERT INTO record_retention (artist_id, ended_at, delete_after, recorded_by, recorded_at) VALUES (?,?,?,?,?)')
      .bind(a.id, noticeAt, plusMonths(noticeAt, ENDING.records_years * 12), founder, at));
  await env.DB.batch(stmts);
  const publish = removal ? await requestGalleryPublish(env) : 'none';
  await audit(env, founder, 'founder', 'participation_ended', a.id, { source, removal_queue: removal, publish });
  return { ended_at: at, notice_at: noticeAt, removal_queue: removal, publish };
}
/* Stage 1 (12 months, or sooner on request): originals and the Studio account's personal content. Only for an ENDED artist. */
async function eraseOriginals(env, artistId, actor, why) {
  const a = await one(env, "SELECT * FROM artists WHERE id = ? AND account_status = 'ended'", artistId);
  const ev = await participationEvents(env, artistId);
  if (!a || !ev || !ev.some(e => e.kind === 'ended')) throw new Bad('Only an artist whose participation has ended', 409);
  if (ev.some(e => e.kind === 'originals_deleted')) throw new Bad('Already deleted', 409);
  const imgs = await all(env, 'SELECT id, r2_key, preview_key FROM images WHERE artist_id = ?', artistId);
  let objects = 0;
  for (const i of imgs) {
    if (i.r2_key && i.r2_key !== 'erased') { await env.IMAGES.delete(i.r2_key); objects++; }
    if (i.preview_key) { await env.IMAGES.delete(i.preview_key); objects++; }
  }
  const works = (await one(env, 'SELECT COUNT(*) AS n FROM artworks WHERE artist_id = ?', artistId)).n;
  const ofc = await commissionsInstalled(env), exh = await exhibitionsInstalled(env);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM images WHERE artist_id = ?').bind(artistId),
    env.DB.prepare('DELETE FROM artworks WHERE artist_id = ?').bind(artistId),
    env.DB.prepare('DELETE FROM submissions WHERE artist_id = ?').bind(artistId),
    env.DB.prepare(`UPDATE artists SET email=?, practice=NULL, medium=NULL, county=NULL, county_public=0, statement=NULL, bio=NULL, website=NULL, instagram=NULL,
      portrait_image_id=NULL, below_min_since=NULL, application_ref=NULL, updated_at=? WHERE id=? AND account_status='ended'`).bind(`ended-${artistId}@deleted.invalid`, now(), artistId),
    // Open for Commissions resets with the other profile details (only once migration 0011 has added the column)
    ...(ofc ? [env.DB.prepare("UPDATE artists SET open_for_commissions=0 WHERE id=? AND account_status='ended'").bind(artistId)] : []),
    // Exhibitions & Achievements is cleared with the other profile details (only once migration 0026 has added the column)
    ...(exh ? [env.DB.prepare("UPDATE artists SET exhibitions=NULL WHERE id=? AND account_status='ended'").bind(artistId)] : []),
    env.DB.prepare('INSERT INTO participation_events (id, artist_id, kind, at, actor, reason, detail) VALUES (?,?,?,?,?,?,?)')
      .bind(rid('pe'), artistId, 'originals_deleted', now(), actor, why, JSON.stringify({ images: imgs.length, storage_objects: objects, works })),
  ]);
  const opportunities = await O.eraseFor(env, artistId);   // the artist's own Opportunities & delivery answers (absent table: skipped)
  await audit(env, actor, actor === 'scheduler' ? 'system' : 'founder', 'originals_deleted', artistId, { images: imgs.length, storage_objects: objects, works, opportunities, why });
  return { images: imgs.length, storage_objects: objects, works, opportunities };
}
/* Stage 2 (6 years): every remaining record of the artist, then the artist row. The append-only guards allow this only
   once record_retention.delete_after has passed. */
async function deleteRecords(env, artistId) {
  const ret = await one(env, 'SELECT * FROM record_retention WHERE artist_id = ?', artistId);
  if (!ret || now() < ret.delete_after) throw new Bad('The retention period has not ended', 409);
  const ev = await participationEvents(env, artistId);
  if (!ev.some(e => e.kind === 'originals_deleted')) await eraseOriginals(env, artistId, 'scheduler', 'with the six-year deletion');
  // Art for Hire records (migration 0007) go BEFORE record_retention: their append-only guards allow deletion only while
  // the artist's retention row still shows the period has ended (Stage 3B-1 finding). Absent tables are skipped.
  const versionTables = await all(env, "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('artist_agreement_versions','artist_agreement_r4_offers')");
  const t = [...versionTables.map(x => x.name), ...(await O.recordTables(env)), ...((await termsInstalled(env)) ? ['gallery_agreement_acceptances', 'artist_terms'] : []), 'acceptance_corrections', 'agreement_acceptances', 'enquiry_log', 'enquiries', 'versions', 'publish_queue', 'gallery_positions', 'participation_events',
    ...(await H.recordTables(env)), 'record_retention'];
  await env.DB.batch([...t.map(x => env.DB.prepare(`DELETE FROM ${x} WHERE artist_id = ?`).bind(artistId)), env.DB.prepare("DELETE FROM artists WHERE id = ? AND account_status = 'ended'").bind(artistId),
    env.DB.prepare('DELETE FROM audit WHERE artist_id = ?').bind(artistId)]);   // the artist's audit trail goes with their records
  await audit(env, 'scheduler', 'system', 'records_deleted', artistId, { tables: t.length + 1 });
  return true;
}
async function runDeletionSchedule(env) {
  const out = { originals: 0, records: 0, enabled: env.PARTICIPATION_DELETION === 'on' };
  if (!out.enabled) return out;
  let ended;
  try { ended = await all(env, "SELECT e.artist_id, COALESCE(json_extract(e.detail, '$.notice_at'), e.at) AS at FROM participation_events e WHERE e.kind = 'ended'"); } catch { return out; }
  for (const e of ended) {
    const done = await one(env, "SELECT id FROM participation_events WHERE artist_id = ? AND kind = 'originals_deleted'", e.artist_id);
    if (!done && now() >= plusMonths(e.at, ENDING.originals_months)) { await eraseOriginals(env, e.artist_id, 'scheduler', `${ENDING.originals_months} months after ending`); out.originals++; }
  }
  for (const r of await all(env, 'SELECT artist_id, delete_after FROM record_retention')) {
    if (now() >= r.delete_after) { await deleteRecords(env, r.artist_id); out.records++; }
  }
  return out;
}
async function participationAdmin(env) {
  const artists = applyOpenFoundingNumbers(await all(env, 'SELECT * FROM artists ORDER BY display_name'), await openFoundingNumbers(env));
  const rows = [];
  for (const a of artists) {
    const pt = await participation(env, a);
    if (!pt.installed) return { installed: false, items: [], deletion_enabled: env.PARTICIPATION_DELETION === 'on' };
    rows.push({ id: a.id, display_name: a.display_name, account_status: a.account_status, founding: !!a.founding, founding_number: a.founding_number, request: pt.request, ended: pt.ended,
      events: pt.events.map(e => ({ kind: e.kind, at: e.at, actor: e.kind === 'leave_requested' || e.kind === 'leave_request_withdrawn' ? 'artist' : e.actor, reason: e.reason })) });
  }
  return { installed: true, deletion_enabled: env.PARTICIPATION_DELETION === 'on', rules: ENDING, items: rows };
}

/* ---------------------------------------------------------------- artist: profile and artworks */
const PROFILE = {
  display_name: v => L.text(v, 2, 80, 'Your name'),
  practice: v => L.text(v, 2, 60, 'Your practice', { optional: true }),
  medium: v => { if (v && !L.MEDIA.includes(v)) throw new Bad('Choose a medium from the list'); return v || null; },
  county: v => { if (v && !L.COUNTIES.includes(v)) throw new Bad('Choose a county from the list'); return v || null; },
  county_public: v => (v ? 1 : 0),
  statement: v => L.text(v, 10, 400, 'Your statement', { optional: true }),
  bio: v => L.text(v, 40, 2802, 'Your biography', { optional: true }),
  exhibitions: v => L.exhibitionsText(v),   // optional; full review, like the biography
  website: v => { if (!v) return null; if (!/^https:\/\/[^\s<>"']{4,200}$/.test(v)) throw new Bad('Your website must be a full https:// link'); return v; },
  instagram: v => { if (!v) return null; const h = String(v).replace(/^@/, ''); if (!/^[A-Za-z0-9._]{1,30}$/.test(h)) throw new Bad('Your Instagram name can use letters, numbers, dots and underscores'); return h; },
};
const WORK = {
  title: v => L.text(v, 1, 120, 'Title', { optional: true }),
  year: v => L.num(v, 1900, 2100, 'Year', { optional: true, int: true }),
  medium: v => L.text(v, 2, 120, 'Medium', { optional: true }),
  materials: v => L.text(v, 2, 160, 'Materials', { optional: true }),
  h_cm: v => L.num(v, 1, 2000, 'Height (cm)', { optional: true }),
  w_cm: v => L.num(v, 1, 2000, 'Width (cm)', { optional: true }),
  d_cm: v => L.num(v, 0.1, 2000, 'Depth (cm)', { optional: true }),
  price_eur: v => L.num(v, 1, 1000000, 'Price (€)', { optional: true, int: true }),
  price_on_request: v => (v ? 1 : 0),
  framing_option: v => { if (v === null || v === '') return null; if (!L.FRAMING_OPTIONS.includes(v)) throw new Bad('Choose a framing option from the list'); return v; },
  description: v => L.text(v, 10, 1200, 'Description', { optional: true }),
  ai_involvement: v => { if (v && !L.AI.includes(v)) throw new Bad('Answer the AI question'); return v || null; },
  ai_note: v => L.text(v, 10, 400, 'AI disclosure', { optional: true }),
};
function clean(spec, body) {
  const out = {};
  for (const [k, v] of Object.entries(body || {})) {
    if (!(k in spec)) throw new Bad(`Unknown field ${k}`);
    out[k] = spec[k](v);
  }
  return out;
}
async function ownWork(env, artist, id) {
  const w = await one(env, 'SELECT * FROM artworks WHERE id = ? AND artist_id = ?', id, artist.id);
  if (!w) throw new Bad('Not found', 404);
  return w;
}
async function ownImage(env, artist, id) {
  const i = await one(env, 'SELECT * FROM images WHERE id = ? AND artist_id = ? AND deleted_at IS NULL', id, artist.id);
  if (!i) throw new Bad('Not found', 404);
  return i;
}

/* Instant changes (availability, removal, order) reach the live gallery without review: a new version is made with ONLY
   those fields applied, and queued (auto-published when INSTANT_AUTOPUBLISH is on).

   What the update is built on (publication lifecycle audit, 30 Nov 2026):
   - normally the LIVE (published) version, so an automatic update can never carry anything that is not already on the
     website: no unpublished profile text, artwork detail, price or photograph travels without the founder;
   - when founder-approved content is waiting for the founder's Publish (or its publication failed), the update joins it:
     one combined version, queued for the founder (kind 'reviewed', awaiting_founder) in place of the older one, so the
     founder publishes both together and an older version can never overwrite the newer availability;
   - when approved content is already being published (ready/exporting), the update is built on it and queued behind it,
     exactly as before.
   An older update still waiting for the founder is superseded, never published after a newer one. */
const STALL_MINUTES = 30;   // a publishing run finishes in minutes; this long with no result means it was interrupted
const STALL_REQUEUES = 2;   // automatic re-sends of a stalled publication before it is shown to the founder as failed
async function liveSnapshot(env, artistId) {
  const n = await liveVersion(env, artistId);
  const v = n && await one(env, 'SELECT * FROM versions WHERE artist_id=? AND version=?', artistId, n);
  return v ? { ...v, snap: JSON.parse(v.snapshot) } : null;
}
// The newest version that is live or an automatic update on its way (waiting, ready or exporting): by construction the live
// gallery plus instant changes only. Building on it keeps updates in order (a withdrawal on its way is never undone by a
// later update built on the older live version).
async function instantBaseSnapshot(env, artistId, live) {
  const r = await one(env, `SELECT version FROM publish_queue WHERE artist_id=? AND version>=? AND kind='instant' AND status IN ('awaiting_founder','ready','exporting')
    ORDER BY version DESC LIMIT 1`, artistId, live ? live.version : 0);
  const v = r && await one(env, 'SELECT * FROM versions WHERE artist_id=? AND version=?', artistId, r.version);
  return v ? { ...v, snap: JSON.parse(v.snapshot) } : live;
}
async function instant(env, artist, actor, what) {
  const lv = await latestVersion(env, artist.id);
  if (!lv) return null;
  const d = await load(env, artist.id);
  const work = L.snapshot(d.artist, d.works, d.images);
  const live = await liveSnapshot(env, artist.id);
  const above = live ? live.version : 0;
  const held = await one(env, "SELECT id, version, status FROM publish_queue WHERE artist_id=? AND kind='reviewed' AND status IN ('awaiting_founder','failed') AND version>? ORDER BY version DESC LIMIT 1", artist.id, above);
  const moving = await one(env, "SELECT id FROM publish_queue WHERE artist_id=? AND kind='reviewed' AND status IN ('ready','exporting') AND version>? LIMIT 1", artist.id, above);
  let base, route;
  if (held && !moving) { base = lv; route = 'with_approved'; }
  else if (moving || !live) { base = lv; route = 'after_approved'; }
  else { base = await instantBaseSnapshot(env, artist.id, live); route = 'from_live'; }
  if (route === 'after_approved' && !moving && !live) return null;   // nothing live and nothing approved: it travels with the first submission
  const next = L.applyInstant(base.snap, work);
  if (JSON.stringify(next) === JSON.stringify(lv.snap)) return null;
  // no artwork detail, price or photograph beyond what the update is built on (defence in depth: applyInstant guarantees it;
  // a location withdrawal is the one profile change it may carry, and the website's instant boundary checks that too)
  if (L.changes(base.snap, next).some(c => c.work && c.tier !== 'instant')) throw new Bad('This update would change more than availability, removal or order', 500);
  const v = lv.version + 1;
  const combined = route === 'with_approved';
  const auto = !combined && env.INSTANT_AUTOPUBLISH === 'true' && !T.isTest(env, artist.id);   // a test account is never sent to the website
  const detail = combined ? `Approved changes (version ${held.version}) waiting for you to publish, together with the artist’s newer update: ${what}` : null;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO versions (artist_id, version, snapshot, source, created_at, ai_decisions) VALUES (?,?,?,?,?,?)')
      .bind(artist.id, v, JSON.stringify(next), 'instant', now(), lv.ai_decisions || null),
    env.DB.prepare("UPDATE publish_queue SET status='superseded', updated_at=? WHERE artist_id=? AND kind='instant' AND status='awaiting_founder'").bind(now(), artist.id),
    ...(combined ? [env.DB.prepare("UPDATE publish_queue SET status='superseded', updated_at=? WHERE id=? AND status IN ('awaiting_founder','failed')").bind(now(), held.id)] : []),
    env.DB.prepare('INSERT INTO publish_queue (id, artist_id, version, kind, status, detail, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
      .bind(rid('q'), artist.id, v, combined ? 'reviewed' : 'instant', auto ? 'ready' : 'awaiting_founder', detail, now(), now()),
  ]);
  // publish at once only when the founder has switched this on (instant updates are pre-authorised; default: the schedule)
  const publish = auto && env.INSTANT_PUBLISH_DISPATCH === 'true' ? await requestGalleryPublish(env) : combined ? 'held_for_founder' : 'scheduled';
  await audit(env, actor, 'artist', 'instant_change', artist.id, { what, version: v, publish, route, ...(combined ? { joins_approved_version: held.version } : {}) });
  return v;
}

async function upload(req, env, artist, { artworkId = null, role }) {
  const buf = await req.arrayBuffer();
  if (buf.byteLength > L.MAX_BYTES) throw new Bad('The file is over 30 MB.', 413);
  const u8 = new Uint8Array(buf);
  const c = L.checkImage(u8, { portrait: role === 'portrait', minLong: minLong(env) });
  if (!c.fmt || c.blocks.length) return json({ ok: false, blocks: c.blocks, warns: c.warns }, 422);
  const sha = await L.sha256(buf);
  const same = await all(env, 'SELECT artist_id, artwork_id FROM images WHERE sha256 = ? AND deleted_at IS NULL', sha);
  const mine = same.filter(x => x.artist_id === artist.id);
  if (mine.some(x => x.artwork_id === artworkId && role !== 'portrait')) return json({ ok: false, blocks: ['You have already uploaded this exact photograph for this artwork.'], warns: [] }, 422);
  if (mine.length) c.warns.push('You have used this exact photograph for another artwork too.');
  const flags = same.some(x => x.artist_id !== artist.id) ? ['DUPLICATE_OF_OTHER_ARTIST'] : [];   // never revealed to the artist
  const id = rid('i');
  const key = `originals/${artist.id}/${id}`;
  await env.IMAGES.put(key, buf, { httpMetadata: { contentType: `image/${c.fmt}` }, customMetadata: { sha256: sha } });
  if (role === 'main' || role === 'portrait') {
    const old = role === 'portrait' ? await all(env, "SELECT id FROM images WHERE artist_id=? AND role='portrait' AND deleted_at IS NULL", artist.id)
      : await all(env, "SELECT id FROM images WHERE artist_id=? AND artwork_id=? AND role='main' AND deleted_at IS NULL", artist.id, artworkId);
    for (const o of old) await env.DB.prepare('UPDATE images SET deleted_at=? WHERE id=?').bind(now(), o.id).run();
  } else {
    const n = await one(env, "SELECT COUNT(*) AS n FROM images WHERE artist_id=? AND artwork_id=? AND role='view' AND deleted_at IS NULL", artist.id, artworkId);
    if (n.n >= L.MAX_VIEWS) { await env.IMAGES.delete(key); throw new Bad('Up to 3 extra views per artwork'); }
  }
  const prev = role === 'portrait' ? null : await one(env, "SELECT alt, photographer, photo_credit FROM images WHERE artist_id=? AND artwork_id=? AND deleted_at IS NOT NULL AND role=? ORDER BY deleted_at DESC LIMIT 1", artist.id, artworkId, role);
  await env.DB.prepare(`INSERT INTO images (id, artist_id, artwork_id, role, r2_key, sha256, bytes, width, height, format, alt, photographer, photo_credit, checks, ord, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, artist.id, artworkId, role, key, sha, buf.byteLength, c.dims.w, c.dims.h, c.fmt,
    prev?.alt || null, prev?.photographer || null, prev?.photo_credit || null, JSON.stringify({ blocks: [], warns: c.warns, flags }), Date.now() % 1e9, now()).run();
  if (role === 'portrait') await env.DB.prepare('UPDATE artists SET portrait_image_id=?, updated_at=? WHERE id=?').bind(id, now(), artist.id).run();
  await audit(env, artist.email, 'artist', 'image_upload', artist.id, { id, role, artworkId, bytes: buf.byteLength, w: c.dims.w, h: c.dims.h, flags });
  return json({ ok: true, id, warns: c.warns, width: c.dims.w, height: c.dims.h });
}

async function submit(env, artist, body) {
  const d = await load(env, artist.id);
  const snap = L.snapshot(d.artist, d.works, d.images);
  const lv = await latestVersion(env, artist.id);
  const cs = L.changes(lv && lv.snap, snap).filter(c => c.tier !== 'instant');
  // A refused attempt is recorded too (18 Nov 2026: an artist believed she had submitted; nothing showed whether she had
  // tried), so the founder can see an attempt and why it did not go through. Nothing else changes.
  if (!cs.length) { await audit(env, artist.email, 'artist', 'submit_refused', artist.id, { reason: 'no_changes' }); throw new Bad('There are no changes to submit'); }
  // Founding Artist Agreement (development 6 Nov 2026): a FULL submission (always the case for a first publication) needs
  // the current texts accepted in Studio first (POST /api/agreement/accept). A quick-check submission from an artist who
  // already holds a licence the publishing pipeline accepts is never blocked. Nothing is accepted on submission any more.
  const ag = await agreementState(env, d.artist);
  const licence = ag.accepted || (L.tierOf(cs) !== 'full' && !!ag.licence && AG.PUBLISHABLE_LICENCES.includes(ag.licence.version));
  const problems = L.readiness(snap, { founding: !!d.artist.founding, programme: ag.programme, firstPublication: !lv, licenceOk: licence, imageBlocks: blocked(d.images) });
  if (problems.length) { await audit(env, artist.email, 'artist', 'submit_refused', artist.id, { reason: 'not_ready', problems }); return json({ ok: false, problems }, 422); }
  await env.DB.prepare("UPDATE submissions SET status='withdrawn', decided_at=? WHERE artist_id=? AND status='pending'").bind(now(), artist.id).run();
  const id = rid('s');
  const note = L.text(body.note, 2, 600, 'Your note', { optional: true });
  await env.DB.prepare('INSERT INTO submissions (id, artist_id, created_at, tier, status, note, snapshot, changes, base_version) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id, artist.id, now(), L.tierOf(cs), 'pending', note, JSON.stringify(snap), JSON.stringify(cs), lv ? lv.version : 0).run();
  await audit(env, artist.email, 'artist', 'submit', artist.id, { id, tier: L.tierOf(cs), changes: cs.length });
  return json({ ok: true, id, tier: L.tierOf(cs) });
}

/* ---------------------------------------------------------------- preview */
function previewPkg(snap, images) {
  const dims = Object.fromEntries(images.map(i => [i.id, i]));
  // The preview serves the browser-made preview copy (long side at most 1600 px, made in ui/studio.js with exactly this
  // rounding) when there is one, otherwise the original. The srcset width must describe THAT file: describing the
  // original's width made browsers shrink the picture by original/1600 (Uisce Salach V, 7200 px, showed at ~22%; 12 Nov 2026).
  const served = d => { if (!d) return [undefined, undefined]; if (!d.preview_key) return [d.width, d.height];
    const s = Math.min(1, 1600 / Math.max(d.width, d.height)); return [Math.round(d.width * s), Math.round(d.height * s)]; };
  const fix = i => { if (!i) return i; const [pw, ph] = served(dims[i.id]); return { ...i, pw, ph }; };
  return {
    artist: { ...snap.artist, county: snap.artist.county_public ? snap.artist.county : null, portrait: fix(snap.artist.portrait) },
    works: snap.works.filter(w => w.images.some(i => i.role === 'main')).map(w => ({ ...w, title: w.title || 'Untitled', medium: w.medium || '', images: w.images.map(fix) })),
  };
}
function previewRoute(path, pkg, bar) {
  const works = shown(pkg);
  if (path === '' || path === 'index.html') return html(previewPage(`${pkg.artist.display_name} · preview`, artistBody(pkg), bar));
  const i = works.findIndex(w => `${w.slug}.html` === path);
  if (i < 0) return html('Not found', 404);
  return html(previewPage(`${works[i].title} · preview`, artworkBody(pkg, works[i], works[i - 1], works[i + 1]), bar));
}
async function previewImage(env, img) {
  const o = await env.IMAGES.get(img.preview_key || img.r2_key);
  if (!o) return res('Not found', 'text/plain', 404);
  return new Response(o.body, { headers: { 'Content-Type': img.preview_key ? 'image/jpeg' : `image/${img.format}`, ...SEC, 'Cache-Control': 'private, max-age=300' } });
}

/* ---------------------------------------------------------------- founder */
/* ---- Gallery order (founder decision 31 Oct 2026). Display positions 01-25 in the public Virtual Gallery, set only by
   the founder. A position holds an artist or a reservation (with a private note that is never exported). An artist's
   permanent Founding Artist number is separate and never changes when the order changes. */
const POSITIONS = 25;
// An artist is visible to the pipeline only while a gallery is published or being published (not removed).
const VISIBLE_SQL = `SELECT q.artist_id FROM publish_queue q WHERE q.status IN ('exporting','published')
  AND q.version = (SELECT MAX(q2.version) FROM publish_queue q2 WHERE q2.artist_id = q.artist_id AND q2.status IN ('exporting','published'))
  AND q.kind <> 'remove'`;
// Internal test accounts (Report 34, 26 Nov 2026): never visible to the publishing pipeline, Featured Artists, gallery
// contents or gallery targets, whatever their publish history. The founder's own screens keep the true state (VISIBLE_SQL).
const pubSql = env => { const ids = T.testIds(env).map(i => i.replace(/[^0-9a-z]/g, '')).filter(Boolean);
  return ids.length ? `${VISIBLE_SQL} AND q.artist_id NOT IN (${ids.map(i => `'${i}'`).join(',')})` : VISIBLE_SQL; };
async function galleryOrder(env) {
  let rows = await all(env, `SELECT g.position, g.artist_id, g.reserved, g.note, g.updated_at, a.display_name, a.slug, a.founding, a.founding_number, a.account_status
    FROM gallery_positions g LEFT JOIN artists a ON a.id = g.artist_id ORDER BY g.position`);
  const openNumbers = await openFoundingNumbers(env);
  rows = applyOpenFoundingNumbers(rows, openNumbers);
  const visible = new Set((await all(env, VISIBLE_SQL)).map(r => r.artist_id));
  const by = new Map(rows.map(r => [r.position, r]));
  const positions = [];
  for (let n = 1; n <= POSITIONS; n++) {
    const r = by.get(n);
    positions.push(!r ? { position: n, state: 'open' } : r.reserved ? { position: n, state: 'reserved', note: r.note || '' }
      : { position: n, state: 'artist', artist_id: r.artist_id, display_name: r.display_name, slug: r.slug, founding: !!r.founding,
          founding_number: r.founding_number, live: visible.has(r.artist_id) });
  }
  const placed = new Set(rows.filter(r => r.artist_id).map(r => r.artist_id));
  const artists = applyOpenFoundingNumbers((await all(env, `SELECT id, display_name, slug, founding, founding_number, account_status, first_published_at FROM artists
    WHERE account_status IN ('invited','active') ORDER BY founding DESC, display_name`)), openNumbers)
    .map(a => ({ ...a, founding: !!a.founding, live: visible.has(a.id), placed: placed.has(a.id) }));
  return { positions, artists };
}
// What the publishing pipeline sees: position, the gallery address of a published (or publishing) artist, or reserved.
async function pipelineOrder(env) {
  const rows = await all(env, 'SELECT g.position, g.artist_id, g.reserved, a.slug FROM gallery_positions g LEFT JOIN artists a ON a.id = g.artist_id ORDER BY g.position');
  const visible = new Set((await all(env, pubSql(env))).map(r => r.artist_id));
  const positions = rows.map(r => ({ position: r.position, slug: r.artist_id && visible.has(r.artist_id) ? r.slug : null, reserved: !!r.reserved }));
  const placed = new Set(rows.map(r => r.artist_id).filter(Boolean));
  const extra = (await all(env, `SELECT id, slug FROM artists WHERE id IN (${pubSql(env)}) ORDER BY COALESCE(first_published_at, '9999'), created_at, id`))
    .filter(a => !placed.has(a.id)).map(a => a.slug);
  return { positions, extra };
}
// First publication of a Founding Artist with no position: the lowest position that is neither taken nor reserved.
// Never moves anyone; never takes a reserved position; does nothing when all 25 are taken.
// Founding Artist Agreement (development 6 Nov 2026), shared by Publish and Retry publishing. Availability, withdrawal,
// order and removal are never held up. Reviewed content: a FIRST publication needs the current texts accepted; an artist
// who is already published and has not accepted yet is published only after the founder confirms the warning.
async function agreementGate(env, q, req) {
  if (q.kind !== 'reviewed') return { warned: false };
  const a = await one(env, 'SELECT * FROM artists WHERE id=?', q.artist_id);
  const ag = await agreementState(env, a);
  const first = !a.first_published_at && !(await one(env, "SELECT id FROM publish_queue WHERE artist_id=? AND status IN ('published','superseded') AND kind<>'remove' LIMIT 1", a.id));
  if (!ag.accepted && first) throw new Bad(`${a.display_name} has not accepted the ${AG.PROGRAMME_NAME[ag.programme]} yet, so their gallery can’t be published for the first time. They accept it in PlotArt Studio.`, 409);
  if (ag.accepted) return { warned: false };
  const b = await req.json().catch(() => ({}));
  if (b.confirm_without_agreement !== true) return { response: json({ ok: false, needs_confirmation: true, error: `${a.display_name} is already published but hasn’t accepted the ${ag.programme === 'licence_only' ? 'current licence' : AG.PROGRAMME_NAME[ag.programme]} yet. Their existing licence (${ag.licence ? ag.licence.version : 'none'}) still applies. Publish anyway?` }, 409) };
  return { warned: true };
}

/* The founder-approved version an instant version carries (19 Nov 2026). Instant versions are made from the latest
   version, published or not, so when a founder-approved gallery fails to publish and the artist then makes an instant
   change, the instant version carries approved content that never reached the website (Nick Munier, 19 Nov 2026: v1
   refused because main moved during its release; the instant v2 then could only ever be refused by the instant-only
   content boundary, and v1 could not be retried because v2 existed). Returns the nearest earlier version that is not an
   instant one, with its submission, or null when that version is not a founder-approved submission. */
async function approvedBase(env, artistId, version) {
  const v = await one(env, "SELECT version, source FROM versions WHERE artist_id=? AND version<=? AND source<>'instant' ORDER BY version DESC LIMIT 1", artistId, version);
  const s = v && await one(env, 'SELECT id, status FROM submissions WHERE id=? AND artist_id=?', v.source, artistId);
  return s ? { version: v.version, submission: s } : null;
}

// Retry publishing (development 12 Nov 2026). A FAILED job goes back to 'ready' unchanged: same queue record, same
// approved version (snapshot, AI decisions, approval), so the protected publishing workflow and every image-provenance
// check run again exactly as for Publish. Refused unless: the job failed; the artist is active or invited; for reviewed
// content the submission behind the version is still approved; no newer version exists or is published; and nothing
// else for that artist is ready or exporting. The switch itself is one conditional UPDATE, so two presses (or two
// tabs) can never queue it twice. The earlier failure stays in the audit log.
async function retryPublication(env, founder, id, req) {
  const q = await one(env, 'SELECT * FROM publish_queue WHERE id=?', id);
  if (!q) throw new Bad('That publication job doesn’t exist', 404);
  T.refuse(env, q.artist_id, 'its gallery is never published.');
  if (q.status === 'ready' || q.status === 'exporting') throw new Bad('This publication is already being published: it can’t be retried until it finishes', 409);
  if (q.status === 'published') throw new Bad('This version is already published: there is nothing to retry', 409);
  if (q.status !== 'failed') throw new Bad('Only a publication that failed can be retried', 409);
  const a = await one(env, 'SELECT id, display_name, account_status FROM artists WHERE id=?', q.artist_id);
  if (!a || !['invited', 'active'].includes(a.account_status)) throw new Bad('This artist’s account isn’t active, so their gallery can’t be published', 409);
  // An instant update that carries founder-approved content which never reached the website goes back as a reviewed
  // publication: the founder's Retry is the authority, the approved submission must still be approved, and the founder
  // must already have pressed Publish for that version (it failed). The full, non-instant checks then run on it.
  let asReviewed = null;
  if (q.kind === 'instant') {
    const b = await approvedBase(env, q.artist_id, q.version);
    if (b && b.version > await liveVersion(env, q.artist_id)) {
      const bq = await one(env, "SELECT status FROM publish_queue WHERE artist_id=? AND version=? AND kind='reviewed'", q.artist_id, b.version);
      if (!bq || bq.status !== 'failed') throw new Bad('This update includes approved changes that haven’t been sent for publishing yet: publish those first', 409);
      if (b.submission.status !== 'approved') throw new Bad('The submission behind this version is no longer approved, so it can’t be published', 409);
      asReviewed = b.version;
    }
  }
  if (q.kind === 'reviewed') {
    const b = await approvedBase(env, q.artist_id, q.version);
    if (!b || b.submission.status !== 'approved') throw new Bad('The submission behind this version is no longer approved, so it can’t be published', 409);
  }
  if (await one(env, "SELECT id FROM publish_queue WHERE artist_id=? AND id<>? AND version>=? AND status<>'superseded' LIMIT 1", q.artist_id, q.id, q.version))
    throw new Bad('A newer version of this gallery exists, so this older version can’t be retried', 409);
  if (await one(env, "SELECT id FROM publish_queue WHERE artist_id=? AND id<>? AND status IN ('ready','exporting') LIMIT 1", q.artist_id, q.id))
    throw new Bad('Another publication for this artist is already in progress: try again once it has finished', 409);
  const gate = await agreementGate(env, asReviewed ? { ...q, kind: 'reviewed' } : q, req);   // a retried-as-reviewed update meets the agreement gate too
  if (gate.response) return gate.response;
  const r = await env.DB.prepare(`UPDATE publish_queue SET status='ready', kind=?, updated_at=? WHERE id=? AND status='failed'
    AND NOT EXISTS (SELECT 1 FROM publish_queue o WHERE o.artist_id=publish_queue.artist_id AND o.id<>publish_queue.id
      AND (o.status IN ('ready','exporting') OR (o.version>=publish_queue.version AND o.status<>'superseded')))`).bind(asReviewed ? 'reviewed' : q.kind, now(), q.id).run();
  if (!r.meta || r.meta.changes !== 1) throw new Bad('This publication has already been retried', 409);
  const attempt = 1 + (await one(env, "SELECT COUNT(*) AS n FROM audit WHERE action='publish_retry' AND artist_id=? AND detail LIKE ?", q.artist_id, `%"queue":"${q.id}"%`)).n;
  const publish = await requestGalleryPublish(env);
  await audit(env, founder, 'founder', 'publish_retry', q.artist_id, { queue: q.id, version: q.version, attempt, publish,
    previous_failure: String(q.detail || '').slice(0, 2000), ...(gate.warned ? { without_current_agreement: true } : {}),
    ...(asReviewed ? { retried_as_reviewed: true, approved_version: asReviewed } : {}) });
  return json({ ok: true, publish, attempt });
}

async function placeOnFirstPublication(env, artistId) {
  const a = await one(env, 'SELECT id, founding FROM artists WHERE id = ?', artistId);
  if (!a || !a.founding || await one(env, 'SELECT position FROM gallery_positions WHERE artist_id = ?', artistId)) return null;
  const used = new Set((await all(env, 'SELECT position FROM gallery_positions')).map(r => r.position));
  for (let n = 1; n <= POSITIONS; n++) {
    if (used.has(n)) continue;
    await env.DB.prepare('INSERT INTO gallery_positions (position, artist_id, reserved, note, updated_at) VALUES (?,?,0,NULL,?)').bind(n, artistId, now()).run();
    await audit(env, 'pipeline', 'pipeline', 'position_assigned', artistId, { position: n, rule: 'lowest open position on first publication' });
    return n;
  }
  return null;
}
async function saveGalleryOrder(env, founder, body) {
  const list = Array.isArray(body && body.positions) ? body.positions : null;
  if (!list || list.length > POSITIONS) throw new Bad('Send the positions to save');
  const seenPos = new Set(), seenArt = new Set(), rows = [];
  for (const e of list) {
    const n = Number(e && e.position);
    if (!Number.isInteger(n) || n < 1 || n > POSITIONS || seenPos.has(n)) throw new Bad('Each position is a number from 1 to 25, used once');
    seenPos.add(n);
    if (e.state === 'reserved') {
      const note = e.note == null || String(e.note).trim() === '' ? null : L.text(e.note, 1, 140, 'Reservation note');
      rows.push({ position: n, artist_id: null, reserved: 1, note });
    } else if (e.state === 'artist') {
      const id = String(e.artist_id || '');
      if (!/^a[0-9a-z]+$/.test(id) || seenArt.has(id)) throw new Bad('Each artist can hold one position');
      T.refuse(env, id, 'it never holds a Contemporary position.');
      if (!(await one(env, "SELECT id FROM artists WHERE id = ? AND account_status IN ('invited','active')", id))) throw new Bad('That artist can’t be placed', 409);
      seenArt.add(id);
      rows.push({ position: n, artist_id: id, reserved: 0, note: null });
    } else if (e.state !== 'open') throw new Bad('Each position is open, reserved or an artist');
  }
  // Artists who keep a position but are no longer active (suspended or ended) keep it unless the founder releases it.
  const kept = await all(env, "SELECT g.position, g.artist_id FROM gallery_positions g JOIN artists a ON a.id = g.artist_id WHERE a.account_status NOT IN ('invited','active')");
  for (const k of kept) if (!seenPos.has(k.position) && !seenArt.has(k.artist_id)) rows.push({ position: k.position, artist_id: k.artist_id, reserved: 0, note: null });
  const before = await all(env, 'SELECT position, artist_id, reserved, note FROM gallery_positions ORDER BY position');
  const t = now();
  await env.DB.batch([env.DB.prepare('DELETE FROM gallery_positions'),
    ...rows.map(r => env.DB.prepare('INSERT INTO gallery_positions (position, artist_id, reserved, note, updated_at) VALUES (?,?,?,?,?)').bind(r.position, r.artist_id, r.reserved, r.note, t))]);
  const brief = rs => rs.slice().sort((a, b) => a.position - b.position).map(r => r.reserved ? `${r.position}:reserved` : `${r.position}:${r.artist_id}`);
  const moved = JSON.stringify(brief(before)) !== JSON.stringify(brief(rows));   // a move, reservation or release changes the public grid
  const publish = moved ? await requestGalleryPublish(env) : 'none';
  await audit(env, founder, 'founder', 'gallery_order', null, { before: brief(before), after: brief(rows), publish,
    notes_changed: JSON.stringify(before.filter(r => r.reserved).map(r => [r.position, r.note])) !== JSON.stringify(rows.filter(r => r.reserved).sort((a, b) => a.position - b.position).map(r => [r.position, r.note])) });
  return { ...(await galleryOrder(env)), publish };
}

async function overview(env) {
  const reviewArchiveInstalled = !!(await one(env, "SELECT 1 ok FROM sqlite_master WHERE type='table' AND name='review_desk_archives'"));
  const archived = reviewArchiveInstalled ? 'EXISTS (SELECT 1 FROM review_desk_archives r WHERE r.artist_id=a.id)' : '0';
  const artists = applyOpenFoundingNumbers(await all(env, `SELECT a.id, a.slug, a.email, a.display_name, a.founding, a.founding_number, a.account_status,
    ${archived} AS review_archived, a.licence_version, a.licence_accepted_at, a.first_published_at, a.application_ref, a.created_at FROM artists a ORDER BY a.created_at`), await openFoundingNumbers(env));
  // A closed Founding place may still have been reserved before the original incentive ended. These private reservation notes
  // are shown only in the founder desk. They are evidence for the one narrow grandfathered-invitation path below; they
  // never make the general Founding route available again and are never returned to artists or the public pipeline.
  const foundingReservations = await all(env, 'SELECT position, note FROM gallery_positions WHERE reserved = 1 AND artist_id IS NULL ORDER BY position');
  // a gallery is live while its newest released job is not a removal (VISIBLE_SQL), whatever is queued behind it (17 Nov 2026)
  const visible = new Set((await all(env, VISIBLE_SQL)).map(r => r.artist_id));
  // (29 Nov 2026) each artist's reads run side by side, eight at a time, instead of one artist after another: the same
  // reads and the same answer, in a fraction of the time (39 artists took about 22 s in production).
  const row = async a => { const [st, pt, terms] = await Promise.all([status(env, a), participation(env, a), termsFor(env, a.id)]);
    return { ...a, programme: AG.programmeOf(a, terms), state: st.state, works: st.counts.works, problems: st.problems.length, live_version: st.live_version, gallery_live: visible.has(a.id), latest_version: st.latest_version, agreement: st.agreement,
      leave_requested_at: pt.request ? pt.request.at : null, ended_at: pt.ended ? pt.ended.at : null }; };
  const out = [];
  for (let k = 0; k < artists.length; k += 8) out.push(...await Promise.all(artists.slice(k, k + 8).map(row)));
  const subs = await all(env, `SELECT s.id, s.artist_id, s.created_at, s.tier, s.note, a.display_name FROM submissions s JOIN artists a ON a.id = s.artist_id
    WHERE s.status = 'pending' ORDER BY (s.tier = 'light'), s.created_at`);
  // a failed job is shown only while it is the artist's newest version: once a newer version exists (waiting, publishing
  // or live), the old failure is history (it stays in the audit log and the record) and could never be retried anyway
  const queue = await all(env, `SELECT q.*, a.display_name FROM publish_queue q JOIN artists a ON a.id = q.artist_id WHERE (q.status IN ('awaiting_founder','ready','exporting')
    OR (q.status = 'failed' AND NOT EXISTS (SELECT 1 FROM publish_queue n WHERE n.artist_id = q.artist_id AND n.version > q.version AND n.status <> 'superseded'))) ORDER BY q.created_at`);
  const flags = await all(env, `SELECT i.id, i.artist_id, a.display_name, i.sha256 FROM images i JOIN artists a ON a.id=i.artist_id WHERE i.deleted_at IS NULL AND i.checks LIKE '%DUPLICATE_OF_OTHER_ARTIST%'`);
  return { artists: out, submissions: subs, queue, flags, agreement_installed: !!(await agreementDocs(env)),
    founding_reservations: foundingReservations, open_founding_numbers_installed: await openFoundingNumbersInstalled(env),
    instant_autopublish: env.INSTANT_AUTOPUBLISH === 'true', terms_installed: await termsInstalled(env), galleries_installed: await G.installed(env), everyday_installed: await G.everydayInstalled(env),
    agreement_r3_installed: !!(await agreementDocs(env))?.some(d => d.doc_id === AG.GAA_R3),
    review_archive_installed: reviewArchiveInstalled };
}
async function decide(env, founder, id, body) {
  const s = await one(env, "SELECT * FROM submissions WHERE id = ? AND status = 'pending'", id);
  if (!s) throw new Bad('That submission is no longer waiting for a decision', 409);
  const decision = body.decision;
  if (!['approve', 'changes', 'decline'].includes(decision)) throw new Bad('Choose approve, request changes or decline');
  const msg = decision === 'approve' ? L.text(body.message, 2, 1200, 'Message', { optional: true }) : L.text(body.message, 5, 1200, 'Message to the artist');
  if (decision !== 'approve') {
    await env.DB.prepare('UPDATE submissions SET status=?, founder_message=?, decided_at=? WHERE id=?').bind(decision === 'changes' ? 'changes_requested' : 'declined', msg, now(), id).run();
    await audit(env, founder, 'founder', `submission_${decision}`, s.artist_id, { id });
    return json({ ok: true });
  }
  const snap = JSON.parse(s.snapshot);
  const ai = body.ai_decisions || {};
  for (const w of snap.works) if (w.ai_involvement === 'generated' && !['approved', 'declined'].includes(ai[w.id])) throw new Bad(`Decide whether “${w.title}” (entirely prompt-generated) is eligible`);
  if (snap.works.some(w => ai[w.id] === 'declined')) throw new Bad('A declined artwork can’t be published: request changes instead');
  const d = await load(env, s.artist_id);
  const merged = L.applyInstant(snap, L.snapshot(d.artist, d.works, d.images));       // later availability / removals win
  merged.works.push(...[]);                                                               // (no new works ever added here)
  const lv = await latestVersion(env, s.artist_id);
  const v = (lv ? lv.version : 0) + 1;
  const prevAi = lv && lv.ai_decisions ? JSON.parse(lv.ai_decisions) : {};
  await env.DB.batch([
    env.DB.prepare("UPDATE submissions SET status='approved', founder_message=?, decided_at=? WHERE id=?").bind(msg, now(), id),
    env.DB.prepare('INSERT INTO versions (artist_id, version, snapshot, source, created_at, ai_decisions) VALUES (?,?,?,?,?,?)')
      .bind(s.artist_id, v, JSON.stringify(merged), id, now(), JSON.stringify({ ...prevAi, ...ai })),
    env.DB.prepare("UPDATE publish_queue SET status='superseded', updated_at=? WHERE artist_id=? AND status='awaiting_founder'").bind(now(), s.artist_id),
    env.DB.prepare('INSERT INTO publish_queue (id, artist_id, version, kind, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?)')
      .bind(rid('q'), s.artist_id, v, 'reviewed', 'awaiting_founder', now(), now()),
  ]);
  await audit(env, founder, 'founder', 'submission_approve', s.artist_id, { id, version: v });
  return json({ ok: true, version: v });
}

/* ---------------------------------------------------------------- pipeline */
async function exportFor(env, q) {
  T.refuse(env, q.artist_id, 'its gallery is never exported for publication.');
  const artist = await one(env, 'SELECT * FROM artists WHERE id = ?', q.artist_id);
  const v = await one(env, 'SELECT * FROM versions WHERE artist_id = ? AND version = ?', q.artist_id, q.version);
  const snap = JSON.parse(v.snapshot);
  const lic = (await agreementState(env, artist)).licence || {};   // the most recent licence acceptance (new record first, then the legacy label)
  const first = await one(env, 'SELECT created_at FROM versions WHERE artist_id = ? ORDER BY version ASC LIMIT 1', q.artist_id);   // first approval: never changes
  const g = L.exportGallery(snap, { version: q.version, approvedAt: v.created_at, licenceVersion: lic.version || null,
    licenceAcceptedAt: lic.accepted_at || null, artistId: artist.id, aiDecisions: v.ai_decisions ? JSON.parse(v.ai_decisions) : {},
    firstApprovedAt: first ? first.created_at : null });
  const ids = [...snap.works.flatMap(w => w.images.map(i => i.id)), ...(snap.artist.portrait ? [snap.artist.portrait.id] : [])];
  return { gallery: g, images: ids, kind: q.kind };
}

/* ---------------------------------------------------------------- PlotNua Idea Board (Phase 1, 1 Nov 2026)
   The founder's moderation of homeowner ideas. The public intake Worker (ideas.js) only ever inserts 'received' ideas;
   nothing is public until the founder approves it here, and only the content pipeline publishes approved ideas.
   Declined and removed ideas are deleted 30 days after the decision. Until migration 0003 is applied these routes
   say so (503) instead of failing. */
const IDEA_PURGE_DAYS = 30;          // declined or removed: deleted 30 days after the decision
const IDEA_PENDING_DAYS = 90;        // waiting for review: deleted 90 days after it arrived (founder decision 1 Nov 2026)
const IDEA_WARN_DAYS = 14;           // the Ideas tab warns this many days before a waiting idea is deleted
async function ideasReady(env) {
  const t = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='ideas'").first();
  if (!t) throw new Bad('The Idea Board isn’t installed yet (migration 0003 has not been applied).', 503);
}
async function purgeIdeas(env) {
  // Retention. Each DELETE names the statuses it may touch; an approved idea is never deleted here (only a founder's
  // "Remove from the board" can take it down, and it is then deleted 30 days later).
  const ago = d => new Date(Date.now() - d * 86400_000).toISOString();
  const a = await env.DB.prepare("DELETE FROM ideas WHERE status IN ('not_approved','removed') AND COALESCE(removed_at, decided_at) < ?").bind(ago(IDEA_PURGE_DAYS)).run();
  const b = await env.DB.prepare("DELETE FROM ideas WHERE status = 'received' AND created_at < ?").bind(ago(IDEA_PENDING_DAYS)).run();
  await env.DB.prepare('DELETE FROM idea_intake_days WHERE day < ?').bind(ago(IDEA_PURGE_DAYS).slice(0, 10)).run();
  return ((a.meta && a.meta.changes) || 0) + ((b.meta && b.meta.changes) || 0);
}
async function ideasAdmin(env) {
  await ideasReady(env); await purgeIdeas(env);
  const cols = 'id, ref, text, public_text, area, county, show_county, status, became_discovery, edited, created_at, decided_at, decided_by, published_at, removed_at';
  const waiting = (await all(env, `SELECT ${cols} FROM ideas WHERE status='received' ORDER BY created_at`)).map(i => {
    const expires = new Date(Date.parse(i.created_at) + IDEA_PENDING_DAYS * 86400_000);
    return { ...i, expires_at: expires.toISOString(), days_left: Math.max(0, Math.ceil((expires - Date.now()) / 86400_000)) };
  });
  return {
    waiting, expiring_soon: waiting.filter(i => i.days_left <= IDEA_WARN_DAYS).length, pending_days: IDEA_PENDING_DAYS, warn_days: IDEA_WARN_DAYS,
    approved: await all(env, `SELECT ${cols} FROM ideas WHERE status='approved' ORDER BY published_at DESC, id DESC`),
    decided: await all(env, `SELECT ${cols} FROM ideas WHERE status IN ('not_approved','removed') ORDER BY COALESCE(removed_at, decided_at) DESC LIMIT 50`),
    areas: IDEA_AREAS, purge_days: IDEA_PURGE_DAYS,
  };
}
async function decideIdea(env, actor, id, b) {
  await ideasReady(env);
  const i = await one(env, 'SELECT * FROM ideas WHERE id = ?', id);
  if (!i) throw new Bad('That idea no longer exists.', 404);
  const action = String(b && b.action || '');
  const at = now();
  if (action === 'not_approve') {
    if (i.status !== 'received') throw new Bad('Only an idea waiting for review can be declined.', 409);
    await env.DB.prepare("UPDATE ideas SET status='not_approved', decided_at=?, decided_by=? WHERE id=?").bind(at, actor, id).run();
  } else if (action === 'remove') {
    if (i.status !== 'approved') throw new Bad('Only an idea on the board can be removed.', 409);
    await env.DB.prepare("UPDATE ideas SET status='removed', removed_at=?, decided_by=? WHERE id=?").bind(at, actor, id).run();
  } else if (action === 'approve' || action === 'save') {
    if (action === 'approve' && i.status !== 'received') throw new Bad('Only an idea waiting for review can be approved.', 409);
    if (action === 'save' && i.status !== 'approved') throw new Bad('Only an idea on the board can be updated.', 409);
    const text = ideaClean(b.public_text === undefined || b.public_text === null ? (i.public_text || i.text) : b.public_text);
    const why = ideaProblem(text);
    if (why) throw new Bad(why);
    const area = b.area === undefined ? i.area : (ideaClean(b.area) || null);
    if (area && !IDEA_AREAS.includes(area)) throw new Bad('Please choose an area from the list.');
    const disc = b.became_discovery === undefined ? i.became_discovery : (ideaClean(b.became_discovery) || null);
    if (disc && !/^discovery-[a-z0-9-]+\.html$/.test(disc)) throw new Bad('A Discovery link must be a PlotNua Discovery page, e.g. discovery-hidden-cars.html.');
    const show = b.hide_county ? 0 : i.show_county;       // the founder may hide a county, never show one the visitor kept private
    const pub = text === i.text ? null : text;
    await env.DB.prepare("UPDATE ideas SET status='approved', public_text=?, area=?, became_discovery=?, show_county=?, edited=?, decided_at=COALESCE(decided_at, ?), decided_by=?, published_at=COALESCE(published_at, ?) WHERE id=?")
      .bind(pub, area, disc, show, pub ? 1 : 0, at, actor, at, id).run();
  } else if (action === 'delete') {
    // Erasure now (e.g. a visitor's removal request quoting their reference). An idea on the board must be removed first.
    if (i.status === 'approved') throw new Bad('Remove it from the board first; it is then deleted on the next publish.', 409);
    await env.DB.prepare("DELETE FROM ideas WHERE id = ? AND status <> 'approved'").bind(id).run();
  } else throw new Bad('Unknown action');
  await audit(env, actor, 'founder', 'idea_' + action, null, { ref: i.ref });
  // Publish on approval (founder decision 2 Nov 2026): an action that changes what the public board shows starts the
  // Idea Board publishing workflow at once. Declining or deleting a waiting idea changes nothing public. Only this
  // founder-only route can start it; the public intake Worker holds no GitHub credential.
  const publicChange = action === 'approve' || action === 'remove' || action === 'save';
  const publish = publicChange ? await requestIdeasPublish(env) : 'none';
  return { ...(await ideasAdmin(env)), publish };
}
// Starts .github/workflows/plotnua-ideas-publish.yml on main through GitHub's workflow_dispatch API, with a
// fine-grained token limited to this repository and "Actions: read and write" (Worker secret GITHUB_DISPATCH_TOKEN).
// Returns 'requested', 'scheduled' (no token configured: the scheduled run publishes later) or 'failed' (the decision
// is saved either way; the schedule remains the fallback). Never logs or returns the token.
async function requestIdeasPublish(env, workflow = 'plotnua-ideas-publish.yml') {
  if (!env.GITHUB_DISPATCH_TOKEN || env.SANDBOX === 'true') return 'scheduled';
  const api = (env.GITHUB_API || 'https://api.github.com').replace(/\/$/, '');
  try {
    const r = await fetch(api + '/repos/' + (env.GITHUB_REPO || 'colin-macaulay-dcu/plotnua') + '/actions/workflows/' + workflow + '/dispatches', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + env.GITHUB_DISPATCH_TOKEN, Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'PlotArt-Studio/1.0 (+https://plotnua.ie)', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main' }),
    });
    return r.status === 204 ? 'requested' : 'failed';
  } catch { return 'failed'; }
}
// PlotArt galleries · publish on approval (founder decision 6 Nov 2026): a FOUNDER action that makes gallery content ready
// (Publish in the Review desk, Unpublish, ending an artist's participation, a change to the gallery order) starts the
// content publishing workflow at once, through the same founder-only link as the Idea Board and the noticeboard. The
// workflow itself is unchanged: one run at a time, every item rebuilt on the latest main, content-only boundary, launch
// guard, provenance and image rights, the release gate, fast-forward only, live check and automatic rollback, and a
// failure marked on the item in the Review desk. The scheduled run stays as the fallback. An artist's own instant
// updates (sold, availability, withdrawal, order) start it only when INSTANT_PUBLISH_DISPATCH is "true" (off by default).
const requestGalleryPublish = env => requestIdeasPublish(env, 'plotart-content-publish.yml');
/* Automatic publication retry (29 Nov 2026), from the Studio's 15-minute schedule and whenever Curate is opened: a published
   arrangement still not live 12 minutes after Publish starts the publisher again. Bounded: at most CU.MAX_RETRIES per
   published arrangement, and at most one request every 10 minutes; the workflow runs one publication at a time and each run
   publishes the LATEST published arrangement, never an older one. After the last retry, the publisher raises one notification. */
async function retryGalleryPublications(env, actor, v) {
  v = v || await CU.view(env, await HP.published(env, pubSql(env)));
  if (!v.installed || !v.galleries.some(x => ['publishing', 'failed'].includes(x.publication.state) && !x.publication.retries_exhausted
    && x.publication.since && Date.now() - Date.parse(x.publication.since) > 12 * 60e3)) return null;
  const lastReq = await one(env, "SELECT at FROM audit WHERE action = 'gallery_publish_requested' ORDER BY at DESC LIMIT 1");
  if (lastReq && Date.now() - Date.parse(lastReq.at) <= 10 * 60e3) return null;
  const r = await requestGalleryPublish(env);
  await audit(env, actor, actor === 'scheduler' ? 'system' : 'founder', 'gallery_publish_requested', null, { reason: 'automatic retry', result: r });
  return r;
}
async function pipelineIdeas(env) {
  // Public fields only (founder decision 1 Nov 2026): wording, area, county where the visitor allowed it, month and
  // year, and a "Now a PlotNua Discovery" link. No reference, id, exact time, status or moderation detail.
  await ideasReady(env); await purgeIdeas(env);
  const rows = await all(env, "SELECT text, public_text, area, county, show_county, became_discovery, published_at FROM ideas WHERE status='approved' ORDER BY published_at DESC, id DESC");
  return { ideas: rows.map(r => ({ text: r.public_text || r.text, area: r.area || null, county: r.show_county ? r.county : null,
    month: String(r.published_at).slice(0, 7), became_discovery: r.became_discovery || null })) };
}

/* ---------------------------------------------------------------- The Borrowed Garden noticeboard (MVP, 4 Nov 2026)
   The founder's moderation of noticeboard listings, on the Idea Board pattern. The public intake Worker (garden.js)
   only ever inserts 'received' listings; nothing is public until the founder approves it here, and only the content
   pipeline publishes approved listings. Approve / Reject / Remove / Expire, plus tidying the wording and the area.
   An approved listing expires LISTING_DAYS after approval. The contact e-mail is shown to the founder only (to answer
   a removal request); it is never in the pipeline. Monetisation fields are never set or read for ordering here.
   Until migration 0004 is applied these routes say so (503) instead of failing. */
const G_PURGE_DAYS = 30, G_PENDING_DAYS = 90;
async function gardenReady(env) {
  const t = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='garden_listings'").first();
  if (!t) throw new Bad('The Borrowed Garden noticeboard isn’t installed yet (migration 0004 has not been applied).', 503);
}
async function sweepGarden(env) {
  const at = now(), ago = d => new Date(Date.now() - d * 86400_000).toISOString();
  // Expiry: an approved listing past its expiry date leaves the board (the founder can still see it under "Closed").
  const x = await env.DB.prepare("UPDATE garden_listings SET status='expired', removed_at=? WHERE status='approved' AND expires_at < ?").bind(at, at).run();
  // Retention. Each DELETE names the statuses it may touch; an approved listing is never deleted here.
  await env.DB.prepare("DELETE FROM garden_listings WHERE status IN ('rejected','removed','expired') AND COALESCE(removed_at, decided_at) < ?").bind(ago(G_PURGE_DAYS)).run();
  await env.DB.prepare("DELETE FROM garden_listings WHERE status = 'received' AND created_at < ?").bind(ago(G_PENDING_DAYS)).run();
  await env.DB.prepare('DELETE FROM garden_intake_days WHERE day < ?').bind(ago(G_PURGE_DAYS).slice(0, 10)).run();
  return (x.meta && x.meta.changes) || 0;
}
async function gardenAdmin(env) {
  await gardenReady(env); await sweepGarden(env);
  const cols = 'id, ref, kind, county, area, space_type, availability, description, public_text, photo_key, contact_email, status, edited, created_at, decided_at, published_at, expires_at, removed_at';
  return {
    waiting: await all(env, `SELECT ${cols} FROM garden_listings WHERE status='received' ORDER BY created_at`),
    approved: await all(env, `SELECT ${cols} FROM garden_listings WHERE status='approved' ORDER BY published_at DESC, id DESC`),
    closed: await all(env, `SELECT ${cols} FROM garden_listings WHERE status IN ('rejected','removed','expired') ORDER BY COALESCE(removed_at, decided_at) DESC LIMIT 50`),
    kinds: G_KINDS, space_types: G_SPACE, availability: G_AVAIL, listing_days: G_DAYS, purge_days: G_PURGE_DAYS, pending_days: G_PENDING_DAYS,
  };
}
async function decideListing(env, actor, id, b) {
  await gardenReady(env);
  const l = await one(env, 'SELECT * FROM garden_listings WHERE id = ?', id);
  if (!l) throw new Bad('That listing no longer exists.', 404);
  const action = String(b && b.action || '');
  const at = now();
  if (action === 'reject') {
    if (l.status !== 'received') throw new Bad('Only a listing waiting for review can be rejected.', 409);
    await env.DB.prepare("UPDATE garden_listings SET status='rejected', decided_at=?, decided_by=? WHERE id=?").bind(at, actor, id).run();
  } else if (action === 'remove' || action === 'expire') {
    if (l.status !== 'approved') throw new Bad('Only a listing on the noticeboard can be ' + (action === 'remove' ? 'removed.' : 'expired.'), 409);
    await env.DB.prepare(`UPDATE garden_listings SET status=?, removed_at=?, decided_by=? WHERE id=?`).bind(action === 'remove' ? 'removed' : 'expired', at, actor, id).run();
  } else if (action === 'approve' || action === 'save') {
    if (action === 'approve' && l.status !== 'received') throw new Bad('Only a listing waiting for review can be approved.', 409);
    if (action === 'save' && l.status !== 'approved') throw new Bad('Only a listing on the noticeboard can be updated.', 409);
    const text = gClean(b.public_text === undefined || b.public_text === null ? (l.public_text || l.description) : b.public_text);
    const why = gTextProblem(text);
    if (why) throw new Bad(why);
    const area = b.area === undefined ? l.area : gClean(b.area);
    const whyA = gAreaProblem(area);
    if (whyA) throw new Bad(whyA);
    const pub = text === l.description ? null : text;
    const expires = action === 'approve' ? new Date(Date.now() + G_DAYS * 86400_000).toISOString() : l.expires_at;
    await env.DB.prepare("UPDATE garden_listings SET status='approved', public_text=?, area=?, edited=?, decided_at=COALESCE(decided_at, ?), decided_by=?, published_at=COALESCE(published_at, ?), expires_at=? WHERE id=?")
      .bind(pub, area, pub || area !== l.area ? 1 : 0, at, actor, at, expires, id).run();
  } else if (action === 'delete') {
    // Erasure now (e.g. a removal request quoting the reference). A listing on the board must be removed first.
    if (l.status === 'approved') throw new Bad('Remove it from the noticeboard first; it is then deleted on the next publish.', 409);
    await env.DB.prepare("DELETE FROM garden_listings WHERE id = ? AND status <> 'approved'").bind(id).run();
  } else throw new Bad('Unknown action');
  await audit(env, actor, 'founder', 'garden_' + action, null, { ref: l.ref });
  // Publish on a public change, as the Idea Board does: start .github/workflows/plotnua-garden-publish.yml at once
  // (the schedule is the fallback). Rejecting or deleting a waiting listing changes nothing public.
  const publicChange = ['approve', 'save', 'remove', 'expire'].includes(action);
  const publish = publicChange ? await requestIdeasPublish(env, 'plotnua-garden-publish.yml') : 'none';
  return { ...(await gardenAdmin(env)), publish };
}
async function pipelineGarden(env) {
  // Public fields only: the reference, kind, county, general area, type of space, availability, the approved wording,
  // an approved photograph if any, the date posted and the expiry date. Never the e-mail, id, moderation detail,
  // or any monetisation field. Ordered by date posted, newest first: no field changes the order.
  await gardenReady(env); await sweepGarden(env);
  const rows = await all(env, "SELECT ref, kind, county, area, space_type, availability, description, public_text, photo_key, published_at, expires_at FROM garden_listings WHERE status='approved' ORDER BY published_at DESC, id DESC");
  return { listings: rows.map(r => ({ ref: r.ref, kind: r.kind, county: r.county, area: r.area, space_type: r.space_type, availability: r.availability,
    text: r.public_text || r.description, photo: r.photo_key || null, posted: String(r.published_at).slice(0, 10), expires: String(r.expires_at).slice(0, 10) })) };
}

/* ---------------------------------------------------------------- router */
export default {
  /* Daily clean-up (cron trigger): enquiries past their 24-month limit are deleted, and photographs removed more than
     30 days ago are erased from storage (Gallery Publication and Image Licence 6.3). */
  async scheduled(event, env) {
    // Gallery publication (founder requirement 29 Nov 2026): every run, a published arrangement that is not live is retried
    // here, bounded and throttled exactly as in the Studio, so retries never depend on the Galleries screen being open.
    try { await retryGalleryPublications(env, 'scheduler'); } catch { /* curation not installed */ }
    // AML compliance notifications (2 Dec 2026): new cases every run; an overdue next action once, in the daily run
    const amlDaily = (event && event.cron === '23 3 * * *') || (new Date(event && event.scheduledTime ? event.scheduledTime : Date.now()).getUTCHours() === 3);
    try { await AML.notifyPending(env, { daily: amlDaily }); } catch { /* compliance tables not installed: nothing to send */ }
    // The existing daily clean-up keeps its time (03:23 UTC); the trigger itself now runs every 15 minutes.
    const at = new Date(event && event.scheduledTime ? event.scheduledTime : Date.now());
    const daily = (event && event.cron === '23 3 * * *') || (at.getUTCHours() === 3 && at.getUTCMinutes() >= 23 && at.getUTCMinutes() < 38);
    if (!daily) return;
    let enquiries_logged = 0;
    try { await CM.expire(env); } catch { /* commercial leads not installed */ }   // retention: migration 0032
    try { enquiries_logged = await logMissingRelayEnquiries(env); } catch { /* enquiry log not installed */ }
    await env.DB.prepare('DELETE FROM enquiries WHERE delete_after < ?').bind(now()).run();
    const cut = new Date(Date.now() - 30 * 86400_000).toISOString();
    const due = await all(env, "SELECT id, artist_id, r2_key, preview_key FROM images WHERE deleted_at IS NOT NULL AND deleted_at < ? AND r2_key <> 'erased'", cut);
    // A photograph still shown in the artist's newest version (e.g. replaced, with the replacement still waiting for review)
    // is kept until that version is superseded: later updates to the live gallery are built from it (release review, 6 Nov 2026).
    const shown = new Map();
    for (const aid of new Set(due.map(i => i.artist_id))) {
      const lv = await latestVersion(env, aid);
      shown.set(aid, new Set(lv ? [...lv.snap.works.flatMap(w => (w.images || []).map(x => x.id)), ...(lv.snap.artist && lv.snap.artist.portrait ? [lv.snap.artist.portrait.id] : [])] : []));
    }
    const gone = due.filter(i => !shown.get(i.artist_id).has(i.id));
    for (const i of gone) {
      await env.IMAGES.delete(i.r2_key); if (i.preview_key) await env.IMAGES.delete(i.preview_key);
      await env.DB.prepare("UPDATE images SET r2_key='erased', preview_key=NULL WHERE id=?").bind(i.id).run();
    }
    let ideas_deleted = 0;
    try { await ideasReady(env); ideas_deleted = await purgeIdeas(env); } catch { /* Idea Board not installed */ }
    let garden_expired = 0;
    try { await gardenReady(env); garden_expired = await sweepGarden(env); } catch { /* noticeboard not installed */ }
    let hire = null;
    try { hire = await H.sweep(env); } catch (e) { hire = { error: String(e.message || e).slice(0, 120) }; }   // Art for Hire retention (0007)
    let aml = null;
    try { aml = await AML.sweep(env); } catch (e) { aml = { error: String(e.message || e).slice(0, 120) }; }   // AML records past retention (0038)
    let checkout = null;
    try { checkout = await CO.sweep(env); } catch (e) { checkout = { error: String(e.message || e).slice(0, 120) }; }   // payment pilot: lapsed reservations and quotes (0016)
    let participation_deletion = null;
    try { participation_deletion = await runDeletionSchedule(env); } catch (e) { participation_deletion = { error: String(e.message || e).slice(0, 120) }; }
    await audit(env, 'scheduler', 'system', 'cleanup', null, { images_erased: gone.length, images_kept_while_shown: due.length - gone.length, ideas_deleted, garden_expired, participation_deletion, enquiries_logged, hire, checkout, aml });
  },
  async fetch(req, env) {
    try { return await route(req, env); }
    catch (e) {
      if (e instanceof Bad) return json({ ok: false, error: e.message }, e.status);
      console.error(e);
      return json({ ok: false, error: 'Something went wrong. Your work is saved up to your last successful change.' }, 500);
    }
  },
};

/* Founding 25 (F25-…) and PlotArt (PA-AP-…, Phase 3) applications that came with artwork images (the review copy the application route writes). */
const APP_REF = /^(?:F25|PA-AP)-\d{6}-[0-9A-F]{6}$/;
// The Airtable table address is a secret per table: F25_AIRTABLE_TABLE_URL (Founding 25) and, optionally, APP_AIRTABLE_TABLE_URL
// (PlotArt applications). Without it, the review page says to find the application in Airtable by its reference.
const airtableLink = (env, rec, ref = '') => { const t = String(ref).startsWith('PA-AP-') ? env.APP_AIRTABLE_TABLE_URL : env.F25_AIRTABLE_TABLE_URL;
  return t && /^rec[A-Za-z0-9]{14}$/.test(rec || '') ? `${t.replace(/\/$/, '')}/${rec}` : null; };
async function application(env, ref) {
  if (!env.APPLICATIONS) return null;
  const o = await env.APPLICATIONS.get(`applications/${ref}/application.json`);
  if (!o) return null;
  const a = JSON.parse(await o.text());
  const pick = k => (typeof a[k] === 'string' ? a[k] : null);
  const link = u => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null);
  return { ref, artist_name: pick('artist_name'), medium: pick('medium'), region: pick('region'), bio: pick('bio'), additional_info: pick('additional_info'),
    portfolio: link(a.portfolio), website: link(a.website), social_link: pick('social_link'), submitted_at: pick('submitted_at'),
    images: (a.images || []).filter(i => /^(?:[1-5]|review\/uploads\/[0-9a-f-]{36})\.(jpg|png|webp)$/.test(i.file)).map(i => ({ src: `/admin/applications/${ref}/img/${i.file}`, w: i.w, h: i.h })),
    airtable: airtableLink(env, a.airtable_record, ref) };
}
async function applications(env) {
  if (!env.APPLICATIONS) return { connected: false, items: [] };
  const items = [];
  let cursor;
  do {
    const l = await env.APPLICATIONS.list({ prefix: 'applications/', delimiter: '/', cursor });
    for (const pre of l.delimitedPrefixes || []) {
      const ref = pre.split('/')[1];
      if (!APP_REF.test(ref)) continue;
      const a = await application(env, ref);
      if (a) items.push({ ref, artist_name: a.artist_name, medium: a.medium, region: a.region, submitted_at: a.submitted_at, images: a.images.slice(0, 5), ...(ref.startsWith('PA-AP-') && GAR.reviewConfigured(env) ? await GAR.getReview(env,ref).then(v=>({status:v.status,revised_at:v.revised_at})).catch(()=>({review_unavailable:true})) : {}) });
    }
    cursor = l.truncated ? l.cursor : null;
  } while (cursor);
  items.sort((x, y) => String(y.submitted_at).localeCompare(String(x.submitted_at)));
  return { connected: true, items };
}

/* ---- Profile pre-fill from a Founding 25 application (founder decision 11 Nov 2026).
   When the founder creates an account with an application reference, the artist's working profile is started from the
   private review copy of that application, so a selected artist doesn't type the same things twice.
   · Only five fields: biography, medium, county, website, Instagram. Never the statement, practice, portrait,
     "additional information", the public-county switch (county_public stays 0) or any application image.
   · Each value goes through the same validator the artist's own Profile form uses (PROFILE); a value it refuses is
     skipped, never altered to fit.
   · Empty fields only: the UPDATE re-checks emptiness in SQL, so nothing the artist (or anyone) has written is replaced.
   · It is the working copy only: nothing is public until the artist submits and the founder approves, as always.
   · Safeguards against the wrong person's details: the application's name must match the name the founder entered,
     and an application already linked to another account is never used again.
   · The audit log records which fields were filled and why any were skipped (field names only, never values). */
const PREFILL_FIELDS = ['bio', 'medium', 'county', 'website', 'instagram'];
const PREFILL_LABEL = { bio: 'biography', medium: 'medium', county: 'county', website: 'website', instagram: 'Instagram' };
const sameName = (a, b) => {
  const n = s => String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return !!n(a) && n(a) === n(b);
};
function prefillValues(app) {
  const out = {}, skipped = {};
  const take = (field, raw) => {
    if (raw === undefined || raw === null || raw === '') { skipped[field] = 'not in application'; return; }
    try { const v = PROFILE[field](raw); if (v === null || v === undefined || v === '') skipped[field] = 'empty after checks'; else out[field] = v; }
    catch (e) { skipped[field] = e instanceof Bad ? 'did not pass Studio checks' : 'could not be read'; }
  };
  take('bio', typeof app.bio === 'string' ? app.bio : null);
  // the application form's "digital" is the Studio's "digital_new_media"; every other medium has the same name
  take('medium', typeof app.medium === 'string' ? (app.medium === 'digital' ? 'digital_new_media' : app.medium) : null);
  // the application stores counties in lower case ("wicklow"); the Studio list is capitalised ("Wicklow")
  take('county', typeof app.region === 'string' ? (L.COUNTIES.find(c => c.toLowerCase() === app.region.toLowerCase()) || app.region) : null);
  take('website', typeof app.website === 'string' ? app.website : null);
  // social_link is either an @handle or a link; only an Instagram handle or instagram.com profile link is used
  let ig = null;
  if (typeof app.social_link === 'string') {
    const s = app.social_link.trim(), m = s.match(/^https:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:\?.*)?$/i);
    if (/^@?[A-Za-z0-9._]{1,30}$/.test(s)) ig = s; else if (m) ig = m[1]; else { skipped.instagram = 'not an Instagram handle'; }
  }
  if (!skipped.instagram) take('instagram', ig);
  return { out, skipped };
}
async function prefillFromApplication(env, artistId, ref, displayName) {
  const done = (r) => ({ fields: [], skipped: {}, ...r });
  if (!ref) return done({ reason: 'no application reference' });
  if (!env.APPLICATIONS) return done({ reason: 'application storage not connected' });
  let app = null;
  try { const o = await env.APPLICATIONS.get(`applications/${ref}/application.json`); if (o) app = JSON.parse(await o.text()); } catch { app = null; }
  if (!app || typeof app !== 'object') return done({ reason: 'no Studio copy of this application' });
  if (app.application_ref && app.application_ref !== ref) return done({ reason: 'application copy does not match the reference' });
  if (!sameName(app.artist_name, displayName)) return done({ reason: 'name on the application does not match the name entered' });
  if (await one(env, 'SELECT id FROM artists WHERE application_ref=? AND id<>?', ref, artistId)) return done({ reason: 'application already linked to another account' });
  const { out, skipped } = prefillValues(app);
  const cur = await one(env, `SELECT ${PREFILL_FIELDS.join(', ')} FROM artists WHERE id=?`, artistId);
  if (!cur) return done({ reason: 'account not found' });
  const empty = v => v === null || v === undefined || String(v).trim() === '';
  for (const k of Object.keys(out)) if (!empty(cur[k])) { skipped[k] = 'already filled in'; delete out[k]; }
  const keys = Object.keys(out);
  if (keys.length) {
    await env.DB.prepare(`UPDATE artists SET ${keys.map(k => `${k}=CASE WHEN ${k} IS NULL OR trim(${k})='' THEN ? ELSE ${k} END`).join(', ')}, updated_at=? WHERE id=?`)
      .bind(...keys.map(k => out[k]), now(), artistId).run();
  }
  return done({ fields: keys, skipped });
}

/* Founder system check: the Worker's own D1 and R2 bindings, written, read back and removed. No personal data. */
async function selftest(env, me) {
  const out = {}, id = 'selftest-' + crypto.randomUUID();
  try {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM artists').first();
    await audit(env, me.email, 'founder', 'system_check', null, { id });
    const back = await env.DB.prepare("SELECT id FROM audit WHERE action='system_check' AND detail LIKE ? LIMIT 1").bind('%' + id + '%').first();
    out.database = back ? `working (${n.n} artist account${n.n === 1 ? '' : 's'})` : 'FAILED: write not read back';
  } catch (e) { out.database = 'FAILED: ' + String(e.message || e).slice(0, 120); }
  try {
    const key = 'system-check/' + id + '.txt', body = 'PlotArt Studio system check ' + id;
    await env.IMAGES.put(key, body);
    const got = await env.IMAGES.get(key), text = got ? await got.text() : null;
    await env.IMAGES.delete(key);
    const gone = !(await env.IMAGES.head(key));
    out.image_storage = text === body && gone ? 'working (written, read back and deleted)' : 'FAILED: ' + (text !== body ? 'read-back mismatch' : 'not deleted');
  } catch (e) { out.image_storage = 'FAILED: ' + String(e.message || e).slice(0, 120); }
  out.publishing = env.INSTANT_AUTOPUBLISH === 'true' ? 'automatic updates ON' : 'automatic updates off';
  out.email = env.MAILER === 'resend' ? 'Resend' : 'not sending';
  out.passed = !/FAILED/.test(out.database + out.image_storage);
  return out;
}

async function route(req, env) {
  const url = new URL(req.url), m = req.method;
  const artistHost = usesArtistLogin(req, env);
  // The artist hostname must never fall back to the founder's Access routes.
  if (url.hostname === 'studio.plotart.ie' && !artistHost) return json({ ok: false }, 404);
  let p = url.pathname;   // reassigned only by founder-managed onboarding (below)
  SANDBOX = env.SANDBOX === 'true';
  if (artistHost) {
    if (/^\/(?:admin|api\/(?:admin|pipeline))(?:\/|$)/.test(p)) return json({ ok: false }, 404);
    if (p === '/login' || p.startsWith('/login/')) return artistLogin(req, env, p, html);
  }
  // static assets (public, no data)
  const asset = { '/assets/studio.css': [A.STUDIO_CSS, 'text/css'], '/assets/plotart.css': [A.PLOTART_CSS, 'text/css'],
    '/assets/studio.js': [A.STUDIO_JS, 'text/javascript'], '/assets/admin.js': [A.ADMIN_JS, 'text/javascript'],
    '/assets/plotnua-mark.svg': [A.MARK_SVG, 'image/svg+xml'], '/assets/plotnua-icon.svg': [A.PN_ICON_SVG, 'image/svg+xml'], '/assets/checkout-pilot.js': [A.CHECKOUT_JS, 'text/javascript'], '/assets/commercial.js': [A.COMMERCIAL_JS, 'text/javascript'], '/assets/compliance.js': [A.COMPLIANCE_JS, 'text/javascript'] }[p];
  if (asset && m === 'GET') return res(asset[0], asset[1] + '; charset=utf-8', 200, { 'Cache-Control': 'public, max-age=300' });
  if (LOGO[p] && m === 'GET') return res(LOGO[p][0], LOGO[p][1], 200, { 'Cache-Control': 'public, max-age=86400' });

  // the publishing pipeline: bearer token, never a browser
  if (p.startsWith('/api/pipeline/') && SANDBOX) return json({ ok: false, error: 'No publishing in the sandbox' }, 404);
  if (p.startsWith('/api/pipeline/')) {
    if (!env.PIPELINE_TOKEN || req.headers.get('Authorization') !== `Bearer ${env.PIPELINE_TOKEN}`) return json({ ok: false }, 401);
    if (p === '/api/pipeline/queue' && m === 'GET') return json({ ok: true,
      items: (await all(env, "SELECT q.*, a.slug FROM publish_queue q JOIN artists a ON a.id=q.artist_id WHERE q.status='ready' ORDER BY q.created_at")).filter(q => !T.isTest(env, q.artist_id)) });   // never a test account
    if (p === '/api/pipeline/gallery-order' && m === 'GET') return json({ ok: true, ...(await pipelineOrder(env)) });
    if (p === '/api/pipeline/featured-artists' && m === 'GET') return json({ ok: true, ...(await HP.pipeline(env, pubSql(env))) });
    // Report 36: the internal test accounts, by id and gallery address, so the publisher can check its own list agrees
    // before publishing anything (fail closed on a mismatch). Identifiers only.
    if (p === '/api/pipeline/test-artists' && m === 'GET') {
      const ids = T.testIds(env), rows = ids.length ? await all(env, `SELECT id, slug FROM artists WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
      return json({ ok: true, artists: ids.map(id => ({ id, slug: (rows.find(r => r.id === id) || {}).slug || null })) });
    }
    if (p === '/api/pipeline/gallery-curation' && m === 'GET') return json({ ok: true, ...(await CU.pipeline(env, await HP.published(env, pubSql(env)))) });   // 0029: opening row + the rest, published and eligible only
    if (p === '/api/pipeline/gallery-showcase' && m === 'GET') return json({ ok: true, ...(await SC.pipeline(env, await HP.published(env, pubSql(env)))) });   // Report 37: published, eligible positions only
    if (p === '/api/pipeline/galleries' && m === 'GET') return json({ ok: true, ...(await G.pipeline(env, await HP.published(env, pubSql(env)))) });   // Phase B: read-only, public identifiers   // gallery address + artwork id only
    // the earlier homepage route, kept only so a publisher from before this release keeps working (it now receives artists only)
    if (p === '/api/pipeline/homepage' && m === 'GET') { const r = await HP.pipeline(env, pubSql(env)); return json({ ok: true, ...r, items: r.items.map(i => ({ kind: 'artist', ...i })) }); }
    if (p === '/api/pipeline/ideas' && m === 'GET') return json({ ok: true, ...(await pipelineIdeas(env)) });   // Idea Board: approved, public fields only
    if (p === '/api/pipeline/garden' && m === 'GET') return json({ ok: true, ...(await pipelineGarden(env)) });   // Borrowed Garden noticeboard: approved, public fields only
    if (p === '/api/pipeline/hire-catalogue' && m === 'GET') {   // Art for Hire: separate from the gallery export; listed works only
      if (!(await H.installed(env))) return json({ ok: true, generated_at: now(), items: [] });
      const cat = await H.catalogue(env);
      cat.items = cat.items.filter(it => !T.isTest(env, it.artist_id));   // internal test accounts are never listed (Report 34)
      // Phase C filters (25 Nov 2026): public facets only. Delivery counties only while public delivery is switched on
      // (DELIVERY_PUBLIC, off by default) and the artist ticked "show"; galleries from the three-gallery records when installed.
      const gc = (await G.installed(env)) ? await G.contents(env, await HP.published(env, pubSql(env))) : null;
      const delOn = env.DELIVERY_PUBLIC === 'true' && (await locationInstalled(env));
      for (const it of cat.items) {
        const f = {};
        if (delOn) {
          const loc = await one(env, 'SELECT * FROM artist_locations WHERE artist_id = ?', it.artist_id), del = await one(env, 'SELECT * FROM artist_delivery WHERE artist_id = ?', it.artist_id);
          const pd = LOC.publicDelivery(del, loc, { deliveryPublic: true, consentNotice: env.DELIVERY_PUBLIC_NOTICE || null });   // Report 36: needs fresh, recorded consent too
          if (pd && pd.counties.length) f.delivers = pd.counties;
        }
        if (gc) { const gs = G.GALLERIES.filter(g => gc[g].works.some(w => w.artwork_id === it.artwork_id && w.artist_id === it.artist_id)); if (gs.length) f.galleries = gs; }
        if (Object.keys(f).length) it.facets = f;
      }
      return json({ ok: true, ...cat });
    }
    if (p === '/api/pipeline/gallery-order/result' && m === 'POST') {
      const b = await req.json();
      if (b && b.live && typeof b.live === 'object') {
        // what each gallery page on the live site shows (gallery addresses and artwork ids only), for the publication status
        const ok = x => x === null || (x && Array.isArray(x.opening) && Array.isArray(x.rest) && [...x.opening, ...x.rest].every(i => Array.isArray(i) && /^[a-z0-9-]{1,80}$/.test(i[0]) && (i[1] === null || /^w[0-9a-z]{4,30}$/.test(i[1]))));
        if (Object.keys(b.live).some(g => !G.GALLERIES.includes(g) || !ok(b.live[g]))) return json({ ok: false, error: 'Refused' }, 400);
        const live = Object.fromEntries(G.GALLERIES.filter(g => g in b.live).map(g => [g, b.live[g]]));
        const rec = { status: b.status === 'failed' ? 'failed' : 'live', detail: String(b.detail || '').slice(0, 400), live };
        if (JSON.stringify(rec).length <= 3900) await audit(env, 'pipeline', 'pipeline', 'gallery_publication_report', null, rec);
        else await audit(env, 'pipeline', 'pipeline', 'gallery_publication_report', null, { status: rec.status, detail: 'report too large to record', live: {} });
        // persistent failure (founder requirement 29 Nov 2026): once a gallery's automatic retries are used up and it is still
        // not live, the publisher is asked to raise ONE notification for that published arrangement (never repeated)
        const pubState = await CU.publication(env, await HP.published(env, pubSql(env)));
        const stuck = Object.entries(pubState).filter(([, x]) => x.state === 'failed' && x.retries_exhausted && !x.alerted).map(([g]) => g);
        for (const g of stuck) await audit(env, 'pipeline', 'pipeline', 'gallery_publication_alerted', null, { gallery: g });
        return json({ ok: true, ...(stuck.length ? { alert: { title: 'PlotArt gallery publication failed', body: `The published arrangement of ${stuck.join(' and ')} is not live after ${CU.MAX_RETRIES} automatic retries. Last reason: ${rec.detail || 'not recorded'}. Open PlotArt Studio → Galleries → Curate to see the status; publishing again retries.` } } : {}) });
      }
      await audit(env, 'pipeline', 'pipeline', b.status === 'published' ? 'gallery_order_published' : 'gallery_order_failed', null, { detail: String(b.detail || '').slice(0, 2000) });
      return json({ ok: true });
    }
    let mm;
    if ((mm = p.match(/^\/api\/pipeline\/export\/(q[0-9a-z]+)$/)) && m === 'POST') {
      const q = await one(env, "SELECT * FROM publish_queue WHERE id = ? AND status IN ('ready','exporting')", mm[1]);
      if (!q) throw new Bad('Not ready', 409);
      T.refuse(env, q.artist_id, 'its gallery is never exported for publication.');   // before anything is marked exporting
      await env.DB.prepare("UPDATE publish_queue SET status='exporting', updated_at=? WHERE id=?").bind(now(), q.id).run();
      if (q.kind !== 'remove') await placeOnFirstPublication(env, q.artist_id);
      return json({ ok: true, ...(await exportFor(env, q)) });
    }
    if ((mm = p.match(/^\/api\/pipeline\/image\/(q[0-9a-z]+)\/(i[0-9a-z]+)$/)) && m === 'GET') {
      const q = await one(env, "SELECT * FROM publish_queue WHERE id = ? AND status = 'exporting'", mm[1]);
      if (!q) throw new Bad('Not exporting', 409);
      const ex = await exportFor(env, q);
      if (!ex.images.includes(mm[2])) throw new Bad('Not part of this export', 403);
      const img = await one(env, 'SELECT * FROM images WHERE id = ? AND artist_id = ?', mm[2], q.artist_id);
      const o = await env.IMAGES.get(img.r2_key);
      return new Response(o.body, { headers: { 'Content-Type': `image/${img.format}`, 'X-Sha256': img.sha256 } });
    }
    if ((mm = p.match(/^\/api\/pipeline\/result\/(q[0-9a-z]+)$/)) && m === 'POST') {
      const b = await req.json();
      const q = await one(env, "SELECT * FROM publish_queue WHERE id = ? AND status = 'exporting'", mm[1]);
      if (!q) throw new Bad('Not exporting', 409);
      const ok = b.status === 'published';
      await env.DB.prepare('UPDATE publish_queue SET status=?, detail=?, updated_at=? WHERE id=?').bind(ok ? 'published' : 'failed', String(b.detail || '').slice(0, 2000), now(), q.id).run();
      if (ok) {
        await env.DB.prepare("UPDATE publish_queue SET status='superseded', updated_at=? WHERE artist_id=? AND status IN ('published','failed') AND version<?").bind(now(), q.artist_id, q.version).run();
        await env.DB.prepare('UPDATE artists SET first_published_at=COALESCE(first_published_at, ?), updated_at=? WHERE id=?').bind(now(), now(), q.artist_id).run();
      }
      await audit(env, 'pipeline', 'pipeline', ok ? 'published' : 'publish_failed', q.artist_id, { queue: q.id, version: q.version, detail: b.detail });
      return json({ ok: true });
    }
    // Publication recovery (30 Nov 2026). The pipeline asks, at the start of every run, for (a) publications left
    // 'exporting' with no result for STALL_MINUTES (a cancelled or interrupted run) and (b) automatic updates refused by
    // the instant boundary as it was before its 30 Nov fix. It reports what is really on the website; nothing here
    // publishes by itself, approves anything, or touches founder-held items.
    if (p === '/api/pipeline/recovery' && m === 'GET') {
      const cut = new Date(Date.now() - STALL_MINUTES * 60_000).toISOString();
      const stalled = (await all(env, `SELECT q.id, q.artist_id, q.version, q.kind, q.updated_at, a.slug FROM publish_queue q JOIN artists a ON a.id=q.artist_id
        WHERE q.status='exporting' AND q.updated_at < ? ORDER BY q.version`, cut)).filter(q => !T.isTest(env, q.artist_id));
      // A protected release can report itself superseded after its artist pages have already reached PlotArt. Let the
      // publisher compare the complete public gallery package and correct that false failure without asking the founder
      // to publish the same version again. Other kinds of failure are never included here.
      const failedLiveCheck = (await all(env, `SELECT q.id, q.artist_id, q.version, q.kind, q.updated_at, a.slug FROM publish_queue q JOIN artists a ON a.id=q.artist_id
        WHERE q.status='failed' AND q.detail LIKE 'not released (gate, main moved, live check or permission):%'
        AND NOT EXISTS (SELECT 1 FROM publish_queue n WHERE n.artist_id=q.artist_id AND n.id<>q.id
          AND (n.status IN ('ready','exporting') OR (n.version>q.version AND n.status<>'superseded')))
        ORDER BY q.version`)).filter(q => !T.isTest(env, q.artist_id));
      const refused = (await all(env, `SELECT q.id, q.artist_id, q.version FROM publish_queue q WHERE q.status='failed' AND q.kind='instant'
        AND q.detail LIKE '%content-only boundary refused%' AND q.detail LIKE '%artwork details changed%'
        AND NOT EXISTS (SELECT 1 FROM publish_queue n WHERE n.artist_id=q.artist_id AND n.id<>q.id AND (n.status IN ('ready','exporting') OR (n.version>q.version AND n.status<>'superseded')))
        ORDER BY q.version`)).filter(q => !T.isTest(env, q.artist_id));
      const done = new Set((await all(env, "SELECT detail FROM audit WHERE action='publish_auto_retry'")).map(r => { try { return JSON.parse(r.detail).queue; } catch { return null; } }));
      return json({ ok: true, stall_minutes: STALL_MINUTES, stalled, failed_live_check: failedLiveCheck,
        refused_instant: refused.filter(q => !done.has(q.id)) });
    }
    if ((mm = p.match(/^\/api\/pipeline\/reconcile\/(q[0-9a-z]+)$/)) && m === 'POST') {
      const b = await req.json();
      const cut = new Date(Date.now() - STALL_MINUTES * 60_000).toISOString();
      const q = await one(env, 'SELECT * FROM publish_queue WHERE id=?', mm[1]);
      const stalled = q && q.status === 'exporting' && q.updated_at < cut;
      const falseFailure = q && q.status === 'failed' && String(q.detail || '').startsWith('not released (gate, main moved, live check or permission):');
      if (!stalled && !(falseFailure && b.live === true)) throw new Bad('Not a stalled publication or an exact live release awaiting reconciliation', 409);
      T.refuse(env, q.artist_id, 'its gallery is never published.');
      if (b.live === true) {
        // the website already carries exactly this version (the pipeline compares every public gallery.json field):
        // record what happened, whether the run was interrupted or its exact release was later superseded.
        await env.DB.prepare("UPDATE publish_queue SET status='published', detail=?, updated_at=? WHERE id=? AND status IN ('exporting','failed')").bind(String(b.detail || 'live on the website; result recorded by recovery').slice(0, 2000), now(), q.id).run();
        await env.DB.prepare("UPDATE publish_queue SET status='superseded', updated_at=? WHERE artist_id=? AND status IN ('published','failed') AND version<?").bind(now(), q.artist_id, q.version).run();
        await env.DB.prepare('UPDATE artists SET first_published_at=COALESCE(first_published_at, ?), updated_at=? WHERE id=?').bind(now(), now(), q.artist_id).run();
        await audit(env, 'pipeline', 'pipeline', 'publish_reconciled', q.artist_id, { queue: q.id, version: q.version, live: true, detail: b.detail });
        return json({ ok: true, status: 'published' });
      }
      if (falseFailure) throw new Bad('A failed release is changed only after the public gallery matches it exactly', 409);
      // not on the website: send it again (the same approved version; the founder already published it, or it is an automatic
      // update) at most STALL_REQUEUES times, and never over a newer version; after that it is a failure for the founder
      const n = (await one(env, "SELECT COUNT(*) AS n FROM audit WHERE action='publish_stall_requeued' AND artist_id=? AND detail LIKE ?", q.artist_id, `%"queue":"${q.id}"%`)).n;
      const newer = await one(env, "SELECT id FROM publish_queue WHERE artist_id=? AND id<>? AND version>? AND status<>'superseded' LIMIT 1", q.artist_id, q.id, q.version);
      if (n < STALL_REQUEUES && !newer) {
        await env.DB.prepare("UPDATE publish_queue SET status='ready', updated_at=? WHERE id=? AND status='exporting'").bind(now(), q.id).run();
        await audit(env, 'pipeline', 'pipeline', 'publish_stall_requeued', q.artist_id, { queue: q.id, version: q.version, attempt: n + 1 });
        return json({ ok: true, status: 'ready' });
      }
      const why = newer ? 'Stopped: a newer version exists' : `Stalled: no result from ${n + 1} publishing runs and not on the website`;
      await env.DB.prepare("UPDATE publish_queue SET status=?, detail=?, updated_at=? WHERE id=? AND status='exporting'").bind(newer ? 'superseded' : 'failed', why, now(), q.id).run();
      await audit(env, 'pipeline', 'pipeline', newer ? 'publish_stall_superseded' : 'publish_failed', q.artist_id, { queue: q.id, version: q.version, detail: why });
      return json({ ok: true, status: newer ? 'superseded' : 'failed' });
    }
    if ((mm = p.match(/^\/api\/pipeline\/requeue\/(q[0-9a-z]+)$/)) && m === 'POST') {
      // an automatic update refused by the instant boundary before its fix: sent once more, unchanged, through the fixed
      // boundary (which still refuses anything beyond availability, removal or order). Once per item, never twice.
      const q = await one(env, `SELECT * FROM publish_queue q WHERE id=? AND status='failed' AND kind='instant' AND detail LIKE '%content-only boundary refused%'
        AND NOT EXISTS (SELECT 1 FROM publish_queue n WHERE n.artist_id=q.artist_id AND n.id<>q.id AND (n.status IN ('ready','exporting') OR (n.version>q.version AND n.status<>'superseded')))`, mm[1]);
      if (!q) throw new Bad('Not an automatic update that can be sent again', 409);
      T.refuse(env, q.artist_id, 'its gallery is never published.');
      if (await one(env, "SELECT id FROM audit WHERE action='publish_auto_retry' AND detail LIKE ? LIMIT 1", `%"queue":"${q.id}"%`)) throw new Bad('Already sent again once', 409);
      const r = await env.DB.prepare("UPDATE publish_queue SET status='ready', updated_at=? WHERE id=? AND status='failed'").bind(now(), q.id).run();
      if (!r.meta || r.meta.changes !== 1) throw new Bad('Already sent again once', 409);
      await audit(env, 'pipeline', 'pipeline', 'publish_auto_retry', q.artist_id, { queue: q.id, version: q.version, reason: 'instant boundary corrected 30 Nov 2026', previous_failure: String(q.detail || '').slice(0, 2000) });
      return json({ ok: true, status: 'ready' });
    }
    return json({ ok: false }, 404);
  }

  let me = await who(req, env);
  let mm0;
  if (me.role === 'none') {
    if (artistHost && !p.startsWith('/api/')) return Response.redirect(new URL('/login', url), 303);
    // PLOTART-STUDIO-ACCESS-002: a verified email with no invited or active artist account sees who they are signed in
    // as (their OWN verified address only) and a way to sign out and use another address. The wording is identical for
    // unknown, suspended and ended accounts, so the page never says whether any account exists for any address.
    if (p.startsWith('/api/')) return json({ ok: false, error: me.email ? `You're signed in as ${me.email}. We couldn't find an active PlotArt Studio account associated with this email address. If you've already been invited, please sign in using the email address shown in your invitation.` : 'Please sign in.', signout: me.email ? (artistHost ? '/login/logout' : '/cdn-cgi/access/logout') : undefined }, me.email ? 403 : 401);
    if (me.email) return html(A.REFUSED_HTML.replace('{email}', () => escHtml(me.email)), 403);
    return html(A.SIGNED_OUT_HTML.replace('{msg}', 'Please sign in through PlotArt Studio.'), 401);
  }
  if (m !== 'GET') {
    // same-origin only: a custom header cannot be sent cross-site without a CORS preflight, which this Worker never grants
    if (req.headers.get('X-Studio') !== '1') return json({ ok: false, error: 'Refused' }, 403);
    const o = req.headers.get('Origin');
    if (o && o !== url.origin) return json({ ok: false, error: 'Refused' }, 403);
  }

  /* ---- founder-managed onboarding (2 Dec 2026, migration 0039, src/managed.js): the founder prepares a first-time artist's
     DRAFT at their written request, through the artist's own routes and checks, recorded under the founder's address */
  if (p.startsWith('/api/admin/managed/')) {
    if (me.role !== 'founder') return json({ ok: false, error: 'Not available' }, 403);
    let body = null;
    const sub = p.replace(/^\/api\/admin\/managed\/a[0-9a-z]+/, '');
    if (sub === '/enable' || sub === '/end') body = await req.json().catch(() => null);
    let r;
    try { r = await MG.resolve(env, p, m, body, me, { one, latestVersion, audit }); }
    catch (e) { if (e && e.managedRefusal) return json({ ok: false, error: e.error }, e.status); throw e; }
    if (r.response) return json(r.response);
    const founder = me.email;
    env = { ...env, MANAGED_BY: founder };
    me = { role: 'artist', email: r.artist.email, artist: r.artist };
    p = r.path;
  }

  /* ---- agreement texts: the exact fingerprinted files, to any signed-in artist or the founder (read and download) */
  if ((mm0 = p.match(/^\/agreements\/(PA-(?:FAA|GPIL|GAA|EVV|EVC)-\d{4}-\d{2}(?:-\d{2}|-R[234])?)\.(html|pdf)$/)) && m === 'GET') {
    const d = AG.doc(mm0[1]);
    if (!d) return html('Not found', 404);
    // the Gallery Artist Agreement is served to artists only once its approved text is installed (0013); the founder can
    // read the bundled text before that, to review exactly what will be installed
    // the Everyday texts (0042): served to artists only once installed with exactly these fingerprints
    if ([AG.EVV, AG.EVC].includes(mm0[1]) && me.role !== 'founder') {
      let inst = null; try { inst = await one(env, 'SELECT html_sha256, pdf_sha256 FROM everyday_consent_documents WHERE doc_id = ?', mm0[1]); } catch { inst = null; }
      if (!inst || inst.html_sha256 !== d.html_sha256 || inst.pdf_sha256 !== d.pdf_sha256) return html('Not found', 404);
    }
    if ((mm0[1].startsWith('PA-GAA-') || [AG.GPIL_R2, AG.GPIL_R3].includes(mm0[1])) && me.role !== 'founder') {
      const inst = ((await agreementDocs(env)) || []).find(x => x.doc_id === mm0[1]);
      if (!inst || inst.html_sha256 !== d.html_sha256 || inst.pdf_sha256 !== d.pdf_sha256) return html('Not found', 404);
    }
    if (mm0[2] === 'html') return res(d.html, 'text/html; charset=utf-8', 200, { 'X-Document-SHA256': d.html_sha256 });
    return new Response(Uint8Array.from(atob(d.pdf_b64), c => c.charCodeAt(0)), { headers: { ...SEC, 'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="PlotArt-${mm0[1]}.pdf"`, 'X-Document-SHA256': d.pdf_sha256 } });
  }

  /* ---- founder */
  if (p === '/admin' || p.startsWith('/admin/') || p.startsWith('/api/admin/')) {
    if (me.role !== 'founder') return p.startsWith('/api/') ? json({ ok: false, error: 'Not available' }, 403) : html('Not available', 403);
    if (p === '/admin' || p === '/admin/') return html(A.ADMIN_HTML);
    let mm;
    // AML Compliance Desk (migration 0038, src/aml.js): compliance administrators only (COMPLIANCE_EMAILS; unset = founders)
    if (p === '/admin/compliance' || p.startsWith('/api/admin/compliance')) {
      if (!AML.isComplianceAdmin(env, me)) return p.startsWith('/api/') ? json({ ok: false, error: 'Not available' }, 403) : html('Not available', 403);
      if (p === '/admin/compliance') return html(A.COMPLIANCE_HTML);
      const body = async () => (await req.json().catch(() => null)) || {};
      if (p === '/api/admin/compliance' && m === 'GET') return json({ ok: true, ...(await AML.desk(env)) });
      if (p === '/api/admin/compliance/cases' && m === 'POST') return json({ ok: true, ...(await AML.manualCase(env, me.email, await body())) });
      if (p === '/api/admin/compliance/offline-sales' && m === 'POST') return json({ ok: true, ...(await AML.recordOfflineSale(env, me.email, await body())) });
      if ((mm = p.match(/^\/api\/admin\/compliance\/offline-sales\/(os[0-9a-z]+)\/(complete|stop)$/)) && m === 'POST')
        return json({ ok: true, ...(mm[2] === 'complete' ? await AML.completeOfflineSale(env, me.email, mm[1]) : await AML.stopOfflineSale(env, me.email, mm[1])) });
      if ((mm = p.match(/^\/api\/admin\/compliance\/cases\/(ac[0-9a-z]+)$/))) {
        if (m === 'GET') return json({ ok: true, ...(await AML.caseView(env, mm[1])) });
        if (m === 'POST') return json({ ok: true, ...(await AML.updateCase(env, me.email, mm[1], await body())) });
      }
      if ((mm = p.match(/^\/api\/admin\/compliance\/cases\/(ac[0-9a-z]+)\/notes$/)) && m === 'POST') return json({ ok: true, ...(await AML.addNote(env, me.email, mm[1], await body())) });
      return json({ ok: false, error: 'Not found' }, 404);
    }
    if (p === '/admin/gallery') return html(A.ADMIN_HTML);
    if (p === '/admin/ideas') return html(A.ADMIN_HTML);
    if (p === '/api/admin/ideas' && m === 'GET') return json({ ok: true, ...(await ideasAdmin(env)) });
    if ((mm = p.match(/^\/api\/admin\/ideas\/(i[0-9a-z]+)$/)) && m === 'POST') return json({ ok: true, ...(await decideIdea(env, me.email, mm[1], await req.json())) });
    if (p === '/admin/garden') return html(A.ADMIN_HTML);
    if (p === '/admin/agreements') return html(A.ADMIN_HTML);
    if (p === '/admin/leaving') return html(A.ADMIN_HTML);
    if (p === '/admin/hire') return html(A.ADMIN_HTML);
    // Commercial leads and placements (migration 0032): its own page and script, like Basket readiness
    if (p === '/admin/commercial') return html(A.COMMERCIAL_HTML);
    if (p.startsWith('/api/admin/commercial')) {
      const body = async () => (await req.json().catch(() => null)) || {};
      if (p === '/api/admin/commercial' && m === 'GET') return json({ ok: true, ...(await CM.list(env)) });
      if (p === '/api/admin/commercial/rent-invoices' && m === 'POST') { const r = await CM.invoiceRent(env, me.email, await body()); return json({ ok: true, ...r }); }
      if (p === '/api/admin/commercial/catalogue' && m === 'GET') return json({ ok: true, ...(await CM.catalogue(env)) });
      if (p === '/api/admin/commercial/leads' && m === 'POST') { const b = await body(); const c = await CM.createLead(env, me.email, b, { source: b.source }); return json({ ok: true, ...(await CM.view(env, c.id)) }); }
      if ((mm = p.match(/^\/api\/admin\/commercial\/leads\/(cl[0-9a-z]+)$/))) {
        if (m === 'GET') return json({ ok: true, ...(await CM.view(env, mm[1])) });
        if (m === 'PATCH') return json({ ok: true, ...(await CM.updateLead(env, me.email, mm[1], await body())) });
        if (m === 'DELETE') return json({ ok: true, ...(await CM.deleteLead(env, me.email, mm[1], await body())) });
      }
      if ((mm = p.match(/^\/api\/admin\/commercial\/leads\/(cl[0-9a-z]+)\/(notes|selections|documents|placements)$/)) && m === 'POST') {
        const f = { notes: CM.note, selections: CM.addSelection, documents: CM.addDocument, placements: CM.addPlacement }[mm[2]];
        return json({ ok: true, ...(await f(env, me.email, mm[1], await body())) });
      }
      if ((mm = p.match(/^\/api\/admin\/commercial\/selections\/(cs[0-9a-z]+)$/)) && m === 'PATCH') return json({ ok: true, ...(await CM.setSelection(env, me.email, mm[1], await body())) });
      if ((mm = p.match(/^\/api\/admin\/commercial\/documents\/(cd[0-9a-z]+)$/)) && m === 'PATCH') return json({ ok: true, ...(await CM.setDocument(env, me.email, mm[1], await body())) });
      if ((mm = p.match(/^\/api\/admin\/commercial\/documents\/(cd[0-9a-z]+)\/payments$/)) && m === 'POST') return json({ ok: true, ...(await CM.addPayment(env, me.email, mm[1], await body())) });
      if ((mm = p.match(/^\/api\/admin\/commercial\/placements\/(cpl[0-9a-z]+)$/)) && m === 'PATCH') return json({ ok: true, ...(await CM.setPlacement(env, me.email, mm[1], await body())) });
      return json({ ok: false, error: 'Not found' }, 404);
    }
    if (p === '/admin/opportunities') return html(A.ADMIN_HTML);
    if (p === '/admin/featured') return html(A.ADMIN_HTML);
    if (p === '/admin/galleries') return html(A.ADMIN_HTML);
    // Internal test accounts (26 Nov 2026): which artist IDs the founder's screens mark TEST (from configuration only)
    if (p === '/api/admin/test-artists' && m === 'GET') return json({ ok: true, ids: T.testIds(env) });
    /* The test account's programme (26 Nov 2026, founder decision on Report 33): a test account is corrected to Gallery Artist so
       it follows the current agreement route. Only for an account named in TEST_ARTIST_IDS, never for a real artist; no
       agreement record is removed (earlier acceptances stay on record, marked as test acceptances); audit-logged. */
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/test-programme$/)) && m === 'POST') {
      if (!T.isTest(env, mm[1])) throw new Bad('Only an internal test account (TEST_ARTIST_IDS) can have its programme changed here', 409);
      const a = await one(env, 'SELECT id, founding, founding_number FROM artists WHERE id = ?', mm[1]);
      if (!a) throw new Bad('No such artist', 404);
      if (!(await termsInstalled(env))) throw new Bad('The Gallery Artist records are not installed', 503);
      const at = now();
      await env.DB.batch([
        env.DB.prepare('UPDATE artists SET founding = 0, founding_number = NULL, updated_at = ? WHERE id = ?').bind(at, a.id),
        env.DB.prepare(`INSERT INTO artist_terms (artist_id, track, commission_bp, variation_agreed_on, variation_note, set_by, created_at, updated_at)
          VALUES (?, 'gallery_artist', 1500, NULL, NULL, ?, ?, ?) ON CONFLICT(artist_id) DO UPDATE SET track = 'gallery_artist', commission_bp = 1500, set_by = excluded.set_by, updated_at = excluded.updated_at`).bind(a.id, me.email, at, at)]);
      await audit(env, me.email, 'founder', 'test_account_programme', a.id, { from: a.founding ? 'founding' : 'other', to: 'gallery_artist', founding_number_was: a.founding_number });
      return json({ ok: true, programme: 'gallery_artist' });
    }   // Three galleries (Phase C): the founder's management screen
    if (p === '/admin/homepage') return Response.redirect(new URL('/admin/featured', req.url).toString(), 302);   // the tab's earlier address
    // Featured Artists: founder-only; writes homepage_features and the audit only; saving starts the publisher when allowed
    /* Three galleries (Phase B, migration 0023): founder-only. Each route writes only the gallery tables and the audit log. */
    /* Artist location and delivery coverage (Phase C): the founder's read-only overview, filterable by county. */
    if (p === '/api/admin/locations' && m === 'GET') {
      if (!(await locationInstalled(env))) return json({ ok: true, installed: false, artists: [] });
      const county = url.searchParams.get('county');
      if (county && !L.COUNTIES.includes(county)) throw new Bad('Choose a county from the list');
      const rows = await all(env, `SELECT a.id, a.slug, a.display_name, a.account_status, a.county AS profile_county, l.country, l.county, l.town, l.show_location, l.show_town,
        l.confirmed_at, d.scope, d.counties AS delivery_counties, d.show_delivery FROM artists a LEFT JOIN artist_locations l ON l.artist_id = a.id
        LEFT JOIN artist_delivery d ON d.artist_id = a.id WHERE a.account_status <> 'ended' ORDER BY a.display_name COLLATE NOCASE`);
      const list = rows.map(r => {
        const loc = r.country ? { country: r.country, county: r.county, town: r.town, show_location: r.show_location, show_town: r.show_town } : null;
        const del = r.scope ? { scope: r.scope, counties: r.delivery_counties, show_delivery: r.show_delivery } : null;
        return { id: r.id, slug: r.slug, name: r.display_name, status: r.account_status, confirmed: !!r.confirmed_at, place: loc ? LOC.placeLine({ ...loc, show_town: 1 }) : null,
          county: loc ? loc.county : r.profile_county, public: !!(loc && loc.show_location), delivery: del ? LOC.deliveryLine(del, loc) : null, covers: del ? LOC.covered(del, loc) : [],
          delivery_public: !!LOC.publicDelivery(del, loc, { deliveryPublic: env.DELIVERY_PUBLIC === 'true', consentNotice: env.DELIVERY_PUBLIC_NOTICE || null }) };   // Report 36: shown only with fresh recorded consent
      });
      return json({ ok: true, installed: true, counties: L.COUNTIES,
        artists: county ? list.filter(x => x.county === county || x.covers.includes(county)).map(x => ({ ...x, relation: x.county === county ? 'based' : 'delivers' })) : list });
    }
    // Gallery Showcase (Report 37): founder-only; drafts never publish; Publish copies the draft and starts the protected
    // publishing workflow. Independent of Artists in Focus and Gallery order.
    if (p === '/api/admin/showcase' && m === 'GET') return json({ ok: true, ...(await SC.view(env, await HP.published(env, pubSql(env)))) });
    // Unified curation (0029): one arrangement per gallery; the separate showcase writes are closed once it is installed,
    // so the opening row and the rest are only ever saved and published together.
    if (p === '/api/admin/curation' && m === 'GET') {
      const v = await CU.view(env, await HP.published(env, pubSql(env)));
      await retryGalleryPublications(env, me.email, v);
      return json({ ok: true, ...v });
    }
    if ((mm = p.match(/^\/api\/admin\/curation\/([a-z]+)$/)) && m === 'PUT') return json({ ok: true, ...(await CU.saveDraft(env, me.email, mm[1], await req.json().catch(() => null), await HP.published(env, pubSql(env)))) });
    if ((mm = p.match(/^\/api\/admin\/curation\/([a-z]+)\/publish$/)) && m === 'POST') {
      const r = await CU.publish(env, me.email, mm[1], await HP.published(env, pubSql(env)));
      const publish = await requestGalleryPublish(env);
      await audit(env, me.email, 'founder', 'gallery_publish_requested', null, { reason: 'Publish in Curate', gallery: mm[1], result: publish });
      return json({ ok: true, ...(await CU.view(env, await HP.published(env, pubSql(env)))), publish });
    }
    if (p.startsWith('/api/admin/showcase/') && ['PUT', 'POST'].includes(m) && await CU.installed(env)) throw new Bad('The opening row is now part of Curate: arrange the whole gallery there', 409);
    if ((mm = p.match(/^\/api\/admin\/showcase\/([a-z]+)$/)) && m === 'PUT') return json({ ok: true, ...(await SC.saveDraft(env, me.email, mm[1], await req.json().catch(() => null), await HP.published(env, pubSql(env)))) });
    if ((mm = p.match(/^\/api\/admin\/showcase\/([a-z]+)\/publish$/)) && m === 'POST') {
      const r = await SC.publish(env, me.email, mm[1], await HP.published(env, pubSql(env)));
      return json({ ok: true, ...r, publish: await requestGalleryPublish(env) });
    }
    if (p === '/api/admin/galleries' && m === 'GET') {
      // Phase C (Track C, 25 Nov 2026): the founder's Galleries screen also needs who can be invited, each published artist's
      // shown works (title and main photograph, for placements and Artists in Focus) and who holds Contemporary positions 01-25.
      // Read-only; nothing here writes.
      const pub = await HP.published(env, pubSql(env)), v = await G.adminView(env, pub);
      if (!v.installed) return json({ ok: true, ...v });
      const people = await all(env, "SELECT id, slug, display_name, account_status FROM artists WHERE account_status IN ('invited','active') ORDER BY display_name COLLATE NOCASE");
      const held = (await all(env, 'SELECT artist_id FROM gallery_positions WHERE artist_id IS NOT NULL')).map(r => r.artist_id);
      return json({ ok: true, ...v, artists: people, held,
        published: pub.map(a => ({ artist_id: a.artist_id, slug: a.slug, display_name: a.display_name,
          works: a.works.map(w => ({ id: w.id, title: w.title, year: w.year, image: w.image })) })) });
    }
    if ((mm = p.match(/^\/api\/admin\/galleries\/([a-z_]+)\/targets$/)) && m === 'PUT') return json({ ok: true, gallery: await G.setTargets(env, me.email, mm[1], await req.json().catch(() => null)) });
    if ((mm = p.match(/^\/api\/admin\/galleries\/([a-z_]+)\/status$/)) && m === 'POST') {
      // One coordinated process (29 Nov 2026): the Studio status is the gallery's public status. Opening needs something to
      // show, publishes the default arrangement if none was ever published, and starts publishing at once (the publisher
      // then opens or closes the public page, verified and released like any gallery update; the schedule is the fallback).
      const body = await req.json().catch(() => null), pub = await HP.published(env, pubSql(env));
      if (body && body.status === 'open' && body.confirm) await CU.readyToOpen(env, mm[1], pub);
      const r = await G.setStatus(env, me.email, mm[1], body, pub);
      if (r.changed && body.status === 'open') await CU.publishIfNever(env, me.email, mm[1], pub);
      return json({ ok: true, ...r, publish: r.changed ? await requestGalleryPublish(env) : 'none' });
    }
    // Manage galleries from an artist's record (founder brief 29 Nov 2026): read, one action per gallery, and move.
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/galleries$/)) && m === 'GET') return json({ ok: true, ...(await G.artistGalleries(env, mm[1], await HP.published(env, pubSql(env)))) });
    // Founder-controlled curation (29 Nov 2026): Save gallery placement on one artist, and bulk placement from the Artists screen.
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/galleries$/)) && m === 'PUT') return json({ ok: true, ...(await G.savePlacement(env, me.email, mm[1], await req.json().catch(() => null), await HP.published(env, pubSql(env)))) });
    if ((mm = p.match(/^\/api\/admin\/galleries\/([a-z_]+)\/placement$/)) && m === 'POST') return json({ ok: true, ...(await G.bulkPlacement(env, me.email, mm[1], await req.json().catch(() => null))) });
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/galleries\/move$/)) && m === 'POST') return json({ ok: true, ...(await G.founderMove(env, me.email, mm[1], await req.json().catch(() => null), await HP.published(env, pubSql(env)))) });
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/galleries\/([a-z_]+)\/(add|approve|refuse|cancel|remove)$/)) && m === 'POST')
      return json({ ok: true, ...(await G.founderArtistAction(env, me.email, mm[1], mm[2], mm[3], await HP.published(env, pubSql(env)))) });
    if ((mm = p.match(/^\/api\/admin\/galleries\/([a-z_]+)\/members$/)) && m === 'POST') return json({ ok: true, ...(await G.founderPropose(env, me.email, mm[1], await req.json().catch(() => null))) });
    if ((mm = p.match(/^\/api\/admin\/galleries\/([a-z_]+)\/members\/(a[0-9a-z]+)\/(approve|refuse|withdraw)$/)) && m === 'POST')
      return json({ ok: true, ...(mm[3] === 'approve' ? await G.founderApprove(env, me.email, mm[1], mm[2]) : await G.founderClose(env, me.email, mm[1], mm[2], mm[3] === 'refuse' ? 'refused' : 'withdrawn')) });
    if ((mm = p.match(/^\/api\/admin\/galleries\/([a-z_]+)\/artworks\/(w[0-9a-z]+)\/(place|refuse|withdraw|restore)$/)) && m === 'POST') return json({ ok: true, ...(await G.founderPlacement(env, me.email, mm[1], mm[2], mm[3])) });
    if ((mm = p.match(/^\/api\/admin\/galleries\/([a-z_]+)\/order$/)) && m === 'PUT') return json({ ok: true, order: await G.saveOrder(env, me.email, mm[1], await req.json().catch(() => null)) });
    if ((mm = p.match(/^\/api\/admin\/galleries\/([a-z_]+)\/features$/)) && m === 'PUT') return json({ ok: true, features: await G.saveFeatures(env, me.email, mm[1], await req.json().catch(() => null), await HP.published(env, pubSql(env))) });
    if (p === '/api/admin/image-use/requests' && m === 'POST') return json({ ok: true, request: await G.requestConsent(env, me.email, await req.json().catch(() => null)) });
    if ((mm = p.match(/^\/api\/admin\/image-use\/requests\/(u[0-9a-z]+)\/cancel$/)) && m === 'POST') return json({ ok: true, ...(await G.cancelRequest(env, me.email, mm[1])) });
    if (p === '/api/admin/image-use/record' && m === 'POST') return json({ ok: true, ...(await G.recordEmailConsent(env, me.email, await req.json().catch(() => null))) });
    if (p === '/api/admin/featured' && m === 'GET') return json({ ok: true, ...(await HP.view(env, pubSql(env))) });
    if (p === '/api/admin/featured' && m === 'PUT') {
      const r = await HP.save(env, me.email, await req.json().catch(() => null), pubSql(env));
      return json({ ok: true, ...r, publish: r.changed ? await requestGalleryPublish(env) : 'none', ...(await HP.view(env, pubSql(env))) });
    }
    if ((mm = p.match(/^\/api\/admin\/featured\/image\/(i[0-9a-z]+)$/)) && m === 'GET') {
      const img = await HP.previewable(env, mm[1], pubSql(env));
      return img ? previewImage(env, img) : res('Not found', 'text/plain', 404);
    }
    if (p === '/api/admin/opportunities' && m === 'GET') {   // read-only: the founder never edits an artist's answers
      const v = await O.adminView(env);
      // Report 35: general delivery to buyers and hirers (the Profile) beside, never merged with, placement logistics.
      if (v.installed && await locationInstalled(env)) {
        const del = new Map((await all(env, 'SELECT d.*, l.country FROM artist_delivery d LEFT JOIN artist_locations l ON l.artist_id = d.artist_id')).map(r => [r.artist_id, r]));
        for (const it of v.items) it.general = LOC.generalView(del.get(it.id) || null);
        v.transport_installed = await transportInstalled(env);
        v.general_installed = true;
      }
      return json({ ok: true, ...v });
    }
    // decision D6 (5 Dec 2026): the founder can no longer record an artist's agreement to public display (refused, 410)
    if (p === '/api/admin/opportunities/confirm' && m === 'POST') await O.founderConfirm();
    // displays recorded that way already show nothing; this sends each affected live gallery its usual instant update, so the
    // website drops "Open to" now rather than at the artist's next change. Only open_to changes; repeating it changes nothing.
    if (p === '/api/admin/opportunities/withdraw-founder-recorded' && m === 'POST') {
      const items = [];
      for (const id of await O.founderRecordedIds(env)) {
        const artist = await one(env, 'SELECT * FROM artists WHERE id = ?', id);
        if (artist) items.push({ artist_id: id, instant_version: await instant(env, artist, me.email, 'opportunities_hidden_until_artist_confirms') });
      }
      await audit(env, me.email, 'founder', 'opportunities_founder_recorded_withdrawn', null, { artists: items.length, updates: items.filter(x => x.instant_version).length });
      return json({ ok: true, items });
    }
    /* Managed checkout pilot (test mode; off by default). Separate from the gallery, its publishing and the agreements. */
    if (p === '/admin/checkout') return html(A.CHECKOUT_HTML);
    if (p === '/admin/baskets') return html(A.BASKETS_HTML);   // the Review desk's Basket readiness tab
    // TEST only: the synthetic basket gallery for the founder's inspection (behind this Studio's Access; never in production)
    if ((p === '/admin/basket-gallery' || /^\/admin\/basket-gallery\/[A-Za-z0-9_-]{1,64}$/.test(p)) && m === 'GET' && BP.stagingGallery(env) && ['test', 'local'].includes(env.ENVIRONMENT)) {
      const r = await BG.route(env, url, { page: BP.page, esc: BP.esc, eur: BP.eur }, 'studio'); if (r) return r;
    }
    // Commercial Conversion Sprint 1 (26 Nov 2026): aggregate, server-confirmed outcomes from existing records; counts only
    if (p === '/api/admin/outcomes' && m === 'GET') return json({ ok: true, ...(await OUTCOMES(env)) });
    if (p.startsWith('/api/admin/checkout')) {
      if (p === '/api/admin/checkout' && m === 'GET') return json({ ok: true, ...(await CO.adminView(env)) });
      if (!(await CO.installed(env))) return json({ ok: false, error: 'The payment pilot is not installed' }, 409);
      if (p === '/api/admin/checkout/orders' && m === 'POST') { const ob = await req.json(); T.refuseLive(env, String(ob && ob.artist_id || '')); return json({ ok: true, ...(await CO.createOrder(env, me.email, ob)) }); }
      if (p === '/api/admin/checkout/digest/send' && m === 'POST') return json({ ok: true, ...(await CO.sendFounderDigest(env, me.email)) });
      if (p === '/api/admin/checkout/pause' && m === 'POST') return json({ ok: true, ...(await CO.setPause(env, me.email, await req.json().catch(() => ({})))) });
      if (p === '/api/admin/checkout/baskets' && m === 'GET') return json({ ok: true, ...(await BK.adminList(env)) });
      if (p === '/api/admin/checkout/baskets/artists' && m === 'GET') return json({ ok: true, ...(await BK.adminArtists(env)) });
      // delivery safety (22 Nov 2026): the founder reviews each exact delivery-offer version before it can be bought online
      if (p === '/api/admin/checkout/baskets/offers' && m === 'GET') {
        const offers = await BK.adminOffers(env);
        return json({ ok: true, ...offers, price_groups: await DP.deliveryPriceGroups(env, offers.offers, { one, all, latestVersion, liveVersion, isTest: T.isTest }) });
      }
      if (p === '/api/admin/checkout/baskets/delivery-prices' && m === 'POST')
        return json({ ok: true, ...(await DP.prepareDeliveryPrices(env, me.email, await req.json().catch(() => null), { one, all, latestVersion, liveVersion, isTest: T.isTest, adminOffers: BK.adminOffers, Bad, changesOf: L.changes, tierOf: L.tierOf, now, rid })) });
      if ((mm = p.match(/^\/api\/admin\/checkout\/baskets\/offers\/([A-Za-z0-9_-]{1,64})\/review$/)) && m === 'POST') return json({ ok: true, ...(await BK.reviewOffer(env, me.email, mm[1], await req.json().catch(() => ({})))) });
      if (p === '/api/admin/checkout/baskets/eligibility' && m === 'GET') return json({ ok: true, ...(await BK.adminEligibility(env, String(url.searchParams.get('ids') || '').split(',').filter(Boolean))) });
      if ((mm = p.match(/^\/api\/admin\/checkout\/baskets\/(b[0-9a-z]+)(?:\/([a-z]+))?$/))) {
        if (!mm[2] && m === 'GET') return json({ ok: true, ...(await BK.adminDetail(env, mm[1])) });
        if (mm[2] === 'reconcile' && m === 'POST') return json({ ok: true, ...(await BK.adminReconcile(env, me.email, mm[1])) });
        if (mm[2] === 'cancel' && m === 'POST') return json({ ok: true, ...(await BK.adminCancel(env, me.email, mm[1], await req.json().catch(() => ({})))) });
      }
      if ((mm = p.match(/^\/api\/admin\/checkout\/alerts\/(\d+)$/)) && m === 'POST') return json({ ok: true, founder_alerts: await CO.setFounderAlert(env, me.email, mm[1], await req.json().catch(() => ({}))) });
      if ((mm = p.match(/^\/api\/admin\/checkout\/holds\/(h[0-9a-z]+)$/)) && m === 'POST') return json({ ok: true, ...(await CO.reviewHold(env, me.email, mm[1], await req.json())) });
      if ((mm = p.match(/^\/api\/admin\/checkout\/accounts\/([0-9a-z]+)\/refresh$/)) && m === 'POST') return json({ ok: true, ...(await CO.refreshAccount(env, mm[1])) });
      if ((mm = p.match(/^\/api\/admin\/checkout\/orders\/(o[0-9a-z]+)(?:\/([a-z]+))?$/))) {
        const o = await CO.getOrder(env, mm[1]);
        if (!o) return json({ ok: false, error: 'Not found' }, 404);
        const b = m === 'GET' ? null : await req.json().catch(() => ({}));
        if (!mm[2] && m === 'GET') return json({ ok: true, ...(await CO.orderDetail(env, o, 'founder')) });
        if (!mm[2] && m === 'PUT') return json({ ok: true, ...(await CO.updateOrder(env, me.email, o.id, b)) });
        if (m === 'POST') switch (mm[2]) {
          case 'send': return json({ ok: true, ...(await CO.requestArtist(env, me.email, o.id)) });
          case 'issue': return json({ ok: true, ...(await CO.issueQuote(env, me.email, o.id, b)) });
          case 'cancel': await CO.cancelOrder(env, o, me.email, b.reason); return json({ ok: true, ...(await CO.orderDetail(env, await CO.getOrder(env, o.id), 'founder')) });
          case 'refund': return json({ ok: true, ...(await CO.refund(env, me.email, o.id, b)) });
          case 'reconcile': return json({ ok: true, ...(await CO.reconcile(env, me.email, o.id)) });
          case 'fulfilment': return json({ ok: true, ...(await CO.fulfilment(env, me.email, 'founder', o, b)) });
          case 'close': return json({ ok: true, ...(await CO.closeOrder(env, me.email, o.id)) });
          case 'hold': return json({ ok: true, ...(await CO.placeHold(env, me.email, o.id, b)) });
          case 'repaid': return json({ ok: true, ...(await CO.recordExternalRepayment(env, me.email, o.id, b)) });
          case 'processing': await CO.reconcileProcessing(env, o, me.email); return json({ ok: true, ...(await CO.orderDetail(env, await CO.getOrder(env, o.id), 'founder')) });
          case 'shortfallpaid': return json({ ok: true, ...(await CO.recordShortfallPaid(env, me.email, o.id, b)) });
          case 'shortfallreturned': return json({ ok: true, ...(await CO.recordShortfallReturned(env, me.email, o.id, b)) });
          case 'confirmation': return json({ ok: true, ...(await CO.resendConfirmation(env, me.email, o.id, b || {})) });
        }
      }
      return json({ ok: false }, 404);
    }
    if (p.startsWith('/api/admin/hire') && !(await H.installed(env))) return json({ ok: false, error: 'Art for Hire is not installed' }, 409);
    if (p === '/api/admin/hire' && m === 'GET') return json({ ok: true, ...(await H.adminView(env)) });
    if ((mm = p.match(/^\/api\/admin\/hire\/artwork\/(w[0-9a-z]+)\/decision$/)) && m === 'POST') return json({ ok: true, ...(await H.decide(env, me.email, mm[1], await req.json())) });
    if (p === '/api/admin/hire/permissions' && m === 'POST') return json({ ok: true, ...(await H.recordPermission(env, me.email, await req.json())) });
    // Hire reports (migration 0008, PA-AFH r5 6.5–6.6): the founder's manual invoice and payment records, and a CSV for them
    if (p === '/api/admin/hire/reports' && m === 'GET') return json({ ok: true, ...(await H.adminReports(env)) });
    if (p === '/api/admin/hire/reports.csv' && m === 'GET') return res(await H.reportsCsv(env, me.email), 'text/csv; charset=utf-8', 200,
      { 'Content-Disposition': `attachment; filename="plotart-hire-reports-${now().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' });
    if ((mm = p.match(/^\/api\/admin\/hire\/reports\/(hr[0-9a-z]+)\/record$/)) && m === 'POST') return json({ ok: true, ...(await H.setRecord(env, me.email, mm[1], await req.json())) });
    if (p === '/api/admin/garden' && m === 'GET') return json({ ok: true, ...(await gardenAdmin(env)) });
    if ((mm = p.match(/^\/api\/admin\/garden\/(g[0-9a-z]+)$/)) && m === 'POST') return json({ ok: true, ...(await decideListing(env, me.email, mm[1], await req.json())) });
    if (p === '/api/admin/gallery-order' && m === 'GET') return json({ ok: true, ...(await galleryOrder(env)) });
    if (p === '/api/admin/gallery-order' && m === 'PUT') return json({ ok: true, ...(await saveGalleryOrder(env, me.email, await req.json())) });
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/founding-number$/)) && m === 'PUT') {
      const b = await req.json(), a = await one(env, 'SELECT id, founding, founding_number FROM artists WHERE id = ?', mm[1]);
      if (!a) throw new Bad('Not found', 404);
      const open = (await openFoundingNumbers(env)).find(r => r.artist_id === a.id) || null;
      const current = open ? open.founding_number : a.founding_number;
      const n = b.founding_number == null || b.founding_number === '' ? null : Number(b.founding_number);
      if (n !== null && (!Number.isInteger(n) || n < 1 || n > 999)) throw new Bad('A Founding Artist number is from 1 to 999');
      if (n !== null && !a.founding) throw new Bad('Only a Founding Artist has a Founding Artist number');
      if (n !== null) T.refuse(env, a.id, 'it never holds a Founding Artist number.');
      if (open && n !== current) throw new Bad(`Founding No. ${current} is permanent and can’t be changed`, 409);
      if (n !== null && (await one(env, 'SELECT id FROM artists WHERE founding_number = ? AND id <> ?', n, a.id)
        || (await openFoundingNumbers(env)).some(r => r.founding_number === n && r.artist_id !== a.id))) throw new Bad(`No. ${n} is already held by another artist`, 409);
      if (n !== null && n > 25) {
        if (!(await openFoundingNumbersInstalled(env))) throw new Bad('Open Founding Artist numbers need migration 0031.', 503);
        if (current !== null && current !== undefined && current !== n) throw new Bad(`Founding No. ${current} is already assigned`, 409);
        if (!open) await env.DB.prepare('INSERT INTO founding_artist_numbers (artist_id, founding_number, assigned_by, assigned_at) VALUES (?,?,?,?)').bind(a.id, n, me.email, now()).run();
      } else {
        await env.DB.prepare('UPDATE artists SET founding_number=?, updated_at=? WHERE id=?').bind(n, now(), a.id).run();
      }
      await audit(env, me.email, 'founder', 'founding_number', a.id, { from: current, to: n });
      return json({ ok: true, founding_number: n });
    }
    /* ---- Founding 25 applications with artwork images (private bucket plotart-applications; founder only) */
    if (p === '/admin/application-review.js' && m === 'GET') return new Response(REVIEW_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
    if (p === '/admin/applications' || /^\/admin\/applications\/(?:F25|PA-AP)-\d{6}-[0-9A-F]{6}$/.test(p)) return html(A.ADMIN_HTML.replace('</body>', '<script src="/admin/application-review.js" defer></script></body>'));
    if ((mm = p.match(/^\/admin\/applications\/((?:F25|PA-AP)-\d{6}-[0-9A-F]{6})\/img\/((?:[1-5]|review\/uploads\/[0-9a-f-]{36})\.(?:jpg|png|webp))$/)) && m === 'GET') {
      if (!env.APPLICATIONS) return html('Not found', 404);
      const o = await env.APPLICATIONS.get(`applications/${mm[1]}/${mm[2]}`);
      if (!o) return html('Not found', 404);
      return new Response(o.body, { headers: { 'Content-Type': (o.httpMetadata && o.httpMetadata.contentType) || 'image/jpeg', 'Cache-Control': 'private, no-store',
        'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' } });
    }
    if ((mm = p.match(/^\/api\/admin\/applications\/(PA-AP-\d{6}-[0-9A-F]{6})\/review$/)) && m === 'GET') {
      if (!GAR.reviewConfigured(env)) return json({ ok:false,error:'Review service not configured' },503);
      try { return json({ok:true,review:await GAR.getReview(env,mm[1])}); }
      catch(e) { return json({ok:false,error:e.message},409); }
    }
    if ((mm = p.match(/^\/api\/admin\/applications\/(PA-AP-\d{6}-[0-9A-F]{6})\/review$/)) && m === 'POST') {
      if (!GAR.reviewConfigured(env)) return json({ok:false,error:'Review service not configured'},503);
      const raw=await req.text(); if(raw.length>16000)throw new Bad('Request too large',413);
      const b=JSON.parse(raw);
      if (!b || !['under_review','info_requested','accepted','declined'].includes(b.status)) throw new Bad('Invalid review action');
      try {
        const result=await GAR.saveReview(env,mm[1],b,me.email);
        await audit(env,me.email,'founder','gallery_application_review',null,{ref:mm[1],status:b.status});
        return json({ok:true,review:result,email_sent:!!b.message});
      } catch(e) { return json({ok:false,error:e.message},409); }
    }
    if ((mm = p.match(/^\/api\/admin\/applications\/(PA-AP-\d{6}-[0-9A-F]{6})\/review\/retry$/)) && m === 'POST') {
      const b=await req.json(); try { return json({ok:true,review:await GAR.retryReview(env,mm[1],b.action_id)}); } catch(e){return json({ok:false,error:e.message},e.status||409);}
    }
    if ((mm = p.match(/^\/api\/admin\/applications\/(PA-AP-\d{6}-[0-9A-F]{6})\/review\/history\/(\d+)$/)) && m === 'GET') {
      try{return json({ok:true,application:await GAR.reviewSnapshot(env,mm[1],mm[2])});}catch(e){return json({ok:false,error:e.message},e.status||409);}
    }
    if (p === '/api/admin/applications' && m === 'GET') return json({ ok: true, ...(await applications(env)) });
    if ((mm = p.match(/^\/api\/admin\/applications\/((?:F25|PA-AP)-\d{6}-[0-9A-F]{6})$/)) && m === 'GET') {
      const a = await application(env, mm[1]);
      return a ? json({ ok: true, application: a }) : json({ ok: false, error: 'Not found' }, 404);
    }
    if ((mm = p.match(/^\/api\/admin\/applications\/((?:F25|PA-AP)-\d{6}-[0-9A-F]{6})\/erase$/)) && m === 'POST') {
      if (!env.APPLICATIONS) throw new Bad('Image storage is not connected', 500);
      if(mm[1]==='PA-AP-261116-7C1EB4')throw new Bad('This existing application is protected',409);
      if(mm[1].startsWith('PA-AP-') && GAR.reviewConfigured(env))await GAR.eraseReview(env,mm[1]);
      let cursor,erased=0; do { const l=await env.APPLICATIONS.list({prefix:`applications/${mm[1]}/`,cursor}); await Promise.all(l.objects.map(o=>env.APPLICATIONS.delete(o.key))); erased+=l.objects.length; cursor=l.truncated?l.cursor:null; }while(cursor);
      await audit(env, me.email, 'founder', 'application_images_erased', null, { ref: mm[1], objects: erased });
      return json({ ok: true, erased });
    }
    // Founder preview of an artist's saved, unpublished draft (18 Nov 2026): read-only (GET only, the same renderer as
    // the artist's own preview), behind the founder sign-in like the rest of /admin, never cached, never indexed.
    if ((mm = p.match(/^\/admin\/preview\/d-(a[0-9a-z]+)\/(.*)$/))) {
      if (m !== 'GET') return html('Not found', 404);
      const a = await one(env, 'SELECT id FROM artists WHERE id=?', mm[1]);
      if (!a) return html('Not found', 404);
      const rest = mm[2];
      if (rest.startsWith('img/')) { const img = await one(env, 'SELECT * FROM images WHERE id=? AND artist_id=? AND deleted_at IS NULL', rest.slice(4), a.id); return img ? previewImage(env, img) : html('Not found', 404); }
      const d = await load(env, a.id);
      await audit(env, me.email, 'founder', 'draft_preview_viewed', a.id, { page: rest || 'index.html' });
      // onboarding progress for the founder (1 Dec 2026): the same checklist the artist sees, read only; nothing here
      // submits, approves, changes or notifies anything
      const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
      let progress = '';
      try {
        const st = await status(env, await one(env, 'SELECT * FROM artists WHERE id=?', a.id));
        const label = { draft: 'Setting up', in_review: 'Submitted, waiting for your review', changes_requested: 'Changes requested', approved: 'Approved, not yet live', publishing: 'Publishing', live: 'Published' }[st.state] || st.state;
        const left = st.checklist.map(i => i.text);
        progress = ` · <b>${esc(label)}</b> · ${st.counts.works} ${st.counts.works === 1 ? 'work' : 'works'} saved · ${left.length ? `${left.length} to finish: ${esc(left.slice(0, 4).join('; '))}${left.length > 4 ? '…' : ''}` : 'checklist complete'}`;
        // every saved work, including those the page below can't show yet (no main photograph)
        const works = (d.works || []).filter(w => !w.archived);
        if (works.length) progress += `<br>Works saved: ${works.map(w => {
          const n = (d.images || []).filter(i => i.artwork_id === w.id && !i.deleted_at).length;
          const price = w.price_on_request ? 'price on request' : w.price_eur ? `€${Number(w.price_eur).toLocaleString('en-IE')}` : 'no price';
          return `${esc(w.title || 'Untitled')} (${esc(price)}, ${esc(String(w.availability || '').replace(/_/g, ' '))}, ${n} ${n === 1 ? 'photo' : 'photos'})`;
        }).join(' · ')}`;
      } catch { progress = ''; }
      const r = previewRoute(rest, previewPkg(L.snapshot(d.artist, d.works, d.images), d.images),
        `View Studio · ${esc(d.artist.display_name)}’s saved Studio as it is now, including changes not yet submitted · <b>Unpublished draft, not live</b> · read-only, founder only${progress} · <a href="/admin">Back to the review desk</a>`);
      r.headers.set('Cache-Control', 'no-store');
      return r;
    }
    if ((mm = p.match(/^\/admin\/preview\/(s[0-9a-z]+|v-([0-9a-z]+)-(\d+))\/(.*)$/))) {
      let snap, artistId;
      if (mm[1].startsWith('s')) { const s = await one(env, 'SELECT * FROM submissions WHERE id=?', mm[1]); if (!s) return html('Not found', 404); snap = JSON.parse(s.snapshot); artistId = s.artist_id; }
      else { const v = await one(env, 'SELECT * FROM versions WHERE artist_id=? AND version=?', mm[2], Number(mm[3])); if (!v) return html('Not found', 404); snap = JSON.parse(v.snapshot); artistId = mm[2]; }
      const rest = mm[4];
      if (rest.startsWith('img/')) { const img = await one(env, 'SELECT * FROM images WHERE id=? AND artist_id=?', rest.slice(4), artistId); return img ? previewImage(env, img) : html('Not found', 404); }
      const images = await all(env, 'SELECT * FROM images WHERE artist_id=?', artistId);
      return previewRoute(rest, previewPkg(snap, images), `Unpublished ${mm[1].startsWith('s') ? 'submission' : 'version waiting to publish'} · not live · founder only · <a href="/admin">Back to the review desk</a>`);
    }
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/checklist$/)) && m === 'GET') {
      // PLOTART-STUDIO-SUBMISSION-002: the founder's read-only view of one artist's submission checklist. Same rules
      // and wording as the artist sees; nothing here can change, waive or bypass an item.
      const a = await one(env, 'SELECT * FROM artists WHERE id=?', mm[1]);
      if (!a) return json({ ok: false, error: 'Artist not found' }, 404);
      const st = await status(env, a);
      return json({ ok: true, artist: { id: a.id, display_name: a.display_name }, state: st.state, works: st.counts.works, count: st.checklist.length, items: st.checklist });
    }
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/agreement$/)) && m === 'GET') {
      const a = await one(env, 'SELECT * FROM artists WHERE id=?', mm[1]);
      if (!a) return json({ ok: false, error: 'Artist not found' }, 404);
      const [shown] = applyOpenFoundingNumbers([a], await openFoundingNumbers(env));
      const ag = await agreementState(env, a);
      const log = (await agreementDocs(env)) ? await all(env, 'SELECT reference, route, introduced_at, founding, founding_year_end, late_entry, corrects, logged_at FROM enquiry_log WHERE artist_id=? ORDER BY introduced_at DESC', a.id) : [];
      return json({ ok: true, artist: { id: a.id, display_name: a.display_name, founding: !!a.founding, founding_number: shown.founding_number, first_published_at: a.first_published_at, account_status: a.account_status },
        agreement: { ...agreementSummary(ag), history: effectiveRows(ag.history, await corrections(env, a.id)) }, documents: (await agreementDocs(env)) || [], enquiries: log,
        participation: await participation(env, a), terms: await termsFor(env, a.id), terms_installed: await termsInstalled(env) });
    }
    /* Gallery Artist terms (Phase 2, 13 Nov 2026; agreement clause 13). Founder only. The rate is 15% unless a written
       individual variation says otherwise (never higher); the date of that written variation is recorded; the note is
       private to the founder and never shown to the artist, published or exported. Every change is audited. */
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/terms$/)) && m === 'PUT') {
      const t = await termsFor(env, mm[1]);
      if (!t) throw new Bad('Only an artist invited as a Gallery Artist has Gallery Artist terms', 404);
      const b = await req.json();
      const bp = Number(b.commission_bp);
      if (!Number.isInteger(bp) || bp < 0 || bp > 1500) throw new Bad('The commission rate is a whole number of basis points from 0 to 1500 (15%)');
      const day = b.variation_agreed_on === null || b.variation_agreed_on === '' || b.variation_agreed_on === undefined ? null : String(b.variation_agreed_on);
      if (day !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || AG.addDays(day, 0) !== day || day > AG.dublinToday())) throw new Bad('Enter the date the variation was agreed in writing (not in the future)');
      if (bp !== 1500 && !day) throw new Bad('A rate other than 15% needs the date of the written variation (agreement clause 13)');
      const note = b.variation_note === null || b.variation_note === undefined || String(b.variation_note).trim() === '' ? null : String(b.variation_note).trim();
      if (note && note.length > 1000) throw new Bad('Keep the private note to 1,000 characters');
      await env.DB.prepare('UPDATE artist_terms SET commission_bp=?, variation_agreed_on=?, variation_note=?, set_by=?, updated_at=? WHERE artist_id=?')
        .bind(bp, day, note, me.email, now(), mm[1]).run();
      await audit(env, me.email, 'founder', 'terms_changed', mm[1], { from_bp: t.commission_bp, to_bp: bp, variation_agreed_on: day, note_changed: (t.variation_note || null) !== note });
      return json({ ok: true, terms: await termsFor(env, mm[1]) });
    }
    if (p === '/api/admin/enquiry-log' && m === 'GET') return json({ ok: true, ...(await enquiryLog(env)) });
    if (p === '/api/admin/participation' && m === 'GET') return json({ ok: true, ...(await participationAdmin(env)) });
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/end$/)) && m === 'POST') return json({ ok: true, ...(await endParticipation(env, me.email, mm[1], await req.json())) });
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/erase-originals$/)) && m === 'POST') {
      const b = await req.json();
      if (b.confirm !== true) throw new Bad('Confirm the deletion before continuing');
      const why = String(b.reason || '').trim();
      if (why.length < 10 || why.length > 280) throw new Bad('Give the reason (10–280 characters), e.g. the artist asked for earlier deletion');
      return json({ ok: true, ...(await eraseOriginals(env, mm[1], me.email, 'early, on request: ' + why)) });
    }
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/acceptance-corrections$/)) && m === 'POST') return json({ ok: true, ...(await correctAcceptance(env, me.email, mm[1], await req.json())) });
    if (p === '/api/admin/enquiry-log' && m === 'POST') return json({ ok: true, ...(await logEnquiry(env, me.email, await req.json())) });
    if (p === '/api/admin/overview' && m === 'GET') return json({ ok: true, ...(await overview(env)) });
    if (p === '/api/admin/selftest' && m === 'POST') return json({ ok: true, ...(await selftest(env, me)) });
    if (p === '/api/admin/artists' && m === 'POST') {
      const b = await req.json();
      if (b.invite !== undefined && typeof b.invite !== 'boolean') throw new Bad('invite must be true or false');
      const email = L.artistEmail(b.email);
      if (founderEmails(env).includes(email)) throw new Bad('That is a founder address and can’t be used for an artist account', 409);
      const name = L.text(b.display_name, 2, 80, 'Name');
      const slug = String(b.slug || L.slugify(name));
      if (!L.SLUG.test(slug)) throw new Bad('Gallery address: lower-case words joined by hyphens');
      if (b.application_ref && !APP_REF.test(b.application_ref)) throw new Bad('Application reference looks like F25-YYMMDD-XXXXXX or PA-AP-YYMMDD-XXXXXX');
      if (await one(env, 'SELECT id FROM artists WHERE email=? OR slug=?', email, slug)) throw new Bad('An artist with that email or gallery address already exists', 409);
      /* Phase 2 (13 Nov 2026): the programme is an explicit choice, never a default. "founding" keeps PA-FAA exactly as today;
         "gallery_artist" invites on the standard 15% commission terms (PA-GAA, artist_terms row, migration 0012). The older
         explicit founding: true/false is still accepted (false = licence only, as before). Anything else is refused. */
      const programme = b.programme === 'founding' || b.programme === 'gallery_artist' ? b.programme
        : b.programme === undefined && b.founding === true ? 'founding' : b.programme === undefined && b.founding === false ? 'licence_only' : null;
      if (!programme) throw new Bad('Choose the programme for this invitation: Founding Artist or Gallery Artist');
      /* The general Founding invitation route remains closed. A founder may complete an earlier invitation through the
         separate, explicit confirmation path, assigning an unused permanent Founding Artist number in the same database
         batch. The old 25 was a campaign limit, not a contractual cap. An existing private Gallery-order reservation may
         optionally be attached, but is not required and is never guessed. This cannot convert an existing artist or put
         the artist on the newer Gallery Artist agreement. */
      let foundingException = false, foundingReservation = null, foundingNumber = null;
      const gf = programme === 'founding' && b.grandfathered_founding && typeof b.grandfathered_founding === 'object' ? b.grandfathered_founding : null;
      if (programme === 'founding' && env.ENVIRONMENT !== 'local' && gf) {
        const position = gf.position === null || gf.position === undefined || gf.position === '' ? null : Number(gf.position);
        const number = Number(gf.founding_number);
        if (gf.confirm !== 'COMPLETE EARLIER FOUNDING INVITATION') throw new Bad('Confirm that this completes an earlier Founding invitation');
        if (position !== null && (!Number.isInteger(position) || position < 1 || position > 25)) throw new Bad('Choose a valid reserved gallery position, or leave it unassigned');
        if (!Number.isInteger(number) || number < 26 || number > 999) throw new Bad('New Founding Artist numbers start at 26');
        if (!(await openFoundingNumbersInstalled(env))) throw new Bad('Open Founding Artist numbers need migration 0031.', 503);
        if (b.application_ref && !String(b.application_ref).startsWith('F25-')) throw new Bad('A grandfathered Founding invitation can only use its original F25 application reference');
        if (position !== null) {
          foundingReservation = await one(env, 'SELECT position, note FROM gallery_positions WHERE position = ? AND reserved = 1 AND artist_id IS NULL', position);
          if (!foundingReservation) throw new Bad('That gallery position is no longer reserved. Refresh the desk before continuing.', 409);
        }
        if (await one(env, 'SELECT id FROM artists WHERE founding_number = ?', number)
          || (await openFoundingNumbers(env)).some(r => r.founding_number === number)) throw new Bad(`Founding No. ${number} is already held by another artist`, 409);
        foundingNumber = number;
        foundingException = true;
      }
      if (programme !== 'gallery_artist' && env.ENVIRONMENT !== 'local' && !foundingException)
        throw new Bad('The Founding Artists initiative has ended: new artists join as Gallery Artists. Existing Founding Artists keep their agreements, numbers and terms.', 409);
      // A PlotArt application (PA-AP-…, Phase 3) is an application to join on the Gallery Artist terms: it can only lead to
      // a Gallery Artist invitation. A Founding 25 reference (F25-…) may lead to either, as the founder decides.
      if (b.application_ref && String(b.application_ref).startsWith('PA-AP-') && programme !== 'gallery_artist')
        throw new Bad('A PlotArt application (PA-AP-…) leads to a Gallery Artist invitation. Choose Gallery Artist, or leave the reference out.', 409);
      if (programme === 'gallery_artist' && !(await termsInstalled(env))) throw new Bad('Gallery Artist invitations become available once the Gallery Artist records are installed (migration 0012).', 503);
      const documents = programme === 'gallery_artist' ? await agreementDocs(env) : null;
      // R3 (migration 0042) once its fixed text is installed, else R2 (0030): the newest issued Artist Agreement is fixed for
      // a NEW invitation only; nobody already invited is moved between versions.
      const revised = documents?.some(d => AG.GALLERY_R4.includes(d.doc_id)) ? AG.GALLERY_R4 : documents?.some(d => d.doc_id === AG.GAA_R3) ? AG.GALLERY_R3 : documents?.some(d => AG.GALLERY_R2.includes(d.doc_id)) ? AG.GALLERY_R2 : null;
      const useR2 = !!revised;
      if (useR2 && !agreementPairInstalled(documents, revised))
        throw new Bad('The new Artist Agreement documents are temporarily unavailable.', 503);
      // Three galleries (Phase B): an optional choice of galleries at invitation. Absent: Contemporary by default, as today.
      if (b.galleries !== undefined && !G.validInviteGalleries(b.galleries)) throw new Bad('Choose one or more galleries');
      if (b.galleries !== undefined && !(await G.installed(env))) throw new Bad('Gallery choice at invitation needs the three-gallery records (migration 0023)', 503);
      if (b.galleries !== undefined && b.galleries.includes('everyday') && !(await G.everydayInstalled(env))) throw new Bad('Everyday becomes available once its gallery records are installed (migration 0041)', 503);
      if (b.galleries !== undefined) await G.hasProv(env);   // founder placement provenance (0033), read once before the batch
      const id = rid('a'), at = now();
      const writes = [
        foundingException && foundingReservation
          ? env.DB.prepare(`INSERT INTO artists (id, slug, email, display_name, founding, application_ref, created_at, updated_at, founding_number)
              SELECT ?,?,?,?,?,?,?,?,? FROM gallery_positions WHERE position=? AND reserved=1 AND artist_id IS NULL`)
              .bind(id, slug, email, name, 1, b.application_ref || null, at, at, foundingNumber <= 25 ? foundingNumber : null, foundingReservation.position)
          : foundingException
            ? env.DB.prepare('INSERT INTO artists (id, slug, email, display_name, founding, application_ref, created_at, updated_at, founding_number) VALUES (?,?,?,?,?,?,?,?,?)')
                .bind(id, slug, email, name, 1, b.application_ref || null, at, at, foundingNumber <= 25 ? foundingNumber : null)
            : env.DB.prepare('INSERT INTO artists (id, slug, email, display_name, founding, application_ref, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
                .bind(id, slug, email, name, programme === 'founding' ? 1 : 0, b.application_ref || null, at, at),
        ...(foundingException && foundingNumber > 25 ? [env.DB.prepare(`INSERT INTO founding_artist_numbers (artist_id, founding_number, assigned_by, assigned_at)
          VALUES (?,?,?,?)`).bind(id, foundingNumber, me.email, at)] : []),
        ...(foundingReservation ? [env.DB.prepare(`UPDATE gallery_positions SET artist_id=?, reserved=0, note=NULL, updated_at=?
          WHERE position=? AND reserved=1 AND artist_id IS NULL`).bind(id, at, foundingReservation.position)] : []),
        ...(programme === 'gallery_artist' ? [env.DB.prepare(`INSERT INTO artist_terms (artist_id, track, commission_bp, variation_agreed_on, variation_note, set_by, created_at, updated_at)
          VALUES (?,'gallery_artist',1500,NULL,NULL,?,?,?)`).bind(id, me.email, at, at)] : []),
        // R2 (migration 0030) or R3 (0042): the version is fixed in the same batch as the invitation, at the artist's creation time
        ...(useR2 ? [env.DB.prepare(`INSERT INTO ${revised[0] === AG.GAA_R4 ? 'artist_agreement_r4_offers' : 'artist_agreement_versions'} (artist_id, agreement_version, licence_version, assigned_by, assigned_at)
          VALUES (?,?,?,?,?)`).bind(id, revised[0], revised[1], me.email, at)] : []),
        // the chosen galleries go in the SAME batch: founder-curated memberships are live at once, without a separate
        // gallery invitation or acceptance (the artist's agreement flow remains independent)
        ...G.inviteStatements(env, me.email, id, b.galleries, b.application_ref || null, at)];
      const written = await env.DB.batch(writes);
      const reservationWrite = foundingReservation ? (foundingNumber > 25 ? 2 : 1) : -1;
      if (foundingReservation && (written[0]?.meta?.changes !== 1 || written[reservationWrite]?.meta?.changes !== 1))
        throw new Bad('The reservation changed while the invitation was being created. No Founding account was created; refresh and try again.', 409);
      await audit(env, me.email, 'founder', 'invite', id, { slug, founding: programme === 'founding', programme,
        ...(foundingException ? { grandfathered: true, founding_number: foundingNumber, ...(foundingReservation ? { reservation_position: foundingReservation.position } : {}) } : {}) });
      if (b.galleries !== undefined) await audit(env, me.email, 'founder', 'gallery_membership_proposed', id, { galleries: b.galleries, source: b.application_ref ? 'application' : 'founder_invitation' });
      // Start the artist's private working profile from their Founding 25 application, where there is one (11 Nov 2026).
      let prefill = { fields: [], skipped: {}, reason: 'no application reference' };
      if (b.application_ref) {
        prefill = await prefillFromApplication(env, id, b.application_ref, name).catch(() => ({ fields: [], skipped: {}, reason: 'pre-fill failed' }));
        await audit(env, me.email, 'founder', prefill.fields.length ? 'profile_prefilled_from_application' : 'profile_prefill_not_applied', id,
          { ref: b.application_ref, fields: prefill.fields, skipped: prefill.skipped, ...(prefill.reason ? { reason: prefill.reason } : {}) });
      }
      // Invitation email (sent only when email is switched on; otherwise the desk says to send it by hand).
      const studio = artistInvitationOrigin(url.origin, env), first = name.split(' ')[0];
      const started = prefill.fields.map(k => PREFILL_LABEL[k]);
      const startedList = started.length > 1 ? `${started.slice(0, -1).join(', ')} and ${started[started.length - 1]}` : started[0];
      const prefillPara = started.length
        ? `To save you time, we've started your profile using the details from your ${String(b.application_ref).startsWith('PA-AP-') ? 'PlotArt' : 'Founding 25'} application: your ${startedList}. Please review these when you sign in, and change anything you'd like before you submit your gallery. Your profile stays private until then. Your county is not shown publicly unless you choose to show it, and the images you sent with your application aren't used: you'll add your artworks in the Studio.\n\n`
        : '';
      // Gallery Artists only (Phase 2): one paragraph naming their agreement. The Founding Artist email is unchanged.
      const galleryPara = programme === 'gallery_artist'
        ? useR2 ? `You're joining PlotArt as a Gallery Artist. Before first publication, Studio will ask you to accept the Artist Agreement and Image Licence. PlotArt charges 15% on qualifying sales it introduces. Independent sales carry no PlotArt commission. Read both documents at https://plotnua.ie/plotart/for-artists.html.\n\n`
          : `You're joining PlotArt as a Gallery Artist. Before your gallery is first published, the Studio will ask you to read and accept the PlotArt Gallery Artist Agreement, which sets out PlotArt's 15% commission on sales introduced through PlotArt. There are no fees to join or to stay.\n\n`
        : '';
      // invite: false (founder-managed onboarding, 2 Dec 2026): the founder writes to the artist personally instead, with the
      // Studio address; the standard invitation is not sent (recorded). Anything other than true/false/absent is refused.
      const r = b.invite === false ? { sent: false, withheld: true } : await send(env, { to: email, replyTo: 'hello@plotnua.ie', subject: 'Your PlotArt Studio is ready',
        text: `Hello ${first},\n\nWelcome to PlotArt. Your PlotArt Studio is ready: it's where you build your artist gallery, add your works and keep them up to date.\n\nSign in here: ${studio}\n\nYour PlotArt Studio is registered to:\n\n${email}\n\nPlease use this exact email address when signing in. If you sign in with a different address, even another one of your own, the Studio won't recognise you and you won't be able to reach your gallery. Each time you sign in, you'll be emailed a one-time code; there's no password.\n\n${prefillPara}${galleryPara}Your gallery will only be published once you've submitted it and PlotArt has approved it.\n\nIf you have any questions, just reply to this email.\n\nColin\nPlotArt · part of PlotNua` }).catch(() => ({ sent: false }));
      await audit(env, me.email, 'founder', r.sent ? 'invitation_sent' : r.withheld ? 'invitation_withheld' : 'invitation_not_sent', id, {});
      return json({ ok: true, id, slug, invitation_sent: !!r.sent, ...(r.withheld ? { invitation_withheld: true } : {}), prefill: { fields: prefill.fields, skipped: prefill.skipped, reason: prefill.reason || null } });
    }
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/prefill$/)) && m === 'POST') {
      // "Start profile from application" (founder decision 11 Nov 2026): the account-creation pre-fill, for an account
      // that already exists. Same rules and safeguards (prefillFromApplication); it links the reference only once every
      // safeguard has passed, never replaces a different reference, never sends an email, and touches nothing but the
      // five empty profile fields and (when it was empty) the application reference.
      const b = await req.json();
      const ref = String(b.application_ref || '').trim();
      if (!APP_REF.test(ref)) throw new Bad('Application reference looks like F25-YYMMDD-XXXXXX or PA-AP-YYMMDD-XXXXXX');
      const a = await one(env, 'SELECT id, display_name, account_status, application_ref, founding FROM artists WHERE id=?', mm[1]);
      if (!a) throw new Bad('Artist not found', 404);
      const refuse = async (msg, reason) => {
        await audit(env, me.email, 'founder', 'profile_prefill_not_applied', a.id, { ref, via: 'existing_account', reason });
        throw new Bad(msg, 409);
      };
      if (ref.startsWith('PA-AP-') && AG.programmeOf(a, await termsFor(env, a.id)) !== 'gallery_artist')
        await refuse('A PlotArt application (PA-AP-…) can only start the profile of a Gallery Artist account.', 'application is for the Gallery Artist programme');
      if (a.account_status === 'ended') await refuse('This account has ended, so its profile can’t be started from an application.', 'account ended');
      if (a.application_ref && a.application_ref !== ref) await refuse(`This account is already linked to application ${a.application_ref}. A different application can’t be used.`, 'account linked to a different application');
      const r = await prefillFromApplication(env, a.id, ref, a.display_name);
      if (r.reason) await refuse(`Nothing was filled in: ${r.reason}.`, r.reason);
      let linked = false;
      if (!a.application_ref) linked = (await env.DB.prepare('UPDATE artists SET application_ref=?, updated_at=? WHERE id=? AND application_ref IS NULL').bind(ref, now(), a.id).run()).meta.changes === 1;
      await audit(env, me.email, 'founder', r.fields.length ? 'profile_prefilled_from_application' : 'profile_prefill_not_applied', a.id,
        { ref, via: 'existing_account', linked, fields: r.fields, skipped: r.skipped, ...(r.fields.length ? {} : { reason: 'no empty field to fill' }) });
      return json({ ok: true, application_ref: ref, linked, fields: r.fields, skipped: r.skipped, email_sent: false });
    }
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/email$/)) && m === 'POST') {
      // PLOTART-STUDIO-ACCESS-002: the founder corrects an artist's sign-in email. Founder-only (this whole block is
      // behind the founder check), same-origin only (X-Studio header), and it changes ONLY the email column: the
      // artist id, status, Founding status, artwork, drafts and audit history all stay as they are. Access follows the
      // email at the next request (auth.js looks the artist up by the verified address), so the old address stops
      // working and the new one starts working at once. No email is sent.
      const b = await req.json();
      const a = await one(env, 'SELECT id, email, account_status FROM artists WHERE id=?', mm[1]);
      if (!a) throw new Bad('Artist not found', 404);
      const email = L.artistEmail(b.email);
      if (b.confirm_email === undefined || String(b.confirm_email).replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '').toLowerCase() !== email)
        throw new Bad('Type the new email address twice. The two entries must match exactly.');
      if (b.confirm !== true) throw new Bad('Confirm the change before saving');
      if (email === String(a.email).toLowerCase()) throw new Bad('That is already this artist’s email address');
      if (founderEmails(env).includes(email)) throw new Bad('That is a founder address and can’t be used for an artist account', 409);
      if (await one(env, 'SELECT id FROM artists WHERE email=? AND id<>?', email, a.id)) throw new Bad('Another artist account already uses that email address', 409);
      const r = await env.DB.prepare('UPDATE artists SET email=?, updated_at=? WHERE id=? AND email=?').bind(email, now(), a.id, a.email).run()
        .catch(e => { if (/UNIQUE/i.test(String(e && e.message))) throw new Bad('Another artist account already uses that email address', 409); throw e; });
      if (!r.meta || r.meta.changes !== 1) throw new Bad('The account changed while you were editing it. Reload the review desk and try again.', 409);
      await audit(env, me.email, 'founder', 'email_changed', a.id, { from: maskEmail(a.email), to: maskEmail(email), status: a.account_status });
      return json({ ok: true, id: a.id, email, account_status: a.account_status, email_sent: false });
    }
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/(suspend|reactivate)$/)) && m === 'POST') {
      await env.DB.prepare('UPDATE artists SET account_status=?, updated_at=? WHERE id=?').bind(mm[2] === 'suspend' ? 'suspended' : 'active', now(), mm[1]).run();
      if (mm[2] === 'reactivate' && await one(env, "SELECT 1 ok FROM sqlite_master WHERE type='table' AND name='review_desk_archives'"))
        await env.DB.prepare('DELETE FROM review_desk_archives WHERE artist_id=?').bind(mm[1]).run();
      await audit(env, me.email, 'founder', mm[2], mm[1]);
      return json({ ok: true });
    }
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/(archive|restore)$/)) && m === 'POST') {
      if (!(await one(env, "SELECT 1 ok FROM sqlite_master WHERE type='table' AND name='review_desk_archives'"))) throw new Bad('Review Desk archiving is not installed yet', 503);
      const a = await one(env, `SELECT a.id, a.account_status, EXISTS (SELECT 1 FROM review_desk_archives r WHERE r.artist_id=a.id) review_archived
        FROM artists a WHERE a.id=?`, mm[1]);
      if (!a) throw new Bad('Artist not found', 404);
      const archive = mm[2] === 'archive';
      if (archive) {
        if (!['suspended', 'ended'].includes(a.account_status)) throw new Bad('Suspend this artist before archiving them from the Review Desk', 409);
        if ((await all(env, VISIBLE_SQL)).some(r => r.artist_id === a.id)) throw new Bad('Remove this artist from the public website before archiving them from the Review Desk', 409);
      }
      if (archive) await env.DB.prepare(`INSERT INTO review_desk_archives (artist_id, archived_by, archived_at) VALUES (?,?,?)
        ON CONFLICT(artist_id) DO UPDATE SET archived_by=excluded.archived_by, archived_at=excluded.archived_at`).bind(a.id, me.email, now()).run();
      else await env.DB.prepare('DELETE FROM review_desk_archives WHERE artist_id=?').bind(a.id).run();
      await audit(env, me.email, 'founder', archive ? 'review_desk_archived' : 'review_desk_restored', a.id, { from: !!a.review_archived, to: archive });
      return json({ ok: true, review_archived: archive });
    }
    if ((mm = p.match(/^\/api\/admin\/artists\/(a[0-9a-z]+)\/unpublish$/)) && m === 'POST') {
      const lv = await latestVersion(env, mm[1]);
      if (!lv) throw new Bad('Nothing is published');
      const v = lv.version + 1;
      await env.DB.batch([
        env.DB.prepare('INSERT INTO versions (artist_id, version, snapshot, source, created_at) VALUES (?,?,?,?,?)').bind(mm[1], v, JSON.stringify({ ...lv.snap, works: [] }), 'unpublish', now()),
        env.DB.prepare('INSERT INTO publish_queue (id, artist_id, version, kind, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?)').bind(rid('q'), mm[1], v, 'remove', 'ready', now(), now()),
      ]);
      const publish = await requestGalleryPublish(env);
      await audit(env, me.email, 'founder', 'unpublish', mm[1], { publish });
      return json({ ok: true, publish });
    }
    if ((mm = p.match(/^\/api\/admin\/submissions\/(s[0-9a-z]+)$/)) && m === 'GET') {
      const s = await one(env, 'SELECT * FROM submissions WHERE id=?', mm[1]);
      if (!s) throw new Bad('Not found', 404);
      const a = await one(env, 'SELECT id, slug, display_name, founding, licence_version, licence_accepted_at, application_ref FROM artists WHERE id=?', s.artist_id);
      const snap = JSON.parse(s.snapshot);
      const ids = snap.works.flatMap(w => w.images.map(i => i.id)).concat(snap.artist.portrait ? [snap.artist.portrait.id] : []);
      const imgs = ids.length ? await all(env, `SELECT id, width, height, bytes, format, checks, sha256 FROM images WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
      // the agreement as the Studio and the publishing gate see it (18 Nov 2026: this line read the pre-agreement licence
      // column only, so artists who accepted the current agreement showed "licence not accepted")
      const ag = agreementSummary(await agreementState(env, await one(env, 'SELECT * FROM artists WHERE id=?', s.artist_id)));
      return json({ ok: true, submission: { ...s, snapshot: undefined, changes: JSON.parse(s.changes) }, artist: a, agreement: ag, works: snap.works.map(w => ({ id: w.id, title: w.title, ai_involvement: w.ai_involvement, ai_note: w.ai_note })),
        images: imgs.map(i => ({ ...i, checks: JSON.parse(i.checks) })) });
    }
    if ((mm = p.match(/^\/api\/admin\/submissions\/(s[0-9a-z]+)\/decision$/)) && m === 'POST') return decide(env, me.email, mm[1], await req.json());
    if ((mm = p.match(/^\/api\/admin\/queue\/(q[0-9a-z]+)\/retry$/)) && m === 'POST') return retryPublication(env, me.email, mm[1], req);
    if ((mm = p.match(/^\/api\/admin\/queue\/(q[0-9a-z]+)\/publish$/)) && m === 'POST') {
      const q = await one(env, "SELECT * FROM publish_queue WHERE id=? AND status='awaiting_founder'", mm[1]);
      if (!q) throw new Bad('Nothing to publish', 409);
      T.refuse(env, q.artist_id, 'its gallery is never published. Reviews, approvals and previews work as for any artist.');
      const gate = await agreementGate(env, q, req);
      if (gate.response) return gate.response;
      const warned = gate.warned;
      await env.DB.prepare("UPDATE publish_queue SET status='ready', updated_at=? WHERE id=?").bind(now(), q.id).run();
      if (SANDBOX) {   // the sandbox has no website to publish to: record the result the pipeline would, so the journey completes
        if (q.kind !== 'remove') await placeOnFirstPublication(env, q.artist_id);
        await env.DB.prepare("UPDATE publish_queue SET status='published', detail='sandbox: simulated, nothing published', updated_at=? WHERE id=?").bind(now(), q.id).run();
        await env.DB.prepare("UPDATE publish_queue SET status='superseded', updated_at=? WHERE artist_id=? AND status IN ('published','failed') AND version<?").bind(now(), q.artist_id, q.version).run();
        await env.DB.prepare('UPDATE artists SET first_published_at=COALESCE(first_published_at, ?), updated_at=? WHERE id=?').bind(now(), now(), q.artist_id).run();
        await audit(env, me.email, 'founder', 'publish', q.artist_id, { queue: q.id, version: q.version, publish: 'sandbox-simulated' });
        return json({ ok: true, publish: 'sandbox' });
      }
      const publish = await requestGalleryPublish(env);
      await audit(env, me.email, 'founder', 'publish', q.artist_id, { queue: q.id, version: q.version, publish, ...(warned ? { without_current_agreement: true } : {}) });
      return json({ ok: true, publish });
    }
    if (p === '/api/admin/enquiries' && m === 'GET') return json({ ok: true, items: await all(env, `SELECT e.reference, e.created_at, e.status, e.artwork_title, a.display_name,
      CASE WHEN e.reference LIKE 'PA-H-%' THEN 'hire' ELSE 'purchase' END AS kind
      FROM enquiries e JOIN artists a ON a.id = e.artist_id ORDER BY e.created_at DESC LIMIT 200`) });
    if (p === '/api/admin/audit' && m === 'GET') return json({ ok: true, items: await all(env, 'SELECT * FROM audit ORDER BY id DESC LIMIT 200') });
    return json({ ok: false }, 404);
  }

  /* ---- artist (founder may also use the founder desk only) */
  if (me.role !== 'artist') return p.startsWith('/api/') ? json({ ok: false, error: 'This is an artist’s Studio. Use /admin.' }, 403) : Response.redirect(url.origin + '/admin', 302);
  const artist = { ...me.artist, email: me.email };
  if (p === '/' || p === '/index.html') return html(A.STUDIO_HTML);
  /* Three galleries (Phase B, migration 0023): the artist's own memberships, placements and image-use requests only. */
  if (p === '/api/galleries' && m === 'GET') return json({ ok: true, ...(await G.artistView(env, artist)) });
  // Historical migration-0042 Everyday records remain readable. Current Everyday curation never asks for a separate consent.
  if (p === '/api/everyday/consent' && m === 'GET') return json({ ok: true, ...(await G.everydayConsentView(env, artist)) });
  if (p === '/api/everyday/consent' && m === 'POST') throw new Bad('Everyday no longer needs a separate artist acceptance. Nothing is required from you.', 409);
  // Business rental (Option A, 29 Nov 2026; migration 0034): the artist's standing permission per work, and one-tap placement answers
  if (p === '/api/rental' && m === 'GET') return json({ ok: true, ...(await RN.artistView(env, artist, await HP.published(env, pubSql(env)))) });
  if (p === '/api/rental' && m === 'PUT') return json({ ok: true, ...(await RN.save(env, artist, await req.json().catch(() => null), await HP.published(env, pubSql(env)))) });
  { const rq = p.match(/^\/api\/rental\/requests\/(cs[0-9a-z]+)\/(approve|decline)$/); if (rq && m === 'POST') return json({ ok: true, ...(await RN.answer(env, artist, rq[1], rq[2], await HP.published(env, pubSql(env)))) }); }
  { const g3 = p.match(/^\/api\/galleries\/([a-z_]+)\/(request|accept|decline|withdraw)$/);
    if (g3 && m === 'POST') return json({ ok: true, ...(await G.artistAct(env, artist, g3[1], g3[2])) }); }
  { const g3 = p.match(/^\/api\/galleries\/([a-z_]+)\/artworks\/(w[0-9a-z]+)\/(propose|accept|decline|withdraw)$/);
    if (g3 && m === 'POST') return json({ ok: true, ...(await G.artistPlacement(env, artist, g3[1], g3[2], g3[3])) }); }
  { const g3 = p.match(/^\/api\/image-use\/(u[0-9a-z]+)\/answer$/);
    if (g3 && m === 'POST') return json({ ok: true, ...(await G.answerConsent(env, artist, g3[1], await req.json().catch(() => null))) }); }
  { const g3 = p.match(/^\/api\/image-use\/consents\/(c[0-9a-z]+)\/withdraw$/);
    if (g3 && m === 'POST') return json({ ok: true, ...(await G.withdrawConsent(env, artist, g3[1])) }); }
  if (p.startsWith('/preview/')) {
    const rest = p.slice('/preview/'.length);
    if (rest.startsWith('img/')) return previewImage(env, await ownImage(env, artist, rest.slice(4)));
    const d = await load(env, artist.id);
    return previewRoute(rest, previewPkg(L.snapshot(d.artist, d.works, d.images), d.images), 'Your private preview, with your saved changes (including any not yet submitted) · not your live gallery · only you can see this · <a href="/">Back to Studio</a>');
  }
  let mm;
  if ((mm = p.match(/^\/hire-terms\/(PA-AFH-[0-9]{4}-[0-9]{2})\.(pdf|html)$/)) && m === 'GET') {   // the issued PA-AFH text, only once installed
    const t = (await H.installed(env)) ? await H.currentTerms(env) : null, d = t && t.doc_id === mm[1] ? (A.HIRE_TERMS || {})[mm[1]] : null;
    if (!d) return html('Not available', 404);
    return mm[2] === 'html' ? res(d.html, 'text/html; charset=utf-8', 200, { 'X-Document-SHA256': d.html_sha256 })
      : res(Uint8Array.from(atob(d.pdf_b64), c => c.charCodeAt(0)), 'application/pdf', 200, { 'Content-Disposition': `inline; filename="${mm[1]}.pdf"`, 'X-Document-SHA256': d.pdf_sha256 });
  }
  /* Managed checkout pilot: the artist's own opt-in, Stripe onboarding, their own orders only (test mode; off by default) */
  if (p === '/checkout-pilot') return html(A.CHECKOUT_ARTIST_HTML);   // the artist's Online sales page (Studio tabs)
  if ((mm = p.match(/^\/payment-terms\/(PA-(?:PAY|BPT)-[0-9A-Z-]{4,20})\.html$/)) && m === 'GET') {
    const t = (await CO.installed(env)) ? (await CO.currentTerms(env, 'artist_payment_addendum')) : null;
    const b = t && t.doc_id === mm[1] ? t : (await CO.installed(env)) ? await CO.currentTerms(env, 'buyer_purchase_terms') : null;
    if (!b || b.doc_id !== mm[1]) return html('Not available', 404);
    return res(b.html, 'text/html; charset=utf-8', 200, { 'X-Document-SHA256': b.html_sha256 });
  }
  if ((mm = p.match(/^\/basket-terms\/(PA-BAA-[0-9A-Z-]{4,20})\.html$/)) && m === 'GET') {
    const t = (await BK.installed(env)) ? await BK.currentDoc(env, 'artist_basket_addendum') : null;
    if (!t || t.doc_id !== mm[1]) return html('Not available', 404);
    return res(t.html, 'text/html; charset=utf-8', 200, { 'X-Document-SHA256': t.html_sha256 });
  }
  if (p.startsWith('/api/checkout')) {
    if (p === '/api/checkout' && m === 'GET') {
      return json({ ok: true, ...(await CO.artistView(env, artist)) });
    }
    if (!(await CO.installed(env))) return json({ ok: false, error: 'The payment pilot is not available' }, 404);
    const b = m === 'GET' ? null : await req.json().catch(() => ({}));
    if (p === '/api/checkout/opt-in' && m === 'POST') return json({ ok: true, ...(await CO.optIn(env, artist, b)) });
    if (p === '/api/checkout/leave' && m === 'POST') return json({ ok: true, ...(await CO.leave(env, artist)) });
    if (p === '/api/checkout/processing-consent' && m === 'POST') return json({ ok: true, ...(await CO.processingConsent(env, artist, b)) });
    if (p === '/api/checkout/processing-consent/withdraw' && m === 'POST') return json({ ok: true, ...(await CO.withdrawProcessingConsent(env, artist)) });
    if (p === '/api/checkout/seller-profile' && m === 'PUT') return json({ ok: true, ...(await CO.saveSellerProfile(env, artist, b)) });
    if (p === '/api/checkout/onboarding' && m === 'POST') { T.refuseLive(env, artist.id); return json({ ok: true, ...(await CO.onboarding(env, artist, url.origin, b)) }); }
    if (p === '/api/checkout/account/refresh' && m === 'POST') return json({ ok: true, ...(await CO.refreshAccount(env, artist.id)) });
    // multi-artist basket: the artist's own opt-in and standing delivery offers (their own works only)
    if (p === '/api/checkout/basket' && m === 'GET') return json({ ok: true, ...(await BK.artistView(env, artist)) });
    if (p === '/api/checkout/basket/readiness' && m === 'GET') return json({ ok: true, ...(await BK.artistReadinessView(env, artist)) });   // Studio home card and payment-page steps
    if (p === '/api/checkout/basket/opt-in' && m === 'POST') { T.refuseLive(env, artist.id); return json({ ok: true, ...(await BK.artistOptIn(env, artist, b)) }); }
    if (p === '/api/checkout/basket/processing-consent' && m === 'POST') return json({ ok: true, ...(await BK.artistProcessingConsent(env, artist, b)) });
    if (p === '/api/checkout/basket/processing-consent/withdraw' && m === 'POST') return json({ ok: true, ...(await BK.artistWithdrawProcessingConsent(env, artist)) });
    if (p === '/api/checkout/basket/seller-disclosure' && m === 'POST') return json({ ok: true, ...(await BK.artistSellerDisclosure(env, artist, b)) });
    if (p === '/api/checkout/basket/seller-disclosure/withdraw' && m === 'POST') return json({ ok: true, ...(await BK.artistWithdrawSellerDisclosure(env, artist)) });
    if (p === '/api/checkout/basket/leave' && m === 'POST') return json({ ok: true, ...(await BK.artistLeave(env, artist)) });
    if ((mm = p.match(/^\/api\/checkout\/basket\/offers\/([A-Za-z0-9_-]{1,64})$/))) {
      if (m === 'PUT') return json({ ok: true, ...(await BK.setDeliveryOffer(env, artist, mm[1], b)) });
      if (m === 'DELETE') return json({ ok: true, ...(await BK.withdrawDeliveryOffer(env, artist, mm[1])) });
    }
    if ((mm = p.match(/^\/api\/checkout\/orders\/(o[0-9a-z]+)(?:\/([a-z]+))?$/))) {
      const o = await one(env, 'SELECT * FROM checkout_orders WHERE id = ? AND artist_id = ?', mm[1], artist.id);   // never another artist's order
      if (!o) return json({ ok: false, error: 'Not found' }, 404);
      if (!mm[2] && m === 'GET') return json({ ok: true, ...(await CO.orderDetail(env, o, 'artist')) });
      if (mm[2] === 'approve' && m === 'POST') return json({ ok: true, ...(await CO.approveQuote(env, artist, o.id, b)) });
      if (mm[2] === 'fulfilment' && m === 'POST') return json({ ok: true, ...(await CO.fulfilment(env, artist.email, 'artist', o, b)) });
    }
    return json({ ok: false }, 404);
  }
  /* Art for Hire (separate and optional; never touches the gallery, its versions or the Founding Artist agreement) */
  if (p.startsWith('/api/hire')) {
    if (!(await H.installed(env))) return json({ ok: false, error: 'Art for Hire is not available' }, 404);
    if (p === '/api/hire' && m === 'GET') return json({ ok: true, ...(await H.artistView(env, artist)) });
    if (p === '/api/hire/accept' && m === 'POST') return json({ ok: true, ...(await H.accept(env, artist, await req.json())) });
    if (p === '/api/hire/leave' && m === 'POST') return json({ ok: true, ...(await H.leave(env, artist, await req.json())) });
    if ((mm = p.match(/^\/api\/hire\/artwork\/([0-9a-z]+)$/)) && m === 'PUT') return json({ ok: true, ...(await H.saveWork(env, artist, mm[1], await req.json())) });
    if (p === '/api/hire/reports' && m === 'GET') return json({ ok: true, ...(await H.myReports(env, artist)) });       // the artist's own only
    if (p === '/api/hire/reports' && m === 'POST') { T.refuse(env, artist.id, 'hire reports are genuine commercial records and are not made for it.'); return json({ ok: true, ...(await H.reportHire(env, artist, await req.json())) }); }
    return json({ ok: false }, 404);
  }
  /* Opportunities & delivery: the artist's OWN expression of interest. Writes artist_opportunities only. */
  if (p === '/api/opportunities' && m === 'GET') {
    const v = await O.artistView(env, artist);
    // Report 35: the artist's general delivery (Profile), shown for reference and offered as an editable starting point for
    // temporary placements. Read-only here: nothing is copied unless the artist chooses to, and nothing stays linked.
    if (v.installed && await locationInstalled(env)) {
      const dl = await one(env, 'SELECT d.*, l.country FROM artist_delivery d LEFT JOIN artist_locations l ON l.artist_id = d.artist_id WHERE d.artist_id = ?', artist.id);
      v.general = LOC.generalView(dl || null);
    }
    return json({ ok: true, ...v, services_url: 'https://plotnua.ie/plotart/services.html' });
  }
  // Saving can change what is shown publicly (migration 0015): that reaches a live gallery as an instant update, exactly
  // like the commissions switch, never as content review. Nothing changes publicly unless the artist chose to show it.
  if (p === '/api/opportunities' && m === 'PUT') {
    const r = await O.save(env, artist, await req.json());
    return json({ ok: true, ...r, instant_version: await instant(env, artist, artist.email, 'opportunities_shown_publicly') });
  }
  /* The one-click choice: show the chosen opportunities publicly or keep them private. An artist who answered before this
     choice existed must confirm before anything is shown. "commissions": true (only with show, only when they chose
     Commissions) also switches on the existing "Open for commissions" setting, as their explicit choice in the same click;
     it never switches it off and is never set silently. */
  if (p === '/api/opportunities/visibility' && m === 'PUT') {
    const b = await req.json().catch(() => null);
    if (!b || typeof b.show !== 'boolean' || Object.keys(b).some(k => !['show', 'commissions'].includes(k)) || (b.commissions !== undefined && typeof b.commissions !== 'boolean'))
      throw new Bad('Refused');
    if (b.commissions === true && !b.show) throw new Bad('“Open for commissions” can only be added when you show your opportunities');
    if (b.commissions === true) {   // checked BEFORE anything is saved, so a refused request changes nothing
      if (!(await commissionsInstalled(env))) throw new Bad('Open for commissions isn’t available just yet. Please try again later.', 503);
      const cur = await one(env, 'SELECT interests FROM artist_opportunities WHERE artist_id = ?', artist.id).catch(() => null);
      if (!cur || !JSON.parse(cur.interests).includes('commissions')) throw new Bad('Choose Commissions in your opportunities first');
    }
    const r = await O.setVisibility(env, artist, b.show);
    let commissions = false;
    if (b.commissions === true) {
      const cur = await one(env, 'SELECT open_for_commissions FROM artists WHERE id = ?', artist.id);
      if (cur && cur.open_for_commissions !== 1) {
        await env.DB.prepare('UPDATE artists SET open_for_commissions=1, updated_at=? WHERE id=?').bind(now(), artist.id).run();
        await audit(env, artist.email, 'artist', 'commissions_on', artist.id, { via: 'opportunities confirmation' });
        commissions = true;
      }
    }
    return json({ ok: true, ...r, commissions_switched_on: commissions, instant_version: await instant(env, artist, artist.email, b.show ? 'opportunities_shown_publicly' : 'opportunities_kept_private') });
  }
  if (p === '/api/me' && m === 'GET') {
    const d = await load(env, artist.id);
    const { email, ...a } = d.artist;
    // the artist's own commercial terms (Phase 2): programme, rate and the date of any written variation; never the founder's note
    const tm = await termsFor(env, artist.id);
    const myTerms = { programme: AG.programmeOf(d.artist, tm), ...(tm ? { commission_bp: tm.commission_bp, variation_agreed_on: tm.variation_agreed_on || null } : {}) };
    return json({ ok: true, artist: { ...a, email }, email_code_login: artistHost, terms: myTerms, status: await status(env, d.artist), opportunities: await O.status(env, artist), commissions_available: await commissionsInstalled(env), exhibitions_available: await exhibitionsInstalled(env), location_available: await locationInstalled(env), galleries_available: await G.installed(env), media: L.MEDIA, counties: L.COUNTIES, min_long_edge: minLong(env),
      portrait: (({ checks, ...i }) => i)(d.images.find(i => i.id === d.artist.portrait_image_id) || { checks: null }) });
  }
  /* Artist location and delivery coverage (Phase C): two separate answers, each validated on its own. Confirming a location
     in Ireland also keeps the existing profile county in step (county, county_public), so today's publishing is unchanged. */
  if (p === '/api/me/location' && m === 'GET') {
    if (!(await locationInstalled(env))) return json({ ok: true, installed: false });
    const cur = await locationOf(env, artist.id), a = await one(env, 'SELECT county, county_public FROM artists WHERE id = ?', artist.id);
    const conflict = !!(cur.location && !!cur.location.show_location !== !!a.county_public);
    return json({ ok: true, installed: true, ...cur, profile_county: a.county || null, profile_county_public: !!a.county_public, consent_conflict: conflict, transport_installed: await transportInstalled(env), methods: LOC.METHODS, no_area: LOC.NO_AREA, counties: L.COUNTIES, provinces: LOC.PROVINCES, ni_counties: LOC.NI_COUNTIES,
      countries: LOC.COUNTRIES.map(c => [c, LOC.countryName(c)]).sort((x, y) => x[1].localeCompare(y[1], 'en-IE')), scopes: LOC.SCOPES });
  }
  if (p === '/api/me/location' && m === 'PUT') {
    await needLocation(env);
    const row = LOC.validateLocation(await req.json().catch(() => null));
    const county = row.country === 'IE' || row.country === 'GB' ? row.county : null;
    await env.DB.batch([LOC.saveLocation(env, artist.id, row, 'artist'),
      env.DB.prepare('UPDATE artists SET county=?, county_public=?, updated_at=? WHERE id=?').bind(county, county && row.show_location ? 1 : 0, now(), artist.id)]);
    await audit(env, artist.email, 'artist', 'location', artist.id, { country: row.country, county: row.county, town: !!row.town, public: !!row.show_location });
    // Report 36: a change to what is shown (above all a withdrawal) reaches the published gallery as an instant update,
    // like every other "light" change, instead of waiting for the artist's next submission.
    return json({ ok: true, ...(await locationOf(env, artist.id)), instant_version: await instant(env, artist, artist.email, 'location') });
  }
  if (p === '/api/me/delivery' && m === 'PUT') {
    await needLocation(env);
    const loc = await one(env, 'SELECT * FROM artist_locations WHERE artist_id = ?', artist.id);
    const cur = await one(env, 'SELECT * FROM artist_delivery WHERE artist_id = ?', artist.id);
    const row = LOC.validateDelivery(await req.json().catch(() => null), loc, { cur, methodsOn: await transportInstalled(env) });
    await LOC.saveDelivery(env, artist.id, row, 'artist').run();
    await audit(env, artist.email, 'artist', 'delivery', artist.id, { scope: row.scope, counties: JSON.parse(row.counties).length, methods: row.methods ?? null, public: !!row.show_delivery,
      ...(cur && cur.show_delivery && !row.show_delivery ? { public_request_withdrawn: true } : {}) });
    return json({ ok: true, ...(await locationOf(env, artist.id)) });
  }
  if (p === '/api/me/profile' && m === 'PUT') {
    const f = clean(PROFILE, await req.json());
    if (!Object.keys(f).length) return json({ ok: true });
    // Report 35 (26 Nov 2026): one public-location consent. The Studio shows only "Where you're based" once it is installed.
    // For an artist who has confirmed a location there, this older route can no longer move the county away from it, and a
    // change to "show my county" is applied to both answers together, so the two can never disagree again.
    let syncLoc = null;
    if (('county' in f || 'county_public' in f) && await locationInstalled(env)) {
      const loc = await one(env, 'SELECT county FROM artist_locations WHERE artist_id = ?', artist.id);
      if (loc) {
        if ('county' in f && (f.county || null) !== (loc.county || null)) throw new Bad('Your county is set in “Where you’re based” on this page.', 409);
        if ('county_public' in f) syncLoc = env.DB.prepare('UPDATE artist_locations SET show_location = ?, show_town = CASE WHEN ? = 1 THEN show_town ELSE 0 END, confirmed_at = ?, confirmed_by = ?, updated_at = ? WHERE artist_id = ?')
          .bind(f.county_public, f.county_public, now(), 'artist', now(), artist.id);
      }
    }
    if ('exhibitions' in f && !(await exhibitionsInstalled(env))) throw new Bad('Exhibitions & Achievements isn’t available just yet. Please try again later.', 503);
    const upd = env.DB.prepare(`UPDATE artists SET ${Object.keys(f).map(k => `${k}=?`).join(', ')}, updated_at=? WHERE id=?`).bind(...Object.values(f), now(), artist.id);
    if (syncLoc) await env.DB.batch([upd, syncLoc]); else await upd.run();
    await audit(env, artist.email, 'artist', 'profile', artist.id, { fields: Object.keys(f) });
    // Report 36: showing or withdrawing the county reaches the published gallery as an instant update (light change)
    if ('county_public' in f || 'county' in f) await instant(env, artist, artist.email, 'county');
    return json({ ok: true, saved_at: now() });
  }
  /* Open for Commissions: the artist's own switch. It changes only this one field, is audited, and reaches a live gallery
     as an instant update (the founder's one-click Publish while automatic updates are off), never as content review.
     It changes no agreement and applies no PlotArt commission: bespoke work is agreed directly with the client. */
  if (p === '/api/me/commissions' && m === 'PUT') {
    if (!(await commissionsInstalled(env))) throw new Bad('Open for commissions isn’t available just yet. Please try again later.', 503);
    const b = await req.json().catch(() => null);
    if (!b || typeof b.open !== 'boolean' || Object.keys(b).length !== 1) throw new Bad('Refused');
    const want = b.open ? 1 : 0;
    const cur = await one(env, 'SELECT open_for_commissions FROM artists WHERE id = ?', artist.id);
    if (cur && cur.open_for_commissions === want) return json({ ok: true, open: !!want, changed: false });
    await env.DB.prepare('UPDATE artists SET open_for_commissions=?, updated_at=? WHERE id=?').bind(want, now(), artist.id).run();
    await audit(env, artist.email, 'artist', want ? 'commissions_on' : 'commissions_off', artist.id, {});
    const v = await instant(env, artist, artist.email, want ? 'commissions_on' : 'commissions_off');
    return json({ ok: true, open: !!want, changed: true, instant_version: v });
  }
  if (p === '/api/me/portrait' && m === 'PUT') return upload(req, env, artist, { role: 'portrait' });
  if (p === '/api/me/portrait' && m === 'DELETE') {
    await env.DB.prepare("UPDATE images SET deleted_at=? WHERE artist_id=? AND role='portrait' AND deleted_at IS NULL").bind(now(), artist.id).run();
    await env.DB.prepare('UPDATE artists SET portrait_image_id=NULL, updated_at=? WHERE id=?').bind(now(), artist.id).run();
    return json({ ok: true });
  }
  if (p === '/api/artworks' && m === 'GET') {
    const d = await load(env, artist.id);
    const lv = await latestVersion(env, artist.id);
    const liveIds = new Set(lv ? lv.snap.works.map(w => w.id) : []);
    const blk = blocked(d.images);
    return json({ ok: true, works: d.works.map(w => ({ ...w, in_version: liveIds.has(w.id), empty_draft: L.isEmptyDraft(w, d.images),
      images: d.images.filter(i => i.artwork_id === w.id).map(i => { const c = JSON.parse(i.checks); return { ...i, checks: { blocks: c.blocks, warns: c.warns } }; }), blocked: d.images.some(i => i.artwork_id === w.id && blk.has(i.id)) })) });
  }
  if (p === '/api/artworks' && m === 'POST') {
    // "Add an artwork" reopens an empty draft the artist already has instead of making another (17 Nov 2026): a photo the
    // browser refuses leaves the draft empty, and every retry used to add one more empty record that blocked submission
    const d0 = await load(env, artist.id);
    const spare = d0.works.find(w => !w.archived && L.isEmptyDraft(w, d0.images));
    if (spare) return json({ ok: true, id: spare.id, reused: true });
    const max = await one(env, 'SELECT COALESCE(MAX(ord),0) AS m FROM artworks WHERE artist_id=?', artist.id);
    const taken = new Set((await all(env, 'SELECT slug FROM artworks WHERE artist_id=?', artist.id)).map(r => r.slug));
    const id = rid('w');
    await env.DB.prepare('INSERT INTO artworks (id, artist_id, slug, ord, created_at, updated_at) VALUES (?,?,?,?,?,?)').bind(id, artist.id, L.slugify('untitled-' + id.slice(1, 5), taken), max.m + 1, now(), now()).run();
    await audit(env, artist.email, 'artist', 'artwork_new', artist.id, { id });
    return json({ ok: true, id });
  }
  if (p === '/api/artworks/order' && m === 'POST') {
    const ids = (await req.json()).ids;
    const mine = await all(env, 'SELECT id FROM artworks WHERE artist_id=?', artist.id);
    if (!Array.isArray(ids) || ids.length !== mine.length || !ids.every(i => mine.some(r => r.id === i))) throw new Bad('Reorder refused');
    await env.DB.batch(ids.map((id, i) => env.DB.prepare('UPDATE artworks SET ord=?, updated_at=? WHERE id=? AND artist_id=?').bind(i + 1, now(), id, artist.id)));
    const v = await instant(env, artist, artist.email, 'order');
    return json({ ok: true, instant_version: v });
  }
  if ((mm = p.match(/^\/api\/artworks\/(w[0-9a-z]+)$/))) {
    const w = await ownWork(env, artist, mm[1]);
    if (m === 'PUT') {
      const f = clean(WORK, await req.json());
      if ('title' in f && f.title) {
        const lv = await latestVersion(env, artist.id);
        if (!(lv && lv.snap.works.some(x => x.id === w.id))) {   // the address is fixed once published
          const taken = new Set((await all(env, 'SELECT slug FROM artworks WHERE artist_id=? AND id<>?', artist.id, w.id)).map(r => r.slug));
          f.slug = L.slugify(f.title, taken);
        }
      }
      if (!Object.keys(f).length) return json({ ok: true });
      await env.DB.prepare(`UPDATE artworks SET ${Object.keys(f).map(k => `${k}=?`).join(', ')}, updated_at=? WHERE id=? AND artist_id=?`).bind(...Object.values(f), now(), w.id, artist.id).run();
      await audit(env, artist.email, 'artist', 'artwork_edit', artist.id, { id: w.id, fields: Object.keys(f) });
      return json({ ok: true, saved_at: now() });
    }
    if (m === 'DELETE') {
      const lv = await latestVersion(env, artist.id);
      if (lv && lv.snap.works.some(x => x.id === w.id)) throw new Bad('A published artwork is removed with “Remove from gallery”, not deleted');
      await env.DB.batch([env.DB.prepare('UPDATE images SET deleted_at=? WHERE artwork_id=? AND artist_id=?').bind(now(), w.id, artist.id),
        env.DB.prepare('DELETE FROM artworks WHERE id=? AND artist_id=?').bind(w.id, artist.id)]);
      await audit(env, artist.email, 'artist', 'artwork_delete', artist.id, { id: w.id });
      return json({ ok: true });
    }
  }
  if ((mm = p.match(/^\/api\/artworks\/(w[0-9a-z]+)\/(availability|archive)$/)) && m === 'POST') {
    const w = await ownWork(env, artist, mm[1]);
    const b = await req.json();
    if (mm[2] === 'availability') {
      if (!L.AVAILABILITY.includes(b.availability)) throw new Bad('Choose available, reserved, sold or not for sale');
      await env.DB.prepare('UPDATE artworks SET availability=?, updated_at=? WHERE id=? AND artist_id=?').bind(b.availability, now(), w.id, artist.id).run();
    } else {
      await env.DB.prepare('UPDATE artworks SET archived=?, updated_at=? WHERE id=? AND artist_id=?').bind(b.archived ? 1 : 0, now(), w.id, artist.id).run();
    }
    const v = await instant(env, artist, artist.email, `${mm[2]}:${w.id}`);
    return json({ ok: true, instant_version: v });
  }
  if ((mm = p.match(/^\/api\/artworks\/(w[0-9a-z]+)\/images$/)) && m === 'PUT') {
    await ownWork(env, artist, mm[1]);
    const role = url.searchParams.get('role') === 'view' ? 'view' : 'main';
    return upload(req, env, artist, { artworkId: mm[1], role });
  }
  if ((mm = p.match(/^\/api\/images\/(i[0-9a-z]+)$/))) {
    const img = await ownImage(env, artist, mm[1]);
    if (m === 'PATCH') {
      const b = await req.json(), f = {};
      if ('alt' in b) f.alt = L.text(b.alt, 5, 300, 'Photo description', { optional: true });
      if ('photographer' in b) { if (!['self', 'other_with_permission'].includes(b.photographer)) throw new Bad('Who took the photograph?'); f.photographer = b.photographer; }
      if ('photo_credit' in b) f.photo_credit = L.text(b.photo_credit, 2, 80, 'Photographer’s name', { optional: true });
      if (Object.keys(f).length) {
        await env.DB.prepare(`UPDATE images SET ${Object.keys(f).map(k => `${k}=?`).join(', ')} WHERE id=? AND artist_id=?`).bind(...Object.values(f), img.id, artist.id).run();
        // 11 Nov 2026: photograph-detail saves are recorded, field names only (never the description or a name)
        await audit(env, artist.email, 'artist', 'image_details', artist.id, { image: img.id, artwork: img.artwork_id, role: img.role, fields: Object.keys(f) });
      }
      return json({ ok: true, saved_at: now() });
    }
    if (m === 'DELETE') {
      if (img.role === 'main') throw new Bad('Replace the main photograph instead of deleting it');
      await env.DB.prepare('UPDATE images SET deleted_at=? WHERE id=? AND artist_id=?').bind(now(), img.id, artist.id).run();
      return json({ ok: true });
    }
  }
  if ((mm = p.match(/^\/api\/images\/(i[0-9a-z]+)\/preview$/)) && m === 'PUT') {
    const img = await ownImage(env, artist, mm[1]);
    const buf = await req.arrayBuffer();
    if (buf.byteLength > L.MAX_PREVIEW_BYTES || L.sniff(new Uint8Array(buf)) !== 'jpeg') throw new Bad('Preview refused');
    const key = `previews/${artist.id}/${img.id}.jpg`;
    await env.IMAGES.put(key, buf, { httpMetadata: { contentType: 'image/jpeg' } });
    await env.DB.prepare('UPDATE images SET preview_key=? WHERE id=? AND artist_id=?').bind(key, img.id, artist.id).run();
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/api\/images\/(i[0-9a-z]+)\/view$/)) && m === 'GET') return previewImage(env, await ownImage(env, artist, mm[1]));
  if (p === '/api/enquiries' && m === 'GET') return json({ ok: true, items: (await H.installed(env))   // purchase and hire enquiries, told apart (Art for Hire 3B-3)
    ? await all(env, `SELECT e.reference, e.created_at, e.artwork_title, e.buyer_name, e.buyer_email, e.message, e.status,
        CASE WHEN h.enquiry_id IS NULL THEN 'purchase' ELSE 'hire' END AS kind, h.business, h.role, h.business_url
        FROM enquiries e LEFT JOIN hire_enquiries h ON h.enquiry_id = e.id WHERE e.artist_id = ? ORDER BY e.created_at DESC LIMIT 200`, artist.id)
    : await all(env, 'SELECT reference, created_at, artwork_title, buyer_name, buyer_email, message, status FROM enquiries WHERE artist_id = ? ORDER BY created_at DESC LIMIT 200', artist.id) });
  if (p === '/api/agreement' && m === 'GET') {
    const a = await one(env, 'SELECT * FROM artists WHERE id=?', artist.id);
    const ag = await agreementState(env, a);
    const pt = await participation(env, a);
    return json({ ok: true, ...agreementSummary(ag), history: effectiveRows(ag.history, await corrections(env, a.id)).map(r => ({ doc_id: r.doc_id, accepted_at: r.accepted_at, method: r.method, statement: r.statement,
      doc_sha256: r.doc_sha256, pdf_sha256: r.pdf_sha256, legal_name: r.legal_name, account_email: r.account_email, display_name: r.display_name, note: r.note,
      corrections: r.corrections.map(c => ({ field: c.field, corrected_at: c.corrected_at, reason: c.reason })) })),
      leave: pt.installed ? { request: pt.request } : null,
      documents: ag.required.map(id => ({ id, title: AG.doc(id).title, html_sha256: AG.doc(id).html_sha256, pdf_sha256: AG.doc(id).pdf_sha256 })) });
  }
  if (p === '/api/agreement/accept' && m === 'POST') return json({ ok: true, ...(await acceptAgreement(env, artist, await req.json())) });
  if (p === '/api/leave' && m === 'POST') return json({ ok: true, ...(await requestLeave(env, artist, await req.json())) });
  if (p === '/api/leave/withdraw' && m === 'POST') return json({ ok: true, ...(await withdrawLeave(env, artist)) });
  if (p === '/api/submit' && m === 'POST') return submit(env, artist, await req.json());
  if (p === '/api/submit/withdraw' && m === 'POST') {
    await env.DB.prepare("UPDATE submissions SET status='withdrawn', decided_at=? WHERE artist_id=? AND status='pending'").bind(now(), artist.id).run();
    return json({ ok: true });
  }
  return json({ ok: false, error: 'Not found' }, 404);
}
