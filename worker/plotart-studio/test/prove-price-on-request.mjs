// PROVE · "Price on request" in PlotArt Studio (platform rule, founder approval 4 Dec 2026). No server, no database.
//   S1  the Studio preview's price line follows the same rule as the website (atlas-tools/plotart_gallery_pages.price_line)
//       for every availability, with and without a stored price and the artist's choice
//   S2  the artwork preview shows "Price on request" for a withheld price and never the stored figure; a public price
//       still shows as the euro figure
//   S3  the Studio keeps the stored price (the snapshot is the Studio's own record) but the export, which is published as
//       public data, never carries a withheld price; a public price is exported unchanged
//   S4  the publisher accepts the export (plotart_gallery.validate_export) and its withhold_price agrees
//   node worker/plotart-studio/test/prove-price-on-request.mjs
import { execFileSync } from 'node:child_process';
import * as L from '../src/lib.js';
import { priceLine, artworkBody } from '../src/render.js';

const ROOT = new URL('../../..', import.meta.url).pathname;
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 500)}]` : ''}`); };
const py = (code, input) => execFileSync('python3', ['-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(ROOT + 'atlas-tools')})\n${code}`],
  { input: JSON.stringify(input), encoding: 'utf8' });
console.log('PROVE · Price on request (Studio)');

// S1 one rule, two copies
const cases = [];
for (const availability of ['available', 'reserved', 'sold', 'not_for_sale'])
  for (const price_eur of [null, 375, 16000])
    for (const price_on_request of [false, true]) cases.push({ availability, price_eur, price_on_request });
const pyLines = JSON.parse(py('import plotart_gallery_pages as P\nprint(json.dumps([P.price_line(w) for w in json.load(sys.stdin)]))', cases));
const diff = cases.filter((w, i) => priceLine(w) !== pyLines[i]);
check(`S1 the Studio preview and the website give the same price line (${cases.length} cases)`, !diff.length, JSON.stringify(diff));
check('S1 a withheld price reads "Price on request" (stored value 1 or true)',
  priceLine({ availability: 'available', price_eur: 375, price_on_request: 1 }) === 'Price on request'
  && priceLine({ availability: 'available', price_eur: 375, price_on_request: true }) === 'Price on request'
  && priceLine({ availability: 'available', price_eur: 375, price_on_request: 0 }) === '€375');

// S2 the artwork preview
const img = { id: 'i1', role: 'main', format: 'jpeg', alt: 'A work', photographer: 'self', sha256: 'x', w: 1600, h: 1200, variants: {} };
const artist = { slug: 'test-artist', display_name: 'Test Artist', practice: 'Painter', medium: 'painting' };
const work = (id, price_eur, price_on_request) => ({ id, slug: id, title: 'Work ' + id, year: 2025, medium: 'Oil on canvas', h_cm: 50, w_cm: 40,
  price_eur, price_on_request, availability: 'available', description: 'A description.', images: [img] });
const held = work('held', 16000, true), open = work('open', 2750, false);
const p = { artist, works: [held, open] };
let heldDoc = '', openDoc = '';
try { heldDoc = artworkBody(p, held, null, open); openDoc = artworkBody(p, open, held, null); } catch (e) { heldDoc = 'ERROR ' + e.message; }
check('S2 the preview of a withheld price shows "Price on request" and not the stored figure',
  heldDoc.includes('Price on request') && !/16,000|16000/.test(heldDoc), heldDoc.slice(0, 300));
check('S2 the preview of a public price shows the euro figure', openDoc.includes('€2,750'), openDoc.slice(0, 300));

// S3 the Studio keeps the price; the export withholds it
const snap = L.snapshot({ id: 'a1', slug: 'test-artist', display_name: 'Test Artist', practice: 'Painter', medium: 'painting', county: 'Galway', county_public: 1,
    statement: 'I paint the light on the western shore, in oils, slowly and in layers, over many seasons.',
    bio: 'Test Artist is a painter working in the west of Ireland, showing work in group and solo exhibitions since 2010.' },
  [{ id: 'wheld1', slug: 'held', title: 'Held', medium: 'Oil', h_cm: 50, w_cm: 40, price_eur: 16000, price_on_request: 1, availability: 'available', ord: 1, archived: 0, description: 'Oil on linen, painted over a winter.', ai_involvement: 'none', year: 2025 },
   { id: 'wopen1', slug: 'open', title: 'Open', medium: 'Oil', h_cm: 50, w_cm: 40, price_eur: 2750, price_on_request: 0, availability: 'available', ord: 2, archived: 0, description: 'Oil on linen, painted over a winter.', ai_involvement: 'none', year: 2025 }],
  [{ id: 'm1', artwork_id: 'wheld1', role: 'main', ord: 0, format: 'jpeg', alt: 'The painting, seen whole', photographer: 'self', sha256: 'x' },
   { id: 'm2', artwork_id: 'wopen1', role: 'main', ord: 0, format: 'jpeg', alt: 'The painting, seen whole', photographer: 'self', sha256: 'y' }]);
const sHeld = snap.works.find(w => w.id === 'wheld1'), sOpen = snap.works.find(w => w.id === 'wopen1');
check('S3 the Studio record keeps the artist\'s stored price', sHeld && sHeld.price_eur === 16000 && sHeld.price_on_request === true, JSON.stringify(sHeld));
const exp = L.exportGallery(snap, { version: 3, approvedAt: '2026-12-04T20:00:00.000Z', licenceVersion: 'PA-GPIL-2026-11', licenceAcceptedAt: '2026-11-05T17:00:00.000Z', artistId: 'a1' });
const eHeld = exp.works.find(w => w.id === 'wheld1'), eOpen = exp.works.find(w => w.id === 'wopen1');
check('S3 the export carries no withheld price and keeps the artist\'s choice', eHeld.price_eur === null && eHeld.price_on_request === true, JSON.stringify(eHeld));
check('S3 a public price is exported unchanged', eOpen.price_eur === 2750 && eOpen.price_on_request === false, JSON.stringify(eOpen));
check('S3 the export never contains the withheld figure anywhere', !JSON.stringify(exp).includes('16000'));

// S4 the publisher's side
const v = py(`import plotart_gallery as G
g = json.load(sys.stdin)
try:
    G.validate_export(g); ok = "OK"
except G.Refused as e:
    ok = "REFUSED " + str(e)
w = [G.withhold_price(x)["price_eur"] for x in g["works"]]
print(json.dumps([ok, w]))`, exp);
const [verdict, prices] = JSON.parse(v);
check('S4 the publisher accepts the export and withholds nothing more', verdict === 'OK' && prices[0] === null && prices[1] === 2750, v);

const passed = results.filter(Boolean).length;
console.log(`STUDIO PRICE ON REQUEST · ${results.length} checks, ${passed} passed, ${results.length - passed} failed`);
process.exit(passed === results.length ? 0 : 1);
