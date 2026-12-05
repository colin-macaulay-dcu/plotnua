/* PlotArt Studio · Business rental, artist side (founder approval of Option A, 29 Nov 2026; migration 0034).
   Minimum administration: the artist gives a standing permission ONCE per work (approve all eligible works, choose works,
   or withdraw a work from future rental consideration) and answers each actual placement with one tap. Everything else is
   already held by PlotArt: the work, its price, size, images, and the PA-BHR-2026-11 amounts (4% of the price a month:
   3% to the artist, 1% to PlotArt), calculated by Commercial Studio. No upload, form, email or repeated acceptance.
   The standing permission is NOT a placement: PA-BHR still requires the artist's approval of each placement, which is the
   one-tap answer below (recorded on the selection as the artist's own Studio decision). Nothing here changes an agreement,
   commission, Founding status, gallery or artwork. */
import { Bad, now, rid } from './lib.js';
import * as T from './test-artists.js';
import { rental } from './commercial.js';

export const TERMS = 'PA-BHR-2026-11 v1.1';
const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
export async function installed(env) { try { await env.DB.prepare('SELECT 1 FROM rental_permissions LIMIT 1').all(); return true; } catch { return false; } }
async function commercialInstalled(env) { try { await env.DB.prepare('SELECT 1 FROM commercial_selections LIMIT 1').all(); return true; } catch { return false; } }
async function audit(env, actor, role, action, artistId, detail) {
  await env.DB.prepare('INSERT INTO audit (at, actor, role, action, artist_id, detail) VALUES (?,?,?,?,?,?)').bind(now(), actor, role, action, artistId, JSON.stringify(detail).slice(0, 4000)).run();
}
/* Eligible: the artist's own published, available work with a price. (A test account's works are never offered.) */
async function eligible(env, artistId, published) {
  if (T.isTest(env, artistId)) return [];
  const p = (published || []).find(x => x.artist_id === artistId); if (!p) return [];
  const shown = new Set(p.works.map(w => w.id));
  return (await all(env, `SELECT id, title, price_eur, h_cm, w_cm, availability FROM artworks WHERE artist_id = ? AND archived = 0 ORDER BY ord, created_at`, artistId))
    .filter(w => shown.has(w.id) && w.availability === 'available' && Number(w.price_eur) > 0);
}
export async function artistView(env, artist, published) {
  if (!(await installed(env))) return { installed: false };
  const works = await eligible(env, artist.id, published);
  const perm = new Map((await all(env, 'SELECT artwork_id, status, decided_at FROM rental_permissions WHERE artist_id = ?', artist.id)).map(r => [r.artwork_id, r]));
  const requests = await commercialInstalled(env) ? await all(env, `SELECT s.id, s.artwork_title, s.price_cents, s.monthly_cents, s.artist_monthly_cents, l.business, l.location
    FROM commercial_selections s JOIN commercial_leads l ON l.id = s.lead_id WHERE s.artist_id = ? AND s.arrangement = 'rental' AND s.status = 'artist_asked' ORDER BY s.created_at`, artist.id) : [];
  return { installed: true, terms: TERMS, works: works.map(w => { const r = rental(Math.round(Number(w.price_eur) * 100)), p = perm.get(w.id);
    return { id: w.id, title: w.title, price_eur: w.price_eur, artist_monthly_cents: r.artist_monthly_cents, approved: !!p && p.status === 'approved', decided_at: p ? p.decided_at : null }; }),
    requests };
}
/* Save: { approve: [artwork ids], withdraw: [artwork ids] }. Only the artist's own eligible works can be approved; any own
   work can be withdrawn. One write per changed work; nothing else changes. */
export async function save(env, artist, body, published) {
  if (!(await installed(env))) throw new Bad('Business rental isn’t available yet', 503);
  T.refuse(env, artist.id, 'its works are never offered for rental.');
  const ok = new Set((await eligible(env, artist.id, published)).map(w => w.id));
  const own = new Set((await all(env, 'SELECT id FROM artworks WHERE artist_id = ?', artist.id)).map(r => r.id));
  const ap = Array.isArray(body && body.approve) ? [...new Set(body.approve)] : [], wd = Array.isArray(body && body.withdraw) ? [...new Set(body.withdraw)] : [];
  if (!ap.length && !wd.length) throw new Bad('Choose works to approve or withdraw');
  if (ap.some(id => !ok.has(id))) throw new Bad('Only your own published, available works with a price can be offered for rental');
  if (wd.some(id => !own.has(id)) || ap.some(id => wd.includes(id))) throw new Bad('Refused');
  const at = now(), up = (id, st) => env.DB.prepare(`INSERT INTO rental_permissions (artwork_id, artist_id, status, terms_version, decided_by, decided_at, updated_at) VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(artwork_id) DO UPDATE SET status = excluded.status, terms_version = excluded.terms_version, decided_by = excluded.decided_by, decided_at = excluded.decided_at, updated_at = excluded.updated_at
    WHERE rental_permissions.status <> excluded.status`).bind(id, artist.id, st, TERMS, artist.email, at, at);
  await env.DB.batch([...ap.map(id => up(id, 'approved')), ...wd.map(id => up(id, 'withdrawn'))]);
  await audit(env, artist.email, 'artist', 'rental_permission', artist.id, { terms: TERMS, approved: ap, withdrawn: wd });
  return artistView(env, artist, published);
}
/* One tap on a placement PlotArt asked about: approve or decline. Recorded as the artist's own Studio decision. */
export async function answer(env, artist, sid, decision, published) {
  if (!(await commercialInstalled(env))) throw new Bad('Not available', 503);
  if (!['approve', 'decline'].includes(decision)) throw new Bad('Refused');
  const s = await one(env, "SELECT * FROM commercial_selections WHERE id = ? AND artist_id = ? AND arrangement = 'rental'", String(sid || ''), artist.id);
  if (!s) throw new Bad('That request wasn’t found', 404);
  if (s.status !== 'artist_asked') throw new Bad('This request has already been answered', 409);
  const at = now(), status = decision === 'approve' ? 'artist_approved' : 'artist_declined', evidence = `Artist in PlotArt Studio, ${at.slice(0, 16).replace('T', ' ')} UTC`;
  const r = await env.DB.prepare("UPDATE commercial_selections SET status = ?, artist_decision_at = ?, artist_decision_evidence = ?, updated_at = ? WHERE id = ? AND status = 'artist_asked'")
    .bind(status, at, evidence, at, s.id).run();
  if (!r.meta || r.meta.changes !== 1) throw new Bad('This request has already been answered', 409);
  await env.DB.prepare('INSERT INTO commercial_events (id, lead_id, at, kind, summary, actor) VALUES (?,?,?,?,?,?)')
    .bind(rid('ce'), s.lead_id, at, 'artist_approval', `${s.artwork_title}: ${decision === 'approve' ? 'approved' : 'declined'} by the artist in Studio`.slice(0, 300), artist.email).run();
  await audit(env, artist.email, 'artist', 'rental_placement_' + decision, artist.id, { selection: s.id, artwork: s.artwork_id });
  return artistView(env, artist, published);
}
/* For Commercial Studio's catalogue: which works carry the artist's standing rental permission. */
export async function approvedSet(env) {
  if (!(await installed(env))) return new Set();
  return new Set((await all(env, "SELECT artwork_id FROM rental_permissions WHERE status = 'approved'")).map(r => r.artwork_id));
}
