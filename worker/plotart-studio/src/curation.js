/* PlotArt Studio · Unified gallery curation (founder approval for development, 26 Nov 2026; migration 0029).
   One manually curated arrangement per gallery (Contemporary, Spaces, Being, Everyday), replacing the three separate controls
   (Gallery Showcase, Artists in Focus, Gallery order) in the founder's Studio:
     - positions 1-3 are the opening row (stored in gallery_showcase, migration 0028: an artwork is always chosen);
     - positions 4 onwards are everyone else (stored in gallery_curation, migration 0029: the artwork is optional;
       none chosen = the artist's first eligible published artwork).
   Each artist appears once per gallery. Draft and published are separate stages: saving writes the draft rows of BOTH
   tables in one database batch, Publish copies both drafts to published in one batch, so a move between the opening row
   and the rest is never half-saved. Routine artist publications only READ the published stage.
   Rules (founder decisions 26 Nov 2026):
     - opening row: an ineligible choice leaves the place empty on the public page, with a prominent notice (no
       substitution), exactly as the Gallery Showcase;
     - positions 4+: the artist keeps their place; a sold or withdrawn choice shows the artist's first eligible
       alternative instead, with a notice; with no eligible work, the card is shown without an artwork image;
       (1 Dec 2026: for an artist with no available work, a display-only work, sold or not for sale, may be chosen and is
       the automatic choice; an artist with no published photograph is listed by name only, never an empty tile)
     - a newly published member who is not in the arrangement is added at the end (never in the opening row, never
       displacing anyone), with a notice;
     - an internal test account never appears; Spaces and Being are published only while open; Everyday is always open.
   Automatic defaults (founder operating model, 29 Nov 2026): a gallery that has never been arranged (no saved rows) starts
   from a default arrangement: its first three members with an available work make the opening row, each with their first
   available work, and everyone else follows. An opening place saved without an artwork takes the artist's first available
   work. The founder can override any of it at any time; nothing is ever required before Publish.
   Historical data (homepage_features, gallery_features, gallery_positions, gallery_order) is kept and never written here. */
import { Bad, now } from './lib.js';
import * as G from './galleries.js';
import * as SC from './showcase.js';
import * as T from './test-artists.js';

const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
const OPEN = 3;
/* Display-only works (founder, 1 Dec 2026): an artwork approved and published for public display but not for sale (sold,
   or not for sale). Two cases, kept apart (founder, 22:37):
   - DELIBERATE curation: the founder chooses a display-only work on purpose (recorded in gallery_display_choices,
     migration 0037). It stands in any place, the opening row included, whether or not the artist has available work.
   - AUTOMATIC selection: available work first. A display-only work represents an artist automatically only in places 4
     onwards and only when they have NO available work. A choice made while the work was available that later sells is
     not deliberate: it falls back as before (opening row: the place is held and named; places 4+: first available work).
   Availability, price and purchase rules never change here; gallery cards show no price or availability. Reserved works
   (a sale in progress) are never used. */
const DISPLAY = new Set(['sold', 'not_for_sale']);
const hasAvail = m => m.works.some(w => w.eligible);
const usable = (m, w) => !!w && (w.eligible || (w.display && !hasAvail(m)));
const firstOf = m => m.works.find(w => w.eligible) || m.works.find(w => w.display) || null;
const dkey = (a, w) => `${a}:${w}`;
// deliberate display-only choices for a gallery and stage (empty until migration 0037 has run)
async function chosenForDisplay(env, g, stage) {
  try { return new Set((await all(env, 'SELECT artist_id, artwork_id FROM gallery_display_choices WHERE gallery_id = ? AND stage = ?', g, stage)).map(r => dkey(r.artist_id, r.artwork_id))); }
  catch { return new Set(); }
}
async function displayInstalled(env) { try { await env.DB.prepare('SELECT 1 FROM gallery_display_choices LIMIT 1').all(); return true; } catch { return false; } }
// a deliberate display-only choice that can be shown now: still published in this gallery, with a photograph, not for sale
const deliberate = (dc, m, w) => !!(w && w.display && dc.has(dkey(m.artist_id, w.artwork_id)));
const dispNote = w => w && !w.eligible && w.display ? ` (${w.availability === 'sold' ? 'sold' : 'not for sale'}: shown for display, never offered for sale)` : '';
async function audit(env, actor, action, detail) {
  await env.DB.prepare('INSERT INTO audit (at, actor, role, action, artist_id, detail) VALUES (?,?,?,?,?,?)')
    .bind(now(), actor, 'founder', action, null, JSON.stringify(detail).slice(0, 4000)).run();
}
export async function installed(env) {
  try { await env.DB.prepare('SELECT 1 FROM gallery_curation LIMIT 1').all(); return await SC.installed(env); } catch { return false; }
}
async function need(env) { if (!(await installed(env))) throw new Bad('Gallery curation isn’t installed yet (migration 0029)', 503); }
const gallery = g => { if (!G.GALLERIES.includes(g)) throw new Bad('Unknown gallery'); return g; };

