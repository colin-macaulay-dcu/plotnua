/* Shared section treatment for PlotNua Discoveries. Page content and routes stay in their own templates. */
(() => {
  'use strict';
  const main = document.querySelector('main');
  if (!main) return;

  const guideSections = {
    'a-home-for-art': ['before-anything-arrives'],
    'the-hidden-shelter': ['engineering', 'ireland'],
    'the-resourceful-garden': ['make-it-happen'],
    'reinvented-interior': ['chapter-5'],
    'the-borrowed-garden': ['bg-checks'],
    'hidden-bins': ['planning-change', 'practical-questions'],
    'hidden-cars': ['v2-cost', 'v2-could-your-property'],
    'above-and-beyond': ['practical-questions'],
    'your-home-on-screen': ['practical-questions'],
    'supper-club-at-home': ['before-the-first-ticket'],
    'natural-swimming-garden': ['the-space-it-needs', 'before-you-go-further', 'what-does-it-cost'],
    'underground-swimming-pool': ['the-practical-side', 'planning', 'what-does-it-cost'],
    'stay-in-the-house-you-love': ['the-practical-side', 'grants', 'what-does-it-cost'],
    'the-water-wall': ['the-practical-side'],
    'the-outdoor-room': ['what-it-costs', 'planning'],
    'extend-the-house': ['planning', 'who-does-what', 'cost'],
    'hidden-flood-barrier': ['before-you-go-further', 'cost'],
    'home-exchange': ['hx-before'],
    'the-home-you-build': ['cost', 'next-steps']
  };
  const page = location.pathname.split('/').pop().replace(/^discovery-/, '').replace(/\.html$/, '');
  const visual = [
    '.lg-gx', '.pods-wrap > #designs', '.or-installer-gallery',
    'main > .pn-sg', '#explore-providers', '#real-projects', '#bg-board',
    '#layouts', '.related-discoveries', '.pd-close'
  ].join(',');
  const media = [...document.querySelectorAll(visual)];
  for (const section of media) {
    if (!media.some(parent => parent !== section && parent.contains(section))) {
      section.classList.add('pn-discovery-block');
    }
  }

  for (const story of main.querySelectorAll(':scope > .article, :scope > .lg-article')) {
    if (!story.matches('.wl-view') && story.querySelector('.article-section')) story.classList.add('pn-discovery-story');
  }
  if (main.matches('.article')) main.classList.add('pn-discovery-story');

  function practicalBlock(sections) {
    const first = sections[0];
    const box = document.createElement('details');
    box.className = 'pn-discovery-practical';
    const title = document.createElement('summary');
    title.textContent = 'Practical information';
    const body = document.createElement('div');
    body.className = 'pn-discovery-practical-body';
    first.before(box);
    box.append(title, body);
    for (const section of sections) body.append(section);
  }

  // Existing named guide routes keep their own controls. Only use the shared
  // disclosure for regular sections with no existing guide wrapper.
  const selected = (guideSections[page] || []).map(id => document.getElementById(id))
    .filter(node => node && main.contains(node) && node.matches('section, article') &&
      !node.closest('details, .lg-group, .wl-guide, .lg-gx'));
  const groups = [];
  for (const section of selected) {
    const group = groups.at(-1);
    if (group && group.at(-1).nextElementSibling === section) group.push(section);
    else groups.push([section]);
  }
  for (const group of groups) {
    if (group === groups[0]) practicalBlock(group);
    else for (const section of group) section.classList.add('pn-discovery-information');
  }

  const guides = main.querySelectorAll('.lg-group.is-guide, .wl-guide');
  for (const guide of guides) guide.classList.add('pn-discovery-information');

  function reveal(target) {
    let details = target?.closest('details.pn-discovery-practical');
    if (!details) return false;
    details.open = true;
    return true;
  }
  function followHash() {
    if (!location.hash || location.hash.startsWith('#/')) return;
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (reveal(target)) requestAnimationFrame(() => target.scrollIntoView());
  }
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href^="#"]');
    if (link) {
      const href = link.getAttribute('href');
      try { reveal(document.getElementById(decodeURIComponent(href.slice(1)))); } catch { /* Invalid fragment. */ }
    }
  });
  window.addEventListener('hashchange', followHash);
  document.body.classList.add('pn-discovery-clean-layout');
  followHash();
})();
