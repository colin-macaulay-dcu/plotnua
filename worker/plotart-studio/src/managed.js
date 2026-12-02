/* Founder-managed onboarding (founder instruction, 2 Dec 2026, 17:31; migration 0039).

   Some artists, or the gallery representing them, ask PlotArt to prepare their first gallery for them. This lets the
   founder prepare that artist's DRAFT through the artist's own Studio routes, so every existing check applies unchanged
   (image checks, field validation, readiness, the agreement gate on submission), without signing in as the artist.

   How it works: /api/admin/managed/<artist id>/<artist route> is re-dispatched to the artist route, for the artist named,
   with the founder recorded in the audit as the person who made the change (marked managed_for the artist).

   It is allowed only when:
     - the founder has recorded the artist's written request (POST /api/admin/managed/<id>/enable, with the authority);
     - the artist's account is invited or active (never suspended, leaving or ended);
     - the artist's gallery has never been published (first publication only: a live gallery stays the artist's own);
     - the route is on the allowlist below: profile, artworks, photographs, photograph details, order, the preview and a
       submission for founder review. Never agreements or licences, availability, commissions, opportunities, location,
       delivery, checkout, hire, galleries, rental or image-use answers.
   Submission still needs the artist's own acceptance of the current agreement and licence in their Studio (submit()
   refuses without it), and publication still needs the founder's approval in the Review desk. */

export const ALLOW = [
  ['GET', /^\/api\/me$/],
  ['PUT', /^\/api\/me\/profile$/],
  ['PUT', /^\/api\/me\/portrait$/],
  ['DELETE', /^\/api\/me\/portrait$/],
  ['GET', /^\/api\/artworks$/],
  ['POST', /^\/api\/artworks$/],
  ['POST', /^\/api\/artworks\/order$/],
  ['PUT', /^\/api\/artworks\/w[0-9a-z]+$/],
  ['DELETE', /^\/api\/artworks\/w[0-9a-z]+$/],
  ['PUT', /^\/api\/artworks\/w[0-9a-z]+\/images$/],
  ['PATCH', /^\/api\/images\/i[0-9a-z]+$/],
  ['DELETE', /^\/api\/images\/i[0-9a-z]+$/],
  ['PUT', /^\/api\/images\/i[0-9a-z]+\/preview$/],
  ['GET', /^\/api\/images\/i[0-9a-z]+\/view$/],
  ['POST', /^\/api\/submit$/],
];

const PREFIX = /^\/api\/admin\/managed\/(a[0-9a-z]+)(\/.*)?$/;

export async function installed(env) {
  try { await env.DB.prepare('SELECT 1 FROM managed_onboarding LIMIT 1').all(); return true; } catch { return false; }
}

/* Returns { response } for the founder's own managed-onboarding actions (state, enable, end), or { artist, path } for a
   route to re-dispatch as the artist's own route. Throws { status, error } when refused. */
export async function resolve(env, p, m, body, me, h) {
  const mm = p.match(PREFIX);
  if (!mm) throw refuse('Not found', 404);
  if (!(await installed(env))) throw refuse('Managed onboarding needs the Studio update that records it (migration 0039).', 503);
  const id = mm[1], rest = mm[2] || '';
  const artist = await h.one(env, 'SELECT * FROM artists WHERE id = ?', id);
  if (!artist) throw refuse('Not found', 404);
  const rec = await h.one(env, 'SELECT * FROM managed_onboarding WHERE artist_id = ?', id);
  const published = !!(await h.latestVersion(env, id));
  const state = () => ({ artist_id: id, display_name: artist.display_name, account_status: artist.account_status,
    enabled: !!(rec && !rec.ended_at), authority: rec ? rec.authority : null, enabled_at: rec ? rec.enabled_at : null,
    published, routes: ALLOW.map(([meth, re]) => `${meth} ${re.source.replace(/\\\//g, '/').replace(/^\^|\$$/g, '')}`) });

  if (rest === '' && m === 'GET') return { response: { ok: true, ...state() } };
  if (rest === '/enable' && m === 'POST') {
    const authority = String((body && body.authority) || '').trim();
    if (authority.length < 10 || authority.length > 500) throw refuse('Record the artist’s written request (10–500 characters), e.g. “Email from …, 2 Dec 2026”');
    if (!['invited', 'active'].includes(artist.account_status) || artist.leave_requested_at || artist.ended_at) throw refuse('Only an invited or active artist can be onboarded this way', 409);
    if (published) throw refuse('This artist’s gallery has been published: their Studio is theirs to manage', 409);
    const at = new Date().toISOString();
    await env.DB.prepare(`INSERT INTO managed_onboarding (artist_id, authority, enabled_by, enabled_at, ended_at) VALUES (?,?,?,?,NULL)
      ON CONFLICT(artist_id) DO UPDATE SET authority=excluded.authority, enabled_by=excluded.enabled_by, enabled_at=excluded.enabled_at, ended_at=NULL`)
      .bind(id, authority, me.email, at).run();
    await h.audit(env, me.email, 'founder', 'managed_onboarding_enabled', id, { authority });
    return { response: { ok: true, ...state(), enabled: true, authority, enabled_at: at } };
  }
  if (rest === '/end' && m === 'POST') {
    if (rec && !rec.ended_at) {
      await env.DB.prepare('UPDATE managed_onboarding SET ended_at = ? WHERE artist_id = ?').bind(new Date().toISOString(), id).run();
      await h.audit(env, me.email, 'founder', 'managed_onboarding_ended', id, {});
    }
    return { response: { ok: true, ...state(), enabled: false } };
  }

  // a re-dispatched artist route
  if (!rec || rec.ended_at) throw refuse('Managed onboarding isn’t switched on for this artist: record their written request first', 409);
  if (!['invited', 'active'].includes(artist.account_status) || artist.leave_requested_at || artist.ended_at) throw refuse('This artist’s account isn’t open', 409);
  if (published) throw refuse('This artist’s gallery has been published: their Studio is theirs to manage', 409);
  if (!ALLOW.some(([meth, re]) => meth === m && re.test(rest))) throw refuse('That isn’t part of managed onboarding (agreements, availability and other choices stay the artist’s own)', 403);
  return { artist, path: rest };
}

function refuse(error, status = 400) { return { managedRefusal: true, status, error }; }
