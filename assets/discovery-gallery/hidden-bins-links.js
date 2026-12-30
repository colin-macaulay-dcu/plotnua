(() => {
  const anchors = new Set(["how-it-works", "where-ireland-stands", "your-options", "planning-change", "practical-questions", "looking-ahead", "the-evidence"]);
  const redirect = () => {
    let name;
    try { name = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
    if (anchors.has(name)) location.replace('discovery-hidden-bins-before-you-build.html#' + encodeURIComponent(name));
  };
  window.addEventListener('hashchange', redirect);
  redirect();
})();
