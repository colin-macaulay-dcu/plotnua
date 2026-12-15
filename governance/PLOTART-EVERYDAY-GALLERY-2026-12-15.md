# PlotArt · Everyday, the fourth permanent gallery (development 15 Dec 2026)

Branch `feat/plotart-everyday-gallery`, PR 222. **Not merged, not deployed, no migration run.** Everything below waits for
Colin's explicit approval of this specific change.

**Revision 2 (15 Dec 2026, after Colin's review of PR 222).** The visual and public implementation was approved in
principle; five blockers were corrected: (1) an ordinary gallery-membership acceptance is no longer enough for an existing
artist to enter Everyday: an explicit, identified and fingerprinted acceptance record is required (see *Artist agreement*);
(2) the migration proof `test/prove-migration-0042.mjs`, which the first handoff and the 0042 header **claimed existed but
did not**, has now been written and passes (output below); (3) 0042 is no longer optional: every Everyday invitation and
placement action is refused until 0041 **and** 0042 are installed; (4) R3 clause 2.1 stays the explicit four-gallery
sentence; (5) this record and the PR description now state the acceptance model, the required migration order, the new
tests, and which tests GitHub ran versus which were run locally.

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

**0042_artist_agreement_r3.sql**, revision 2 (SHA-256 `8ade237630170cdfb49536945e5d090649740b1bf988b93cc35b13e3d451c71a`).
**Required before any Everyday invitation or placement** (not optional). In one transaction it: installs the fixed R3 text
record; widens the agreement version lock from R2 only to R2 or R3, rebuilt the same lossless way, its three refusal-only
guards recreated only after the copy; creates `everyday_consent_documents` with the two fixed, fingerprinted texts an
existing artist may accept (`PA-EVV-2026-12`, `PA-EVC-2026-12`), unchangeable and undeletable; creates `everyday_consents`,
the append-only acceptance record, whose database guard refuses a row unless the document and both fingerprints are the
installed text, the artist exists, the Variation is used only by an artist fixed on R2 and the Placement Consent only by an
artist with no version row (Founding, PA-GAA-2026-11, licence-only, earlier), and a withdrawal follows an acceptance; no
row can be changed, or deleted before its retention period has ended; then a closing check. It writes no consent, moves no
artist and changes no historical record. Declared tables: artist_agreement_versions, artist_agreement_versions_new,
gallery_agreement_documents, everyday_consent_documents, everyday_consents. Class DESTRUCTIVE (it recreates an existing
table): it waits for Colin's Approve in `studio-database` after both backups. A second run is refused by the workflow's
preflight (a file already applied is never dispatched again) and, failing that, by the database on its first statement,
changing nothing. Rollback: the Time Travel restore point, and only before anyone has accepted R3 or an Everyday text.
Proven by `worker/plotart-studio/test/prove-migration-0042.mjs` (24/24, output in the PR).

### Required order

1. The public website (open, empty Everyday page) may be released first, on its own; it needs nothing from the Studio.
2. Migration **0041**, then migration **0042** (each with Colin's Approve).
3. Only then deploy the Studio. A Studio running before either migration refuses every Everyday invitation and placement
   (503, nothing written), offers Everyday to no artist, and leaves the other three galleries working as before.

## Artist agreement

`PA-GAA-2026-11-R2` clause 2.1 says "PlotArt curates Irish art across three galleries: Contemporary, Spaces and Being."
Artists have accepted R2, so nothing about it changes: its files, identifier, fingerprints and every acceptance record are
untouched, and the version lock still refuses any change to an artist's version.

**`PA-GAA-2026-12-R3`** is R2 with exactly three differences: identifier and date; clause 2.1 "PlotArt curates Irish art
across four galleries: Contemporary, Spaces, Being and Everyday." (explicit, no open-ended wording); the acceptance
statement names R3. The licence stays `PA-GPIL-2026-11-R2`. Files: `worker/plotart-studio/agreements/issued/PA-GAA-2026-12-R3.{html,pdf}`.

### Acceptance model (revision 2)

No artist enters Everyday through an ordinary gallery-membership acceptance. Each artist needs the identified text their
agreement requires, accepted expressly in their Studio:

| Artist | Text accepted for Everyday | What changes |
|---|---|---|
| New Gallery Artist invited after 0042 | `PA-GAA-2026-12-R3` itself, in the ordinary agreement flow | nothing beyond accepting R3 |
| Existing R2 Gallery Artist | **Everyday Variation `PA-EVV-2026-12`** to their R2 agreement (or, separately, an express acceptance of R3 if offered later) | R2 clause 2.1's first sentence reads as the four-gallery sentence; nothing else |
| Founding, PA-GAA-2026-11, licence-only and other earlier artists | **Everyday Placement Consent `PA-EVC-2026-12`** | permission to include their gallery in Everyday; agreement, commission, rights and own gallery unchanged |

Files: `agreements/issued/PA-EVV-2026-12.{html,pdf}` (fingerprints `f05389294446…`, `114b5f7699ad…`) and
`agreements/issued/PA-EVC-2026-12.{html,pdf}` (`a918cff32f30…`, `4c3c3e8db605…`); full fingerprints in `fingerprints.json`
(entries added; no earlier entry changed). Exact statements ticked:

- EVV: "I have read and accept the Everyday Variation PA-EVV-2026-12 to my PlotArt Artist Agreement PA-GAA-2026-11-R2."
- EVC: "I have read and accept the Everyday Placement Consent PA-EVC-2026-12. Nothing else in my agreement with PlotArt changes."

The acceptance page (Studio, *Your galleries* → *Read and accept*) shows the exact identified text in full, its identifier,
its fingerprint, the PDF, an optional legal name and the one statement. The page fingerprints the text it displayed; the
server refuses anything other than the installed text, fingerprint and statement. Each acceptance is stored in
`everyday_consents` with the document identifier, HTML and PDF fingerprints, the exact statement, the artist, the Studio
account, display and legal name, the time and the method. Leaving Everyday records a withdrawal row; returning needs a new
acceptance. No historical agreement, acceptance or version record is overwritten or reattributed (proved: the agreement,
acceptance, version and terms tables are byte-identical before and after an Everyday acceptance).

The founder may still choose Everyday for anyone (single, bulk, move, at invitation): without the required acceptance the
choice is a **pending invitation** and nothing is published. An Everyday membership can never become live, be approved,
appear in the pipeline or be published without the acceptance (also enforced when the pipeline reads, so even a row
forced into the database is never shown). A move into Everyday keeps the artist in their current gallery until they
accept. Existing artists and artworks are not placed in Everyday by this change, and no simulated artist or artwork is
added to production data.

## Surfaces updated

Studio: gallery constants, defaults and validation; status controls; invitations (founder and Founding invitations);
applications path (gallery chosen at invitation); Review Desk Galleries screen (fourth tab, Everyday status card, invitation
wording); artist records (Manage galleries, Artists screen toggles, filters, bulk actions); artist Studio card; membership,
moves, placement and exclusion; order; Artists in Focus; Curate (empty state, publication status); image-use requests;
pipeline routes and the publication report; agreement versions and downloads (the download route now accepts `-R3`, and
`PA-EVV`/`PA-EVC` once installed); the artist's Everyday acceptance page and the founder's per-artist acceptance column.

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

1. Merge this PR (the public Everyday page may then be released through the existing governed website pipeline at any
   time: open and empty).
2. Run migration 0041 (`studio-d1-migration`).
3. Run migration 0042 (`studio-d1-migration`). Required, not optional.
4. Deploy the Studio. Everyday invitations become possible only now.

If the Studio is deployed earlier by mistake it refuses every Everyday action cleanly (proved, P2 and G1). If the Studio
is later rolled back to the previous code, that code keeps working on the migrated database, never publishes Everyday
membership and leaves the acceptance records untouched (proved, `test/prove-everyday-rollback.mjs`).

## Tests (revision 2): what GitHub ran and what was run locally

**GitHub** runs one check on this pull request, the *Image rights gate*: on commit `1624449` it passed (42 steps,
including the PlotArt manifest and re-pin checks, the launch guard, the search, buyers, artworks, large-artwork and
wall-size proofs, and rendered layouts at desktop, tablet and mobile widths). GitHub does **not** run the Studio
(Miniflare) suites, the migration proofs or the plotart.ie site build on pull requests.

**Locally** (cloud workspace, Miniflare 4, Chromium 1243) on commit `1624449`: `prove-migration-0042.mjs` 24/24 (new),
`prove-migration-0041.mjs` 18/18, `prove-everyday.mjs` 51/51, `prove-everyday-rollback.mjs` 6/6 (new), agreement R2 27/27,
agreement 35/35, gallery-membership 31/31, galleries-integrity 51/51, showcase 24/24, curation 18/18, gallery-automatic
32/32, placement-provenance 11/11, gallery-order 17/17, gallery-artist 33/33, galleries-waiting-ui 4/4, artist-side
B1–B4b; `prove-plotart-everyday.py` 15/15; launch guard OK (L1–L28, 36 pages); re-pin check 0 changes; plotart.ie
`prove-site` 3,458/3,458; `prove-gallery-moves` all pass; app catalogue built (no Everyday entries). Pre-existing failures
identical on main: Studio R6, G4, artist-side B5, report34 T4, retry S1, and the Python gallery-sync, gallery-membership,
gallery-curation (B4/B5), three-galleries and join proofs. The exact outputs are in PR 222.

## Relationship to Art for Businesses

Kept entirely separate (own branch and PR). Art for Business reached main at 17:00 on 15 Dec 2026; this branch was then
rebuilt on that main (Everyday's source changes replayed, every generated page and manifest pin regenerated, the launch
guard's navigation check keeping both Everyday and the "Art for Business" label). If main moves again before merging, the
same three builders (`build-plotart-galleries.py`, `plotart-standard-chrome.py`, `build-plotart-artworks.py`) and
`release/plotart-repin-manifest.py` are re-run and the guard re-checked.
