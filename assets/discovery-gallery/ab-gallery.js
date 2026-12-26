(() => {
  'use strict';
  const gallery = document.getElementById('raised-gallery');
  const choices = [...gallery.querySelectorAll('[data-raised-choice]')];
  const panels = [...gallery.querySelectorAll('[data-raised-panel]')];
  const sort = document.getElementById('ab-sort-order');
  const grid = gallery.querySelector('#raised-ready .dg-grid');
  const cards = [...grid.children];
  let activeChoice;

  function categoryForHash() {
    const hash = ['#raised-quote', '#raised-design'].includes(location.hash)
      ? '#raised-custom' : location.hash;
    return choices.find(choice => choice.hash === hash);
  }

  function showCategory() {
    const current = categoryForHash();
    if (!current && location.hash && activeChoice) return;
    const active = current || choices[0];
    activeChoice = active;
    choices.forEach(choice => {
      const selected = choice === active;
      choice.classList.toggle('is-on', selected);
      if (selected) choice.setAttribute('aria-current', 'true');
      else choice.removeAttribute('aria-current');
    });
    panels.forEach(panel => {
      panel.hidden = panel.dataset.raisedPanel !== active.dataset.raisedChoice;
    });
  }

  sort.closest('.ab-sort').hidden = false;
  sort.addEventListener('change', () => {
    const mode = sort.value;
    const direction = mode === 'high' ? -1 : 1;
    const sorted = cards.slice().sort((a, b) => {
      const name = a.dataset.maker.localeCompare(b.dataset.maker, 'en-IE');
      return mode === 'maker' ? name : direction * (Number(a.dataset.price) - Number(b.dataset.price)) || name;
    });
    grid.append(...sorted);
  });
  choices.forEach(choice => choice.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== choice.hash) history.pushState(null, '', choice.hash);
    showCategory();
  }));
  window.addEventListener('hashchange', showCategory);
  window.addEventListener('popstate', showCategory);
  showCategory();
  if (categoryForHash()) {
    window.addEventListener('load', () => {
      const target = ['#raised-quote', '#raised-design'].includes(location.hash)
        ? document.getElementById(location.hash.slice(1)) : gallery;
      target?.scrollIntoView({ block: 'start' });
    }, { once: true });
  }
})();
