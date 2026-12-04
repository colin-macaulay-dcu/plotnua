/* PlotArt · GA4 confirmed-sale ("purchase") event. Development 4 Dec 2026, non-production branch. NOT WIRED TO ANY PAGE.

   Item 9 of the AML founder checklist (Stage 1): `begin_checkout` is live on plotart.ie (pa-basket.js, consent-gated, no
   personal data); a purchase or confirmed-sale event was not built. The SEO audit of 1 Dec 2026 recommends measuring the
   funnel up to the Studio-confirmed sale. This module is that design:

   1 · Fired only on a sale the Studio has confirmed. A return from Stripe is never proof of payment: an order counts only
       once the Studio has recorded it as paid from a signature-verified Stripe event (checkout.js recordPaid), i.e.
       payment_status 'paid' and a paid, dispatched, delivered or closed status. confirmedSaleEvent returns null for
       anything else (open, failed, expired, cancelled, refunded, disputed, a partly paid basket).
   2 · Consent-gated exactly like begin_checkout: the event is sent only when the page's GA4 tag (window.gtag) is there AND
       the visitor has allowed statistics (Cookiebot statistics, or PlotArt's own window.paConsent.statistics === true).
       Without both, nothing is sent and nothing is stored.
   3 · No personal data. The payload is rebuilt from a fixed allowlist: currency, value (the artworks), shipping (delivery),
       and for each artwork its PlotArt artwork id, price and quantity 1, the same identifiers begin_checkout already sends.
       Never the buyer's name, email, address or token, the order or basket reference, a Stripe id, the seller's name or
       PlotArt's commission. No transaction_id is sent, because every order reference can be linked to a buyer in the
       Studio; a repeat on the same page in the same browser session is suppressed instead (only after consent).

   Where it would run: the checkout Worker's paid confirmation page (/q/<token>/return once paid, and the basket's paid
   page). That origin has no GA4 tag, no consent banner and a script-free Content-Security-Policy, so today the event can
   never fire there. Wiring it in (serving PURCHASE_SCRIPT, allowing that one first-party script, and a consent mechanism on
   the checkout origin or a checkout path on plotart.ie) is a privacy and website change for the founder to approve, after
   the reopening of online payments; the privacy notice (V22, on hold) would need to describe it. */

const PAID_STATUSES = ['paid', 'dispatched', 'delivered', 'closed'];
const ARTWORK_ID = /^[A-Za-z0-9_-]{1,64}$/;
const money = c => Math.round(c) / 100;

/* orders: the Studio's checkout_orders rows for one sale (one row, or every line of one basket). */
export function confirmedSaleEvent(orders) {
  const list = Array.isArray(orders) ? orders : [orders];
  if (!list.length || list.length > 20) return null;
  const items = [];
  let value = 0, shipping = 0;
  for (const o of list) {
    if (!o || o.payment_status !== 'paid' || !PAID_STATUSES.includes(o.status) || !o.paid_at) return null;
    if (String(o.currency || 'eur').toLowerCase() !== 'eur') return null;
    if (!ARTWORK_ID.test(String(o.artwork_id || '')) || !Number.isInteger(o.artwork_cents) || o.artwork_cents <= 0) return null;
    const d = Number.isInteger(o.delivery_cents) && o.delivery_cents > 0 ? o.delivery_cents : 0;
    items.push({ item_id: String(o.artwork_id), price: money(o.artwork_cents), quantity: 1 });
    value += o.artwork_cents; shipping += d;
  }
  return { currency: 'EUR', value: money(value), shipping: money(shipping), items };
}

/* The data block a paid confirmation page would carry for PURCHASE_SCRIPT ('' when the sale is not confirmed). JSON in a
   non-executable script element; '<' is escaped so the text can never close the element. */
export function confirmedSaleTag(orders) {
  const ev = confirmedSaleEvent(orders);
  if (!ev) return '';
  return `<script type="application/json" data-pa-confirmed-sale>${JSON.stringify({ confirmed: 'studio', event: ev }).replace(/</g, '\\u003c')}</script>`;
}

/* The browser side. The consent test is the same expression as pa-basket.js begin_checkout. The payload is validated and
   rebuilt from the allowlist in the browser too, so nothing else can reach GA4 even if the page carried more. */
export const PURCHASE_SCRIPT = `(function () {
  'use strict';
  var w = window, d = document, ID = /^[A-Za-z0-9_-]{1,64}$/;
  function consented() {
    return typeof w.gtag === 'function' && !!((w.Cookiebot && w.Cookiebot.consent && w.Cookiebot.consent.statistics) || (w.paConsent && w.paConsent.statistics === true));
  }
  function num(n, min) { return typeof n === 'number' && isFinite(n) && n >= min && n <= 1000000; }
  function clean(p) {
    if (!p || p.currency !== 'EUR' || !num(p.value, 0.01) || !num(p.shipping, 0) || !Array.isArray(p.items) || !p.items.length || p.items.length > 20) return null;
    var items = [];
    for (var i = 0; i < p.items.length; i++) {
      var it = p.items[i];
      if (!it || typeof it.item_id !== 'string' || !ID.test(it.item_id) || !num(it.price, 0.01)) return null;
      items.push({ item_id: it.item_id, price: it.price, quantity: 1 });
    }
    return { currency: 'EUR', value: p.value, shipping: p.shipping, items: items };
  }
  function fire(p) {
    try {
      if (!consented()) return false;
      var ev = clean(p);
      if (!ev) return false;
      var key = 'pa-purchase:' + ev.items.map(function (x) { return x.item_id; }).sort().join(',');
      try { if (w.sessionStorage.getItem(key)) return false; } catch (e) { /* storage blocked: send once for this page */ }
      w.gtag('event', 'purchase', ev);
      try { w.sessionStorage.setItem(key, '1'); } catch (e) {}
      return true;
    } catch (e) { return false; /* analytics never affects the page */ }
  }
  w.paPurchase = { fire: fire };
  var el = d.querySelector('script[type="application/json"][data-pa-confirmed-sale]');
  if (!el) return;
  var data; try { data = JSON.parse(el.textContent); } catch (e) { return; }
  if (data && data.confirmed === 'studio') fire(data.event);
})();
`;
