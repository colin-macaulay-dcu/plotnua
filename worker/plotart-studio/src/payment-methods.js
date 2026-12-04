/* PlotArt · managed checkout · which payment methods a single-artwork Checkout Session may offer.
   Development 4 Dec 2026, non-production branch. NOT ACTIVE. NOT AUTHORISED.

   Online payment completion has been suspended since 2 Dec 2026 (an AML precondition), and Klarna is not authorised.
   This module only prepares Stage 2, item K2 of the AML founder checklist: `klarna` behind a switch that is OFF by default.

   The switch: CHECKOUT_KLARNA, exactly the string "true". It is set by no configuration in the repository (no wrangler
   file, no production.json, no config renderer), so every environment, production included, is card only. Any other
   value, or no value, is off. Turning it on is a founder decision after: the CCPC reply, the reopening of online payments
   (the governed live re-enable), a Stripe TEST-mode check (klarna_payments capability; Model B reading Klarna's fee and its
   VAT) and the Klarna clauses in PA-BPT / PA-PAY.

   Switch off: exactly ['card'], so the Checkout Session request is byte-identical to the card-only pilot.
   Switch on: ['card', 'klarna'] ONLY for a single-artwork quote that is all of:
     · a quote from a logged consumer gallery enquiry (enquiry reference PA-E-… or PA-EM-…). Everything else stays card
       only: the multi-artist basket (PA-B-…; its own calls in stripe.js are fixed to card and never read this module),
       Art for Hire and rentals (PA-H-…, PA-BHR terms), business and commercial requests (PA-CL-…), and any other or unknown
       reference;
     · not a business-to-business sale: an order recorded as a sale through a representing gallery or agent is card only
       (Klarna does not allow B2B);
     · commission-bearing under an accepted Gallery Artist Agreement (commission_basis gallery_artist_agreement, commission
       above zero, not a Founding Enquiry). Founding (commission-free) orders stay on direct payment and never use Klarna
       (decision D4, 3 Dec 2026). Fee Model B is then unchanged: PlotArt reimburses Stripe's actual processing fee and its
       VAT from its commission, whatever the payment method (checkout.js processingFromBalance);
     · in euro, with a total payment (artwork plus delivery, what Stripe charges) within Klarna's Irish limits: Pay in 3
       €1–€2,100, or pay in full up to €4,000. Above €4,000 the quote is card only.
   No wording is produced here, and nothing on any page mentions Klarna or financing (standing rule: no financing language
   until live). Stripe itself shows Klarna only to eligible buyers. */

export const KLARNA_SWITCH = 'CHECKOUT_KLARNA';
export const CARD_ONLY = Object.freeze(['card']);
export const CARD_AND_KLARNA = Object.freeze(['card', 'klarna']);
/* Stripe's published Irish limits (read 3 Dec 2026; living-gallery-final-recommendation §2.1). Cents, total payment. */
export const KLARNA_LIMITS = Object.freeze({ min_cents: 100, pay_in_3_max_cents: 210000, pay_in_full_max_cents: 400000 });

const CONSUMER_ENQUIRY = /^PA-(E|EM)-[0-9A-Z-]{6,30}$/;
const EXCLUDED_ROUTES = [
  [/^PA-B-/, 'basket'],                   // multi-artist basket: a saved card charged later off-session; Klarna is a customer-approved redirect
  [/^PA-H-/, 'art_for_hire'],             // Art for Hire and rentals: business use, never through Klarna
  [/^PA-CL-/, 'business'],                // commercial (business) requests
];
const J = s => { try { return typeof s === 'string' ? JSON.parse(s) : (s || null); } catch { return null; } };
const int = n => Number.isInteger(n);

export function klarnaSwitchOn(env) { return !!env && env[KLARNA_SWITCH] === 'true'; }

/* Whether this order's single-artwork Checkout Session may offer Klarna. { ok: true, pay_in_3, pay_in_full, total_cents }
   or { ok: false, reason }. Fails closed: anything missing, unexpected or unknown is card only. */
export function klarnaEligibility(env, o) {
  if (!klarnaSwitchOn(env)) return { ok: false, reason: 'switch_off' };
  if (!o || typeof o !== 'object') return { ok: false, reason: 'no_order' };
  const ref = String(o.enquiry_ref || '');
  for (const [re, reason] of EXCLUDED_ROUTES) if (re.test(ref)) return { ok: false, reason };
  if (!CONSUMER_ENQUIRY.test(ref)) return { ok: false, reason: 'not_single_artwork_enquiry' };
  if (o.basket_id || o.basket) return { ok: false, reason: 'basket' };
  if (o.exclusion === 'representing_gallery' || o.commission_basis === 'exclusion:representing_gallery') return { ok: false, reason: 'business' };
  const ent = J(o.entitlement) || {}, intro = ent.intro || (ent.evidence && ent.evidence.intro) || {};
  if (!(o.commission_bp > 0) || !(o.commission_cents > 0) || o.commission_basis !== 'gallery_artist_agreement' || intro.founding === 1)
    return { ok: false, reason: 'commission_free' };
  if (String(o.currency || 'eur').toLowerCase() !== 'eur') return { ok: false, reason: 'currency' };
  if (!int(o.artwork_cents) || !int(o.delivery_cents ?? 0) || o.artwork_cents < 0 || (o.delivery_cents ?? 0) < 0) return { ok: false, reason: 'amount' };
  const total = o.artwork_cents + (o.delivery_cents ?? 0);
  if (total < KLARNA_LIMITS.min_cents || total > KLARNA_LIMITS.pay_in_full_max_cents) return { ok: false, reason: 'outside_limits' };
  return { ok: true, total_cents: total, pay_in_3: total <= KLARNA_LIMITS.pay_in_3_max_cents, pay_in_full: true };
}

/* The allowed_payment_method_types for a single-artwork Checkout Session. Always a new array. */
export function sessionPaymentMethods(env, o) {
  return klarnaEligibility(env, o).ok ? [...CARD_AND_KLARNA] : [...CARD_ONLY];
}
