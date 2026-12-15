# PlotArt · Everyday, the fourth permanent gallery (development 15 Dec 2026)

Branch `feat/plotart-everyday-gallery`. **Not merged, not deployed, no migration run.** Everything below waits for Colin's
explicit approval of this specific change.

## What Everyday is

A permanent PlotArt gallery for animals, still life, familiar objects, boats and scenes of ordinary life, at
`plotart.ie/everyday/` (repository path `plotart/everyday/`). Its main purpose is recruiting artists in those subjects; it
does not depend on reclassifying the existing catalogue, and no existing artist or artwork is placed in it by this change.

| | |
|---|---|
| Name / heading | Everyday / `Everyday.` |
| Main description | Original Irish art celebrating animals, objects and the character of ordinary life. |
| Buyer-facing introduction | Everyday is PlotArt’s gallery for original art of animals and wildlife, still life and flowers, domestic objects, boats and working harbours, and recognisable scenes of daily life. |
| Homepage line | Animals, objects and the character of ordinary life. |
| Search title | Everyday \| Animal, Still Life & Boat Art \| PlotArt |
| Empty state | **Everyday is growing.** PlotArt is currently inviting artists whose work explores animals, still life, boats and familiar subjects. + one link: *Apply to show your work* (the application form while applications are open; otherwise *How PlotArt works with artists*) |

Curatorial boundaries (recorded in `build-plotart-galleries.py` and `src/galleries.js`): animals of every kind, still life,
flowers, food, vessels, interiors and familiar objects belong in Everyday; boats belong when the boat or the working life
around it is the subject (a landscape or coast that merely contains a boat stays in Spaces); human portraiture and
identity-led figurative work stay in Being; non-representational or primarily experimental work stays in Contemporary.
Placement is always the founder's decision in PlotArt Studio, never inferred from titles or keywords.

## Always open

Everyday is open from the moment its release is active and can never be held in preparation:

- Studio: status `open` by default; the status controls refuse it (409) exactly as for Contemporary; the database refuses it
  too (`CHECK (gallery_id <> 'everyday' OR status = 'open')`, migration 0041). Readiness targets remain advisory figures only.
- Website: launch switch `everyday_gallery_state` may only be `open` (the shell refuses anything else); the publisher's
  coordinated status sync never moves it; the launch guard (L21) requires it.
- Empty is a normal state, not unfinished work: Curate reports `empty` (never *Publishing* or *failed*), no automatic retry,
  no notice, no waiting count, no Review Desk task. The growing-gallery note lives inside the gallery's generated region, so
  the first published member replaces it and an empty Everyday brings it back, with no change to anything the release
  checks pin. An empty Everyday page is byte-identical across publications.

## Data and migrations (forward-only)

**0041_everyday_gallery.sql** (SHA-256 `52ee89aba51a7b06b9688f8cabc9bcce716e8aabb8c3f66a19bb20f4b9c22000`). SQLite cannot
change a CHECK constraint in place, and ten live tables name the three galleries in one. Each is rebuilt losslessly: built
beside the original, every row copied column by column, a guard proves each copy identical to its original (row count and
no row in one but not the other) **before anything is dropped**, then the originals are dropped, the original indexes and
five refusal-only guards are recreated under their original names, the new tables take the original names, and a closing
check verifies the result. D1's import runs the file as one transaction: any failure leaves the database exactly as it was.
Tables: gallery_settings, gallery_memberships, artwork_placements, gallery_order, gallery_features, image_use_requests,
image_use_consents, gallery_showcase, gallery_curation, gallery_display_choices (and their ten `_new` working copies).
Class DESTRUCTIVE in the checker's terms: it waits for Colin's Approve in `studio-database` after both backups.
Proven by `worker/plotart-studio/test/prove-migration-0041.mjs` (18/18).

**0042_artist_agreement_r3.sql** (SHA-256 `a9c9c9b0139f6d40c946721ceaa68e9fffab08c9fc99a7bfe5c7c605c00b379c`). Installs the
fixed R3 text record and widens the agreement version lock from R2 only to R2 or R3, rebuilt the same lossless way, with
its three refusal-only guards recreated only after the copy. Separate from 0041 so each can be approved on its own.

## Artist agreement

`PA-GAA-2026-11-R2` clause 2.1 says "PlotArt curates Irish art across three galleries: Contemporary, Spaces and Being."
Artists have accepted R2, so nothing about it changes: its files, identifier, fingerprints and every acceptance record are
untouched, and the version lock still refuses any change to an artist's version.

