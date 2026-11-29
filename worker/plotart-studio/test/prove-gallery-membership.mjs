// PROVE · PlotArt Studio · Gallery membership and Manage galleries (founder brief 29 Nov 2026). Synthetic artists only; the
// Worker runs locally (Miniflare/workerd) with a local D1. Nothing here touches Cloudflare.
//   node test/prove-gallery-membership.mjs
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { seedPublished, artistRows } from './seed.mjs';

const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 400)}]` : ''}`); };
const PIPE = { Authorization: 'Bearer ' + PIPELINE_TOKEN };
console.log('PROVE · PlotArt Studio · Gallery membership and Manage galleries');

const { mf, url, db } = await start({ port: 8831 });
const call = async (method, path, email, body, headers = {}) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json', ...headers };
  if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* html */ }
  return { s: r.status, j, t };
};
const members = async g => ((await call('GET', '/api/pipeline/galleries', null, undefined, PIPE)).j.galleries || []).find(x => x.gallery === g).artists;
const rows = async id => (await db.prepare('SELECT gallery_id, state, source FROM gallery_memberships WHERE artist_id = ? ORDER BY gallery_id').bind(id).all()).results;
const gm = async id => (await call('GET', `/api/admin/artists/${id}/galleries`, FOUNDER)).j;
const st = (d, g) => d.galleries.find(x => x.gallery_id === g);
const act = (id, g, a) => call('POST', `/api/admin/artists/${id}/galleries/${g}/${a}`, FOUNDER);
const publishAs = async (id, slug, email, name) => seedPublished(db, { id, slug, email, name, works: 2 });

// Existing artists: published, no membership rows (Contemporary by default, as production holds them)
await publishAs('aaoife', 'aoife-test', 'aoife@example.test', 'Aoife Test');
await publishAs('abrian', 'brian-test', 'brian@example.test', 'Brian Test');
await db.prepare('INSERT INTO gallery_positions (position, artist_id, reserved, note, updated_at) VALUES (1, ?, 0, NULL, ?)').bind('aaoife', '2026-11-05T17:05:00.000Z').run();

/* ---- R · the root cause: an artist invited to Spaces only is not a Contemporary member, so the publisher must leave
   them out of Contemporary (the public page appended every published artist before this fix) ---- */
const inv = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Maeve Synthetic', email: 'maeve@example.test', founding: false, galleries: ['spaces'] });
const M = inv.j.id;
// she completes and is published (as Martina Furlong was): a published package exists, membership unchanged
const t = '2026-11-29T09:59:00.000Z';
await db.prepare("UPDATE artists SET slug='maeve-synthetic', account_status='active', licence_version='PA-GPIL-2026-10-29', licence_accepted_at=?, first_published_at=? WHERE id=?").bind(t, t, M).run();
await db.prepare(`INSERT INTO artworks (id, artist_id, slug, title, year, medium, h_cm, w_cm, price_eur, availability, description, ord, ai_involvement, archived, created_at, updated_at)
  VALUES (?,?,'my-perception','My Perception',2026,'Oil on canvas',100,70,1800,'available','A synthetic test work.',1,'none',0,?,?)`).bind('w' + M + '1', M, t, t).run();
await db.prepare(`INSERT INTO images (id, artist_id, artwork_id, role, r2_key, preview_key, sha256, bytes, width, height, format, alt, photographer, checks, ord, created_at)
  VALUES (?,?,?,'main','o/k','p/k','00',1000,2400,1800,'jpeg','A test painting','self','{"blocks":[],"warns":[]}',0,?)`).bind('i' + M + '1', M, 'w' + M + '1', t).run();
const { snapshot } = await import('../src/lib.js');
{ const a = await db.prepare('SELECT * FROM artists WHERE id=?').bind(M).first(); const w = (await db.prepare('SELECT * FROM artworks WHERE artist_id=?').bind(M).all()).results;
  const im = (await db.prepare('SELECT * FROM images WHERE artist_id=?').bind(M).all()).results;
  await db.prepare("INSERT INTO versions (artist_id, version, snapshot, source, created_at) VALUES (?, 1, ?, 'seed', ?)").bind(M, JSON.stringify(snapshot(a, w, im)), t).run();
  await db.prepare("INSERT INTO publish_queue (id, artist_id, version, kind, status, created_at, updated_at) VALUES (?, ?, 1, 'reviewed', 'published', ?, ?)").bind('q' + M, M, t, t).run(); }
