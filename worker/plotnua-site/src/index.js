// PlotNua public site on plotnua.ie (prepared 27 Nov 2026, NOT in use: GitHub Pages serves plotnua.ie).
// Serves the exact files GitHub Pages publishes (atlas-tools/plotnua_site_build.py, fail-closed allowlist) with the
// same URL behaviour, from Workers Static Assets. Its own Worker, deploy, versions and rollback: independent of plotart.ie.
// Shared serving logic: worker/site-common/serve.js. No Content-Security-Policy yet (parity with GitHub Pages, which
// sends none); one is added with the shared consent work, after its own testing.
//
// PLOTART_ADDRESS = "plotart.ie" (only at the founder-approved cutover) answers /plotart and /plotart/<path> with an
// exact 301 to https://plotart.ie/<path>, query kept. Paths that merely begin with the same letters are never matched.
import { createSite } from '../../site-common/serve.js';
import { customerAccount } from './customer-account.js';
import { retiredArtist, retiredGallery } from '../../plotart-site/src/index.js';   // retired addresses: one hop, not two (30 Nov / 1 Dec 2026)

// `launch` (optional, proofs only) stands in for the launch switches; the Worker itself always uses the shipped switches.
export function plotartMove(url, env, launch) {
  // The standalone Discovery Library was retired when its complete gallery
  // moved onto the homepage. Keep old bookmarks and indexed URLs useful. Use
  // the request origin rather than a hard-coded production host so staging
  // and local privacy proofs remain on their own origin instead of making an
  // external request before consent.
  if (url.pathname === '/discoveries' || url.pathname === '/discoveries.html') {
    return `${url.origin}/${url.search}#discover`;
  }
  if (env.PLOTART_ADDRESS !== 'plotart.ie') return null;
  const p = url.pathname;
  if (p !== '/plotart' && !p.startsWith('/plotart/')) return null;
  const rest = p.length > 8 ? p.slice(8) : '/';
  // A retired gallery with a PERMANENT destination goes straight there; a temporary one (Portraiture while Being is in
  // preparation) keeps its own address, so the permanent plotnua.ie 301 never fixes a temporary destination.
  const g = retiredGallery(rest, launch);
  return 'https://plotart.ie' + (retiredArtist(rest) || (g && g.status === 301 ? g.to : rest)) + url.search;
}

const site = createSite({ apex: 'plotnua.ie', redirect: plotartMove, cacheControl: 'max-age=600' }); // as GitHub Pages
export function handle(request, env) {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/customer/') && url.origin === env.CUSTOMER_ACCOUNT_ORIGIN) {
    return customerAccount(request, env, url);
  }
  return site.handle(request, env);
}
export default { fetch: handle };
