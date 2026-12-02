// PROVE · PlotArt Studio · founder-managed onboarding (founder instruction, 2 Dec 2026, 17:31; migration 0039).
// The founder prepares a first-time artist's draft at their written request, through the artist's own routes and checks;
// the artist still accepts the agreements themselves; the founder still approves. Synthetic artists only; local Miniflare.
//   node test/prove-managed-onboarding.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start, token, FOUNDER } from './local.mjs';
import { acceptAgreement } from './agree.mjs';

const results = []; const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 400)}]` : ''}`); };
console.log('PROVE · PlotArt Studio · founder-managed onboarding (2 Dec 2026)');
const TMP = mkdtempSync(join(tmpdir(), 'pa-mo-'));
execFileSync('python3', ['-c', `
import sys, random
from PIL import Image, ImageDraw
for i in range(3):
    r = random.Random(4100 + i); im = Image.new("RGB", (3000, 2400), tuple(r.randrange(40, 200) for _ in range(3))); d = ImageDraw.Draw(im)
    for _ in range(25):
        x, y = r.randrange(3000), r.randrange(2400); d.ellipse((x, y, x + r.randrange(200, 900), y + r.randrange(200, 900)), outline=tuple(r.randrange(256) for _ in range(3)), width=18)
    im.save(f"{sys.argv[1]}/m{i}.jpg", "JPEG", quality=90)
`, TMP]);
const pic = n => readFileSync(join(TMP, `m${n}.jpg`));

const { mf, url, db } = await start({ port: 8893 });
const call = async (method, path, who, body, raw) => {
  const h = { 'X-Studio': '1' }; if (who) h['Cf-Access-Jwt-Assertion'] = token(who); if (!raw) h['Content-Type'] = 'application/json';
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: raw || (body === undefined ? undefined : JSON.stringify(body)) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* */ } return { s: r.status, j, t };
};
const audits = async (id) => (await db.prepare('SELECT actor, role, action, detail FROM audit WHERE artist_id = ? ORDER BY id').bind(id).all()).results;
const KEV = 'kev@example.test', OTHER = 'oth@example.test';

// account created without the automatic invitation; the founder writes personally
let r = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Kev Managed', email: KEV, programme: 'founding', invite: 'no' });
check('M0 an invite flag other than true/false is refused before anything is created', r.s === 400 && !(await db.prepare('SELECT id FROM artists WHERE email=?').bind(KEV).first()), r.t);
r = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Kev Managed', email: KEV, programme: 'founding', invite: false });
const kid = r.j.id;
check('M1 the founder can create the account without the standard invitation (recorded as withheld)',
  r.s === 200 && r.j.invitation_withheld === true && r.j.invitation_sent === false && (await audits(kid)).some(a => a.action === 'invitation_withheld'), r.t);
const oid = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Oth Artist', email: OTHER, programme: 'founding', invite: false })).j.id;
const M = (id, path) => `/api/admin/managed/${id}${path}`;

r = await call('PUT', M(kid, '/api/me/profile'), FOUNDER, { bio: 'A synthetic artist whose first gallery the founder prepares at their written request.' });
check('M2 nothing can be prepared until the artist’s written request is recorded', r.s === 409 && /written request/.test(r.t), r.t);
r = await call('POST', M(kid, '/enable'), FOUNDER, { authority: 'short' });
check('M3 the written request must be recorded in words (10–500 characters)', r.s === 400, r.t);
r = await call('POST', M(kid, '/enable'), FOUNDER, { authority: 'Email from the artist’s gallery, 2 Dec 2026: please prepare the gallery for us' });
check('M4 recording the written request switches managed onboarding on for that artist only, audited',
  r.s === 200 && r.j.enabled && (await audits(kid)).some(a => a.action === 'managed_onboarding_enabled' && a.role === 'founder'), r.t);
r = await call('PUT', M(oid, '/api/me/profile'), FOUNDER, { bio: 'This should never be saved for an artist who did not ask for it.' });
check('M5 another artist who has not asked stays untouched', r.s === 409 && !(await db.prepare('SELECT bio FROM artists WHERE id=?').bind(oid).first()).bio, r.t);
r = await call('GET', M(kid, ''), KEV);
check('M6 an artist (any non-founder) cannot use managed onboarding', r.s === 403, r.t);