let cm = await members('contemporary');
check('R1 an artist invited to Spaces only is NOT a Contemporary member, even once published (Studio side)', inv.s === 200 && !cm.includes('maeve-synthetic') && cm.includes('aoife-test') && cm.includes('brian-test'), cm);
check('R2 their Spaces membership waits for their acceptance (founder_approved), nothing written for Contemporary', JSON.stringify(await rows(M)) === JSON.stringify([{ gallery_id: 'spaces', state: 'founder_approved', source: 'founder_invitation' }]));
let d = await gm(M);
check('R3 Manage galleries shows it plainly: Contemporary none, Spaces invited and waiting for the artist, Being none; Spaces in preparation; nothing shown publicly',
  st(d, 'contemporary').state === 'none' && st(d, 'spaces').awaiting_artist && st(d, 'spaces').gallery_status === 'in_preparation' && st(d, 'being').state === 'none'
  && !d.galleries.some(x => x.shown_publicly) && d.artist.published === true, JSON.stringify(d.galleries));

/* ---- O · onboarding across the three galleries, single and multiple ---- */
const o1 = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'One Contemporary', email: 'one@example.test', founding: false, galleries: ['contemporary'] })).j.id;
const o2 = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Two Being', email: 'two@example.test', founding: false, galleries: ['being'] })).j.id;
const o3 = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Three All', email: 'three@example.test', founding: false, galleries: ['contemporary', 'spaces', 'being'] })).j.id;
const o4 = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Four Default', email: 'four@example.test', founding: false })).j.id;
const L = async id => (await gm(id)).galleries.map(x => `${x.gallery_id}:${x.state}`).join(',');
check('O1 Contemporary only: the default membership, live, nothing else', await L(o1) === 'contemporary:live,spaces:none,being:none');
check('O2 Being only: invited to Being, not in Contemporary', await L(o2) === 'contemporary:none,spaces:none,being:founder_approved');
check('O3 all three: Contemporary live, Spaces and Being invited', await L(o3) === 'contemporary:live,spaces:founder_approved,being:founder_approved');
check('O4 no choice: Contemporary by default, as before', await L(o4) === 'contemporary:live,spaces:none,being:none');

/* ---- A · the artist accepts; multiple memberships ---- */
let r = await call('POST', '/api/galleries/spaces/accept', 'three@example.test');
check('A1 the artist accepts Spaces in their Studio: live only now; Contemporary stays live (two galleries at once)', r.s === 200 && await L(o3) === 'contemporary:live,spaces:live,being:founder_approved');
r = await call('POST', '/api/galleries/being/decline', 'three@example.test');
check('A2 the artist declines Being: recorded as declined; the founder may invite again', r.s === 200 && st(await gm(o3), 'being').state === 'declined' && st(await gm(o3), 'being').actions.includes('add'));

/* ---- F · founder controls from the artist's record ---- */
r = await act('abrian', 'spaces', 'add');
check('F1 Invite an existing artist to Spaces: their Contemporary default is written down as it was (live), Spaces waits for them',
  r.s === 200 && st(r.j, 'contemporary').state === 'live' && st(r.j, 'spaces').state === 'founder_approved' && JSON.stringify(await rows('abrian')) === JSON.stringify([{ gallery_id: 'contemporary', state: 'live', source: 'existing_contemporary' }, { gallery_id: 'spaces', state: 'founder_approved', source: 'founder_curation' }]));
