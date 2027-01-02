/* PlotNua Discovery Gallery · reusable engine (prototype, 20 Dec 2026).

   PNDiscoveryGallery.mount(rootElement, config) renders three views from one page:
     gallery   #/                one tile per GROUP (e.g. a maker), showing one matching ITEM (e.g. a building)
     range     #/g/KEY?sel=ID    every item of one group, the item chosen in the gallery first
     detail    #/g/KEY/ID        one item
   Filters act on ITEMS first; the gallery then shows one matching item per group. Filter state lives in the
   address, so Back and "All …" links return to the same filtered gallery.

   The engine owns layout, routing, the filter bar, the result count, images (with their required labels and
   captions, and one quiet fallback) and navigation. A Discovery supplies only its content and rules:

   config = {
     title: 'Garden Buildings',                  the page's single heading
     words: { group, groups, item, items, viewRange, allLink },
     groups: [{ key, name, items:[ids] }],  items: [{ id, group, img:{src,alt,kind:'ai'|'photo'|'visualisation',caption,credit,creditLink} }],
     filters: [{ key, label, any, primary, options:[[value, text]] | (state) => html, match:(item, value, state) => bool }],
     sorts: [[key, text]],  sortValue: (item, state) => number (lower first); 'az' always means by name,
     photosFirst: true                           the untouched default view leads with ranges that have an image (optional),
     order: (tileA, tileB) => number             the default view's own order, replacing photosFirst (optional),
     pick: (items, state) => item,               which matching item represents its group
     tile: (item, group, state) => ({ itemName, price:{fig, scope, muted}, note }),
     rangeFacts: (group, items, state) => html,  compact facts under the group title
     rangeNote: (item, state) => html,           small line under a range thumbnail
     detail: (item, group, state) => html,       the right-hand column of the detail view
     foot: (state) => html,                      a short note under the gallery (optional)
     crumb: { href, text }                       a link above the gallery heading (optional)
   }

   COLLECTIONS (20 Dec 2026). PNDiscoveryGallery.mountChoices(root, { title, choices, collections, legacy }) puts
   an opening view of equally weighted choice cards under the page's single heading, each opening its own
   collection directly: #/KEY/ is that collection's gallery, #/KEY/g/… its ranges and details. Each collection is an
   ordinary config, mounted with its own route prefix and its own filters. A choice is
   { key, title, desc, action, img:{src,alt,kind,label,caption,credit,creditLink,width,height} }. `legacy` names the
   collection that old #/g/… addresses belong to. */
