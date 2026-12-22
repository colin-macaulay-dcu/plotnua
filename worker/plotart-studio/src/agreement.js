/* PlotArt Studio · Founding Artist Agreement and licence acceptance (development, 6 Nov 2026; NOT DEPLOYED).
   PA-FAA-2026-11 includes PA-GPIL-2026-11; a Founding Artist accepts both with ONE tick. The record of every acceptance
   is agreement_acceptances (append-only, migration 0005). artists.licence_version / licence_accepted_at stay as the
   pointer the publishing pipeline reads; they are updated only after the immutable rows have been written. */
import { AGREEMENTS } from './assets.js';

export const FAA = 'PA-FAA-2026-11', GPIL = 'PA-GPIL-2026-11';
/* Gallery Artist Agreement (Phase 2, 13 Nov 2026): for artists the founder invites on the standard 15% commission terms.
   Accepted with the same image licence, in one tick. Its acceptances are kept in gallery_agreement_acceptances (0012). */
export const GAA = 'PA-GAA-2026-11';
export const GAA_R2 = 'PA-GAA-2026-11-R2', GPIL_R2 = 'PA-GPIL-2026-11-R2';
export const GALLERY_R2 = [GAA_R2, GPIL_R2];
/* R3 (migration 0042, development 15 Dec 2026): R2 with one change, clause 2.1 naming the four galleries (Everyday added).
   Offered to NEW Gallery Artist invitations once 0042 installs its fixed text; every artist fixed on R2 keeps R2. The
   licence is unchanged (PA-GPIL-2026-11-R2), and the R2 required-document pair applies to R3 too. */
export const GAA_R3 = 'PA-GAA-2026-12-R3';
export const GALLERY_R3 = [GAA_R3, GPIL_R2];
export const GAA_R4 = 'PA-GAA-2026-12-R4', GPIL_R3 = 'PA-GPIL-2026-12-R3';
export const GALLERY_R4 = [GAA_R4, GPIL_R3];
export const REVISED = [GAA_R2, GAA_R3, GAA_R4];
/* Everyday texts for EXISTING artists (migration 0042; founder review of PR 222): an identified, fingerprinted acceptance is
   needed before they can be live in Everyday. EVV varies R2 clause 2.1 only (R2 Gallery Artists); EVC is a narrow placement
   consent that changes nothing else (Founding, PA-GAA-2026-11, licence-only and other earlier artists). Recorded in
   everyday_consents; R3 artists accept R3 itself. */
export const EVV = 'PA-EVV-2026-12', EVC = 'PA-EVC-2026-12';
export const EVERYDAY_STATEMENT = {
  [EVV]: `I have read and accept the Everyday Variation ${EVV} to my PlotArt Artist Agreement ${GAA_R2}.`,
  [EVC]: `I have read and accept the Everyday Placement Consent ${EVC}. Nothing else in my agreement with PlotArt changes.`,
};   // the agreement versions artist_agreement_versions can fix (0030, 0042)
const R2_STATEMENT = `I have read and accept the PlotArt Artist Agreement ${GAA_R2}, including the Gallery Publication and Image Licence ${GPIL_R2}.`;
const R3_STATEMENT = `I have read and accept the PlotArt Artist Agreement ${GAA_R3}, including the Gallery Publication and Image Licence ${GPIL_R2}.`;
const R4_STATEMENT = `I have read and accept the PlotArt Artist Agreement ${GAA_R4}, including the Gallery Publication and Image Licence ${GPIL_R3}.`;
export const LEGACY_GPIL = 'PA-GPIL-2026-10-29';          // label only: no fixed full text existed; never re-attributed
/* Licence versions the publishing pipeline may carry (must match atlas-tools LICENCE_VERSIONS and
   validate-image-provenance.js ARTIST_LICENCE_VERSIONS: the website release adds PA-GPIL-2026-11 first). */
export const PUBLISHABLE_LICENCES = [LEGACY_GPIL, GPIL, GPIL_R2, GPIL_R3];

export const STATEMENT = {
  founding: `I have read and accept the PlotArt Founding Artist Agreement ${FAA}, including the Gallery Publication and Image Licence ${GPIL}.`,
  licence_only: `I have read and accept the PlotArt Gallery Publication and Image Licence ${GPIL}.`,
  gallery_artist: `I have read and accept the PlotArt Gallery Artist Agreement ${GAA}, including the Gallery Publication and Image Licence ${GPIL}.`,
};
/* Which programme an artist is on. Founding Artists keep PA-FAA (artists.founding = 1, unchanged). An artist is a Gallery
   Artist only when the founder invited them as one (an artist_terms row, track gallery_artist). Anyone else keeps today's
   licence-only behaviour: nobody is moved between programmes automatically. */
export const programmeOf = (artist, terms) => (artist.founding ? 'founding' : terms && terms.track === 'gallery_artist' ? 'gallery_artist' : 'licence_only');
export const PROGRAMME_NAME = { founding: 'Founding Artist Agreement', gallery_artist: 'Gallery Artist Agreement', licence_only: 'Gallery Publication and Image Licence' };
/* Where an acceptance of each document is recorded: the Gallery Artist Agreement in its own table (0012), all others as before. */
export const acceptanceTable = id => (id.startsWith('PA-GAA-') ? 'gallery_agreement_acceptances' : 'agreement_acceptances');
/* The documents an artist must hold for a full submission: a Founding Artist the agreement and the licence it includes;
   any other artist the licence alone. */
const revision = (artist, terms) => programmeOf(artist, terms) === 'gallery_artist' && REVISED.includes(terms.agreement_version) ? terms.agreement_version : null;
export const required = (artist, terms = null) => ({ [GAA_R2]: GALLERY_R2, [GAA_R3]: GALLERY_R3, [GAA_R4]: GALLERY_R4 })[revision(artist, terms)]
  || ({ founding: [FAA, GPIL], gallery_artist: [GAA, GPIL], licence_only: [GPIL] })[programmeOf(artist, terms)];
export const statementFor = (artist, terms = null) => ({ [GAA_R2]: R2_STATEMENT, [GAA_R3]: R3_STATEMENT, [GAA_R4]: R4_STATEMENT })[revision(artist, terms)] || STATEMENT[programmeOf(artist, terms)];
export const doc = id => AGREEMENTS[id] || null;
export { dublinDate, dublinToday, dublinMidnightUtc, addDays, foundingYear, foundingAt } from './founding.js';