/* The gallery's members who can appear (published, live members, never a test account), each with their works in that
   gallery and which of them are eligible as a representative artwork (published, shown, available, main photograph). */
async function members(env, g, published) {
  const c = (await G.contents(env, published))[g];
  const inGallery = new Set(c.works.map(w => `${w.artist_id}:${w.artwork_id}`));
  const out = new Map();
  for (const m of c.artists) {
    if (T.isTest(env, m.artist_id)) continue;
    const p = published.find(x => x.artist_id === m.artist_id);
    if (!p) continue;
    const works = p.works.filter(w => inGallery.has(`${p.artist_id}:${w.id}`))
      .map(w => ({ artwork_id: w.id, title: w.title, year: w.year, image: w.image, availability: w.availability, eligible: w.availability === 'available' && !!w.image,
        display: DISPLAY.has(w.availability) && !!w.image }));
    out.set(p.artist_id, { artist_id: p.artist_id, slug: p.slug, display_name: p.display_name, practice: p.practice, works });
  }
  return out;
}

async function stored(env, g, stage) {
  const open = await all(env, 'SELECT position, artist_id, artwork_id FROM gallery_showcase WHERE gallery_id = ? AND stage = ? ORDER BY position', g, stage);
  const rest = await all(env, 'SELECT position, artist_id, artwork_id FROM gallery_curation WHERE gallery_id = ? AND stage = ? ORDER BY position', g, stage);
  const dc = await chosenForDisplay(env, g, stage);
  return [...open.map(r => ({ ...r, opening: true })), ...rest.map(r => ({ ...r, opening: false }))]
    .map(r => r.artwork_id && dc.has(dkey(r.artist_id, r.artwork_id)) ? { ...r, display_choice: true } : r);
}

/* One stored row explained for the founder: what the public page shows for it, and why. */
async function explain(env, g, r, mem, published) {
  const m = mem.get(r.artist_id);
  const named = m ? m.display_name : ((await one(env, 'SELECT display_name FROM artists WHERE id = ?', r.artist_id)) || {}).display_name || '';
  const base = { position: r.position, opening: r.opening, artist_id: r.artist_id, artwork_id: r.artwork_id || null, display_name: named,
    ...(r.display_choice ? { display_choice: true } : {}) };
  const chosenOnPurpose = w => !!(r.display_choice && w && w.display);
  const chosen = m && r.artwork_id ? m.works.find(w => w.artwork_id === r.artwork_id) : null;
  const chosenTitle = chosen ? chosen.title : r.artwork_id ? ((await one(env, 'SELECT title FROM artworks WHERE id = ?', r.artwork_id)) || {}).title || 'Untitled' : null;
  if (r.opening) {
    const ok = !!(chosen && (chosen.eligible || chosenOnPurpose(chosen)));
    return { ...base, title: chosenTitle, shown: ok ? chosen : null, notice: ok ? null : await SC.reason(env, g, r, published) };
  }
  if (!m) return { ...base, title: chosenTitle, shown: null, hidden: true, notice: T.isTest(env, r.artist_id) ? 'an internal test account is never shown' : 'not shown: the artist’s gallery is not published in this gallery' };
  if (chosenOnPurpose(chosen) || usable(m, chosen)) return { ...base, title: chosen.title, shown: chosen, notice: null };
  const first = firstOf(m);
  const why = r.artwork_id ? `“${chosenTitle}” is ${chosen ? String(chosen.availability).replace(/_/g, ' ') : 'withdrawn or not published'}` : null;
  return { ...base, title: chosenTitle, shown: first, automatic: !r.artwork_id,
    notice: why ? (first ? `${why}: showing “${first.title}”${dispNote(first)} instead until you choose again` : `${why} and no other published artwork has a photograph: listed by name only (no empty tile)`)
      : !first ? 'no published artwork with a photograph: listed by name only (no empty tile)'
      : null };
}

