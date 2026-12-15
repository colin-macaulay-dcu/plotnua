/* PlotArt Studio · Three galleries: the gallery data model (Phase B, development 24 Nov 2026; migration 0023).
   One artist account, one Studio, one artwork inventory; an artist and individual works can belong to more than one of the
   galleries: Contemporary, Spaces, Being (final curatorial identity, 25 Nov 2026; migration 0024) and Everyday (15 Dec 2026; 0041).

   The rules, in one place:
   - Membership of a gallery needs BOTH the founder's approval and the artist's acceptance before it is live. It can begin
     as a founder invitation, an application, the founder's curation or the artist's own request (the request counts as
     the artist's acceptance; the founder's invitation or curation counts as the founder's approval).
   - Contemporary keeps today's behaviour: an artist with NO membership rows at all is a live Contemporary member,
     and every work of a live Contemporary member is in Contemporary unless an explicit 'withdrawn' placement row takes
     it out. Nothing is ever written for existing artists or artworks; the first time an artist who has no rows is given
     any membership row, their Contemporary membership is first written down as it already was (live, 'existing_contemporary').
   - Spaces and Being start empty. Nobody is assigned to them automatically. Membership is the founder's curatorial
     decision. Since 29 Nov 2026 (founder operating model): every published work of a live member is AVAILABLE in that
     gallery automatically, exactly as in Contemporary, unless it is excluded: a placement row closed (withdrawn, declined
     or refused, by the founder or the artist) AFTER the artist's membership began. Rows closed before it (an earlier
     membership) no longer count, so a re-joining starts afresh. Placing a work individually is optional, never required.
   - Order: unlimited per gallery. Contemporary keeps positions 01-25 in gallery_positions (unchanged and still guarded
     by its own checks); gallery_order holds Contemporary positions from 26 and every position of the other two galleries.
   - Artists in Focus: Spaces and Being each have their own selection of up to six (gallery_features);
     Contemporary keeps homepage_features (featured.js), unchanged.
   - Image-use consent: per use, recorded, optional (licence PA-GPIL §3.2, no standing opt-in). image_use_consents is
     append-only: this module never updates or deletes a consent row; a withdrawal is a new 'no'.
   - Readiness targets are editable and advisory only (never a refusal); opening a gallery is the founder's explicit act (typed confirmation).
     Contemporary is always open. Opening here changes the Studio's record only: the public site shows a gallery as
     open only when its own launch switch is changed in a separate, approved release (Phase E).
   - Everyday (founder brief 15 Dec 2026; migration 0041): the fourth permanent gallery, for animals, still life, familiar
     objects, boats and scenes of ordinary life. It behaves like Spaces and Being (membership is the founder's curatorial
     decision, nobody is placed automatically, a member's published works are available automatically) except that it is
     ALWAYS OPEN, like Contemporary: never in preparation or paused (the database refuses it too), and an empty Everyday is
     a normal public state, not unfinished work. Its readiness figures are advisory only.
     Everyday acceptance (revision 2, founder review of PR 222): an Everyday membership is LIVE only while the artist holds a
     current, identified and fingerprinted acceptance of the text their agreement requires for Everyday:
       - an artist fixed on PA-GAA-2026-12-R3 (new Gallery Artists after migration 0042): their ordinary acceptance of R3,
         whose clause 2.1 names the four galleries (gallery_agreement_acceptances);
       - an R2 Gallery Artist: the Everyday Variation PA-EVV-2026-12 (everyday_consents);
       - a Founding, PA-GAA-2026-11, licence-only or other earlier artist: the Everyday Placement Consent PA-EVC-2026-12
         (everyday_consents), which changes nothing but permission to include their gallery in Everyday.
     Until then the founder's "add to Everyday" (single, bulk, move or at invitation) is a PENDING invitation, never live and
     never published; recording the acceptance makes it live. An ordinary membership acceptance is never enough, a request
     to join needs the acceptance first, and contents() leaves out any Everyday member without one (defence in depth).
     Leaving Everyday records a withdrawal; a later return needs a new acceptance. No historical agreement or acceptance is
     changed or reattributed. Every Everyday action is refused until migrations 0041 AND 0042 are installed.
   This module writes only the seven migration-0023 tables and the audit log. It never changes an artist, artwork, image,
   price, agreement, commission term, payment record, gallery position (01-25) or Featured Artists selection. */
import { Bad, now, rid } from './lib.js';
import * as AG from './agreement.js';

export const GALLERIES = ['contemporary', 'spaces', 'being', 'everyday'];
export const TITLES = { contemporary: 'Contemporary', spaces: 'Spaces', being: 'Being', everyday: 'Everyday' };
export const DEFAULTS = {
  contemporary: { status: 'open', target_artists: 0, target_works: 0 },
  spaces: { status: 'in_preparation', target_artists: 6, target_works: 30 },
  being: { status: 'in_preparation', target_artists: 6, target_works: 30 },
  everyday: { status: 'open', target_artists: 6, target_works: 30 },   // targets advisory only: never a refusal or a waiting label
};
// Galleries that are always open (Contemporary since the start; Everyday from migration 0041): no status control.
export const ALWAYS_OPEN = ['contemporary', 'everyday'];
// The agreement that names Everyday (migration 0042). Kept equal to agreement.js GAA_R3 (checked by prove-everyday.mjs).
export const EVERYDAY_AGREEMENT = 'PA-GAA-2026-12-R3';
export const SCOPES = ['homepage_feature', 'promotional_campaign', 'social_media', 'editorial_feature', 'video_feature'];
export const SOURCES = ['founder_invitation', 'application', 'founder_curation', 'artist_request'];
export const FEATURE_MAX = 6;
const OPEN_STATES = ['proposed', 'founder_approved', 'artist_accepted'];
// A move (founder approval 29 Nov 2026) is an invitation to the new gallery that remembers which gallery the artist leaves
// once they accept: the existing membership stays until then. Kept on the invitation's own row (application_ref is free for
// non-application sources), so it disappears with that row's state: declined, cancelled or re-proposed rows start afresh.
const MOVE_PREFIX = 'MOVE-FROM-';
const APP_REF = /^(F25|PA-AP)-\d{6}-[A-Z0-9]{6}$/;
const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
async function audit(env, actor, role, action, artistId, detail) {
  await env.DB.prepare('INSERT INTO audit (at, actor, role, action, artist_id, detail) VALUES (?,?,?,?,?,?)')
    .bind(now(), actor, role, action, artistId || null, JSON.stringify(detail).slice(0, 4000)).run();
}
const gallery = g => { if (!GALLERIES.includes(g)) throw new Bad('Unknown gallery', 404); return g; };
const newGallery = g => { if (gallery(g) === 'contemporary') throw new Bad('Contemporary keeps its existing order and Artists in Focus', 409); return g; };

export async function installed(env) {
  return !!(await one(env, "SELECT name FROM sqlite_master WHERE type='table' AND name='gallery_memberships'"));
}
async function need(env) { if (!(await installed(env))) throw new Bad('The three-gallery records aren’t installed yet (migration 0023)', 503); }
// Everyday needs the gallery tables to accept it (migration 0041). Before that, an Everyday action is refused cleanly
// instead of failing on a database constraint; the other three galleries work exactly as before.
let EVERYDAY_DB = null;
export async function everydayInstalled(env) {
  if (EVERYDAY_DB === true) return true;
  const r = await one(env, "SELECT sql FROM sqlite_master WHERE type='table' AND name='gallery_memberships'");
  EVERYDAY_DB = !!(r && /'everyday'/.test(r.sql || ''));
  return EVERYDAY_DB;
}
// The acceptance records (migration 0042): the consent tables, both Everyday texts and R3, each installed with the exact
// fingerprints of the texts this Studio carries. Everyday membership actions need it as well as 0041 (founder decision on
// PR 222: 0042 is required before any Everyday invitation or placement; the public page may be open and empty before it).
let CONSENT_DB = null;
export async function consentInstalled(env) {
  if (CONSENT_DB === true) return true;
  try {
    const docs = await all(env, 'SELECT doc_id, html_sha256, pdf_sha256 FROM everyday_consent_documents');
    const r3 = await one(env, 'SELECT html_sha256, pdf_sha256 FROM gallery_agreement_documents WHERE doc_id = ?', AG.GAA_R3);
    await env.DB.prepare('SELECT 1 FROM everyday_consents LIMIT 0').all();
    const same = (row, id) => row && AG.doc(id) && row.html_sha256 === AG.doc(id).html_sha256 && row.pdf_sha256 === AG.doc(id).pdf_sha256;
    CONSENT_DB = same(r3, AG.GAA_R3) && [AG.EVV, AG.EVC].every(id => same(docs.find(d => d.doc_id === id), id));
  } catch { CONSENT_DB = false; }
  return CONSENT_DB;
}
export async function everydayReady(env) { return (await installed(env)) && (await everydayInstalled(env)) && (await consentInstalled(env)); }
async function needGallery(env, g) {
  await need(env); gallery(g);
  if (g === 'everyday' && !(await everydayInstalled(env))) throw new Bad('Everyday becomes available once its gallery records are installed (migration 0041)', 503);
  if (g === 'everyday' && !(await consentInstalled(env))) throw new Bad('Everyday invitations become available once the Everyday acceptance records are installed (migration 0042)', 503);
  return g;
}
/* The text an artist must have accepted before they can be live in Everyday (see the header). */
export async function everydayDocFor(env, artistId) {
  let v = null;
  try { const r = await one(env, 'SELECT agreement_version FROM artist_agreement_versions WHERE artist_id = ?', artistId); v = r ? r.agreement_version : null; } catch { v = null; }
  return v === AG.GAA_R3 ? AG.GAA_R3 : v === AG.GAA_R2 ? AG.EVV : AG.EVC;
}
/* The artist's current Everyday acceptance, or null: { doc_id, accepted_at, statement, id }. Only an acceptance of the exact
   text this Studio carries counts; for EVV / EVC the artist's latest Everyday record must be that acceptance (a later
   withdrawal ends it). */
