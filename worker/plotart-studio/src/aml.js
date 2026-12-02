/* PlotArt · AML transaction gate and Compliance Desk (development 2 Dec 2026). NOT DEPLOYED.

   Regulatory reference (the only one this file relies on): AMLCU, Department of Justice, Home Affairs and Migration,
   Áine Sheehan, 2 Dec 2026. PlotArt is an art intermediary under s.25(1)(ib) CJA 2010 for transactions of at least
   EUR 10,000, in one transaction or a series that appear to be linked. Delivery and related charges are included.
   Obligations: customer due diligence, record keeping, risk assessment, suspicious transaction reporting.

   CONFIRMED (from that reply)                       PROVISIONAL (PlotArt's operational choices, changeable here)
   · threshold EUR 10,000, inclusive (>=)             · how "apparently linked" is detected (LINK_KEYS, WINDOW_DAYS)
   · delivery and related charges count              · qualifying online payments are refused, never completed online
   · linked transactions are aggregated              · fail closed when the gate cannot run
   · artists are counterparties, not obliged          · rental placements are recorded but not gated (question open)

   Rules that hold whatever the configuration:
   1. Every total is computed here, server-side, in integer cents. Nothing a browser sends is trusted.
   2. A transaction whose own total, or total with apparently linked transactions, reaches EUR 10,000 cannot complete
      online. Online completion above the threshold is not configurable: there is no switch that opens it.
   3. If the gate cannot run (tables missing, database error), the purchase is refused, not waved through.
   4. Below the threshold nothing changes for the buyer, unless linked transactions take the total over it.
   5. The threshold is never treated as an exemption from considering suspicious activity: an administrator can open a
      case manually ("concern") at any value.
   This file imports only lib.js and mailer.js so the public checkout Worker stays small. */
import { Bad, now, rid } from './lib.js';
import { send } from './mailer.js';

export const THRESHOLD_CENTS = 1_000_000;           // EUR 10,000 (AMLCU, 2 Dec 2026). Inclusive: 1,000,000 cents qualifies.
/* Linked transactions (founder decision 2 Dec 2026): no look-back limit. A fixed period such as 365 days could exempt
   transactions that are in fact linked, so until the AMLCU says otherwise every recorded, non-void transaction sharing a
   linking key counts. This is PlotArt's own conservative safeguard, not a stated legal requirement. null = no limit. */
export const WINDOW_DAYS = null;
/* Retention (s.55 CJA 2010: not less than 5 years; GDPR: no longer than necessary). Counted from the date a record reaches
   its final state; a case under legal hold is kept until the hold is lifted. Deletion: sweep(), daily. */
export const RETENTION_YEARS = 5;
const keepUntil = (from = Date.now()) => { const d = new Date(from); d.setUTCFullYear(d.getUTCFullYear() + RETENTION_YEARS); return d.toISOString(); };
/* Ordinary monitoring data (founder decision 2 Dec 2026): a transaction that ended unpaid (expired, cancelled, failed, not
   proceeding) and was never part of a case no longer counts towards anything, so it is kept only 12 months, for audit of
   attempts, then deleted. Completed transactions and anything a case covers keep the 5-year period. The absence of a
   linking time limit means retained records are compared whatever their age; it never extends how long they are kept. */
export const UNPAID_MONTHS = 12;
const voidUntil = (from = Date.now()) => { const d = new Date(from); d.setUTCMonth(d.getUTCMonth() + UNPAID_MONTHS); return d.toISOString(); };
const VOID_KEEP = "COALESCE(retain_until, CASE WHEN case_id IS NULL THEN ? ELSE ? END)";
export const LINK_KEYS = ['key_email', 'key_eircode', 'key_phone', 'key_name_town'];
export const CUSTOMER_MESSAGE = 'For purchases of this value, PlotArt is required to complete additional verification checks under Irish anti-money laundering legislation. We will contact you to assist with the next steps.';
export const UNAVAILABLE_MESSAGE = 'Online purchase is temporarily unavailable. Please try again later or contact hello@plotnua.ie.';
const LINK_LABEL = { key_email: 'same email address', key_eircode: 'same Eircode', key_phone: 'same telephone number', key_name_town: 'same name and town' };
const CASE_STATUSES = ['review_required', 'cdd_in_progress', 'cleared', 'declined', 'str_under_consideration', 'closed'];
const RISK = ['not_assessed', 'low', 'medium', 'high'];
const CDD = ['not_started', 'requested', 'received', 'verified', 'not_possible'];

/* ---------------------------------------------------------------- normalised linking keys */
export function keyEmail(e) {
  const s = String(e || '').trim().toLowerCase(); const at = s.lastIndexOf('@');
  if (at < 1) return null;
  let [u, d] = [s.slice(0, at), s.slice(at + 1)];
  u = u.split('+')[0];
  if (d === 'googlemail.com') d = 'gmail.com';
  if (d === 'gmail.com') u = u.replace(/\./g, '');
  return u ? `${u}@${d}` : null;
}
export const keyEircode = c => { const s = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length >= 5 ? s : null; };
export const keyPhone = p => { const s = String(p || '').replace(/\D/g, ''); return s.length >= 7 ? s.slice(-9) : null; };
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const keyNameTown = (name, town) => { const n = norm(name), t = norm(town); return n && t ? `${n}|${t}` : null; };
export function keysFor(buyer = {}) {
  return { key_email: keyEmail(buyer.email), key_eircode: keyEircode(buyer.eircode), key_phone: keyPhone(buyer.phone),
    key_name_town: keyNameTown(buyer.name, buyer.town) };
}

