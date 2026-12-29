(() => {
  const overview = '/discovery-hidden-cars.html';
  const guide = '/discovery-hidden-cars-before-you-build.html';
  const guideSections = {
    'short-answer': 'the-driveway', 'and-afterwards': 'the-driveway', 'v2-routes': 'the-driveway',
    'v2-cost': 'quotes', 'v2-could-your-property': 'planning', 'v2-pathway': 'operation'
  };

  function followSectionLink() {
    const section = location.hash.slice(1);
    if (location.pathname === overview) {
      if (section === 'v2-irish-market') location.replace('#suppliers');
      else if (section === 'early-property-check') location.replace('#discover-your-property');
      else if (Object.hasOwn(guideSections, section)) location.replace(guide + '#' + guideSections[section]);
    } else if (location.pathname === guide) {
      const target = document.getElementById(section);
      if (target instanceof HTMLDetailsElement) {
        target.open = true;
        target.scrollIntoView();
      }
    }
  }

  followSectionLink();
  addEventListener('hashchange', followSectionLink);
})();
