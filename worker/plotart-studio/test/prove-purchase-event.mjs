// PlotArt · GA4 confirmed-sale ("purchase") event (development 4 Dec 2026, non-production). Proves that the event is built
// only for a sale the Studio has confirmed, that the browser script never sends it without statistics consent (the same
// test as begin_checkout), that it carries no personal data even if the page were to carry more, and that it is not wired
// to any page.
//   node test/prove-purchase-event.mjs
// Local only: a stub window and document in a fresh VM context. No network, no Google, no Stripe.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..') + '/';
const ROOT = join(HERE, '..', '..') + '/';
let pass = 0, fail = 0;
const check = (n, ok, info) => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${ok || info === undefined ? '' : '  ' + JSON.stringify(info).slice(0, 300)}`); };
const E = await import(HERE + 'src/sale-event.js');

// A paid order row as the Studio stores it, with every kind of personal or linkable detail present.
const PERSONAL = ['buyer@example.invalid', 'Jane Buyer', 'PA-O-261204-ABC123', 'PA-B-261204-XYZ789', 'PA-E-261204-0001', 'cs_test_a1', 'pi_test_b2', 'ch_test_c3', 'acct_test_d4', 'tok' + '0'.repeat(45), 'A. Artist', '12 Main Street'];
const paid = (x = {}) => ({ id: 'o_1', reference: PERSONAL[2], enquiry_ref: PERSONAL[4], artist_id: 'ar_1', artwork_id: 'aw_123', status: 'paid', payment_status: 'paid', paid_at: '2026-12-04T10:00:00Z',
  currency: 'eur', artwork_cents: 100000, delivery_cents: 5000, commission_bp: 1500, commission_cents: 15000, buyer_email: PERSONAL[0], buyer_token_hash: PERSONAL[9],
  payment_intent: PERSONAL[6], charge_id: PERSONAL[7], provider_account: PERSONAL[8], seller: JSON.stringify({ name: PERSONAL[10], address: PERSONAL[11] }),
  delivery: JSON.stringify({ recipient: PERSONAL[1], address: PERSONAL[11] }), ...x });

console.log('— PE1 built only for a Studio-confirmed sale');
for (const [n, x] of [['draft', { status: 'draft', payment_status: 'none' }], ['quoted', { status: 'quoted', payment_status: 'none' }],
  ['checkout open (returned from Stripe, not yet confirmed)', { status: 'checkout_open', payment_status: 'open' }], ['payment failed', { status: 'payment_failed', payment_status: 'failed' }],
  ['expired', { status: 'expired', payment_status: 'none' }], ['cancelled', { status: 'cancelled', payment_status: 'none' }],
  ['refund pending', { status: 'refund_pending' }], ['refunded', { status: 'refunded', payment_status: 'refunded' }], ['disputed', { status: 'disputed' }],
  ['partly refunded', { payment_status: 'partially_refunded' }], ['paid with no recorded payment time', { paid_at: null }], ['not in euro', { currency: 'gbp' }], ['no artwork id', { artwork_id: null }]])
  check(`PE1 ${n}: no event`, E.confirmedSaleEvent(paid(x)) === null && E.confirmedSaleTag(paid(x)) === '');
check('PE1 a basket with one line not yet confirmed: no event', E.confirmedSaleEvent([paid(), paid({ artwork_id: 'aw_2', status: 'checkout_open', payment_status: 'open' })]) === null);
check('PE1 nothing, or an empty list: no event', E.confirmedSaleEvent(null) === null && E.confirmedSaleEvent([]) === null);
for (const s of ['paid', 'dispatched', 'delivered', 'closed']) check(`PE1 confirmed and ${s}: event built`, !!E.confirmedSaleEvent(paid({ status: s })));

console.log('— PE2 the event carries no personal data');
const ev = E.confirmedSaleEvent(paid()), evB = E.confirmedSaleEvent([paid(), paid({ artwork_id: 'aw_456', artwork_cents: 25000, delivery_cents: 0 })]);
check('PE2a exact allowlisted shape: currency, value (artworks), shipping (delivery), items of artwork id, price, quantity',
  JSON.stringify(ev) === JSON.stringify({ currency: 'EUR', value: 1000, shipping: 50, items: [{ item_id: 'aw_123', price: 1000, quantity: 1 }] }), ev);
check('PE2b a two-artwork basket: both artworks, summed value and shipping', JSON.stringify(evB) === JSON.stringify({ currency: 'EUR', value: 1250, shipping: 50, items: [{ item_id: 'aw_123', price: 1000, quantity: 1 }, { item_id: 'aw_456', price: 250, quantity: 1 }] }), evB);
const leak = s => PERSONAL.filter(p => s.includes(p)).concat(/@|transaction_id|user_id|email|commission/i.test(s) ? ['pattern'] : []);
check('PE2c no email, name, address, token, order, basket or enquiry reference, Stripe id, seller name, commission or transaction id', leak(JSON.stringify([ev, evB])).length === 0, leak(JSON.stringify([ev, evB])));
const tag = E.confirmedSaleTag(paid({ artwork_id: 'aw_1' }));
check('PE2d the page data block is non-executable JSON, marked Studio-confirmed, with no personal data', /^<script type="application\/json" data-pa-confirmed-sale>\{"confirmed":"studio","event":/.test(tag) && leak(tag).length === 0);

console.log('— PE3 the browser script: consent-gated exactly like begin_checkout');
function runPage({ gtag = true, paConsent, Cookiebot, data = { confirmed: 'studio', event: ev }, raw = null, storage = {} } = {}) {
  const calls = [], writes = [];
  const sessionStorage = { getItem: k => (k in storage ? storage[k] : null), setItem: (k, v) => { storage[k] = v; writes.push(k); } };
  const win = { sessionStorage };
  if (gtag) win.gtag = (...a) => calls.push(a);
  if (paConsent !== undefined) win.paConsent = paConsent;
  if (Cookiebot !== undefined) win.Cookiebot = Cookiebot;
  const text = raw !== null ? raw : data === null ? null : JSON.stringify(data);
  const document = { querySelector: sel => (text !== null && /data-pa-confirmed-sale/.test(sel) ? { textContent: text } : null) };
  win.window = win; win.document = document;
  vm.runInNewContext(E.PURCHASE_SCRIPT, { window: win, document });
  return { calls, writes, storage, win };
}
const none = [
  ['no GA4 tag on the page (the checkout origin today)', { gtag: false, paConsent: { statistics: true } }],
  ['GA4 tag but no consent signal at all', {}],
  ['statistics not yet chosen (paConsent.statistics null)', { paConsent: { statistics: null } }],
  ['statistics refused (paConsent.statistics false)', { paConsent: { statistics: false } }],
  ['a non-boolean "true" is not consent', { paConsent: { statistics: 'true' } }],
  ['Cookiebot statistics false', { Cookiebot: { consent: { statistics: false } } }],
  ['Cookiebot present without a consent object', { Cookiebot: {} }],
];
for (const [n, o] of none) {
  const r = runPage(o);
  check(`PE3 ${n}: nothing sent, nothing stored`, r.calls.length === 0 && r.writes.length === 0, r.calls);
}
const yes = runPage({ paConsent: { statistics: true } });
check('PE3 statistics allowed (paConsent): exactly one GA4 "purchase" event', yes.calls.length === 1 && yes.calls[0][0] === 'event' && yes.calls[0][1] === 'purchase');
check('PE3 statistics allowed (Cookiebot): exactly one event', runPage({ Cookiebot: { consent: { statistics: true } } }).calls.length === 1);
const fired = JSON.stringify(yes.calls[0] && yes.calls[0][2]);
check('PE3 what is sent equals the allowlisted event', fired === JSON.stringify(ev), fired);
const basketSrc = readFileSync(ROOT + 'plotart/assets/pa-basket.js', 'utf8');
const pred = s => (s.match(/typeof (?:window|w)\.gtag === 'function' && !*\(*\((?:window|w)\.Cookiebot[^\n]*?statistics === true\)\)?/) || [''])[0].replace(/window\./g, 'w.').replace(/!!\(/, '(').replace(/\)\)\)$/, '))');
check('PE3 the consent test is the same expression as begin_checkout in pa-basket.js', pred(basketSrc) && pred(basketSrc) === pred(E.PURCHASE_SCRIPT), [pred(basketSrc), pred(E.PURCHASE_SCRIPT)]);

console.log('— PE4 never fires without a Studio confirmation, and never passes on personal data');
check('PE4 no data block on the page: nothing sent', runPage({ paConsent: { statistics: true }, data: null }).calls.length === 0);
check('PE4 a data block not marked as Studio-confirmed: nothing sent', runPage({ paConsent: { statistics: true }, data: { confirmed: 'stripe_return', event: ev } }).calls.length === 0);
check('PE4 an unreadable data block: nothing sent, no error', runPage({ paConsent: { statistics: true }, raw: '{not json' }).calls.length === 0);
const dirty = { confirmed: 'studio', event: { ...ev, transaction_id: PERSONAL[2], email: PERSONAL[0], user_id: PERSONAL[1], user_data: { email_address: PERSONAL[0] }, affiliation: PERSONAL[10],
  items: [{ ...ev.items[0], item_name: PERSONAL[1], item_brand: PERSONAL[10], coupon: PERSONAL[9] }] } };
const d = runPage({ paConsent: { statistics: true }, data: dirty });
check('PE4 a data block carrying extra personal fields: the sent event is rebuilt from the allowlist and contains none of them',
  d.calls.length === 1 && JSON.stringify(d.calls[0][2]) === JSON.stringify(ev) && leak(JSON.stringify(d.calls)).length === 0, d.calls);
check('PE4 an item id that is not an artwork id (e.g. an email) is refused: nothing sent',
  runPage({ paConsent: { statistics: true }, data: { confirmed: 'studio', event: { ...ev, items: [{ item_id: PERSONAL[0], price: 10 }] } } }).calls.length === 0);
const store = {};
runPage({ paConsent: { statistics: true }, storage: store });
const again = runPage({ paConsent: { statistics: true }, storage: store });
check('PE4 a reload in the same session does not send it twice; the session marker holds only artwork ids', again.calls.length === 0 && Object.keys(store).join() === 'pa-purchase:aw_123');

console.log('— PE5 not wired to any page; the checkout pages stay script-free');
const src = readdirSync(HERE + 'src').filter(f => f.endsWith('.js') && f !== 'sale-event.js').map(f => readFileSync(HERE + 'src/' + f, 'utf8')).join('\n');
check('PE5a no Worker module imports sale-event.js or serves PURCHASE_SCRIPT', !/sale-event|PURCHASE_SCRIPT|confirmedSaleTag/.test(src));
check("PE5b the checkout pages' Content-Security-Policy still allows no script", /'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self';/.test(readFileSync(HERE + 'src/checkout-public.js', 'utf8'))
  && !/script-src/.test(readFileSync(HERE + 'src/checkout-public.js', 'utf8')));
check('PE5c no PlotArt page loads a purchase script', !readdirSync(ROOT + 'plotart/assets').some(f => /purchase/i.test(f)));

console.log(`\nPURCHASE EVENT · ${pass + fail} checks, ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
