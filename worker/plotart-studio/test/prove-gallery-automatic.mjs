// PROVE · PlotArt Studio · automatic gallery availability and representative artworks (founder operating model, 29 Nov 2026).
// Membership makes a member's published works available in Spaces / Being automatically; a gallery never arranged opens
// with a default arrangement (first three members with an available work, each with their first available work); the
// founder can override the artwork, exclude a work and put it back; Publish needs no other step; targets are advisory.
// Synthetic artists only; local Miniflare.   node test/prove-gallery-automatic.mjs
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { seedPublished } from './seed.mjs';

const results = []; const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 500)}]` : ''}`); };
console.log('PROVE · PlotArt Studio · automatic gallery availability (29 Nov 2026)');
const TEST = 'atestacct';
const { mf, url, db } = await start({ port: 8893, env: { TEST_ARTIST_IDS: TEST } });
const call = async (method, path, email, body, headers = {}) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json', ...headers }; if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* */ } return { s: r.status, j, t };
};
const PIPE = { Authorization: 'Bearer ' + PIPELINE_TOKEN };
for (const [i, n] of ['dan', 'lou', 'mar', 'ste', 'zed'].entries()) await seedPublished(db, { id: 'a' + n, slug: n + '-test', email: n + '@example.test', name: n[0].toUpperCase() + n.slice(1) + ' Test', works: 3, number: i + 1 });
await seedPublished(db, { id: TEST, slug: 'test-account', email: 'test@example.test', name: 'Test Account', works: 2 });
// availability as published (the artist's latest published version), as production reads it
const setAvail = async (artist, work, av) => { const r = await db.prepare('SELECT snapshot FROM versions WHERE artist_id = ? AND version = 1').bind(artist).first();
  const sn = JSON.parse(r.snapshot); sn.works.find(w => w.id === work).availability = av;
  await db.prepare('UPDATE versions SET snapshot = ? WHERE artist_id = ? AND version = 1').bind(JSON.stringify(sn), artist).run(); };
await setAvail('adan', 'wadan1', 'sold');     // Dan's first work is sold
const keepOther = async () => JSON.stringify(await Promise.all(['artists', 'versions', 'artworks', 'images', 'gallery_positions', 'homepage_features', 'agreement_acceptances']
  .map(async t => (await db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all()).results)));
const k0 = await keepOther();
const adm = async () => (await call('GET', '/api/admin/galleries', FOUNDER)).j;
const cur = async () => (await call('GET', '/api/admin/curation', FOUNDER)).j.galleries.find(x => x.gallery_id === 'spaces');
const pipe = async () => (await call('GET', '/api/pipeline/gallery-curation', null, undefined, PIPE)).j.galleries.find(x => x.gallery === 'spaces');
const sp = v => v.galleries.find(x => x.gallery_id === 'spaces');
const before = await db.prepare('SELECT COUNT(*) n FROM audit').first();

// 1 · membership makes published works available automatically (no individual placement, no artist step, no email)
for (const a of ['adan', 'alou', 'amar', 'aste']) await call('POST', '/api/admin/galleries/spaces/members', FOUNDER, { artist_id: a });
let v = await adm();
check('A1 four artists added to Spaces: each is a live member at once, and every one of their published works is available (12 works), with no placement written',
  sp(v).live_artists === 4 && sp(v).live_works === 12 && !(await db.prepare("SELECT 1 FROM artwork_placements WHERE gallery_id = 'spaces'").first()), JSON.stringify([sp(v).live_artists, sp(v).live_works]));
check('A2 nothing is sent to the artists (no email, no acceptance requested)', !(await db.prepare("SELECT 1 FROM gallery_memberships WHERE gallery_id='spaces' AND state <> 'live'").first()));
let c = await cur();
check('A3 Curate shows every member with their available works (sold works are not offered as representative)',
  c.artists.length === 4 && c.artists.every(a => a.works.length === 3) && c.artists.find(a => a.artist_id === 'adan').works.filter(w => w.eligible).length === 2, JSON.stringify(c.artists.map(a => [a.artist_id, a.works.length])));

// 2 · a never-arranged gallery has a default arrangement: opening row of three with their first available work
const fmt = list => list.map(r => `${r.artist_id.slice(1)}${r.opening ? '*' : ''}${r.shown ? '=' + r.shown.artwork_id : ''}`).join(',');
check('B1 the default draft: the first three members open the gallery, each with their first AVAILABLE work (Dan\'s sold work skipped); everyone else follows with an automatic artwork',
  fmt(c.draft) === 'dan*=wadan2,lou*=walou1,mar*=wamar1,ste=waste1' && c.draft.every(r => r.automatic_arrangement) && c.unpublished_changes === true, fmt(c.draft));

