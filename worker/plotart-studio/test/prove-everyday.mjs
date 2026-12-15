// PROVE · PlotArt Studio · Everyday, the fourth permanent gallery (development 15 Dec 2026; migrations 0041 and 0042;
// revision 2 after the founder's review of PR 222). Synthetic artists only; the Worker runs locally (Miniflare/workerd) with a
// local D1. Nothing here touches Cloudflare.   node test/prove-everyday.mjs
// Covers: always open; zero / one / several artists; no false Review Desk or Curate tasks when empty; Everyday actions refused
// until BOTH 0041 and 0042 are installed; the identified, fingerprinted acceptance model (R3 for new Gallery Artists, the
// Everyday Variation PA-EVV-2026-12 for R2 artists, the Everyday Placement Consent PA-EVC-2026-12 for Founding, earlier and
// licence-only artists); pending until accepted, never live or published before; no historical agreement or acceptance
// changed; moves, requests, withdrawals, bulk, ordering, exclusion; the three existing galleries unchanged.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { seedPublished } from './seed.mjs';
import { statements } from './sql.mjs';
import { acceptAgreement } from './agree.mjs';
import { snapshot } from '../src/lib.js';
import * as AG from '../src/agreement.js';

const HERE = new URL('..', import.meta.url).pathname;
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 500)}]` : ''}`); };
const PIPE = { Authorization: 'Bearer ' + PIPELINE_TOKEN };
const sha = b => createHash('sha256').update(b).digest('hex');
const FP = JSON.parse(readFileSync(HERE + 'agreements/issued/fingerprints.json', 'utf8')).documents;
const mkcall = (mf, url) => async (method, path, email, body, headers = {}) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json', ...headers };
  if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const buf = Buffer.from(await r.arrayBuffer()), t = buf.toString('utf8'); let j = {}; try { j = JSON.parse(t); } catch { /* html */ }
  return { s: r.status, j, t, buf };
};
const runSql = async (db, file) => { for (const st of statements(readFileSync(HERE + file, 'utf8'))) await db.prepare(st).run(); };
console.log('PROVE · PlotArt Studio · Everyday (the fourth permanent gallery), revision 2');
check('E0 the acceptance texts are bundled with exactly their issued fingerprints and statements',
  [AG.GAA_R3, AG.EVV, AG.EVC].every(id => AG.doc(id) && AG.doc(id).html_sha256 === FP[id].html_sha256 && AG.doc(id).pdf_sha256 === FP[id].pdf_sha256)
  && [AG.EVV, AG.EVC].every(id => readFileSync(HERE + `agreements/issued/${id}.html`, 'utf8').includes(AG.EVERYDAY_STATEMENT[id]))
  && /PlotArt curates Irish art across four galleries: Contemporary, Spaces, Being and Everyday\./.test(readFileSync(HERE + 'agreements/issued/PA-GAA-2026-12-R3.html', 'utf8')));

/* ---- P · before migration 0041 (production today) ---- */
{
  const base = execFileSync('git', ['-C', HERE, 'show', `${process.env.BASE_REF || 'origin/main'}:worker/plotart-studio/schema.sql`], { encoding: 'utf8' });
  const S = await start({ port: 8861, schemaSql: base });
  const call = mkcall(S.mf, S.url);
  await seedPublished(S.db, { id: 'apia', slug: 'pia-test', email: 'pia@example.test', name: 'Pia Test', works: 2 });
  const v = await call('GET', '/api/admin/galleries', FOUNDER);
  check('P1 before 0041 the founder view says Everyday is not available; the other three galleries work as before', v.s === 200 && v.j.installed === true && v.j.everyday_installed === false && v.j.galleries.length === 4);
  const add = await call('POST', '/api/admin/galleries/everyday/members', FOUNDER, { artist_id: 'apia' });
  const inv = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Quin Test', email: 'quin@example.test', founding: false, galleries: ['contemporary', 'everyday'] });
  const sp = await call('PUT', '/api/admin/artists/apia/galleries', FOUNDER, { galleries: { spaces: true } });
  check('P2 every Everyday write is refused cleanly (503, nothing half-written), while Spaces placement still works',
    add.s === 503 && inv.s === 503 && sp.s === 200 && (await S.db.prepare("SELECT COUNT(*) n FROM artists WHERE email = 'quin@example.test'").first()).n === 0, JSON.stringify([add.s, inv.s, sp.s]));
  const pipe = await call('GET', '/api/pipeline/galleries', null, undefined, PIPE);
  check('P3 the pipeline reports Everyday open and empty (the public page shows its growing-gallery message)',
    pipe.j.galleries.find(x => x.gallery === 'everyday').status === 'open' && pipe.j.galleries.find(x => x.gallery === 'everyday').artists.length === 0);
  await S.mf.dispose();
}