/* The arrangement for one stage as the page would show it: stored rows explained, then members not yet placed (added at
   the end, never in the opening row). */
/* The default arrangement of a gallery that has never been arranged: gallery order where one is saved, then the rest of
   the members in published order; the first three with an available work open the gallery with it. */
async function defaults(env, g, mem) {
  const ord = (await all(env, 'SELECT artist_id FROM gallery_order WHERE gallery_id = ? ORDER BY position', g)).map(r => r.artist_id).filter(id => mem.has(id));
  const ids = [...ord, ...[...mem.keys()].filter(id => !ord.includes(id))], rows = [];
  const opening = ids.filter(id => mem.get(id).works.some(w => w.eligible)).slice(0, OPEN);
  opening.forEach((id, i) => rows.push({ position: i + 1, artist_id: id, artwork_id: mem.get(id).works.find(w => w.eligible).artwork_id, opening: true }));
  ids.filter(id => !opening.includes(id)).forEach((id, i) => rows.push({ position: OPEN + 1 + i, artist_id: id, artwork_id: null, opening: false }));
  return rows;
}
async function stageRows(env, g, stage, mem) {
  const rows = await stored(env, g, stage);
  return rows.length || stage !== 'draft' ? { rows, auto: false } : { rows: await defaults(env, g, mem), auto: true };
}
async function arrangement(env, g, stage, mem, published) {
  const { rows, auto } = await stageRows(env, g, stage, mem), out = [];
  for (const r of rows) out.push({ ...(await explain(env, g, r, mem, published)), ...(auto ? { automatic_arrangement: true } : {}) });
  const placed = new Set(rows.map(r => r.artist_id));
  let next = Math.max(OPEN, ...rows.map(r => r.position)) + 1;
  for (const m of mem.values()) if (!placed.has(m.artist_id))
    out.push({ ...(await explain(env, g, { position: next++, artist_id: m.artist_id, artwork_id: null, opening: false }, mem, published)), new: true,
      notice: 'newly published: added at the end until you place them' });
  return out;
}

/* Publication status (founder requirement 29 Nov 2026): Live only when the website's own report (sent by the publisher
   after every run, from the pages on main, which are verified live before main moves) shows exactly the founder's
   published arrangement; Publication failed when the latest report after Publish says the release was refused; otherwise
   Publishing. The Studio never calls a gallery live because its database changed. */
