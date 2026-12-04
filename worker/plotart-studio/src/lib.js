/* PlotArt Studio · shared rules (Phase 2, 29 Oct 2026).
   The validation mirrors atlas-tools/plotart_gallery.py (Phase 1) so an export the Studio accepts is one the
   publishing pipeline accepts; test/prove-studio.mjs runs every export through the Python ingest to prove it. */

// The licence label Studio recorded from 29 Oct 2026 until the Founding Artist Agreement (PA-FAA-2026-11, which includes
// PA-GPIL-2026-11). Kept for existing records only; acceptance of current texts is in agreement_acceptances (agreement.js).
export const LICENCE_VERSION = 'PA-GPIL-2026-10-29';
export const MAX_BYTES = 30 * 1024 * 1024;
export const MAX_PREVIEW_BYTES = 4 * 1024 * 1024;
export const MIN_LONG_EDGE = 2000, GOOD_LONG_EDGE = 3000, MAX_SIDE = 12000, MAX_PIXELS = 60_000_000, MAX_VIEWS = 3;
export const AVAILABILITY = ['available', 'reserved', 'sold', 'not_for_sale'];
export const AI = ['none', 'assisted', 'generated'];
export const MEDIA = ['painting', 'drawing', 'works_on_paper', 'printmaking', 'photography', 'sculpture',
  'ceramics_craft', 'textiles', 'mixed_media', 'digital_new_media', 'other'];
export const COUNTIES = ['Antrim', 'Armagh', 'Carlow', 'Cavan', 'Clare', 'Cork', 'Derry', 'Donegal', 'Down', 'Dublin',
  'Fermanagh', 'Galway', 'Kerry', 'Kildare', 'Kilkenny', 'Laois', 'Leitrim', 'Limerick', 'Longford', 'Louth', 'Mayo',
  'Meath', 'Monaghan', 'Offaly', 'Roscommon', 'Sligo', 'Tipperary', 'Tyrone', 'Waterford', 'Westmeath', 'Wexford', 'Wicklow'];
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+){0,6}$/;

export const now = () => new Date().toISOString();
export const rid = (p = '', n = 10) => p + [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');

export class Bad extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

/* ---- the same privacy hint as plotart_gallery.py ---- */
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]/;
const EIRCODE = /\b[ACDEFHKNPRTVWXY]\d[0-9W]\s?[0-9ACDEFHKNPRTVWXY]{4}\b/;
const DIGITRUN = /\+?\d[\d \-().]{6,}\d/g;
export function privateHint(s) {
  return EMAIL.test(s) || EIRCODE.test(s) || /\beircode\b/i.test(s) ||
    [...s.matchAll(DIGITRUN)].some(m => [...m[0]].filter(c => c >= '0' && c <= '9').length >= 9);
}
export function text(v, lo, hi, what, { optional = false } = {}) {
  if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) {
    if (optional) return null;
    throw new Bad(`${what} is needed`);
  }
  if (typeof v !== 'string') throw new Bad(`${what} must be text`);
  const t = v.trim();
  if (t.length < lo || t.length > hi) throw new Bad(`${what} must be ${lo}–${hi} characters (now ${t.length})`);
  if (/[<>]/.test(t)) throw new Bad(`${what} can't contain < or >`);
  if (privateHint(t)) throw new Bad(`${what} looks as if it contains an email address, phone number or Eircode. Contact details are never published; buyers reach you through PlotArt.`);
  return t;
}
export const num = (v, lo, hi, what, { optional = false, int = false } = {}) => {
  if (v === null || v === undefined || v === '') { if (optional) return null; throw new Bad(`${what} is needed`); }
  const n = Number(v);
  if (!Number.isFinite(n) || n < lo || n > hi || (int && !Number.isInteger(n))) throw new Bad(`${what} must be ${int ? 'a whole number ' : ''}between ${lo} and ${hi}`);
  return n;
};
export function slugify(s, taken = new Set()) {
  let base = String(s || 'untitled').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').split('-').slice(0, 6).join('-') || 'untitled';
  if (base === 'index') base = 'index-work';
  let s2 = base, i = 2;
  while (taken.has(s2)) { s2 = `${base.split('-').slice(0, 5).join('-')}-${i++}`; }
  return s2;
}

