/* PlotArt county filtering. Public county data appears only when the artist chose to share it in Studio. */
(function () {
  'use strict';
  if (!window.URLSearchParams || !document.querySelectorAll) return;

  [].slice.call(document.querySelectorAll('[data-pa-county-filter]')).forEach(function (control) {
    var selector = control.getAttribute('data-pa-county-items');
    var select = control.querySelector('select');
    var status = control.querySelector('[data-pa-county-status]');
    var noun = control.getAttribute('data-pa-county-noun') || 'item';
    var items;
    try { items = [].slice.call(document.querySelectorAll(selector)); } catch (e) { return; }
    if (!select || !items.length) return;

    var valid = {};
    [].slice.call(select.options).forEach(function (option) { valid[option.value] = true; });

    function plural(n) { return n === 1 ? noun : noun + 's'; }
    function apply(value, fromUser) {
      if (!valid[value]) value = '';
      var shown = 0;
      items.forEach(function (item) {
        var visible = !value || item.getAttribute('data-county') === value;
        item.hidden = !visible;
        if (visible) shown += 1;
      });
      select.value = value;
      if (status) status.textContent = value ? 'Showing ' + shown + ' ' + plural(shown) + ' in ' + value : 'Showing all ' + items.length + ' ' + plural(items.length);

      [].slice.call(document.querySelectorAll('[data-pa-county-auto-hide]')).forEach(function (group) {
        var groupItems = [].slice.call(group.querySelectorAll(selector));
        if (groupItems.length) group.hidden = groupItems.every(function (item) { return item.hidden; });
      });

      if (fromUser && window.history && history.replaceState) {
        var query = new URLSearchParams(location.search);
        if (value) query.set('county', value); else query.delete('county');
        var text = query.toString();
        history.replaceState(history.state, '', location.pathname + (text ? '?' + text : '') + location.hash);
      }
    }

    try {
      var requested = new URLSearchParams(location.search).get('county') || '';
      apply(valid[requested] ? requested : '', false);
      control.hidden = false;
      select.addEventListener('change', function () { apply(select.value, true); });
    } catch (e) {
      items.forEach(function (item) { item.hidden = false; });
      control.hidden = true;
    }
  });
})();
