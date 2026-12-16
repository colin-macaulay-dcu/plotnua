/* PlotArt Studio · Opportunities & delivery: shared rules (development 13 Nov 2026). NOT DEPLOYED.
   Pure functions only, used by the Worker (opportunities.js) and by the local preview. An artist's answers are an
   EXPRESSION OF INTEREST: they never enrol anyone in a programme, change an agreement, grant an image permission, offer a
   work for hire or send anything to anyone. Programme-specific consent (Art for Hire terms, image permissions, the
   Founding Artist agreement) stays where it is. */
import { COUNTIES, clean } from './ideas-rules.js';
export { COUNTIES };

// Order shown to the artist. "online_only" is exclusive of every other choice.
export const INTERESTS = {
  exhibitions: 'Physical gallery exhibitions',
  living_gallery: 'Art Hosting at home — your work displayed in someone’s home (The Living Gallery)',   // Host Art, 28 Nov 2026: same choice, same scope
  art_for_hire: 'Art for Hire — renting work',
  mobile_gallery: 'Mobile Gallery — home viewings through participating galleries',   // as on plotart/mobile-gallery/ (13 Nov 2026 wording review)
  venues: 'Art Hosting in businesses and venues — hotels, offices and other workplaces',   // Host Art, 28 Nov 2026: same choice, same scope
  commissions: 'Commissions',
  talks: 'Artist talks or events',
  online_only: 'Online gallery only for now',
};
// Retired from the artist journey on 16 Dec 2026. Keep the keys above only so historic answers remain readable and
// auditable; they are no longer offered in the artist UI or published. Business rental has its own explicit
// per-work permission and placement approval, so the older venue-interest checkbox is retired with the two overlapping
// home/hire choices.
export const RETIRED_INTERESTS = ['living_gallery', 'art_for_hire', 'venues'];
export const ACTIVE_INTERESTS = Object.fromEntries(Object.entries(INTERESTS).filter(([k]) => !RETIRED_INTERESTS.includes(k)));
// Short labels for the founder's table and filters.
export const INTEREST_SHORT = { exhibitions: 'Exhibitions', living_gallery: 'Art Hosting', art_for_hire: 'Art for Hire', mobile_gallery: 'Mobile Gallery',
  venues: 'Business and venue hosting', commissions: 'Commissions', talks: 'Talks and events', online_only: 'Online only for now' };
export const TRANSPORT = {
  deliver: 'I can deliver and collect',
  courier: 'I could arrange a courier or art transporter',
  need_help: 'I would need help arranging transport',
  depends: 'It depends on the opportunity',
};
export const TRANSPORT_SHORT = { deliver: 'Delivers', courier: 'Arranges courier', need_help: 'Needs help', depends: 'Depends' };
// "depends" stands alone; someone who can arrange a courier does not also need help arranging transport.
export const TRANSPORT_CLASH = { depends: ['deliver', 'courier', 'need_help'], need_help: ['courier', 'depends'], courier: ['need_help', 'depends'], deliver: ['depends'] };
/* Migration 0027 (Report 36): standard courier and specialist art transport are two separate answers for temporary
   placements, stored as two keys in the same transport list (courier, specialist). An answer saved before 0027 keeps
   "courier" with its earlier meaning ("a courier or art transporter") until the artist confirms (placement_area NULL). */
export const TRANSPORT_27 = {
  deliver: 'I can deliver and collect personally',
  courier: 'I could arrange a standard courier',
  specialist: 'I could arrange specialist art transport',
  need_help: 'I would need help arranging transport',
  depends: 'Agreed individually for each opportunity',
};
export const TRANSPORT_SHORT_27 = { deliver: 'Delivers personally', courier: 'Standard courier', specialist: 'Specialist art transport', need_help: 'Needs help', depends: 'Agreed per opportunity' };
export const TRANSPORT_CLASH_27 = { depends: ['deliver', 'courier', 'specialist', 'need_help'], need_help: ['courier', 'specialist', 'depends'], courier: ['need_help', 'depends'],
  specialist: ['need_help', 'depends'], deliver: ['depends'] };
export const PLACEMENT_AREA = { general: 'Same as my general delivery', own: 'A different delivery and collection area' };
// The delivery question applies only when the artist (or a courier or art transporter they arrange) would move the work.
export const asksCoverage = transport => transport.includes('deliver') || transport.includes('courier') || transport.includes('specialist');