/* ---- image headers: format by content, pixel size without decoding ---- */
export function sniff(u8) {
  if (u8[0] === 0xFF && u8[1] === 0xD8 && u8[2] === 0xFF) return 'jpeg';
  if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47) return 'png';
  if (String.fromCharCode(...u8.slice(0, 4)) === 'RIFF' && String.fromCharCode(...u8.slice(8, 12)) === 'WEBP') return 'webp';
  return null;
}
export function dimensions(u8, fmt) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (fmt === 'png') return u8.length > 24 ? { w: dv.getUint32(16), h: dv.getUint32(20) } : null;
  if (fmt === 'webp') {
    const chunk = String.fromCharCode(...u8.slice(12, 16));
    if (chunk === 'VP8X') return { w: 1 + (u8[24] | u8[25] << 8 | u8[26] << 16), h: 1 + (u8[27] | u8[28] << 8 | u8[29] << 16) };
    if (chunk === 'VP8 ') return { w: dv.getUint16(26, true) & 0x3FFF, h: dv.getUint16(28, true) & 0x3FFF };
    if (chunk === 'VP8L') { const b = dv.getUint32(21, true); return { w: 1 + (b & 0x3FFF), h: 1 + ((b >> 14) & 0x3FFF) }; }
    return null;
  }
  if (fmt === 'jpeg') {
    // Phones store most portrait photographs as landscape pixels with an EXIF "rotate" tag; browsers and the publisher show
    // them upright, so the size recorded here is the upright one (18 Nov 2026: a portrait read "4032 × 3024 px").
    let i = 2, turned = false;
    while (i + 9 < u8.length) {
      if (u8[i] !== 0xFF) { i++; continue; }
      const m = u8[i + 1];
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      const len = dv.getUint16(i + 2);
      if (m === 0xE1 && !turned) turned = [5, 6, 7, 8].includes(exifOrientation(dv, i + 4, len - 2));
      if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) {
        const h = dv.getUint16(i + 5), w = dv.getUint16(i + 7);
        return turned ? { w: h, h: w } : { w, h };
      }
      i += 2 + len;
    }
    return null;
  }
  return null;
}
/* the EXIF Orientation tag (1–8) of a JPEG APP1 segment starting at `at`, or 0 when there is none */
function exifOrientation(dv, at, len) {
  try {
    if (len < 14 || dv.getUint32(at) !== 0x45786966 || dv.getUint16(at + 4) !== 0) return 0;   // "Exif\0\0"
    const t = at + 6, le = dv.getUint16(t) === 0x4949, u16 = o => dv.getUint16(o, le), u32 = o => dv.getUint32(o, le);
    const ifd = t + u32(t + 4), n = u16(ifd);
    for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (e + 12 > at + len) return 0; if (u16(e) === 0x0112) return u16(e + 8); }
  } catch { /* a damaged EXIF block: treat as upright */ }
  return 0;
}
/* Server-side checks (the browser runs the same rules first, for instant feedback). BLOCK = cannot be used. */
export function checkImage(u8, { portrait = false, minLong = MIN_LONG_EDGE } = {}) {
  const blocks = [], warns = [];
  const fmt = sniff(u8);
  if (!fmt) return { fmt, blocks: ['This isn’t a JPEG, PNG or WebP image (checked by its content, not its name).'], warns, dims: null };
  if (u8.length > MAX_BYTES) blocks.push(`The file is ${(u8.length / 1048576).toFixed(1)} MB; the limit is 30 MB.`);
  const d = dimensions(u8, fmt);
  if (!d || !d.w || !d.h) blocks.push('The image size couldn’t be read; the file may be damaged.');
  else {
    const long = Math.max(d.w, d.h);
    if (d.w * d.h > MAX_PIXELS || long > MAX_SIDE) blocks.push(`The image is ${d.w} × ${d.h} px; the limit is 60 megapixels and 12,000 px a side.`);
    const min = portrait ? 800 : minLong;
    if (long < min) blocks.push(`The photograph is ${long} px on its long edge; at least ${min.toLocaleString('en-IE')} px is needed. Upload the full-size original, not a screenshot or a copy from social media.`);
    else if (!portrait && long < Math.max(GOOD_LONG_EDGE, minLong)) warns.push(`${long} px on the long edge is acceptable; 3,000 px or more looks better on large screens.`);
    if (Math.max(d.w, d.h) / Math.min(d.w, d.h) > 4) warns.push('A very long format: check it reads well as a thumbnail.');
  }
  return { fmt, blocks, warns, dims: d };
}
export async function sha256(buf) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ---- snapshots, changes and tiers ---- */
const imgRef = i => i && ({ id: i.id, sha256: i.sha256, role: i.role, alt: i.alt || null, photographer: i.photographer || null,
  photo_credit: i.photographer === 'other_with_permission' ? (i.photo_credit || null) : null, width: i.width, height: i.height, format: i.format });
