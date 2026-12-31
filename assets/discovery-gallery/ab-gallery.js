(() => {
  'use strict';
  const gallery = document.getElementById('raised-gallery') || document.querySelector('.pn-tile-page .ab-gallery');
  if (!gallery) return;
  const standalone = Boolean(gallery.closest('.pn-tile-page'));
  const choices = [...gallery.querySelectorAll('[data-raised-choice]')];
  const panels = [...document.querySelectorAll('[data-raised-panel]')];
  const sort = document.getElementById('ab-sort-order');
  const grid = gallery.querySelector('#raised-ready .dg-grid');
  const cards = grid ? [...grid.children] : [];

  function panelFor(target) {
    return target?.closest('[data-raised-panel]');
  }

  function hashTarget() {
    try {
      return document.getElementById(decodeURIComponent(location.hash.slice(1)));
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
      return null;
    }
  }

  function showPanel(active) {
    panels.forEach(panel => {
      panel.hidden = panel !== active;
    });
    choices.forEach(choice => {
      const selected = choice.hash === '#' + active?.id;
      choice.classList.toggle('is-on', selected);
      if (selected) choice.setAttribute('aria-current', 'location');
      else choice.removeAttribute('aria-current');
    });
  }

  function followHash() {
    const target = hashTarget();
    const panel = panelFor(target);
    showPanel(panel);
    if (!panel) return;
    let details = target.parentElement.closest('details');
    while (details) {
      details.open = true;
      details = details.parentElement.closest('details');
    }
    target.scrollIntoView({ block: 'start' });
  }

  if (sort) sort.closest('.ab-sort').hidden = false;
  sort?.addEventListener('change', () => {
    const mode = sort.value;
    const direction = mode === 'high' ? -1 : 1;
    const sorted = cards.slice().sort((a, b) => {
      const name = a.dataset.maker.localeCompare(b.dataset.maker, 'en-IE');
      return mode === 'maker' ? name : direction * (Number(a.dataset.price) - Number(b.dataset.price)) || name;
    });
    grid.append(...sorted);
  });

  if (standalone) return;

  choices.forEach(choice => choice.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== choice.hash) history.pushState(null, '', choice.hash);
    followHash();
    hashTarget()?.focus({ preventScroll: true });
  }));

  window.addEventListener('hashchange', followHash);
  followHash();
  if (panelFor(hashTarget())) window.addEventListener('load', followHash, { once: true });
})();
