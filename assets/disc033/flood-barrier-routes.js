(() => {
  const routes = {
    "homeowner-answer": "other-entry-points",
    "how-it-works": "self-rising-barriers",
    "fbMech": "self-rising-barriers",
    "already-working-abroad": "self-rising-barriers",
    "in-ireland-today": "self-rising-barriers",
    "removable-flood-barriers": "removable-barriers",
    "what-it-cant-do": "other-entry-points",
    "before-you-go-further": "before-you-install",
    "cost": "before-you-install",
    "sources": "before-you-install",
    "your-next-step": "before-you-install"
  };
  const anchor = location.hash.slice(1);
  if (!Object.hasOwn(routes, anchor)) return;
  location.replace('discovery-hidden-flood-barrier-' + routes[anchor] + '.html#' + anchor);
})();