/* An EMPTY DRAFT (17 Nov 2026, Olivia Jones): an artwork record that "Add an artwork" created but nothing was ever saved
   to: no title, year, medium, materials, size, price, description, AI answer or photograph. It holds no content, so it is
   left out of the snapshot: it is never counted as a new artwork, never blocks a submission and is never published. A
   work that was ever published always has a main photograph (it can be replaced, never deleted), so a published work is
   never an empty draft. The record itself is kept; the artist can fill it in or discard it. */
export function isEmptyDraft(w, images) {
  return !w.title && w.year == null && !w.medium && !w.materials && w.h_cm == null && w.w_cm == null && w.d_cm == null &&
    w.price_eur == null && !w.price_on_request && !w.description && !w.ai_involvement && !w.ai_note &&
    !images.some(i => i.artwork_id === w.id && !i.deleted_at);
}
/* Exhibitions & Achievements (Phase C, 25 Nov 2026, after artist feedback): an optional section, separate from the
   biography, for an artist's professional record (solo and group exhibitions, awards, collections, residencies,
   commissions, publications ...). Plain text with three line forms, so artists can structure it without any markup:
     "## Solo exhibitions"   a subheading
     "- 2024 · Title, Gallery, Dublin"   a list item ("-", "•", "*" or "–" then a space)
     any other line          a paragraph of its own (blank lines are ignored)
   The same rule is in atlas-tools/plotart_gallery_pages.exhibition_blocks and in the Studio editor's live preview
   (ui/studio.js); test/prove-exhibitions.mjs requires all three to agree. */