(function(){
  'use strict';
  /* Every position the engine sets is a jump, never an animation: a page may set scroll-behavior:smooth, and an animated
     restore lands short while the page settles. */
  const jump = y => { try { window.scrollTo({ top: Math.max(0, y), left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, Math.max(0, y)); } };
  /* WHERE A VIEW WAS LEFT is kept in the browser's own history entry for that view (history.state), never in browser
     storage: each address the visitor passes through carries its own scroll position, Back and Forward bring it back,
     and nothing is written to localStorage or sessionStorage (PlotNua's privacy rule: no storage but the consent record). */
  const YK = 'pnDgY';
  const savedY = () => { const st = history.state; return st && typeof st[YK] === 'number' ? st[YK] : null; };
  const remember = () => { try { history.replaceState(Object.assign({}, history.state || {}, { [YK]: Math.round(window.scrollY) }), ''); } catch (e) {} };
  let rememberT = 0, listening = false;
  const listen = () => {
    if (listening) return; listening = true;
    window.addEventListener('scroll', () => { clearTimeout(rememberT); rememberT = setTimeout(remember, 300); }, { passive: true });
    window.addEventListener('pagehide', remember);
  };
  const more = {};                                       /* "More filters" open or closed, for this page view only */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function mount(root, C, o){
    o = o || {};
    const base = o.base || '', H = p => '#' + base + p, MORE = 'dg-more' + base;
    const destination = (view, hash) => o.destination ? o.destination(view, base.slice(1)) + hash : hash;
    listen();
    /* EMBEDDED (21 Dec 2026): a gallery inside a longer page. o.h = heading tags { view, tile } (default h1, h2) so the page
       keeps its one h1; o.top() = the page position a range or detail opens at (default the top of the page);
       o.noTitle = the page shows its own heading above the gallery view. */
    const HV = (o.h && o.h.view) || 'h1', HT = (o.h && o.h.tile) || 'h2', TOP = o.top || (() => 0);
    /* RETURNING TO A GALLERY. Filters live in the address; the scroll position lives in that address's own history entry
       (see savedY above) and is put back when that exact view is shown again. */
    let shown = null;                                    /* the gallery address currently on screen, or null */
    const items = new Map(C.items.map(i => [i.id, i])), groups = new Map(C.groups.map(g => [g.key, g]));
    const keys = C.filters.map(f => f.key).concat(['sort']);
    const DEF = Object.fromEntries(C.filters.map(f => [f.key, f.any || 'any']).concat([['sort', C.sorts[0][0]]]));

    function parse(){
      let h = location.hash.replace(/^#/, '') || '/';
      if (base && h.indexOf(base) === 0) h = h.slice(base.length) || '/';
      const [path, q] = h.split('?'); const qs = new URLSearchParams(q || '');
      const s = Object.assign({}, DEF); keys.forEach(k => { if (qs.get(k)) s[k] = qs.get(k); });
      const p = path.split('/').filter(Boolean);
      return { s, sel: qs.get('sel'), group: p[0] === 'g' ? p[1] : null, item: p[0] === 'g' ? p[2] : null };
    }
    function query(s, extra){
      const qs = new URLSearchParams();
      keys.forEach(k => { if (s[k] !== DEF[k]) qs.set(k, s[k]); });
      Object.entries(extra || {}).forEach(([k, v]) => { if (v) qs.set(k, v); });
      const t = qs.toString(); return t ? '?' + t : '';
    }
    const active = s => C.filters.some(f => s[f.key] !== DEF[f.key]);
    const matches = (it, s) => C.filters.every(f => s[f.key] === DEF[f.key] || f.match(it, s[f.key], s));

    /* Images: the required label on the image, the caption or credit beneath; one quiet fallback for anything missing.
       Image types (27 Dec 2026, founder request): every image carries one visible type label, taken from its recorded
       provenance -- Photograph (a camera image of a real build or display model), Visualisation (a digital render of a
       design or configuration) or AI illustration (an AI-generated concept). The approved AI caption is kept word for word;
       a photograph or visualisation gets a short line saying what it is, then its supplier credit (and link) unchanged. An
       Photograph + drawing (founder, 28 Dec 2026) marks a supplier composite of an elevation drawing and a photograph. An
       image whose type is not yet established (kind 'unconfirmed') carries no type label and says so; it is never guessed. */
    const TYPE = { ai: 'AI illustration', visualisation: 'Visualisation', photo: 'Photograph', composite: 'Photograph + drawing' };
    const NOTE = { photo: 'Photograph of a real build or display model.', visualisation: 'Digital render of this design.',
                   composite: 'Supplier composite showing an elevation drawing and a photograph.',
                   unconfirmed: 'Image type not yet confirmed.' };
    const SYMBOL = { ai: '✦', photo: '▣', visualisation: '◇', composite: '▧' };
    let tooltipId = 0;
    let activeTooltip;
    function closeTooltip(){
      if (activeTooltip) activeTooltip.hidden = true;
      activeTooltip = null;
    }
    function openTooltip(wrapper){
      closeTooltip();
      activeTooltip = wrapper.querySelector('[role="tooltip"]');
      activeTooltip.hidden = false;
    }
    if (C.imageTooltips) {
      const wrappers = e => e.target.closest?.('[data-image-info="' + C.imageTooltips + '"]');
      root.addEventListener('pointerover', e => {
        const wrapper = wrappers(e);
        if (wrapper && e.pointerType === 'mouse' && !wrapper.contains(e.relatedTarget)) openTooltip(wrapper);
      });
      root.addEventListener('pointerout', e => {
        const wrapper = wrappers(e);
        if (wrapper && e.pointerType === 'mouse' && !wrapper.contains(e.relatedTarget) &&
            !wrapper.querySelector('button').matches(':focus-visible') && wrapper.contains(activeTooltip)) closeTooltip();
      });
      root.addEventListener('focusin', e => {
        const wrapper = wrappers(e);
        if (wrapper && e.target.matches(':focus-visible')) openTooltip(wrapper);
      });
      root.addEventListener('focusout', e => {
        const wrapper = wrappers(e);
        if (wrapper?.contains(activeTooltip)) closeTooltip();
      });
      root.addEventListener('click', e => {
        const wrapper = wrappers(e);
        if (!wrapper || !e.target.closest('button')) return;
        if (e.pointerType === 'touch' && wrapper.contains(activeTooltip)) closeTooltip();
        else openTooltip(wrapper);
      });
      document.addEventListener('pointerdown', e => {
        if (activeTooltip && !activeTooltip.parentElement.contains(e.target)) closeTooltip();
      });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') closeTooltip(); });
    }
    function imageChip(im, chip){
      if (!chip) return '';
      const klass = 'dg-chip dg-chip--' + esc(im.kind);
      if (!C.imageTooltips) return '<span class="' + klass + '">' + chip + '</span>';
      const id = 'dg-tooltip-' + C.imageTooltips + '-' + ++tooltipId;
      return '<span class="dg-image-info" data-image-info="' + C.imageTooltips + '"><button type="button" class="' + klass +
        '" aria-describedby="' + id + '">' + chip + ' <span aria-hidden="true">ⓘ</span></button>' +
        '<span class="dg-image-tooltip" role="tooltip" id="' + id + '" hidden><strong aria-hidden="true">' +
        SYMBOL[im.kind] + ' ' + chip + '</strong>' +
        esc(NOTE[im.kind] || im.caption || 'AI-generated concept; details may vary.') + '</span></span>';
    }
    function media(it, links){
      const im = it.img;
      if (!im || !im.src) return '';                         /* no image: the tile becomes a compact text tile */
      const chip = TYPE[im.kind] || '';
      const credit = im.credit ? (links && im.creditLink ? '<a href="' + esc(im.creditLink) + '" target="_blank" rel="noopener noreferrer">' + esc(im.credit) + '</a>' : esc(im.credit)) : '';
      let cap = '';
      if (im.kind === 'ai') cap = '<p class="dg-cap">' + esc(im.caption || 'AI-generated concept; details may vary.') + '</p>';
      else if (NOTE[im.kind] || credit || im.caption) cap = '<p class="dg-cap">' + (NOTE[im.kind] ? '<span class="dg-cap-t">' + NOTE[im.kind] + '</span>' + (credit ? ' ' : '') : '') + credit + (im.caption ? ' ' + esc(im.caption) : '') + '</p>';
      return '<figure class="dg-media"><img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '" loading="lazy" decoding="async" referrerpolicy="strict-origin-when-cross-origin"' + (im.fullFrame ? ' style="object-fit:contain;transform:none"' : '') + '>' +
        imageChip(im, chip) + '</figure>' + cap;
    }
    root.addEventListener('error', e => {
      const img = e.target; if (!(img instanceof HTMLImageElement) || !img.closest('.dg-media')) return;
      const fig = img.closest('.dg-media'), cap = fig.nextElementSibling, tile = fig.closest('.dg-tile'), det = fig.closest('.dg-detail');
      if (cap && cap.classList.contains('dg-cap')) cap.remove();
      fig.remove();
      if (tile) tile.classList.add('is-text');
      if (det) { det.classList.add('is-noimg'); const col = det.firstElementChild; if (col && !col.children.length) col.remove(); }
    }, true);
    const priceHtml = p => p ? '<span class="dg-fig' + (p.muted ? ' is-muted' : '') + '">' + esc(p.fig) + '</span>' + (p.scope ? '<span class="dg-scope">' + esc(p.scope) + '</span>' : '')
      + (p.extra ? '<span class="dg-extra">+ ' + esc(p.extra) + '</span>' : '') : '';
    const hasImg = it => !!(it.img && it.img.src);
    /* A credit that must link back to its source (a condition of the supplier's grant) cannot sit inside a tile that is
       itself a link. Such a tile is a plain block with one stretched link over it; the credit link sits above it. */
    const linkedCredit = it => !!(it.img && it.img.src && it.img.credit && it.img.creditLink);

    function filterBar(s){
      const sel = (f, cls) => {
        const opts = typeof f.options === 'function' ? f.options(s)
          : f.options.map(([v, t]) => '<option value="' + esc(v) + '"' + (v === s[f.key] ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
        return '<select class="dg-sel' + (s[f.key] !== DEF[f.key] ? ' is-on' : '') + (cls || '') + '" data-k="' + f.key + '" aria-label="' + esc(f.label) + '">' + opts + '</select>';
      };
      const prim = C.filters.filter(f => f.primary), more = C.filters.filter(f => !f.primary);
      const nMore = more.filter(f => s[f.key] !== DEF[f.key]).length;
      const sortSel = '<select class="dg-sel" data-k="sort" aria-label="Sort">' + C.sorts.map(([v, t]) => '<option value="' + v + '"' + (v === s.sort ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>';
      return '<div class="dg-bar" role="group" aria-label="Filter and sort">' + prim.map(f => sel(f)).join('') + sortSel +
        (more.length ? '<details class="dg-more"' + (nMore || more[MORE] ? ' open' : '') + '><summary>More filters' + (nMore ? ' (' + nMore + ')' : '') + '</summary><div class="dg-more-panel">' +
          more.map(f => '<label>' + esc(f.label) + sel(f) + '</label>').join('') + '</div></details>' : '') + '</div>';
    }
    function bind(s){
      root.querySelectorAll('select[data-k]').forEach(el => el.addEventListener('change', () => { location.hash = H('/') + query(Object.assign({}, s, { [el.dataset.k]: el.value })); }));
      const m = root.querySelector('.dg-more'); if (m) m.addEventListener('toggle', () => { more[MORE] = m.open; });
      const c = root.querySelector('.dg-clear'); if (c) c.addEventListener('click', () => { location.hash = H('/') + query(Object.assign({}, DEF, { sort: s.sort })); });
    }

    function gallery(st, quiet){
      const s = st.s, live = C.items.filter(it => matches(it, s)), by = new Map();
      live.forEach(it => { if (!by.has(it.group)) by.set(it.group, []); by.get(it.group).push(it); });
      const tiles = [...by.entries()].map(([k, list]) => ({ g: groups.get(k), list, rep: C.pick(list, s) }));
      /* A sort the visitor chooses is always followed. Only the untouched default view may lead with ranges whose
         representative has a working image (C.photosFirst), and only while no filter is set; within each part, A-Z. */
      const byName = (a, b) => a.g.name.localeCompare(b.g.name);
      if (s.sort === DEF.sort && C.order) {
        /* C.order (optional, 22 Dec 2026): a page's own default order, (tile, tile) => number, where a tile is
           { g, list, rep }. It must be deterministic (the same address always gives the same order). */
        tiles.sort(byName); tiles.sort(C.order);
      } else if (s.sort === DEF.sort) {
        tiles.sort(byName);
        if (C.photosFirst && !active(s)) tiles.sort((a, b) => (hasImg(b.rep) ? 1 : 0) - (hasImg(a.rep) ? 1 : 0) || byName(a, b));
      } else if (s.sort === 'az') tiles.sort(byName);
      else tiles.sort((a, b) => C.sortValue(a.rep, s) - C.sortValue(b.rep, s) || byName(a, b));
      root.innerHTML = (C.crumb ? '<nav class="dg-crumb" aria-label="Breadcrumb"><a href="' + esc(C.crumb.href) + '">\u2190 ' + esc(C.crumb.text) + '</a></nav>' : '') +
        (o.noTitle ? '' : '<' + HV + ' class="dg-h1">' + esc(C.title) + '</' + HV + '>') + filterBar(s) +
        '<p class="dg-status" aria-live="polite">' + (active(s) ? '<span>' + tiles.length + ' ' + (tiles.length === 1 ? C.words.group : C.words.groups) + ' \u00B7 ' + live.length + ' ' + (live.length === 1 ? C.words.item : C.words.items) + '</span><button type="button" class="dg-clear">Clear filters</button>' : '') + '</p>' +
        (tiles.length ? '<ul class="dg-grid">' + tiles.map(t => {
          const v = C.tile(t.rep, t.g, s);
          const href = destination('maker', H('/g/') + esc(t.g.key) + query(s, { sel: t.rep.id })), lc = linkedCredit(t.rep);
          const body = '<div class="dg-row"><span class="dg-item">' + esc(v.itemName) + '</span><span class="dg-price">' + priceHtml(v.price) + '</span></div>' +
            '<' + HT + ' class="dg-name">' + esc(t.g.name) + '</' + HT + '>' + (v.meta ? '<p class="dg-meta">' + v.meta + '</p>' : '') + (v.note ? '<p class="dg-note">' + v.note + '</p>' : '');
          const go = esc(C.words.viewRange) + ' <span aria-hidden="true">\u2192</span>';
          return lc || (C.imageTooltips && TYPE[t.rep.img?.kind])
            ? '<li><div class="dg-tile is-credited" data-group="' + esc(t.g.key) + '">' + media(t.rep, true) + body + '<a class="dg-link dg-stretch" href="' + href + '">' + go + '</a></div></li>'
            : '<li><a class="dg-tile' + (hasImg(t.rep) ? '' : ' is-text') + '" data-group="' + esc(t.g.key) + '" href="' + href + '">' + media(t.rep) + body + '<span class="dg-link">' + go + '</span></a></li>';
        }).join('') + '</ul>' : '<p class="dg-empty">Nothing matches all of these filters.</p>') +
        (C.foot ? '<div class="dg-foot">' + C.foot(s) + '</div>' : '');
      bind(s);
      if (quiet) return false;                           /* an embedded first view: the page keeps its own position */
      const saved = savedY();
      if (saved != null) { jump(saved); return true; }
      return false;
    }

    function range(st){
      const g = groups.get(st.group); if (!g) { location.replace(H('/')); return; }
      const s = st.s, q = query(s);
      let list = g.items.map(id => items.get(id));
      const sel = st.sel && items.get(st.sel) && items.get(st.sel).group === g.key ? st.sel : null;
      if (sel) list = [items.get(sel)].concat(list.filter(i => i.id !== sel));
      root.innerHTML = '<nav class="dg-crumb" aria-label="Breadcrumb"><a href="' + destination('gallery', H('/') + q) + '">\u2190 ' + esc(C.words.allLink) + '</a></nav>' +
        '<' + HV + ' class="dg-h1">' + esc(g.name) + '</' + HV + '><div class="dg-facts">' + C.rangeFacts(g, list, s) + '</div>' +
        '<div class="dg-range"><ul class="dg-grid">' + list.map(it => {
          const v = C.tile(it, g, s), off = active(s) && !matches(it, s);
          const href = it.showcase ? esc(it.showcase) : destination('building', H('/g/') + esc(g.key) + '/' + esc(it.id) + q), rest = '<div class="dg-row"><span class="dg-price">' + priceHtml(v.price) + '</span></div>' + (C.rangeNote ? C.rangeNote(it, s, off) : '');
          return linkedCredit(it) || (C.imageTooltips && TYPE[it.img?.kind])
            ? '<li><div class="dg-tile is-credited' + (off ? ' is-dim' : '') + '">' + media(it, true) + '<' + HT + ' class="dg-name"><a class="dg-stretch" href="' + href + '">' + esc(v.itemName) + '</a></' + HT + '>' + rest + '</div></li>'
            : '<li><a class="dg-tile' + (off ? ' is-dim' : '') + (hasImg(it) ? '' : ' is-text') + '" href="' + href + '">' + media(it) + '<' + HT + ' class="dg-name">' + esc(v.itemName) + '</' + HT + '>' + rest + '</a></li>';
        }).join('') + '</ul></div>';
    }

    function detail(st){
      const g = groups.get(st.group), it = items.get(st.item);
      if (!g || !it || it.group !== g.key) { location.replace(H('/')); return; }
      const s = st.s, q = query(s), ids = g.items, i = ids.indexOf(it.id);
      const prev = i > 0 ? items.get(ids[i - 1]) : null, next = i < ids.length - 1 ? items.get(ids[i + 1]) : null;
      root.innerHTML = '<nav class="dg-crumb" aria-label="Breadcrumb"><a href="' + destination('gallery', H('/') + q) + '">' + esc(C.words.allLink) + '</a> / <a href="' + destination('maker', H('/g/') + esc(g.key) + query(s, { sel: it.id })) + '">' + esc(g.name) + '</a></nav>' +
        '<div class="dg-detail' + (hasImg(it) ? '' : ' is-noimg') + '">' + (hasImg(it) ? '<div>' + media(it, true) + '</div>' : '') + '<div>' + C.detail(it, g, s) +
        '<div class="dg-pn">' + (prev ? '<a href="' + H('/g/') + esc(g.key) + '/' + esc(prev.id) + q + '">\u2190 ' + esc(prev.name) + '</a>' : '<span></span>') +
        (next ? '<a href="' + H('/g/') + esc(g.key) + '/' + esc(next.id) + q + '">' + esc(next.name) + ' \u2192</a>' : '') + '</div></div></div>';
    }

    function render(quiet){
      shown = null;
      const st = parse();
      let placed = false;
      if (st.item) detail(st); else if (st.group) range(st); else { placed = gallery(st, quiet); shown = location.hash || H('/'); }
      if (st.group) jump(TOP());
      return placed;
    }
    /* Leaving this collection for another view of the same page (the opening choices): remember the gallery's place. */
    function leave(){ shown = null; }
    if (!o.controlled) { window.addEventListener('hashchange', render); render(); }
    return { render, leave };
  }

  /* The opening view: equally weighted choices, each a whole-card link straight into its collection. A credit link
     a supplier's grant requires sits above the card's own link, so it stays a separate, working link. */
  function mountChoices(root, X){
    const ctl = {};
    Object.entries(X.collections).forEach(([k, C]) => { ctl[k] = mount(root, C, { base: '/' + k, controlled: true }); });
    let was = null;
    function choices(){
      root.innerHTML = '<h1 class="dg-h1">' + esc(X.title) + '</h1><ul class="dg-choices">' + X.choices.map(c => {
        const im = c.img || {}, chip = im.kind === 'ai' ? (im.label || 'AI illustration') : im.kind === 'photo' ? 'Photograph' : im.kind === 'visualisation' ? 'Visualisation' : im.kind === 'composite' ? 'Photograph + drawing' : '';
        const cap = im.kind === 'ai' && im.caption ? esc(im.caption)
          : im.credit ? (im.creditLink ? '<a href="' + esc(im.creditLink) + '" target="_blank" rel="noopener noreferrer">' + esc(im.credit) + '</a>' : esc(im.credit)) : '';
        return '<li class="dg-choice dg-choice--' + esc(c.key) + '"><figure class="dg-choice-media">' +
          (im.src ? '<img src="' + esc(im.src) + '"' + (im.srcset ? ' srcset="' + esc(im.srcset) + '" sizes="' + esc(im.sizes || '100vw') + '"' : '') + ' alt="' + esc(im.alt) + '"' + (im.width ? ' width="' + im.width + '" height="' + im.height + '"' : '') + ' decoding="async" fetchpriority="high">' : '') +
          (chip ? '<span class="dg-chip">' + esc(chip) + '</span>' : '') + '</figure>' +
          '<div class="dg-choice-body"><h2 class="dg-choice-t">' + esc(c.title) + '</h2><p class="dg-choice-d">' + esc(c.desc) + '</p>' +
          '<a class="dg-choice-go" href="#/' + esc(c.key) + '/">' + esc(c.action) + ' <span aria-hidden="true">\u2192</span></a>' +
          (cap ? '<p class="dg-choice-cap' + (im.kind === 'ai' && im.caption === chip ? ' is-dup' : ' is-credit') + '">' + cap + '</p>' : '') + '</div></li>';
      }).join('') + '</ul>';
    }
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';   /* the engine puts each view back itself */
    function render(){
      const h = location.hash || '#/';
      if (X.legacy && /^#\/g\//.test(h)) { location.replace('#/' + X.legacy + h.slice(1)); return; }
      const m = h.match(/^#\/([a-z0-9-]+)(?=\/|\?|$)/), k = m && ctl[m[1]] ? m[1] : null;
      if (was && was !== k && ctl[was]) ctl[was].leave();
      const placed = k ? ctl[k].render() : (choices(), false);
      const now = k || '';
      if (now !== was && !placed) jump(0);
      was = now;
    }
    window.addEventListener('hashchange', render);
    render();
  }
  /* IN-PAGE COLLECTIONS (21 Dec 2026, Living in the Garden). PNDiscoveryGallery.mountInline(root, X) puts the collections
     inside a longer page: X = { collections, first, switcher, top }. The page's own switch (X.switcher: links to #/KEY/)
     changes the collection in place; there is no opening view. Only #/KEY/... addresses belong to the gallery: any other
     address (the page's own anchors) is left to the browser. With no gallery address the first collection is shown
     without moving the page. A range or detail opens at X.top(); returning to a gallery view puts back its filters (from
     the address) and its scroll position (kept per address, as on a gallery page). */
  function mountInline(root, X){
    const ctl = {}, keys = Object.keys(X.collections);
    keys.forEach(k => { ctl[k] = mount(root, X.collections[k], { base: '/' + k, controlled: true, destination: X.destination, h: X.h, top: X.top, noTitle: true }); });
    /* X.switcher: one or more switches (a page may show a different one per layout, one at a time). A switch marked
       data-go="gallery" also takes the visitor down to the collection's filters and tiles. */
    const sws = [].concat(X.switcher || []).filter(Boolean);
    const shown_ = () => sws.find(e => e.offsetParent !== null) || null;
    let was = null, ready = false, go = false;
    const routeOf = h => { const m = (h || '').match(/^#\/([a-z0-9-]+)(?=\/|\?|$)/); return m && ctl[m[1]] ? m[1] : null; };
    function mark(k){
      sws.forEach(sw => sw.querySelectorAll('[data-k]').forEach(a => { const on = a.dataset.k === k; a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }));
    }
    sws.forEach(sw => sw.addEventListener('click', e => {
      const a = e.target.closest('a[data-k]'); if (!a || sw.dataset.go !== 'gallery') return;
      if (a.dataset.k === (routeOf(location.hash) || was)) { e.preventDefault(); if (!routeOf(location.hash)) { go = true; location.hash = '#/' + a.dataset.k + '/'; } else jump(X.top()); return; }
      go = true;
    }));
    function render(){
      const k = routeOf(location.hash);
      if (!k) {
        if (ready) return;                             /* a page anchor: not the gallery's address, leave the view as it is */
        ready = true; was = X.first; mark(was); ctl[was].render(true); return;
      }
      if (was && was !== k) ctl[was].leave();
      const switched = ready && was !== k;
      const sw = shown_(), swTop = sw ? sw.getBoundingClientRect().top : 0;
      const placed = ctl[k].render(false), inRange = /^#\/[a-z0-9-]+\/g\//.test(location.hash);
      if (go && !inRange) jump(X.top());                 /* a switch that takes the visitor to the gallery */
      else if (!ready && !placed && !inRange) jump(X.top());   /* arriving at a gallery address */
      else if (switched && !placed && sw && !inRange) jump(window.scrollY + sw.getBoundingClientRect().top - swTop);   /* keep the switch still */
      /* (22 Dec 2026) a range or product of the other collection opens at the gallery's top, where the engine placed it,
         not where the switch was: arriving from the guide, the switch's old place was far down the page. */
      ready = true; was = k; go = false; mark(k);
    }
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    /* The page itself, not only a gallery view: on a Back or Forward return its position is put back. */
    window.addEventListener('hashchange', render);
    render();
    /* Arriving at one of the page's own anchors (#planning-conditions): the gallery above it is drawn while the page loads
       and a tile whose image cannot load becomes a text tile, so the anchor is placed again once the page has loaded. */
    const target = () => { const h = location.hash; if (h.length < 2 || routeOf(h)) return null; try { return document.getElementById(decodeURIComponent(h.slice(1))); } catch (e) { return null; } };
    if (location.hash.length > 1 && !routeOf(location.hash)) {   /* the target is further down the page, not parsed yet */
      let own = false;                                   /* once the visitor scrolls, the page is theirs */
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(e => window.addEventListener(e, () => { own = true; }, { once: true, passive: true }));
      const place = () => { const t = target(); if (t && !own) t.scrollIntoView({ block: 'start', behavior: 'instant' }); };
      window.addEventListener('load', place, { once: true });
      root.addEventListener('error', () => requestAnimationFrame(place), true);
    }
    try {
      /* The page itself (no gallery address): on Back, Forward or reload its own history entry brings its position back. */
      const nav = (performance.getEntriesByType('navigation')[0] || {}).type, y = savedY();
      if ((nav === 'back_forward' || nav === 'reload') && y != null && !routeOf(location.hash)) jump(y);
    } catch (e) {}
  }
  window.PNDiscoveryGallery = { mount, mountChoices, mountInline, esc };
})();
