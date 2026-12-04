// MOCK Stripe TEST API for the Klarna and card TEST-mode check pack (test/stripe-testmode-klarna.mjs --mock).
// Development 4 Dec 2026, non-production branch. Offline only: it replaces globalThis.fetch, answers the Stripe endpoints the
// pack uses from in-memory state, and REFUSES every other host, so a mock run cannot reach Stripe or anywhere else.
// Every result it produces is labelled "mock" by the pack: it proves the script, never Stripe's behaviour.
//
// What it models (deliberately simple, for the script's control flow only):
//   · Accounts v2 create / read / update (merchant capabilities card_payments, klarna_payments) and Account Links v2;
//   · the v1 account view (charges_enabled, details_submitted, payouts_enabled, capabilities, requirements);
//   · Checkout Sessions that refuse `klarna` unless the account's klarna_payments capability is active;
//   · direct-charge PaymentIntents: card confirms at once; klarna returns requires_action with a redirect that the pack
//     "authorises" by fetching it (as a buyer clicking "Authorise test payment" would);
//   · balance transactions with a stripe_fee line and a 23% VAT (tax) line: card 1.5% + €0.25, Klarna 4.99% + €0.40;
//   · application fees, idempotent application-fee refunds capped at what is left, refunds (Klarna: pending, then
//     succeeded on the next read), and connected-account events.
const API = 'https://api.stripe.com', REDIRECT = 'https://mock-klarna.invalid/authorise/';

export function parseForm(s) {
  const root = {};
  for (const kv of String(s || '').split('&')) {
    if (!kv) continue;
    const i = kv.indexOf('='), k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i)), v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1));
    const path = k.replace(/\]/g, '').split('[');
    let o = root;
    path.forEach((p, n) => { if (n === path.length - 1) o[p] = v; else o = (o[p] ||= {}); });
  }
  const arr = o => {
    if (!o || typeof o !== 'object') return o;
    const ks = Object.keys(o);
    if (ks.length && ks.every(k => /^\d+$/.test(k))) return ks.sort((a, b) => a - b).map(k => arr(o[k]));
    for (const k of ks) o[k] = arr(o[k]);
    return o;
  };
  return arr(root);
}

/* Scenarios (negative controls, test/prove-klarna-test-pack.mjs): platformCannotRequestKlarna makes the v2 capability request
   fail as it would if Stripe left Klarna to the artist's own Dashboard; vat: false omits the VAT line. */