export async function everydayConsent(env, artistId) {
  if (!(await consentInstalled(env))) return null;
  const req = await everydayDocFor(env, artistId), d = AG.doc(req);
  if (!d) return null;
  if (req === AG.GAA_R3) {
    const r = await one(env, `SELECT id, doc_id, accepted_at, statement FROM gallery_agreement_acceptances WHERE artist_id = ? AND doc_id = ? AND doc_sha256 = ? AND pdf_sha256 = ?
      AND method = 'studio_checkbox' ORDER BY accepted_at DESC LIMIT 1`, artistId, req, d.html_sha256, d.pdf_sha256);
    return r || null;
  }
  const r = await one(env, 'SELECT id, action, doc_id, doc_sha256, pdf_sha256, recorded_at, statement FROM everyday_consents WHERE artist_id = ? ORDER BY recorded_at DESC, rowid DESC LIMIT 1', artistId);
  return r && r.action === 'accepted' && r.doc_id === req && r.doc_sha256 === d.html_sha256 && r.pdf_sha256 === d.pdf_sha256
    ? { id: r.id, doc_id: r.doc_id, accepted_at: r.recorded_at, statement: r.statement } : null;
}
async function consentedIds(env, ids) {
  const out = new Set();
  for (const id of ids) if (await everydayConsent(env, id)) out.add(id);
  return out;
}
/* A pending Everyday invitation becomes live once the acceptance exists (called after the artist accepts R3 or an Everyday
   text). Returns true when it went live. */
export async function activateEveryday(env, artistId, by, role) {
  if (!(await everydayReady(env))) return false;
  const cur = (await rowsFor(env, artistId)).find(r => r.gallery_id === 'everyday');
  if (!cur || cur.state !== 'founder_approved') return false;
  const c = await everydayConsent(env, artistId);
  if (!c) return false;
  const at = now();
  await commit(env, [env.DB.prepare(`UPDATE gallery_memberships SET state='live', artist_accepted_at=?, updated_at=? WHERE ${MEMBER_CAS}`).bind(at, at, ...memberCas(artistId, 'everyday', cur)),
    ...(await hasProv(env) ? [provMember(env, artistId, 'everyday', null)] : [])], 0);
  await audit(env, by, role, 'gallery_membership_accept', artistId, { gallery: 'everyday', acceptance: c.doc_id, acceptance_record: c.id });
  await completeMove(env, artistId, 'everyday', by, role);
  return true;
}
/* The artist records their acceptance of the Everyday text their agreement requires (PA-EVV-2026-12 or PA-EVC-2026-12),
   having been shown its exact text; then = 'request' also asks to join. R3 artists accept R3 on the Agreement page. */
export async function recordEverydayConsent(env, artist, body, legalName) {
  await needGallery(env, 'everyday');
  const a = await one(env, 'SELECT id, display_name FROM artists WHERE id = ?', artist.id);
  const req = await everydayDocFor(env, artist.id), d = AG.doc(req);
  if (req === AG.GAA_R3) throw new Bad('Your Artist Agreement already names Everyday: accept it on the Agreement page', 409);
  if (await everydayConsent(env, artist.id)) throw new Bad('You have already accepted this for Everyday', 409);
  if (!body || body.accept !== true) throw new Bad('Tick the box to accept.');
  if (body.document !== req || body.document_sha256 !== d.html_sha256 || body.statement !== AG.EVERYDAY_STATEMENT[req])
    throw new Bad('The document has changed since you opened this page. Please reload it and read it again.', 409);
  const id = rid('evc'), at = now();
  await env.DB.prepare(`INSERT INTO everyday_consents (id, artist_id, action, doc_id, doc_sha256, pdf_sha256, statement, account_email, display_name, legal_name, method, recorded_at)
    VALUES (?,?,'accepted',?,?,?,?,?,?,?,'studio_checkbox',?)`).bind(id, a.id, req, d.html_sha256, d.pdf_sha256, AG.EVERYDAY_STATEMENT[req], artist.email, a.display_name, legalName, at).run();
  await audit(env, artist.email, 'artist', 'everyday_consent_accepted', a.id, { document: req, record: id, legal_name_given: !!legalName });
  if (body.then === 'request') {
    const eff = effective(await rowsFor(env, artist.id), 'everyday');
    if (!eff || !['live', ...OPEN_STATES].includes(eff.state)) return { consent: id, ...(await artistAct(env, artist, 'everyday', 'request')) };
  }
  await activateEveryday(env, artist.id, artist.email, 'artist');
  return { consent: id, ...(await membershipView(env, artist.id)) };
}
export async function everydayConsentView(env, artist) {
  const ready = await everydayReady(env);
  if (!ready) return { ready: false };
  const req = await everydayDocFor(env, artist.id), d = AG.doc(req), cur = await everydayConsent(env, artist.id);
  const history = await all(env, 'SELECT id, action, doc_id, doc_sha256, statement, legal_name, recorded_at FROM everyday_consents WHERE artist_id = ? ORDER BY recorded_at, rowid', artist.id);
  return { ready: true, document: req, kind: req === AG.GAA_R3 ? 'agreement' : req === AG.EVV ? 'variation' : 'consent', title: d.title,
    html_sha256: d.html_sha256, pdf_sha256: d.pdf_sha256, statement: req === AG.GAA_R3 ? null : AG.EVERYDAY_STATEMENT[req], accepted: cur, history };
}

/* ---- settings and readiness ------------------------------------------------------------------------------------------ */
export async function settings(env) {
  const rows = await all(env, 'SELECT * FROM gallery_settings');
  return Object.fromEntries(GALLERIES.map(g => {
    const r = rows.find(x => x.gallery_id === g);
    return [g, { gallery_id: g, title: TITLES[g], ...DEFAULTS[g], opened_at: null, opened_by: null, ...(r || {}), saved: !!r, always_open: ALWAYS_OPEN.includes(g) }];
  }));
}
async function writeSettings(env, g, s, founder) {
  await env.DB.prepare(`INSERT INTO gallery_settings (gallery_id, status, target_artists, target_works, opened_at, opened_by, updated_at, updated_by)
    VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(gallery_id) DO UPDATE SET status=excluded.status, target_artists=excluded.target_artists,
    target_works=excluded.target_works, opened_at=excluded.opened_at, opened_by=excluded.opened_by, updated_at=excluded.updated_at, updated_by=excluded.updated_by`)
    .bind(g, s.status, s.target_artists, s.target_works, s.opened_at, s.opened_by, now(), founder).run();
}
export async function setTargets(env, founder, g, body) {
  await need(env); newGallery(g);
  const ints = k => { const v = body && body[k]; if (!Number.isInteger(v) || v < 0 || v > (k === 'target_artists' ? 500 : 5000)) throw new Bad(`${k} must be a whole number`); return v; };
  if (!body || Object.keys(body).sort().join() !== 'target_artists,target_works') throw new Bad('Refused');
  const s = (await settings(env))[g], before = { target_artists: s.target_artists, target_works: s.target_works };
  s.target_artists = ints('target_artists'); s.target_works = ints('target_works');
  // Everyday is always open: a stored row must say so, with the moment the founder first recorded a figure for it
  if (g === 'everyday') { await needGallery(env, g); s.status = 'open'; if (!s.opened_at) { s.opened_at = now(); s.opened_by = founder; } }
  await writeSettings(env, g, s, founder);
  await audit(env, founder, 'founder', 'gallery_targets', null, { gallery: g, before, after: { target_artists: s.target_artists, target_works: s.target_works } });
  return (await readiness(env, null))[g];
}
export async function setStatus(env, founder, g, body, visibleSql) {
  await need(env); newGallery(g);
  if (ALWAYS_OPEN.includes(g)) throw new Bad(`${TITLES[g]} is always open: it is never in preparation or paused`, 409);
  if (!body || !['open', 'in_preparation', 'paused'].includes(body.status)) throw new Bad('Choose open, in preparation or paused');
  const s = (await settings(env))[g], want = body.status;
  if (s.status === want) return { changed: false, gallery: (await readiness(env, visibleSql))[g] };
  if (want === 'open') {
    if (body.confirm !== `OPEN ${TITLES[g].toUpperCase()}`) throw new Bad(`To open it, type OPEN ${TITLES[g].toUpperCase()}`, 409);
    s.opened_at = now(); s.opened_by = founder;
  }
  if (want === 'in_preparation') { s.opened_at = null; s.opened_by = null; }
  const before = s.status; s.status = want;
  await writeSettings(env, g, s, founder);
  await audit(env, founder, 'founder', 'gallery_status', null, { gallery: g, before, after: want });
  return { changed: true, gallery: (await readiness(env, visibleSql))[g] };
}

/* ---- safe state changes --------------------------------------------------------------------------------------------------
   Every change of state is a compare-and-set: the write names the state (and the updated_at) it was decided on, and changes
   nothing if another request got there first; the caller then gets a 409 and nothing half-done. Writes that belong together
   (the default Contemporary row, the change itself, and what a closed membership takes with it) go in one D1 batch, which D1
   runs as a single transaction. Follow-on statements are written so that they are correct whichever request won. */
export const CONFLICT = 'This changed at the same moment somewhere else. Reload and try again.';
async function commit(env, stmts, guard) {
  const res = await env.DB.batch(stmts);
  if (!(res[guard] && res[guard].meta && res[guard].meta.changes > 0)) throw new Bad(CONFLICT, 409);
  return res;
}
const NOT_LIVE = 'NOT EXISTS (SELECT 1 FROM gallery_memberships m WHERE m.artist_id = ? AND m.gallery_id = ? AND m.state = \'live\')';
const LIVE = 'EXISTS (SELECT 1 FROM gallery_memberships m WHERE m.artist_id = ? AND m.gallery_id = ? AND m.state = \'live\')';