/* ---------------------------------------------------------------- money: every related charge counts */
export function totalOf({ artwork_cents = 0, delivery_cents = 0, other_cents = 0 }) {
  for (const [k, v] of Object.entries({ artwork_cents, delivery_cents, other_cents }))
    if (!Number.isInteger(v) || v < 0) throw new Bad(`AML gate: ${k} must be whole cents`, 500);
  return artwork_cents + delivery_cents + other_cents;
}

/* ---------------------------------------------------------------- installation and fail-closed */
export async function installed(env) {
  try { await env.DB.prepare('SELECT 1 FROM aml_ledger LIMIT 1').all(); await env.DB.prepare('SELECT 1 FROM aml_cases LIMIT 1').all(); return true; }
  catch { return false; }
}
const iso = d => new Date(d).toISOString();
async function event(env, { case_id = null, ledger_id = null, actor, action, detail = {} }) {
  await env.DB.prepare('INSERT INTO aml_events (at, case_id, ledger_id, actor, action, detail) VALUES (?,?,?,?,?,?)')
    .bind(now(), case_id, ledger_id, actor, action, JSON.stringify(detail)).run();
}

/* Rows created by checkout flows stop counting when the purchase they stood for ended unpaid (expired, cancelled,
   failed). Completed purchases count for the whole window. Run before every assessment. */
async function reconcile(env) {
  await env.DB.prepare(`UPDATE aml_ledger SET state = 'void', retain_until = ${VOID_KEEP}, updated_at = ? WHERE source = 'online_basket' AND state IN ('pending','blocked')
      AND source_ref IN (SELECT id FROM checkout_baskets WHERE status IN ('failed','expired','cancelled'))`).bind(voidUntil(), keepUntil(), now()).run().catch(() => {});
  await env.DB.prepare(`UPDATE aml_ledger SET state = 'completed', retain_until = COALESCE(retain_until, ?), updated_at = ? WHERE source = 'online_basket' AND state = 'pending'
      AND source_ref IN (SELECT id FROM checkout_baskets WHERE status = 'paid')`).bind(keepUntil(), now()).run().catch(() => {});
  await env.DB.prepare(`UPDATE aml_ledger SET state = 'void', retain_until = ${VOID_KEEP}, updated_at = ? WHERE source = 'online_quote' AND state IN ('pending','blocked')
      AND source_ref IN (SELECT id FROM checkout_orders WHERE status IN ('expired','cancelled') AND payment_status IN ('none','failed'))`).bind(voidUntil(), keepUntil(), now()).run().catch(() => {});
  await env.DB.prepare(`UPDATE aml_ledger SET state = 'completed', retain_until = COALESCE(retain_until, ?), updated_at = ? WHERE source = 'online_quote' AND state = 'pending'
      AND source_ref IN (SELECT id FROM checkout_orders WHERE payment_status IN ('paid','partially_refunded','refunded'))`).bind(keepUntil(), now()).run().catch(() => {});
}

/* Apparently linked ledger rows: any shared normalised key within the window, any channel, any artist. Also the
   pre-existing email-only check on checkout_orders (orders made before this ledger existed), so history is not lost. */
const since = () => WINDOW_DAYS ? iso(Date.now() - WINDOW_DAYS * 86400_000) : '0000';
async function linkedRows(env, keys, excludeId) {
  const conds = [], vals = [];
  for (const k of LINK_KEYS) if (keys[k]) { conds.push(`${k} = ?`); vals.push(keys[k]); }
  if (!conds.length) return [];
  const rows = (await env.DB.prepare(`SELECT * FROM aml_ledger WHERE (${conds.join(' OR ')}) AND state <> 'void' AND created_at >= ? AND id <> ?`)
    .bind(...vals, since(), excludeId || '').all()).results || [];
  return rows.map(r => ({ ...r, link_reason: LINK_KEYS.filter(k => keys[k] && r[k] === keys[k]).map(k => LINK_LABEL[k]).join(', ') }));
}
/* Orders made before the ledger existed (email only). Any order the ledger already represents, directly (a quote) or
   through its basket, is excluded here, so the same money is never counted twice and the two totals can be added. */
