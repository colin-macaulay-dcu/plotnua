// Proof for SEO Phase 2 A3 (retired gallery addresses, founder approval 1 Dec 2026), run against both Workers' own code.
// node worker/plotart-site/test/prove-gallery-moves.mjs
import fs from 'fs'; import { fileURLToPath } from 'url'; import path from 'path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
import { handle, retiredGallery } from '../src/index.js';
import { plotartMove } from '../../plotnua-site/src/index.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ASSETS = { fetch: async (r) => new Response('x', { status: 200 }) };
const env = { ASSETS, INDEXING: 'noindex', ANALYTICS: 'consent' };
const get = async (u) => handle(new Request(u, { redirect: 'manual' }), env);
for (const f of ['environment', 'landscape', 'places-and-spaces'])
  for (const form of [`/${f}`, `/${f}/`, `/${f}/index.html`, `/${f}/?utm=x`]) {
    const r = await get('https://plotart.ie' + form);
    const want = 'https://plotart.ie/spaces/' + (form.includes('?') ? '?utm=x' : '');
    ok(r.status === 301 && r.headers.get('location') === want, `${form} -> 301 ${want} (got ${r.status} ${r.headers.get('location')})`);
  }
let r = await get('https://plotart.ie/portraiture/');
ok(r.status === 302 && r.headers.get('location') === 'https://plotart.ie/figurative-art-ireland/', `/portraiture/ while Being in preparation -> 302 figurative (got ${r.status} ${r.headers.get('location')})`);
const open = retiredGallery('/portraiture/', { being_gallery_state: 'open' });
ok(open && open.status === 301 && open.to === '/being/', 'Being open -> /portraiture/ becomes 301 /being/');
for (const u of ['/environmental/', '/spaces/', '/gallery/', '/environment/x.html', '/artists/environment/'])
  ok(retiredGallery(u) === null, `${u} untouched`);
const mv = (p) => plotartMove(new URL('https://plotnua.ie' + p), { PLOTART_ADDRESS: 'plotart.ie' });
ok(mv('/plotart/environment/') === 'https://plotart.ie/spaces/', 'plotnua.ie/plotart/environment/ -> plotart.ie/spaces/ in ONE hop');
ok(mv('/plotart/portraiture/') === 'https://plotart.ie/portraiture/', 'plotnua.ie/plotart/portraiture/ keeps its address (temporary destination not fixed by a 301)');
ok(mv('/plotart/artists/ciaran-mccoy/') === 'https://plotart.ie/artists/pigsy/', 'retired artist still one hop');
ok(mv('/plotart/spaces/') === 'https://plotart.ie/spaces/', 'live gallery unchanged');
r = await get('https://plotart.ie/spaces/');
ok(r.status === 200 && /noindex/.test(r.headers.get('x-robots-tag') || ''), 'Spaces still carries the global testing noindex (INDEXING=noindex)');
// the table names exactly the generated former-address pages (build-plotart-galleries.py LEGACY), and every destination exists
const legacy = [...fs.readFileSync(path.join(ROOT, 'atlas-tools/build-plotart-galleries.py'), 'utf8')
  .match(/LEGACY = \{([^}]*)\}/)[1].matchAll(/"([a-z-]+)\/index\.html"/g)].map(m => m[1]).sort();
const table = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/plotart-site/redirects.json'), 'utf8')).galleries;
ok(JSON.stringify(table.map(e => e.from).sort()) === JSON.stringify(legacy), 'redirect table names exactly the LEGACY former addresses');
for (const e of table) for (const d of [e.to, e.while_in_preparation].filter(Boolean))
  ok(fs.existsSync(path.join(ROOT, 'plotart', d, 'index.html')), `destination /${d}/ is a published page`);
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
