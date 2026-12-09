/* PlotArt artwork price ordering. The authored collection order is always the default and the no-JS fallback. */
(function () {
  'use strict';
  if (!window.URLSearchParams || !document.querySelectorAll) return;

  [].slice.call(document.querySelectorAll('[data-pa-sort]')).forEach(function (control) {
    var target = document.getElementById(control.getAttribute('data-pa-sort-target'));
    var select = control.querySelector('select');
    var status = control.querySelector('[data-pa-sort-status]');
    if (!target || !select) return;
    var cards = [].slice.call(target.children);
    if (!cards.length || cards.some(function (card) { return !card.hasAttribute('data-price'); })) return;
    var original = cards.slice();
    var valid = { '': true, 'price-asc': true, 'price-desc': true };

    function price(card) {
      var value = parseFloat(card.getAttribute('data-price'));
      return isFinite(value) ? value : null;
    }

    function apply(value, fromUser) {
      if (!valid[value]) value = '';
      var ordered = original.slice();
      if (value) {
        var direction = value === 'price-asc' ? 1 : -1;
        ordered.sort(function (a, b) {
          var ap = price(a), bp = price(b);
          if (ap === null && bp === null) return original.indexOf(a) - original.indexOf(b);
          if (ap === null) return 1;
          if (bp === null) return -1;
          return ap === bp ? original.indexOf(a) - original.indexOf(b) : (ap - bp) * direction;
        });
      }
      var fragment = document.createDocumentFragment();
      ordered.forEach(function (card) { fragment.appendChild(card); });
      target.appendChild(fragment);
      select.value = value;

      if (fromUser && window.history && history.replaceState) {
        var query = new URLSearchParams(location.search);
        if (value) query.set('sort', value); else query.delete('sort');
        var text = query.toString();
        history.replaceState(history.state, '', location.pathname + (text ? '?' + text : '') + location.hash);
      }
      if (fromUser && status) {
        status.textContent = value === 'price-asc' ? 'Works sorted from lowest to highest price.' :
          value === 'price-desc' ? 'Works sorted from highest to lowest price.' : 'Curated order restored.';
      }
    }

    try {
      var requested = new URLSearchParams(location.search).get('sort') || '';
      apply(valid[requested] ? requested : '', false);
      control.hidden = false;
      select.addEventListener('change', function () { apply(select.value, true); });
    } catch (e) {
      original.forEach(function (card) { target.appendChild(card); });
      control.hidden = true;
    }
  });
})();