async function legacyEmailTotal(env, email, excludeRefs) {
  if (!email) return 0;
  const has = async t => !!(await env.DB.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").bind(t).first());
  if (!(await has('checkout_orders'))) return 0;                          // the payment pilot was never installed: no history
  const viaBasket = (await has('basket_lines'))
    ? "AND id NOT IN (SELECT bl.order_id FROM basket_lines bl JOIN aml_ledger al ON al.source = 'online_basket' AND al.source_ref = bl.basket_id)" : '';
  // any other error propagates: the gate then fails closed instead of under-counting
  const r = await env.DB.prepare(`SELECT id, artwork_cents + COALESCE(delivery_cents, 0) AS t FROM checkout_orders WHERE lower(buyer_email) = lower(?) AND created_at >= ?
      AND artwork_cents IS NOT NULL AND (payment_status <> 'none' AND payment_status <> 'failed' OR status IN ('quoted','checkout_open'))
      AND id NOT IN (SELECT source_ref FROM aml_ledger WHERE source = 'online_quote')
      ${viaBasket}`).bind(email, since()).all();
  return (r.results || []).filter(x => !excludeRefs.has(x.id)).reduce((a, x) => a + x.t, 0);
}

/* ---------------------------------------------------------------- the gate
   assess(): records the transaction in the ledger, aggregates apparently linked transactions and decides.
   Returns { ok: true } or { ok: false, case: {...}, message }. Throws Bad(503) when the gate cannot run (fail closed). */
export async function assess(env, tx) {
  if (!(await installed(env))) throw failClosed('aml tables missing');
  try {
    await reconcile(env);
    const total = totalOf(tx), keys = keysFor(tx.buyer), t = now();
    // one ledger row per source transaction; a retry of the same transaction updates its value instead of adding another
    const prev = await env.DB.prepare('SELECT * FROM aml_ledger WHERE source = ? AND source_ref = ?').bind(tx.source, tx.source_ref).first();
    const id = prev ? prev.id : rid('al');
    if (prev) await env.DB.prepare(`UPDATE aml_ledger SET artwork_cents = ?, delivery_cents = ?, other_cents = ?, total_cents = ?, buyer_name = ?, buyer_email = ?,
        key_email = ?, key_eircode = ?, key_phone = ?, key_name_town = ?, artist_ids = ?, state = CASE WHEN state = 'void' THEN 'pending' ELSE state END, retain_until = CASE WHEN state = 'void' THEN NULL ELSE retain_until END, updated_at = ? WHERE id = ?`)
      .bind(tx.artwork_cents || 0, tx.delivery_cents || 0, tx.other_cents || 0, total, tx.buyer.name || null, tx.buyer.email || null,
        keys.key_email, keys.key_eircode, keys.key_phone, keys.key_name_town, JSON.stringify(tx.artist_ids || []), t, id).run();
    else await env.DB.prepare(`INSERT INTO aml_ledger (id, source, source_ref, state, artist_ids, artwork_cents, delivery_cents, other_cents, total_cents, buyer_name, buyer_email,
        key_email, key_eircode, key_phone, key_name_town, created_at, updated_at, retain_until) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(id, tx.source, tx.source_ref, tx.state || 'pending', JSON.stringify(tx.artist_ids || []), tx.artwork_cents || 0, tx.delivery_cents || 0, tx.other_cents || 0,
        total, tx.buyer.name || null, tx.buyer.email || null, keys.key_email, keys.key_eircode, keys.key_phone, keys.key_name_town, t, t, tx.state === 'completed' ? keepUntil() : null).run();
    const linked = await linkedRows(env, keys, id);
    const ledgerLinked = linked.reduce((a, r) => a + r.total_cents, 0);
    // orders that belong to this basket or to linked baskets are the same money as their ledger rows: never counted twice
    const own = new Set([tx.source_ref, ...linked.map(r => r.source_ref)]);
    const basketRefs = [tx.source, ...linked.map(r => r.source)].includes('online_basket') ? [...own] : [];
    for (const bid of basketRefs) {
      const r = await env.DB.prepare('SELECT order_id FROM basket_lines WHERE basket_id = ?').bind(bid).all().catch(() => ({ results: [] }));   // only narrows exclusions (legacy excludes ledger orders itself)
      for (const x of r.results || []) own.add(x.order_id);
    }
    const legacy = await legacyEmailTotal(env, tx.buyer.email, own);
    const aggregate = total + ledgerLinked + legacy;
    // a transaction already cleared by the compliance desk (offline or commercial only) may proceed
    const cleared = prev && prev.case_id ? await env.DB.prepare("SELECT status FROM aml_cases WHERE id = ?").bind(prev.case_id).first() : null;
    if (aggregate < THRESHOLD_CENTS) return { ok: true, ledger_id: id, total_cents: total, aggregate_cents: aggregate };
    if (cleared && cleared.status === 'cleared' && !String(tx.source).startsWith('online_'))
      return { ok: true, ledger_id: id, total_cents: total, aggregate_cents: aggregate, cleared_case: prev.case_id };
    // one open case per buyer: a further held attempt joins the open case it is linked to (no second case, no second email)
    const openLinked = await env.DB.prepare(`SELECT c.id FROM aml_cases c WHERE c.status IN ('review_required','cdd_in_progress','str_under_consideration')
        AND c.id IN (SELECT case_id FROM aml_ledger WHERE id IN (${linked.map(() => '?').join(',') || "''"}) AND case_id IS NOT NULL) ORDER BY c.created_at LIMIT 1`).bind(...linked.map(r => r.id)).first();
    const c = await openCase(env, { trigger: total >= THRESHOLD_CENTS ? 'threshold' : 'linked', channel: tx.source, aggregate, buyer: tx.buyer,
      items: [{ id, link_reason: 'this transaction' }, ...linked.map(r => ({ id: r.id, link_reason: r.link_reason || 'same buyer (email history)' }))],
      summary: total >= THRESHOLD_CENTS
        ? `A ${label(tx.source)} of EUR ${eur(total)} (artwork EUR ${eur(tx.artwork_cents || 0)}, delivery EUR ${eur(tx.delivery_cents || 0)}, other EUR ${eur(tx.other_cents || 0)}) reaches the EUR 10,000 threshold.`
        : `A ${label(tx.source)} of EUR ${eur(total)} together with ${linked.length || 'earlier'} apparently linked transaction(s) reaches EUR ${eur(aggregate)}.`,
      existing: (prev && prev.case_id) || (openLinked && openLinked.id) });
    await env.DB.prepare("UPDATE aml_ledger SET state = 'blocked', case_id = ?, updated_at = ? WHERE id = ?").bind(c.id, now(), id).run();
    await event(env, { case_id: c.id, ledger_id: id, actor: 'system', action: 'transaction_held', detail: { source: tx.source, source_ref: tx.source_ref, total_cents: total, aggregate_cents: aggregate } });
    return { ok: false, ledger_id: id, case: c, total_cents: total, aggregate_cents: aggregate, message: CUSTOMER_MESSAGE };
  } catch (e) {
    if (e instanceof Bad) throw e;
    throw failClosed(String(e && e.message || e));
  }
}
function failClosed(why) { const e = new Bad(UNAVAILABLE_MESSAGE, 503); e.code = 'aml_unavailable'; e.detail = why; return e; }
const eur = c => (c / 100).toFixed(2);
const label = s => ({ online_quote: 'online purchase', online_basket: 'online basket', offline_sale: 'sale facilitated offline', commercial_invoice: 'commercial invoice' })[s] || 'transaction';

/* Throwing form for checkout routes: refuse with the approved, non-accusatory message (409, code aml_review). */
export async function gate(env, tx) {
  const r = await assess(env, tx);
  if (r.ok) return r;
  const e = new Bad(CUSTOMER_MESSAGE, 409); e.code = 'aml_review'; e.case_reference = r.case.reference; throw e;
}

/* Re-assessment just before money moves (basket capture, quote checkout): purchases opened at the same moment, or split
   across baskets and artists, are aggregated again against everything recorded since. Fails closed. */
export async function recheck(env, source, source_ref) {
  if (!(await installed(env))) throw failClosed('aml tables missing');
  const row = await env.DB.prepare('SELECT * FROM aml_ledger WHERE source = ? AND source_ref = ?').bind(source, source_ref).first().catch(() => null);
  if (!row) throw failClosed('no gate record for this transaction');
  return gate(env, { source, source_ref, state: row.state, artist_ids: JSON.parse(row.artist_ids || '[]'), artwork_cents: row.artwork_cents,
    delivery_cents: row.delivery_cents, other_cents: row.other_cents,
    buyer: { name: row.buyer_name, email: row.buyer_email, phone: row.key_phone, eircode: row.key_eircode, town: row.key_name_town ? row.key_name_town.split('|')[1] : null } });
}

/* Mark a ledger row's outcome when the purchase it stands for ends (called from payment success or expiry paths). */
export async function settle(env, source, source_ref, state) {
  if (!['completed', 'void'].includes(state) || !(await installed(env))) return;
  await env.DB.prepare(`UPDATE aml_ledger SET state = ?, retain_until = COALESCE(retain_until, CASE WHEN ? = 'void' AND case_id IS NULL THEN ? ELSE ? END), updated_at = ? WHERE source = ? AND source_ref = ? AND state IN ('pending','blocked')`).bind(state, state, voidUntil(), keepUntil(), now(), source, source_ref).run();
}

/* ---------------------------------------------------------------- cases */
async function openCase(env, { trigger, channel, aggregate, buyer, items, summary, existing }) {
  if (existing) {
    const ex = await env.DB.prepare('SELECT * FROM aml_cases WHERE id = ?').bind(existing).first();
    if (ex && !['cleared', 'declined', 'closed'].includes(ex.status)) {
      await env.DB.prepare('UPDATE aml_cases SET aggregate_cents = MAX(aggregate_cents, ?), updated_at = ? WHERE id = ?').bind(aggregate, now(), ex.id).run();
      await linkItems(env, ex.id, items);
      return ex;
    }
  }
  const t = now(), id = rid('ac'), reference = `PA-AML-${t.slice(2, 10).replace(/-/g, '')}-${rid('', 4).toUpperCase()}`;
  await env.DB.prepare(`INSERT INTO aml_cases (id, reference, status, trigger, channel, aggregate_cents, buyer_name, buyer_email, summary, next_action, next_action_due, created_at, updated_at)
      VALUES (?,?, 'review_required', ?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, reference, trigger, channel, aggregate, buyer.name || null, buyer.email || null, summary,
      'Review the transaction and linked items; contact the buyer to begin customer due diligence', iso(Date.now() + 2 * 86400_000).slice(0, 10), t, t).run();
  await linkItems(env, id, items);
  await event(env, { case_id: id, actor: 'system', action: 'case_opened', detail: { trigger, channel, aggregate_cents: aggregate } });
  return { id, reference, status: 'review_required' };
}
async function linkItems(env, caseId, items) {
  for (const it of items) await env.DB.prepare('INSERT OR IGNORE INTO aml_case_items (case_id, ledger_id, link_reason) VALUES (?,?,?)').bind(caseId, it.id, it.link_reason).run();
}
/* Notifications (founder decision 2 Dec 2026). Sent only by the Studio's scheduled job (every 15 minutes), never from
   the public checkout, so there is one sender and one record. Each email carries the case reference, a general status
   and a link to the case in the Studio (behind Studio sign-in). No buyer name, email, address or amount.
   Sent once when a case opens, and once more only if its next-action date passes while it is still open; never again
   for the same unresolved case otherwise. A failed send never releases a transaction: the case stays held on the desk,
   the attempt is recorded at most once a day, and the next run tries again. */
const STATUS_TEXT = { review_required: 'Review required', cdd_in_progress: 'Due diligence in progress', str_under_consideration: 'Under consideration' };
function caseLink(env, id) {
  const base = String(env.STUDIO_PUBLIC_URL || '').replace(/\/+$/, '');
  return `${base}/admin/compliance#/case/${encodeURIComponent(id)}`;
}
async function sendOnce(env, c, kind, key) {
  const done = await env.DB.prepare("SELECT 1 FROM aml_events WHERE case_id = ? AND action = 'administrator_notified' AND json_extract(detail, '$.key') = ?").bind(c.id, key).first();
  if (done) return 'already';
  const to = String(env.COMPLIANCE_NOTIFY_EMAIL || env.FOUNDER_NOTIFY_EMAIL || '').trim();
  let r = { sent: false, detail: 'no compliance address configured' };
  if (to) {
    const status = STATUS_TEXT[c.status] || c.status;
    const subject = kind === 'opened' ? `PlotArt compliance: ${c.reference} needs review` : `PlotArt compliance: ${c.reference} next action overdue`;
    const lead = kind === 'opened' ? 'A transaction is held and needs review.' : `The next action on this case was due on ${c.next_action_due}.`;
    try {
      r = await send(env, { to, subject, idempotencyKey: `aml-${key}`,
        text: `${lead}\n\nCase: ${c.reference}\nStatus: ${status}\n\nOpen the case in PlotArt Studio (sign-in required):\n${caseLink(env, c.id)}\n\nNo customer details are included in this email.` });
    } catch (e) { r = { sent: false, detail: String(e && e.message || e).slice(0, 200) }; }
  }
  if (r.sent) { await event(env, { case_id: c.id, actor: 'system', action: 'administrator_notified', detail: { key, kind } }); return 'sent'; }
  const today = now().slice(0, 10);
  const logged = await env.DB.prepare("SELECT 1 FROM aml_events WHERE case_id = ? AND action = 'notification_not_sent' AND json_extract(detail, '$.key') = ? AND substr(at, 1, 10) = ?").bind(c.id, key, today).first();
  if (!logged) await event(env, { case_id: c.id, actor: 'system', action: 'notification_not_sent', detail: { key, kind, detail: r.detail } });
  return 'failed';
}
export async function notifyPending(env, { daily = false } = {}) {
  if (!(await installed(env))) return { skipped: 'not installed' };
  const out = { opened: 0, overdue: 0, failed: 0 };
  const open = (await env.DB.prepare(`SELECT * FROM aml_cases WHERE status IN ('review_required','cdd_in_progress','str_under_consideration') ORDER BY created_at`).all()).results || [];
  for (const c of open.filter(c => c.trigger !== 'concern')) {   // a case the administrator opened by hand needs no email about itself
    const r = await sendOnce(env, c, 'opened', `${c.id}-opened`);
    if (r === 'sent') out.opened++; else if (r === 'failed') out.failed++;
  }
  if (daily) {
    const today = now().slice(0, 10);
    for (const c of open.filter(c => c.next_action_due && c.next_action_due < today)) {
      const r = await sendOnce(env, c, 'overdue', `${c.id}-overdue-${c.next_action_due}`);
      if (r === 'sent') out.overdue++; else if (r === 'failed') out.failed++;
    }
  }
  return out;
}

/* ---------------------------------------------------------------- access: compliance administrators only */
export function isComplianceAdmin(env, me) {
  if (!me || me.role !== 'founder' || !me.email) return false;
  const list = String(env.COMPLIANCE_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  return list.length ? list.includes(me.email.toLowerCase()) : true;   // unset: founders only (the only administrators)
}

/* ---------------------------------------------------------------- desk API */
export async function desk(env) {
  if (!(await installed(env))) throw new Bad('The compliance tables are not installed yet (migration 0038)', 409);
  await reconcile(env);
  const cases = (await env.DB.prepare(`SELECT * FROM aml_cases ORDER BY CASE WHEN status IN ('cleared','declined','closed') THEN 1 ELSE 0 END, created_at DESC LIMIT 200`).all()).results || [];
  const offline = (await env.DB.prepare('SELECT * FROM aml_offline_sales ORDER BY created_at DESC LIMIT 100').all()).results || [];
  const open = cases.filter(c => !['cleared', 'declined', 'closed'].includes(c.status));
  const overdue = open.filter(c => c.next_action_due && c.next_action_due < now().slice(0, 10));
  const enquiries = await highValueEnquiries(env);
  return { threshold_cents: THRESHOLD_CENTS, window_days: WINDOW_DAYS, cases, offline, high_value_enquiries: enquiries, counts: { open: open.length, overdue: overdue.length },
    outstanding: open.map(c => ({ reference: c.reference, next_action: c.next_action, due: c.next_action_due })) };
}
export async function caseView(env, id) {
  const c = await env.DB.prepare('SELECT * FROM aml_cases WHERE id = ?').bind(String(id || '')).first();
  if (!c) throw new Bad('Not found', 404);
  const items = (await env.DB.prepare(`SELECT l.*, i.link_reason FROM aml_case_items i JOIN aml_ledger l ON l.id = i.ledger_id WHERE i.case_id = ? ORDER BY l.created_at`).bind(c.id).all()).results || [];
  const history = (await env.DB.prepare('SELECT at, actor, action, detail FROM aml_events WHERE case_id = ? ORDER BY id').bind(c.id).all()).results || [];
  return { case: c, items: items.map(({ key_email, key_eircode, key_phone, key_name_town, ...r }) => r), history };
}
export async function updateCase(env, actor, id, b = {}) {
  const c = await env.DB.prepare('SELECT * FROM aml_cases WHERE id = ?').bind(String(id || '')).first();
  if (!c) throw new Bad('Not found', 404);
  if (['declined', 'closed'].includes(c.status) && b.status && b.status !== c.status) throw new Bad('A declined or closed case cannot be reopened; open a new case instead', 409);
  const next = {};
  if (b.status !== undefined) { if (!CASE_STATUSES.includes(b.status)) throw new Bad('Unknown status'); next.status = b.status; }
  if (b.risk_rating !== undefined) { if (!RISK.includes(b.risk_rating)) throw new Bad('Unknown risk rating'); next.risk_rating = b.risk_rating; }
  if (b.cdd_status !== undefined) { if (!CDD.includes(b.cdd_status)) throw new Bad('Unknown due diligence status'); next.cdd_status = b.cdd_status; }
  if (b.legal_hold !== undefined) {
    const h = b.legal_hold === true || b.legal_hold === 1 || b.legal_hold === '1' || b.legal_hold === 'on' ? 1 : 0;
    if (h !== c.legal_hold) { if (!String(b.reason || '').trim()) throw new Bad('Give the reason for placing or lifting the legal hold', 400); next.legal_hold = h; }
  }
  if (b.next_action !== undefined) next.next_action = String(b.next_action).slice(0, 300) || null;
  if (b.next_action_due !== undefined) { if (b.next_action_due && !/^\d{4}-\d{2}-\d{2}$/.test(b.next_action_due)) throw new Bad('Give the due date as YYYY-MM-DD'); next.next_action_due = b.next_action_due || null; }
  // clearing needs a recorded risk rating and verified (or explicitly documented) due diligence, and a written reason
  const status = next.status || c.status, risk = next.risk_rating || c.risk_rating, cdd = next.cdd_status || c.cdd_status;
  if (next.status === 'cleared') {
    if (risk === 'not_assessed') throw new Bad('Record a risk rating before clearing the case', 409);
    if (cdd !== 'verified') throw new Bad('Customer due diligence must be recorded as verified before clearing the case', 409);
    if (risk === 'high') throw new Bad('A high-risk case cannot be cleared on this desk; record your decision as declined or STR under consideration', 409);
    if (!String(b.reason || '').trim()) throw new Bad('Give the reason for clearing the case', 400);
  }
  if (['declined', 'str_under_consideration'].includes(next.status) && !String(b.reason || '').trim()) throw new Bad('Give the reason for this decision', 400);
  // a case being considered for a suspicious transaction report is kept, whatever its retention date, until the hold is lifted
  if (next.status === 'str_under_consideration' && !c.legal_hold) next.legal_hold = 1;
  if (['cleared', 'declined', 'closed'].includes(next.status)) next.retain_until = keepUntil();
  if (!Object.keys(next).length) throw new Bad('Nothing to change');
  const sets = Object.keys(next).map(k => `${k} = ?`);
  const decided = ['cleared', 'declined', 'str_under_consideration', 'closed'].includes(status) && next.status;
  await env.DB.prepare(`UPDATE aml_cases SET ${sets.join(', ')}${decided ? ', decided_by = ?, decided_at = ?' : ''}, updated_at = ? WHERE id = ?`)
    .bind(...Object.values(next), ...(decided ? [actor, now()] : []), now(), c.id).run();
  // held online attempts never completed: once the case is decided they stop counting. Offline sales and commercial
  // invoices count as completed when cleared and stop counting when declined.
  if (['cleared', 'declined', 'closed'].includes(next.status)) {
    const ids = "SELECT ledger_id FROM aml_case_items WHERE case_id = ?";
    await env.DB.prepare(`UPDATE aml_ledger SET state = 'void', retain_until = COALESCE(retain_until, ?), updated_at = ? WHERE id IN (${ids}) AND state = 'blocked' AND source IN ('online_quote','online_basket')`).bind(keepUntil(), now(), c.id).run();
    await env.DB.prepare(`UPDATE aml_ledger SET state = ?, retain_until = COALESCE(retain_until, ?), updated_at = ? WHERE id IN (${ids}) AND state = 'blocked' AND source = 'commercial_invoice'`)
      .bind(next.status === 'cleared' ? 'completed' : 'void', keepUntil(), now(), c.id).run();
    // an offline sale cleared by the desk may now go ahead; it still counts (pending) and is completed separately
    await env.DB.prepare(`UPDATE aml_ledger SET state = ?, updated_at = ? WHERE id IN (${ids}) AND state = 'blocked' AND source = 'offline_sale'`)
      .bind(next.status === 'cleared' ? 'pending' : 'void', now(), c.id).run();
    if (next.status !== 'cleared') await env.DB.prepare(`UPDATE aml_ledger SET retain_until = COALESCE(retain_until, ?) WHERE id IN (${ids}) AND state = 'void'`).bind(keepUntil(), c.id).run();
  }
  if (next.status === 'declined') await env.DB.prepare("UPDATE aml_offline_sales SET status = 'declined', retain_until = COALESCE(retain_until, '" + keepUntil() + "') WHERE id IN (SELECT l.source_ref FROM aml_case_items i JOIN aml_ledger l ON l.id = i.ledger_id WHERE i.case_id = ? AND l.source = 'offline_sale')").bind(c.id).run();
  if (next.status === 'cleared') await env.DB.prepare("UPDATE aml_offline_sales SET status = 'cleared' WHERE id IN (SELECT l.source_ref FROM aml_case_items i JOIN aml_ledger l ON l.id = i.ledger_id WHERE i.case_id = ? AND l.source = 'offline_sale')").bind(c.id).run();
  await event(env, { case_id: c.id, actor, action: next.status ? `status_${next.status}` : 'case_updated', detail: { ...next, reason: b.reason ? String(b.reason).slice(0, 1000) : undefined } });
  return caseView(env, c.id);
}
export async function addNote(env, actor, id, b = {}) {
  const c = await env.DB.prepare('SELECT id FROM aml_cases WHERE id = ?').bind(String(id || '')).first();
  if (!c) throw new Bad('Not found', 404);
  const text = String(b.note || '').trim();
  if (!text) throw new Bad('Write the note');
  await event(env, { case_id: c.id, actor, action: 'note', detail: { note: text.slice(0, 4000) } });
  return caseView(env, c.id);
}
/* Any administrator can open a case at any value when something seems wrong: the threshold is not an exemption. */
export async function manualCase(env, actor, b = {}) {
  const summary = String(b.summary || '').trim();
  if (!summary) throw new Bad('Describe what prompted the case');
  const t = now(), id = rid('ac'), reference = `PA-AML-${t.slice(2, 10).replace(/-/g, '')}-${rid('', 4).toUpperCase()}`;
  await env.DB.prepare(`INSERT INTO aml_cases (id, reference, status, trigger, channel, aggregate_cents, buyer_name, buyer_email, summary, created_at, updated_at)
      VALUES (?,?, 'review_required', 'concern', 'manual', ?,?,?,?,?,?)`).bind(id, reference, Math.max(0, parseInt(b.value_cents, 10) || 0), b.buyer_name || null, b.buyer_email || null, summary.slice(0, 1000), t, t).run();
  await event(env, { case_id: id, actor, action: 'case_opened', detail: { trigger: 'concern' } });
  return caseView(env, id);
}

/* ---------------------------------------------------------------- offline and enquiry-led sales facilitated by PlotArt
   Founder decision 2 Dec 2026: assessed BEFORE completion. The administrator checks a proposed sale on the desk before
   it is agreed; it enters the same ledger at once (state pending, so it counts and links with everything else).
     proposed             below the threshold, alone and with linked transactions: may go ahead
     awaiting_compliance  held: a case is open; the sale must not complete until the case is cleared
     cleared              the case was cleared after due diligence: may go ahead
     completed            the administrator confirmed the sale completed (re-checked at that moment)
     not_proceeding       the sale did not go ahead: it stops counting
     declined             the case was declined: it must not go ahead
     recorded             a sale entered after it had already completed (kept for the record; reached only by choosing so)
   Nothing here contacts the buyer or the artist. */
const OFFLINE_OPEN = ['proposed', 'awaiting_compliance', 'cleared'];
export async function recordOfflineSale(env, actor, b = {}) {
  if (!(await installed(env))) throw new Bad('The compliance tables are not installed yet (migration 0038)', 409);
  const c = (v, n) => { const x = Math.round(Number(v || 0) * 100); if (!Number.isFinite(x) || x < 0) throw new Bad(`${n}: give an amount in euro`); return x; };
  const need = (v, n, max = 160) => { const s = String(v || '').trim(); if (!s) throw new Bad(`${n} is required`); return s.slice(0, max); };
  const already = b.stage === 'completed';
  const sale = { id: rid('os'), sale_date: /^\d{4}-\d{2}-\d{2}$/.test(b.sale_date || '') ? b.sale_date : now().slice(0, 10),
    artist_id: b.artist_id ? String(b.artist_id).slice(0, 64) : null, artist_name: need(b.artist_name, 'Artist'), artwork_title: need(b.artwork_title, 'Artwork'),
    route: ['enquiry', 'commercial', 'event', 'other'].includes(b.route) ? b.route : 'enquiry',
    artwork_cents: c(b.artwork_eur, 'Artwork price'), delivery_cents: c(b.delivery_eur, 'Delivery'), other_cents: c(b.other_eur, 'Other charges'),
    buyer_name: need(b.buyer_name, 'Buyer name'), buyer_email: b.buyer_email ? String(b.buyer_email).slice(0, 200) : null,
    buyer_phone: b.buyer_phone ? String(b.buyer_phone).slice(0, 40) : null, buyer_eircode: b.buyer_eircode ? String(b.buyer_eircode).slice(0, 12) : null,
    buyer_town: b.buyer_town ? String(b.buyer_town).slice(0, 80) : null };
  const r = await assess(env, { source: 'offline_sale', source_ref: sale.id, state: already ? 'completed' : 'pending', artist_ids: sale.artist_id ? [sale.artist_id] : [],
    artwork_cents: sale.artwork_cents, delivery_cents: sale.delivery_cents, other_cents: sale.other_cents,
    buyer: { name: sale.buyer_name, email: sale.buyer_email, phone: sale.buyer_phone, eircode: sale.buyer_eircode, town: sale.buyer_town } });
  const status = !r.ok ? 'awaiting_compliance' : already ? 'recorded' : 'proposed';
  await env.DB.prepare(`INSERT INTO aml_offline_sales (id, sale_date, artist_id, artist_name, artwork_title, route, artwork_cents, delivery_cents, other_cents, buyer_name, buyer_email,
      buyer_phone, buyer_eircode, buyer_town, status, recorded_by, created_at, retain_until) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(sale.id, sale.sale_date, sale.artist_id, sale.artist_name, sale.artwork_title, sale.route, sale.artwork_cents, sale.delivery_cents, sale.other_cents,
      sale.buyer_name, sale.buyer_email, sale.buyer_phone, sale.buyer_eircode, sale.buyer_town, status, actor, now(), status === 'recorded' ? keepUntil() : null).run();
  await event(env, { case_id: r.ok ? null : r.case.id, ledger_id: r.ledger_id, actor, action: already ? 'offline_sale_recorded' : 'offline_sale_checked', detail: { id: sale.id, status, total_cents: r.total_cents } });
  return { sale: { ...sale, status }, held: !r.ok, case: r.ok ? null : r.case };
}
/* Confirm a checked sale completed. Re-assessed at that moment against everything recorded since the check. */
export async function completeOfflineSale(env, actor, id) {
  const o = await env.DB.prepare('SELECT * FROM aml_offline_sales WHERE id = ?').bind(String(id || '')).first();
  if (!o) throw new Bad('Not found', 404);
  if (!['proposed', 'cleared'].includes(o.status)) throw new Bad(o.status === 'awaiting_compliance' ? 'This sale is held for compliance review and must not complete until the case is cleared' : `This sale is ${o.status.replace(/_/g, ' ')}`, 409);
  const row = await env.DB.prepare("SELECT * FROM aml_ledger WHERE source = 'offline_sale' AND source_ref = ?").bind(o.id).first();
  if (!row) throw failClosed('no gate record for this sale');
  const r = await assess(env, { source: 'offline_sale', source_ref: o.id, artist_ids: JSON.parse(row.artist_ids || '[]'), artwork_cents: o.artwork_cents, delivery_cents: o.delivery_cents,
    other_cents: o.other_cents, buyer: { name: o.buyer_name, email: o.buyer_email, phone: o.buyer_phone, eircode: o.buyer_eircode, town: o.buyer_town } });
  if (!r.ok) {
    await env.DB.prepare("UPDATE aml_offline_sales SET status = 'awaiting_compliance' WHERE id = ?").bind(o.id).run();
    await event(env, { case_id: r.case.id, ledger_id: row.id, actor, action: 'offline_sale_held_at_completion', detail: { id: o.id } });
    return { held: true, case: r.case };
  }
  await env.DB.prepare("UPDATE aml_ledger SET state = 'completed', retain_until = ?, updated_at = ? WHERE id = ?").bind(keepUntil(), now(), row.id).run();
  await env.DB.prepare("UPDATE aml_offline_sales SET status = 'completed', retain_until = ? WHERE id = ?").bind(keepUntil(), o.id).run();
  await event(env, { case_id: row.case_id || null, ledger_id: row.id, actor, action: 'offline_sale_completed', detail: { id: o.id } });
  return { held: false };
}
export async function stopOfflineSale(env, actor, id) {
  const o = await env.DB.prepare('SELECT * FROM aml_offline_sales WHERE id = ?').bind(String(id || '')).first();
  if (!o) throw new Bad('Not found', 404);
  if (!OFFLINE_OPEN.includes(o.status)) throw new Bad(`This sale is ${o.status.replace(/_/g, ' ')}`, 409);
  const row = await env.DB.prepare("SELECT id, case_id FROM aml_ledger WHERE source = 'offline_sale' AND source_ref = ?").bind(o.id).first();
  const keep = row && row.case_id ? keepUntil() : voidUntil();   // never part of a case: 12 months, like other unpaid attempts
  if (row) await env.DB.prepare("UPDATE aml_ledger SET state = 'void', retain_until = ?, updated_at = ? WHERE id = ?").bind(keep, now(), row.id).run();
  await env.DB.prepare("UPDATE aml_offline_sales SET status = 'not_proceeding', retain_until = ? WHERE id = ?").bind(keep, o.id).run();
  await event(env, { case_id: row ? row.case_id : null, ledger_id: row ? row.id : null, actor, action: 'offline_sale_not_proceeding', detail: { id: o.id } });
  return { ok: true };
}
/* Enquiries PlotArt introduced for artworks listed at EUR 10,000 or more in the last 90 days, read from the existing
   enquiry log (no new register). Shown on the desk so a sale can be checked before it completes. No buyer details. */
export async function highValueEnquiries(env) {
  const since = iso(Date.now() - 90 * 86400_000);
  const r = await env.DB.prepare(`SELECT e.reference, e.introduced_at, e.route, a.title AS artwork_title, a.price_eur, ar.display_name AS artist_name
      FROM enquiry_log e JOIN artworks a ON a.id = e.artwork_id LEFT JOIN artists ar ON ar.id = e.artist_id
      WHERE e.corrects IS NULL AND e.introduced_at >= ? AND a.price_eur >= ? ORDER BY e.introduced_at DESC LIMIT 50`).bind(since, THRESHOLD_CENTS / 100).all().catch(() => ({ results: [] }));
  return r.results || [];
}

/* ---------------------------------------------------------------- retention: lawful disposal (daily, Studio scheduler)
   Deletes, in one batch, whatever has reached its retention date: cases decided more than 5 years ago and not under
   legal hold (with their items and history), then transactions and offline sales whose own date has passed and that no
   retained case still covers. The database triggers refuse anything earlier, so a fault here can never delete early.
   Only a count is recorded (no personal data in the record of the deletion). */
export async function sweep(env) {
  if (!(await installed(env))) return { skipped: 'not installed' };
  const due = "legal_hold = 0 AND retain_until IS NOT NULL AND julianday(retain_until) <= julianday('now')";
  const cases = (await env.DB.prepare(`SELECT id FROM aml_cases WHERE ${due}`).all()).results || [];
  const ids = cases.map(c => c.id), ph = ids.map(() => '?').join(',');
  const stmts = [];
  if (ids.length) {
    stmts.push(env.DB.prepare(`DELETE FROM aml_events WHERE case_id IN (${ph})`).bind(...ids));
    stmts.push(env.DB.prepare(`DELETE FROM aml_case_items WHERE case_id IN (${ph})`).bind(...ids));
    stmts.push(env.DB.prepare(`DELETE FROM aml_cases WHERE id IN (${ph})`).bind(...ids));
  }
  const ledgerDue = `retain_until IS NOT NULL AND julianday(retain_until) <= julianday('now') AND id NOT IN (SELECT ledger_id FROM aml_case_items)`;
  stmts.push(env.DB.prepare(`DELETE FROM aml_events WHERE case_id IS NULL AND ledger_id IN (SELECT id FROM aml_ledger WHERE ${ledgerDue})`));
  stmts.push(env.DB.prepare(`DELETE FROM aml_ledger WHERE ${ledgerDue}`));
  stmts.push(env.DB.prepare(`DELETE FROM aml_offline_sales WHERE retain_until IS NOT NULL AND julianday(retain_until) <= julianday('now')
      AND id NOT IN (SELECT source_ref FROM aml_ledger WHERE source = 'offline_sale')`));
  const res = await env.DB.batch(stmts);
  const n = res.map(r => (r.meta && r.meta.changes) || 0);
  return { cases: ids.length, deleted_rows: n.reduce((a, x) => a + x, 0) };
}
