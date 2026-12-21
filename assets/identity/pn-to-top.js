/* PlotNua · "Back to top" (21 Dec 2026, founder instruction; draft for review).
   One floating button per page, bottom right, the twin of the "← Back" pill (bottom left).

   - One per page: an existing control marked [data-pn-to-top] is reused; this file never adds a second (and running it
     twice changes nothing).
   - Looks like the page's own Back pill: its colours, border, radius, font, padding and shadow are read from the pill
     itself (each skin styles it differently), and it sits at the same height, mirrored to the right. A page with no pill
     gets the base pill style.
   - Appears once the visitor has scrolled about one screen; hides near the top, and never shows on a page too short to
     scroll that far. Hidden means hidden for everyone: not shown, not focusable, not announced.
   - Stays clear of anything fixed at the foot of the screen (cookie choices, sticky actions): it rises above it, and
     steps aside if that would put it in the upper part of the screen. Phone safe areas are respected.
   - Activation returns to the top of THIS page and nothing else: no address, history entry, gallery filter or selected
     collection changes. Smooth, unless the visitor prefers reduced motion. From the keyboard, focus moves to the page's
     main heading (without moving the page), so the next Tab starts at the top.
   No storage, no network requests, no third-party code. */
(function () {
  'use strict';
  if (window.__pnToTop) return;
  window.__pnToTop = true;

  var SHOW = 0.9, HIDE = 0.5;            // fractions of the viewport height scrolled
  var GAP = 10;                          // space kept above anything fixed at the foot of the screen
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function css() {
    if (document.getElementById('pn-to-top-css')) return;
    var s = document.createElement('style');
    s.id = 'pn-to-top-css';
    s.textContent =
      '.pn-to-top{position:fixed;z-index:60;right:calc(22px + env(safe-area-inset-right,0px));' +
      'bottom:calc(22px + env(safe-area-inset-bottom,0px));display:inline-flex;align-items:center;gap:8px;' +
      'min-height:44px;margin:0;padding:11px 17px 11px 14px;background:#F8F5EC;color:#1F3B2E;' +
      'border:1px solid rgba(31,59,46,.16);border-radius:24px;box-shadow:var(--pn-tt-shadow,0 2px 10px rgba(31,59,46,.13));' +
      "font:500 14px/1.2 'Work Sans',sans-serif;cursor:pointer;-webkit-appearance:none;appearance:none;" +
      'opacity:0;visibility:hidden;transform:translateY(8px);' +
      'transition:opacity .18s ease,transform .18s ease,visibility 0s linear .18s;}' +
      '.pn-to-top.is-on{opacity:1;visibility:visible;transform:translateY(var(--pn-tt-lift,0px));transition:opacity .18s ease,transform .18s ease,visibility 0s;}' +
      '.pn-to-top:focus{outline:none;}' +
      '.pn-to-top:focus-visible{outline:3px solid #1F3B2E;outline-offset:2px;box-shadow:0 0 0 6px #F8F5EC;}' +
      '.pn-to-top-arrow{font-size:15px;line-height:1;}' +
      '@media (max-width:600px){.pn-to-top{right:calc(16px + env(safe-area-inset-right,0px));' +
      'bottom:calc(16px + env(safe-area-inset-bottom,0px));padding:10px 15px 10px 12px;font-size:13.5px;}}' +
      '@media (prefers-reduced-motion:reduce){.pn-to-top{transition:none;transform:none;}.pn-to-top.is-on{transition:none;}}' +
      '@media print{.pn-to-top{display:none!important;}}';
    (document.head || document.documentElement).appendChild(s);
  }

  function make() {
    var b = document.querySelector('[data-pn-to-top]');
    if (b) return b;                     // reuse the page's own control
    b = document.createElement('button');
    b.type = 'button';
    b.className = 'pn-to-top';
    b.setAttribute('data-pn-to-top', '');
    b.innerHTML = '<span class="pn-to-top-arrow" aria-hidden="true">\u2191</span> Back to top';
    document.body.appendChild(b);
    return b;
  }

  function init() {
    if (!document.body) return;
    css();
    var btn = make(), pill = document.getElementById('pnReturn') || document.querySelector('.pn-return');
    var on = false, wanted = false, lift = 0, raf = 0;

    /* The pill's own look, read from the page (so every skin matches), and its height above the foot of the screen. */
    function match() {
      btn.style.removeProperty('bottom');
      btn.style.removeProperty('right');
      if (!pill) return;
      var p = getComputedStyle(pill);
      if (p.display === 'none' || p.position !== 'fixed') return;
      ['background-color', 'color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
       'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-style',
       'border-radius', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'min-height',
       'padding-top', 'padding-right', 'padding-bottom', 'padding-left'].forEach(function (k) {
        btn.style.setProperty(k, p.getPropertyValue(k));
      });
      btn.style.setProperty('--pn-tt-shadow', p.boxShadow);
      var r = pill.getBoundingClientRect();
      btn.style.setProperty('bottom', Math.max(0, Math.round(window.innerHeight - r.bottom)) + 'px');
      btn.style.setProperty('right', Math.max(0, Math.round(r.left)) + 'px');
    }

    /* Anything fixed or sticky under the button's corner (cookie choices, sticky actions), except the button and the pill. */
    function obstacleTop(r) {
      var top = Infinity;
      var pts = [[r.right - 6, r.bottom - 6], [r.left + 6, r.bottom - 6], [r.left + r.width / 2, r.top + r.height / 2],
                 [r.right - 6, r.top + 6], [r.left + 6, r.top + 6]];
      for (var i = 0; i < pts.length; i++) {
        var list = document.elementsFromPoint ? document.elementsFromPoint(pts[i][0], pts[i][1]) : [];
        for (var j = 0; j < list.length; j++) {
          var el = list[j];
          if (el === btn || btn.contains(el) || el === pill || (pill && pill.contains(el)) ||
              el === document.body || el === document.documentElement) continue;
          var n = el, fixed = null;
          while (n && n !== document.body) {
            var pos = getComputedStyle(n).position;
            if (pos === 'fixed' || pos === 'sticky') { fixed = n; break; }
            n = n.parentElement;
          }
          if (fixed && fixed !== btn && fixed !== pill) top = Math.min(top, fixed.getBoundingClientRect().top);
        }
      }
      return top;
    }

    /* The button's resting place, from its own fixed offsets (never from its rectangle, which may be mid-animation). */
    function home() {
      var cs = getComputedStyle(btn), w = btn.offsetWidth, h = btn.offsetHeight;
      var bottom = window.innerHeight - (parseFloat(cs.bottom) || 0), right = document.documentElement.clientWidth - (parseFloat(cs.right) || 0);
      return { left: right - w, right: right, top: bottom - h, bottom: bottom, width: w, height: h };
    }
    /* How far the button must rise to clear what is fixed at the foot of the screen; Infinity: it should step aside. */
    function clearance() {
      var r = home(), t = obstacleTop(r);
      if (t === Infinity) return 0;
      var need = Math.ceil(r.bottom - t + GAP);
      if (need <= 0) return 0;
      return (r.top - need < window.innerHeight * 0.45) ? Infinity : need;
    }

    function update() {
      raf = 0;
      var y = window.scrollY || window.pageYOffset || 0, h = window.innerHeight;
      var canScroll = (document.documentElement.scrollHeight - h) >= h * SHOW;
      var want = canScroll && (on ? y >= h * HIDE : y >= h * SHOW);
      lift = want ? clearance() : 0;
      var next = want && lift !== Infinity;
      btn.style.setProperty('--pn-tt-lift', (next ? -lift : 0) + 'px');
      if (next !== on) {
        on = next;
        btn.classList.toggle('is-on', on);
        if (!on && document.activeElement === btn) btn.blur();
      }
      wanted = want;
    }
    function soon() { if (!raf) raf = window.requestAnimationFrame(update); }

    btn.addEventListener('click', function (e) {
      var keyboard = e.detail === 0;     // Enter or Space on the button
      window.scrollTo({ top: 0, left: window.scrollX || 0, behavior: reduce.matches ? 'instant' : 'smooth' });
      if (keyboard) {
        /* The page's main heading; on pages without an H1 (some supplier previews) the first heading, so focus still lands visibly near the top. */
        var h = document.querySelector('main h1') || document.querySelector('h1') || document.querySelector('h2, h3') ||
                document.querySelector('main') || document.body;
        if (h !== document.body && !h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
        try { h.focus({ preventScroll: true }); } catch (err) { h.focus(); }
      } else {
        btn.blur();
      }
    });

    window.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', function () { match(); soon(); }, { passive: true });
    /* Cookie choices and sticky actions come and go without scrolling: look again now and then while the button shows. */
    window.setInterval(function () { if (wanted && !document.hidden) update(); }, 800);
    match();
    update();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
