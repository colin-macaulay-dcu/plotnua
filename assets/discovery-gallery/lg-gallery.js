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

  /* DEFAULT ORDER (22 Dec 2026, founder instruction). Four groups: makers with an ACTIVE commercial arrangement and an
     image, the same awaiting an image, then every other maker with an image, then the text-only cards. D.partners holds
     only Active arrangements (build.py, from the commercial register); image permission and negotiations never count.
     Within a group the order is a stable shuffle by the maker's id (FNV-1a), the same on every visit and refresh. A-Z,
     the price sorts and the filters are unchanged, and each maker keeps its own lead building. */
  const PARTNERS = new Set(D.partners || []), OFFERS = D.offers || {}, INTRO = D.intro || null, MEDIA = D.homesMedia || {};
  const fnv = k => { let h = 0x811c9dc5; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
  const groupOf = t => (PARTNERS.has(t.g.key) ? 0 : 2) + ((t.rep.img && t.rep.img.src) ? 0 : 1);
  const order = (a, b) => groupOf(a) - groupOf(b) || fnv(a.g.key) - fnv(b.g.key) || a.g.name.localeCompare(b.g.name);
  /* GARDEN ROOMS DEFAULT ORDER (23 Dec 2026, founder instruction). Four groups, by the image on the maker's card:
       0  an ACTIVE PlotNua partner (D.partners) whose card shows a supplier image it has cleared;
       1  any other maker whose card shows a supplier image (photo or visualisation);
       2  a maker whose card shows a labelled AI illustration;
       3  a text-only card.
     A supplier image reaches the page only through the image-rights check (Your Plot's cleared card images, or a
     recorded supplied-media grant), so an image on the card is a granted image. An image grant alone never makes a
     partner, and an AI illustration never counts as supplier imagery. The representative building prefers a supplier
     image, then an AI illustration. Within a group: the same stable shuffle (FNV-1a of the maker's id). Garden Homes,
     A-Z, the price sorts and the filters are unchanged. */
  const imgTier = p => (p && p.img && p.img.src) ? (p.img.kind === 'ai' ? 1 : 2) : 0;
  const roomsGroup = t => imgTier(t.rep) === 2 ? (PARTNERS.has(t.g.key) ? 0 : 1) : imgTier(t.rep) === 1 ? 2 : 3;
  const roomsOrder = (a, b) => roomsGroup(a) - roomsGroup(b) || fnv(a.g.key) - fnv(b.g.key) || a.g.name.localeCompare(b.g.name);
  const partnerNote = 'Makers marked \u201cPlotNua partner\u201d have an active commercial arrangement with PlotNua and are shown first; PlotNua may receive a referral fee. ';

  function specifications(p){
    if (!p.specs) return '';
    const rows = Object.entries(p.specs).map(([label, value]) => '<dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd>');
    return '<div class="dg-sec"><h4>Building specifications</h4><dl>' + rows.join('') + '</dl></div>';
  }

  /* THE ACTION ROW (22 Dec 2026). The maker's own page for this product (the verified product address, otherwise the maker's
     site). "Get a quote through PlotNua" leads only for a product its supplier has agreed in writing to receive
     introductions for, while those introductions are switched on (D.intro, from Package N); the maker link then sits beside
     it. "Get a PlotNua discount" appears only for a confirmed, live homeowner saving with a PlotNua route to claim it
     (D.offers). Otherwise the maker link stands alone. */
  function acts(p, g, website, extra){
    const href = p.url || website || '', q = INTRO && INTRO.products[p.id], o = OFFERS[g.key];
    const offer = o && (!o.products || o.products.indexOf(p.id) >= 0) ? o : null;
    const site = href ? '<a class="dg-btn' + (q ? '' : ' is-solid') + '" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" data-pn-out="maker">See it on ' + esc(g.name) + '\u2019s website \u2197</a>' : '';
    return '<div class="dg-acts">' +
      (q ? '<button type="button" class="dg-btn is-solid lg-q-go" data-s="' + esc(q) + '" data-p="' + esc(p.id) + '" aria-expanded="false" aria-controls="lg-q">Get a quote through PlotNua</button>' : '') +
      site + (offer ? '<a class="dg-btn" href="' + esc(offer.href) + '">Get a PlotNua discount</a>' : '') + (extra || '') + '</div>' +
      (q ? '<div class="lg-q" id="lg-q" hidden></div>' : '') +
      (offer ? '<p class="dg-note">' + esc(offer.how) + '</p>' : '');
  }

  const ROOMS = {
    imageTooltips: 'rooms',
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
    /* Default ('rec', shown as "Sort"): roomsOrder above (partners with a cleared supplier image, other supplier images,
       AI illustrations, text-only). Choosing A-Z, Lowest or Highest price replaces it with exactly that order. */
    sorts: [['rec', 'Sort'], ['az', 'A\u2013Z'], ['asc', 'Lowest price'], ['desc', 'Highest price']],
    order: roomsOrder,
    sortValue,
    /* The matching building that represents a maker: with a price sort, the cheapest (or dearest) match; otherwise
       a match with a supplier image first, then an AI illustration, then the lowest shown price, then the name. */
    /* FOUNDER-APPROVED DEFAULT LEAD (24 Dec 2026, Yardbox only): D.leads names, per maker key, the building that
       represents the maker on the DEFAULT sort, when it is among the matching buildings (built from
       atlas-tools/prototypes/garden-buildings/lg-editorial-leads.json). A-Z keeps the rule below; the price sorts and
       every filter are unchanged, and a maker without an entry is untouched. */
    pick: (list, s) => {
      const L = (!s.sort || s.sort === 'rec') && (D.leads || {})[list[0] && list[0].m], x = L && list.find(p => p.id === L);
      return x || list.slice().sort((a, b) => (s.sort === 'asc' || s.sort === 'desc')
        ? sortValue(a, s) - sortValue(b, s) || a.name.localeCompare(b.name)
        : imgTier(b) - imgTier(a) || sortValue(a, Object.assign({}, s, { sort: 'asc' })) - sortValue(b, Object.assign({}, s, { sort: 'asc' })) || a.name.localeCompare(b.name))[0];
    },
    tile: (p, g, s) => ({ itemName: p.name, price: price(p, s), note: esc(priceNote(p, s)), meta: PARTNERS.has(g.key) ? 'PlotNua partner' : '' }),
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
        specifications(p) +
        (c.inc.length ? sec('Price includes', '<ul>' + c.inc.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>') : '') +
        (c.add.length ? sec('Additional costs', '<ul>' + c.add.map(x => '<li>' + esc(x.l) + (x.d ? '<span>' + esc(x.d) + '</span>' : '') + '</li>').join('') + '</ul>') : '') +
        (c.ns.length ? sec('Not stated by the maker', '<ul>' + c.ns.map(x => '<li>' + esc(x) + '</li>').join('') + '<li><span>Confirm before comparing totals.</span></li></ul>') : '') +
        (status ? sec('Delivery to Ireland', '<p>' + esc(status) + '</p>') : '') +
        (ev ? '<div class="dg-sec"><details class="dg-ev"><summary>What Atlas records</summary><dl>' + ev + '</dl></details></div>' : '') +
        acts(p, g, M.get(g.key).website, '<a class="dg-btn" href="your-plot.html?product=' + esc(p.id) + '">Open in Your Plot</a>');
    },
    foot: () => (PARTNERS.size ? partnerNote : '') + 'The default order mixes makers, with pictures first; it is not a ranking. A\u2013Z and the price sorts give exactly that order. Prices are as each maker publishes them, with what the price covers beside it. The Price filter uses each advertised figure, whether installed, kit or supply only, and the scope is shown beside it. A figure published without VAT, or without saying, must fit the range even at 23%; buildings without a shown euro price appear only when no price range is chosen.',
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
    imageTooltips: 'homes',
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
    order,
    sortValue: hSort,
    pick: (list, s) => list.slice().sort((a, b) => (s.sort === 'asc' || s.sort === 'desc')
        ? hSort(a, s) - hSort(b, s) || a.name.localeCompare(b.name)
        : ((b.img && b.img.src) ? 1 : 0) - ((a.img && a.img.src) ? 1 : 0) || hSort(a, { sort: 'asc' }) - hSort(b, { sort: 'asc' }) || a.name.localeCompare(b.name))[0],
    tile: (p, g, s) => ({ itemName: p.name, price: { fig: p.price.fig, scope: p.price.scope, muted: p.price.muted }, note: esc(hNote(p, s)), meta: PARTNERS.has(g.key) ? 'PlotNua partner' : '' }),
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
        specifications(p) +
        (p.signals.length ? sec('Recorded as a home', '<ul>' + p.signals.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>') : '') +
        sec('What the price covers', '<p>Not recorded for this home. Confirm delivery, installation, base and connections with the maker before comparing totals.</p>') +
        (p.area || p.areaNote ? sec('Floor area', p.area ? '<p>' + esc(p.area) + '</p>' : rd(p.areaNote)) : '') +
        (p.irish ? sec('Delivery to Ireland', rd(p.irish)) : '') +
        (p.desc ? sec('About this home', '<p>' + esc(p.desc) + '</p>') : '') +
        acts(p, g, HM.get(g.key).website, p.showcase ? '<a class="dg-btn" href="' + esc(p.showcase) + '">View the PlotNua showcase</a>' : '') +
        (MEDIA[p.id] ? '<span class="lg-media-mark" data-tpl="' + esc(MEDIA[p.id]) + '" data-name="' + esc(p.name) + '" hidden></span>' : '');
    },
    foot: () => 'Garden homes are the buildings Atlas records as self-contained homes, with habitation and delivery to Ireland confirmed. ' + (PARTNERS.size ? partnerNote : '') + 'The default order mixes makers, with pictures first; it is not a ranking. A\u2013Z and the price sorts give exactly that order. Prices are as each maker publishes them. A figure published without VAT, or without saying, must fit the range even at 23%; homes without a shown euro price appear only when no price range is chosen.',
  };

  /* A MAKER OR PRODUCT IN VIEW (22 Dec 2026). While a range or a product is open, the page shows that company, its range or
     the product, and its navigation: the guide ("Before you build", reached from its own card), the showcase line and the
     A-Z index step aside (html[data-lg-view], pn-lg-editorial.css). The address, direct links and Back are the gallery's own. */
  const viewOf = h => /^#\/[a-z0-9-]+\/g\/[^/?]+\/[^/?]+/.test(h) ? 'detail' : /^#\/[a-z0-9-]+\/g\//.test(h) ? 'range' : 'grid';
  const setView = () => { document.documentElement.setAttribute('data-lg-view', viewOf(location.hash)); };
  setView();
  window.addEventListener('hashchange', setView);
  window.addEventListener('popstate', setView);

  const root = document.getElementById('lg-dg');
  const sws = [document.getElementById('lg-gx-switch'), document.getElementById('lg-gx-switch-m')].filter(Boolean);
  const off = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 84;
  /* A range, a detail or a choice opens at the gallery: at its switch where the switch is in the gallery (desktop),
     otherwise at the collection's filters (phones, where the choices sit under the page title). */
  const anchor = () => { const d = document.getElementById('lg-gx-switch'); return d && d.offsetParent !== null ? d : root; };
  const standalone = Boolean(root.closest('.pn-tile-page'));
  const routePrefix = 'discovery-living-in-the-garden-';
  PNDiscoveryGallery.mountInline(root, {
    collections: { rooms: ROOMS, homes: HOMES }, first: root.dataset.startCollection || 'rooms', switcher: sws, h: { view: 'h3', tile: 'h4' },
    destination: (view, collection) => routePrefix + (view === 'gallery' ? 'garden-' + collection : view) + '.html',
    top: () => standalone ? 0 : anchor().getBoundingClientRect().top + window.scrollY - off()
  });
  /* The guide card (21 Dec 2026): a link to #before-you-build. The page moves straight to the guide's heading (under the
     sticky header, by its scroll-margin), the address becomes #before-you-build and keyboard focus moves to the heading.
     Pictures above may still be loading and change the page's length, so the heading is checked again (instant moves only)
     at 150 ms, 0.5 s, 1.2 s and 2.5 s, unless the visitor has started scrolling. Fix (21 Dec 2026, live check): the first
     version let the browser glide (smooth scrolling) and corrected afterwards; on phones its correction landed while the
     glide was still running and the two added up, carrying the page to its end. No glide is raced any more. */
  /* A product's own cleared photographs and plan (the BIOBUILDS Wanderlust): copied from the page's inert template into its
     product view, below the details, each with its linked credit. Nothing loads until that view opens. */
  function fillMedia(){
    const mk = root.querySelector('.lg-media-mark'), d = root.querySelector('.dg-detail');
    if (!mk || !d || root.querySelector('.lg-wl')) return;
    const tpl = document.getElementById(mk.dataset.tpl);
    /* Opened by a direct link, this view is drawn before the page below the gallery (where the template sits) has been
       read: try again once it has (fix, 22 Dec 2026 live check). */
    if (!tpl || !tpl.content) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fillMedia, { once: true }); return; }
    const sec = document.createElement('section');
    sec.className = 'lg-wl'; sec.setAttribute('aria-label', 'Photographs and plan: ' + mk.dataset.name);
    sec.innerHTML = '<h4 class="lg-wl-h">Photographs and plan</h4><div class="lg-wl-grid"></div>';
    sec.lastChild.appendChild(tpl.content.cloneNode(true));
    d.after(sec);
  }
  new MutationObserver(fillMedia).observe(root, { childList: true });
  fillMedia();

  /* GET A QUOTE THROUGH PLOTNUA (22 Dec 2026). Package N's introduction request, opened from a product view with the maker
     and product chosen: who receives it is said before anything is sent, consent to share with that one supplier is
     required, one request is sent however often the button is pressed, and the reply's reference (PNI-...) is the
     referral ID that goes on the introduction to the supplier and on PlotNua's record. Present only while D.intro exists. */
  const qev = (n, sup) => { try { if (window.siteConsent && siteConsent.statistics && typeof window.gtag === 'function') gtag('event', n, { intro_kind: 'product', supplier: sup }); } catch (e) {} };
  function quoteForm(slug, pid){
    const sup = INTRO.suppliers[slug], it = (D.products.concat(D.homes.products)).find(x => x.id === pid);
    const opts = (list, ph) => '<option value="">' + ph + '</option>' + list.map(x => Array.isArray(x) ? '<option value="' + esc(x[0]) + '">' + esc(x[1]) + '</option>' : '<option>' + esc(x) + '</option>').join('');
    return '<form class="lg-q-f" novalidate><p class="lg-q-who">Your request goes to PlotNua. With your agreement below, PlotNua passes it to <b>' + esc(sup) + '</b>, marked as a PlotNua referral' +
      (it ? ' for the <b>' + esc(it.name) + '</b>' : '') + ', and ' + esc(sup) + ' contacts you directly. It is free, with no obligation to buy.</p>' +
      '<div class="lg-q-row"><label>Name<input type="text" name="name" autocomplete="name" maxlength="80" required></label>' +
      '<label>Email<input type="email" name="email" autocomplete="email" maxlength="120" required></label></div>' +
      '<div class="lg-q-row"><label>County<select name="county" required>' + opts(INTRO.counties, 'Choose a county') + '</select></label>' +
      '<label>Project timeframe<select name="timeframe" required>' + opts(INTRO.timeframes, 'Choose a timeframe') + '</select></label></div>' +
      '<label><span>About your project <span class="lg-q-opt">(optional)</span></span><textarea name="description" maxlength="1000"></textarea></label>' +
      '<div class="lg-q-hp" aria-hidden="true"><label>Company website<input type="text" name="company_website" tabindex="-1" autocomplete="off"></label></div>' +
      '<label class="lg-q-c"><input type="checkbox" name="consent" required><span class="lg-q-ct">' + esc(INTRO.consent[slug]) + '</span></label>' +
      '<p class="lg-q-fine">' + esc(INTRO.disclosure) + ' Read how we handle your details in our <a href="' + esc(INTRO.privacy) + '">privacy notice</a>.</p>' +
      '<div><button type="submit" class="dg-btn is-solid lg-q-send">Send my request</button></div><p class="lg-q-msg" role="status" aria-live="polite"></p></form>' +
      '<div class="lg-q-ok" tabindex="-1" hidden><p><strong>Thank you. Your request has been received.</strong></p><p>Your reference is <b class="lg-q-ref"></b>. PlotNua will pass your request to ' + esc(sup) + ' with this reference and reply by email.</p></div>';
  }
  if (INTRO) root.addEventListener('click', e => {
    const b = e.target.closest('.lg-q-go'); if (!b) return;
    const box = root.querySelector('#lg-q'); if (!box) return;
    if (!box.firstChild) box.innerHTML = quoteForm(b.dataset.s, b.dataset.p);
    box.hidden = false; b.setAttribute('aria-expanded', 'true'); b.hidden = true;
    const f = box.querySelector('form'), m = box.querySelector('.lg-q-msg'), ok = box.querySelector('.lg-q-ok'), t0 = Date.now();
    let busy = false;
    qev('pn_quote_open', b.dataset.s);
    f.elements.name.focus();
    f.addEventListener('submit', ev => {
      ev.preventDefault();
      if (busy) return;                                  /* one request, however often Send is pressed */
      if (!f.reportValidity()) return;
      busy = true; f.querySelector('.lg-q-send').disabled = true; m.textContent = 'Sending\u2026';
      const v = n => f.elements[n] ? f.elements[n].value : '';
      const body = { name: v('name'), email: v('email'), county: v('county'), timeframe: v('timeframe'), description: v('description'),
        supplier: b.dataset.s, product: b.dataset.p, page: location.pathname, consent: f.elements.consent.checked,
        consent_text: f.querySelector('.lg-q-ct').textContent.replace(/\s+/g, ' ').trim(), elapsed_ms: Date.now() - t0, gotcha: v('company_website') };
      fetch(INTRO.endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then(r => r.json().catch(() => ({})))
        .then(j => {
          if (!(j && j.ok === true && j.state === 'received' && j.reference)) throw new Error(j && j.state === 'refused' && j.field ? 'field' : 'down');
          f.hidden = true; ok.hidden = false; ok.querySelector('.lg-q-ref').textContent = j.reference; ok.focus(); qev('pn_quote_received', b.dataset.s);
        })
        .catch(err => {
          busy = false; f.querySelector('.lg-q-send').disabled = false; qev('pn_quote_error', b.dataset.s);
          m.textContent = err && err.message === 'field' ? 'Something in the form needs another look. Please check each field and try again.'
            : 'Your request could not be sent just now, and nothing was recorded. Please try again, or email hello@plotnua.ie.';
        });
    });
  });

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a.lg-gx-opt--guide[href="#before-you-build"]');
    if (!a || e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const t = document.getElementById('before-you-build'); if (!t) return;
    e.preventDefault();
    if (location.hash !== '#before-you-build') {
      /* Back returns to where the card was tapped (kept in this entry's state, beside the gallery's own) */
      try { history.replaceState(Object.assign({}, history.state, { pnGuideFrom: Math.round(window.scrollY) }), ''); } catch (err) {}
      history.pushState(null, '', '#before-you-build');
    }
    setView();                                           /* the guide steps back in (pushState sends no hashchange) */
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