/* ---- the Studio with 0041 (schema.sql); 0042 applied part-way through ---- */
const S = await start({ port: 8862 });
const call = mkcall(S.mf, S.url), db = S.db;
await runSql(db, 'migrations/0013_gallery_artist_agreement_text.sql');
await runSql(db, 'migrations/0030_artist_agreement_r2.sql');
const pipeline = async () => (await call('GET', '/api/pipeline/galleries', null, undefined, PIPE)).j;
const curation = async () => (await call('GET', '/api/pipeline/gallery-curation', null, undefined, PIPE)).j;
const ev = async () => (await pipeline()).galleries.find(x => x.gallery === 'everyday');
const state = async (id, g) => ((await db.prepare('SELECT state FROM gallery_memberships WHERE artist_id = ? AND gallery_id = ?').bind(id, g).first()) || {}).state || 'none';
const audits = async id => (await db.prepare('SELECT action, detail FROM audit WHERE artist_id = ? ORDER BY rowid').bind(id).all()).results;
const consents = async id => (await db.prepare('SELECT * FROM everyday_consents WHERE artist_id = ? ORDER BY rowid').bind(id).all()).results;
const records = async () => JSON.stringify(await Promise.all(['agreement_acceptances', 'gallery_agreement_acceptances', 'artist_agreement_versions', 'agreement_documents', 'gallery_agreement_documents', 'artist_terms']
  .map(async t => (await db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all()).results)));
const three = async () => { const p = await pipeline(), c = await curation();
  return JSON.stringify(['contemporary', 'spaces', 'being'].map(g => [p.galleries.find(x => x.gallery === g), c.galleries.find(x => x.gallery === g)])); };
async function publishInvited(id, slug) {   // an invited artist completes their gallery and is published (synthetic)
  const t = '2026-12-10T10:00:00.000Z';
  await db.prepare("UPDATE artists SET slug=?, account_status='active', licence_version='PA-GPIL-2026-11-R2', licence_accepted_at=?, first_published_at=? WHERE id=?").bind(slug, t, t, id).run();
  for (const i of [1, 2]) {
    await db.prepare(`INSERT INTO artworks (id, artist_id, slug, title, year, medium, h_cm, w_cm, price_eur, availability, description, ord, ai_involvement, archived, created_at, updated_at)
      VALUES (?,?,?,?,2026,'Oil on board',30,40,450,'available','A synthetic test work.',?,'none',0,?,?)`).bind(`w${id}${i}`, id, `still-life-${i}`, `Still life ${i}`, i, t, t).run();
    await db.prepare(`INSERT INTO images (id, artist_id, artwork_id, role, r2_key, preview_key, sha256, bytes, width, height, format, alt, photographer, checks, ord, created_at)
      VALUES (?,?,?,'main','o/k','p/k','00',1000,2400,1800,'jpeg','A test painting','self','{"blocks":[],"warns":[]}',0,?)`).bind(`i${id}${i}`, id, `w${id}${i}`, t).run();
  }
  const a = await db.prepare('SELECT * FROM artists WHERE id=?').bind(id).first(), w = (await db.prepare('SELECT * FROM artworks WHERE artist_id=?').bind(id).all()).results;
  const im = (await db.prepare('SELECT * FROM images WHERE artist_id=?').bind(id).all()).results;
  await db.prepare("INSERT INTO versions (artist_id, version, snapshot, source, created_at) VALUES (?, 1, ?, 'seed', ?)").bind(id, JSON.stringify(snapshot(a, w, im)), t).run();
  await db.prepare("INSERT INTO publish_queue (id, artist_id, version, kind, status, created_at, updated_at) VALUES (?, ?, 1, 'reviewed', 'published', ?, ?)").bind('q' + id, id, t, t).run();
}
// What an artist reads and ticks on the Everyday page: the served text, fingerprinted, and the shown statement
async function acceptEveryday(email, { then, tamper = false, statement = null, document = null, legal_name = null } = {}) {
  const v = (await call('GET', '/api/everyday/consent', email)).j;
  const id = document || v.document;
  const html = await call('GET', `/agreements/${id}.html`, email);
  const fp = html.s === 200 ? sha(tamper ? Buffer.concat([html.buf, Buffer.from(' ')]) : html.buf) : (FP[id] || {}).html_sha256;
  return call('POST', '/api/everyday/consent', email, { accept: true, document: id, document_sha256: fp, statement: statement || AG.EVERYDAY_STATEMENT[id] || v.statement, legal_name, ...(then ? { then } : {}) });
}
const refused = async (sql, ...b) => db.prepare(sql).bind(...b).run().then(() => false, () => true);
const INS = `INSERT INTO everyday_consents (id, artist_id, action, doc_id, doc_sha256, pdf_sha256, statement, account_email, display_name, method, recorded_at) VALUES (?,?,'accepted',?,?,?,?,'x@example.test','X','studio_checkbox','2026-12-15T00:00:00.000Z')`;

