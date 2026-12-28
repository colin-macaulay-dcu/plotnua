/* PlotNua header · My Plot state (founder approval 28 Oct 2026).
   generated header companion — read-only, no storage writes, no network requests.

   The My Plot link always points at your-plot.html?myplot=1 (in the HTML), the My Plot
   view, which always opens the saved collection (an empty dashboard when nothing is
   saved) and never the Eircode / property journey. This
   script only changes how the pill LOOKS: with saved items, a filled red heart and the
   count; without, the subdued outline heart.

   The count is the same total My Plot itself shows: saved products + links the homeowner
   added, validated exactly as your-plot.html reads plotnua.myplot.v1 (duplicates collapse,
   malformed records are ignored, a schema-0 list of ids is read as saved products, a
   future schema counts as nothing). Discovery journeys are NOT counted.
   Any failure (storage blocked, private browsing, a damaged record) shows the empty state. */
(function () {
  'use strict';
  var KEY = 'plotnua.myplot.v1', SCHEMA = 1;

  function count() {
    var raw, d;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { return 0; }
    if (!raw) return 0;
    try { d = JSON.parse(raw); } catch (e) { return 0; }
    if (!d || typeof d !== 'object') return 0;
    var ver = (!Array.isArray(d) && typeof d.schema === 'number') ? d.schema : 0;
    if (ver > SCHEMA) return 0;
    var saved = Array.isArray(d) ? d : (Array.isArray(d.saved) ? d.saved : []);
    var added = (!Array.isArray(d) && Array.isArray(d.added)) ? d.added : [];
    var n = 0, seen = {}, seenAdded = {}, i, r, k;
    for (i = 0; i < saved.length; i++) {
      r = saved[i];
      if (ver === 0 && typeof r === 'string') r = { productId: r };
      if (!r || typeof r !== 'object' || typeof r.productId !== 'string' || !r.productId) continue;
      if (Object.prototype.hasOwnProperty.call(seen, r.productId)) continue;
      seen[r.productId] = 1; n++;
    }
    for (i = 0; i < added.length; i++) {
      r = added[i];
      if (!r || typeof r !== 'object') continue;
      k = String(r.url || r.name || '').trim().toLowerCase();
      if (!k || Object.prototype.hasOwnProperty.call(seenAdded, k)) continue;
      seenAdded[k] = 1; n++;
    }
    return n;
  }

  function apply() {
    var n = count(), links = document.querySelectorAll('a[data-myplot]'), i, a, c;
    for (i = 0; i < links.length; i++) {
      a = links[i];
      c = a.querySelector('.pn-hdr-count');
      if (n > 0) {
        a.classList.add('is-saved');
        a.setAttribute('aria-label', 'My Plot, ' + n + (n === 1 ? ' saved item' : ' saved items'));
        if (c) { c.textContent = n > 99 ? '99+' : String(n); c.hidden = false; }
      } else {
        a.classList.remove('is-saved');
        a.setAttribute('aria-label', 'My Plot, nothing saved yet');
        if (c) { c.textContent = ''; c.hidden = true; }
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
  // another tab changed My Plot; or this page came back from the back/forward cache
  window.addEventListener('storage', function (e) { if (!e || e.key === KEY || e.key === null) apply(); });
  window.addEventListener('pageshow', apply);
})();

/* PlotNua · tall-section reveal fallback (founder approval 6 Nov 2026: privacy notice visibility fix).
   Many pages fade a section in (".reveal" -> ".reveal.in") once a set share of it, usually 12%, is on screen.
   A section taller than about eight screens can never be 12% visible, so it stayed invisible (privacy Section 8;
   Section 7 on phones). This adds ".in" to such a section as soon as it enters the screen. Ordinary sections keep
   the page's own animation. With reduced motion requested, every section is shown at once. If the browser has no
   IntersectionObserver, every section is shown. Read-only: no storage, no network. */
(function () {
  'use strict';
  function show(el) { el.classList.add('in'); }
  function start() {
    var els = document.querySelectorAll('.reveal'), i;
    if (!els.length) return;
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !('IntersectionObserver' in window)) { for (i = 0; i < els.length; i++) show(els[i]); return; }
    var io = new IntersectionObserver(function (entries) {
      for (var j = 0; j < entries.length; j++) {
        var e = entries[j], el = e.target;
        if (el.classList.contains('in')) { io.unobserve(el); continue; }
        // taller than the screen: the page's own threshold may never be reached, so show it now
        if (e.isIntersecting && e.boundingClientRect.height > (e.rootBounds ? e.rootBounds.height : window.innerHeight)) { show(el); io.unobserve(el); }
      }
    }, { threshold: 0 });
    for (i = 0; i < els.length; i++) io.observe(els[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* Discoveries share one image information component. Load it after the stylesheet so
   the overlay cannot appear unstyled during the first paint. */
(() => {
  if (!/^\/discovery-[a-z0-9-]+\.html$/.test(location.pathname)) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/identity/pn-image-info.css?v=1';
  css.addEventListener('load', () => {
    const script = document.createElement('script');
    script.src = '/assets/identity/pn-image-info.js?v=1';
    document.head.append(script);
  }, { once: true });
  document.head.append(css);
})();
