import REDIRECTS from '../redirects.json' with { type: 'json' };   // retired artist addresses (see below)
import LAUNCH from '../../../atlas-tools/release/plotart-launch-switches.json' with { type: 'json' };   // gallery states (retiredGallery)
// PlotArt public site on plotart.ie (domain migration R1, prepared 26 Nov 2026).
// Serves the static build of plotart/ (atlas-tools/plotart_site_build.py) from Workers Static Assets.
// It reproduces the GitHub Pages URL behaviour exactly, so every existing PlotArt address maps one-to-one:
//   /contemporary/   -> contemporary/index.html       /contemporary -> 301 /contemporary/ (directories)
//   /gallery forms   -> 301 /contemporary/            (former public name; query kept)
//   /about.html      -> about.html                    /about     -> about.html      (Pages serves it, no redirect)
//   anything else    -> 404.html with status 404
// www.plotart.ie and any other host 301 to https://plotart.ie (path and query kept).
// INDEXING = "noindex" (testing) adds X-Robots-Tag: noindex to every response; "index" (after cutover) does not.
// Nothing here reads cookies, stores data or calls another service.

const APEX = 'plotart.ie';

// Retired artist addresses (artist-requested identity corrections, first 30 Nov 2026): /artists/<from> and everything
// under it answer with a genuine 301 to the same path under /artists/<to>, query kept, before any file is looked up.
// The single source is ../redirects.json (also read by the PlotNua Worker, the content pipeline and the launch guard).
const RETIRED = new Map((REDIRECTS.artists || []).map(e => [e.from, e.to]));

// Retired GALLERY addresses (SEO Phase 2, founder approval 1 Dec 2026): /<from>, /<from>/ and /<from>/index.html answer with one
// 301 to /<to>/. Portraiture's destination, Being, is in preparation (no artwork), so while being_gallery_state is not 'open' it
// answers a TEMPORARY 302 to the live figurative collection instead, and becomes the permanent 301 to /being/ automatically when
// Being opens (the launch switches are part of this Worker's build, and a change to them redeploys it).
const GALLERY_MOVES = new Map((REDIRECTS.galleries || []).map(e => [e.from, e]));
export function retiredGallery(pathname, launch = LAUNCH) {
  const m = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/(?:index\.html)?)?$/.exec(pathname);
  if (!m) return null;
  // Founder instruction 14 Dec 2026: the first gallery follows the public naming pattern of Spaces and Being.
  // The source/publisher keeps its governed gallery/index.html filename; only the public address changes.
  if (m[1] === 'gallery') return { to: '/contemporary/', status: 301 };
  if (!GALLERY_MOVES.has(m[1])) return null;
  const e = GALLERY_MOVES.get(m[1]);
  if (e.while_in_preparation && launch[e.to + '_gallery_state'] !== 'open') return { to: `/${e.while_in_preparation}/`, status: 302 };
  return { to: `/${e.to}/`, status: 301 };
}
export function retiredArtist(pathname) {
  const m = /^\/artists\/([a-z0-9]+(?:-[a-z0-9]+)*)(\/.*)?$/.exec(pathname);
  if (!m || !RETIRED.has(m[1])) return null;
  return `/artists/${RETIRED.get(m[1])}${m[2] || '/'}`;
}

// Consent (founder instruction 26 Nov 2026): no non-essential tracking until an approved consent solution exists.
// With ANALYTICS = "off", scripts may come only from plotart.ie itself and pages may talk only to PlotArt's own Workers,
// so no analytics, advertising or consent-platform script can run here, even if one were added to a page by mistake.
const CSP_PARTS = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",                                        // fonts are self-hosted (27 Nov 2026)
  "img-src 'self' data: https:",
  "connect-src 'self' https://plotart-enquiry.colin-a41.workers.dev https://plotart-checkout.colin-a41.workers.dev https://plotnua-art-space-register.colin-a41.workers.dev https://plotart-studio.colin-a41.workers.dev",
  "form-action 'self' https://plotart-checkout.colin-a41.workers.dev https://plotart-studio.colin-a41.workers.dev",
  "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'",
];
// ANALYTICS = "consent" (together with site.json, only after founder approval): the Google Analytics hosts are added so
// the self-hosted consent module can load GA4 AFTER a visitor accepts analytics. Nothing else is opened.
const GA = ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com'];
const csp = env => (env.ANALYTICS === 'consent'
  ? CSP_PARTS.map(p => p.startsWith('script-src') ? `${p} ${GA[0]}` : p.startsWith('connect-src') ? `${p} ${GA.join(' ')}` : p)
  : CSP_PARTS).join('; ');

const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Frame-Options': 'SAMEORIGIN',
};

const hasExt = path => /\.[a-z0-9]+$/i.test(path.split('/').pop());

async function asset(env, url, path, range) {
  const u = new URL(url);
  u.pathname = path;
  u.search = '';
  const r = await env.ASSETS.fetch(new Request(u.toString(), { method: 'GET', headers: range ? { Range: range } : undefined }));
  return r.status === 200 || (range && (r.status === 206 || r.status === 416)) ? r : null;
}

function finish(env, response, extra = {}) {
  const r = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY)) r.headers.set(k, v);
  r.headers.set('Content-Security-Policy', csp(env));
  for (const [k, v] of Object.entries(extra)) r.headers.set(k, v);
  // only https://plotart.ie itself may ever be indexed: the workers.dev test address is always noindex
  if ((env.INDEXING || 'noindex') !== 'index' || (env.HOST && env.HOST !== APEX)) r.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return r;
}

const redirect = (env, location, status = 301) => finish(env, new Response(null, { status, headers: { Location: location } }));

export async function handle(request, env0) {
  const url = new URL(request.url);
  const env = { ...env0, HOST: url.hostname };
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname.endsWith('.workers.dev');
  if (!local && url.hostname !== APEX) {
    const formerGallery = retiredGallery(url.pathname);
    if (formerGallery?.to === '/contemporary/') {
      return redirect(env, `https://${APEX}${formerGallery.to}${url.search}`, formerGallery.status);
    }
    return redirect(env, `https://${APEX}${url.pathname}${url.search}`);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return finish(env, new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } }));
  }
  const moved = retiredArtist(url.pathname);
  if (moved) return redirect(env, `${url.origin}${moved}${url.search}`);
  const gmoved = retiredGallery(url.pathname);
  if (gmoved) return redirect(env, `${url.origin}${gmoved.to}${url.search}`, gmoved.status);
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { path = null; }
  if (path === null || path.includes('\0') || path.split('/').includes('..')) {
    return notFound(env, request.url);
  }
  let found = null;
  if (path.endsWith('/')) {
    found = await asset(env, request.url, url.pathname + 'index.html');
  } else if (hasExt(path)) {
    found = await asset(env, request.url, url.pathname,
      /^\/assets\/[a-z0-9]+(?:-[a-z0-9]+)*-showcase\.mp4$/.test(path) && request.method === 'GET' ? request.headers.get('Range') : null);
  } else {
    if (await asset(env, request.url, url.pathname + '/index.html')) {
      return redirect(env, `${url.origin}${url.pathname}/${url.search}`);
    }
    found = await asset(env, request.url, url.pathname + '.html');
  }
  if (!found) return notFound(env, request.url);
  const body = request.method === 'HEAD' ? null : found.body;
  return finish(env, new Response(body, found));
}

async function notFound(env, url) {
  const page = await asset(env, url, '/404.html');
  return finish(env, new Response(page ? page.body : 'Not found', {
    status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' },
  }));
}

export default { fetch: (request, env) => handle(request, env) };
