/* PlotArt · Art for Business page (founder brief, 15 Dec 2026). Same-site script; no cookies, no storage, no third parties.
   1. Every [data-afb-enquire] link opens the project form (#enquire), selecting its data-interest option and, if the brief
      is still empty, starting it with its data-brief text.
   2. The form posts { notice, name, email, business, interest, message, fax_number } to the enquiry relay's
      /v1/business-enquiry route (worker/plotart-studio/src/commercial-inbound.js). Success shows the reference and clears
      the form; any failure shows the reason and keeps everything the visitor typed.
   3. A link to an anchor inside a closed <details> (#pricing, #status, …) opens it, so old links land in the right place.
   4. Phones: a small "Tell us about your project" bar appears once the hero button has scrolled away, and hides at the form. */
(function () {
  'use strict';
  var d = document, form = d.getElementById('afb-form');
  var $ = function (s, r) { return (r || d).querySelector(s); };

  function reveal(id, smooth) {
    var t = id && d.getElementById(id);
    if (!t) return false;
    for (var p = t.parentElement; p; p = p.parentElement) if (p.tagName === 'DETAILS' && !p.open) p.open = true;
    if (t.tagName === 'DETAILS' && !t.open) t.open = true;
    t.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    return true;
  }
  function fromHash(smooth) { var h = decodeURIComponent((location.hash || '').slice(1)); if (h) reveal(h, smooth); }
  window.addEventListener('hashchange', function () { fromHash(true); });
  if (location.hash) { if (d.readyState === 'complete') fromHash(false); else window.addEventListener('load', function () { fromHash(false); }); }

  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-afb-enquire]');
    if (!a || !form) return;
    e.preventDefault();
    var v = a.getAttribute('data-interest'), b = a.getAttribute('data-brief');
    if (v) { var r = form.querySelector('input[name="interest"][value="' + v + '"]'); if (r) r.checked = true; }
    var ta = form.elements.message;
    if (b && ta && !ta.value.trim()) ta.value = b;
    if (history.replaceState) history.replaceState(null, '', '#enquire');
    reveal('enquire', true);
    setTimeout(function () { (form.elements.name.value ? (ta.value ? ta : form.elements.name) : form.elements.name).focus({ preventScroll: true }); }, 450);
  });

  if (form) {
    var status = $('[data-afb-status]', form), btn = $('button[type="submit"]', form);
    var say = function (kind, html) { status.className = 'afb-status afb-status--' + kind; status.innerHTML = html; status.hidden = false; status.focus({ preventScroll: true }); };
    var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var FALLBACK = ' You can also email <a href="mailto:hello@plotnua.ie">hello@plotnua.ie</a>; what you typed is still in the form.';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements, name = f.name.value.trim(), email = f.email.value.trim(), msg = f.message.value.trim();
      var bad = !name ? f.name : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? f.email : msg.length < 10 ? f.message : null;
      [f.name, f.email, f.message].forEach(function (x) { x.removeAttribute('aria-invalid'); });
      if (bad) {
        bad.setAttribute('aria-invalid', 'true');
        say('error', bad === f.name ? 'Please give your name.' : bad === f.email ? 'Please give a valid work email address.' : 'Please tell us a little about the project (a sentence or two).');
        bad.focus(); return;
      }
      var checked = form.querySelector('input[name="interest"]:checked');
      var domain = email.split('@').pop().toLowerCase();
      var body = { notice: form.getAttribute('data-notice'), name: name, email: email, business: domain, interest: checked ? checked.value : 'unsure',
        message: msg, fax_number: f.fax_number.value };
      btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      say('wait', 'Sending…');
      fetch(form.getAttribute('data-endpoint'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit' })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok && j && j.ok, j: j || {} }; }); })
        .then(function (res) {
          if (res.ok) {
            form.reset();
            say('ok', '<strong>Thank you. Your enquiry has reached PlotArt.</strong> We’ll reply by email' + (res.j.reference ? ' (reference ' + esc(res.j.reference) + ')' : '') + '.');
            try { window.PlotArt && window.PlotArt.track && window.PlotArt.track('business_enquiry_sent', {}); } catch (x) { /* analytics is optional */ }
          } else {
            var why = esc(res.j.error || 'Something went wrong.');
            say('error', 'Your enquiry wasn’t sent. ' + why + (/hello@plotnua\.ie/.test(why) ? ' What you typed is still in the form.' : FALLBACK));
          }
        })
        .catch(function () { say('error', 'Your enquiry wasn’t sent: we couldn’t reach PlotArt just now. Please try again in a moment.' + FALLBACK); })
        .then(function () { btn.disabled = false; btn.removeAttribute('aria-busy'); });
    });
  }

  var bar = $('[data-afb-sticky]'), heroBtn = $('.afb-hero2 [data-afb-enquire]'), sec = d.getElementById('enquire');
  if (bar && heroBtn && sec && 'IntersectionObserver' in window) {
    var heroGone = false, atForm = false;
    var upd = function () { bar.hidden = !(heroGone && !atForm); };
    new IntersectionObserver(function (es) { heroGone = !es[0].isIntersecting && es[0].boundingClientRect.top < 0; upd(); }).observe(heroBtn);
    new IntersectionObserver(function (es) { atForm = es[0].isIntersecting; upd(); }, { rootMargin: '0px 0px -20% 0px' }).observe(sec);
  }
})();