// 3 · Publish with no other step (gallery open; targets advisory)
await call('PUT', '/api/admin/galleries/spaces/targets', FOUNDER, { target_artists: 6, target_works: 30 });
const op = await call('POST', '/api/admin/galleries/spaces/status', FOUNDER, { status: 'open', confirm: 'OPEN SPACES' });
check('C1 Spaces opens below its (advisory) targets on the founder\'s typed confirmation alone', op.s === 200 && op.j.gallery.status === 'open', op.t);
const pub = await call('POST', '/api/admin/curation/spaces/publish', FOUNDER);
let p = await pipe();
check('C2 Publish works straight away (the default is saved as the draft first): the pipeline sends the opening row and the rest, each with a concrete work',
  pub.s === 200 && JSON.stringify(p.opening) === JSON.stringify([{ position: 1, artist: 'dan-test', work: 'wadan2' }, { position: 2, artist: 'lou-test', work: 'walou1' }, { position: 3, artist: 'mar-test', work: 'wamar1' }])
  && JSON.stringify(p.rest) === JSON.stringify([{ artist: 'ste-test', work: 'waste1' }]), pub.t.slice(0, 300) + ' ' + JSON.stringify(p));

// 4 · manual override of the representative artwork
c = await cur();
const items = [{ artist_id: 'amar', artwork_id: 'wamar3' }, { artist_id: 'adan', artwork_id: 'wadan2' }, { artist_id: 'alou', artwork_id: null }, { artist_id: 'aste', artwork_id: 'waste2' }];
let r = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items });
c = await cur();
check('D1 the founder reorders and overrides: Mar opens with her third work, Lou (no artwork chosen) keeps her first available, Ste is represented by his second',
  r.s === 200 && fmt(c.draft) === 'mar*=wamar3,dan*=wadan2,lou*=walou1,ste=waste2' && !c.draft.some(x => x.automatic_arrangement), fmt(c.draft));
await call('POST', '/api/admin/curation/spaces/publish', FOUNDER);
p = await pipe();
check('D2 publishing the override changes the public arrangement exactly', p.opening.map(o => o.work).join() === 'wamar3,wadan2,walou1' && p.rest[0].work === 'waste2', JSON.stringify(p));

// 5 · optional exclusion and inclusion
r = await call('POST', '/api/admin/galleries/spaces/artworks/waste1/withdraw', FOUNDER);
v = await adm();
check('E1 excluding one work keeps it out of Spaces only (11 works now); it stays in Contemporary', r.s === 200 && sp(v).live_works === 11
  && v.galleries.find(x => x.gallery_id === 'contemporary').members.find(m => m.artist_id === 'aste').works === 3, r.t.slice(0, 200));
await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: [...items.slice(0, 3), { artist_id: 'aste', artwork_id: null }] });
await call('POST', '/api/admin/curation/spaces/publish', FOUNDER);
await setAvail('aste', 'waste2', 'sold');
p = await pipe();
check('E2 an automatic representative never uses an excluded work: Ste\'s first work is excluded and his second is sold, so his third is shown', p.rest[0].work === 'waste3', JSON.stringify(p.rest));
await setAvail('aste', 'waste2', 'available');
r = await call('POST', '/api/admin/galleries/spaces/artworks/waste1/place', FOUNDER);
v = await adm();
check('E3 the founder puts the excluded work back (12 works again)', r.s === 200 && sp(v).live_works === 12, r.t.slice(0, 200));
r = await call('POST', '/api/admin/galleries/spaces/artworks/waste2/withdraw', FOUNDER);
const r2 = await call('POST', '/api/admin/galleries/spaces/artworks/waste2/withdraw', FOUNDER);
check('E4 excluding the same work twice is refused the second time, changing nothing', r.s === 200 && r2.s === 409);

// 6 · leaving and re-joining: exclusions from the earlier membership no longer count
await call('POST', '/api/admin/galleries/spaces/members/aste/withdraw', FOUNDER);
v = await adm();
const gone = !sp(v).members.some(m => m.artist_id === 'aste');
await new Promise(res => setTimeout(res, 5));
await call('POST', '/api/admin/galleries/spaces/members', FOUNDER, { artist_id: 'aste' });
v = await adm();
check('F1 removing Ste takes him out; adding him again makes all three of his works available again (earlier exclusions do not carry over)',
  gone && sp(v).members.find(m => m.artist_id === 'aste').works === 3, JSON.stringify(sp(v).members));