export const MAX_RETRIES = 3;
const arrKey = (op, rest) => JSON.stringify({ op: op.map(x => [x[0], x[1] || null]), rest: rest.map(x => [x[0], x[1] || null]) });
export async function publication(env, published) {
  const audits = async (action, n) => (await all(env, 'SELECT at, detail FROM audit WHERE action = ? ORDER BY at DESC LIMIT ?', action, n))
    .map(r => { try { return { at: r.at, ...JSON.parse(r.detail) }; } catch { return { at: r.at }; } });
  const report = (await audits('gallery_publication_report', 1))[0] || null;
  const pubs = await audits('gallery_curation_published', 50);
  const retries = (await audits('gallery_publish_requested', 50)).filter(x => x.reason === 'automatic retry');
  const alerts = await audits('gallery_publication_alerted', 50);
  const pipe = await pipeline(env, published), out = {};
  for (const g of G.GALLERIES) {
    const p = (pipe.galleries || []).find(x => x.gallery === g);
    const last = pubs.find(x => x.gallery === g) || null;
    // bounded retries (founder requirement 29 Nov 2026): counted per published arrangement; a new Publish starts afresh
    const n = retries.filter(x => !last || x.at > last.at).length, alerted = alerts.some(x => x.gallery === g && (!last || x.at > last.at));
    if (!p || p.status !== 'open') { out[g] = { state: 'not_public', since: null, checked_at: report && report.at }; continue; }
    // An open gallery with nothing to publish yet (Everyday before its first published artist, 15 Dec 2026): its public page
    // shows the growing-gallery message. Nothing is "Publishing", nothing is retried and no reminder or task is raised.
    if (!p.opening.length && !p.rest.length && !p.held.length) { out[g] = { state: 'empty', since: null, checked_at: report && report.at }; continue; }
    const want = arrKey(p.opening.map(o => [o.artist, o.work]), p.rest.map(r => [r.artist, r.work]));
    const live = report && report.live && report.live[g];
    const got = live ? arrKey(live.opening, live.rest.slice(0, p.rest.length)) : null;
    if (got !== null && got === want) out[g] = { state: 'live', since: report.at, checked_at: report.at };
    else if (report && report.status === 'failed' && (!last || report.at >= last.at)) out[g] = { state: 'failed', since: last && last.at, checked_at: report.at, detail: report.detail || '', retries: n, retries_exhausted: n >= MAX_RETRIES, alerted };
    else out[g] = { state: 'publishing', since: last ? last.at : null, checked_at: report && report.at, retries: n, retries_exhausted: n >= MAX_RETRIES, alerted };
  }
  return out;
}

export async function view(env, published) {
  if (!(await installed(env))) return { installed: false };
  const s = await G.settings(env), out = [], pubState = await publication(env, published);
  for (const g of G.GALLERIES) {
    const mem = await members(env, g, published);
    const draft = await arrangement(env, g, 'draft', mem, published), pub = await arrangement(env, g, 'published', mem, published);
    const key = a => JSON.stringify(a.filter(x => !x.new).map(x => [x.artist_id, x.artwork_id, x.opening, !!x.display_choice]));
    out.push({ gallery_id: g, title: G.TITLES[g], status: s[g].status, draft, published: pub, unpublished_changes: key(draft) !== key(pub), publication: pubState[g],
      notices: s[g].status === 'open' ? pub.filter(x => x.notice && !x.hidden).map(x => ({ position: x.position, opening: x.opening, new: !!x.new, display_name: x.display_name, title: x.title, notice: x.notice })) : [],
      artists: [...mem.values()].sort((a, b) => a.display_name.localeCompare(b.display_name, 'en-IE')) });
  }
  return { installed: true, opening: OPEN, galleries: out };
}

/* Save the founder's arrangement as the draft: an ordered list of { artist_id, artwork_id | null }. The first three are
   the opening row and need an eligible artwork; the rest may leave the artwork to the default. Never publishes. */