// The four provinces of the island of Ireland (Ulster has nine counties: six in Northern Ireland, three in the State).
export const PROVINCES = {
  Leinster: ['Carlow', 'Dublin', 'Kildare', 'Kilkenny', 'Laois', 'Longford', 'Louth', 'Meath', 'Offaly', 'Westmeath', 'Wexford', 'Wicklow'],
  Munster: ['Clare', 'Cork', 'Kerry', 'Limerick', 'Tipperary', 'Waterford'],
  Connacht: ['Galway', 'Leitrim', 'Mayo', 'Roscommon', 'Sligo'],
  Ulster: ['Antrim', 'Armagh', 'Cavan', 'Derry', 'Donegal', 'Down', 'Fermanagh', 'Monaghan', 'Tyrone'],
};
export const COVERAGE = { counties: 'Selected counties', anywhere: 'Anywhere on the island of Ireland', ask: 'Ask me about each opportunity' };
export const NOTE_MAX = 2000;          // the practical note (migration 0010, 13 Nov 2026, after artist feedback)
export const NOTE_MAX_BEFORE_0010 = 280;   // until migration 0010 has run, the database still holds the shorter note
export const CARE = { label: 'My interest depends on agreeing suitable care, handling and insurance arrangements.',
  hint: 'We’ll discuss these with you before you agree to any opportunity.',
  always: 'Care, handling and insurance arrangements will be discussed for every placement, whether or not you tick this box.',
  short: 'Depends on care, handling and insurance' };
// An UNTICKED box is not an answer that care, handling or insurance doesn't matter: every placement includes that
// discussion (founder instruction, 13 Nov 2026). The box only records that the artist wants it stated up front.
// Keeps the artist's line breaks (a longer note needs paragraphs); removes other control and invisible characters.
export function cleanNote(s) {
  return String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g, ' ')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
}

const list = v => Array.isArray(v) ? v : null;
const uniq = a => [...new Set(a)];

/* Checks an artist's answers. Returns { prefs } with the normalised record, or { error } in plain words.
   Nothing is guessed or filled in: what is not answered is stored as not answered. */
export function validate(body, { noteMax = NOTE_MAX, care = true, publicOn = false, v27 = false } = {}) {
  const TR = v27 ? TRANSPORT_27 : TRANSPORT, CLASH = v27 ? TRANSPORT_CLASH_27 : TRANSPORT_CLASH;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Nothing to save.' };
  const extra = Object.keys(body).filter(k => !['interests', 'artwork_county', 'transport', 'coverage', 'note', ...(care ? ['care_condition'] : []), ...(publicOn ? ['public_display'] : []), ...(v27 ? ['placement_area'] : [])].includes(k));
  if (extra.length) return { error: 'Unexpected fields: ' + extra.join(', ') };
  const interests = list(body.interests);
  if (!interests || !interests.length) return { error: 'Choose at least one option in “What would you be interested in exploring?”, or choose “Online gallery only for now”.' };
  if (interests.some(k => typeof k !== 'string' || !INTERESTS[k]) || uniq(interests).length !== interests.length) return { error: 'Please choose from the options shown.' };
  const online = interests.includes('online_only');
  if (online && interests.length > 1) return { error: '“Online gallery only for now” can’t be combined with other options.' };

  const county = body.artwork_county == null || body.artwork_county === '' ? null : body.artwork_county;
  if (county !== null && !COUNTIES.includes(county)) return { error: 'Choose the county where your artwork is based from the list.' };

  const transport = body.transport == null ? [] : list(body.transport);
  if (!transport || transport.some(k => typeof k !== 'string' || !Object.hasOwn(TR, k)) || uniq(transport).length !== transport.length) return { error: 'Please choose transport options from the list.' };
  for (const k of transport) if ((CLASH[k] || []).some(o => transport.includes(o))) return { error: `“${TR[k]}” can’t be combined with “${TR[CLASH[k].find(o => transport.includes(o))]}”.` };
  if (online && transport.length) return { error: 'Transport isn’t needed while you’ve chosen “Online gallery only for now”.' };

  // Migration 0027: "Same as my general delivery" is an explicit choice ('general'), never inferred. With it, the artist's
  // own placement area is not sent and is kept as stored, so choosing 'own' again restores it.
  const area = body.placement_area;
  if (area !== undefined && !Object.hasOwn(PLACEMENT_AREA, area)) return { error: 'Please choose where you could deliver and collect from the options shown.' };
  if (area === 'general' && (online || !asksCoverage(transport))) return { error: '“Same as my general delivery” applies only if you or a courier or art transporter would move the work.' };
  if (area === 'general' && body.coverage != null) return { error: '“Same as my general delivery” can’t be combined with a different area.' };
  let mode = null, counties = [];
  const c = body.coverage;
  if (c != null) {
    if (typeof c !== 'object' || Array.isArray(c) || !COVERAGE[c.mode]) return { error: 'Please choose where you could deliver and collect from the options shown.' };
    if (!asksCoverage(transport)) return { error: 'Where you could deliver and collect applies only if you can deliver or arrange a courier or art transport.' };
    mode = c.mode;
    const cs = c.counties == null ? [] : list(c.counties);
    if (!cs || cs.some(x => !COUNTIES.includes(x)) || uniq(cs).length !== cs.length) return { error: 'Choose counties from the list.' };
    if (mode === 'counties' && !cs.length) return { error: 'Choose at least one county, “Anywhere on the island of Ireland” or “Ask me about each opportunity”.' };
    if (mode !== 'counties' && cs.length) return { error: `“${COVERAGE[mode]}” can’t be combined with individual counties.` };
    counties = COUNTIES.filter(x => cs.includes(x));   // stored in a fixed order
  }

  const careOn = body.care_condition == null ? false : body.care_condition;
  if (typeof careOn !== 'boolean') return { error: 'Please tick or untick the care, handling and insurance box.' };
  if (careOn && online) return { error: 'Care, handling and insurance arrangements don’t apply while you’ve chosen “Online gallery only for now”.' };

  let note = body.note == null ? '' : body.note;
  if (typeof note !== 'string') return { error: 'The note must be text.' };
  note = cleanNote(note);
  if (note.length > noteMax) return { error: `Please keep the note to ${noteMax.toLocaleString('en-IE')} characters.` };

  // Shown publicly (0015): true or false when the artist chose in this form; absent means "leave the current choice as it is".
  const pub = body.public_display;
  if (pub !== undefined && typeof pub !== 'boolean') return { error: 'Please tick or untick “Show the opportunities I’ve chosen on my public PlotArt gallery”.' };

  return { prefs: { interests: Object.keys(INTERESTS).filter(k => interests.includes(k)), artwork_county: county, ...(pub === undefined ? {} : { public_display: pub }),
    ...(area === undefined ? {} : { placement_area: area }),
    transport: Object.keys(TR).filter(k => transport.includes(k)), coverage_mode: mode, coverage_counties: counties, care_condition: careOn, note: note || null } };
}