// existing artists: Founding (published), one in Spaces, one in Being; an R2 Gallery Artist invited before R3 exists
for (const [id, slug] of [['aada', 'ada-test'], ['abeau', 'beau-test'], ['acass', 'cass-test']]) await seedPublished(db, { id, slug, email: slug.split('-')[0] + '@example.test', name: slug.replace('-test', '') + ' Test', works: 2 });
await call('PUT', '/api/admin/artists/abeau/galleries', FOUNDER, { galleries: { spaces: true } });
await call('PUT', '/api/admin/artists/acass/galleries', FOUNDER, { galleries: { being: true } });
const R2ID = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Rhea Two', email: 'rhea@example.test', programme: 'gallery_artist' })).j.id;
const R2_AT = '2026-12-12T10:00:00.000Z';
await publishInvited(R2ID, 'rhea-two');
check('E1 the R2 Gallery Artist is fixed on R2 (invited before R3 exists)', (await db.prepare('SELECT agreement_version FROM artist_agreement_versions WHERE artist_id = ?').bind(R2ID).first() || {}).agreement_version === AG.GAA_R2);

/* ---- G · with 0041 but WITHOUT 0042: Everyday is open and empty, but no invitation or placement is possible ---- */
{
  const v = (await call('GET', '/api/admin/galleries', FOUNDER)).j;
  const add = await call('POST', '/api/admin/galleries/everyday/members', FOUNDER, { artist_id: 'aada' });
  const put = await call('PUT', '/api/admin/artists/aada/galleries', FOUNDER, { galleries: { everyday: true } });
  const bulk = await call('POST', '/api/admin/galleries/everyday/placement', FOUNDER, { artist_ids: ['aada'], place: true });
  const inv = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Gus Early', email: 'gus-early@example.test', programme: 'gallery_artist', galleries: ['everyday'] });
  const art = (await call('GET', '/api/galleries', 'ada@example.test')).j, cv = (await call('GET', '/api/everyday/consent', 'ada@example.test')).j;
  const bulkRefused = bulk.s >= 400 || (bulk.j.results && bulk.j.results.every(x => !x.ok && !x.changed));
  check('G1 without 0042 Everyday is publicly open and empty, but every invitation and placement action is refused and nothing is written',
    v.everyday_installed === false && add.s === 503 && put.s === 503 && bulkRefused && inv.s === 503
    && (await db.prepare("SELECT COUNT(*) n FROM gallery_memberships WHERE gallery_id = 'everyday'").first()).n === 0
    && (await db.prepare("SELECT COUNT(*) n FROM artists WHERE email = 'gus-early@example.test'").first()).n === 0 && (await ev()).status === 'open', JSON.stringify([add.s, put.s, bulk.s, bulk.j, inv.s]));
  check('G2 without 0042 artists are not offered Everyday at all', !('everyday' in (art.status || {})) && cv.ready === false, JSON.stringify([art.status, cv]));
}
const before42 = await records();
await runSql(db, 'migrations/0042_artist_agreement_r3.sql');
check('G3 migration 0042 changes no agreement, acceptance, version or terms record (it only adds the R3 text)',
  JSON.stringify(JSON.parse(await records()).map((t, i) => i === 4 ? t.filter(r => r.doc_id !== AG.GAA_R3) : t)) === before42);
