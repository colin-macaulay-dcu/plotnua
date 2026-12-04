// PlotArt managed checkout · KLARNA SWITCH (Stage 2, K2; development 4 Dec 2026, non-production). Proves that the switch is
// off by default and set by no configuration, that switched off every Checkout Session is card only and byte-identical to
// the card-only pilot, and that switched on Klarna is added ONLY to an eligible single-artwork, consumer, commission-bearing
// quote within Klarna's Irish limits: never the basket or multi-artist orders, Art for Hire or rentals, B2B, or Founding
// (commission-free) orders. Also proves that Fee Model B still reads a Klarna payment's fee and VAT, and that no page or
// public text carries Klarna or financing wording.
//   node test/prove-klarna-switch.mjs
// Local only: fetch is replaced, so nothing is sent to Stripe. No keys are needed (a dummy TEST-format key only).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..') + '/';
const ROOT = join(HERE, '..', '..') + '/';
let pass = 0, fail = 0;
const check = (n, ok, info) => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${ok || info === undefined ? '' : '  ' + JSON.stringify(info).slice(0, 300)}`); };
const S = await import(HERE + 'src/stripe.js');
const PM = await import(HERE + 'src/payment-methods.js');
const C = await import(HERE + 'src/checkout.js');

// ---- a capturing fetch (no network)
const sent = [];
globalThis.fetch = async (url, init = {}) => { sent.push({ url: String(url), body: init.body || '' }); return new Response(JSON.stringify({ id: 'cs_test_x', object: 'checkout.session', livemode: false, url: 'https://checkout.stripe.com/x', amount_total: null }), { status: 200 }); };
const ENV = { ENVIRONMENT: 'test', STRIPE_SECRET_KEY: 'sk_test_dummy0000' };
const ON = { ...ENV, CHECKOUT_KLARNA: 'true' };
const order = (x = {}) => ({ id: 'o_1', reference: 'PA-O-261204-ABC123', quote_version: 1, enquiry_ref: 'PA-E-261204-0001', currency: 'eur', artwork_cents: 100000, delivery_cents: 5000,
  commission_bp: 1500, commission_cents: 15000, commission_basis: 'gallery_artist_agreement', exclusion: null,
  entitlement: JSON.stringify({ intro: { reference: 'PA-E-261204-0001', founding: 0 }, rate_bp: 1500 }), ...x });
const sessionArgs = o => ({ account: 'acct_test1', idem: 'idem-1', order: o, title: 'Untitled by A. Artist', artworkCents: o.artwork_cents, deliveryCents: o.delivery_cents,
  feeCents: o.commission_cents, expiresAt: '2026-12-04T12:00:00Z', buyerEmail: 'buyer@example.invalid', successUrl: 'https://x.example/s', cancelUrl: 'https://x.example/c', statement: 'PA-O · sold by A. Artist' });
async function bodyFor(env, o, withMethods = true) {
  sent.length = 0;
  await S.createSession(env, withMethods ? { ...sessionArgs(o), paymentMethods: PM.sessionPaymentMethods(env, o) } : sessionArgs(o));
  return sent[0] && sent[0].body;
}
const methodsIn = body => [...new URLSearchParams(body).entries()].filter(([k]) => k.startsWith('allowed_payment_method_types')).map(([, v]) => v);
const card = (env, o) => JSON.stringify(PM.sessionPaymentMethods(env, o)) === '["card"]';
const klarna = (env, o) => JSON.stringify(PM.sessionPaymentMethods(env, o)) === '["card","klarna"]';

console.log('— KS1 the switch is off by default, and only exactly "true" turns it on');
check('KS1a no CHECKOUT_KLARNA: off, card only', !PM.klarnaSwitchOn(ENV) && card(ENV, order()) && PM.klarnaEligibility(ENV, order()).reason === 'switch_off');
for (const v of ['false', '', 'TRUE', 'True', '1', 'yes', 'on', ' true', true])
  check(`KS1b CHECKOUT_KLARNA=${JSON.stringify(v)}: off, card only`, !PM.klarnaSwitchOn({ ...ENV, CHECKOUT_KLARNA: v }) && card({ ...ENV, CHECKOUT_KLARNA: v }, order()));
check('KS1c no env at all: off', !PM.klarnaSwitchOn(undefined) && !PM.klarnaSwitchOn(null));

console.log('— KS2 no configuration in the repository sets the switch (production stays card only)');
const cfgFiles = [...readdirSync(HERE).filter(f => /^wrangler.*\.toml$|\.json$/.test(f)).map(f => HERE + f),
  ...readdirSync(ROOT + '.github/workflows').map(f => ROOT + '.github/workflows/' + f),
  ...readdirSync(ROOT + 'atlas-tools/release/studio').filter(f => /\.(py|sh|json|toml)$/.test(f)).map(f => ROOT + 'atlas-tools/release/studio/' + f)];
const setting = cfgFiles.filter(f => /CHECKOUT_KLARNA/.test(readFileSync(f, 'utf8')));
check(`KS2a none of ${cfgFiles.length} Worker, workflow or release-renderer files mentions CHECKOUT_KLARNA`, setting.length === 0, setting);
check('KS2b the production Studio and checkout configuration (production.json, wrangler.checkout.toml) do not enable it',
  !/klarna/i.test(readFileSync(HERE + 'production.json', 'utf8')) && !/klarna/i.test(readFileSync(HERE + 'wrangler.checkout.toml', 'utf8')));

console.log('— KS3 switch off = card only, byte-identical to the card-only pilot');
const legacy = await bodyFor(ENV, order(), false), off = await bodyFor(ENV, order());
check('KS3a switch off: the Checkout Session request is byte-identical to a call without the new parameter', legacy && off === legacy);
check('KS3b switch off: allowed_payment_method_types is exactly [card]', JSON.stringify(methodsIn(off)) === '["card"]' && !/klarna/i.test(off));
check('KS3c the card-only request keeps its exact encoding (allowed_payment_method_types[0]=card, no [1])',
  off.includes('allowed_payment_method_types%5B0%5D=card') && !off.includes('allowed_payment_method_types%5B1%5D'));
const offProd = await bodyFor({ ...ENV, ENVIRONMENT: 'test' }, order({ artwork_cents: 50000 }));
check('KS3d switch off: an otherwise eligible order at every price is card only', [100, 50000, 210000, 400000].every(c => card(ENV, order({ artwork_cents: c, delivery_cents: 0 }))) && JSON.stringify(methodsIn(offProd)) === '["card"]');

console.log('— KS4 switch on: Klarna only for an eligible single-artwork quote, within the Irish limits');
const on = await bodyFor(ON, order());
check('KS4a eligible consumer single-artwork quote (PA-E-), €1,050 total: [card, klarna]', JSON.stringify(methodsIn(on)) === '["card","klarna"]');
check('KS4b the same quote by email introduction (PA-EM-) is eligible', klarna(ON, order({ enquiry_ref: 'PA-EM-261204-0002' })));
check('KS4c switching on changes nothing else in the request (only the added klarna entry)',
  on.replace('&allowed_payment_method_types%5B1%5D=klarna', '') === off);
const e = t => PM.klarnaEligibility(ON, order({ artwork_cents: t, delivery_cents: 0 }));
check('KS4d €1.00 total: eligible, Pay in 3 range', e(100).ok && e(100).pay_in_3);
check('KS4e €2,100.00: eligible, Pay in 3 range', e(210000).ok && e(210000).pay_in_3);
check('KS4f €2,100.01: eligible for pay in full only', e(210001).ok && !e(210001).pay_in_3 && e(210001).pay_in_full);
check('KS4g €4,000.00: eligible (pay in full)', e(400000).ok && !e(400000).pay_in_3);
check('KS4h €4,000.01: card only (above every Klarna limit)', !e(400001).ok && e(400001).reason === 'outside_limits' && card(ON, order({ artwork_cents: 400001, delivery_cents: 0 })));
check('KS4i €0.99: card only', !e(99).ok);
check('KS4j delivery counts toward the limit (artwork €3,900 + delivery €200.01 = card only)', card(ON, order({ artwork_cents: 390000, delivery_cents: 20001 })) && klarna(ON, order({ artwork_cents: 390000, delivery_cents: 10000 })));
check('KS4k the pilot cap (€9,999.99) is untouched: such a quote stays card only', card(ON, order({ artwork_cents: 999999, delivery_cents: 0 })));

console.log('— KS5 never the basket or multi-artist orders');
check('KS5a a basket line (enquiry reference PA-B-…) is card only', card(ON, order({ enquiry_ref: 'PA-B-261204-ABCDEF' })) && PM.klarnaEligibility(ON, order({ enquiry_ref: 'PA-B-261204-ABCDEF' })).reason === 'basket');
check('KS5b an order carrying a basket id is card only', card(ON, order({ basket_id: 'bk_1' })));
sent.length = 0;
await S.createSetupSession(ON, { idem: 'i', customer: 'cus_1', basket: { id: 'bk_1', reference: 'PA-B-1', total_cents: 100000, line_count: 2 }, expiresAt: '2026-12-04T12:00:00Z', successUrl: 'https://x/s', cancelUrl: 'https://x/c' });
await S.authorise(ON, { account: 'acct_1', idem: 'j', amountCents: 50000, feeCents: 7500, paymentMethod: 'pm_1', order: { id: 'o', reference: 'PA-O-1' }, basket: { id: 'bk_1', reference: 'PA-B-1' }, statement: 's' });
check('KS5c switch on: the basket card page and each basket authorisation are still card only', sent.length === 2 && sent.every(s => JSON.stringify(methodsIn(s.body)) === '["card"]' && !/klarna/i.test(s.body)), sent.map(s => methodsIn(s.body)));
const basketSrc = readFileSync(HERE + 'src/basket.js', 'utf8'), basketPub = readFileSync(HERE + 'src/basket-public.js', 'utf8');
check('KS5d the basket never reads the switch module (basket.js and basket-public.js do not import payment-methods.js)', !/payment-methods/.test(basketSrc + basketPub));
const stripeSrc = readFileSync(HERE + 'src/stripe.js', 'utf8');
check("KS5e stripe.js: the basket's setup session and authorisation keep allowed_payment_method_types: ['card'] fixed",
  (stripeSrc.match(/allowed_payment_method_types: \['card'\]/g) || []).length === 2 && /mode: 'setup'[^\n]*allowed_payment_method_types: \['card'\]/.test(stripeSrc));

console.log('— KS6 never Art for Hire or rentals');
check('KS6a an Art for Hire enquiry (PA-H-…) is card only', card(ON, order({ enquiry_ref: 'PA-H-261204-0A1B2C' })) && PM.klarnaEligibility(ON, order({ enquiry_ref: 'PA-H-261204-0A1B2C' })).reason === 'art_for_hire');
const hireSrc = ['hire.js', 'rental.js', 'hire-enquiry.js', 'commercial.js', 'commercial-inbound.js'].map(f => readFileSync(HERE + 'src/' + f, 'utf8')).join('\n');
check('KS6b Art for Hire, rentals and commercial code never open a Stripe Checkout Session (no stripe.js or payment-methods.js import)', !/from '\.\/(stripe|payment-methods)\.js'/.test(hireSrc));

console.log('— KS7 never business-to-business');
check('KS7a a commercial (business) request (PA-CL-…) is card only', card(ON, order({ enquiry_ref: 'PA-CL-261204-0A1B2C' })) && PM.klarnaEligibility(ON, order({ enquiry_ref: 'PA-CL-261204-0A1B2C' })).reason === 'business');
check('KS7b a sale through a representing gallery or agent (exclusion) is card only', card(ON, order({ exclusion: 'representing_gallery' })) && card(ON, order({ commission_basis: 'exclusion:representing_gallery' })));

console.log('— KS8 never Founding (commission-free) orders');
const founding = [
  ['a Founding Enquiry (0%, basis founding_enquiry)', { commission_bp: 0, commission_cents: 0, commission_basis: 'founding_enquiry' }],
  ['a Founding Artist without commission terms', { commission_bp: 0, commission_cents: 0, commission_basis: 'founding_artist_no_commission_terms' }],
  ['a Founding Artist introduced before commission terms', { commission_bp: 0, commission_cents: 0, commission_basis: 'founding_artist_introduced_before_commission_terms' }],
  ['any commission exclusion (0%)', { commission_bp: 0, commission_cents: 0, commission_basis: 'exclusion:founder_waiver' }],
  ['a record that says founding: 1 even with a commission figure', { entitlement: JSON.stringify({ intro: { founding: 1 } }) }],
  ['commission rate set but no commission amount', { commission_cents: 0 }],
  ['an unknown commission basis', { commission_basis: 'something_else' }],
];
for (const [n, x] of founding) check(`KS8 ${n}: card only`, card(ON, order(x)) && PM.klarnaEligibility(ON, order(x)).reason === 'commission_free');

console.log('— KS9 fails closed');
for (const [n, x] of [['no enquiry reference', { enquiry_ref: null }], ['an unrecognised reference', { enquiry_ref: 'PA-X-261204-0001' }], ['a currency other than euro', { currency: 'gbp' }],
  ['a non-integer amount', { artwork_cents: 1000.5 }], ['a missing amount', { artwork_cents: null }]])
  check(`KS9 ${n}: card only`, card(ON, order(x)));
check('KS9 no order: card only', card(ON, null) && card(ON, undefined));
let calls = sent.length = 0, refused = 0;
for (const pm of [['klarna'], ['card', 'klarna', 'paypal'], ['klarna', 'card'], 'card', [], ['card', 'card']]) {
  try { await S.createSession(ON, { ...sessionArgs(order()), paymentMethods: pm }); } catch (err) { if (err instanceof S.StripeError && err.code === 'payment_methods') refused++; }
}
calls = sent.length;
check('KS9 createSession refuses any list other than [card] or [card, klarna], before any request', refused === 6 && calls === 0, { refused, calls });

console.log('— KS10 Fee Model B stays correct for a Klarna payment');
// Klarna on an Ireland-based account, Irish buyer: 4.99% + €0.40, plus 23% VAT on Stripe's fee (records: 6.14% + €0.49).
const bt = (cents, desc) => { const fee = Math.round(cents * 0.0499) + 40; return { id: 'txn_1', currency: 'eur', fee_details: [{ type: 'stripe_fee', amount: fee, description: desc }, { type: 'tax', amount: Math.round(fee * 0.23), description: 'VAT' }] }; };
for (const [total, keeps] of [[100000, 8813], [210000, 18562], [50000, 4382]]) {
  for (const desc of ['Stripe processing fees', 'Klarna processing fees']) {
    const p = C.processingFromBalance(bt(total, desc)), commission = Math.round(total * 0.15);
    check(`KS10 €${total / 100} (${desc}): the whole Klarna fee and its VAT are reimbursed; PlotArt keeps €${keeps / 100} of €${commission / 100}; artist's deduction = commission`,
      p.excluded_fees === 0 && p.excluded_vat === 0 && commission - p.cost === keeps && p.cost < commission, p);
  }
}
const onBody = new URLSearchParams(on);
check('KS10 switch on: application_fee_amount is still the commission on the artwork only (unchanged)', onBody.get('payment_intent_data[application_fee_amount]') === '15000');
const coSrc = readFileSync(HERE + 'src/checkout.js', 'utf8');
check('KS10 startCheckout asks payment-methods.js for the list; the commission-bearing requirement (Model B) is still enforced first',
  /paymentMethods: PM\.sessionPaymentMethods\(env, o\)/.test(coSrc) && /if \(!\(o\.commission_bp > 0\)\) throw new Bad/.test(coSrc));

console.log('— KS11 no Klarna or financing wording on any page or public text');
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const publicFiles = [...walk(ROOT + 'plotart'), ...walk(ROOT + 'worker/plotart-site'),
  ...['checkout-public.js', 'basket-public.js', 'payment-terms.js', 'basket-live-docs.js', 'basket-terms.js', 'render.js'].map(f => HERE + 'src/' + f)]
  .filter(f => /\.(html|js|json|css|md|txt|xml)$/.test(f));
const WORDS = /klarna|pay in 3|pay in three|pay later|buy now,? pay|interest[- ]free|spread the cost|in 3 payments/i;
const hits = publicFiles.filter(f => WORDS.test(readFileSync(f, 'utf8')));
check(`KS11 none of ${publicFiles.length} PlotArt page, site Worker or checkout public-text files mentions Klarna or financing`, hits.length === 0, hits);

console.log(`\nKLARNA SWITCH · ${pass + fail} checks, ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