// 6b · one coordinated process: opening Being is what opens it publicly (29 Nov 2026)
let ob = await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'open', confirm: 'OPEN BEING' });
check('H1 Being cannot open with nothing to show (no member with an available work): refused, still in preparation', ob.s === 409
  && (await call('GET', '/api/admin/curation', FOUNDER)).j.galleries.find(x => x.gallery_id === 'being').status === 'in_preparation', ob.t.slice(0, 200));
await call('POST', '/api/admin/galleries/being/members', FOUNDER, { artist_id: 'azed' });
ob = await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'open', confirm: 'OPEN BEING' });
const pb = (await call('GET', '/api/pipeline/gallery-curation', null, undefined, PIPE)).j.galleries.find(x => x.gallery === 'being');
check('H2 with a member, opening Being publishes its automatic arrangement at once (no Curate step), so the website can open it with something to show',
  ob.s === 200 && pb.status === 'open' && JSON.stringify(pb.opening) === JSON.stringify([{ position: 1, artist: 'zed-test', work: 'wazed1' }]), JSON.stringify(pb));
const cl = await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'in_preparation' });
const pc = (await call('GET', '/api/pipeline/gallery-curation', null, undefined, PIPE)).j.galleries.find(x => x.gallery === 'being');
check('H3 returning Being to preparation is reported to the website at once (it then takes the public page down)', cl.s === 200 && pc.status === 'in_preparation' && pc.opening.length === 0);

// 6c · publication status comes from the website's own report, never from the database alone (29 Nov 2026)
const pubOf = async g => (await call('GET', '/api/admin/curation', FOUNDER)).j.galleries.find(x => x.gallery_id === g).publication;
const pipeS = (await call('GET', '/api/pipeline/gallery-curation', null, undefined, PIPE)).j.galleries.find(x => x.gallery === 'spaces');
check('P1 after Publish, Spaces is Publishing (not Live) until the website reports it', (await pubOf('spaces')).state === 'publishing', JSON.stringify(await pubOf('spaces')));
const liveOf = p => ({ opening: p.opening.map(o => [o.artist, o.work]), rest: p.rest.map(r => [r.artist, r.work]) });
await call('POST', '/api/pipeline/gallery-order/result', null, { status: 'live', detail: 'main abc', live: { spaces: { opening: [['old-artist', 'wold1234']], rest: [] } } }, PIPE);
check('P2 a website report showing an older arrangement keeps it Publishing', (await pubOf('spaces')).state === 'publishing');
await call('POST', '/api/pipeline/gallery-order/result', null, { status: 'failed', detail: 'PlotArt launch guard refused: L3', live: { spaces: { opening: [['old-artist', 'wold1234']], rest: [] } } }, PIPE);
let ps = await pubOf('spaces');
check('P3 a refused publication after Publish is shown as Publication failed, with the reason', ps.state === 'failed' && /launch guard/.test(ps.detail), JSON.stringify(ps));
await call('POST', '/api/pipeline/gallery-order/result', null, { status: 'live', detail: 'main def', live: { spaces: liveOf(pipeS), being: null } }, PIPE);
ps = await pubOf('spaces');
check('P4 when the website reports exactly the published arrangement, Spaces is Live', ps.state === 'live', JSON.stringify(ps));
check('P5 a gallery that is not open is shown as not on the website', (await pubOf('being')).state === 'not_public');
const bad = await call('POST', '/api/pipeline/gallery-order/result', null, { status: 'live', live: { spaces: { opening: [['<script>', 'x']], rest: [] } } }, PIPE);
check('P6 a malformed report is refused and recorded nowhere (only gallery addresses and artwork ids are accepted)', bad.s === 400 && (await pubOf('spaces')).state === 'live');

// 6d · bounded retries and ONE notification for a persistent failure (29 Nov 2026)
await call('POST', '/api/admin/curation/spaces/publish', FOUNDER);   // a new published arrangement: retries start afresh
const fail = () => call('POST', '/api/pipeline/gallery-order/result', null, { status: 'failed', detail: 'gate failed', live: { spaces: { opening: [['old-artist', 'wold1234']], rest: [] } } }, PIPE);
let f1 = await fail(); ps = await pubOf('spaces');
check('R1 a failure before any retry asks for no notification; the Studio shows the retries left', !f1.j.alert && ps.state === 'failed' && ps.retries === 0 && !ps.retries_exhausted, JSON.stringify(ps));
for (let i = 0; i < 3; i++) await db.prepare("INSERT INTO audit (at, actor, role, action, artist_id, detail) VALUES (?, 'f', 'founder', 'gallery_publish_requested', NULL, ?)")
  .bind(new Date(Date.now() - 3 + i).toISOString(), JSON.stringify({ reason: 'automatic retry', result: 'requested' })).run();