const three0 = await three();

/* ---- A · always open ---- */
let v = (await call('GET', '/api/admin/galleries', FOUNDER)).j;
const evg = v.galleries.find(x => x.gallery_id === 'everyday');
check('A1 with 0041 and 0042 Everyday is available, open from the start, with no founder act', v.everyday_installed === true && evg.status === 'open' && evg.always_open === true, JSON.stringify([v.everyday_installed, evg]));
const st1 = await call('POST', '/api/admin/galleries/everyday/status', FOUNDER, { status: 'in_preparation' });
const st2 = await call('POST', '/api/admin/galleries/everyday/status', FOUNDER, { status: 'paused' });
check('A2 it can never be put in preparation or paused (409), like Contemporary', st1.s === 409 && st2.s === 409 && /always open/.test(st1.j.error));
const tg = await call('PUT', '/api/admin/galleries/everyday/targets', FOUNDER, { target_artists: 10, target_works: 40 });
check('A3 readiness figures are advisory only: recording them keeps Everyday open', tg.s === 200 && tg.j.gallery.status === 'open'
  && (await db.prepare("SELECT status FROM gallery_settings WHERE gallery_id = 'everyday'").first()).status === 'open');

/* ---- Z · zero artists: honest, and never a task ---- */
const cx = (await call('GET', '/api/admin/curation', FOUNDER)).j.galleries.find(x => x.gallery_id === 'everyday');
check('Z1 empty Everyday: Curate shows "empty" (not Publishing or failed), no notices, no unpublished changes', cx.publication.state === 'empty' && cx.notices.length === 0 && cx.unpublished_changes === false);
check('Z2 opening Curate for an empty Everyday requests no automatic publication retry', (await db.prepare("SELECT COUNT(*) n FROM audit WHERE action = 'gallery_publish_requested'").first()).n === 0);
const rep = await call('POST', '/api/pipeline/gallery-order/result', null, { status: 'published', detail: 'commit test', live: { contemporary: null, spaces: null, being: null, everyday: null } }, PIPE);
check('Z3 the website may report an empty Everyday page; accepted, no failure', rep.s === 200 && (await call('GET', '/api/admin/curation', FOUNDER)).j.galleries.find(x => x.gallery_id === 'everyday').publication.state === 'empty');

/* ---- C · a Founding Artist: the Everyday Placement Consent ---- */
const recs0 = await records(), ada0 = JSON.stringify(await db.prepare('SELECT * FROM artists WHERE id = ?').bind('aada').first());
let r = await call('PUT', '/api/admin/artists/aada/galleries', FOUNDER, { galleries: { everyday: true } });
check('C1 the founder ticks Everyday for a Founding Artist: a PENDING invitation, not live, not published', r.s === 200
  && await state('aada', 'everyday') === 'founder_approved' && !(await ev()).artists.includes('ada-test'), JSON.stringify([r.s, r.j]));
check('C2 recorded as an invitation because the Everyday acceptance is outstanding', (await audits('aada')).some(a => /invite/.test(a.action) && /everyday_acceptance_outstanding/.test(a.detail || '')), JSON.stringify(await audits('aada')));
r = await call('POST', '/api/galleries/everyday/accept', 'ada@example.test');
check('C3 an ordinary membership acceptance alone is refused (409): it is never enough for Everyday', r.s === 409 && await state('aada', 'everyday') === 'founder_approved', JSON.stringify([r.s, r.j.error]));
let cv = (await call('GET', '/api/everyday/consent', 'ada@example.test')).j;
const doc = await call('GET', `/agreements/${AG.EVC}.html`, 'ada@example.test'), pdf = await call('GET', `/agreements/${AG.EVC}.pdf`, 'ada@example.test');
check('C4 the artist is shown the exact identified text: PA-EVC-2026-12, its statement and fingerprints (served HTML and PDF match)',
  cv.ready && cv.document === AG.EVC && cv.kind === 'consent' && cv.statement === AG.EVERYDAY_STATEMENT[AG.EVC] && cv.html_sha256 === FP[AG.EVC].html_sha256
  && doc.s === 200 && sha(doc.buf) === FP[AG.EVC].html_sha256 && pdf.s === 200 && sha(pdf.buf) === FP[AG.EVC].pdf_sha256, JSON.stringify([cv, doc.s, pdf.s]).slice(0, 400));
