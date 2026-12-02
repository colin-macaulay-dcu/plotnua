/* PlotArt Studio · AML Compliance Desk (compliance administrators only; migration 0038, src/aml.js, 2 Dec 2026).
   One page: the desk (#/) and a case (#/case/<id>). Shows only what a compliance review needs. The server refuses every
   request from anyone who is not a compliance administrator; this script adds no access of its own. */
(() => {
  const app = document.getElementById('app');
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const eur = c => c == null ? '—' : '€' + (c / 100).toLocaleString('en-IE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const when = s => s ? new Date(s).toLocaleString('en-IE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const api = async (method, path, body) => {
    const r = await fetch(path, { method, headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json().catch(() => ({ ok: false, error: 'Unreadable response' }));
    if (!j.ok) throw new Error(j.error || 'Refused');
    return j;
  };
  const say = m => { const s = document.getElementById('saved'); if (!s) return; s.textContent = m; s.classList.add('on'); setTimeout(() => s.classList.remove('on'), 3500); };
  const fail = (f, msg) => { let b = f.querySelector('[data-err]'); if (!b) { b = document.createElement('p'); b.className = 'st-err'; b.dataset.err = ''; b.setAttribute('role', 'alert'); f.appendChild(b); } b.textContent = msg; b.hidden = false; };
  const form = f => Object.fromEntries(new FormData(f).entries());
  const pill = (t, k) => `<span class="st-pill${k ? ' st-pill--' + k : ''}">${E(t)}</span>`;
  const STATUS = { review_required: ['Review required', 'warn'], cdd_in_progress: ['Due diligence in progress', 'warn'], cleared: ['Cleared', 'ok'],
    declined: ['Declined', 'bad'], str_under_consideration: ['STR under consideration', 'bad'], closed: ['Closed', ''] };
  const RISK = { not_assessed: 'Not assessed', low: 'Low', medium: 'Medium', high: 'High' };
  const CDD = { not_started: 'Not started', requested: 'Requested', received: 'Received', verified: 'Verified', not_possible: 'Not possible' };
  const CHANNEL = { online_quote: 'Online purchase', online_basket: 'Online basket', offline_sale: 'Offline or enquiry sale', commercial_invoice: 'Commercial invoice', manual: 'Opened manually' };
  const opts = (map, cur) => Object.entries(map).map(([v, l]) => `<option value="${E(v)}"${v === cur ? ' selected' : ''}>${E(Array.isArray(l) ? l[0] : l)}</option>`).join('');
  const st = s => { const [t, k] = STATUS[s] || [s, '']; return pill(t, k); };

  async function desk() {
    let d; try { d = await api('GET', '/api/admin/compliance'); } catch (e) { app.innerHTML = `<section class="st-card"><h1 class="st-h">AML Compliance</h1><p class="st-err">${E(e.message)}</p></section>`; return; }
    const open = d.cases.filter(c => !['cleared', 'declined', 'closed'].includes(c.status)), done = d.cases.filter(c => !open.includes(c));
    const row = c => `<li class="st-row"><a href="#/case/${E(c.id)}"><b>${E(c.reference)}</b></a> ${st(c.status)}
      <span class="st-muted">${E(CHANNEL[c.channel] || c.channel)} · ${eur(c.aggregate_cents)} · risk ${E(RISK[c.risk_rating])} · CDD ${E(CDD[c.cdd_status])}</span>
      <br><span class="st-muted">${E(c.summary)}</span>${c.next_action ? `<br><span>Next: ${E(c.next_action)}${c.next_action_due ? ` (by ${E(c.next_action_due)})` : ''}</span>` : ''}</li>`;
    app.innerHTML = `
      <section class="st-card"><h1 class="st-h">AML Compliance</h1>
        <p class="st-muted">Transactions of ${eur(d.threshold_cents)} or more, alone or with apparently linked transactions (any shared email, Eircode, telephone, or name and town, within ${d.window_days} days), are held here. Qualifying purchases never complete online. Delivery and related charges are included.</p>
        <p>${pill(`${d.counts.open} open`, d.counts.open ? 'warn' : 'ok')} ${d.counts.overdue ? pill(`${d.counts.overdue} overdue`, 'bad') : ''}</p></section>
      <section class="st-card"><h2 class="st-h2">Needs review</h2>${open.length ? `<ul class="st-list">${open.map(row).join('')}</ul>` : '<p class="st-muted">Nothing is waiting.</p>'}</section>
      <section class="st-card"><h2 class="st-h2">Record a sale facilitated offline</h2>
        <p class="st-muted">For sales PlotArt introduced or arranged outside online checkout (an enquiry, a commercial client, an event). They are checked against everything else, and held if they reach the threshold.</p>
        <form id="off" class="st-grid2">
          <label class="st-f"><span class="st-lab">Sale date</span><input class="st-in" name="sale_date" type="date"></label>
          <label class="st-f"><span class="st-lab">Route</span><select class="st-in" name="route"><option value="enquiry">Enquiry</option><option value="commercial">Commercial client</option><option value="event">Event</option><option value="other">Other</option></select></label>
          <label class="st-f"><span class="st-lab">Artist</span><input class="st-in" name="artist_name" required></label><label class="st-f"><span class="st-lab">Artwork</span><input class="st-in" name="artwork_title" required></label>
          <label class="st-f"><span class="st-lab">Artwork price (€)</span><input class="st-in" name="artwork_eur" inputmode="decimal" required></label><label class="st-f"><span class="st-lab">Delivery (€)</span><input class="st-in" name="delivery_eur" inputmode="decimal"></label><label class="st-f"><span class="st-lab">Other charges (€)</span><input class="st-in" name="other_eur" inputmode="decimal"></label>
          <label class="st-f"><span class="st-lab">Buyer name</span><input class="st-in" name="buyer_name" required></label><label class="st-f"><span class="st-lab">Buyer email</span><input class="st-in" name="buyer_email" type="email"></label><label class="st-f"><span class="st-lab">Buyer telephone</span><input class="st-in" name="buyer_phone"></label>
          <label class="st-f"><span class="st-lab">Eircode</span><input class="st-in" name="buyer_eircode"></label><label class="st-f"><span class="st-lab">Town</span><input class="st-in" name="buyer_town"></label>
          <div class="st-actions" style="grid-column:1/-1"><button class="st-btn">Record sale</button></div></form></section>
      <section class="st-card"><h2 class="st-h2">Open a case at any value</h2>
        <p class="st-muted">The threshold is not an exemption: open a case whenever something about a transaction or a person seems unusual.</p>
        <form id="man" class="st-grid2"><label class="st-f" style="grid-column:1/-1"><span class="st-lab">What prompted it</span><textarea class="st-in" name="summary" required rows="3"></textarea></label>
          <label class="st-f"><span class="st-lab">Buyer name</span><input class="st-in" name="buyer_name"></label><label class="st-f"><span class="st-lab">Buyer email</span><input class="st-in" name="buyer_email" type="email"></label>
          <div class="st-actions" style="grid-column:1/-1"><button class="st-btn st-btn--ghost">Open case</button></div></form></section>
      <section class="st-card"><h2 class="st-h2">Decided</h2>${done.length ? `<ul class="st-list">${done.map(row).join('')}</ul>` : '<p class="st-muted">None yet.</p>'}</section>
      <section class="st-card"><h2 class="st-h2">Offline sales recorded</h2>${d.offline.length ? `<ul class="st-list">${d.offline.map(s => `<li class="st-row">${E(s.sale_date)} · ${E(s.artist_name)}, <i>${E(s.artwork_title)}</i> · ${eur(s.artwork_cents + s.delivery_cents + s.other_cents)} · ${E(s.buyer_name)} ${pill(s.status.replace('_', ' '), s.status === 'awaiting_compliance' ? 'warn' : s.status === 'declined' ? 'bad' : 'ok')}</li>`).join('')}</ul>` : '<p class="st-muted">None recorded.</p>'}</section>`;
    document.getElementById('off').onsubmit = async ev => { ev.preventDefault(); const f = ev.target;
      try { const r = await api('POST', '/api/admin/compliance/offline-sales', form(f)); say(r.held ? `Held for review as ${r.case.reference}` : 'Sale recorded'); desk(); } catch (e) { fail(f, e.message); } };
    document.getElementById('man').onsubmit = async ev => { ev.preventDefault(); const f = ev.target;
      try { const r = await api('POST', '/api/admin/compliance/cases', form(f)); location.hash = `#/case/${r.case.id}`; } catch (e) { fail(f, e.message); } };
  }

  async function caseView(id) {
    let d; try { d = await api('GET', `/api/admin/compliance/cases/${encodeURIComponent(id)}`); } catch (e) { app.innerHTML = `<p class="st-err">${E(e.message)}</p>`; return; }
    const c = d.case, decided = ['declined', 'closed'].includes(c.status);
    app.innerHTML = `
      <p><a href="#/">← AML Compliance</a></p>
      <section class="st-card"><h1 class="st-h">${E(c.reference)} ${st(c.status)}</h1>
        <p>${E(c.summary)}</p>
        <p class="st-muted">${E(CHANNEL[c.channel] || c.channel)} · aggregate ${eur(c.aggregate_cents)} · opened ${E(when(c.created_at))}${c.decided_at ? ` · decided ${E(when(c.decided_at))} by ${E(c.decided_by)}` : ''}</p>
        <p>Buyer: ${E(c.buyer_name || '—')} ${c.buyer_email ? `· ${E(c.buyer_email)}` : ''}</p></section>
      <section class="st-card"><h2 class="st-h2">Transactions</h2><ul class="st-list">${d.items.map(i => `<li class="st-row"><b>${E(CHANNEL[i.source] || i.source)}</b> · ${eur(i.total_cents)}
        <span class="st-muted">(artwork ${eur(i.artwork_cents)}, delivery ${eur(i.delivery_cents)}, other ${eur(i.other_cents)}) · ${E(i.state)} · ${E(i.link_reason)} · ${E(when(i.created_at))}</span>
        <br><span class="st-muted">Ref ${E(i.source_ref)} · artists ${E(JSON.parse(i.artist_ids || '[]').join(', ') || '—')} · ${E(i.buyer_name || '')} ${E(i.buyer_email || '')}</span></li>`).join('')}</ul></section>
      <section class="st-card"><h2 class="st-h2">Assessment and decision</h2>
        <form id="upd" class="st-grid2">
          <label class="st-f"><span class="st-lab">Risk rating</span><select class="st-in" name="risk_rating" ${decided ? 'disabled' : ''}>${opts(RISK, c.risk_rating)}</select></label>
          <label class="st-f"><span class="st-lab">Customer due diligence</span><select class="st-in" name="cdd_status" ${decided ? 'disabled' : ''}>${opts(CDD, c.cdd_status)}</select></label>
          <label class="st-f"><span class="st-lab">Status</span><select class="st-in" name="status" ${decided ? 'disabled' : ''}>${opts(STATUS, c.status)}</select></label>
          <label class="st-f"><span class="st-lab">Next action</span><input class="st-in" name="next_action" value="${E(c.next_action || '')}" ${decided ? 'disabled' : ''}></label>
          <label class="st-f"><span class="st-lab">Due</span><input class="st-in" name="next_action_due" type="date" value="${E(c.next_action_due || '')}" ${decided ? 'disabled' : ''}></label>
          <label class="st-f" style="grid-column:1/-1"><span class="st-lab">Reason (required to clear, decline or record an STR consideration)</span><textarea class="st-in" name="reason" rows="2" ${decided ? 'disabled' : ''}></textarea></label>
          <p class="st-muted">Clearing records your decision after verified due diligence. It does not complete an online purchase: purchases of this value are always arranged offline.</p>
          ${decided ? "" : `<div class="st-actions" style="grid-column:1/-1"><button class="st-btn">Save</button></div>`}</form></section>
      <section class="st-card"><h2 class="st-h2">Internal notes and history</h2>
        <form id="note" class="st-grid2"><label class="st-f" style="grid-column:1/-1"><span class="st-lab">Note</span><textarea class="st-in" name="note" rows="2" required></textarea></label><div class="st-actions" style="grid-column:1/-1"><button class="st-btn st-btn--ghost">Add note</button></div></form>
        <ol class="st-list">${d.history.map(h => { let x = {}; try { x = JSON.parse(h.detail); } catch {}
          return `<li class="st-row"><span class="st-muted">${E(when(h.at))} · ${E(h.actor)}</span> <b>${E(h.action.replace(/_/g, ' '))}</b>${x.note ? `: ${E(x.note)}` : ''}${x.reason ? ` · ${E(x.reason)}` : ''}</li>`; }).join('')}</ol>
        <p class="st-muted">History cannot be edited or deleted.</p></section>`;
    const u = document.getElementById('upd');
    if (!decided) u.onsubmit = async ev => { ev.preventDefault(); const b = form(ev.target);
      for (const k of ['risk_rating', 'cdd_status', 'status']) if (b[k] === c[k]) delete b[k];
      if (b.next_action === (c.next_action || '')) delete b.next_action; if (b.next_action_due === (c.next_action_due || '')) delete b.next_action_due;
      try { await api('POST', `/api/admin/compliance/cases/${encodeURIComponent(c.id)}`, b); say('Saved'); caseView(c.id); } catch (e) { fail(ev.target, e.message); } };
    document.getElementById('note').onsubmit = async ev => { ev.preventDefault();
      try { await api('POST', `/api/admin/compliance/cases/${encodeURIComponent(c.id)}/notes`, form(ev.target)); caseView(c.id); } catch (e) { fail(ev.target, e.message); } };
  }

  const go = () => { const m = location.hash.match(/^#\/case\/([a-z0-9]+)$/); return m ? caseView(m[1]) : desk(); };
  addEventListener('hashchange', go); go();
})();