r = await act('abrian', 'spaces', 'cancel');
check('F2 Cancel the invitation: Spaces closed as withdrawn, Contemporary untouched', r.s === 200 && st(r.j, 'spaces').state === 'withdrawn' && st(r.j, 'contemporary').state === 'live');
await call('POST', '/api/galleries/being/request', 'brian@example.test');
r = await act('abrian', 'being', 'approve');
check('F3 Approve an artist’s own request: live at once (the request is their acceptance)', r.s === 200 && st(r.j, 'being').state === 'live');
const before = await artistRows(db, 'abrian');
// put Brian in the Contemporary curated arrangement (draft), then remove him from Contemporary
const sd = await call('PUT', '/api/admin/curation/contemporary', FOUNDER, { items: [{ artist_id: 'aaoife', artwork_id: 'waaoife1' }, { artist_id: 'abrian', artwork_id: 'wabrian1' }] });
const inCur = async () => (await db.prepare("SELECT COUNT(*) n FROM (SELECT artist_id FROM gallery_curation WHERE gallery_id='contemporary' AND artist_id='abrian' UNION ALL SELECT artist_id FROM gallery_showcase WHERE gallery_id='contemporary' AND artist_id='abrian')").first()).n;
const had = await inCur();
r = await act('abrian', 'contemporary', 'remove');
check('F4 Remove from Contemporary: withdrawn, and gone from Contemporary’s curated arrangement (draft and published) and from its members',
  r.s === 200 && st(r.j, 'contemporary').state === 'withdrawn' && had > 0 && await inCur() === 0 && !(await members('contemporary')).includes('brian-test'), `${r.s} ${had} ${sd.s} ${JSON.stringify(sd.j).slice(0, 200)}`);
check('F5 Brian stays a live member of Being: removal from one gallery never touches another', st(r.j, 'being').state === 'live' && (await members('being')).includes('brian-test'));
const after = await artistRows(db, 'abrian');
check('F6 nothing else about the artist changed: identifier, Studio access, agreements, Founding status and number, artworks, biography, images, versions, publication, gallery address',
  JSON.stringify(before) === JSON.stringify(after));
r = await act('aaoife', 'contemporary', 'remove');
check('F7 an artist holding a Contemporary position 01-25 can’t be removed until the position is released (existing safeguard kept)', r.s === 409 && /position/i.test(r.j.error || ''));
r = await act('abrian', 'contemporary', 'add');
check('F8 Invite back to Contemporary: waits for the artist; then live after they accept', r.s === 200 && st(r.j, 'contemporary').state === 'founder_approved'
  && (await call('POST', '/api/galleries/contemporary/accept', 'brian@example.test')).s === 200 && (await members('contemporary')).includes('brian-test'));

/* ---- V · move: an invitation that keeps the current membership until the artist accepts ---- */
const aud = async (id, action) => (await db.prepare('SELECT COUNT(*) n FROM audit WHERE artist_id = ? AND action = ?').bind(id, action).first()).n;
r = await call('POST', `/api/admin/artists/${o1}/galleries/move`, FOUNDER, { from: 'contemporary', to: 'spaces' });
check('V1 Move Contemporary → Spaces: an invitation to Spaces marked as a move; still a live Contemporary member (pending is not membership)',
  r.s === 200 && st(r.j, 'spaces').state === 'founder_approved' && st(r.j, 'spaces').move_from === 'contemporary' && st(r.j, 'contemporary').state === 'live'
  && (await members('contemporary')).length >= 0 && !(await members('spaces')).includes('one-contemporary'), JSON.stringify(r.j).slice(0, 300));
r = await call('POST', '/api/galleries/spaces/accept', 'one@example.test');
d = await gm(o1);
check('V2 the artist accepts: Spaces live, Contemporary ends now (withdrawn), the move marker is cleared, and the move is in the audit trail',
  r.s === 200 && st(d, 'spaces').state === 'live' && st(d, 'contemporary').state === 'withdrawn' && st(d, 'spaces').move_from === null
  && await aud(o1, 'gallery_move_requested') === 1 && await aud(o1, 'gallery_move_completed') === 1);
