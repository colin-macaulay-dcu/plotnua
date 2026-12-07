// PROVE · PlotArt Studio "Retry publishing" (development, 12 Nov 2026). Local only: Miniflare D1/R2, synthetic artists and
// a stand-in for GitHub that records every workflow start. Shows that a founder can send a FAILED publication back through
// the same protected publishing workflow (same queue record, same approved version, so every image-provenance check runs
// again), that nothing else can, that duplicate or concurrent presses queue it once, that invalid retries are refused and
// start nothing, that approval, agreement, artwork, gallery position and history are preserved, and that other artists'
// records and normal publishing never change. The Review Desk shows the failure, the button and the messages.
//   node test/prove-retry-publishing.mjs
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { acceptAgreement } from './agree.mjs';
import { seedPublished, artistRows } from './seed.mjs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
let chromium; try { ({ chromium } = req('playwright')); } catch { try { ({ chromium } = createRequire('/usr/lib/node_modules/')('playwright')); } catch { ({ chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright')); } }

const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 400)}]` : ''}`); };
const sha = b => createHash('sha256').update(b).digest('hex');
const WF = '/repos/colin-macaulay-dcu/plotnua/actions/workflows/plotart-content-publish.yml/dispatches';

let hits = [], ghStatus = 204;
const gh = createServer((rq, res) => { let body = ''; rq.on('data', c => body += c); rq.on('end', () => { hits.push({ url: rq.url, auth: rq.headers.authorization, body }); res.writeHead(ghStatus); res.end(); }); });
await new Promise(r => gh.listen(0, '127.0.0.1', r));
const GH = `http://127.0.0.1:${gh.address().port}`;
const fresh = () => { const h = hits; hits = []; return h; };
const onlyPublish = h => h.length === 1 && h[0].url === WF && h[0].auth === 'Bearer test-dispatch-token' && JSON.parse(h[0].body).ref === 'main';

