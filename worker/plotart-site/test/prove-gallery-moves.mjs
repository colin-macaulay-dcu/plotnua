// Proof for SEO Phase 2 A3 (retired gallery addresses, founder approval 1 Dec 2026), run against both Workers' own code.
// Portraiture -> Being is the approved PERMANENT 301 now that Being is the live gallery (founder approval in principle,
// 4 Dec 2026): any 302, wrong target, chain or missing redirect for a former address fails this proof.
// node worker/plotart-site/test/prove-gallery-moves.mjs
import fs from 'fs'; import { fileURLToPath } from 'url'; import path from 'path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
import { handle, retiredGallery } from '../src/index.js';
import { plotartMove } from '../../plotnua-site/src/index.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// Static assets come from the published source (plotart/), so a destination that is missing, or is itself only a
// redirect, is seen as it would be on plotart.ie.
const SRC = path.join(ROOT, 'plotart');
const ASSETS = { fetch: async (r) => {
  let pathname = decodeURIComponent(new URL(r.url).pathname);
  if (pathname === '/contemporary/index.html') pathname = '/gallery/index.html';
  const p = path.join(SRC, pathname);
  return p.startsWith(SRC + path.sep) && fs.existsSync(p) && fs.statSync(p).isFile()
    ? new Response(fs.readFileSync(p), { status: 200 }) : new Response('not found', { status: 404 });
} };
const env = { ASSETS, INDEXING: 'noindex', ANALYTICS: 'consent' };
const get = async (u, method = 'GET') => handle(new Request(u, { method, redirect: 'manual' }), env);
const LAUNCH = JSON.parse(fs.readFileSync(path.join(ROOT, 'atlas-tools/release/plotart-launch-switches.json'), 'utf8'));
const REDIRECT_PAGE = /http-equiv="refresh"|location\.replace\(/;

// One hop and no chain: the destination answers 200 itself (no further redirect) and is a real page, not a generated
// redirect page.
async function oneHop(form, want) {
  const r = await get('https://plotart.ie' + form);
  ok(r.status === 301 && r.headers.get('location') === want, `${form} -> 301 ${want} (got ${r.status} ${r.headers.get('location')})`);
  if (r.status < 300 || r.status > 399 || !r.headers.get('location')) return;
  const d = await get(r.headers.get('location'));
  const body = d.status === 200 ? await d.text() : '';
  ok(d.status === 200 && !d.headers.get('location') && !REDIRECT_PAGE.test(body),
     `${form}: no chain, the destination answers 200 with a real page (got ${d.status} ${d.headers.get('location') || ''})`);
}

for (const f of ['environment', 'landscape', 'places-and-spaces'])
  for (const form of [`/${f}`, `/${f}/`, `/${f}/index.html`, `/${f}/?utm=x`])
    await oneHop(form, 'https://plotart.ie/spaces/' + (form.includes('?') ? '?utm=x' : ''));

// Portraiture -> Being: the approved permanent 301, in every form (no slash, slash, index.html, query kept, HEAD).
ok(LAUNCH.being_gallery_state === 'open', `Being is open in the shipped launch switches, so the permanent 301 is what ships (got ${LAUNCH.being_gallery_state})`);
for (const form of ['/portraiture', '/portraiture/', '/portraiture/index.html', '/portraiture/?utm=x'])
  await oneHop(form, 'https://plotart.ie/being/' + (form.includes('?') ? '?utm=x' : ''));
let r = await get('https://plotart.ie/portraiture/', 'HEAD');
ok(r.status === 301 && r.headers.get('location') === 'https://plotart.ie/being/', `HEAD /portraiture/ -> 301 /being/ (got ${r.status} ${r.headers.get('location')})`);
r = await get('https://plotart.ie/portraiture/');
ok(r.status !== 302 && r.status !== 307 && r.status !== 308, `/portraiture/ is not a temporary redirect (got ${r.status})`);
const shipped = retiredGallery('/portraiture/');
ok(shipped && shipped.status === 301 && shipped.to === '/being/', 'shipped switches -> /portraiture/ is 301 /being/');
const open = retiredGallery('/portraiture/', { being_gallery_state: 'open' });
ok(open && open.status === 301 && open.to === '/being/', 'Being open -> /portraiture/ becomes 301 /being/');
// Safety fallback kept (founder instruction 1 Dec 2026: never send visitors to an unsuitable destination): were Being ever
// back in preparation, the former address would answer only a TEMPORARY 302 to the figurative collection, never a 301.
const prep = retiredGallery('/portraiture/', { being_gallery_state: 'in_preparation' });
ok(prep && prep.status === 302 && prep.to === '/figurative-art-ireland/', 'Being in preparation (fallback) -> /portraiture/ 302 figurative, never a permanent 301');

// Gallery was the former generic name for Contemporary. It now behaves exactly like every other retired public gallery
// address, while the governed source filename remains gallery/index.html for Studio publishing.
for (const form of ['/gallery', '/gallery/', '/gallery/index.html', '/gallery/?utm=x'])
  await oneHop(form, 'https://plotart.ie/contemporary/' + (form.includes('?') ? '?utm=x' : ''));
const contemporaryMove = retiredGallery('/gallery/');
ok(contemporaryMove && contemporaryMove.status === 301 && contemporaryMove.to === '/contemporary/', 'shipped route -> /gallery/ is 301 /contemporary/');

for (const u of ['/environmental/', '/spaces/', '/contemporary/', '/being/', '/gallery-extra/', '/gallery/x.html', '/environment/x.html', '/artists/environment/', '/portraiture/x.html', '/portraits/'])
  ok(retiredGallery(u) === null, `${u} untouched`);
r = await get('https://plotart.ie/being/');
ok(r.status === 200 && !r.headers.get('location'), `/being/ itself is served (200), not redirected (got ${r.status})`);

const mv = (p, launch) => plotartMove(new URL('https://plotnua.ie' + p), { PLOTART_ADDRESS: 'plotart.ie' }, launch);
ok(mv('/plotart/environment/') === 'https://plotart.ie/spaces/', 'plotnua.ie/plotart/environment/ -> plotart.ie/spaces/ in ONE hop');
ok(mv('/plotart/gallery/?utm=x') === 'https://plotart.ie/contemporary/?utm=x', 'plotnua.ie/plotart/gallery/ -> plotart.ie/contemporary/ in ONE hop, query kept');
for (const form of ['/plotart/portraiture', '/plotart/portraiture/', '/plotart/portraiture/index.html'])
  ok(mv(form) === 'https://plotart.ie/being/', `plotnua.ie${form} -> plotart.ie/being/ in ONE hop (got ${mv(form)})`);
ok(mv('/plotart/portraiture/?utm=x') === 'https://plotart.ie/being/?utm=x', 'plotnua.ie/plotart/portraiture/?utm=x keeps its query');
ok(mv('/plotart/portraiture/', { being_gallery_state: 'in_preparation' }) === 'https://plotart.ie/portraiture/',
   'fallback: while Being is in preparation plotnua.ie keeps the former address (a temporary destination is never fixed by a 301)');
ok(mv('/plotart/artists/ciaran-mccoy/') === 'https://plotart.ie/artists/pigsy/', 'retired artist still one hop');
ok(mv('/plotart/spaces/') === 'https://plotart.ie/spaces/', 'live gallery unchanged');
ok(mv('/plotart/being/') === 'https://plotart.ie/being/', 'Being unchanged');
r = await get('https://plotart.ie/spaces/');
ok(r.status === 200 && /noindex/.test(r.headers.get('x-robots-tag') || ''), 'Spaces still carries the global testing noindex (INDEXING=noindex)');
// the table names exactly the generated former-address pages (build-plotart-galleries.py LEGACY), and every destination exists
const legacy = [...fs.readFileSync(path.join(ROOT, 'atlas-tools/build-plotart-galleries.py'), 'utf8')
  .match(/LEGACY = \{([^}]*)\}/)[1].matchAll(/"([a-z-]+)\/index\.html"/g)].map(m => m[1]).sort();
const table = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/plotart-site/redirects.json'), 'utf8')).galleries;
ok(JSON.stringify(table.map(e => e.from).sort()) === JSON.stringify(legacy), 'redirect table names exactly the LEGACY former addresses');
ok(table.some(e => e.from === 'portraiture' && e.to === 'being'), 'the table sends portraiture to being');
for (const e of table) for (const d of [e.to, e.while_in_preparation].filter(Boolean))
  ok(fs.existsSync(path.join(ROOT, 'plotart', d, 'index.html')), `destination /${d}/ is a published page`);
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