export async function saveDraft(env, founder, g, body, published) {
  await need(env); gallery(g);
  if (g === 'everyday' && !(await G.everydayInstalled(env))) throw new Bad('Everyday becomes available once its gallery records are installed (migration 0041)', 503);
  const list = body && Array.isArray(body.items) ? body.items : null;
  if (!list || list.length > 2000) throw new Bad('Send the arrangement as a list of artists');
  const mem = await members(env, g, published), elig = await SC.eligible(env, g, published), seen = new Set();
  // a choice already on record for that artist (now sold or withdrawn) may be kept as it is: the page shows their first
  // available work meanwhile, and the founder chooses again when she wishes
  const kept = new Set((await all(env, 'SELECT artist_id, artwork_id FROM gallery_curation WHERE gallery_id = ? AND artwork_id IS NOT NULL', g)).map(r => `${r.artist_id}:${r.artwork_id}`));
  const canRecord = await displayInstalled(env), onPurpose = new Set();
  const items = list.map((it, i) => {
    const artist = String(it && it.artist_id || ''), work = it && it.artwork_id ? String(it.artwork_id) : null;
    if (!/^a[0-9a-z]+$/.test(artist) || (work && !/^w[0-9a-z]+$/.test(work))) throw new Bad('Each place needs an artist (and, optionally, one of their artworks)');
    if (seen.has(artist)) throw new Bad('Each artist can appear only once in a gallery');
    seen.add(artist);
    T.refuse(env, artist, 'it never appears in a gallery.');
    const m = mem.get(artist);
    if (!m) throw new Bad(`An artist in position ${i + 1} isn’t a published member of ${G.TITLES[g]}`, 409);
    // a deliberate display-only choice (founder curation): the founder picked a sold or not-for-sale work on purpose
    const w = work ? m.works.find(x => x.artwork_id === work) : null;
    if (it && it.display === true && work) {
      if (!w || !w.display) throw new Bad(`The artwork chosen for ${m.display_name} isn’t published for display with a photograph in ${G.TITLES[g]}: choose another`, 409);
      if (!w.eligible) {
        if (!canRecord) throw new Bad('Display-only choices need the Studio update that records them (migration 0037): choose an available artwork for now', 503);
        onPurpose.add(artist);
        return { position: i + 1, artist_id: artist, artwork_id: work };
      }
    }
    if (i < OPEN) {
      if (!work) { const f = m.works.find(x => x.eligible); if (f) return { position: i + 1, artist_id: artist, artwork_id: f.artwork_id }; }
      const e = work && elig.get(work);
      if (!e || e.artist_id !== artist) throw new Bad(`Position ${i + 1} is in the opening row: choose an available artwork by ${m.display_name}, or choose a sold or not-for-sale work for display`, 409);
    } else if (work) {
      if (!usable(m, w) && !kept.has(`${artist}:${work}`)) throw new Bad(hasAvail(m) || !w || !w.display
        ? `The artwork chosen for ${m.display_name} isn’t available in ${G.TITLES[g]}: choose another, or leave it to their first available work`
        : `The artwork chosen for ${m.display_name} isn’t published with a photograph in ${G.TITLES[g]}: choose another, or leave it to Automatic`, 409);
    }
    return { position: i + 1, artist_id: artist, artwork_id: work };
  });
  const at = now();
  // one batch: both drafts are replaced together (a move between the opening row and the rest is never half-saved)
  await env.DB.batch([
    env.DB.prepare("DELETE FROM gallery_curation WHERE gallery_id = ? AND stage = 'draft'").bind(g),
    env.DB.prepare("DELETE FROM gallery_showcase WHERE gallery_id = ? AND stage = 'draft'").bind(g),
    ...items.filter(x => x.position <= OPEN).map(x => env.DB.prepare(`INSERT INTO gallery_showcase (gallery_id, stage, position, artist_id, artwork_id, updated_at, updated_by)
      VALUES (?, 'draft', ?, ?, ?, ?, ?)`).bind(g, x.position, x.artist_id, x.artwork_id, at, founder)),
    ...items.filter(x => x.position > OPEN).map(x => env.DB.prepare(`INSERT INTO gallery_curation (gallery_id, stage, position, artist_id, artwork_id, updated_at, updated_by)
      VALUES (?, 'draft', ?, ?, ?, ?, ?)`).bind(g, x.position, x.artist_id, x.artwork_id, at, founder)),
    ...(canRecord ? [env.DB.prepare("DELETE FROM gallery_display_choices WHERE gallery_id = ? AND stage = 'draft'").bind(g),
      ...items.filter(x => onPurpose.has(x.artist_id)).map(x => env.DB.prepare(`INSERT INTO gallery_display_choices (gallery_id, stage, artist_id, artwork_id, chosen_at, chosen_by)
        VALUES (?, 'draft', ?, ?, ?, ?)`).bind(g, x.artist_id, x.artwork_id, at, founder))] : [])]);
  await audit(env, founder, 'gallery_curation_draft_saved', { gallery: g, items: items.map(x => [x.position, x.artist_id, x.artwork_id]),
    ...(onPurpose.size ? { display_choices: items.filter(x => onPurpose.has(x.artist_id)).map(x => [x.position, x.artwork_id]) } : {}) });
  return view(env, published);
}