**`PA-GAA-2026-12-R3`** is R2 with exactly three differences: identifier and date; clause 2.1 "PlotArt curates Irish art
across four galleries: Contemporary, Spaces, Being and Everyday."; the acceptance statement names R3. The licence stays
`PA-GPIL-2026-11-R2`. Files: `worker/plotart-studio/agreements/issued/PA-GAA-2026-12-R3.{html,pdf}` (PDF printed from the
HTML, as R2's was), fingerprints added to `fingerprints.json` (no other entry changed). Once 0042 runs, **new** Gallery
Artist invitations are fixed on R3; every existing artist keeps the agreement they accepted. The public *For artists* page
keeps linking to R2 until R3 is active.

**Existing artists are protected in code**, not only by policy: for any artist not fixed on R3 (Founding Artist
Agreement, PA-GAA-2026-11, R2 or licence only), the founder's "add to Everyday" (single, bulk, move or at invitation before
R3) is recorded as an **invitation**. The artist appears in Everyday only after their own acceptance in their Studio
(recorded with its time, as the artist, in `gallery_memberships` and the audit log), or when they ask to join themselves.
Their agreement, commission, terms and own gallery do not change. A move into Everyday keeps them in their current gallery
until they accept. An artist fixed on R3 is placed at once, exactly as in the other galleries.

If an existing artist is to be invited into Everyday: send the invitation from Studio; nothing further is needed for their
contract. If legal advice prefers an express contractual variation instead, that would be a new, separately approved
step (R3 offered to that artist as a newly accepted agreement), because the version lock deliberately refuses moving an
existing artist between versions today.

## Surfaces updated

Studio: gallery constants, defaults and validation; status controls; invitations (founder and Founding invitations);
applications path (gallery chosen at invitation); Review Desk Galleries screen (fourth tab, Everyday status card, invitation
wording); artist records (Manage galleries, Artists screen toggles, filters, bulk actions); artist Studio card; membership,
moves, placement and exclusion; order; Artists in Focus; Curate (empty state, publication status); image-use requests;
pipeline routes and the publication report; agreement versions and downloads (the download route now accepts `-R3`).

Website: standard header (desktop and phone menu) and footer on every page; homepage entrance and four-panel layouts
(2 x 2 when all four are open with an opening work; three-plus-compact while Everyday has none); the Everyday page;
sitemap, indexing and canonical (switches `everyday_indexable`, `everyday_in_sitemap`); structured data (same treatment as
the other galleries); analytics (`nav_gallery_everyday`, `home_gallery_everyday`, `everyday_browse_artworks`,
`everyday_empty_apply`); county filter (shared gallery region); artist and artwork navigation (current gallery);
publisher (open-gallery regrid, status sync exception, report fallback for a Studio deployed earlier); mobile app
catalogue; Art for Hire gallery filter; plotart.ie build; content boundary; launch guard L2/L11/L21; manifest re-pinned.
Header: one row needs about 1,260px with four gallery links and Art for Business, so the existing two-row layout now
applies up to 1,290px (was 1,100px), with slightly tighter link spacing between 721px and 800px.

## Release sequence (each step needs Colin's approval where the workflows already require it)

1. Merge this PR.
2. Run migration 0041 (`studio-d1-migration`, declared tables as above).
3. Run migration 0042 if R3 is approved (it can wait; Everyday works without it, with every artist invited rather than placed).
4. Deploy the Studio.
5. The website release follows the existing governed pipeline.

The order is safe either way: a Studio deployed before 0041 refuses Everyday writes cleanly (503) and leaves the other
galleries untouched; a website released before the Studio shows Everyday open and empty; the publisher reports only the
galleries an older Studio knows.

## Relationship to Art for Businesses

Kept entirely separate (own branch and PR). Art for Business reached main at 17:00 on 15 Dec 2026; this branch was then
rebuilt on that main (Everyday's source changes replayed, every generated page and manifest pin regenerated, the launch
guard's navigation check keeping both Everyday and the "Art for Business" label). If main moves again before merging, the
same three builders (`build-plotart-galleries.py`, `plotart-standard-chrome.py`, `build-plotart-artworks.py`) and
`release/plotart-repin-manifest.py` are re-run and the guard re-checked.
