/* Image provenance controls for Discovery editorial media. */
(() => {
  'use strict';
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/identity/pn-image-info.css?v=1';
  css.addEventListener('load', start, { once: true });
  document.head.append(css);

  function start() {
    const labels = {
      ai: ['AI illustration', '✦', 'An AI-generated or AI-assisted concept. Details may vary.'],
      photo: ['Photograph', '▣', 'A camera image of a real scene, build or display model.'],
      render: ['Visualisation', '◇', 'A digital render of a design or configuration.'],
      composite: ['Photograph + drawing', '▧', 'A supplier composite combining a photograph and a drawing.'],
      diagram: ['Diagram', '▤', 'A diagram showing how something works or fits together.'],
      plan: ['Floor plan', '▤', 'A drawing of the layout. Check the supplier’s specifications for dimensions.'],
      art: ['Artwork', '◈', 'An image of an original artwork.'],
      illustration: ['Illustrative image', '◇', 'An illustration used to explain an idea or show a possible result.'],
      unknown: ['Image information', 'ⓘ', 'PlotNua has yet to confirm this image’s source type.']
    };
    const names = {
      'ai illustration': 'ai', 'ai-generated illustration': 'ai', 'ai-generated concept': 'ai',
      photograph: 'photo', visualisation: 'render', 'photograph + drawing': 'composite',
      'floor plan': 'plan', 'illustrative image': 'illustration'
    };
    const mediaSelector = 'img, [role="img"], .model';
    const badgeSelector = '.dg-chip, .gr-card-label, .gr-sg-label, .pn-sg-img-label, [data-image-kind]';
    const ignored = '.pn-hdr, .brand-mark, .pn-return, .pn-footer, footer, [aria-hidden="true"] img:not(.pn-compare img)';
    const compareSelector = '.pn-compare';
    const entries = new Map();
    const near = new Set();
    const existing = new WeakSet();
    let active;
    let frame = 0;
    let index = {};

    const layer = document.createElement('div');
    layer.className = 'pn-image-info-layer';
    document.body.append(layer);

    function kindFor(asset, label) {
      const declared = names[label?.trim().toLowerCase()];
      if (declared) return declared;
      if (/^AI(?:-generated|-assisted)? (?:illustration|concept)\b/i.test(asset.getAttribute('alt') || '')) return 'ai';
      const source = asset.getAttribute('src') || asset.currentSrc ||
        getComputedStyle(asset).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
      if (!source) return asset.matches('svg[role="img"]') ? 'diagram' : 'unknown';
      try {
        const url = new URL(source, location.href);
        return url.origin === location.origin ? index[decodeURIComponent(url.pathname.slice(1))] || 'unknown' : 'unknown';
      } catch { return 'unknown'; }
    }

    function close() {
      if (!active) return;
      active.panel.hidden = true;
      active = null;
    }

    function open(entry) {
      close();
      active = entry;
      entry.panel.hidden = false;
      position(entry);
    }

    function position(entry) {
      const { anchor, badge, wrapper, panel, inline } = entry;
      const rect = anchor.getBoundingClientRect();
      const visible = anchor.isConnected && rect.width > 0 && rect.height > 0 &&
        rect.bottom > 0 && rect.top < innerHeight && (inline || (entry.compare ? rect.bottom > 44 : rect.top >= -8)) && rect.right > 0 && rect.left < innerWidth &&
        getComputedStyle(anchor).visibility !== 'hidden';
      if (!inline) {
        wrapper.hidden = !visible;
        if (visible) {
          const left = Math.max(8, Math.min(rect.left + 12, innerWidth - badge.offsetWidth - 8));
          const top = entry.compare ? Math.min(rect.bottom - badge.offsetHeight - 12, innerHeight - badge.offsetHeight - 8) :
            Math.max(8, rect.top + 10);
          wrapper.style.left = left + 'px';
          wrapper.style.top = top + 'px';
        }
      }
      if (!visible && active === entry) close();
      if (active !== entry) return;
      const trigger = badge.getBoundingClientRect();
      const left = Math.max(8, Math.min(trigger.left, innerWidth - panel.offsetWidth - 8));
      const top = trigger.bottom + panel.offsetHeight + 8 <= innerHeight ? trigger.bottom :
        Math.max(8, trigger.top - panel.offsetHeight);
      panel.style.left = left + 'px';
      panel.style.top = top + 'px';
    }

    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        near.forEach(position);
        if (active?.inline) position(active);
      });
    }

    const observer = new IntersectionObserver(changes => {
      for (const change of changes) {
        const entry = entries.get(change.target);
        if (!entry || entry.inline) continue;
        if (change.isIntersecting) near.add(entry);
        else {
          near.delete(entry);
          entry.wrapper.hidden = true;
          if (active === entry) close();
        }
      }
      schedule();
    });

    function renderDetails(entry) {
      const { assets, badge, panel, inline, label } = entry;
      const kinds = assets.map(asset => kindFor(asset, label));
      if (!inline) badge.textContent = entry.compare ? 'Image sources ⓘ' : labels[kinds[0]][0] + ' ⓘ';
      panel.replaceChildren();
      kinds.forEach((kind, i) => {
        const [title, icon, description] = labels[kind];
        const row = document.createElement('span');
        const heading = document.createElement('strong');
        const side = entry.compare && assets.length === 2 ? (i === 0 ? 'Before · ' : 'Possible · ') : '';
        heading.textContent = icon + ' ' + side + title;
        row.append(heading, description);
        panel.append(row);
      });
    }

    function add(anchor, assets, compare = false) {
      if (entries.has(anchor)) return;
      const frame = anchor.closest('figure, .dg-media, .pn-sg-media') || anchor.parentElement;
      if (!compare && frame?.querySelector('button.dg-chip, .dg-image-tooltip')) return;
      const original = compare ? null : frame?.querySelector(badgeSelector);
      const label = original?.getAttribute('data-image-kind') || original?.textContent;
      const inline = Boolean(original && !original.closest('a, button') && names[label?.trim().toLowerCase()]);
      const wrapper = document.createElement('span');
      const badge = document.createElement('button');
      const panel = document.createElement('span');
      wrapper.className = 'pn-image-info';
      wrapper.hidden = !inline;
      badge.type = 'button';
      badge.className = inline ? original.className + ' pn-image-info-trigger' : 'pn-image-info-badge';
      panel.className = 'pn-image-info-panel';
      panel.id = 'pn-discovery-image-info-' + (++add.count);
      panel.setAttribute('role', 'tooltip');
      panel.hidden = true;
      badge.setAttribute('aria-describedby', panel.id);
      const entry = { anchor, assets, compare, label, badge, wrapper, panel, inline };
      entries.set(anchor, entry);
      existing.add(wrapper);
      existing.add(panel);

      if (inline) {
        badge.textContent = original.textContent.trim() + ' ⓘ';
        original.replaceWith(badge);
      } else {
        wrapper.append(badge);
        layer.append(wrapper);
        observer.observe(anchor);
      }
      layer.append(panel);
      renderDetails(entry);
      badge.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(entry); });
      badge.addEventListener('pointerleave', e => {
        if (e.pointerType === 'mouse' && e.relatedTarget !== panel && !panel.contains(e.relatedTarget) &&
            !badge.matches(':focus-visible') && active === entry) close();
      });
      panel.addEventListener('pointerleave', e => {
        if (e.pointerType === 'mouse' && e.relatedTarget !== badge && !badge.matches(':focus-visible') && active === entry) close();
      });
      badge.addEventListener('focus', () => { if (badge.matches(':focus-visible')) open(entry); });
      badge.addEventListener('blur', () => { if (active === entry) close(); });
      badge.addEventListener('click', e => {
        if (e.pointerType === 'touch' && active === entry) close();
        else open(entry);
      });
    }
    add.count = 0;

    function scan() {
      for (const [anchor, entry] of entries) {
        if (anchor.isConnected) continue;
        if (active === entry) close();
        observer.unobserve(anchor);
        near.delete(entry);
        entry.wrapper.remove();
        entry.panel.remove();
        entries.delete(anchor);
      }
      for (const comparison of document.querySelectorAll(compareSelector)) {
        const assets = ['before', 'possible'].flatMap(side =>
          [...comparison.querySelectorAll('.pn-compare__' + side + ' img')].slice(0, 1));
        if (assets.length) add(comparison, assets, true);
      }
      for (const asset of document.querySelectorAll(mediaSelector)) {
        if (asset.closest('[data-image-info-managed]') || asset.closest(ignored) || asset.closest(compareSelector) || layer.contains(asset)) continue;
        if (asset.matches('img') && (!asset.alt.trim() || asset.naturalWidth && asset.naturalWidth < 64)) continue;
        if (!asset.matches('img, svg[role="img"]') && !getComputedStyle(asset).backgroundImage.includes('url(')) continue;
        if (!asset.closest('main, [role="main"], .d-hero, .hero, #pn-main')) continue;
        add(asset, [asset]);
      }
      schedule();
    }

    let pending = false;
    new MutationObserver(changes => {
      if (pending || !changes.some(change => !layer.contains(change.target) && !existing.has(change.target))) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; scan(); });
    }).observe(document.body, { childList: true, subtree: true });

    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.addEventListener('resize', schedule);
    document.addEventListener('load', schedule, true);
    document.addEventListener('pointerdown', e => {
      if (active && !active.badge.contains(e.target) && !active.panel.contains(e.target)) close();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

    scan();
    fetch('/assets/identity/pn-image-provenance.json')
      .then(response => response.ok ? response.json() : {})
      .then(records => { index = records; entries.forEach(renderDetails); schedule(); })
      .catch(() => {});
  }
})();
