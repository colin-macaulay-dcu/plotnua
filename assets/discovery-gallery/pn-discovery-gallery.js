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
     sorts: [[key, text]],  sortValue: (item, state) => number (lower first),
     pick: (items, state) => item,               which matching item represents its group
     tile: (item, group, state) => ({ itemName, price:{fig, scope, muted}, note }),
     rangeFacts: (group, items, state) => html,  compact facts under the group title
     rangeNote: (item, state) => html,           small line under a range thumbnail
     detail: (item, group, state) => html,       the right-hand column of the detail view
     foot: (state) => html                       a short note under the gallery (optional)
   } */
(function(){
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function mount(root, C){
    const items = new Map(C.items.map(i => [i.id, i])), groups = new Map(C.groups.map(g => [g.key, g]));
    const keys = C.filters.map(f => f.key).concat(['sort']);
    const DEF = Object.fromEntries(C.filters.map(f => [f.key, f.any || 'any']).concat([['sort', C.sorts[0][0]]]));

    function parse(){
      const h = location.hash.replace(/^#/, '') || '/';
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

    /* Images: the required label on the image, the caption or credit beneath; one quiet fallback for anything missing. */
    function media(it, links){
      const im = it.img;
      if (!im || !im.src) return '';                         /* no image: the tile becomes a compact text tile */
      const chip = im.kind === 'ai' ? 'AI illustration' : im.kind === 'visualisation' ? 'Visualisation' : '';
      let cap = '';
      if (im.kind === 'ai' && im.caption) cap = '<p class="dg-cap">' + esc(im.caption) + '</p>';
      else if (im.credit) cap = '<p class="dg-cap">' + (links && im.creditLink ? '<a href="' + esc(im.creditLink) + '" target="_blank" rel="noopener noreferrer">' + esc(im.credit) + '</a>' : esc(im.credit)) + '</p>';
      return '<figure class="dg-media"><img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '" loading="lazy" decoding="async" referrerpolicy="strict-origin-when-cross-origin">' +
        (chip ? '<span class="dg-chip">' + chip + '</span>' : '') + '</figure>' + cap;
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
        (more.length ? '<details class="dg-more"' + (nMore || sessionStorage.getItem('dg-more') === '1' ? ' open' : '') + '><summary>More filters' + (nMore ? ' (' + nMore + ')' : '') + '</summary><div class="dg-more-panel">' +
          more.map(f => '<label>' + esc(f.label) + sel(f) + '</label>').join('') + '</div></details>' : '') + '</div>';
    }
    function bind(s){
      root.querySelectorAll('select[data-k]').forEach(el => el.addEventListener('change', () => { location.hash = '#/' + query(Object.assign({}, s, { [el.dataset.k]: el.value })); }));
      const m = root.querySelector('.dg-more'); if (m) m.addEventListener('toggle', () => sessionStorage.setItem('dg-more', m.open ? '1' : '0'));
      const c = root.querySelector('.dg-clear'); if (c) c.addEventListener('click', () => { location.hash = '#/' + query(Object.assign({}, DEF, { sort: s.sort })); });
    }

    function gallery(st){
      const s = st.s, live = C.items.filter(it => matches(it, s)), by = new Map();
      live.forEach(it => { if (!by.has(it.group)) by.set(it.group, []); by.get(it.group).push(it); });
      const tiles = [...by.entries()].map(([k, list]) => ({ g: groups.get(k), list, rep: C.pick(list, s) }));
      if (s.sort !== DEF.sort) tiles.sort((a, b) => C.sortValue(a.rep, s) - C.sortValue(b.rep, s) || a.g.name.localeCompare(b.g.name));
      else tiles.sort((a, b) => a.g.name.localeCompare(b.g.name));
      root.innerHTML = '<h1 class="dg-h1">' + esc(C.title) + '</h1>' + filterBar(s) +
        '<p class="dg-status" aria-live="polite">' + (active(s) ? '<span>' + tiles.length + ' ' + (tiles.length === 1 ? C.words.group : C.words.groups) + ' \u00B7 ' + live.length + ' ' + (live.length === 1 ? C.words.item : C.words.items) + '</span><button type="button" class="dg-clear">Clear filters</button>' : '') + '</p>' +
        (tiles.length ? '<ul class="dg-grid">' + tiles.map(t => {
          const v = C.tile(t.rep, t.g, s);
          return '<li><a class="dg-tile' + (hasImg(t.rep) ? '' : ' is-text') + '" data-group="' + esc(t.g.key) + '" href="#/g/' + esc(t.g.key) + query(s, { sel: t.rep.id }) + '">' + media(t.rep) +
            '<div class="dg-row"><span class="dg-item">' + esc(v.itemName) + '</span><span class="dg-price">' + priceHtml(v.price) + '</span></div>' +
            '<h2 class="dg-name">' + esc(t.g.name) + '</h2>' + (v.meta ? '<p class="dg-meta">' + v.meta + '</p>' : '') + (v.note ? '<p class="dg-note">' + v.note + '</p>' : '') +
            '<span class="dg-link">' + esc(C.words.viewRange) + ' <span aria-hidden="true">\u2192</span></span></a></li>';
        }).join('') + '</ul>' : '<p class="dg-empty">Nothing matches all of these filters.</p>') +
        (C.foot ? '<div class="dg-foot">' + C.foot(s) + '</div>' : '');
      bind(s);
      const last = sessionStorage.getItem('dg-last');
      if (last) { sessionStorage.removeItem('dg-last'); const t = root.querySelector('[data-group="' + CSS.escape(last) + '"]'); if (t) t.scrollIntoView({ block: 'center' }); }
    }

    function range(st){
      const g = groups.get(st.group); if (!g) { location.hash = '#/'; return; }
      const s = st.s, q = query(s);
      let list = g.items.map(id => items.get(id));
      const sel = st.sel && items.get(st.sel) && items.get(st.sel).group === g.key ? st.sel : null;
      if (sel) list = [items.get(sel)].concat(list.filter(i => i.id !== sel));
      sessionStorage.setItem('dg-last', g.key);
      root.innerHTML = '<nav class="dg-crumb" aria-label="Breadcrumb"><a href="#/' + q + '">\u2190 ' + esc(C.words.allLink) + '</a></nav>' +
        '<h1 class="dg-h1">' + esc(g.name) + '</h1><div class="dg-facts">' + C.rangeFacts(g, list, s) + '</div>' +
        '<div class="dg-range"><ul class="dg-grid">' + list.map(it => {
          const v = C.tile(it, g, s), off = active(s) && !matches(it, s);
          return '<li><a class="dg-tile' + (off ? ' is-dim' : '') + (hasImg(it) ? '' : ' is-text') + '" href="#/g/' + esc(g.key) + '/' + esc(it.id) + q + '">' + media(it) +
            '<h2 class="dg-name">' + esc(v.itemName) + '</h2><div class="dg-row"><span class="dg-price">' + priceHtml(v.price) + '</span></div>' +
            (C.rangeNote ? C.rangeNote(it, s, off) : '') + '</a></li>';
        }).join('') + '</ul></div>';
    }

    function detail(st){
      const g = groups.get(st.group), it = items.get(st.item);
      if (!g || !it || it.group !== g.key) { location.hash = '#/'; return; }
      const s = st.s, q = query(s), ids = g.items, i = ids.indexOf(it.id);
      const prev = i > 0 ? items.get(ids[i - 1]) : null, next = i < ids.length - 1 ? items.get(ids[i + 1]) : null;
      root.innerHTML = '<nav class="dg-crumb" aria-label="Breadcrumb"><a href="#/' + q + '">' + esc(C.words.allLink) + '</a> / <a href="#/g/' + esc(g.key) + query(s, { sel: it.id }) + '">' + esc(g.name) + '</a></nav>' +
        '<div class="dg-detail' + (hasImg(it) ? '' : ' is-noimg') + '">' + (hasImg(it) ? '<div>' + media(it, true) + '</div>' : '') + '<div>' + C.detail(it, g, s) +
        '<div class="dg-pn">' + (prev ? '<a href="#/g/' + esc(g.key) + '/' + esc(prev.id) + q + '">\u2190 ' + esc(prev.name) + '</a>' : '<span></span>') +
        (next ? '<a href="#/g/' + esc(g.key) + '/' + esc(next.id) + q + '">' + esc(next.name) + ' \u2192</a>' : '') + '</div></div></div>';
    }

    function render(){
      const st = parse();
      if (st.item) detail(st); else if (st.group) range(st); else gallery(st);
      if (st.group) window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', render);
    render();
  }
  window.PNDiscoveryGallery = { mount, esc };
})();
