(() => {
  const overview = '/discovery-underground-swimming-pool.html';
  const guide = '/discovery-underground-swimming-pool-before-you-build.html';
  const destinations = {
    'short-answer': 'short-answer', 'the-reveal': 'short-answer', 'what-lies-beneath': 'short-answer',
    'how-its-built': 'how-its-built', 'the-practical-side': 'how-its-built', planning: 'planning',
    'what-does-it-cost': 'what-does-it-cost', sources: 'sources', 'your-next-step': 'sources', 'up-directories': 'sources'
  };
  function followLegacyLink() {
    const target = location.hash.slice(1);
    if (location.pathname === overview) {
      if (target === 'real-projects') location.replace('#suppliers');
      else if (Object.hasOwn(destinations, target)) location.replace(guide + '#' + destinations[target]);
    } else if (location.pathname === guide) {
      const section = document.getElementById(target);
      if (section instanceof HTMLDetailsElement) {
        section.open = true;
        section.scrollIntoView();
      }
    }
  }
  followLegacyLink();
  addEventListener('hashchange', followLegacyLink);
})();