export function installMockStripe({ onboardedAccount = 'acct_mockOnboarded01', klarnaActive = false, vat = true, platformCannotRequestKlarna = false } = {}) {
  const st = { n: 0, accounts: {}, sessions: {}, pis: {}, charges: {}, bts: {}, fees: {}, feeRefunds: {}, refunds: {}, events: [], idem: {}, calls: [] };
  const id = p => `${p}_mock${(++st.n).toString().padStart(6, '0')}`;
  const nowS = () => Math.floor(Date.now() / 1000);
  const ev = (type, account, object) => st.events.push({ id: id('evt'), object: 'event', type, account, livemode: false, created: nowS(), data: { object: JSON.parse(JSON.stringify(object)) } });
  const newAccount = (acctId, onboarded, body = {}) => {
    st.accounts[acctId] = { id: acctId, onboarded, dashboard: body.dashboard || 'full', country: (body.identity && body.identity.country) || 'ie',
      responsibilities: { fees_collector: 'stripe', losses_collector: 'stripe', requirements_collector: 'stripe', ...((body.defaults && body.defaults.responsibilities) || {}) },
      caps: { card_payments: onboarded ? 'active' : 'pending', klarna_payments: onboarded && klarnaActive ? 'active' : (onboarded ? 'unrequested' : 'unrequested') } };
    return st.accounts[acctId];
  };
  newAccount(onboardedAccount, true);
  const v2 = a => ({ id: a.id, object: 'v2.core.account', livemode: false, dashboard: a.dashboard, defaults: { responsibilities: a.responsibilities },
    configuration: { merchant: { capabilities: Object.fromEntries(Object.entries(a.caps).filter(([, s]) => s !== 'unrequested').map(([k, s]) => [k, { status: s }])) } },
    requirements: { entries: a.onboarded ? [] : [{ description: 'business_details', minimum_deadline: { status: 'currently_due' } }] } });
  const v1 = a => ({ id: a.id, object: 'account', livemode: false, type: 'standard', country: a.country.toUpperCase(), charges_enabled: a.onboarded && a.caps.card_payments === 'active',
    payouts_enabled: a.onboarded, details_submitted: a.onboarded,
    capabilities: Object.fromEntries(Object.entries(a.caps).filter(([, s]) => s !== 'unrequested').map(([k, s]) => [k, s === 'pending' ? 'pending' : s])),
    requirements: { currently_due: a.onboarded ? [] : ['business_profile.url', 'external_account'], past_due: [], eventually_due: [] } });
  const err = (status, message, code = null, extra = {}) => ({ status, body: { error: { message, code, type: 'invalid_request_error', ...extra } } });
  const ok = body => ({ status: 200, body });
  const feeFor = (amount, type) => { const f = type === 'klarna' ? Math.round(amount * 0.0499) + 40 : Math.round(amount * 0.015) + 25; return { fee: f, tax: vat ? Math.round(f * 0.23) : 0 }; };
  function settle(pi) {
    const type = pi._method;
    const { fee, tax } = feeFor(pi.amount, type);
    const bt = { id: id('txn'), object: 'balance_transaction', amount: pi.amount, currency: 'eur', fee: fee + tax, net: pi.amount - fee - tax,
      fee_details: [{ amount: fee, currency: 'eur', type: 'stripe_fee', description: 'Stripe processing fees' }, ...(tax ? [{ amount: tax, currency: 'eur', type: 'tax', description: 'VAT' }] : [])] };
    st.bts[bt.id] = bt;
    let feeObj = null;
    if (pi.application_fee_amount) { feeObj = { id: id('fee'), object: 'application_fee', amount: pi.application_fee_amount, amount_refunded: 0, refunded: false, account: pi._account, livemode: false }; st.fees[feeObj.id] = feeObj; }
    const ch = { id: id('ch'), object: 'charge', livemode: false, amount: pi.amount, amount_refunded: 0, refunded: false, currency: 'eur', status: 'succeeded', paid: true, payment_intent: pi.id,
      application_fee: feeObj && feeObj.id, application_fee_amount: pi.application_fee_amount || null, balance_transaction: bt.id,
      payment_method_details: type === 'klarna' ? { type: 'klarna', klarna: { payment_method_category: pi.amount <= 210000 ? 'pay_later' : 'pay_now', preferred_locale: 'en-IE' } } : { type: 'card', card: { brand: 'visa', country: 'IE', funding: 'credit' } } };
    st.charges[ch.id] = ch;
    Object.assign(pi, { status: 'succeeded', latest_charge: ch.id, next_action: null, amount_received: pi.amount });
    ev('payment_intent.succeeded', pi._account, pub(pi)); ev('charge.succeeded', pi._account, ch);
    if (pi._session) { const s = st.sessions[pi._session]; Object.assign(s, { status: 'complete', payment_status: 'paid', payment_intent: pi.id }); ev('checkout.session.completed', pi._account, s); }
  }
  const pub = o => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_')));
  const expandCharge = (ch, expandBt) => ch && ({ ...ch, balance_transaction: expandBt ? st.bts[ch.balance_transaction] : ch.balance_transaction });

  function route(method, url, headers, bodyText) {
    const u = new URL(url), p = u.pathname, q = u.searchParams, acct = headers['Stripe-Account'] || null;
    const v2req = p.startsWith('/v2/'), body = bodyText ? (v2req ? JSON.parse(bodyText) : parseForm(bodyText)) : {};
    const key = headers['Idempotency-Key'];
    if (key && st.idem[method + p + key]) return st.idem[method + p + key];
    const save = r => (key && r.status === 200 ? (st.idem[method + p + key] = r) : r);
    let m;
    if (method === 'POST' && p === '/v2/core/accounts') { const a = newAccount(id('acct'), false, body); return save(ok(v2(a))); }
    if ((m = p.match(/^\/v2\/core\/accounts\/([^/]+)$/))) {
      const a = st.accounts[m[1]]; if (!a) return err(404, 'No such account', 'resource_missing');
      if (method === 'POST') {
        if (platformCannotRequestKlarna && JSON.stringify(body).includes('klarna_payments'))
          return err(400, 'The klarna_payments capability cannot be requested by the platform for an account with a full Stripe Dashboard; the account holder enables it in their Dashboard.', 'capability_not_requestable');
        const caps = (((body.configuration || {}).merchant || {}).capabilities) || {};
        for (const [k, v] of Object.entries(caps)) if (v && v.requested) a.caps[k] = a.onboarded ? 'active' : 'pending';
        ev('account.updated', a.id, v1(a));
      }
      return ok(v2(a));
    }
    if (method === 'POST' && p === '/v2/core/account_links') {
      if (!st.accounts[body.account]) return err(404, 'No such account', 'resource_missing');
      return ok({ object: 'v2.core.account_link', account: body.account, url: `https://connect.stripe.com/setup/mock/${body.account}`, expires_at: new Date(Date.now() + 300000).toISOString(), livemode: false });
    }
    if (method === 'GET' && (m = p.match(/^\/v1\/accounts\/([^/]+)$/))) { const a = st.accounts[m[1]]; return a ? ok(v1(a)) : err(404, 'No such account', 'resource_missing'); }
    if (method === 'POST' && p === '/v1/checkout/sessions') {
      const a = st.accounts[acct]; if (!a) return err(400, 'No such account', 'resource_missing');
      if (body.payment_method_types) return err(400, 'Received unknown parameter: payment_method_types');
      const types = body.allowed_payment_method_types || ['card'];
      if (types.includes('klarna') && a.caps.klarna_payments !== 'active')
        return err(400, 'The payment method type "klarna" is invalid. Please ensure the provided type is activated in your dashboard (https://dashboard.stripe.com/account/payments/settings) and your account is enabled for any preview features that you are trying to use.', 'payment_method_unactivated');
      const total = (body.line_items || []).reduce((s, l) => s + Number(l.price_data.unit_amount) * Number(l.quantity), 0);
      const s = { id: id('cs_test'), object: 'checkout.session', livemode: false, status: 'open', payment_status: 'unpaid', mode: body.mode, currency: body.currency, amount_total: total,
        payment_method_types: [...types], url: `https://checkout.stripe.com/c/pay/mock`, expires_at: Number(body.expires_at), client_reference_id: body.client_reference_id, metadata: body.metadata || {} };
      st.sessions[s.id] = s; return save(ok(s));
    }
    if (method === 'GET' && (m = p.match(/^\/v1\/checkout\/sessions\/([^/]+)$/))) { const s = st.sessions[m[1]]; return s ? ok(s) : err(404, 'No such session', 'resource_missing'); }
    if (method === 'POST' && p === '/v1/payment_intents') {
      const a = st.accounts[acct]; if (!a) return err(400, 'No such account', 'resource_missing');
      if (body.payment_method_types) return err(400, 'Received unknown parameter: payment_method_types');
      const types = body.allowed_payment_method_types || ['card'];
      const method_ = (body.payment_method_data && body.payment_method_data.type) || (String(body.payment_method || '').startsWith('pm_card') ? 'card' : null);
      if (!method_ || !types.includes(method_)) return err(400, 'The PaymentMethod provided is not allowed for this PaymentIntent');
      if (method_ === 'klarna' && a.caps.klarna_payments !== 'active') return err(400, 'The payment method type "klarna" is invalid. Please ensure the provided type is activated in your dashboard.', 'payment_method_unactivated');
      if (method_ === 'card' && a.caps.card_payments !== 'active') return err(400, 'Your destination account needs to have at least one of the following capabilities enabled: card_payments');
      if (method_ === 'klarna') {
        const bd = (body.payment_method_data && body.payment_method_data.billing_details) || {};
        if (!bd.email || !(bd.address && bd.address.country)) return err(400, 'Klarna requires billing_details[email] and billing_details[address][country]');
        if (Number(body.amount) > 400000) return err(400, 'Amount exceeds the maximum for klarna in IE', 'amount_too_large');
        if (body.confirm === 'true' && !body.return_url) return err(400, 'A return_url is required to confirm a klarna PaymentIntent');
      }
      const pi = { id: id('pi'), object: 'payment_intent', livemode: false, amount: Number(body.amount), currency: body.currency, status: 'requires_payment_method',
        allowed_payment_method_types: types, application_fee_amount: body.application_fee_amount ? Number(body.application_fee_amount) : null, metadata: body.metadata || {}, latest_charge: null,
        _account: acct, _method: method_ };
      st.pis[pi.id] = pi;
      if (body.confirm === 'true') {
        if (method_ === 'card') settle(pi);
        else Object.assign(pi, { status: 'requires_action', next_action: { type: 'redirect_to_url', redirect_to_url: { url: REDIRECT + pi.id, return_url: body.return_url } } });
      }
      const exp = [].concat(body.expand || []);
      const out = pub(pi);
      if (exp.some(e => e.startsWith('latest_charge'))) out.latest_charge = expandCharge(st.charges[pi.latest_charge], exp.includes('latest_charge.balance_transaction'));
      return save(ok(out));
    }
    if (method === 'GET' && (m = p.match(/^\/v1\/payment_intents\/([^/]+)$/))) {
      const pi = st.pis[m[1]]; if (!pi) return err(404, 'No such payment_intent', 'resource_missing');
      const out = pub(pi); if (q.getAll('expand[]').includes('latest_charge')) out.latest_charge = expandCharge(st.charges[pi.latest_charge], false) || null;
      return ok(out);
    }
    if (method === 'GET' && (m = p.match(/^\/v1\/charges\/([^/]+)$/))) {
      const ch = st.charges[m[1]]; return ch ? ok(expandCharge(ch, q.getAll('expand[]').includes('balance_transaction'))) : err(404, 'No such charge', 'resource_missing');
    }
    if (method === 'POST' && p === '/v1/refunds') {
      const pi = st.pis[body.payment_intent]; if (!pi || pi.status !== 'succeeded') return err(400, 'This PaymentIntent has no successful charge to refund');
      const ch = st.charges[pi.latest_charge], amount = Number(body.amount || ch.amount - ch.amount_refunded);
      if (amount > ch.amount - ch.amount_refunded) return err(400, 'Refund amount is greater than the unrefunded amount', 'charge_already_refunded');
      const rf = { id: id('re'), object: 'refund', livemode: false, amount, charge: ch.id, payment_intent: pi.id, currency: 'eur', status: pi._method === 'klarna' ? 'pending' : 'succeeded', metadata: body.metadata || {} };
      ch.amount_refunded += amount; ch.refunded = ch.amount_refunded === ch.amount;
      st.refunds[rf.id] = rf; ev('charge.refunded', pi._account, ch);
      return save(ok(rf));
    }
    if (method === 'GET' && (m = p.match(/^\/v1\/refunds\/([^/]+)$/))) {
      const rf = st.refunds[m[1]]; if (!rf) return err(404, 'No such refund', 'resource_missing');
      if (rf.status === 'pending') { rf.status = 'succeeded'; ev('refund.updated', acct, rf); }
      return ok(rf);
    }
    if ((m = p.match(/^\/v1\/application_fees\/([^/]+)(\/refunds)?$/))) {
      const f = st.fees[m[1]]; if (!f) return err(404, 'No such application fee', 'resource_missing');
      if (!m[2]) return method === 'GET' ? ok(f) : err(405, 'Method not allowed');
      if (method === 'GET') return ok({ object: 'list', data: Object.values(st.feeRefunds).filter(r => r.fee === f.id) });
      const amount = Number(body.amount || f.amount - f.amount_refunded);
      if (amount > f.amount - f.amount_refunded) return err(400, `Refund amount (${amount}) is greater than unrefunded amount on fee (${f.amount - f.amount_refunded})`);
      const r = { id: id('fr'), object: 'fee_refund', amount, fee: f.id, currency: 'eur', metadata: body.metadata || {} };
      f.amount_refunded += amount; f.refunded = f.amount_refunded === f.amount; st.feeRefunds[r.id] = r;
      return save(ok(r));
    }
    if (method === 'GET' && p === '/v1/events') {
      const since = Number(q.get('created[gte]') || 0);
      return ok({ object: 'list', data: st.events.filter(e => (!acct || e.account === acct) && e.created >= since).slice().reverse() });
    }
    return err(404, `Unrecognised request URL (${method}: ${p}) in the mock`);
  }

  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url), method = (init.method || 'GET').toUpperCase(), headers = init.headers || {};
    st.calls.push({ method, url: u.replace(/\?.*$/, '') });
    if (u.startsWith(REDIRECT)) {   // the buyer authorises the Klarna TEST payment on the redirect page
      const pi = st.pis[u.slice(REDIRECT.length)];
      if (!pi || pi.status !== 'requires_action') return new Response('Not found', { status: 404 });
      settle(pi); return new Response('<html><body>Authorised</body></html>', { status: 200, headers: { 'content-type': 'text/html' } });
    }
    if (!u.startsWith(API + '/')) throw new Error(`mock Stripe: network refused for ${u.replace(/\?.*$/, '')} (offline run)`);
    if (!/^Bearer (sk|rk)_test_/.test(String(headers.Authorization || ''))) return new Response(JSON.stringify({ error: { message: 'Invalid API Key provided' } }), { status: 401 });
    const r = route(method, u, headers, init.body || '');
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  };
  return { state: st, REDIRECT, onboardedAccount, restore: () => { globalThis.fetch = realFetch; } };
}