f1 = await fail(); const f2 = await fail(); ps = await pubOf('spaces');
check('R2 after 3 automatic retries still failing: exactly ONE notification is requested, then no more', !!(f1.j.alert && /not live after 3 automatic retries/.test(f1.j.alert.body)) && !f2.j.alert && ps.retries_exhausted && ps.alerted, JSON.stringify([f1.j, f2.j, ps]));
const before4 = (await db.prepare("SELECT COUNT(*) n FROM audit WHERE action = 'gallery_publish_requested'").first()).n;
await call('GET', '/api/admin/curation', FOUNDER);
check('R3 once retries are used up, opening the Studio starts no further automatic retry', (await db.prepare("SELECT COUNT(*) n FROM audit WHERE action = 'gallery_publish_requested'").first()).n === before4);
await new Promise(r => setTimeout(r, 20));
await call('POST', '/api/admin/curation/spaces/publish', FOUNDER);
ps = await pubOf('spaces');
check('R4 publishing again starts afresh (retries 0, no notification yet)', ps.state === 'publishing' && ps.retries === 0 && !ps.alerted, JSON.stringify(ps));
await call('POST', '/api/pipeline/gallery-order/result', null, { status: 'live', detail: 'main', live: { spaces: liveOf((await call('GET', '/api/pipeline/gallery-curation', null, undefined, PIPE)).j.galleries.find(x => x.gallery === 'spaces')) } }, PIPE);

// 6e · retries come from the Studio's own 15-minute schedule, not from the founder's screen (29 Nov 2026)
const cur6 = (await call('GET', '/api/admin/curation', FOUNDER)).j.galleries.find(x => x.gallery_id === 'spaces').published.filter(x => !x.new);
await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: [...cur6.slice(1, 3), cur6[0], ...cur6.slice(3)].map(x => ({ artist_id: x.artist_id, artwork_id: x.artwork_id })) });
await call('POST', '/api/admin/curation/spaces/publish', FOUNDER);   // a different arrangement, not yet on the website
await db.prepare("UPDATE audit SET at = ? WHERE action IN ('gallery_curation_published', 'gallery_publish_requested')").bind(new Date(Date.now() - 13 * 60e3).toISOString()).run();
const reqs = async () => (await db.prepare("SELECT actor, detail FROM audit WHERE action = 'gallery_publish_requested' AND actor = 'scheduler'").all()).results;
const cleanups = async () => (await db.prepare("SELECT COUNT(*) n FROM audit WHERE action = 'cleanup'").first()).n;
const c0 = await cleanups(), W = await mf.getWorker();
await W.scheduled({ cron: '8,23,38,53 * * * *', scheduledTime: Date.parse('2026-11-29T21:38:00Z') });
const r1 = await reqs();
await W.scheduled({ cron: '8,23,38,53 * * * *', scheduledTime: Date.parse('2026-11-29T21:53:00Z') });
check('S1 the 15-minute schedule retries a publication not live after 12 minutes, without the Galleries screen open; a second run within 10 minutes does not repeat it',
  r1.length === 1 && /automatic retry/.test(r1[0].detail) && (await reqs()).length === 1, JSON.stringify(await reqs()));
check('S2 the daily clean-up still runs only at its own time (not on every 15-minute run)', await cleanups() === c0);
await W.scheduled({ cron: '8,23,38,53 * * * *', scheduledTime: Date.parse('2026-11-30T03:23:00Z') });
check('S3 … and does run at 03:23 UTC', await cleanups() === c0 + 1);
await call('POST', '/api/pipeline/gallery-order/result', null, { status: 'live', detail: 'main', live: { spaces: liveOf((await call('GET', '/api/pipeline/gallery-curation', null, undefined, PIPE)).j.galleries.find(x => x.gallery === 'spaces')) } }, PIPE);

// 7 · a test account is never available; nobody else's work is ever attributed
await call('POST', '/api/admin/galleries/spaces/members', FOUNDER, { artist_id: TEST });
c = await cur();
check('G1 an internal test account added to Spaces never appears in Curate or the public arrangement', !JSON.stringify(c).includes(TEST) && !JSON.stringify(await pipe()).includes('test-account'));
check('G2 artists, artworks, images, Founding positions, Contemporary features and agreements are unchanged', await keepOther() === k0);
const after = await db.prepare('SELECT COUNT(*) n FROM audit').first();
check('G3 every change is in the audit trail', after.n > before.n);

console.log(`\nGALLERY AUTOMATIC AVAILABILITY · ${results.length} checks, ${results.filter(Boolean).length} passed, ${results.filter(x => !x).length} failed`);
await mf.dispose();
process.exit(results.every(Boolean) ? 0 : 1);