export const EXHIBITIONS_MIN = 10, EXHIBITIONS_MAX = 6000, EXHIBITIONS_HEADING_MAX = 100;
export function exhibitionBlocks(textIn) {
  const out = [];
  for (const raw of String(textIn || '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    let m;
    if ((m = line.match(/^#{1,3}\s+(.+)$/))) out.push(['h', m[1].trim()]);
    else if ((m = line.match(/^[-\u2022*\u2013]\s+(.+)$/))) {
      const last = out[out.length - 1];
      if (last && last[0] === 'ul') last[1].push(m[1].trim()); else out.push(['ul', [m[1].trim()]]);
    } else out.push(['p', line]);
  }
  return out;
}
export function exhibitionsText(v, { optional = true } = {}) {
  const t = text(v, EXHIBITIONS_MIN, EXHIBITIONS_MAX, 'Exhibitions & Achievements', { optional });
  if (t === null) return null;
  for (const [k, x] of exhibitionBlocks(t))
    if (k === 'h' && x.length > EXHIBITIONS_HEADING_MAX) throw new Bad(`A heading in Exhibitions & Achievements is longer than ${EXHIBITIONS_HEADING_MAX} characters: “${x.slice(0, 40)}…”`);
  return t;
}

export function snapshot(artist, works, images) {
  const byWork = {};
  for (const i of images) if (i.artwork_id && !i.deleted_at) (byWork[i.artwork_id] ||= []).push(i);
  const portrait = artist.portrait_image_id ? images.find(i => i.id === artist.portrait_image_id && !i.deleted_at) : null;
  return {
    artist: {
      slug: artist.slug, display_name: artist.display_name, founding: !!artist.founding, practice: artist.practice || null,
      medium: artist.medium || null, county: artist.county || null, county_public: !!artist.county_public,
      statement: artist.statement || null, bio: artist.bio || null, website: artist.website || null, instagram: artist.instagram || null,
      portrait: imgRef(portrait),
      // Exhibitions & Achievements (Phase C, 25 Nov 2026): absent when empty, so every snapshot made before stays byte-for-byte the same.
      ...(artist.exhibitions ? { exhibitions: artist.exhibitions } : {}),
      // Open for Commissions (13 Nov 2026): the artist's own on/off choice. A snapshot made before it existed has no key: off.
      open_for_commissions: artist.open_for_commissions === 1 || artist.open_for_commissions === true,
      // Opportunities shown publicly (migration 0015, 16 Nov 2026): only the kinds of opportunity the artist chose to show,
      // in the fixed public order. Absent when there are none, so every snapshot made before stays byte-for-byte the same.
      ...(openTo(artist).length ? { open_to: openTo(artist) } : {}),
      // Where the artist is based (Phase C, migration 0025): the public view only (country, county, optional town, the
      // place line), present only when the artist chose to show it. Absent otherwise, so earlier snapshots stay the same.
      ...(artist.location ? { location: artist.location } : {}),
    },
    works: works.filter(w => !w.archived && !isEmptyDraft(w, images)).sort((a, b) => a.ord - b.ord).map(w => ({
      id: w.id, slug: w.slug, title: w.title || null, year: w.year ?? null, medium: w.medium || null, materials: w.materials || null,
      h_cm: w.h_cm ?? null, w_cm: w.w_cm ?? null, d_cm: w.d_cm ?? null, price_eur: w.price_eur ?? null,
      price_on_request: !!w.price_on_request, availability: w.availability, description: w.description || null,
      ai_involvement: w.ai_involvement || null, ai_note: w.ai_note || null,
      images: (byWork[w.id] || []).sort((a, b) => (a.role === 'main' ? -1 : 0) - (b.role === 'main' ? -1 : 0) || a.ord - b.ord).map(imgRef),
    })),
  };
}

const FULL_ARTIST = ['display_name', 'statement', 'bio', 'practice', 'medium', 'exhibitions'];
const LIGHT_ARTIST = ['county', 'county_public', 'website', 'instagram', 'location'];   // location: like the county
const LIGHT_WORK = ['title', 'year', 'medium', 'materials', 'h_cm', 'w_cm', 'd_cm', 'description', 'price_eur', 'price_on_request'];
const FULL_WORK = ['ai_involvement', 'ai_note'];
const LABEL = { display_name: 'name', bio: 'biography', exhibitions: 'Exhibitions & Achievements', h_cm: 'height', w_cm: 'width', d_cm: 'depth', price_eur: 'price', price_on_request: 'price on request',
  county_public: 'show county', location: 'where you’re based', open_for_commissions: 'open for commissions', ai_involvement: 'AI declaration', ai_note: 'AI disclosure' };
const lab = f => LABEL[f] || f.replace(/_/g, ' ');
const eq = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const imgSig = w => (w.images || []).map(i => `${i.role}:${i.sha256}`).join('|');
const imgMeta = w => (w.images || []).map(i => `${i.alt}|${i.photographer}|${i.photo_credit}`).join('||');

/* Every difference between the live snapshot and the working snapshot, each with its tier. */
export function changes(live, work) {
  if (!live) return [{ tier: 'full', what: 'First publication of your gallery' }];
  const out = [];
  for (const f of FULL_ARTIST) if (!eq(live.artist[f], work.artist[f])) out.push({ tier: 'full', what: `Profile: ${lab(f)}`, from: live.artist[f], to: work.artist[f] });
  for (const f of LIGHT_ARTIST) if (!eq(live.artist[f], work.artist[f])) out.push({ tier: 'light', what: `Profile: ${lab(f)}`, from: live.artist[f], to: work.artist[f] });
  if ((live.artist.portrait?.sha256 || null) !== (work.artist.portrait?.sha256 || null)) out.push({ tier: 'full', what: work.artist.portrait ? 'Portrait (new or replaced)' : 'Portrait removed' });
  const L = Object.fromEntries(live.works.map(w => [w.id, w]));
  const W = Object.fromEntries(work.works.map(w => [w.id, w]));
  for (const w of work.works) {
    const o = L[w.id];
    if (!o) { out.push({ tier: 'full', what: `New artwork: ${w.title || 'untitled'}`, work: w.id }); continue; }
    for (const f of LIGHT_WORK) if (!eq(o[f], w[f])) out.push({ tier: 'light', what: `${w.title}: ${lab(f)}`, work: w.id, from: o[f], to: w[f] });
    for (const f of FULL_WORK) if (!eq(o[f], w[f])) out.push({ tier: 'full', what: `${w.title}: ${lab(f)}`, work: w.id, from: o[f], to: w[f] });
    if (imgSig(o) !== imgSig(w)) out.push({ tier: 'full', what: `${w.title}: photographs added or replaced`, work: w.id });
    else if (imgMeta(o) !== imgMeta(w)) out.push({ tier: 'light', what: `${w.title}: photo description or credit`, work: w.id });
    if (o.availability !== w.availability) out.push({ tier: 'instant', what: `${w.title}: ${o.availability} → ${w.availability}`, work: w.id });
  }
  for (const o of live.works) if (!W[o.id]) out.push({ tier: 'instant', what: `Removed: ${o.title}`, work: o.id });
  // Open for Commissions: the artist's own switch, published like availability (instant tier, never content review).
  if (commissionsOpen(live.artist) !== commissionsOpen(work.artist)) out.push({ tier: 'instant', what: `Open for commissions: ${commissionsOpen(work.artist) ? 'on' : 'off'}` });
  // Opportunities shown publicly: the artist's own choice, published like the commissions switch (instant tier).
  if (!eq(openTo(live.artist), openTo(work.artist))) out.push({ tier: 'instant', what: openTo(work.artist).length ? `Opportunities shown: ${openTo(work.artist).join(', ')}` : 'Opportunities no longer shown' });
  const lo = live.works.map(w => w.id).filter(id => W[id]), wo = work.works.map(w => w.id).filter(id => L[id]);
  if (!eq(lo, wo)) out.push({ tier: 'instant', what: 'Order of works' });
  return out;
}
/* Open for Commissions (13 Nov 2026): true only when the artist has switched it on. A snapshot or export made before the
   feature existed carries no key and counts as off. */
export const commissionsOpen = a => !!(a && a.open_for_commissions === true);
/* The kinds of opportunity shown publicly (migration 0015). Only these keys, in this order, can ever travel; anything else
   (online_only, county, transport, coverage, care, note) never does. Absent or empty: none. */
export const OPEN_TO = ['exhibitions', 'living_gallery', 'art_for_hire', 'mobile_gallery', 'venues', 'commissions', 'talks'];
export const openTo = a => (a && Array.isArray(a.open_to) ? OPEN_TO.filter(k => a.open_to.includes(k)) : []);
export const tierOf = cs => cs.some(c => c.tier === 'full') ? 'full' : cs.some(c => c.tier === 'light') ? 'light' : null;

/* Apply ONLY instant fields (availability, removal, order) from the working copy onto a version snapshot. */
export function applyInstant(base, work) {
  const W = Object.fromEntries(work.works.map(w => [w.id, w]));
  const kept = base.works.filter(w => W[w.id]).map(w => ({ ...w, availability: W[w.id].availability }));
  const pos = Object.fromEntries(work.works.map((w, i) => [w.id, i]));
  kept.sort((a, b) => pos[a.id] - pos[b.id]);
  // the switch travels only when it differs, so an older version (no key) is never rewritten by an unrelated instant change
  const open = commissionsOpen(work.artist);
  let artist = commissionsOpen(base.artist) === open ? base.artist : { ...base.artist, open_for_commissions: open };
  // the same for the opportunities shown publicly: carried only when they differ; none means the key is removed
  const ot = openTo(work.artist);
  if (!eq(openTo(base.artist), ot)) { const { open_to, ...rest } = artist; artist = ot.length ? { ...rest, open_to: ot } : rest; }
  // Report 36: a WITHDRAWAL of location consent travels at once (county no longer shown, where-based no longer shown, or
  // the town removed from it). A new or wider showing never travels this way: it waits for the founder's review as before.
  const wa = work.artist;
  if (artist.county_public && !wa.county_public) artist = { ...artist, county_public: false };
  if (artist.location && !wa.location) { const { location, ...rest } = artist; artist = rest; }
  else if (artist.location && wa.location && artist.location.town && !wa.location.town && wa.location.country === artist.location.country
    && (wa.location.county || null) === (artist.location.county || null)) artist = { ...artist, location: wa.location };
  return { ...base, artist, works: kept };
}

/* Everything that must be true before a gallery (or a change) can be submitted. */
/* The submission checklist (PLOTART-STUDIO-SUBMISSION-002, 5 Nov 2026). The rules are exactly the publication rules
   that applied before; each item now also says WHERE it belongs, so the Studio can link straight to the field and the
   founder can see an artist's list. `text` is unchanged word for word, so readiness() (the list the server enforces on
   submission) is identical. Nothing here relaxes a requirement.
   item: { area: 'profile'|'works'|'work'|'licence', field, text, work_id?, title?, needs?: [codes], image_id? } */
export function checklist(snap, { founding, programme = null, firstPublication = true, licenceOk, imageBlocks }) {
  const p = [];
  const a = snap.artist;
  const t = (v, lo, hi, w, field) => { try { text(v, lo, hi, w); } catch (e) { p.push({ area: 'profile', field, text: e.message }); } };
  t(a.display_name, 2, 80, 'Your name', 'display_name');
  t(a.bio, 40, 2400, 'Your biography', 'bio');
  if (a.statement) t(a.statement, 10, 400, 'Your statement', 'statement');
  if (a.exhibitions) { try { exhibitionsText(a.exhibitions, { optional: false }); } catch (e) { p.push({ area: 'profile', field: 'exhibitions', text: e.message }); } }
  if (!MEDIA.includes(a.medium)) p.push({ area: 'profile', field: 'medium', text: 'Choose your main medium in your profile' });
  if (a.portrait && !a.portrait.alt) p.push({ area: 'profile', field: 'portrait_alt', image_id: a.portrait.id, text: 'Describe your portrait photograph (for people using screen readers)' });
  if (!snap.works.length && firstPublication) p.push({ area: 'works', field: 'add', text: 'Add at least one artwork' });
  // One artwork is enough to open a gallery, Founding or not (founder decision 1 Nov 2026). Founding Artists are
  // guaranteed SPACE for at least 10 works at a time (Founding Artist Agreement 3.3(a)): a benefit, never a requirement.
  for (const w of snap.works) {
    const n = w.title || 'An untitled artwork', q = [], codes = [];
    let image = null;
    const need = (cond, words, code, img) => { if (cond) { q.push(words); codes.push(code); if (img && !image) image = img.id; } };
    need(!w.title, 'a title', 'title');
    need(!w.medium, 'the medium', 'medium');
    need(!w.h_cm || !w.w_cm, 'its size', 'size');
    need(!w.ai_involvement, 'the AI question', 'ai');
    need(w.ai_involvement && w.ai_involvement !== 'none' && !w.ai_note, 'a short AI disclosure', 'ai_note');
    need(!w.images.some(i => i.role === 'main'), 'a main photograph', 'main_photo');
    const noAlt = w.images.find(i => !i.alt), noWho = w.images.find(i => !i.photographer);
    const noCredit = w.images.find(i => i.photographer === 'other_with_permission' && !i.photo_credit), bad = w.images.find(i => imageBlocks.has(i.id));
    need(noAlt, 'a description of each photograph', 'photo_alt', noAlt);
    need(noWho, 'who took each photograph', 'photographer', noWho);
    need(noCredit, 'the photographer’s name', 'photo_credit', noCredit);
    need(bad, 'a photograph that passes the checks', 'photo_blocked', bad);
    if (q.length) p.push({ area: 'work', field: codes[0], needs: codes, work_id: w.id, title: w.title || null, image_id: image, text: `${n} needs ${q.join(', ')}` });
  }
  // Founding Artist Agreement (development 6 Nov 2026): a full submission needs the current texts accepted in Studio first.
  // programme (Phase 2, 13 Nov 2026): a Gallery Artist accepts the Gallery Artist Agreement with the licence; the other texts are unchanged
  if (!licenceOk) p.push({ area: 'agreement', field: 'agreement', text: programme === 'gallery_artist' ? 'Read and accept the Gallery Artist Agreement and the Gallery Publication and Image Licence'
    : founding ? 'Read and accept the Founding Artist Agreement and the Gallery Publication and Image Licence' : 'Read and accept the Gallery Publication and Image Licence' });
  return p;
}
export function readiness(snap, opts) { return checklist(snap, opts).map(i => i.text); }

/* The gallery export the publishing pipeline ingests (schema plotnua.plotart.gallery.v1, see plotart_gallery.py). */
export function exportGallery(snap, { version, approvedAt, licenceVersion, licenceAcceptedAt, artistId, aiDecisions = {}, firstApprovedAt = null }) {
  const ext = f => ({ jpeg: 'jpg', png: 'png', webp: 'webp' }[f]);
  const img = (i, role) => ({ file: `${i.id}.${ext(i.format)}`, role, alt: i.alt, photographer: i.photographer,
    photo_credit: i.photographer === 'other_with_permission' ? i.photo_credit : null });
  const a = snap.artist;
  return {
    schema: 'plotnua.plotart.gallery.v1',
    artist: { slug: a.slug, display_name: a.display_name, founding: a.founding, practice: a.practice, medium: a.medium,
      // a county that isn't public never leaves the Studio (Report 35)
      county: a.county_public ? a.county : null, county_public: a.county_public, statement: a.statement, bio: a.bio, website: a.website,
      instagram: a.instagram, portrait: a.portrait ? img(a.portrait, 'portrait') : null,
      ...(commissionsOpen(a) ? { open_for_commissions: true } : {}), ...(openTo(a).length ? { open_to: openTo(a) } : {}),
      ...(a.exhibitions ? { exhibitions: a.exhibitions } : {}) },
    works: snap.works.map((w, i) => ({
      id: w.id, slug: w.slug, title: w.title, year: w.year, medium: w.medium, materials: w.materials, h_cm: w.h_cm, w_cm: w.w_cm,
      // a price the artist chose to withhold ("Price on request") never leaves the Studio: the export is published as
      // public data (plotart/artists/<slug>/gallery.json). The Studio keeps it. Platform rule, founder 4 Dec 2026.
      d_cm: w.d_cm, price_eur: w.price_on_request ? null : w.price_eur, price_on_request: !!w.price_on_request, availability: w.availability,
      description: w.description, order: i + 1, ai_involvement: w.ai_involvement, ai_note: w.ai_note,
      ai_founder_decision: aiDecisions[w.id] || null,
      images: w.images.map(m => img(m, m.role)) })),
    publication: { state: 'approved', version: `v${version}`, approved_by: 'founder', approved_at: approvedAt,
      licence_version: licenceVersion, licence_accepted_at: licenceAcceptedAt, permission_ref: `PA-PERM-${artistId}`, test_note: null,
      // when the founder first approved this gallery (version 1): never changes, so the website's collections can order
      // newly published artists by it (A12 correction, 17 Nov 2026)
      ...(firstApprovedAt ? { first_approved_at: firstApprovedAt } : {}) },
  };
}

/* Artist sign-in email (PLOTART-STUDIO-ACCESS-002, 5 Nov 2026). Used when an artist account is created AND when the
   founder corrects an address, so both paths apply exactly the same rule. Cloudflare Access signs people in with the
   plain address they type, so a stored address that carries an invisible character or a look-alike letter can never
   match and the artist is refused. The rule:
   - only spaces, tabs and line breaks at either end are removed (copy-paste); nothing else is changed silently;
   - letters are lower-cased (as before; the database column is case-insensitive in any case);
   - every character must be plain ASCII: invisible characters (zero-width space, soft hyphen, no-break space, ...),
     control characters and look-alike letters (Cyrillic "а", Greek "ο", full-width "＠", ...) are refused with a
     message naming the character;
   - no other normalisation: dots and "+tags" are kept, so two distinct addresses can never be merged.
   Stored addresses are never rewritten by this function; it only judges new input. */
const INVISIBLE = { 0x00a0: 'no-break space', 0x00ad: 'soft hyphen', 0x034f: 'combining grapheme joiner', 0x061c: 'Arabic letter mark',
  0x115f: 'Hangul filler', 0x1160: 'Hangul filler', 0x17b4: 'Khmer vowel', 0x17b5: 'Khmer vowel', 0x180e: 'Mongolian vowel separator',
  0x200b: 'zero-width space', 0x200c: 'zero-width non-joiner', 0x200d: 'zero-width joiner', 0x200e: 'left-to-right mark',
  0x200f: 'right-to-left mark', 0x2028: 'line separator', 0x2029: 'paragraph separator', 0x202f: 'narrow no-break space',
  0x2060: 'word joiner', 0x2061: 'invisible function', 0x2062: 'invisible times', 0x2063: 'invisible separator', 0x2064: 'invisible plus',
  0x3000: 'full-width space', 0x3164: 'Hangul filler', 0xfeff: 'zero-width no-break space (BOM)', 0xffa0: 'Hangul filler' };
const hex = c => 'U+' + c.toString(16).toUpperCase().padStart(4, '0');
export const EMAIL_RE = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export function artistEmail(raw) {
  const s = String(raw ?? '').replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
  if (!s) throw new Bad('Enter the artist’s email address');
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c < 0x20 || c === 0x7f || (c >= 0x80 && c < 0xa0)) throw new Bad(`The email address contains a hidden control character (${hex(c)}). This usually comes from copying and pasting. Please type the address again by hand.`);
    if (INVISIBLE[c] || (c >= 0x2000 && c <= 0x200a) || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069) || (c >= 0xfe00 && c <= 0xfe0f) || (c >= 0xe0000 && c <= 0xe007f))
      throw new Bad(`The email address contains an invisible character (${hex(c)}${INVISIBLE[c] ? ', ' + INVISIBLE[c] : ''}). It can’t be seen but would stop the artist signing in. Please type the address again by hand.`);
    if (c > 0x7e) throw new Bad(`The email address contains “${ch}” (${hex(c)}), which is not a standard keyboard character. It may look like an ordinary letter but would stop the artist signing in. Please type the address again by hand, using plain letters.`);
    if (c === 0x20) throw new Bad('The email address contains a space. Please remove it.');
  }
  const e = s.toLowerCase();
  if (e.length > 254 || !EMAIL_RE.test(e)) throw new Bad('That doesn’t look like a complete email address (for example name@example.com). Please check it.');
  return e;
}
