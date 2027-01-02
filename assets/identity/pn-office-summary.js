/* PlotNua · garden offices guide: the last-day rule for the price summary (2 Jan 2027). The summary is complete without this
   file. A figure past the last day Atlas vouches for it is replaced in the browser, as on Living in the Garden. */
(function () {
  'use strict';
  var today = '';
  try { today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return; }
  document.querySelectorAll('.gos tr[data-fresh]').forEach(function (tr) {
    if (today > tr.dataset.fresh) tr.querySelector('.gos-price').innerHTML = '<b class="gos-fig is-off">Price not currently verified</b>';
  });
})();