/* Publish: only an open gallery; every opening-row choice must be eligible now (positions 4+ never block: their default
   applies). Both published stages are replaced from the drafts in one batch; the caller then starts publishing. */
export async function publish(env, founder, g, published) {
  await need(env); gallery(g);
  if (g === 'everyday' && !(await G.everydayInstalled(env))) throw new Bad('Everyday becomes available once its gallery records are installed (migration 0041)', 503);
  const st = (await G.settings(env))[g].status;
  if (st !== 'open') throw new Bad(`${G.TITLES[g]} is ${st.replace('_', ' ')}: its arrangement can be prepared, but it is published only once the gallery is open`, 409);
  const elig = await SC.eligible(env, g, published);
  const pm = await members(env, g, published), ddc = await chosenForDisplay(env, g, 'draft');
  let open = await all(env, "SELECT position, artist_id, artwork_id FROM gallery_showcase WHERE gallery_id = ? AND stage = 'draft' ORDER BY position", g);
  if (!open.length && !(await all(env, "SELECT 1 FROM gallery_curation WHERE gallery_id = ? AND stage = 'draft' LIMIT 1", g)).length) {
    // never arranged: the default arrangement is saved as the draft first (29 Nov 2026), so Publish needs no other step
    const mem = await members(env, g, published), d = await defaults(env, g, mem);
    if (!d.some(r => r.opening)) throw new Bad(`${G.TITLES[g]} has no member with an available, published artwork yet`, 409);
    await saveDraft(env, founder, g, { items: d.map(r => ({ artist_id: r.artist_id, artwork_id: r.artwork_id })) }, published);
    open = await all(env, "SELECT position, artist_id, artwork_id FROM gallery_showcase WHERE gallery_id = ? AND stage = 'draft' ORDER BY position", g);
  }
  if (!open.length) throw new Bad('Choose at least one artist for the opening row and save', 409);
  const bad = open.filter(d => { const e = elig.get(d.artwork_id), m = pm.get(d.artist_id);
    if (m && deliberate(ddc, m, m.works.find(w => w.artwork_id === d.artwork_id))) return false;   // a deliberate display choice
    return !e || e.artist_id !== d.artist_id || T.isTest(env, d.artist_id); });
  if (bad.length) throw new Bad(`Not published: opening position${bad.length > 1 ? 's' : ''} ${bad.map(b => b.position).join(' and ')} ${bad.length > 1 ? 'are' : 'is'} no longer eligible. Choose again and save.`, 409);
  const at = now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM gallery_curation WHERE gallery_id = ? AND stage = 'published'").bind(g),
    env.DB.prepare("DELETE FROM gallery_showcase WHERE gallery_id = ? AND stage = 'published'").bind(g),
    env.DB.prepare(`INSERT INTO gallery_showcase (gallery_id, stage, position, artist_id, artwork_id, updated_at, updated_by)
      SELECT gallery_id, 'published', position, artist_id, artwork_id, ?, ? FROM gallery_showcase WHERE gallery_id = ? AND stage = 'draft'`).bind(at, founder, g),
    env.DB.prepare(`INSERT INTO gallery_curation (gallery_id, stage, position, artist_id, artwork_id, updated_at, updated_by)
      SELECT gallery_id, 'published', position, artist_id, artwork_id, ?, ? FROM gallery_curation WHERE gallery_id = ? AND stage = 'draft'`).bind(at, founder, g),
    ...((await displayInstalled(env)) ? [env.DB.prepare("DELETE FROM gallery_display_choices WHERE gallery_id = ? AND stage = 'published'").bind(g),
      env.DB.prepare(`INSERT INTO gallery_display_choices (gallery_id, stage, artist_id, artwork_id, chosen_at, chosen_by)
        SELECT gallery_id, 'published', artist_id, artwork_id, chosen_at, chosen_by FROM gallery_display_choices WHERE gallery_id = ? AND stage = 'draft'`).bind(g)] : [])]);
  await audit(env, founder, 'gallery_curation_published', { gallery: g, opening: open.map(d => [d.position, d.artwork_id]) });
  return view(env, published);
}