/* ---- memberships ------------------------------------------------------------------------------------------------------ */
// Founder placement provenance (migration 0033): founder_placed_at marks a live row the founder placed (curatorial; not the
// artist's consent). Feature-detected, so this Studio runs before and after the migration; without it nothing is marked.
let PROV = null;
export async function hasProv(env) {
  if (PROV !== null) return PROV;
  try { await env.DB.prepare('SELECT founder_placed_at FROM gallery_memberships LIMIT 0').all(); await env.DB.prepare('SELECT founder_placed_at FROM artwork_placements LIMIT 0').all(); PROV = true; } catch { PROV = false; }
  return PROV;
}
const provMember = (env, artistId, g, at) => env.DB.prepare('UPDATE gallery_memberships SET founder_placed_at = ? WHERE artist_id = ? AND gallery_id = ?').bind(at, artistId, g);
const provWork = (env, artworkId, g, at) => env.DB.prepare('UPDATE artwork_placements SET founder_placed_at = ? WHERE artwork_id = ? AND gallery_id = ?').bind(at, artworkId, g);
async function rowsFor(env, artistId) { return all(env, 'SELECT * FROM gallery_memberships WHERE artist_id = ?', artistId); }
// The effective membership of one artist in one gallery: the explicit row, or Contemporary by default (no rows at all).
export function effective(rows, g) {
  const r = rows.find(x => x.gallery_id === g);
  if (r) return r;
  if (g === 'contemporary' && rows.length === 0) return { gallery_id: 'contemporary', state: 'live', source: 'existing_contemporary', implicit: true };
  return null;
}
// The default Contemporary membership, written down as it already was, in the same batch as an artist's first explicit row
// (a no-op once the artist has any row), so it can never change by accident.
function settleStmt(env, a, by, at) {
  return env.DB.prepare(`INSERT OR IGNORE INTO gallery_memberships (artist_id, gallery_id, state, source, application_ref, proposed_by, proposed_at,
    founder_approved_by, founder_approved_at, artist_accepted_at, updated_at) SELECT ?, 'contemporary', 'live', 'existing_contemporary', NULL, ?, ?, 'existing', ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM gallery_memberships WHERE artist_id = ?)`)
    .bind(a.id, by, at, a.created_at || at, a.licence_accepted_at || a.created_at || at, at, a.id);
}
// What a membership that is no longer live takes with it: the artist's order position in that gallery, their Artists in
// Focus entry there, and their works' placements there (closed as withdrawn, so a later re-joining starts afresh and no old
// acceptance is reused). Contemporary take-outs and gallery positions 01-25 are left exactly as they are.
function closeStmts(env, g, artistId, by, at) {
  const s = [env.DB.prepare(`DELETE FROM gallery_order WHERE gallery_id = ? AND artist_id = ? AND ${NOT_LIVE}`).bind(g, artistId, artistId, g)];
  if (g !== 'contemporary') s.push(
    env.DB.prepare(`DELETE FROM gallery_features WHERE gallery_id = ? AND artist_id = ? AND ${NOT_LIVE}`).bind(g, artistId, artistId, g),
    env.DB.prepare(`UPDATE artwork_placements SET state = 'withdrawn', closed_by = ?, closed_at = ?, updated_at = ? WHERE gallery_id = ? AND artist_id = ?
      AND state IN ('proposed', 'founder_approved', 'artist_accepted', 'live') AND ${NOT_LIVE}`).bind(by, at, at, g, artistId, artistId, g));
  return s;
}
// Compare-and-set on one membership row: the state and updated_at it was read with (updated_at null: the implicit default).
const MEMBER_CAS = 'artist_id = ? AND gallery_id = ? AND state = ? AND (? IS NULL OR updated_at = ?)';
const memberCas = (artistId, g, cur) => [artistId, g, cur.state, cur.implicit ? null : cur.updated_at, cur.implicit ? null : cur.updated_at];
function memberUpsert(env, row, cur) {
  // Inserts the row, or (if one exists) replaces it only while it is still exactly what this request read.
  return env.DB.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, application_ref, proposed_by, proposed_at, founder_approved_by,
    founder_approved_at, artist_accepted_at, closed_by, closed_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,NULL,NULL,?)
    ON CONFLICT(artist_id, gallery_id) DO UPDATE SET state=excluded.state, source=excluded.source, application_ref=excluded.application_ref,
    proposed_by=excluded.proposed_by, proposed_at=excluded.proposed_at, founder_approved_by=excluded.founder_approved_by,
    founder_approved_at=excluded.founder_approved_at, artist_accepted_at=excluded.artist_accepted_at, closed_by=NULL, closed_at=NULL, updated_at=excluded.updated_at
    WHERE gallery_memberships.state = ? AND gallery_memberships.updated_at = ?`)
    .bind(row.artist_id, row.gallery_id, row.state, row.source, row.application_ref, row.proposed_by, row.proposed_at, row.founder_approved_by,
      row.founder_approved_at, row.artist_accepted_at, row.updated_at, cur ? cur.state : '', cur ? cur.updated_at : '');
}
async function artistById(env, id) {
  const a = await one(env, "SELECT id, slug, display_name, account_status, created_at, licence_accepted_at FROM artists WHERE id = ?", id);
  if (!a) throw new Bad('No such artist', 404);
  if (!['invited', 'active'].includes(a.account_status)) throw new Bad('That artist’s account isn’t active', 409);
  return a;
}

/* The founder adds an artist to a gallery (Galleries screen; application, curation): live at once (founder-controlled curation). */
export async function founderPropose(env, founder, g, body) {
  await needGallery(env, g);
  if (!body || typeof body.artist_id !== 'string') throw new Bad('Choose an artist');
  const source = body.source || 'founder_curation';
  if (!['founder_invitation', 'application', 'founder_curation'].includes(source)) throw new Bad('Unknown source');
  if (source === 'application' && !APP_REF.test(String(body.application_ref || ''))) throw new Bad('An application needs its reference (PA-AP-… or F25-…)');
  if (body.move_from !== undefined && (!GALLERIES.includes(body.move_from) || body.move_from === g)) throw new Bad('Unknown gallery to move from');
  const a = await artistById(env, body.artist_id), rows = await rowsFor(env, a.id), cur = rows.find(r => r.gallery_id === g), eff = effective(rows, g);
  if (eff && eff.state === 'live') throw new Bad(`${a.display_name} is already a member of ${TITLES[g]}`, 409);
  // Only a CURRENT request from the artist counts as their acceptance; a declined, refused or withdrawn row starts afresh.
  // Founder-controlled curation (29 Nov 2026): the founder's choice is the placement, live at once (see founderPlace).
  const at = now(), asked = !!(cur && cur.state === 'artist_accepted' && cur.artist_accepted_at), accepted = asked ? cur.artist_accepted_at : at;
  // Everyday (see the header): live only with the artist's current Everyday acceptance; otherwise a pending invitation
  const invite = g === 'everyday' && !(await everydayConsent(env, a.id));
  if (invite && cur && cur.state === 'founder_approved') throw new Bad(`${a.display_name} has already been invited to ${TITLES[g]}`, 409);
  const state = invite ? 'founder_approved' : 'live';
  await commit(env, [settleStmt(env, a, founder, at), memberUpsert(env, { artist_id: a.id, gallery_id: g, state, source: asked ? cur.source : invite && source === 'founder_curation' ? 'founder_invitation' : source,
    application_ref: source === 'application' ? body.application_ref : body.move_from ? MOVE_PREFIX + body.move_from
      : (cur && cur.application_ref && !cur.application_ref.startsWith(MOVE_PREFIX) ? cur.application_ref : null), proposed_by: founder, proposed_at: at,
    founder_approved_by: founder, founder_approved_at: at, artist_accepted_at: invite ? null : accepted, updated_at: at }, cur),
    ...(!invite && await hasProv(env) ? [provMember(env, a.id, g, asked ? null : at)] : [])], 1);
  await audit(env, founder, 'founder', invite ? 'gallery_membership_invited' : 'gallery_membership_placed', a.id,
    { gallery: g, source, was: eff ? eff.state : 'none', ...(invite ? { reason: 'everyday_acceptance_outstanding' } : {}) });
  return membershipView(env, a.id);
}
/* The founder approves an artist's own request. */
export async function founderApprove(env, founder, g, artistId) {
  await needGallery(env, g);
  await artistById(env, artistId);
  const cur = (await rowsFor(env, artistId)).find(r => r.gallery_id === g);
  if (!cur || !['proposed', 'artist_accepted'].includes(cur.state)) throw new Bad('There is no request to approve', 409);
  if (g === 'everyday' && !(await everydayConsent(env, artistId))) throw new Bad('The artist hasn’t accepted the Everyday text their agreement requires yet', 409);
  const at = now(), live = cur.state === 'artist_accepted' && !!cur.artist_accepted_at;
  await commit(env, [env.DB.prepare(`UPDATE gallery_memberships SET state=?, founder_approved_by=?, founder_approved_at=?, updated_at=? WHERE ${MEMBER_CAS}`)
    .bind(live ? 'live' : 'founder_approved', founder, at, at, ...memberCas(artistId, g, cur))], 0);
  await audit(env, founder, 'founder', 'gallery_membership_approved', artistId, { gallery: g, live });
  if (live) await completeMove(env, artistId, g, founder, 'founder');
  return membershipView(env, artistId);
}
export async function founderClose(env, founder, g, artistId, how) {
  await needGallery(env, g);
  if (!['refused', 'withdrawn'].includes(how)) throw new Bad('Refused');
  const a = await one(env, 'SELECT id, created_at, licence_accepted_at FROM artists WHERE id = ?', artistId);
  if (!a) throw new Bad('No such artist', 404);
  const cur = effective(await rowsFor(env, artistId), g);
  if (!cur || !(how === 'refused' ? ['proposed', 'artist_accepted'] : [...OPEN_STATES, 'live']).includes(cur.state)) throw new Bad('Nothing to ' + (how === 'refused' ? 'refuse' : 'withdraw'), 409)
  // (29 Nov 2026, founder) Curation is independent of the historical Founding positions 01-25: removing an artist from
  // Contemporary never touches gallery_positions, their Founding status or number. The public gallery has shown no position
  // numbers since 21-23 Nov 2026 and follows Curate and membership only, so a position needs no release first.
  const at = now();
  await commit(env, [settleStmt(env, a, founder, at),
    env.DB.prepare(`UPDATE gallery_memberships SET state=?, closed_by=?, closed_at=?, updated_at=? WHERE ${MEMBER_CAS}`).bind(how, founder, at, at, ...memberCas(artistId, g, cur)),
    ...closeStmts(env, g, artistId, founder, at)], 1);
  await dropCuration(env, g, artistId);
  await audit(env, founder, 'founder', 'gallery_membership_' + how, artistId, { gallery: g, was: cur.state });
  return membershipView(env, artistId);
}
/* The artist's side: request to join (counts as acceptance), accept the founder's invitation, decline it, or leave. */
export async function artistAct(env, artist, g, action) {
  await needGallery(env, g);
  const a = await one(env, 'SELECT id, created_at, licence_accepted_at FROM artists WHERE id = ?', artist.id);
  const rows = await rowsFor(env, artist.id), cur = rows.find(r => r.gallery_id === g), eff = effective(rows, g), at = now();
  // Everyday: asking to join or accepting an invitation needs the identified Everyday acceptance first (never a bare
  // membership acceptance); the Studio page shows the exact text and records it (recordEverydayConsent)
  if (g === 'everyday' && ['request', 'accept'].includes(action) && !(await everydayConsent(env, artist.id)))
    throw new Bad('First read and accept the Everyday text for your agreement', 409);
  if (action === 'request') {
    if (eff && [...OPEN_STATES, 'live'].includes(eff.state)) throw new Bad(eff.state === 'live' ? 'You’re already in this gallery' : 'This is already in progress', 409);
    if (cur && cur.state === 'refused') throw new Bad('PlotArt has decided on this gallery; please get in touch if your work has changed', 409);
    // A request is always a fresh acceptance: any earlier founder approval on a closed row is cleared, never reused.
    await commit(env, [settleStmt(env, a, artist.email, at), memberUpsert(env, { artist_id: artist.id, gallery_id: g, state: 'artist_accepted', source: 'artist_request',
      application_ref: null, proposed_by: artist.email, proposed_at: at, founder_approved_by: null, founder_approved_at: null, artist_accepted_at: at, updated_at: at }, cur),
      ...(await hasProv(env) ? [provMember(env, artist.id, g, null)] : [])], 1);
  } else if (action === 'accept') {
    if (!cur || cur.state !== 'founder_approved') throw new Bad('There is no invitation to accept', 409);
    await commit(env, [env.DB.prepare(`UPDATE gallery_memberships SET state='live', artist_accepted_at=?, updated_at=? WHERE ${MEMBER_CAS}`).bind(at, at, ...memberCas(artist.id, g, cur)),
      ...(await hasProv(env) ? [provMember(env, artist.id, g, null)] : [])], 0);
    await completeMove(env, artist.id, g, artist.email, 'artist');
  } else if (action === 'decline' || action === 'withdraw') {
    if (action === 'decline' ? !cur || cur.state !== 'founder_approved' : !eff || ![...OPEN_STATES, 'live'].includes(eff.state)) throw new Bad('Nothing to ' + action, 409);
    const was = action === 'decline' ? cur : eff;
    await commit(env, [settleStmt(env, a, artist.email, at),
      env.DB.prepare(`UPDATE gallery_memberships SET state=?, closed_by=?, closed_at=?, updated_at=? WHERE ${MEMBER_CAS}`)
        .bind(action === 'decline' ? 'declined' : 'withdrawn', artist.email, at, at, ...memberCas(artist.id, g, was)),
      ...closeStmts(env, g, artist.id, artist.email, at)], 1);
  } else throw new Bad('Refused');
  if (action === 'withdraw' || action === 'decline') await dropCuration(env, g, artist.id);
  if (g === 'everyday' && action === 'withdraw') {
    // leaving Everyday withdraws an Everyday Variation / Placement Consent (a new row; the acceptance stays on record)
    const last = await one(env, 'SELECT action, doc_id, doc_sha256, pdf_sha256 FROM everyday_consents WHERE artist_id = ? ORDER BY recorded_at DESC, rowid DESC LIMIT 1', artist.id);
    if (last && last.action === 'accepted') {
      const who = await one(env, 'SELECT display_name FROM artists WHERE id = ?', artist.id);
      await env.DB.prepare(`INSERT INTO everyday_consents (id, artist_id, action, doc_id, doc_sha256, pdf_sha256, statement, account_email, display_name, legal_name, method, recorded_at)
        VALUES (?,?,'withdrawn',?,?,?,NULL,?,?,NULL,'studio_leave',?)`).bind(rid('evc'), artist.id, last.doc_id, last.doc_sha256, last.pdf_sha256, artist.email, who.display_name, now()).run();
    }
  }
  await audit(env, artist.email, 'artist', 'gallery_membership_' + action, artist.id, { gallery: g });
  return membershipView(env, artist.id);
}
/* Gallery membership and Curate (founder brief 29 Nov 2026): when a membership ends, the artist leaves that gallery's curated
   arrangement too (draft and published: the opening row and the list), so they can never stay in its curated display or
   artist index. Only after the membership change itself has been written; best-effort where Curate (migration 0029) is not
   installed. The public page already shows only live, published members. */
async function dropCuration(env, g, artistId) {
  if (!(await one(env, "SELECT name FROM sqlite_master WHERE type='table' AND name='gallery_curation'"))) return;
  if (await isLive(env, artistId, g)) return;
  await env.DB.batch([env.DB.prepare('DELETE FROM gallery_curation WHERE gallery_id = ? AND artist_id = ?').bind(g, artistId),
    env.DB.prepare('DELETE FROM gallery_showcase WHERE gallery_id = ? AND artist_id = ?').bind(g, artistId)]);
}

/* ---- Manage galleries: one artist's record (founder brief 29 Nov 2026) --------------------------------------------------
   The founder's administrative control over which galleries one artist appears in, from that artist's record. It uses the
   same rules as everything above (no new consent model): the founder's selection is the founder's approval; Spaces, Being and
   any later invitation to Contemporary are live only once the artist accepts in their Studio (a request from the artist is
   their acceptance). Nothing here touches the artist's identifier, Studio access, agreements, Founding status, commission,
   artworks, biography, images, gallery address, Stripe, opportunities or delivery preferences. */
const STATE_LABEL = { none: 'Not in this gallery', live: 'In this gallery', founder_approved: 'Invited · waiting for the artist to accept',
  artist_accepted: 'Requested by the artist · waiting for you', proposed: 'Proposed · waiting for you', declined: 'Declined by the artist',
  withdrawn: 'Removed or left', refused: 'Not accepted' };
function actionsFor(e) {
  const st = e ? e.state : 'none';
  if (st === 'live') return ['remove'];
  if (st === 'founder_approved') return ['cancel'];
  if (['proposed', 'artist_accepted'].includes(st)) return ['approve', 'refuse'];
  return ['add'];
}
export async function artistGalleries(env, artistId, published) {
  await need(env);
  const a = await one(env, 'SELECT id, slug, display_name, account_status FROM artists WHERE id = ?', artistId);
  if (!a) throw new Bad('No such artist', 404);
  const rows = await rowsFor(env, artistId), s = await settings(env), pub = (published || []).find(p => p.artist_id === artistId);
  const pos = await one(env, 'SELECT position FROM gallery_positions WHERE artist_id = ?', artistId);
  let cur = [];
  try { cur = [...await all(env, "SELECT gallery_id, stage, position FROM gallery_showcase WHERE artist_id = ?", artistId), ...await all(env, "SELECT gallery_id, stage, position FROM gallery_curation WHERE artist_id = ?", artistId)]; } catch { cur = []; }
  const galleries = GALLERIES.map(g => {
    const e = effective(rows, g), st = e ? e.state : 'none', live = st === 'live';
    const where = stage => { const r = cur.find(x => x.gallery_id === g && x.stage === stage); return r ? r.position : null; };
    return { gallery_id: g, title: TITLES[g], gallery_status: s[g].status, state: st, label: STATE_LABEL[st] || st, implicit: !!(e && e.implicit),
      source: e ? e.source : null, invited_at: e && e.founder_approved_at || null,
      accepted_at: e && !e.founder_placed_at && !(e.source !== 'artist_request' && e.artist_accepted_at && e.artist_accepted_at === e.founder_approved_at && e.founder_approved_at >= '2026-11-29T14:00:00.000Z') ? e.artist_accepted_at || null : null,
      placed_by_founder_at: e && (e.founder_placed_at || (e.state === 'live' && e.source !== 'artist_request' && e.artist_accepted_at && e.artist_accepted_at === e.founder_approved_at && e.founder_approved_at >= '2026-11-29T14:00:00.000Z' ? e.founder_approved_at : null)) || null, closed_at: e && e.closed_at || null,
      awaiting_artist: st === 'founder_approved', awaiting_founder: ['proposed', 'artist_accepted'].includes(st),
      move_from: e && String(e.application_ref || '').startsWith(MOVE_PREFIX) && OPEN_STATES.includes(st) ? e.application_ref.slice(MOVE_PREFIX.length) : null,
      shown_publicly: live && !!pub && s[g].status === 'open',
      curate: { draft: where('draft'), published: where('published') },
      contemporary_position: g === 'contemporary' && pos ? pos.position : null,
      actions: actionsFor(e) };
  });
  const liveIn = galleries.filter(x => x.state === 'live').map(x => x.gallery_id);
  return { installed: true, artist: { id: a.id, slug: a.slug, display_name: a.display_name, account_status: a.account_status, published: !!pub },
    galleries, can_move_from: liveIn, labels: STATE_LABEL };
}
/* One founder action on one artist's gallery, from the artist's record. */
export async function founderArtistAction(env, founder, artistId, g, action, published) {
  await needGallery(env, g);
  if (action === 'add') await founderPlace(env, founder, artistId, g);
  else if (action === 'approve') await founderApprove(env, founder, g, artistId);
  else if (action === 'refuse') await founderClose(env, founder, g, artistId, 'refused');
  else if (action === 'cancel' || action === 'remove') await founderClose(env, founder, g, artistId, 'withdrawn');
  else throw new Bad('Unknown action', 404);
  return artistGalleries(env, artistId, published);
}
/* Founder-controlled curation (founder decision 29 Nov 2026, superseding acceptance of founder-initiated moves). Gallery
   placement is curatorial (PA-GAA: "PlotArt curates Irish art across three galleries ... on curatorial grounds"), so the
   founder's choice takes effect at once: no invitation, acceptance, login, email or form for the artist. It changes ONLY the
   gallery_memberships row (plus, on removal, that gallery's order, features, work placements and Curate places, as before);
   never agreements, Founding status, commission, artworks, images, opportunities, Stripe or rental/commercial consent.
   Kept: founder-only routes, compare-and-set writes, the audit trail, and the publisher, which reads live members only.
   Historical Founding positions 01-25 (gallery_positions) and Founding numbers are never touched by any placement change. An artist's own request is still answered by the founder; an artist may still
   leave a gallery or ask for another in their Studio. */
async function founderPlace(env, founder, artistId, g) {
  await needGallery(env, g);
  const a = await artistById(env, artistId), rows = await rowsFor(env, artistId), cur = rows.find(r => r.gallery_id === g), eff = effective(rows, g);
  if (eff && eff.state === 'live') return false;
  const at = now();
  // Everyday without the artist's current Everyday acceptance: a pending invitation (live once they accept)
  if (g === 'everyday' && !(await everydayConsent(env, artistId))) {
    if (cur && cur.state === 'founder_approved') return false;
    await commit(env, [settleStmt(env, a, founder, at), memberUpsert(env, { artist_id: a.id, gallery_id: g, state: 'founder_approved', source: 'founder_invitation',
      application_ref: cur && cur.application_ref && !cur.application_ref.startsWith(MOVE_PREFIX) ? cur.application_ref : null,
      proposed_by: founder, proposed_at: at, founder_approved_by: founder, founder_approved_at: at, artist_accepted_at: null, updated_at: at }, cur)], 1);
    await audit(env, founder, 'founder', 'gallery_membership_invited', a.id, { gallery: g, was: eff ? eff.state : 'none', reason: 'everyday_acceptance_outstanding' });
    return 'invited';
  }
  await commit(env, [settleStmt(env, a, founder, at), memberUpsert(env, { artist_id: a.id, gallery_id: g, state: 'live', source: 'founder_curation',
    application_ref: cur && cur.application_ref && !cur.application_ref.startsWith(MOVE_PREFIX) ? cur.application_ref : null,
    proposed_by: founder, proposed_at: at, founder_approved_by: founder, founder_approved_at: at,
    // The table requires a date in artist_accepted_at for a live row (migration 0023). For a founder placement it holds the
    // placement date, as the default Contemporary rows already do; source 'founder_curation' and the audit entry
    // 'gallery_membership_placed' record that it was the founder's curatorial decision, not a new artist consent.
    artist_accepted_at: cur && cur.state === 'artist_accepted' && cur.artist_accepted_at ? cur.artist_accepted_at : at, updated_at: at }, cur),
    ...(await hasProv(env) ? [provMember(env, a.id, g, cur && cur.state === 'artist_accepted' && cur.artist_accepted_at ? null : at)] : [])], 1);
  await audit(env, founder, 'founder', 'gallery_membership_placed', a.id, { gallery: g, was: eff ? eff.state : 'none' });
  return true;
}
async function founderUnplace(env, founder, artistId, g) {
  const e = effective(await rowsFor(env, artistId), g);
  if (!e || !['live', 'founder_approved'].includes(e.state)) return false;   // an artist's own request is answered with Decline request
  await founderClose(env, founder, g, artistId, 'withdrawn');
  return true;
}
/* Save gallery placement: { galleries: { contemporary: true|false, spaces: ..., being: ..., everyday: ... } } — only the galleries sent change.
   An Everyday invitation (an artist on earlier terms) is reported as '?everyday' in changed.
   Checked first (refusing the whole save if a removal would break a safeguard), then placements, then removals, so a move
   never leaves the artist in neither gallery. */
export async function savePlacement(env, founder, artistId, body, published) {
  await need(env);
  const want = body && body.galleries;
  if (!want || typeof want !== 'object' || !Object.keys(want).length || !Object.entries(want).every(([g, v]) => GALLERIES.includes(g) && typeof v === 'boolean'))
    throw new Bad('Choose the galleries to save');
  await artistById(env, artistId);
  const changed = [];
  for (const g of GALLERIES) if (want[g] === true) { const r = await founderPlace(env, founder, artistId, g); if (r) changed.push((r === 'invited' ? '?' : '+') + g); }
  for (const g of GALLERIES) if (want[g] === false && await founderUnplace(env, founder, artistId, g)) changed.push('-' + g);
  return { ...(await artistGalleries(env, artistId, published)), changed };
}
/* Bulk, from the Artists screen: place or remove many artists in one gallery. Each artist is saved on their own; one refusal
   (for example a Contemporary position holder) never stops the others, and every outcome is reported. */
export async function bulkPlacement(env, founder, g, body) {
  await needGallery(env, g);
  const ids = body && Array.isArray(body.artist_ids) ? [...new Set(body.artist_ids)] : [];
  if (!ids.length || ids.length > 200 || !ids.every(i => typeof i === 'string' && /^a[0-9a-z]+$/.test(i)) || typeof body.place !== 'boolean') throw new Bad('Choose artists and an action');
  const results = [];
  for (const id of ids) {
    try {
      const changed = body.place ? await founderPlace(env, founder, id, g) : await founderUnplace(env, founder, id, g);
      results.push({ artist_id: id, ok: true, changed: !!changed, ...(changed === 'invited' ? { invited: true } : {}) });
    } catch (e) { results.push({ artist_id: id, ok: false, error: e.message }); }
  }
  return { gallery: g, place: body.place, results };
}
/* Move: now immediate (founder decision 29 Nov 2026): placed in the new gallery, then removed from the old one. */
export async function founderMove(env, founder, artistId, body, published) {
  await need(env);
  const from = gallery(String(body && body.from || '')), to = gallery(String(body && body.to || ''));
  if (from === to) throw new Bad('Choose two different galleries');
  if (!(await isLive(env, artistId, from))) throw new Bad(`The artist isn’t in ${TITLES[from]}`, 409);
  if (to === 'everyday') await needGallery(env, to);
  if (to === 'everyday' && !(await everydayConsent(env, artistId))) {
    // Everyday without the artist's acceptance: a pending invitation that remembers the move; the artist leaves the old
    // gallery only once they accept (completeMove), so they are never left in neither
    await founderPropose(env, founder, to, { artist_id: artistId, move_from: from });
    await audit(env, founder, 'founder', 'gallery_move_invited', artistId, { from, to });
    return artistGalleries(env, artistId, published);
  }
  await founderPlace(env, founder, artistId, to);
  await founderUnplace(env, founder, artistId, from);
  await audit(env, founder, 'founder', 'gallery_move_completed', artistId, { from, to });
  return artistGalleries(env, artistId, published);
}
/* When a move's invitation becomes live: end the old membership (and its curated places), then clear the marker. Never while
   the artist holds a Contemporary position 01-25 (the founder is told; both memberships stay). */
async function completeMove(env, artistId, to, by, role) {
  const rows = await rowsFor(env, artistId), t = rows.find(r => r.gallery_id === to);
  if (!t || t.state !== 'live' || !String(t.application_ref || '').startsWith(MOVE_PREFIX)) return;
  const from = t.application_ref.slice(MOVE_PREFIX.length), src = effective(rows, from), at = now();
  const clear = env.DB.prepare('UPDATE gallery_memberships SET application_ref = NULL WHERE artist_id = ? AND gallery_id = ? AND application_ref = ?').bind(artistId, to, t.application_ref);
  if (!GALLERIES.includes(from) || !src || src.state !== 'live') { await env.DB.batch([clear]); return; }
  const a = await one(env, 'SELECT id, created_at, licence_accepted_at FROM artists WHERE id = ?', artistId);
  await commit(env, [settleStmt(env, a, by, at),
    env.DB.prepare(`UPDATE gallery_memberships SET state='withdrawn', closed_by=?, closed_at=?, updated_at=? WHERE ${MEMBER_CAS}`).bind(by, at, at, ...memberCas(artistId, from, src)),
    ...closeStmts(env, from, artistId, by, at), clear], 1);
  await dropCuration(env, from, artistId);
  await audit(env, by, role, 'gallery_move_completed', artistId, { from, to });
}

export async function membershipView(env, artistId) {
  const rows = await rowsFor(env, artistId);
  return { artist_id: artistId, galleries: GALLERIES.map(g => { const e = effective(rows, g); return { gallery_id: g, title: TITLES[g], state: e ? e.state : 'none', source: e ? e.source : null, implicit: !!(e && e.implicit) }; }) };
}
async function isLive(env, artistId, g) { const e = effective(await rowsFor(env, artistId), g); return !!(e && e.state === 'live'); }
/* At invitation (the founder creates Studio access): validate the optional galleries (absent = Contemporary by default, as
   today) and return the membership rows as statements, so the caller writes them in the SAME batch as the new artist: either
   the artist and their galleries are both created, or neither is. */
export function validInviteGalleries(galleries) {
  return Array.isArray(galleries) && galleries.length > 0 && galleries.every(g => GALLERIES.includes(g)) && new Set(galleries).size === galleries.length;
}
// Everyday chosen at invitation is always a PENDING invitation: a new artist has accepted nothing yet. It becomes live when
// they accept R3 (or, for a Founding invitation, the Everyday Placement Consent) in their Studio.
export function inviteStatements(env, founder, artistId, galleries, applicationRef, at) {
  const everydayLive = false;
  if (galleries === undefined) return [];
  if (!validInviteGalleries(galleries)) throw new Bad('Choose one or more galleries');
  /* Phase C (26 Nov 2026, founder decision on Report 33): Contemporary keeps today's meaning, the default membership that comes
     with joining PlotArt and needs no separate acceptance. So Contemporary alone writes nothing (exactly as an invitation
     without a choice); Contemporary with Spaces or Being writes that default down (live, as for every existing artist) beside
     the other invitations; leaving Contemporary out means the artist is NOT in Contemporary.
     Founder-controlled curation (29 Nov 2026): gallery placement is the founder's curatorial decision (PA-GAA clause on curating
     across three galleries), so Spaces and Being chosen here are LIVE memberships at once, with no acceptance step. The artist
     can still leave a gallery or ask for another in their Studio. */
  if (galleries.length === 1 && galleries[0] === 'contemporary') return [];
  const source = applicationRef ? 'application' : 'founder_invitation';
  const others = galleries.filter(g => g !== 'contemporary');
  return [...(galleries.includes('contemporary') ? [settleStmt(env, { id: artistId, created_at: at, licence_accepted_at: null }, founder, at)] : []),
    ...others.map(g => env.DB.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, application_ref, proposed_by, proposed_at,
    founder_approved_by, founder_approved_at, artist_accepted_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(artistId, g, g === 'everyday' && !everydayLive ? 'founder_approved' : 'live', source, applicationRef || null, founder, at, founder, at,
      g === 'everyday' && !everydayLive ? null : at, at)),   // placement date (see founderPlace); none for an invitation
    ...(PROV ? others.filter(g => g !== 'everyday' || everydayLive).map(g => provMember(env, artistId, g, at)) : [])];   // founder placements once 0033 is installed
}

/* ---- artwork placement ------------------------------------------------------------------------------------------------ */
async function workOf(env, artworkId) {
  const w = await one(env, 'SELECT id, artist_id, slug, title, archived FROM artworks WHERE id = ?', artworkId);
  if (!w || w.archived) throw new Bad('No such artwork', 404);
  return w;
}
async function placement(env, artworkId, g) { return one(env, 'SELECT * FROM artwork_placements WHERE artwork_id = ? AND gallery_id = ?', artworkId, g); }
// The artist on a placement is ALWAYS the artwork's own artist (read from artworks, never from the request). Written only while
// the row is still what this request read, and (needLive) only while the artist is a live member of that gallery.
function placementUpsert(env, w, g, fields, cur, needLive) {
  const at = now(), f = { state: null, proposed_by: null, proposed_at: at, founder_approved_by: null, founder_approved_at: null, artist_accepted_at: null, closed_by: null, closed_at: null, ...fields };
  return env.DB.prepare(`INSERT INTO artwork_placements (artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, founder_approved_by, founder_approved_at,
    artist_accepted_at, closed_by, closed_at, updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE ${needLive ? LIVE : '1'}
    ON CONFLICT(artwork_id, gallery_id) DO UPDATE SET state=excluded.state,
    proposed_by=excluded.proposed_by, proposed_at=excluded.proposed_at, founder_approved_by=excluded.founder_approved_by, founder_approved_at=excluded.founder_approved_at,
    artist_accepted_at=excluded.artist_accepted_at, closed_by=excluded.closed_by, closed_at=excluded.closed_at, updated_at=excluded.updated_at
    WHERE artwork_placements.state = ? AND artwork_placements.updated_at = ?`)
    .bind(w.id, w.artist_id, g, f.state, f.proposed_by, f.proposed_at, f.founder_approved_by, f.founder_approved_at, f.artist_accepted_at, f.closed_by, f.closed_at, at,
      ...(needLive ? [w.artist_id, g] : []), cur ? cur.state : '', cur ? cur.updated_at : '');
}
const PLACE_CAS = 'artwork_id = ? AND gallery_id = ? AND state = ? AND updated_at = ?';
// A placement that closes takes its Artists in Focus entry in that gallery with it.
const unfeature = (env, w, g) => env.DB.prepare('DELETE FROM gallery_features WHERE gallery_id = ? AND artwork_id = ?').bind(g, w.id);
/* Founder: place (counts as approval; artist then accepts), approve an artist's proposal, refuse, or withdraw. In Contemporary
   Art the only action is to take a work out (withdraw) or put it back (restore). */
export async function founderPlacement(env, founder, g, artworkId, action) {
  await needGallery(env, g);
  const w = await workOf(env, artworkId), cur = await placement(env, artworkId, g), at = now();
  if (g === 'contemporary') {
    if (action === 'withdraw') {
      if (cur) throw new Bad('Already taken out of Contemporary', 409);
      // (26 Nov 2026) no longer refused for an Artists in Focus work: that section is retired and a curated arrangement
      // falls back to the artist's first available work, so taking a work out is never blocked by a curatorial choice
      await commit(env, [env.DB.prepare(`INSERT INTO artwork_placements (artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, closed_by, closed_at, updated_at)
        VALUES (?,?,'contemporary','withdrawn',?,?,?,?,?) ON CONFLICT(artwork_id, gallery_id) DO NOTHING`).bind(w.id, w.artist_id, founder, at, founder, at, at)], 0);
    } else if (action === 'restore') {
      if (!cur) throw new Bad('This work is already in Contemporary', 409);
      await commit(env, [env.DB.prepare("DELETE FROM artwork_placements WHERE artwork_id=? AND gallery_id='contemporary'").bind(w.id)], 0);
    } else throw new Bad('In Contemporary a work can only be taken out or put back', 409);
  } else if (action === 'place') {
    if (!(await isLive(env, w.artist_id, g))) throw new Bad(`The artist isn’t a member of ${TITLES[g]} yet`, 409);
    if (cur && cur.state === 'live') throw new Bad('Already placed', 409);
    // (29 Nov 2026) a member's work is available automatically; placing it explicitly is optional and records the founder's
    // curatorial inclusion (live at once), and is how an excluded work is put back
    // Founder-controlled curation (29 Nov 2026): placing a member's published work in a gallery is curatorial and is live at
    // once, including an earlier placement still waiting for the artist. artist_accepted_at holds the placement date (the table
    // requires one for a live row); the audit entry records it as the founder's placement. The artist can still take it out.
    const asked = cur && cur.state === 'artist_accepted' ? cur.artist_accepted_at : null;
    await commit(env, [placementUpsert(env, w, g, { state: 'live', proposed_by: asked ? cur.proposed_by : founder,
      founder_approved_by: founder, founder_approved_at: at, artist_accepted_at: asked || at }, cur, true),
      ...(await hasProv(env) ? [provWork(env, w.id, g, asked ? null : at)] : [])], 0);
  } else if (action === 'withdraw' && (!cur || CLOSED.includes(cur.state))) {
    // Exclude a work that is available automatically (no row, or a row closed before this membership began)
    if (cur && excluded(cur, effective(await rowsFor(env, w.artist_id), g))) throw new Bad(`Already excluded from ${TITLES[g]}`, 409);
    await commit(env, [cur
      ? env.DB.prepare(`UPDATE artwork_placements SET state='withdrawn', closed_by=?, closed_at=?, updated_at=? WHERE ${PLACE_CAS}`).bind(founder, at, at, w.id, g, cur.state, cur.updated_at)
      : env.DB.prepare(`INSERT INTO artwork_placements (artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, closed_by, closed_at, updated_at)
          VALUES (?,?,?,'withdrawn',?,?,?,?,?) ON CONFLICT(artwork_id, gallery_id) DO NOTHING`).bind(w.id, w.artist_id, g, founder, at, founder, at, at), unfeature(env, w, g)], 0);
  } else if (action === 'refuse' || action === 'withdraw') {
    if (!cur || !(action === 'refuse' ? ['proposed', 'artist_accepted'] : [...OPEN_STATES, 'live']).includes(cur.state)) throw new Bad('Nothing to ' + action, 409);
    await commit(env, [env.DB.prepare(`UPDATE artwork_placements SET state=?, closed_by=?, closed_at=?, updated_at=? WHERE ${PLACE_CAS}`)
      .bind(action === 'refuse' ? 'refused' : 'withdrawn', founder, at, at, w.id, g, cur.state, cur.updated_at), unfeature(env, w, g)], 0);
  } else throw new Bad('Refused');
  await audit(env, founder, 'founder', 'artwork_placement_' + action, w.artist_id, { gallery: g, artwork: w.id });
  return placementView(env, w.artist_id);
}
export async function artistPlacement(env, artist, g, artworkId, action) {
  await needGallery(env, newGallery(g));
  const w = await workOf(env, artworkId);
  if (w.artist_id !== artist.id) throw new Bad('No such artwork', 404);
  const cur = await placement(env, artworkId, g), at = now();
  if (action === 'propose') {
    if (!(await isLive(env, artist.id, g))) throw new Bad(`You aren’t a member of ${TITLES[g]} yet`, 409);
    if (cur && [...OPEN_STATES, 'live'].includes(cur.state)) throw new Bad('This is already in progress', 409);
    await commit(env, [placementUpsert(env, w, g, { state: 'artist_accepted', proposed_by: artist.email, artist_accepted_at: at }, cur, true),
      ...(await hasProv(env) ? [provWork(env, w.id, g, null)] : [])], 0);
  } else if (action === 'accept') {
    if (!cur || cur.state !== 'founder_approved') throw new Bad('There is nothing to accept', 409);
    await commit(env, [env.DB.prepare(`UPDATE artwork_placements SET state='live', artist_accepted_at=?, updated_at=? WHERE ${PLACE_CAS} AND ${LIVE}`)
      .bind(at, at, w.id, g, cur.state, cur.updated_at, artist.id, g),
      ...(await hasProv(env) ? [provWork(env, w.id, g, null)] : [])], 0);
  } else if (action === 'decline' || action === 'withdraw') {
    if (!cur || !(action === 'decline' ? ['founder_approved'] : [...OPEN_STATES, 'live']).includes(cur.state)) throw new Bad('Nothing to ' + action, 409);
    await commit(env, [env.DB.prepare(`UPDATE artwork_placements SET state=?, closed_by=?, closed_at=?, updated_at=? WHERE ${PLACE_CAS}`)
      .bind(action === 'decline' ? 'declined' : 'withdrawn', artist.email, at, at, w.id, g, cur.state, cur.updated_at), unfeature(env, w, g)], 0);
  } else throw new Bad('Refused');
  await audit(env, artist.email, 'artist', 'artwork_placement_' + action, artist.id, { gallery: g, artwork: w.id });
  return placementView(env, artist.id);
}
// Placements are always read through the artwork's own artist: a row whose artist does not match its artwork is ignored.
const PLACEMENTS = 'FROM artwork_placements p JOIN artworks w ON w.id = p.artwork_id AND w.artist_id = p.artist_id';
export async function placementView(env, artistId) {
  return { artist_id: artistId, placements: await all(env, `SELECT p.artwork_id, p.gallery_id, p.state, p.proposed_at, p.founder_approved_at, p.artist_accepted_at, p.closed_at ${PLACEMENTS} WHERE p.artist_id = ? ORDER BY p.gallery_id, p.artwork_id`, artistId) };
}

/* ---- who and what is in each gallery (published galleries only) ------------------------------------------------------ */
// Spaces and Being (founder operating model, 29 Nov 2026): a live member's published work is available unless excluded by a
// placement row closed after the membership began (see the header).
const CLOSED = ['withdrawn', 'declined', 'refused'];
export const memberSince = e => (e && (e.founder_placed_at || e.artist_accepted_at || e.founder_approved_at)) || '';
export function excluded(p, e) { return !!p && CLOSED.includes(p.state) && String(p.closed_at || '') >= memberSince(e); }
// published: [{artist_id, slug, display_name, works:[{id, slug, ...}]}] from featured.js (latest published version, shown works).
export async function contents(env, published) {
  const rows = await all(env, 'SELECT * FROM gallery_memberships');
  // Everyday: never shown or published for a member without a current Everyday acceptance (defence in depth: such a row
  // should never be live, see the header)
  const evLive = rows.filter(r => r.gallery_id === 'everyday' && r.state === 'live').map(r => r.artist_id);
  const evOk = evLive.length ? await consentedIds(env, evLive) : new Set();
  const pl = await all(env, `SELECT p.artwork_id, p.artist_id, p.gallery_id, p.state, p.closed_at ${PLACEMENTS}`);
  const out = Object.fromEntries(GALLERIES.map(g => [g, { artists: [], works: [] }]));
  for (const a of published) {
    const mine = rows.filter(r => r.artist_id === a.artist_id);
    for (const g of GALLERIES) {
      const e = effective(mine, g);
      if (!e || e.state !== 'live') continue;
      if (g === 'everyday' && !evOk.has(a.artist_id)) continue;
      const works = a.works.filter(w => g === 'contemporary'
        ? !pl.some(p => p.artwork_id === w.id && p.artist_id === a.artist_id && p.gallery_id === 'contemporary')
        : !excluded(pl.find(p => p.artwork_id === w.id && p.artist_id === a.artist_id && p.gallery_id === g), e));
      out[g].artists.push({ artist_id: a.artist_id, slug: a.slug, display_name: a.display_name, works: works.length, work_ids: works.map(w => w.id) });
      out[g].works.push(...works.map(w => ({ artist_id: a.artist_id, artist: a.slug, work: w.slug, artwork_id: w.id })));
    }
  }
  return out;
}
export async function readiness(env, published) {
  const s = await settings(env), c = published ? await contents(env, published) : null;
  return Object.fromEntries(GALLERIES.map(g => {
    const la = c ? c[g].artists.length : null, lw = c ? c[g].works.length : null;
    return [g, { ...s[g], live_artists: la, live_works: lw, ready: c ? la >= s[g].target_artists && lw >= s[g].target_works : null }];
  }));
}

/* ---- unrestricted order --------------------------------------------------------------------------------------------- */
export async function order(env, g) {
  gallery(g);
  return all(env, 'SELECT o.position, o.artist_id, a.slug, a.display_name FROM gallery_order o JOIN artists a ON a.id = o.artist_id WHERE o.gallery_id = ? ORDER BY o.position', g);
}
// Replace a gallery's order with the given artists, in order. Contemporary: positions from 26, and never an artist who
// already holds one of the 25 positions in gallery_positions (those stay exactly where they are).
export async function saveOrder(env, founder, g, body) {
  await needGallery(env, g);
  if (!body || !Array.isArray(body.artists) || body.artists.length > 5000 || body.artists.some(x => typeof x !== 'string')) throw new Bad('Send the artists in order');
  if (new Set(body.artists).size !== body.artists.length) throw new Bad('Each artist appears once');
  const held = new Set(g === 'contemporary' ? (await all(env, 'SELECT artist_id FROM gallery_positions WHERE artist_id IS NOT NULL')).map(r => r.artist_id) : []);
  for (const id of body.artists) {
    if (held.has(id)) throw new Bad('That artist already holds one of the 25 Contemporary positions; those are set in Gallery order', 409);
    if (!(await isLive(env, id, g))) throw new Bad(`Only live members of ${TITLES[g]} can be ordered`, 409);
  }
  const base = g === 'contemporary' ? 26 : 1, at = now();
  const before = await order(env, g);
  await env.DB.batch([env.DB.prepare('DELETE FROM gallery_order WHERE gallery_id = ?').bind(g),
    ...body.artists.map((id, i) => env.DB.prepare('INSERT INTO gallery_order (gallery_id, position, artist_id, updated_at, updated_by) VALUES (?,?,?,?,?)').bind(g, base + i, id, at, founder))]);
  await audit(env, founder, 'founder', 'gallery_order', null, { gallery: g, before: before.map(r => r.artist_id), after: body.artists });
  return order(env, g);
}

/* ---- Artists in Focus for Spaces, Being and Everyday ------------------------------------------------------ */
export async function features(env, g) {
  newGallery(g);
  return all(env, 'SELECT position, artist_id, artwork_id, updated_at FROM gallery_features WHERE gallery_id = ? ORDER BY position', g);
}
export async function saveFeatures(env, founder, g, body, published) {
  await needGallery(env, newGallery(g));
  if (!body || !Array.isArray(body.items) || body.items.length > FEATURE_MAX) throw new Bad(`Up to ${FEATURE_MAX} artists`);
  const c = (await contents(env, published))[g], seen = new Set();
  const items = body.items.map((it, n) => {
    if (!it || Object.keys(it).sort().join() !== 'artist_id,artwork_id') throw new Bad('Refused');
    if (seen.has(it.artist_id)) throw new Bad('Each artist can be featured once'); seen.add(it.artist_id);
    // the artwork must be THIS artist's own published work, placed live in this gallery (never another artist's work)
    if (!c.works.some(w => w.artist_id === it.artist_id && w.artwork_id === it.artwork_id))
      throw new Bad(`Choice ${n + 1} isn’t a published work placed in ${TITLES[g]}`, 409);
    return { position: n + 1, ...it };
  });
  const at = now(), before = await features(env, g);
  await env.DB.batch([env.DB.prepare('DELETE FROM gallery_features WHERE gallery_id = ?').bind(g),
    ...items.map(i => env.DB.prepare(`INSERT INTO gallery_features (gallery_id, position, artist_id, artwork_id, updated_at, updated_by)
      SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM artworks w WHERE w.id = ? AND w.artist_id = ?) AND ${LIVE}`)
      .bind(g, i.position, i.artist_id, i.artwork_id, at, founder, i.artwork_id, i.artist_id, i.artist_id, g))]);
  await audit(env, founder, 'founder', 'gallery_features', null, { gallery: g, before: before.map(r => `${r.artist_id}/${r.artwork_id}`), after: items.map(r => `${r.artist_id}/${r.artwork_id}`) });
  return features(env, g);
}
// What is shown: only entries that are still a live member's own published work placed in that gallery.
async function shownFeatures(env, g, c) { return (await features(env, g)).filter(f => c[g].works.some(w => w.artist_id === f.artist_id && w.artwork_id === f.artwork_id)); }
async function shownOrder(env, g, c) { return (await order(env, g)).filter(o => c[g].artists.some(a => a.artist_id === o.artist_id)); }

/* ---- per-use image consent (append-only answers) -------------------------------------------------------------------- */
async function sha256(s) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join(''); }
function requestText(r) { return JSON.stringify({ scope: r.scope, gallery_id: r.gallery_id, artwork_ids: r.artwork_ids, purpose: r.purpose, channels: r.channels, valid_until: r.valid_until }); }
const today = () => now().slice(0, 10);
async function checkUse(env, body) {
  if (!body || !SCOPES.includes(body.scope)) throw new Bad('Choose what the image would be used for');
  if (body.gallery_id != null) gallery(body.gallery_id);
  const ids = body.artwork_ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 20 || ids.some(x => typeof x !== 'string') || new Set(ids).size !== ids.length) throw new Bad('Choose the artworks');
  const purpose = String(body.purpose || '').trim(), channels = String(body.channels || '').trim();
  if (purpose.length < 10 || purpose.length > 600) throw new Bad('Describe the use (10–600 characters)');
  if (channels.length < 2 || channels.length > 300) throw new Bad('Say where it would appear');
  if (body.valid_until != null && !/^\d{4}-\d{2}-\d{2}$/.test(body.valid_until)) throw new Bad('End date: YYYY-MM-DD');
  const a = await artistById(env, body.artist_id);
  for (const id of ids) { const w = await workOf(env, id); if (w.artist_id !== a.id) throw new Bad('Every artwork must be this artist’s own', 409); }
  return { artist_id: a.id, scope: body.scope, gallery_id: body.gallery_id || null, artwork_ids: JSON.stringify(ids), purpose, channels, valid_until: body.valid_until || null };
}
export async function requestConsent(env, founder, body) {
  await need(env);
  const u = await checkUse(env, body), id = rid('u'), at = now();
  if (u.valid_until && u.valid_until < today()) throw new Bad('The end date has already passed');
  await env.DB.prepare(`INSERT INTO image_use_requests (id, artist_id, scope, gallery_id, artwork_ids, purpose, channels, valid_until, request_text_sha256, status, requested_by, requested_at)
    VALUES (?,?,?,?,?,?,?,?,?,'open',?,?)`).bind(id, u.artist_id, u.scope, u.gallery_id, u.artwork_ids, u.purpose, u.channels, u.valid_until, await sha256(requestText(u)), founder, at).run();
  await audit(env, founder, 'founder', 'image_use_requested', u.artist_id, { request: id, scope: u.scope });
  return one(env, 'SELECT * FROM image_use_requests WHERE id = ?', id);
}
export async function cancelRequest(env, founder, id) {
  await need(env);
  const r = await one(env, "SELECT * FROM image_use_requests WHERE id = ? AND status = 'open'", id);
  if (!r) throw new Bad('No open request', 409);
  await commit(env, [env.DB.prepare("UPDATE image_use_requests SET status='cancelled', closed_at=? WHERE id=? AND status='open'").bind(now(), id)], 0);
  await audit(env, founder, 'founder', 'image_use_cancelled', r.artist_id, { request: id });
  return { cancelled: id };
}
/* An answer to an OPEN request: the consent row is copied from the request itself (never from what the caller sends), for that
   request's own artist only, and the request is closed in the same transaction. Two answers at once: one wins, the other gets
   a 409 and writes nothing. An expired request can no longer be answered. */
async function answerRequest(env, requestId, artistId, answer, method, by) {
  const r = await one(env, "SELECT * FROM image_use_requests WHERE id = ? AND status = 'open'" + (artistId ? ' AND artist_id = ?' : ''), ...(artistId ? [requestId, artistId] : [requestId]));
  if (!r) throw new Bad('No open request', 404);
  if (r.valid_until && r.valid_until < today()) throw new Bad('This request has expired; PlotArt would need to ask again', 409);
  const id = rid('c'), at = now();
  await commit(env, [
    env.DB.prepare(`INSERT INTO image_use_consents (id, request_id, artist_id, scope, gallery_id, artwork_ids, purpose, channels, valid_until, answer, method, request_text_sha256, recorded_by, created_at)
      SELECT ?, r.id, r.artist_id, r.scope, r.gallery_id, r.artwork_ids, r.purpose, r.channels, r.valid_until, ?, ?, r.request_text_sha256, ?, ? FROM image_use_requests r
      WHERE r.id = ? AND r.artist_id = ? AND r.status = 'open'`).bind(id, answer, method, by, at, r.id, r.artist_id),
    env.DB.prepare("UPDATE image_use_requests SET status='answered', closed_at=? WHERE id=? AND status='open' AND EXISTS (SELECT 1 FROM image_use_consents WHERE id = ? AND request_id = ?)").bind(at, r.id, id, r.id)], 0);
  return { r, id };
}
/* The artist answers in the Studio (yes or no; optional, nothing changes if they never answer). */
export async function answerConsent(env, artist, requestId, body) {
  await need(env);
  if (!body || !['yes', 'no'].includes(body.answer)) throw new Bad('Answer yes or no');
  const { r, id } = await answerRequest(env, requestId, artist.id, body.answer, 'studio', artist.email);
  await audit(env, artist.email, 'artist', 'image_use_answered', artist.id, { request: r.id, consent: id, answer: body.answer });
  return { consent: id, answer: body.answer };
}
/* The artist withdraws a permission they gave: a new 'no' for exactly the same use (the earlier 'yes' stays on record). */
export async function withdrawConsent(env, artist, consentId) {
  await need(env);
  const c = await one(env, 'SELECT * FROM image_use_consents WHERE id = ? AND artist_id = ?', consentId, artist.id);
  if (!c) throw new Bad('No such permission', 404);
  const id = rid('c');
  await env.DB.prepare(`INSERT INTO image_use_consents (id, request_id, artist_id, scope, gallery_id, artwork_ids, purpose, channels, valid_until, answer, method, request_text_sha256, recorded_by, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,'no','studio',?,?,?)`).bind(id, c.request_id, c.artist_id, c.scope, c.gallery_id, c.artwork_ids, c.purpose, c.channels, c.valid_until, c.request_text_sha256, artist.email, now()).run();
  await audit(env, artist.email, 'artist', 'image_use_withdrawn', artist.id, { consent: id, withdraws: c.id });
  return { consent: id, answer: 'no' };
}
/* The founder records an answer the artist gave by email (the request is the same per-use request). */
export async function recordEmailConsent(env, founder, body) {
  await need(env);
  if (!body || !['yes', 'no'].includes(body.answer)) throw new Bad('Record yes or no');
  if (body.request_id) {
    if (body.artist_id !== undefined) {   // a stated artist must be the request's own artist
      const r = await one(env, 'SELECT artist_id FROM image_use_requests WHERE id = ?', body.request_id);
      if (r && r.artist_id !== body.artist_id) throw new Bad('That request belongs to another artist', 409);
    }
    const { r, id } = await answerRequest(env, body.request_id, null, body.answer, 'email_logged_by_founder', founder);
    await audit(env, founder, 'founder', 'image_use_recorded', r.artist_id, { request: r.id, consent: id, answer: body.answer });
    return { consent: id, answer: body.answer };
  }
  const u = await checkUse(env, body), id = rid('c');
  if (body.answer === 'yes' && u.valid_until && u.valid_until < today()) throw new Bad('The end date has already passed');
  await env.DB.prepare(`INSERT INTO image_use_consents (id, request_id, artist_id, scope, gallery_id, artwork_ids, purpose, channels, valid_until, answer, method, request_text_sha256, recorded_by, created_at)
    VALUES (?,NULL,?,?,?,?,?,?,?,?,'email_logged_by_founder',?,?,?)`).bind(id, u.artist_id, u.scope, u.gallery_id, u.artwork_ids, u.purpose, u.channels, u.valid_until, body.answer, await sha256(requestText(u)), founder, now()).run();
  await audit(env, founder, 'founder', 'image_use_recorded', u.artist_id, { consent: id, answer: body.answer });
  return { consent: id, answer: body.answer };
}
/* Is this use allowed now? Every condition must hold:
   - the artwork exists and is THIS artist's own, and the artist's account is active;
   - for a use in a gallery, the artist is a live member of that gallery today;
   - among the artist's answers for this scope that cover this artwork (and this gallery, or every gallery), the LATEST is a
     'yes' whose end date has not passed. A later 'no' (a withdrawal) always wins; cancelled or unanswered requests count for
     nothing; a 'yes' for one gallery never covers another. */
export async function consentFor(env, artistId, artworkId, scope, { gallery: g = null, on = today() } = {}) {
  if (!(await installed(env)) || !SCOPES.includes(scope)) return false;
  const w = await one(env, 'SELECT w.artist_id, a.account_status FROM artworks w JOIN artists a ON a.id = w.artist_id WHERE w.id = ?', artworkId);
  if (!w || w.artist_id !== artistId || w.account_status !== 'active') return false;
  if (g !== null && !(GALLERIES.includes(g) && (await isLive(env, artistId, g)))) return false;
  const rows = await all(env, 'SELECT * FROM image_use_consents WHERE artist_id = ? AND scope = ? ORDER BY created_at DESC, rowid DESC', artistId, scope);
  const latest = rows.find(r => JSON.parse(r.artwork_ids).includes(artworkId) && (r.gallery_id === null || r.gallery_id === g));
  return !!latest && latest.answer === 'yes' && (!latest.valid_until || latest.valid_until >= on);
}
export async function consentsView(env, artistId) {
  return { requests: await all(env, 'SELECT * FROM image_use_requests WHERE artist_id = ? ORDER BY requested_at DESC', artistId),
    answers: await all(env, 'SELECT * FROM image_use_consents WHERE artist_id = ? ORDER BY created_at DESC', artistId) };
}

/* ---- views ---------------------------------------------------------------------------------------------------------- */
export async function adminView(env, published) {
  if (!(await installed(env))) return { installed: false, galleries: GALLERIES.map(g => ({ gallery_id: g, title: TITLES[g], ...DEFAULTS[g] })) };
  const c = await contents(env, published), r = await readiness(env, published);
  const ready = await everydayReady(env), evRows = ready ? (await all(env, "SELECT artist_id FROM gallery_memberships WHERE gallery_id = 'everyday'")) : [];
  // each Everyday artist's required text and current acceptance, for the founder's screen (identifiers and times only)
  const everyday_acceptance = await Promise.all(evRows.map(async r => { const c = await everydayConsent(env, r.artist_id);
    return { artist_id: r.artist_id, required: await everydayDocFor(env, r.artist_id), accepted_doc: c ? c.doc_id : null, accepted_at: c ? c.accepted_at : null }; }));
  return { installed: true, everyday_installed: ready, everyday_db: await everydayInstalled(env), everyday_acceptance, galleries: await Promise.all(GALLERIES.map(async g => ({ ...r[g], members: c[g].artists, order: await shownOrder(env, g, c),
    features: g === 'contemporary' ? null : await shownFeatures(env, g, c) }))),
    memberships: await all(env, 'SELECT m.*, a.display_name, a.slug FROM gallery_memberships m JOIN artists a ON a.id = m.artist_id ORDER BY m.gallery_id, a.display_name'),
    placements: await all(env, `SELECT p.* ${PLACEMENTS} ORDER BY p.gallery_id, p.artist_id`),
    open_requests: await all(env, "SELECT * FROM image_use_requests WHERE status = 'open' ORDER BY requested_at") };
}
export async function artistView(env, artist) {
  await need(env);
  // status of each gallery (Phase C): the artist's card offers "Ask to join" only for a gallery the founder has opened
  const st = await settings(env), ev = await everydayReady(env);
  // Everyday is offered to artists ("Ask to join") only once its records are installed (migration 0041)
  return { ...(await membershipView(env, artist.id)), ...(await placementView(env, artist.id)), ...(await consentsView(env, artist.id)),
    status: Object.fromEntries(GALLERIES.filter(g => g !== 'everyday' || ev).map(g => [g, st[g].status])),
    ...(ev ? { everyday: { required: await everydayDocFor(env, artist.id), accepted: await everydayConsent(env, artist.id) } } : {}) };
}
/* For the publishing pipeline (Phase E): public identifiers only, and only what is valid now. */
export async function pipeline(env, published) {
  if (!(await installed(env))) return { installed: false };
  const c = await contents(env, published), s = await settings(env);
  return { installed: true, galleries: await Promise.all(GALLERIES.map(async g => ({ gallery: g, status: s[g].status,
    artists: c[g].artists.map(a => a.slug), works: c[g].works.map(w => ({ artist: w.artist, work: w.work })),
    order: (await shownOrder(env, g, c)).map(o => ({ position: o.position, artist: o.slug })),
    features: g === 'contemporary' ? null : (await shownFeatures(env, g, c)).map(f => ({ position: f.position, artist_id: f.artist_id, artwork_id: f.artwork_id })) }))) };
}