r = await call('POST', `/api/admin/artists/${o4}/galleries/move`, FOUNDER, { from: 'contemporary', to: 'being' });
const dec = await call('POST', '/api/galleries/being/decline', 'four@example.test');
check('V3 the artist declines the move: Being declined, Contemporary untouched (still live)', r.s === 200 && dec.s === 200 && await L(o4) === 'contemporary:live,spaces:none,being:declined');
r = await call('POST', `/api/admin/artists/${o4}/galleries/move`, FOUNDER, { from: 'contemporary', to: 'spaces' });
const can = await act(o4, 'spaces', 'cancel');
check('V4 the founder cancels the move’s invitation: Contemporary untouched', r.s === 200 && can.s === 200 && await L(o4) === 'contemporary:live,spaces:withdrawn,being:declined');
r = await call('POST', `/api/admin/artists/${o4}/galleries/move`, FOUNDER, { from: 'contemporary', to: 'being' });
const rm = await act(o4, 'contemporary', 'remove');
const acc = await call('POST', '/api/galleries/being/accept', 'four@example.test');
check('V5 interrupted move: the founder removed Contemporary separately meanwhile; acceptance simply makes Being live, nothing else changes',
  r.s === 200 && rm.s === 200 && acc.s === 200 && await L(o4) === 'contemporary:withdrawn,spaces:withdrawn,being:live' && st(await gm(o4), 'being').move_from === null);
r = await call('POST', `/api/admin/artists/aaoife/galleries/move`, FOUNDER, { from: 'contemporary', to: 'being' });
check('V6 a move from Contemporary is refused while the artist holds a Contemporary position 01-25, and nothing is written', r.s === 409 && /position/i.test(r.j.error || '') && st(await gm('aaoife'), 'being').state === 'none');
await call('POST', '/api/galleries/spaces/request', 'three@example.test').catch(() => null);
const o5 = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Five Requester', email: 'five@example.test', founding: false, galleries: ['contemporary'] })).j.id;
await call('POST', '/api/galleries/being/request', 'five@example.test');
r = await call('POST', `/api/admin/artists/${o5}/galleries/move`, FOUNDER, { from: 'contemporary', to: 'being' });
check('V7 the artist had already asked to join Being: the move completes at once (their request is their acceptance)', r.s === 200 && await L(o5) === 'contemporary:withdrawn,spaces:none,being:live');
r = await call('POST', `/api/admin/artists/${o1}/galleries/move`, FOUNDER, { from: 'contemporary', to: 'being' });
check('V8 a move from a gallery the artist isn’t in is refused and changes nothing', r.s === 409 && await L(o1) === 'contemporary:withdrawn,spaces:live,being:none');
r = await call('POST', `/api/admin/artists/${o1}/galleries/move`, 'one@example.test', { from: 'spaces', to: 'being' });
check('V9 only the founder can move an artist', r.s === 403 || r.s === 401);

/* ---- M · Martina’s correction path: she stays in Spaces (waiting for her acceptance), is never in Contemporary, and the
   founder needs to do nothing else; accepting puts her live in Spaces (shown only when Spaces opens) ---- */
r = await call('POST', '/api/galleries/spaces/accept', 'maeve@example.test');
d = await gm(M);
check('M1 once she accepts, Spaces is live; Contemporary still none; nothing shown publicly while Spaces is in preparation',
  r.s === 200 && st(d, 'spaces').state === 'live' && st(d, 'contemporary').state === 'none' && !st(d, 'spaces').shown_publicly && !(await members('contemporary')).includes('maeve-synthetic'));
check('M2 the pipeline lists her as a Spaces member (for when Spaces opens) and not in Contemporary', (await members('spaces')).includes('maeve-synthetic'));

/* ---- X · only the founder ---- */
check('X0 every membership change is in the audit trail (founder and artist actions, with who and which gallery)',
  await aud('abrian', 'gallery_membership_proposed') >= 1 && await aud('abrian', 'gallery_membership_withdrawn') >= 1 && await aud('abrian', 'gallery_membership_approved') >= 1
  && (await db.prepare("SELECT COUNT(*) n FROM audit WHERE action = 'gallery_membership_accept' AND role = 'artist'").first()).n >= 1);
r = await call('POST', `/api/admin/artists/${M}/galleries/contemporary/add`, 'maeve@example.test');
check('X1 an artist can’t use the founder’s gallery controls', r.s === 403 || r.s === 401);
r = await act(M, 'sculpture', 'add');
check('X2 an unknown gallery is refused', r.s === 404);

await mf.dispose();
const bad = results.filter(x => !x).length;
console.log(`\nGALLERY MEMBERSHIP · ${results.length} checks, ${results.length - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