const { mf, url, db } = await start({ port: 8863, env: { GITHUB_DISPATCH_TOKEN: 'test-dispatch-token', GITHUB_API: GH } });
const H = email => ({ ...(email ? { 'Cf-Access-Jwt-Assertion': token(email) } : {}), 'X-Studio': '1', 'Content-Type': 'application/json' });
const call = async (method, path, email, body) => { const r = await mf.dispatchFetch(url + path, { method, headers: H(email), body: body === undefined ? undefined : JSON.stringify(body) }); return { s: r.status, j: await r.json().catch(() => null) }; };
const pipe = async (method, path, body) => { const r = await mf.dispatchFetch(url + path, { method, headers: { Authorization: `Bearer ${PIPELINE_TOKEN}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; };
const q1 = (s, ...b) => db.prepare(s).bind(...b).first();
const qa = async (s, ...b) => (await db.prepare(s).bind(...b).all()).results;
const T0 = '2026-11-05T17:05:00.000Z';
const P9 = 'Image provenance refused: FAIL P9 no declared record describes an unreferenced asset [3: walk-alike-2-1200.webp, walk-alike-3-1200.webp, walk-alike-4-1200.webp]\n19 checks, 18 passed, 1 failed\n--\n…nd is pure vector';

async function artistWithFailedV1(n, name) {
  const email = `retry${n}@example.test`;
  const id = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: name, email, founding: true })).j.id;
  await call('PUT', '/api/me/profile', email, { medium: 'painting', bio: `${name} is a synthetic test artist used to prove Retry publishing.` });
  const wid = (await call('POST', '/api/artworks', email)).j.id;
  await call('PUT', `/api/artworks/${wid}`, email, { title: `Walk ${n}`, medium: 'Oil', h_cm: 30, w_cm: 40, ai_involvement: 'none' });
  for (const [k, role] of [['m', 'main'], ['v2', 'view'], ['v3', 'view']]) await db.prepare(`INSERT INTO images (id, artist_id, artwork_id, role, r2_key, sha256, bytes, width, height, format, alt, photographer, checks, ord, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1000, 2400, 1800, 'jpeg', ?, 'self', '{"blocks":[],"warns":[]}', ?, ?)`).bind(`i${n}${k}`, id, wid, role, `orig/i${n}${k}.jpg`, sha(`i${n}${k}`), `Walk ${n}, a test painting`, role === 'main' ? 0 : 1, T0).run();
  await acceptAgreement(mf, url, email);
  await call('POST', '/api/submit', email, {});
  const sid = (await call('GET', '/api/admin/overview', FOUNDER)).j.submissions.find(x => x.artist_id === id).id;
  await call('POST', `/api/admin/submissions/${sid}/decision`, FOUNDER, { decision: 'approve' });
  const q = (await call('GET', '/api/admin/overview', FOUNDER)).j.queue.find(x => x.artist_id === id && x.status === 'awaiting_founder');
  await call('POST', `/api/admin/queue/${q.id}/publish`, FOUNDER, {});
  await pipe('POST', `/api/pipeline/export/${q.id}`);
  await pipe('POST', `/api/pipeline/result/${q.id}`, { status: 'failed', detail: P9 });
  fresh();
  return { id, email, wid, sid, q: q.id };
}
const preserved = async a => JSON.stringify({
  v: await qa('SELECT * FROM versions WHERE artist_id=?', a.id), s: await qa('SELECT * FROM submissions WHERE artist_id=?', a.id),
  ag: await qa('SELECT * FROM agreement_acceptances WHERE artist_id=?', a.id), w: await qa('SELECT * FROM artworks WHERE artist_id=?', a.id),
  i: await qa('SELECT * FROM images WHERE artist_id=?', a.id), g: await qa('SELECT * FROM gallery_positions WHERE artist_id=?', a.id) });

console.log('PROVE · PlotArt Retry publishing');
await seedPublished(db, { id: 'aleah', slug: 'leah-like', email: 'leah-like@example.test', name: 'Leah Like', works: 4 });
await seedPublished(db, { id: 'apat', slug: 'pat-published', email: 'pat-published@example.test', name: 'Pat Published', works: 3 });
const others0 = JSON.stringify([await artistRows(db, 'aleah'), await artistRows(db, 'apat')]);

console.log('— a failed first publication (Fintan-shaped: one artwork, extra views)');
const F = await artistWithFailedV1(1, 'Fin Failed');
let row = await q1('SELECT * FROM publish_queue WHERE id=?', F.q);
const posBefore = await q1('SELECT position FROM gallery_positions WHERE artist_id=?', F.id);
check('S0 set-up: version 1 was approved, the publisher refused it (P9), the job is failed and a gallery position was kept',
  row.status === 'failed' && /P9/.test(row.detail) && posBefore && posBefore.position >= 1, JSON.stringify(row));
const keep = await preserved(F);
const failRow = row;

let x = await call('POST', `/api/admin/queue/${F.q}/retry`, F.email, {});
check('R1 an artist cannot retry (refused) and nothing starts', x.s === 403 && fresh().length === 0, x.s);
x = await call('POST', `/api/admin/queue/${F.q}/retry`, null, {});
check('R2 signed out: refused, nothing starts', x.s >= 400 && x.s !== 200 && fresh().length === 0 && (await q1('SELECT status FROM publish_queue WHERE id=?', F.q)).status === 'failed', x.s);
x = await call('POST', `/api/admin/queue/${F.q}/publish`, FOUNDER, {});
check('R3 the ordinary Publish still refuses a failed job (unchanged rule)', x.s === 409 && fresh().length === 0, x.s);

x = await call('POST', `/api/admin/queue/${F.q}/retry`, FOUNDER, {});
let hh = fresh();
row = await q1('SELECT * FROM publish_queue WHERE id=?', F.q);
check('R4 the founder retries: the protected publishing workflow starts ONCE on main; the SAME job (same id, version 1) is ready',
  x.s === 200 && x.j.publish === 'requested' && x.j.attempt === 1 && onlyPublish(hh) && row.status === 'ready' && row.version === failRow.version
  && (await qa('SELECT id FROM publish_queue WHERE artist_id=?', F.id)).length === 1, JSON.stringify([x, hh, row]));
check('R5 the pipeline lists it exactly like a normal Publish (so every guard and image-provenance check runs again)',
  (await pipe('GET', '/api/pipeline/queue')).j.items.filter(i => i.id === F.q).length === 1);
check('R6 approval, licence acceptance, artwork, images and gallery position are unchanged', (await preserved(F)) === keep);
const ra = await q1("SELECT * FROM audit WHERE action='publish_retry' AND artist_id=? ORDER BY id DESC LIMIT 1", F.id);
check('R7 the audit log keeps the history: the earlier failure (with its P9 reason) and the retry by the founder; no token anywhere',
  ra && ra.actor === FOUNDER && /"previous_failure":"Image provenance refused: FAIL P9/.test(ra.detail) && /"attempt":1/.test(ra.detail)
  && await q1("SELECT 1 FROM audit WHERE action='publish_failed' AND artist_id=?", F.id) && !(await q1("SELECT 1 FROM audit WHERE detail LIKE '%test-dispatch-token%'")), ra && ra.detail);

console.log('— duplicate and concurrent presses');
x = await call('POST', `/api/admin/queue/${F.q}/retry`, FOUNDER, {});
check('R8 pressing again while it is queued: refused ("already being published"), nothing starts, still one job',
  x.s === 409 && /already being published/.test(x.j.error) && fresh().length === 0 && (await qa("SELECT id FROM publish_queue WHERE status IN ('ready','exporting')")).length === 1, JSON.stringify(x.j));
await pipe('POST', `/api/pipeline/export/${F.q}`);
x = await call('POST', `/api/admin/queue/${F.q}/retry`, FOUNDER, {});
check('R9 while the pipeline is exporting it: refused, nothing starts', x.s === 409 && fresh().length === 0);
await pipe('POST', `/api/pipeline/result/${F.q}`, { status: 'published', detail: 'published' });
row = await q1('SELECT * FROM publish_queue WHERE id=?', F.q);
check('R10 the retried job publishes; the artist is marked published; the gallery position is the one kept from the first attempt',
  row.status === 'published' && (await q1('SELECT first_published_at FROM artists WHERE id=?', F.id)).first_published_at
  && (await q1('SELECT position FROM gallery_positions WHERE artist_id=?', F.id)).position === posBefore.position);
x = await call('POST', `/api/admin/queue/${F.q}/retry`, FOUNDER, {});
check('R11 once published it cannot be retried ("already published"), nothing starts', x.s === 409 && /already published/.test(x.j.error) && fresh().length === 0, JSON.stringify(x.j));

const C = await artistWithFailedV1(2, 'Cora Concurrent');
const both = await Promise.all([1, 2, 3].map(() => call('POST', `/api/admin/queue/${C.q}/retry`, FOUNDER, {})));
hh = fresh();
check('R12 three simultaneous presses: exactly one is accepted, the others refused, the workflow starts once, one job only',
  both.filter(b => b.s === 200).length === 1 && both.filter(b => b.s === 409).length === 2 && onlyPublish(hh)
  && (await q1("SELECT COUNT(*) AS n FROM audit WHERE action='publish_retry' AND artist_id=?", C.id)).n === 1, JSON.stringify([both.map(b => b.s), hh.length]));

console.log('— invalid retries are refused and start nothing');
x = await call('POST', '/api/admin/queue/qnosuchjob/retry', FOUNDER, {});
check('R13 a job that does not exist: refused', x.s === 404 && fresh().length === 0, x.s);
const N = await artistWithFailedV1(3, 'Nora Newer');
await call('PUT', `/api/artworks/${N.wid}`, N.email, { title: 'Walk 3, revised', medium: 'Oil', h_cm: 30, w_cm: 40, ai_involvement: 'none' });
await call('POST', '/api/submit', N.email, {});
const nsid = (await call('GET', '/api/admin/overview', FOUNDER)).j.submissions.find(s => s.artist_id === N.id).id;
await call('POST', `/api/admin/submissions/${nsid}/decision`, FOUNDER, { decision: 'approve' });
const nq2 = (await call('GET', '/api/admin/overview', FOUNDER)).j.queue.find(q => q.artist_id === N.id && q.status === 'awaiting_founder');
fresh();
x = await call('POST', `/api/admin/queue/${nq2.id}/retry`, FOUNDER, {});
check('R14 a job waiting for the founder (not failed) cannot be "retried": use Publish', x.s === 409 && /Only a publication that failed/.test(x.j.error) && fresh().length === 0, JSON.stringify(x.j));
x = await call('POST', `/api/admin/queue/${N.q}/retry`, FOUNDER, {});
check('R15 an older failed version cannot be retried once a newer version exists; the old job stays failed',
  x.s === 409 && /newer version/.test(x.j.error) && fresh().length === 0 && (await q1('SELECT status FROM publish_queue WHERE id=?', N.q)).status === 'failed', JSON.stringify(x.j));

const desk = async () => (await call('GET', '/api/admin/overview', FOUNDER)).j.queue.map(q => q.id);
check('R15b the Review Desk no longer lists that older failed job (a newer version is waiting), so no Retry button appears; its record is kept',
  !(await desk()).includes(N.q) && (await desk()).includes(nq2.id) && (await q1('SELECT status FROM publish_queue WHERE id=?', N.q)).status === 'failed');
await call('POST', `/api/admin/queue/${nq2.id}/publish`, FOUNDER, {});
await pipe('POST', `/api/pipeline/export/${nq2.id}`);
await pipe('POST', `/api/pipeline/result/${nq2.id}`, { status: 'published', detail: 'published' });
fresh();
check('R15c Leah-shaped: once the newer version is live, the old failed job is marked superseded (history kept in the audit log) and stays off the desk',
  (await q1('SELECT status FROM publish_queue WHERE id=?', N.q)).status === 'superseded' && !(await desk()).includes(N.q)
  && await q1("SELECT 1 FROM audit WHERE action='publish_failed' AND artist_id=? AND detail LIKE ?", N.id, `%${N.q}%`));
x = await call('POST', `/api/admin/queue/${N.q}/retry`, FOUNDER, {});
check('R15d and it still cannot be retried', x.s === 409 && fresh().length === 0, JSON.stringify(x.j));

const D = await artistWithFailedV1(4, 'Dara Declined');
await db.prepare("UPDATE submissions SET status='declined' WHERE id=?").bind(D.sid).run();   // synthetic: approval withdrawn
x = await call('POST', `/api/admin/queue/${D.q}/retry`, FOUNDER, {});
check('R16 the submission behind the version is no longer approved: refused, job stays failed',
  x.s === 409 && /no longer approved/.test(x.j.error) && fresh().length === 0 && (await q1('SELECT status FROM publish_queue WHERE id=?', D.q)).status === 'failed', JSON.stringify(x.j));

const S = await artistWithFailedV1(5, 'Sam Suspended');
await call('POST', `/api/admin/artists/${S.id}/suspend`, FOUNDER);
fresh();
x = await call('POST', `/api/admin/queue/${S.q}/retry`, FOUNDER, {});
check('R17 a suspended artist: refused, nothing starts', x.s === 409 && /isn’t active/.test(x.j.error) && fresh().length === 0, JSON.stringify(x.j));

const B = await artistWithFailedV1(6, 'Bea Busy');
await db.prepare("INSERT INTO publish_queue (id, artist_id, version, kind, status, created_at, updated_at) VALUES ('qbusy', ?, 0, 'instant', 'exporting', ?, ?)").bind(B.id, T0, T0).run();
x = await call('POST', `/api/admin/queue/${B.q}/retry`, FOUNDER, {});
check('R18 another publication for the same artist is in progress: refused, nothing starts', x.s === 409 && /already in progress/.test(x.j.error) && fresh().length === 0, JSON.stringify(x.j));
await db.prepare("DELETE FROM publish_queue WHERE id='qbusy'").run();

// synthetic: an approved version 1 that failed, for an artist who has never accepted the agreement (records are append-only,
// so the state is built directly rather than by removing an acceptance)
const A = { id: (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Ash Unaccepted', email: 'ash@example.test', founding: true })).j.id, q: 'qashfailed' };
const like = await q1('SELECT snapshot, changes FROM submissions WHERE id=?', D.sid);
await db.batch([
  db.prepare("INSERT INTO submissions (id, artist_id, created_at, tier, status, decided_at, snapshot, changes, base_version) VALUES ('sash', ?, ?, 'full', 'approved', ?, ?, ?, 0)").bind(A.id, T0, T0, like.snapshot, like.changes),
  db.prepare("INSERT INTO versions (artist_id, version, snapshot, source, created_at) VALUES (?, 1, ?, 'sash', ?)").bind(A.id, like.snapshot, T0),
  db.prepare("INSERT INTO publish_queue (id, artist_id, version, kind, status, detail, created_at, updated_at) VALUES ('qashfailed', ?, 1, 'reviewed', 'failed', 'FAIL P9 test', ?, ?)").bind(A.id, T0, T0)]);
x = await call('POST', `/api/admin/queue/${A.q}/retry`, FOUNDER, {});
check('R19 the agreement rule is the same as Publish: a first publication without the accepted agreement is refused',
  x.s === 409 && /has not accepted/.test(x.j.error) && fresh().length === 0 && (await q1('SELECT status FROM publish_queue WHERE id=?', A.q)).status === 'failed', JSON.stringify(x.j));

console.log('— GitHub unreachable');
const G = await artistWithFailedV1(8, 'Gus GitHubDown');
ghStatus = 500;
x = await call('POST', `/api/admin/queue/${G.q}/retry`, FOUNDER, {});
ghStatus = 204; fresh();
check('R20 if the workflow cannot be started, the retry is kept (ready for the scheduled run) and the reply says so',
  x.s === 200 && x.j.publish === 'failed' && (await q1('SELECT status FROM publish_queue WHERE id=?', G.q)).status === 'ready', JSON.stringify(x.j));

console.log('— an instant update made after an approved gallery failed (Nick Munier, 19 Nov 2026)');
// v1 (approved, sent by the founder) fails; the artist then changes an availability, which makes an instant v2 from v1;
// v2 can only ever be refused by the instant-only content boundary, because v1's approved photographs never went live.
const instantAfterFail = async (n, name) => {
  const a = await artistWithFailedV1(n, name);
  await call('POST', `/api/artworks/${a.wid}/availability`, a.email, { availability: 'sold' });
  // Since 30 Nov 2026 such a change JOINS the failed approved v1 (one combined version for the founder, checks F1-F6).
  // N1-N9 keep proving Retry for jobs queued the earlier way (Naomi Taitz Duffy's v7 is one), so that state is rebuilt
  // exactly: the same v2 snapshot, queued as an instant update, with v1 still failed.
  await db.batch([db.prepare("UPDATE publish_queue SET kind='instant', status='awaiting_founder', detail=NULL WHERE artist_id=? AND version=2").bind(a.id),
    db.prepare("UPDATE publish_queue SET status='failed' WHERE id=?").bind(a.q)]);
  const q2 = await q1("SELECT * FROM publish_queue WHERE artist_id=? AND kind='instant' ORDER BY version DESC LIMIT 1", a.id);
  await call('POST', `/api/admin/queue/${q2.id}/publish`, FOUNDER, {});          // production: INSTANT_AUTOPUBLISH makes it ready itself
  await pipe('POST', `/api/pipeline/export/${q2.id}`);
  await pipe('POST', `/api/pipeline/result/${q2.id}`, { status: 'failed', detail: 'content-only boundary refused: a new or changed image is not an instant change (needs review)' });
  fresh();
  return { ...a, q2: q2.id, v2: q2.version };
};
const NK = await instantAfterFail(51, 'Nico Stuck');
x = await call('POST', `/api/admin/queue/${NK.q}/retry`, FOUNDER, {});
check('N1 (unchanged rule) the failed approved v1 cannot be retried while the newer instant v2 exists; nothing starts',
  x.s === 409 && /newer version/.test(x.j.error) && fresh().length === 0, JSON.stringify(x.j));
const nKeep = await preserved(NK);
x = await call('POST', `/api/admin/queue/${NK.q2}/retry`, FOUNDER, {});
hh = fresh(); row = await q1('SELECT * FROM publish_queue WHERE id=?', NK.q2);
check('N2 the founder retries the instant v2: it goes back as a REVIEWED publication (full checks, not instant-only), same job and version, the workflow starts once',
  x.s === 200 && onlyPublish(hh) && row.status === 'ready' && row.kind === 'reviewed' && row.version === NK.v2
  && (await pipe('GET', '/api/pipeline/queue')).j.items.filter(i => i.id === NK.q2 && i.kind === 'reviewed').length === 1, JSON.stringify([x, row]));
const na = await q1("SELECT * FROM audit WHERE action='publish_retry' AND artist_id=? ORDER BY id DESC LIMIT 1", NK.id);
check('N3 the audit records the founder retry as reviewed, naming the approved version it carries, and the earlier boundary refusal',
  na && na.actor === FOUNDER && /"retried_as_reviewed":true/.test(na.detail) && /"approved_version":1/.test(na.detail) && /content-only boundary refused/.test(na.detail), na && na.detail);
check('N4 nothing about the artist changed: approval, agreement, artworks (incl. the sold availability), images and gallery position', (await preserved(NK)) === nKeep);
const ex = await pipe('POST', `/api/pipeline/export/${NK.q2}`);
check('N5 the export is the approved v1 gallery with the artist’s instant change applied (the work shows as sold)',
  ex.s === 200 && ex.j.gallery.works.length === 1 && ex.j.gallery.works[0].availability === 'sold', JSON.stringify(ex.j).slice(0, 300));
await pipe('POST', `/api/pipeline/result/${NK.q2}`, { status: 'published', detail: 'published' });
check('N6 once published, the failed v1 is superseded and the gallery counts as published',
  (await q1('SELECT status FROM publish_queue WHERE id=?', NK.q)).status === 'superseded' && (await q1('SELECT first_published_at FROM artists WHERE id=?', NK.id)).first_published_at);

const IP = await instantAfterFail(52, 'Pia Published');               // the normal case: an instant update to a LIVE gallery stays instant
await db.prepare("UPDATE publish_queue SET status='published' WHERE id=?").bind(IP.q).run();
x = await call('POST', `/api/admin/queue/${IP.q2}/retry`, FOUNDER, {});
fresh();
check('N7 an instant update to a gallery that is already live is retried as instant (unchanged: the instant-only boundary still applies)',
  x.s === 200 && (await q1('SELECT kind FROM publish_queue WHERE id=?', IP.q2)).kind === 'instant', JSON.stringify(x.j));

const IW = await instantAfterFail(53, 'Wyn Waiting');                  // the approved v1 was never sent for publishing by the founder
await db.prepare("UPDATE publish_queue SET status='awaiting_founder' WHERE id=?").bind(IW.q).run();
x = await call('POST', `/api/admin/queue/${IW.q2}/retry`, FOUNDER, {});
check('N8 if the founder never sent the approved version for publishing, the instant retry is refused (Publish it first); nothing starts',
  x.s === 409 && /publish those first/.test(x.j.error) && fresh().length === 0 && (await q1('SELECT status FROM publish_queue WHERE id=?', IW.q2)).status === 'failed', JSON.stringify(x.j));

const IZ = await instantAfterFail(54, 'Zoe Withdrawn');                // the approval behind it no longer stands
await db.prepare("UPDATE submissions SET status='changes_requested' WHERE id=?").bind(IZ.sid).run();
x = await call('POST', `/api/admin/queue/${IZ.q2}/retry`, FOUNDER, {});
check('N9 if the approved submission behind it is no longer approved, the instant retry is refused; nothing starts',
  x.s === 409 && /no longer approved/.test(x.j.error) && fresh().length === 0, JSON.stringify(x.j));

console.log('— the publication lifecycle (30 Nov 2026): an automatic update never carries unpublished content');
const FF = await artistWithFailedV1(61, 'Fay Folded');                 // approved v1 failed (or not yet published by the founder)
await call('POST', `/api/artworks/${FF.wid}/availability`, FF.email, { availability: 'sold' });
const fq = await qa('SELECT * FROM publish_queue WHERE artist_id=? ORDER BY version', FF.id);
check('F1 an availability change on top of approved, unpublished content joins it: ONE combined version for the founder (reviewed, waiting), the older v1 superseded, no instant job that could only fail',
  fq.length === 2 && fq[0].status === 'superseded' && fq[1].kind === 'reviewed' && fq[1].status === 'awaiting_founder' && fq[1].version === 2
  && /waiting for you to publish/.test(fq[1].detail || '') && fresh().length === 0, JSON.stringify(fq));
x = await call('POST', `/api/admin/queue/${fq[1].id}/publish`, FOUNDER, {});
const fex = await pipe('POST', `/api/pipeline/export/${fq[1].id}`);
check('F2 the founder publishes it (the agreement gate applies as for any reviewed publication) and it carries the approved gallery with the newer availability',
  x.s === 200 && fex.s === 200 && fex.j.gallery.works[0].availability === 'sold' && onlyPublish(fresh()), JSON.stringify([x.j, fex.j]).slice(0, 300));
await pipe('POST', `/api/pipeline/result/${fq[1].id}`, { status: 'published', detail: 'published' });
// a live gallery whose newest version carries content that never went live (a job queued the earlier way, now failed)
await db.batch([
  db.prepare("INSERT INTO versions (artist_id, version, snapshot, source, created_at) SELECT artist_id, 3, json_set(snapshot, '$.works[0].title', 'Walk 61 (unapproved title)'), 'instant', ? FROM versions WHERE artist_id=? AND version=2").bind(T0, FF.id),
  db.prepare("INSERT INTO publish_queue (id, artist_id, version, kind, status, detail, created_at, updated_at) VALUES ('qfoldlegacy', ?, 3, 'instant', 'failed', 'content-only boundary refused: x.html: artwork details changed; only availability, removal or order are instant', ?, ?)").bind(FF.id, T0, T0)]);
await call('POST', `/api/artworks/${FF.wid}/availability`, FF.email, { availability: 'reserved' });
const f4 = await q1("SELECT q.kind, q.status, v.snapshot FROM publish_queue q JOIN versions v ON v.artist_id=q.artist_id AND v.version=q.version WHERE q.artist_id=? AND q.version=4", FF.id);
const f4s = f4 && JSON.parse(f4.snapshot);
check('F3 on a LIVE gallery the update is built on the live version: availability travels, the never-published title does not',
  f4 && f4.kind === 'instant' && f4s.works[0].availability === 'reserved' && f4s.works[0].title === 'Walk 61', JSON.stringify(f4).slice(0, 300));
await call('POST', `/api/artworks/${FF.wid}/availability`, FF.email, { availability: 'available' });
const f5 = await qa("SELECT version, status FROM publish_queue WHERE artist_id=? AND version>=4 ORDER BY version", FF.id);
check('F4 an older automatic update still waiting is superseded by the newer one: an older version never publishes over a newer',
  f5.length === 2 && f5[0].status === 'superseded' && f5[1].status === 'awaiting_founder', JSON.stringify(f5));
const fa = await q1("SELECT detail FROM audit WHERE action='instant_change' AND artist_id=? ORDER BY id DESC LIMIT 1", FF.id);
check('F5 the audit records how each automatic update was built', /"route":"from_live"/.test(fa.detail || ''), fa && fa.detail);
const FN = await (async () => {                                      // nothing live, nothing approved: no update at all
  const email = 'fnever@example.test';
  const id = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Finn Never', email, founding: true })).j.id;
  const wid = (await call('POST', '/api/artworks', email)).j.id;
  await call('POST', `/api/artworks/${wid}/availability`, email, { availability: 'sold' });
  return id;
})();
check('F6 a gallery that is neither live nor approved gets no automatic update (the change travels with the first submission)',
  !(await q1('SELECT id FROM publish_queue WHERE artist_id=?', FN)) && fresh().length === 0);

console.log('— publication recovery: stalled jobs and refused automatic updates');
const old = new Date(Date.now() - 45 * 60_000).toISOString();
const S1 = await artistWithFailedV1(71, 'Sal Stalled');               // a run published it but never reported (Naomi v6)
await db.prepare("UPDATE publish_queue SET status='exporting', detail=NULL, updated_at=? WHERE id=?").bind(old, S1.q).run();
const S2 = await artistWithFailedV1(72, 'Sid Stuck');                 // a run was cancelled before publishing it
await db.prepare("UPDATE publish_queue SET status='exporting', detail=NULL, updated_at=? WHERE id=?").bind(old, S2.q).run();
const S3 = await artistWithFailedV1(73, 'Sue Recent');                // exporting for a few minutes only: a run is still working
await db.prepare("UPDATE publish_queue SET status='exporting', detail=NULL, updated_at=? WHERE id=?").bind(new Date().toISOString(), S3.q).run();
let rc = await pipe('GET', '/api/pipeline/recovery');
const ids = (rc.j.stalled || []).map(q => q.id);
check('S1 recovery lists jobs left exporting for 30 minutes or more, with the gallery address; a job exporting for minutes is left alone',
  rc.s === 200 && ids.includes(S1.q) && ids.includes(S2.q) && !ids.includes(S3.q) && rc.j.stalled.every(q => q.slug), JSON.stringify(rc.j).slice(0, 400));
const noAuth = await mf.dispatchFetch(url + '/api/pipeline/recovery');
check('S2 only the pipeline (its token) can ask', noAuth.status === 401 || noAuth.status === 403, noAuth.status);
x = await pipe('POST', `/api/pipeline/reconcile/${S1.q}`, { live: true, detail: 'live on main abc' });
check('S3 a stalled job that is live on the website is recorded as published (and the gallery counts as published)',
  x.s === 200 && (await q1('SELECT status FROM publish_queue WHERE id=?', S1.q)).status === 'published' && (await q1('SELECT first_published_at FROM artists WHERE id=?', S1.id)).first_published_at);
x = await pipe('POST', `/api/pipeline/reconcile/${S2.q}`, { live: false });
const s2a = (await q1('SELECT status FROM publish_queue WHERE id=?', S2.q)).status;
await db.prepare("UPDATE publish_queue SET status='exporting', updated_at=? WHERE id=?").bind(old, S2.q).run();
await pipe('POST', `/api/pipeline/reconcile/${S2.q}`, { live: false });
const s2b = (await q1('SELECT status FROM publish_queue WHERE id=?', S2.q)).status;
await db.prepare("UPDATE publish_queue SET status='exporting', updated_at=? WHERE id=?").bind(old, S2.q).run();
await pipe('POST', `/api/pipeline/reconcile/${S2.q}`, { live: false });
const s2c = await q1('SELECT status, detail FROM publish_queue WHERE id=?', S2.q);
check('S4 a stalled job that is not live is sent again (same approved version) at most twice, then shown to the founder as failed with the reason',
  s2a === 'ready' && s2b === 'ready' && s2c.status === 'failed' && /Stalled: no result/.test(s2c.detail), JSON.stringify([s2a, s2b, s2c]));
x = await pipe('POST', `/api/pipeline/reconcile/${S3.q}`, { live: true });
check('S5 a job still within its run cannot be reconciled', x.s === 409 && (await q1('SELECT status FROM publish_queue WHERE id=?', S3.q)).status === 'exporting');
// a release that was marked failed only because its exact commit was superseded after the artist pages went live
const SL = await artistWithFailedV1(75, 'Sam Live');
await db.prepare("UPDATE publish_queue SET detail='not released (gate, main moved, live check or permission): exact release superseded' WHERE id=?").bind(SL.q).run();
const SN = await artistWithFailedV1(76, 'Sian Not Live');
await db.prepare("UPDATE publish_queue SET detail='not released (gate, main moved, live check or permission): exact release superseded' WHERE id=?").bind(SN.q).run();
rc = await pipe('GET', '/api/pipeline/recovery');
check('S6 recovery lists only release/live-check failures for an exact public comparison',
  rc.j.failed_live_check.some(q => q.id === SL.q) && rc.j.failed_live_check.some(q => q.id === SN.q)
  && !rc.j.failed_live_check.some(q => q.id === S2.q), JSON.stringify(rc.j.failed_live_check));
x = await pipe('POST', `/api/pipeline/reconcile/${SL.q}`, { live: true, detail: 'public gallery sam-live v1 verified exactly' });
check('S7 an exact live gallery corrects the false failure to published without a founder retry',
  x.s === 200 && (await q1('SELECT status FROM publish_queue WHERE id=?', SL.q)).status === 'published');
x = await pipe('POST', `/api/pipeline/reconcile/${SN.q}`, { live: false });
check('S8 a failed release that is not proven live stays failed',
  x.s === 409 && (await q1('SELECT status FROM publish_queue WHERE id=?', SN.q)).status === 'failed');
// a refused automatic update (Naomi Taitz Duffy v7): sent once more after the boundary fix, never twice
const NR = await instantAfterFail(74, 'Nell Refused');
await db.batch([db.prepare("UPDATE publish_queue SET status='published' WHERE id=?").bind(NR.q),
  db.prepare("UPDATE publish_queue SET detail='content-only boundary refused: plotart/artists/x/y.html: artwork details changed; only availability, removal or order are instant' WHERE id=?").bind(NR.q2)]);
rc = await pipe('GET', '/api/pipeline/recovery');
check('S9 recovery lists an automatic update refused by the old instant check, only while it is the artist’s newest version',
  rc.j.refused_instant.some(q => q.id === NR.q2) && !rc.j.refused_instant.some(q => q.id === NK.q2), JSON.stringify(rc.j.refused_instant));
x = await pipe('POST', `/api/pipeline/requeue/${NR.q2}`, {});
const nrRow = await q1('SELECT status, kind FROM publish_queue WHERE id=?', NR.q2);
check('S10 it is sent once more unchanged (same job, still instant: the corrected instant-only boundary decides)', x.s === 200 && nrRow.status === 'ready' && nrRow.kind === 'instant', JSON.stringify([x.j, nrRow]));
await pipe('POST', `/api/pipeline/export/${NR.q2}`);
await pipe('POST', `/api/pipeline/result/${NR.q2}`, { status: 'failed', detail: 'content-only boundary refused: plotart/artists/x/gallery.json: y: title changed (needs review) artwork details changed' });
x = await pipe('POST', `/api/pipeline/requeue/${NR.q2}`, {});
rc = await pipe('GET', '/api/pipeline/recovery');
check('S11 never twice: a second refusal stays failed for the founder, and it is no longer listed', x.s === 409 && !rc.j.refused_instant.some(q => q.id === NR.q2)
  && (await q1('SELECT status FROM publish_queue WHERE id=?', NR.q2)).status === 'failed', JSON.stringify(x.j));
x = await pipe('POST', `/api/pipeline/requeue/${FF.q}`, {});
check('S12 a founder-reviewed job is never re-sent this way', x.s === 409);
fresh();

console.log('— normal publishing and other artists');
const P = await (async () => {
  const email = 'plain@example.test';
  const id = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Plain Publish', email, founding: true })).j.id;
  await call('PUT', '/api/me/profile', email, { medium: 'painting', bio: 'Plain Publish is a synthetic test artist for the normal route.' });
  const wid = (await call('POST', '/api/artworks', email)).j.id;
  await call('PUT', `/api/artworks/${wid}`, email, { title: 'Plain', medium: 'Oil', h_cm: 30, w_cm: 40, ai_involvement: 'none' });
  await db.prepare(`INSERT INTO images (id, artist_id, artwork_id, role, r2_key, sha256, bytes, width, height, format, alt, photographer, checks, ord, created_at)
    VALUES ('iplain', ?, ?, 'main', 'orig/iplain.jpg', ?, 1000, 2400, 1800, 'jpeg', 'Plain, a test painting', 'self', '{"blocks":[],"warns":[]}', 0, ?)`).bind(id, wid, sha('iplain'), T0).run();
  await acceptAgreement(mf, url, email); await call('POST', '/api/submit', email, {});
  const sid = (await call('GET', '/api/admin/overview', FOUNDER)).j.submissions.find(s => s.artist_id === id).id;
  await call('POST', `/api/admin/submissions/${sid}/decision`, FOUNDER, { decision: 'approve' });
  return { id, q: (await call('GET', '/api/admin/overview', FOUNDER)).j.queue.find(q => q.artist_id === id && q.status === 'awaiting_founder').id };
})();
fresh();
x = await call('POST', `/api/admin/queue/${P.q}/publish`, FOUNDER, {});
check('R21 normal Publish is unchanged: starts the workflow once, job ready', x.s === 200 && x.j.publish === 'requested' && onlyPublish(fresh())
  && (await q1('SELECT status FROM publish_queue WHERE id=?', P.q)).status === 'ready');
check('R22 previously published artists’ records are byte-for-byte unchanged', JSON.stringify([await artistRows(db, 'aleah'), await artistRows(db, 'apat')]) === others0);

console.log('— the Review Desk');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': token(FOUNDER) } });
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(url + '/admin', { waitUntil: 'load' }); await pg.waitForTimeout(800);
const li = pg.locator('li', { has: pg.locator(`[data-retry="${D.q}"]`) });
const txt = await li.innerText().catch(() => '');
check('R23 a failed job shows "publishing failed", the failing check (FAIL P9 …) and a Retry publishing button; ready/waiting jobs do not',
  /publishing failed/.test(txt) && /Last attempt: Image provenance refused: FAIL P9/.test(txt) && /Retry publishing/.test(txt)
  && !(await pg.locator(`[data-retry="${P.q}"]`).count()) && (await pg.locator('[data-retry]').count()) === 8 && (await pg.locator(`[data-retry="${IW.q2}"]`).count()) === 1 && (await pg.locator(`[data-retry="${IZ.q2}"]`).count()) === 1 && !(await pg.locator(`[data-retry="${N.q}"]`).count()), txt);
const decideTxt = await pg.locator('#desk-decide').innerText(), autoTxt = await pg.locator('#desk-auto').innerText();
check('R23b the Review Desk keeps what needs the founder apart: failed and waiting jobs under "Needs your decision", jobs on their way under "Publishing automatically" (no buttons there)',
  (await pg.locator('#desk-decide [data-retry]').count()) === 8 && (await pg.locator('#desk-auto [data-retry], #desk-auto [data-pub]').count()) === 0
  && /Plain Publish/.test(autoTxt) && !/Plain Publish/.test(decideTxt) && /need your decision/.test(await pg.locator('.st-kpis').innerText()), autoTxt.slice(0, 300));
const btn = li.locator('[data-retry]');
await btn.click();
check('R24 the first press only asks to confirm (nothing sent)', /Retry publishing to plotnua.ie\?/.test(await btn.innerText()) && fresh().length === 0);
await btn.click(); await pg.waitForTimeout(600);
const warn = await li.locator('[data-pubwarn]').innerText();
check('R25 a refused retry shows a clear message in place', /^Not retried: The submission behind this version is no longer approved/.test(warn) && fresh().length === 0, warn);
const okLi = pg.locator('li', { has: pg.locator(`[data-retry="${B.q}"]`) });
await okLi.locator('[data-retry]').click(); await okLi.locator('[data-retry]').click(); await pg.waitForTimeout(900);
const body = await pg.locator('body').innerText();
check('R26 a successful retry shows "Retry started …" and the job leaves the failed list', /Retry started: plotnua\.ie updates once every check has passed/.test(body)
  && onlyPublish(fresh()) && !(await pg.locator(`[data-retry="${B.q}"]`).count()), body.slice(0, 300));
check('R27 no page errors', errs.length === 0, errs.join(' | '));
await browser.close();

await mf.dispose(); gh.close();
const pass = results.filter(Boolean).length;
console.log(`\nRETRY PUBLISHING · ${results.length} checks, ${pass} passed, ${results.length - pass} failed`);
process.exit(pass === results.length ? 0 : 1);