const bad1 = await acceptEveryday('ada@example.test', { tamper: true }), bad2 = await acceptEveryday('ada@example.test', { statement: 'I agree to whatever this says, thank you.' });
const bad3 = await acceptEveryday('ada@example.test', { document: AG.EVV });
check('C5 an acceptance of a different text, fingerprint or statement is refused and records nothing', bad1.s === 409 && bad2.s === 409 && bad3.s >= 400 && (await consents('aada')).length === 0, JSON.stringify([bad1.s, bad2.s, bad3.s]));
r = await acceptEveryday('ada@example.test', { legal_name: 'Ada Example Test' });
const c1 = (await consents('aada'))[0] || {};
check('C6 the acceptance is stored with document identifier, HTML and PDF fingerprints, statement, artist, account, names and time',
  r.s === 200 && c1.action === 'accepted' && c1.doc_id === AG.EVC && c1.doc_sha256 === FP[AG.EVC].html_sha256 && c1.pdf_sha256 === FP[AG.EVC].pdf_sha256
  && c1.statement === AG.EVERYDAY_STATEMENT[AG.EVC] && c1.account_email === 'ada@example.test' && c1.display_name === 'ada Test' && c1.legal_name === 'Ada Example Test'
  && c1.method === 'studio_checkbox' && /^\d{4}-\d\d-\d\dT/.test(c1.recorded_at), JSON.stringify([r.s, r.j, c1]));
check('C7 only then the invitation becomes live and Everyday shows the artist (one artist)', await state('aada', 'everyday') === 'live' && JSON.stringify((await ev()).artists) === '["ada-test"]');
check('C8 nothing else about the Founding Artist changed: agreement, acceptances, version, terms, Founding status and number',
  (await records()) === recs0 && JSON.stringify(await db.prepare('SELECT * FROM artists WHERE id = ?').bind('aada').first()) === ada0);
check('C9 the database refuses: changing or deleting an acceptance; the Variation for a non-R2 artist; a wrong fingerprint',
  await refused('UPDATE everyday_consents SET statement = ? WHERE id = ?', 'x'.repeat(30), c1.id)
  && await refused('DELETE FROM everyday_consents WHERE id = ?', c1.id)
  && await refused(INS, 'x1', 'abeau', AG.EVV, FP[AG.EVV].html_sha256, FP[AG.EVV].pdf_sha256, AG.EVERYDAY_STATEMENT[AG.EVV])
  && await refused(INS, 'x2', 'abeau', AG.EVC, 'f'.repeat(64), FP[AG.EVC].pdf_sha256, AG.EVERYDAY_STATEMENT[AG.EVC]));

/* ---- V · an R2 Gallery Artist: the Everyday Variation ---- */
const r2recs = await records();
r = await call('POST', '/api/admin/galleries/everyday/members', FOUNDER, { artist_id: R2ID });
cv = (await call('GET', '/api/everyday/consent', 'rhea@example.test')).j;
check('V1 an R2 artist is invited (pending) and shown the Everyday Variation PA-EVV-2026-12, not the placement consent',
  r.s === 200 && await state(R2ID, 'everyday') === 'founder_approved' && cv.document === AG.EVV && cv.kind === 'variation' && cv.statement === AG.EVERYDAY_STATEMENT[AG.EVV], JSON.stringify([r.s, r.j, cv]).slice(0, 400));
const wrong = await acceptEveryday('rhea@example.test', { document: AG.EVC });
check('V2 the R2 artist cannot accept the placement consent in its place (refused; the database refuses it too)', wrong.s >= 400
  && await refused(INS, 'x3', R2ID, AG.EVC, FP[AG.EVC].html_sha256, FP[AG.EVC].pdf_sha256, AG.EVERYDAY_STATEMENT[AG.EVC]), wrong.s);