/* ---- Shown publicly (migration 0015, development 16 Nov 2026; privacy notice V16, opt-in from V17) ----
   ONLY the kinds of opportunity can ever be shown, never "online_only", the county, transport, coverage, the care box or
   the note. The order here is the order shown publicly. public_display: null = not decided (every answer saved before
   0015: those were given under "never published", so nothing shows until the artist confirms), 1 = shown, 0 = private. */
/* Founder confirmation (17 Nov 2026 correction): for an artist who answered BEFORE the public choice existed (public_display
   NULL), the founder may record that he obtained that artist's agreement in person to show the opportunities they chose.
   Recorded under its own notice id and audit action, never as the artist's own click; it cannot override a decision the
   artist made (0 or 1), and it shows only the answers saved at that moment. RETIRED 5 Dec 2026 (decision D6, below). */
export const FOUNDER_NOTICE = 'PA-OPP-FOUNDER-CONFIRMED-2026-11';
/* Decision D6 (5 Dec 2026): public display is recorded only by the artist's own choice in PlotArt Studio. A display
   recorded under FOUNDER_NOTICE is KEPT exactly as stored, audit trail included, but shows NOTHING
   publicly: it reads as "not decided" until the artist chooses with one click in PlotArt Studio (answers preserved; the
   "Open for commissions" box stays unticked and is never switched on silently). The founder can no longer record new ones. */
export const founderRecorded = r => Boolean(r && r.public_notice === FOUNDER_NOTICE && (r.public_display === 1 || r.public_display === true || r.founder_recorded === true));
export const PUBLIC_KEYS = ['exhibitions', 'mobile_gallery', 'commissions', 'talks'];
export const PUBLIC_NOTICE = 'PA-OPP-PUBLIC-2026-11-R2';   // the wording below (shown only by the artist's own choice); privacy notice V17 describes it
export const PUBLIC = {
  label: 'Show the opportunities I’ve chosen on my public PlotArt gallery',
  explain: 'If you tick this, the opportunities you choose are listed beside your gallery and on PlotArt’s matching opportunity pages, with a link to your gallery, once your gallery is published. It tells visitors you’d welcome a conversation; it never means anything has been arranged. Your county, transport, delivery area, care box and note are never shown. Leave it unticked to keep everything private. You can change this at any time.',
  confirm_h: 'Show your opportunities on your gallery?',
  confirm: 'PlotArt can now list the opportunities you’ve chosen beside your published gallery and on PlotArt’s opportunity pages, with a link to your gallery. When you first answered, we said your answers wouldn’t be published, so nothing is shown unless you say so. Your county, transport, delivery area, care box and note always stay private.',
  yes: 'Yes, show them', no: 'Keep them private',
  commissions: 'Also show “Open for commissions” and an “Enquire about a commission” button on my gallery',
};
export function publicKeys(p) {
  return p && p.public_display === true && !founderRecorded(p) ? PUBLIC_KEYS.filter(k => p.interests.includes(k)) : [];
}
export const publicState = p => !p ? 'unanswered' : founderRecorded(p) ? 'undecided' : p.public_display === true ? 'shown' : p.public_display === false ? 'private' : 'undecided';

/* Founder filter: does this saved record say the artist could reach a venue in the given county? */
export function covers(p, county) {
  return Boolean(p && (p.coverage_mode === 'anywhere' || (p.coverage_mode === 'counties' && p.coverage_counties.includes(county))));
}
