(() => {
  const overview = '/discovery-the-home-you-build.html';
  const guide = '/discovery-the-home-you-build-before-you-build.html';
  const guideSections = {
    'homeowner-answer': 'planning', 'one-at-a-time': 'planning', methods: 'methods',
    'field-to-keys': 'planning', cost: 'cost', 'next-steps': 'building-control',
    'your-next-step': 'handover', 'hy-questions': 'handover', sources: 'handover'
  };

  function followSectionLink() {
    const section = location.hash.slice(1);
    if (location.pathname === overview) {
      if (section === 'makers') location.replace('#suppliers');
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
