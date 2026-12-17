// PROVE · Everyday follows PlotArt's founder-controlled gallery model. Synthetic local Worker/D1 only.
//   node test/prove-everyday.mjs
import { readFileSync } from 'node:fs';
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { seedPublished } from './seed.mjs';

const out = [];
const check = (name, pass, detail = '') => { out.push(!!pass); console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : `  [${String(detail).slice(0, 500)}]`}`); };
const S = await start({ port: 8862 });
const call = async (method, path, email, body, pipeline = false) => {
  const headers = { 'X-Studio': '1', 'Content-Type': 'application/json' };
  if (pipeline) headers.Authorization = `Bearer ${PIPELINE_TOKEN}`;
  else if (email) headers['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await S.mf.dispatchFetch(S.url + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let json = {}; try { json = JSON.parse(text); } catch { /* html */ }
  return { status: r.status, json, text };
};
const membership = id => S.db.prepare("SELECT * FROM gallery_memberships WHERE artist_id=? AND gallery_id='everyday'").bind(id).first();
const publicEveryday = async () => (await call('GET', '/api/pipeline/galleries', null, undefined, true)).json.galleries.find(g => g.gallery === 'everyday');

console.log('PROVE · Everyday · founder-controlled curation');
await seedPublished(S.db, { id: 'aone', slug: 'one-test', email: 'one@example.test', name: 'One Test', works: 2 });
await seedPublished(S.db, { id: 'atwo', slug: 'two-test', email: 'two@example.test', name: 'Two Test', works: 2 });

let r = await call('GET', '/api/admin/galleries', FOUNDER);
check('E1 Everyday is installed and open without the old consent tables', r.status === 200 && r.json.everyday_installed === true && r.json.galleries.find(g => g.gallery_id === 'everyday').status === 'open', JSON.stringify(r.json));

r = await call('POST', '/api/admin/galleries/everyday/members', FOUNDER, { artist_id: 'aone', source: 'founder_curation' });
let m = await membership('aone');
check('E2 a founder selection is live immediately, not a pending invitation', r.status === 200 && m.state === 'live' && m.founder_placed_at && m.artist_accepted_at, JSON.stringify([r.json, m]));
check('E3 the artist is immediately available to the public publisher', JSON.stringify((await publicEveryday()).artists) === '["one-test"]', JSON.stringify(await publicEveryday()));

r = await call('GET', '/api/galleries', 'one@example.test');
const artistGallery = r.json.galleries.find(g => g.gallery_id === 'everyday');
check('E4 the artist sees ordinary live membership, not a pending invitation', artistGallery.state === 'live' && artistGallery.source === 'founder_curation', JSON.stringify(artistGallery));
r = await call('POST', '/api/everyday/consent', 'one@example.test', { accept: true });
check('E5 the obsolete separate Everyday acceptance endpoint cannot create a new consent task', r.status === 409 && /no longer needs a separate artist acceptance/i.test(r.json.error), JSON.stringify(r.json));

r = await call('POST', '/api/galleries/everyday/withdraw', 'one@example.test');
check('E6 the artist retains the right to leave and disappears from the publisher', r.status === 200 && (await membership('aone')).state === 'withdrawn' && (await publicEveryday()).artists.length === 0);
r = await call('POST', '/api/galleries/everyday/request', 'one@example.test');
check('E7 the artist can ask to rejoin; that request waits for the founder', r.status === 200 && (await membership('aone')).state === 'artist_accepted');
r = await call('POST', '/api/admin/galleries/everyday/members/aone/approve', FOUNDER);
check('E8 approving the artist request makes the membership live at once', r.status === 200 && (await membership('aone')).state === 'live');

r = await call('POST', '/api/admin/galleries/everyday/placement', FOUNDER, { artist_ids: ['atwo'], place: true });
check('E9 bulk founder curation is also direct and both artists publish', r.status === 200 && (await membership('atwo')).state === 'live' && JSON.stringify((await publicEveryday()).artists.sort()) === '["one-test","two-test"]', JSON.stringify(r.json));

const audit = (await S.db.prepare("SELECT action, role, detail FROM audit WHERE artist_id='atwo' ORDER BY rowid").all()).results;
check('E10 the founder decision is auditable as a placement, not an artist acceptance', audit.some(a => a.action === 'gallery_membership_placed' && a.role === 'founder') && !audit.some(a => a.action === 'everyday_consent_accepted'), JSON.stringify(audit));

const root = new URL('../../../', import.meta.url).pathname;
const css = readFileSync(root + 'plotart/assets/plotart-featured.css', 'utf8');
const admin = readFileSync(new URL('../ui/admin.js', import.meta.url), 'utf8');
const cardAt = admin.indexOf('return `<section class="st-card st-cu"'), noticeAt = admin.indexOf('${pubLine(x, dirtyC, pendingC)}', cardAt), listAt = admin.indexOf('st-cu-list', cardAt);
check('E11 two opening artists use the two-column row, and the draft/live warning appears before the arrangement', /\.pa-op-row\.n-2\s*\{\s*grid-template-columns:repeat\(2,/.test(css) && cardAt >= 0 && noticeAt > cardAt && noticeAt < listAt, JSON.stringify({ cardAt, noticeAt, listAt }));

await S.mf.dispose();
if (out.every(Boolean)) console.log(`PASS · ${out.length}/${out.length}`); else { console.error(`FAIL · ${out.filter(Boolean).length}/${out.length}`); process.exitCode = 1; }