/* One coordinated process (founder decision 29 Nov 2026): opening Spaces or Being in the Studio is what opens it on the
   website. The public page appears once the gallery is open AND has a published arrangement naming at least one artist
   (the publisher reconciles the website with this record on every run). So opening needs at least one member with an
   available published work, and a gallery that was never published gets its default arrangement published as it opens. */
export async function readyToOpen(env, g, published) {
  if (!(await installed(env)) || g === 'contemporary') return;
  const mem = await members(env, g, published);
  if (![...mem.values()].some(m => m.works.some(w => w.eligible)))
    throw new Bad(`${G.TITLES[g]} has no member with an available, published artwork yet: add an artist first`, 409);
}
export async function publishIfNever(env, founder, g, published) {
  if (!(await installed(env)) || g === 'contemporary') return null;
  const any = (await all(env, "SELECT 1 FROM gallery_showcase WHERE gallery_id = ? AND stage = 'published' LIMIT 1", g)).length
    || (await all(env, "SELECT 1 FROM gallery_curation WHERE gallery_id = ? AND stage = 'published' LIMIT 1", g)).length;
  if (any) return null;
  return publish(env, founder, g, published);
}

/* What the publishing pipeline receives, for each OPEN gallery: the opening row (eligible published positions only: an
   ineligible place is absent, never filled) and the rest in order, each with the founder's chosen artwork when it is
   eligible, else null (the page then shows the artist's first eligible work). Gallery addresses and artwork ids only.
   Published members not named here are appended by the page at the end. */
export async function pipeline(env, published) {
  if (!(await installed(env))) return { installed: false };
  const s = await G.settings(env), out = [];
  for (const g of G.GALLERIES) {
    if (s[g].status !== 'open') { out.push({ gallery: g, status: s[g].status, opening: [], rest: [], held: [] }); continue; }
    const mem = await members(env, g, published), elig = await SC.eligible(env, g, published);
    const rows = await stored(env, g, 'published'), dc = await chosenForDisplay(env, g, 'published');
    const onPurpose = r => { const m = mem.get(r.artist_id); return !!(m && r.artwork_id && deliberate(dc, m, m.works.find(x => x.artwork_id === r.artwork_id))); };
    // "display": true marks a deliberate display-only choice, so the website shows it rather than its automatic fallback
    const opening = rows.filter(r => r.opening).filter(r => { const e = elig.get(r.artwork_id); return (e && e.artist_id === r.artist_id && mem.has(r.artist_id)) || onPurpose(r); })
      .map(r => ({ position: r.position, artist: mem.get(r.artist_id).slug, work: r.artwork_id, ...(onPurpose(r) && !elig.get(r.artwork_id) ? { display: true } : {}) }));
    const rest = rows.filter(r => !r.opening && mem.has(r.artist_id)).map(r => {
      const m = mem.get(r.artist_id);
      if (onPurpose(r) && !m.works.find(x => x.artwork_id === r.artwork_id).eligible) return { artist: m.slug, work: r.artwork_id, display: true };
      const w = r.artwork_id && m.works.find(x => x.artwork_id === r.artwork_id && usable(m, x));
      // Spaces and Being: the page is told the work itself (chosen, else the first available IN THIS GALLERY), so an
      // excluded work is never chosen by the page's own fallback. Contemporary keeps null = automatic, as before.
      const auto = g === 'contemporary' ? null : (firstOf(m) || {}).artwork_id || null;
      return { artist: m.slug, work: w ? w.artwork_id : auto };
    });
    // artists who hold an opening place whose work is not eligible now: their place stays empty and they are not
    // appended below either (the founder decides; nothing moves automatically)
    const held = rows.filter(r => r.opening && mem.has(r.artist_id) && !opening.some(o => o.position === r.position)).map(r => mem.get(r.artist_id).slug);
    out.push({ gallery: g, status: s[g].status, opening, rest, held });
  }
  return { installed: true, galleries: out };
}