r = await acceptEveryday('rhea@example.test');
const agR = (await call('GET', '/api/agreement', 'rhea@example.test')).j;
check('V3 accepting the Variation makes the membership live; the artist stays on R2 (required documents and version unchanged)',
  r.s === 200 && await state(R2ID, 'everyday') === 'live' && (await consents(R2ID))[0].doc_id === AG.EVV
  && JSON.stringify(agR.required) === JSON.stringify([AG.GAA_R2, AG.GPIL_R2]) && (await records()) === r2recs, JSON.stringify([r.s, r.j, agR.required]));

/* ---- Q · a request to join needs the acceptance first; leaving withdraws it ---- */
r = await call('POST', '/api/galleries/everyday/request', 'cass@example.test');
check('Q1 asking to join without the Everyday acceptance is refused (409)', r.s === 409 && await state('acass', 'everyday') === 'none', r.s);
r = await acceptEveryday('cass@example.test', { then: 'request' });
check('Q2 accepting with "ask to join" records the acceptance and the request (waiting for the founder, not live)', r.s === 200 && await state('acass', 'everyday') === 'artist_accepted' && (await consents('acass')).length === 1, JSON.stringify([r.s, r.j, await state('acass', 'everyday')]));
r = await call('POST', '/api/admin/galleries/everyday/members/acass/approve', FOUNDER);
check('Q3 the founder places them: live', r.s === 200 && await state('acass', 'everyday') === 'live', JSON.stringify([r.s, r.j]));
await db.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, artist_accepted_at, updated_at) VALUES ('abeau','everyday','artist_accepted','artist_request','beau@example.test',?,?,?)`)
  .bind(R2_AT, R2_AT, R2_AT).run();
r = await call('POST', '/api/admin/galleries/everyday/members/abeau/approve', FOUNDER);
check('Q4 a request recorded without an acceptance can never be approved into a live membership (409)', r.s === 409 && await state('abeau', 'everyday') === 'artist_accepted', JSON.stringify([r.s, r.j]));
await db.prepare("DELETE FROM gallery_memberships WHERE artist_id = 'abeau' AND gallery_id = 'everyday'").run();
r = await call('POST', '/api/galleries/everyday/withdraw', 'cass@example.test');
const cc = await consents('acass');
check('Q5 leaving Everyday records a withdrawal (the acceptance stays on record); a return needs a new acceptance',
  r.s === 200 && cc.length === 2 && cc[1].action === 'withdrawn' && cc[1].method === 'studio_leave' && cc[0].action === 'accepted'
  && (await call('POST', '/api/galleries/everyday/request', 'cass@example.test')).s === 409, JSON.stringify([r.s, cc.map(x => x.action)]));
await db.prepare(`UPDATE gallery_memberships SET state='live', artist_accepted_at=?, founder_approved_at=?, founder_approved_by='x', closed_at=NULL, closed_by=NULL WHERE artist_id='acass' AND gallery_id='everyday'`).bind(R2_AT, R2_AT).run();
check('Q6 defence in depth: even a live row forced into the database is never shown or published without a current acceptance', !(await ev()).artists.includes('cass-test'));
await db.prepare(`UPDATE gallery_memberships SET state='withdrawn', closed_at=?, closed_by='cass@example.test' WHERE artist_id='acass' AND gallery_id='everyday'`).bind(R2_AT).run();

/* ---- M · a move into Everyday never leaves an artist in neither gallery ---- */
r = await call('POST', '/api/admin/artists/abeau/galleries/move', FOUNDER, { from: 'spaces', to: 'everyday' });
check('M1 moving an artist Spaces → Everyday without an acceptance: a pending invitation; still live in Spaces',
  r.s === 200 && await state('abeau', 'everyday') === 'founder_approved' && await state('abeau', 'spaces') === 'live', JSON.stringify([r.s, r.j.error]));
r = await acceptEveryday('beau@example.test');
check('M2 once they accept the Everyday text, they are in Everyday and leave Spaces (move completed)', r.s === 200 && await state('abeau', 'everyday') === 'live' && await state('abeau', 'spaces') === 'withdrawn',
  JSON.stringify([r.s, r.j, await state('abeau', 'everyday'), await state('abeau', 'spaces')]));

/* ---- N · new Gallery Artists under R3 ---- */
const n1 = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Nell Three', email: 'nell@example.test', programme: 'gallery_artist', galleries: ['everyday'] });
const N1 = n1.j.id, ver = await db.prepare('SELECT agreement_version, licence_version FROM artist_agreement_versions WHERE artist_id = ?').bind(N1).first();
check('N1 after 0042 a new Gallery Artist is fixed on R3; Everyday chosen at invitation is PENDING (they have accepted nothing yet)',
  n1.s === 200 && ver && ver.agreement_version === AG.GAA_R3 && ver.licence_version === AG.GPIL_R2 && await state(N1, 'everyday') === 'founder_approved', JSON.stringify([n1.s, n1.j, ver, await state(N1, 'everyday')]));
cv = (await call('GET', '/api/everyday/consent', 'nell@example.test')).j;
r = await acceptEveryday('nell@example.test', { document: AG.EVC });
check('N2 an R3 artist is pointed to their Agreement (which names Everyday); no separate Everyday text is accepted', cv.kind === 'agreement' && cv.document === AG.GAA_R3 && r.s >= 400 && (await consents(N1)).length === 0, JSON.stringify([cv, r.s]));
const accR3 = await acceptAgreement(S.mf, S.url, 'nell@example.test');
check('N3 accepting R3 in the ordinary agreement flow is the Everyday acceptance: the pending invitation becomes live',
  accR3.s === 200 && Object.keys(accR3.documents).includes(AG.GAA_R3) && await state(N1, 'everyday') === 'live', JSON.stringify([accR3.s, accR3.j, await state(N1, 'everyday')]));
const agN = (await call('GET', '/api/agreement', 'nell@example.test')).j;
check('N4 R3 is used for new Gallery Artists only: the R2 artist is still asked for R2, the Founding Artist for the Founding Agreement',
  JSON.stringify(agN.required) === JSON.stringify([AG.GAA_R3, AG.GPIL_R2]) && JSON.stringify((await call('GET', '/api/agreement', 'rhea@example.test')).j.required) === JSON.stringify([AG.GAA_R2, AG.GPIL_R2])
  && !(await call('GET', '/api/agreement', 'ada@example.test')).j.required.includes(AG.GAA_R3), JSON.stringify([agN.required]));
check('N5 the version lock still refuses moving an existing artist onto R3', await refused("UPDATE artist_agreement_versions SET agreement_version = ? WHERE artist_id = ?", AG.GAA_R3, R2ID)
  && await refused("INSERT INTO artist_agreement_versions (artist_id, agreement_version, licence_version, assigned_by, assigned_at) VALUES ('aada', ?, ?, 'x', '2026-12-15T00:00:00.000Z')", AG.GAA_R3, AG.GPIL_R2));
const dl = await Promise.all([[AG.GAA_R3, 'nell'], [AG.EVV, 'rhea']].flatMap(([id, who]) => [call('GET', `/agreements/${id}.html`, who + '@example.test'), call('GET', `/agreements/${id}.pdf`, who + '@example.test')]));
check('N6 every Everyday text downloads with exactly its issued fingerprints', dl.every(x => x.s === 200) && sha(dl[0].buf) === FP[AG.GAA_R3].html_sha256 && sha(dl[1].buf) === FP[AG.GAA_R3].pdf_sha256
  && sha(dl[2].buf) === FP[AG.EVV].html_sha256 && sha(dl[3].buf) === FP[AG.EVV].pdf_sha256, dl.map(x => x.s).join());

/* ---- S · several artists: order, exclusion, Artists in Focus, bulk ---- */
await publishInvited(N1, 'nell-three');
const several = (await ev()).artists.slice().sort().join();
check('S1 several artists: Everyday lists every live, accepted, published member (and only them)', several === 'ada-test,beau-test,nell-three,rhea-two', several);
r = await call('POST', '/api/admin/galleries/everyday/artworks/waada2/withdraw', FOUNDER);
check('S2 a work can be excluded from Everyday only (it stays in Contemporary)', r.s === 200 && (await ev()).works.filter(w => w.artist === 'ada-test').length === 1
  && (await pipeline()).galleries.find(x => x.gallery === 'contemporary').works.filter(w => w.artist === 'ada-test').length === 2, JSON.stringify([r.s, r.j]));
r = await call('PUT', '/api/admin/curation/everyday', FOUNDER, { items: [{ artist_id: N1, artwork_id: `w${N1}2` }, { artist_id: R2ID, artwork_id: null }, { artist_id: 'aada', artwork_id: null }, { artist_id: 'abeau', artwork_id: null }] });
const pub = await call('POST', '/api/admin/curation/everyday/publish', FOUNDER);
check('S3 the founder orders Everyday in Curate and publishes it', r.s === 200 && pub.s === 200, JSON.stringify([r.s, r.j.error, pub.s, pub.j.error]));
r = await call('PUT', '/api/admin/galleries/everyday/features', FOUNDER, { items: [{ artist_id: 'abeau', artwork_id: 'wabeau2' }] });
check('S4 Everyday has its own Artists in Focus selection', r.s === 200, JSON.stringify([r.s, r.j]));
await seedPublished(db, { id: 'adot', slug: 'dot-test', email: 'dot@example.test', name: 'Dot Test', works: 1 });
const n2 = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Owen Three', email: 'owen@example.test', programme: 'gallery_artist' });
await acceptAgreement(S.mf, S.url, 'owen@example.test');
r = await call('POST', '/api/admin/galleries/everyday/placement', FOUNDER, { artist_ids: ['adot', n2.j.id], place: true });
check('S5 bulk placement: an R3 artist who has accepted R3 is placed; an artist without an Everyday acceptance becomes a pending invitation',
  r.s === 200 && await state('adot', 'everyday') === 'founder_approved' && await state(n2.j.id, 'everyday') === 'live', JSON.stringify([r.j, await state('adot', 'everyday'), await state(n2.j.id, 'everyday')]));
v = (await call('GET', '/api/admin/galleries', FOUNDER)).j;
const evA = id => (v.everyday_acceptance || []).find(x => x.artist_id === id) || {};
check('S6 the founder sees each Everyday artist\'s required text and acceptance (identifiers and times only)',
  evA('adot').required === AG.EVC && !evA('adot').accepted_doc && evA(R2ID).accepted_doc === AG.EVV && evA(N1).accepted_doc === AG.GAA_R3 && !JSON.stringify(v.everyday_acceptance).includes('@'), JSON.stringify(v.everyday_acceptance));
r = await call('PUT', '/api/admin/artists/aada/galleries', FOUNDER, { galleries: { everyday: false } });
check('S7 the founder can remove an artist from Everyday; their other galleries are untouched', r.s === 200 && await state('aada', 'everyday') === 'withdrawn' && !(await ev()).artists.includes('ada-test')
  && (await pipeline()).galleries.find(x => x.gallery === 'contemporary').artists.includes('ada-test'));
check('S8 Everyday never touches a historical record: agreement and acceptance tables still hold only what the artists themselves accepted',
  (await db.prepare('SELECT COUNT(*) n FROM gallery_agreement_acceptances').first()).n === JSON.parse(await records())[1].length
  && JSON.parse(await records())[1].every(x => [N1, n2.j.id].includes(x.artist_id)));

/* ---- U · the three existing galleries are unchanged (apart from the one deliberate Spaces move) ---- */
const after = JSON.parse(await three()), beforeU = JSON.parse(three0);
const USED = /beau-test|abeau|nell|dot-test|adot|owen|rhea|ada-test|aada/;
const strip = x => JSON.stringify(x.map(([p, c]) => [p.gallery, p.status, p.artists.filter(a => !USED.test(a)), p.works.filter(w => !USED.test(JSON.stringify(w))),
  c.status, ['opening', 'rest', 'held'].map(k => (c[k] || []).filter(o => !USED.test(JSON.stringify(o))))]));
check('U1 Contemporary, Spaces and Being: same status and arrangement for every artist not deliberately used here', strip(after) === strip(beforeU), strip(after).slice(0, 300));
check('U2 Spaces and Being keep their own status controls', (await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'paused' })).s === 200);
check('U3 an unknown gallery is still refused', (await call('POST', '/api/admin/galleries/nature/members', FOUNDER, { artist_id: 'aada' })).s === 404);

await S.mf.dispose();
const pass = results.filter(Boolean).length;
console.log(`\nEVERYDAY · ${results.length} checks, ${pass} passed, ${results.length - pass} failed`);
process.exit(pass === results.length ? 0 : 1);