// the founder prepares the draft through the artist's own routes
const bio = 'A synthetic artist whose first gallery the founder prepares at their written request, through the usual checks.';
r = await call('PUT', M(kid, '/api/me/profile'), FOUNDER, { bio, medium: 'mixed_media', practice: 'Painter', website: 'https://example.test' });
const wid = (await call('POST', M(kid, '/api/artworks'), FOUNDER, {})).j.id;
const pw = await call('PUT', M(kid, `/api/artworks/${wid}`), FOUNDER, { title: 'Managed One', medium: 'Mixed media on canvas', h_cm: 120, w_cm: 150, price_on_request: true, ai_involvement: 'none' });
const up = await call('PUT', M(kid, `/api/artworks/${wid}/images?role=main`), FOUNDER, undefined, pic(0));
const iid = up.j.id;
const pd = await call('PATCH', M(kid, `/api/images/${iid}`), FOUNDER, { alt: 'A synthetic painting of overlapping circles', photographer: 'other_with_permission', photo_credit: 'Example Gallery' });
const w2 = (await call('POST', M(kid, '/api/artworks'), FOUNDER, {})).j.id;
await call('PUT', M(kid, `/api/artworks/${w2}`), FOUNDER, { title: 'Managed Two', medium: 'Mixed media on canvas', h_cm: 120, w_cm: 100, price_on_request: true, ai_involvement: 'none' });
await call('PUT', M(kid, `/api/artworks/${w2}/images?role=main`), FOUNDER, undefined, pic(1)).then(x => call('PATCH', M(kid, `/api/images/${x.j.id}`), FOUNDER, { alt: 'A second synthetic painting of circles', photographer: 'other_with_permission', photo_credit: 'Example Gallery' }));
const ord = await call('POST', M(kid, '/api/artworks/order'), FOUNDER, { ids: [w2, wid] });
const asArtist = await call('GET', '/api/artworks', KEV);
const me = await call('GET', '/api/me', KEV);
check('M7 the founder prepares profile, artworks, photographs, photograph details and order through the artist’s own routes; the artist sees exactly that draft',
  r.s === 200 && pw.s === 200 && up.s === 200 && pd.s === 200 && ord.s === 200 && me.j.artist && me.j.artist.bio === bio
  && asArtist.j.works.map(w => w.title).join('|') === 'Managed Two|Managed One' && asArtist.j.works[1].images[0].photo_credit === 'Example Gallery',
  JSON.stringify({ r: r.s, pw: pw.t.slice(0, 120), up: up.t.slice(0, 200), pd: pd.s, ord: ord.t.slice(0, 120), works: (asArtist.j.works || []).map(w => w.title) }));
const big = await call('PUT', M(kid, `/api/artworks/${w2}/images?role=view`), FOUNDER, undefined, Buffer.from('not an image at all'));
check('M8 the same image checks apply to the founder’s uploads (a non-image is refused)', big.s >= 400 || (big.j && big.j.ok === false), big.t);
const all1 = await audits(kid), a1 = all1.slice(all1.findIndex(a => a.action === 'managed_onboarding_enabled') + 1);
check('M9 every managed change is recorded under the founder’s address, marked for the artist, never as the artist',
  a1.length >= 4 && a1.every(a => a.actor === FOUNDER && a.role === 'founder' && JSON.parse(a.detail || '{}').managed_for === kid) && !a1.some(a => a.role === 'artist'),
  JSON.stringify(a1.map(a => [a.actor, a.role, a.action])));

// never the artist's own choices or agreements
const refusedRoutes = [
  ['POST', '/api/agreement/accept', { accept: true }],
  ['GET', '/api/agreement', undefined],
  ['POST', `/api/artworks/${wid}/availability`, { availability: 'sold' }],
  ['PUT', '/api/me/commissions', { open: true }],
  ['PUT', '/api/opportunities', {}],
  ['PUT', '/api/me/location', {}],
  ['GET', '/api/checkout/basket', undefined],
  ['POST', '/api/submit/withdraw', {}],
];
const rr = [];
for (const [meth, path, b] of refusedRoutes) rr.push((await call(meth, M(kid, path), FOUNDER, b)).s);
check('M10 agreements, availability, commissions, opportunities, location, checkout and withdrawal are never reachable this way',
  rr.every(s => s === 403) && !(await db.prepare("SELECT COUNT(*) n FROM agreement_acceptances WHERE artist_id = ?").bind(kid).first().catch(() => ({ n: 0 }))).n, JSON.stringify(rr));

// submission: needs the artist's own acceptance first
r = await call('POST', M(kid, '/api/submit'), FOUNDER, {});
check('M11 the founder cannot submit before the artist has accepted the agreement and licence in their own Studio',
  r.s === 422 && JSON.stringify(r.j.problems || '').length > 2 && !(await db.prepare("SELECT id FROM submissions WHERE artist_id=?").bind(kid).first()), r.t);
const ag = await acceptAgreement(mf, url, KEV);
check('M12 the artist accepts the agreement and licence themselves (their own session)', ag.s === 200, JSON.stringify(ag.j));
r = await call('POST', M(kid, '/api/submit'), FOUNDER, {});
const sub = await db.prepare("SELECT id, status, tier FROM submissions WHERE artist_id=?").bind(kid).first();
check('M13 once accepted, the founder can submit the prepared draft for review (recorded under the founder)',
  r.s === 200 && sub && sub.status === 'pending' && (await audits(kid)).some(a => a.action === 'submit' && a.role === 'founder'), r.t);
const dec = await call('POST', `/api/admin/submissions/${sub.id}/decision`, FOUNDER, { decision: 'approve' });
r = await call('PUT', M(kid, '/api/me/profile'), FOUNDER, { bio: bio + ' Changed after publication.' });
check('M14 publication still needs the founder’s approval; once published, the artist’s Studio is theirs alone (managed changes refused)',
  dec.s === 200 && r.s === 409 && /published/.test(r.t), `${dec.t.slice(0, 200)} ${r.t}`);
r = await call('POST', M(kid, '/enable'), FOUNDER, { authority: 'Trying to switch it on again after publication' });
check('M15 managed onboarding cannot be switched on for a published artist', r.s === 409, r.t);

await mf.dispose();
const ok = results.filter(Boolean).length;
console.log(`\n${ok}/${results.length} passed${ok === results.length ? '' : ' — FAILURES'}`);
process.exit(ok === results.length ? 0 : 1);
