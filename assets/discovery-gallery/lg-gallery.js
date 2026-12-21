/* PlotNua · Living in the Garden (DISC-008) on-page gallery (draft, 21 Dec 2026).
   The page's own content and rules for the shared Discovery Gallery engine (pn-discovery-gallery.js), from the
   Garden Buildings gallery of draft PR #289. Data: the page's <script id="dg-data">, written by
   atlas-tools/prototypes/garden-buildings/build.py. The switch above the gallery changes collection in place. */
(function(){
  'use strict';
  const D = JSON.parse(document.getElementById('dg-data').textContent);
  const esc = PNDiscoveryGallery.esc, money = n => '\u20AC' + Math.round(n).toLocaleString('en-IE');
  const M = new Map(D.makers.map(m => [m.key, m]));
  const band = k => D.bands.find(b => b[0] === k);

  /* A dated figure is shown only up to its last day (Europe/Dublin), as on Your Plot: after it, "Price not currently
     verified", and the figure counts for no price filter or sort. The daily price-expiry job also rewrites it. */
  const TODAY = (() => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } })();
  const lapsed = p => !!(p.fu && TODAY > p.fu);
  const regOn = (p, s) => !!(p.reg && s && p.reg.cov.includes(s.county) && !(p.reg.fu && TODAY > p.reg.fu));
  /* The figure a building's card shows, or a regional price when the chosen delivery county is inside its region. */
  function eff(p, s){
    if (regOn(p, s)) return { lo: p.reg.amt, hi: p.reg.amt, vat: 'included', reg: true };
    if (lapsed(p)) return { lo: null, hi: null, vat: p.vat, reg: false };
    return { lo: p.lo, hi: p.hi, vat: p.vat, reg: false };
  }
  const priceLine = p => p.lines.find(l => l.c.includes('is-price')) || { p: [''], c: '' };
  function price(p, s){
    const e = eff(p, s);
    if (e.reg) return { fig: money(p.reg.amt), scope: p.reg.tag + ' \u00B7 Dublin and Wicklow', extra: p.cost.tileExtra };
    if (lapsed(p)) return { fig: 'Price not currently verified', scope: '', muted: true, extra: p.cost.tileExtra };
    /* What the price covers sits beside every figure: the card's price tag, or, where the card has none, its own
       installation line ("Installation scope not stated"), as Your Plot words it. */
    const inst = p.lines.find(x => x.c.includes('is-install'));
    const l = priceLine(p), main = l.p[0] || '', tag = l.p[1] || (/[\u20AC\u00A3$]\s?\d/.test(main) && inst ? inst.p[inst.p.length - 1] : '');
    const muted = l.c.includes('is-muted');
    return { fig: muted && main.length > 40 ? main.split('.')[0] : main, scope: tag, muted, extra: p.cost.tileExtra };
  }
  /* With a price range chosen, a figure says what it buys: only an installed price is an installed total.
     Required extras (a base the maker says is needed and not included) are shown on every tile, filtered or not. */
  function priceNote(p, s){
    if (s.price === 'any') return '';
    const e = eff(p, s); if (e.reg) return 'Installed price, VAT included';
    const k = p.scope && p.scope.kind, tag = (priceLine(p).p[1] || '').toLowerCase(), c = p.cost;
    if (k === 'supply') return 'Supply-only price, not an installed total';
    if (k === 'kit') return 'Kit price, not an installed total';
    if (tag.includes('delivery extra')) return 'Includes fitting; delivery extra outside Leinster';
    if (c.inc.includes('Installation')) return c.base === 'excluded' ? 'Base not included' : c.base === 'ns' ? 'Installation included; base not stated' : '';
    return 'Installation not stated: not an installed total';
  }
  function inBudget(p, key, s){
    const e = eff(p, s); if (e.lo == null) return false;
    const [, , lo, hi] = band(key), top = e.vat === 'included' ? e.hi : e.hi * 1.23;
    return e.lo >= lo && (hi == null || top < hi);
  }
  const sortValue = (p, s) => { const e = eff(p, s); return e.lo == null ? Infinity : (s.sort === 'desc' ? -e.hi : e.lo); };
  const opt = (v, t, cur) => '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(t) + '</option>';
  const county = c => c === 'Dublin' ? 'Dublin' : 'Co. ' + c;
  /* A maker with its own PlotNua showcase page links to it from its range (the showcases the supplier gallery linked). */
  const SHOW = D.showcases || {};
  const showcase = k => SHOW[k] ? '<a class="dg-site" href="' + esc(SHOW[k]) + '">PlotNua showcase \u2192</a>' : '';

  const ROOMS = {
    title: 'Garden Rooms',
    words: { group: 'range', groups: 'ranges', item: 'building', items: 'buildings', viewRange: 'View range', allLink: 'All garden rooms' },
    groups: D.makers.map(m => ({ key: m.key, name: m.name, items: m.products })),
    items: D.products.map(p => Object.assign(p, { group: p.m })),
    filters: [
      /* Price filters by the advertised figure, whatever it buys (installed, kit or supply only); the scope stays beside it. */
      { key: 'price', label: 'Price', primary: true, options: s => opt('any', 'Price', s.price) + D.bands.map(b => opt(b[0], b[1].replace(/,000/g, 'k'), s.price)).join(''),
        match: (p, v, s) => inBudget(p, v, s) },
      { key: 'county', label: 'Delivery to', primary: true, options: s => opt('any', 'Delivery to', s.county) + D.roi.map(c => opt(c, county(c), s.county)).join(''),
        match: (p, v) => p.cov === 'all' || (Array.isArray(p.cov) && p.cov.includes(v)) },
      { key: 'loc', label: 'Maker based in', options: s => {
          const cs = [...new Set(D.makers.filter(m => m.loc.group === 'roi').map(m => m.loc.county))].sort();
          const gs = [['ni', 'Northern Ireland'], ['gb', 'Great Britain'], ['eu', 'Elsewhere in Europe'], ['other', 'Outside Europe'], ['unknown', 'Not published']].filter(([g]) => D.makers.some(m => m.loc.group === g));
          return opt('any', 'Anywhere', s.loc) + '<optgroup label="Republic of Ireland">' + cs.map(c => opt('co:' + c, county(c), s.loc)).join('') + '</optgroup><optgroup label="Elsewhere">' + gs.map(([v, t]) => opt(v, t, s.loc)).join('') + '</optgroup>';
        }, match: (p, v) => { const m = M.get(p.m); return v.startsWith('co:') ? m.loc.group === 'roi' && m.loc.county === v.slice(3) : m.loc.group === v; } },
      { key: 'use', label: 'Use', options: [['any', 'Any use'], ['office', 'Garden office'], ['room', 'Garden room / garden house']], match: (p, v) => p.use === v },
      { key: 'style', label: 'Style', options: [['any', 'Any style'], ['modern', 'Modern'], ['traditional', 'Traditional']], match: (p, v) => p.style === v },
    ],
    /* Default ('rec', shown as "Sort"), as for Garden Homes: makers whose representative building has an approved image first,
       then A-Z. Choosing A-Z, Lowest or Highest price replaces it with exactly that order. */
    sorts: [['rec', 'Sort'], ['az', 'A\u2013Z'], ['asc', 'Lowest price'], ['desc', 'Highest price']],
    photosFirst: true,
    sortValue,
    /* The matching building that represents a maker: with a price sort, the cheapest (or dearest) match; otherwise
       a match with an approved image first, then the lowest shown price, then the name. */
    pick: (list, s) => list.slice().sort((a, b) => (s.sort === 'asc' || s.sort === 'desc')
        ? sortValue(a, s) - sortValue(b, s) || a.name.localeCompare(b.name)
        : ((b.img && b.img.src) ? 1 : 0) - ((a.img && a.img.src) ? 1 : 0) || sortValue(a, Object.assign({}, s, { sort: 'asc' })) - sortValue(b, Object.assign({}, s, { sort: 'asc' })) || a.name.localeCompare(b.name))[0],
    tile: (p, g, s) => ({ itemName: p.name, price: price(p, s), note: esc(priceNote(p, s)) }),
    rangeFacts: (g) => {
      const m = M.get(g.key);
      return '<span>' + g.items.length + (g.items.length === 1 ? ' building' : ' buildings') + '</span><span><b>Based in</b>' + esc(m.loc.display) + '</span>' +
        '<span><b>Delivery</b>' + esc(m.coverage) + '</span>' +
        (m.website ? '<a class="dg-site" href="' + esc(m.website) + '" target="_blank" rel="noopener noreferrer">' + esc(m.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '')) + ' \u2197</a>' : '') + showcase(g.key);
    },
    rangeNote: (p, s, off) => off ? '<p class="dg-note">Outside your filters</p>' : (priceNote(p, s) ? '<p class="dg-note">' + esc(priceNote(p, s)) + '</p>' : ''),
    detail: (p, g, s) => {
      const pr = price(p, s), c = p.cost;
      const sec = (h, body) => '<div class="dg-sec"><h4>' + h + '</h4>' + body + '</div>';
      const status = p.lines.filter(l => /is-yes|is-open/.test(l.c)).map(l => l.p[l.p.length > 1 && l.p[0].length <= 2 ? 1 : 0]).join(' ');
      const ev = (p.excl ? '<dt>Known exclusions (Atlas price record)</dt><dd style="white-space:pre-line">' + esc(p.excl) + '</dd>' : '') +
        Object.entries(p.ev).map(([k, v]) => '<dt>' + esc(k) + '</dt>' + ['f', 'm', 'l'].filter(x => v[x]).map(x => '<dd>' + esc(v[x]) + '</dd>').join('')).join('');
      return '<p class="dg-eyebrow">' + esc(g.name) + '</p><h3 class="dg-dname">' + esc(p.name) + '</h3>' +
        '<p class="dg-dprice">' + esc(pr.fig) + '</p>' + (pr.scope ? '<p class="dg-scope" style="margin:0 0 16px">' + esc(pr.scope) + '</p>' : '') +
        (c.inc.length ? sec('Price includes', '<ul>' + c.inc.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>') : '') +
        (c.add.length ? sec('Additional costs', '<ul>' + c.add.map(x => '<li>' + esc(x.l) + (x.d ? '<span>' + esc(x.d) + '</span>' : '') + '</li>').join('') + '</ul>') : '') +
        (c.ns.length ? sec('Not stated by the maker', '<ul>' + c.ns.map(x => '<li>' + esc(x) + '</li>').join('') + '<li><span>Confirm before comparing totals.</span></li></ul>') : '') +
        (status ? sec('Delivery to Ireland', '<p>' + esc(status) + '</p>') : '') +
        (ev ? '<div class="dg-sec"><details class="dg-ev"><summary>What Atlas records</summary><dl>' + ev + '</dl></details></div>' : '') +
        '<div class="dg-acts">' + (p.url ? '<a class="dg-btn is-solid" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">See it on ' + esc(g.name) + '\u2019s website \u2197</a>' : '') +
        '<a class="dg-btn" href="your-plot.html?product=' + esc(p.id) + '">Open in Your Plot</a></div>';
    },
    foot: () => 'Order is alphabetical unless you sort by price; it is not a ranking. Prices are as each maker publishes them, with what the price covers beside it. The Price filter uses each advertised figure, whether installed, kit or supply only, and the scope is shown beside it. A figure published without VAT, or without saying, must fit the range even at 23%; buildings without a shown euro price appear only when no price range is chosen.',
  };

  /* GARDEN HOMES: Atlas's Additional Home category, published and eligible only (habitation and Irish availability
     confirmed), exactly the set Your Plot's residential route shows. Atlas records no installation scope for these
     prices, so none is claimed. */
  const H = D.homes, HM = new Map(H.makers.map(m => [m.key, m]));
  const hband = k => H.bands.find(b => b[0] === k);
  const hInBudget = (p, key) => { const pr = p.price; if (pr.lo == null) return false;
    const [, , lo, hi] = hband(key), top = pr.vat === 'included' ? pr.hi : pr.hi * 1.23; return pr.lo >= lo && (hi == null || top < hi); };
  const hSort = (p, s) => p.price.lo == null ? Infinity : (s.sort === 'desc' ? -p.price.hi : p.price.lo);
  const hNote = (p, s) => s.price === 'any' || p.price.lo == null ? '' : 'What the price covers is not recorded: not an installed total';
  const HOMES = {
    title: 'Garden Homes',
    words: { group: 'range', groups: 'ranges', item: 'home', items: 'homes', viewRange: 'View range', allLink: 'All garden homes' },
    groups: H.makers.map(m => ({ key: m.key, name: m.name, items: m.products })),
    items: H.products.map(p => Object.assign(p, { group: p.m })),
    filters: [
      { key: 'price', label: 'Price', primary: true, options: s => opt('any', 'Price', s.price) + H.bands.map(b => opt(b[0], b[1].replace(/,000/g, 'k'), s.price)).join(''),
        match: (p, v) => hInBudget(p, v) },
      { key: 'county', label: 'Delivery to', primary: true, options: s => opt('any', 'Delivery to', s.county) + D.roi.map(c => opt(c, county(c), s.county)).join(''),
        match: (p, v) => p.cov === 'all' || (Array.isArray(p.cov) && p.cov.includes(v)) },
      { key: 'loc', label: 'Maker based in', options: s => {
          const cs = [...new Set(H.makers.filter(m => m.loc.group === 'roi').map(m => m.loc.county))].sort();
          const gs = [['ni', 'Northern Ireland'], ['gb', 'Great Britain'], ['eu', 'Elsewhere in Europe'], ['other', 'Outside Europe'], ['unknown', 'Not published']].filter(([g]) => H.makers.some(m => m.loc.group === g));
          return opt('any', 'Anywhere', s.loc) + '<optgroup label="Republic of Ireland">' + cs.map(c => opt('co:' + c, county(c), s.loc)).join('') + '</optgroup><optgroup label="Elsewhere">' + gs.map(([v, t]) => opt(v, t, s.loc)).join('') + '</optgroup>';
        }, match: (p, v) => { const m = HM.get(p.m); return v.startsWith('co:') ? m.loc.group === 'roi' && m.loc.county === v.slice(3) : m.loc.group === v; } },
    ],
    /* Default ('rec', shown as "Sort"): ranges with cleared, working photography first, then A-Z. Choosing A-Z,
       Lowest or Highest price replaces it with exactly that order. */
    sorts: [['rec', 'Sort'], ['az', 'A\u2013Z'], ['asc', 'Lowest price'], ['desc', 'Highest price']],
    photosFirst: true,
    sortValue: hSort,
    pick: (list, s) => list.slice().sort((a, b) => (s.sort === 'asc' || s.sort === 'desc')
        ? hSort(a, s) - hSort(b, s) || a.name.localeCompare(b.name)
        : ((b.img && b.img.src) ? 1 : 0) - ((a.img && a.img.src) ? 1 : 0) || hSort(a, { sort: 'asc' }) - hSort(b, { sort: 'asc' }) || a.name.localeCompare(b.name))[0],
    tile: (p, g, s) => ({ itemName: p.name, price: { fig: p.price.fig, scope: p.price.scope, muted: p.price.muted }, note: esc(hNote(p, s)) }),
    rangeFacts: (g) => {
      const m = HM.get(g.key);
      return '<span>' + g.items.length + (g.items.length === 1 ? ' home' : ' homes') + '</span><span><b>Based in</b>' + esc(m.loc.display) + '</span>' +
        '<span><b>Delivery</b>' + esc(m.coverage) + '</span>' +
        (m.website ? '<a class="dg-site" href="' + esc(m.website) + '" target="_blank" rel="noopener noreferrer">' + esc(m.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '')) + ' \u2197</a>' : '') + showcase(g.key);
    },
    rangeNote: (p, s, off) => off ? '<p class="dg-note">Outside your filters</p>' : (hNote(p, s) ? '<p class="dg-note">' + esc(hNote(p, s)) + '</p>' : ''),
    detail: (p, g) => {
      const sec = (h, body) => '<div class="dg-sec"><h4>' + h + '</h4>' + body + '</div>';
      const rd = r => r ? ['f', 'm', 'l'].filter(x => r[x]).map(x => '<p>' + esc(r[x]) + '</p>').join('') : '';
      return '<p class="dg-eyebrow">' + esc(g.name) + '</p><h3 class="dg-dname">' + esc(p.name) + '</h3>' +
        '<p class="dg-dprice">' + esc(p.price.fig) + '</p>' + (p.price.scope ? '<p class="dg-scope" style="margin:0 0 16px">' + esc(p.price.scope) + '</p>' : '') +
        (p.signals.length ? sec('Recorded as a home', '<ul>' + p.signals.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>') : '') +
        sec('What the price covers', '<p>Not recorded for this home. Confirm delivery, installation, base and connections with the maker before comparing totals.</p>') +
        (p.area || p.areaNote ? sec('Floor area', p.area ? '<p>' + esc(p.area) + '</p>' : rd(p.areaNote)) : '') +
        (p.irish ? sec('Delivery to Ireland', rd(p.irish)) : '') +
        (p.desc ? sec('About this home', '<p>' + esc(p.desc) + '</p>') : '') +
        (D.homesFeature && D.homesFeature[p.id] ? sec('On this page', '<p><a href="' + esc(D.homesFeature[p.id].href) + '">' + esc(D.homesFeature[p.id].text) + '</a></p>') : '') +
        '<div class="dg-acts">' + (p.url ? '<a class="dg-btn is-solid" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">See it on ' + esc(g.name) + '\u2019s website \u2197</a>' : '') + '</div>';
    },
    foot: () => 'Garden homes are the buildings Atlas records as self-contained homes, with habitation and delivery to Ireland confirmed. Order is alphabetical unless you sort by price; it is not a ranking. Prices are as each maker publishes them. A figure published without VAT, or without saying, must fit the range even at 23%; homes without a shown euro price appear only when no price range is chosen.',
  };

  const root = document.getElementById('lg-dg');
  const sws = [document.getElementById('lg-gx-switch'), document.getElementById('lg-gx-switch-m')].filter(Boolean);
  const off = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 84;
  /* A range, a detail or a choice opens at the gallery: at its switch where the switch is in the gallery (desktop),
     otherwise at the collection's filters (phones, where the choices sit under the page title). */
  const anchor = () => { const d = document.getElementById('lg-gx-switch'); return d && d.offsetParent !== null ? d : root; };
  PNDiscoveryGallery.mountInline(root, {
    collections: { rooms: ROOMS, homes: HOMES }, first: 'rooms', switcher: sws, h: { view: 'h3', tile: 'h4' },
    top: () => anchor().getBoundingClientRect().top + window.scrollY - off()
  });
  /* The guide card (21 Dec 2026): a link to #before-you-build. The page moves straight to the guide's heading (under the
     sticky header, by its scroll-margin), the address becomes #before-you-build and keyboard focus moves to the heading.
     Pictures above may still be loading and change the page's length, so the heading is checked again (instant moves only)
     at 150 ms, 0.5 s, 1.2 s and 2.5 s, unless the visitor has started scrolling. Fix (21 Dec 2026, live check): the first
     version let the browser glide (smooth scrolling) and corrected afterwards; on phones its correction landed while the
     glide was still running and the two added up, carrying the page to its end. No glide is raced any more. */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a.lg-gx-opt--guide');
    if (!a || e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const t = document.getElementById('before-you-build'); if (!t) return;
    e.preventDefault();
    if (location.hash !== '#before-you-build') {
      /* Back returns to where the card was tapped (kept in this entry's state, beside the gallery's own) */
      try { history.replaceState(Object.assign({}, history.state, { pnGuideFrom: Math.round(window.scrollY) }), ''); } catch (err) {}
      history.pushState(null, '', '#before-you-build');
    }
    const place = () => t.scrollIntoView({ block: 'start', behavior: 'instant' });
    place();
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
    let own = false;
    const mine = () => { own = true; };
    setTimeout(() => ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(ev => window.addEventListener(ev, mine, { once: true, passive: true })), 0);
    [150, 500, 1200, 2500].forEach(ms => setTimeout(() => {
      if (own) return;
      const want = parseFloat(getComputedStyle(t).scrollMarginTop) || 0;
      if (Math.abs(t.getBoundingClientRect().top - want) > 4) place();
    }, ms));
  });
  window.addEventListener('popstate', e => {
    const y = e.state && e.state.pnGuideFrom;
    if (typeof y === 'number' && !/^#\//.test(location.hash)) window.scrollTo({ top: y, behavior: 'instant' });
  });
})();
