/* PlotNua · Living in the Garden: garden office comparison (30 Dec 2026). The table is complete without this file.
   Adds: Save to My Plot (the existing plotnua.myplot.v1 record, this browser only, written only when the visitor presses
   Save; My Plot's own Compare then puts two saved buildings side by side), a link to the full gallery record, the
   last-day rule for a dated price, and three analytics events, sent only after the visitor accepts analytics:
     comparison_start         once per page view, at the first use: arriving by a link to the comparison, or pressing Save,
                              Full details or a maker link in it. Merely scrolling past does not count.
     shortlist_save           a building newly saved to My Plot from the comparison
     supplier_outbound_click  PlotNua's existing event, for a maker link here (data-outbound keeps the page's shared
                              listener from counting the same click twice). */
(function () {
  'use strict';
  var KEY = 'plotnua.myplot.v1', box = document.getElementById('compare-garden-offices');
  if (!box) return;
  var status = box.querySelector('.lgc-status'), started = false;
  function send(name, p) {
    try { if (window.siteConsent && siteConsent.statistics && typeof window.gtag === 'function') { gtag('event', name, p); return true; } } catch (e) {}
    return false;
  }
  function start(how) { if (!started) started = send('comparison_start', { comparison: 'garden_offices', trigger: how }); }

  /* My Plot's record, read by its own rules. null = leave it alone (storage blocked, damaged, or a newer format). */
  function read() {
    var raw, d;
    try { raw = localStorage.getItem(KEY); } catch (e) { return null; }
    if (!raw) return { schema: 1, journeys: [], saved: [], added: [] };
    try { d = JSON.parse(raw); } catch (e) { return null; }
    if (Array.isArray(d)) d = { saved: d };
    if (!d || typeof d !== 'object' || d.schema > 1) return null;
    d.saved = (Array.isArray(d.saved) ? d.saved : []).map(function (x) { return typeof x === 'string' ? { productId: x } : x; }).filter(Boolean);
    d.schema = 1;
    return d;
  }
  var has = function (d, id) { return !!d && d.saved.some(function (x) { return x.productId === id; }); };
  function paint() {
    var d = read();
    box.querySelectorAll('tr[data-id]').forEach(function (tr) {
      var b = tr.querySelector('.lgc-save'), on = has(d, tr.dataset.id);
      b.disabled = on; b.textContent = on ? 'Saved to My Plot ✓' : 'Save to My Plot';
      b.setAttribute('aria-label', (on ? 'Saved to My Plot: ' : 'Save to My Plot: ') + tr.dataset.maker + ', ' + tr.dataset.model);
    });
    return d;
  }
  function say(d) {
    status.textContent = '';
    if (!d) { status.textContent = 'This browser is not letting PlotNua save. The comparison above still works.'; return; }
    var a = document.createElement('a'); a.href = 'your-plot.html?myplot=1';
    a.textContent = d.saved.length > 1 ? 'Compare two side by side in My Plot' : 'Open My Plot';
    status.append(d.saved.length > 1 ? d.saved.length + ' buildings saved in this browser. ' : 'Saved in this browser. Save another to compare them side by side. ', a);
  }
  function save(tr) {
    var d = read();
    if (d && !has(d, tr.dataset.id)) {
      d.saved.push({ productId: tr.dataset.id, name: tr.dataset.model, supplier: tr.dataset.maker, price: tr.dataset.price ? +tr.dataset.price : null,
        floorAreaM2: null, viewId: null, viewLabel: null, viewIds: [], savedBecause: 'You saved this from the garden office comparison.',
        savedAt: new Date().toISOString(), discovery: null, brief: null, evidence: [], resolve: null });
      d.updatedAt = new Date().toISOString();
      try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { d = null; }
      if (d) {
        send('shortlist_save', { product_id: tr.dataset.id, supplier: tr.dataset.maker, comparison: 'garden_offices' });
        try { window.dispatchEvent(new StorageEvent('storage', { key: KEY })); } catch (e) {}   /* the header's My Plot count */
      }
    }
    paint(); say(d);
    if (d) status.querySelector('a').focus({ preventScroll: true });
  }

  box.querySelectorAll('.lgc-acts').forEach(function (x) { x.hidden = false; });
  var today = '';
  try { today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) {}
  box.querySelectorAll('tr[data-fresh]').forEach(function (tr) {
    if (today > tr.dataset.fresh) { tr.querySelector('.lgc-price').innerHTML = '<b class="lgc-fig is-off">Price not currently verified</b>'; tr.dataset.price = ''; }
  });
  paint();
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) paint(); });
  window.addEventListener('pageshow', paint);

  box.addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-id]'); if (!tr) return;
    var a = e.target.closest('a');
    if (e.target.closest('.lgc-save')) { start('save'); save(tr); }
    else if (a && a.classList.contains('lgc-more')) start('details');
    else if (a && a.dataset.outbound) {
      start('maker_link');
      send('supplier_outbound_click', { supplier_domain: a.hostname.toLowerCase().replace(/^www\./, ''), page: location.pathname, product_id: tr.dataset.id, placement: a.dataset.outbound });
    }
  });
  function arrived() { if (location.hash === '#compare-garden-offices') start('link'); }
  arrived(); window.addEventListener('hashchange', arrived);
})();
