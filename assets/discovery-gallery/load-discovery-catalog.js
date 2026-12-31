/* Share the live catalogue data with the parent Discovery and its tile pages. */
(async () => {
  const status = document.querySelector('[data-discovery-catalog]');
  const source = status.dataset.source;
  const buildings = status.dataset.discoveryCatalog === 'buildings';
  function loadScript(name) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/discovery-gallery/' + name;
      script.onload = resolve;
      script.onerror = reject;
      document.body.append(script);
    });
  }
  try {
    const response = await fetch(source);
    if (!response.ok) throw new Error('Catalogue source unavailable');
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    const selector = buildings
      ? 'script#dg-data, template[id^="lg-"][id$="-media"]'
      : 'script#mx-data, script[id^="retreat-"][type="application/json"], template[id^="retreat-editorial-"]';
    for (const original of page.querySelectorAll(selector)) {
      document.body.append(document.importNode(original, true));
    }
    if (buildings) {
      await loadScript('pn-discovery-gallery.js?v=5');
      await loadScript('lg-gallery.js?v=10');
    } else {
      await loadScript('gr-gallery.js?v=12');
    }
    status.remove();
  } catch {
    const link = document.createElement('a');
    link.href = source;
    link.textContent = 'Open the Discovery gallery';
    status.replaceChildren('The gallery could not be loaded. ', link);
  }
})();
