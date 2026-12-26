# PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-23

**Decision (Colin MacAulay, founder, 26 Dec 2026):** "Colin explicitly approves all four final Batch 23 illustrations for publication together: Honesty exec-84f379d7, Ecohouse exec-78ad9ed7, NuaPod exec-bf38b4aa, Sprout exec-5016d3eb. Use exact reviewed files and AI disclosure. ... Keep scope Batch 23, preserve holds and unrelated catalogue data. If Honesty needs catalogue registration use reviewed draft under existing All About Outdoors maker without altering Gila or publishing unverified fields."

Follow-up instruction (26 Dec 2026): proceed with a scoped gallery-tool extension that adds exactly one named building to one existing maker, verify no unrelated catalogue or gallery change, and use Honesty as the All About Outdoors lead so the approved image displays on the correct model while Gila stays available; the minimal sourced Honesty record is in scope; exclude unverified pricing or attributes.

**Scope:**
- Four images, each only on its own building's listing in the on-page gallery of `discovery-living-in-the-garden.html` (Garden Rooms), shown on that maker's default card, range and detail view.
- **Label:** "AI illustration", caption "AI concept illustration of one possible configuration. Design details vary."; alt text begins "AI concept illustration of one possible configuration".
- **Honesty catalogue binding:** Atlas product `recdVIxRHcL2ywdCm` (minimal sourced record: name, category, organisation, official URL, page specification; Irish availability copied from the organisation-wide evidence already on Gila; no pricing record; habitation not assessed). Published by `atlas-tools/publish-targeted-update.py` (report `atlas-tools/targeted-updates/20261226-200305-all-about-outdoors.md`), added to the gallery by `build.py --add-products --join-maker all-about-outdoors` (one building joins one existing maker; boundary check verified), and named as the All About Outdoors default lead in `lg-editorial-leads.json`. Gila (`reca6osEFyjYGJIHr`) is unchanged and stays in the range.
- **Duration:** temporary, until verified supplier images are cleared.

**Edit history (founder-stated; recorded accurately):** each published file is an edit whose only image input was one earlier PlotNua AI draft. No supplier image was ever an image-generation input. Every file carries one valid OpenAI C2PA manifest with **0 ingredients**, so the inputs are recorded from the founder's statement. The NuaPod file is a two-step edit (exec-cd43fcdf -> exec-8d2c441c -> exec-bf38b4aa); both prompts are recorded. Only the final prompts are stored in the `prompt` fields.

| ID | Maker · building | Atlas | Original (ChatGPT) | Edit input | Web asset |
|---|---|---|---|---|---|
| I1 | All About Outdoors · Honesty Timber Garden Room 4 x 4 m Apex | `recdVIxRHcL2ywdCm` | `exec-84f379d7-0750-48f1-b49f-b255b7b706b1.png` (`127e73a7f617b4e5…`) | `exec-29eac816-7294-4c49-80a8-1c444f2d4a7d.png` | `68be441f4fa2e18e.webp` |
| I2 | Ecohouse Building Systems · Eco Garden Room 3 x 3 m (Thermowood finish) | `recH01pLG7Ge59UPk` | `exec-78ad9ed7-a932-43e1-9b6d-d97cc134f2b1.png` (`0e0aec953748e774…`) | `exec-49fc5c24-baab-4c40-ba34-7cb19f0b0df8.png` | `16ba3a86c9a5cec7.webp` |
| I3 | Home Modular · Studio / Office 18 m2 (NuaPod 18 m2, one room) | `recMhBmKexZEDt9nL` | `exec-bf38b4aa-642e-4551-b0c7-5b46abec99fb.png` (`c3a052ca72bd26d3…`) | `exec-8d2c441c-1749-4867-97da-d0db1bbcd41b.png` | `25921ec9e4cc7d69.webp` |
| I4 | Sprout Pod · 2m Cedar home office | `recToZjhvh3r0TiFa` | `exec-5016d3eb-57e9-48f0-8760-fe89f148614b.png` (`44361e23f779190f…`) | `exec-18a7629f-33c3-40e4-bb41-29fad57127f5.png` | `56e8936b22dde617.webp` |

**Not approved:** the earlier drafts and the intermediate NuaPod edit (inputs only); every other card; individual maker pages; any other page, building, image, crop or derivative; Atlas changes beyond the minimal Honesty record.

**Machine-readable record:** `governance/living-garden-batch-23-use-2026-12-26.json`, pinned by SHA-256 in `atlas-tools/validate-image-provenance.js`; bound as every earlier batch (`lgUseBatch`, `FOUNDER_LG_BATCH23_CARDS` with `ai_inputs` equal to each record's `reference_inputs`).

## Recorded differences (credible model likenesses, not exact replicas)

**I1 (All About Outdoors):** source https://allaboutoutdoors.ie/product/honesty-timber-garden-room-apex-roof/
- Credible model likeness, not an exact replica.
- Front window of two sashes with 2 x 2 panes each, door with a 2 x 2 glazed upper half over vertical boards (leaf reads about 0.85 m, estimated), apex roof with purlin ends, finial and bronze-coloured gutters follow the official renders and specification.
- The side window reads 2 x 3 panes per sash (render 2 shows 1 x 3); the finial is turned rather than simply pointed; downpipes sit at the front ends of both eaves (render 2 shows both ends of one eaves side). The roof finish is illustrative: the base guide price includes no roof covering (none, bitumen shingles or steel are options).

**I2 (Ecohouse Building Systems):** source https://ecohouse.ie/product/garden-room-3x3m/
- Credible model likeness, not an exact replica.
- Vertical thermowood cladding, a deep projecting picture-frame surround, grey glazed French doors centred within it (as in the front-on render), a two-pane grey casement on the left wall with its head level with the door head, and a flat roof with a dark edge follow the official renders.
- The doors read about 1.6 m wide (estimated) against about 1.4 m in the front-on render; the left window reads large and sits towards the front half of the wall. The product is sold as 3 m x 3 m while the render files are labelled 3.0m x 3.3m (unconfirmed; probably including the projecting frame).

**I3 (Home Modular):** source https://homemodular.ie/nuapod/
- Credible model likeness, not an exact replica.
- Charcoal horizontal panels, flat roof with fascia, gutter and downpipe, a grey two-panel sliding door about 2.0 m wide and a two-light grey window set behind mid-wall on the right end wall with its sill about 1.0-1.2 m above the floor (estimated) follow the official plan and specification.
- The door centre sits about 0.3 m right of the front centre (estimated, about 56% of the frontage; the final prompt asked for 47%); the illustrative plan reads about 0.15 m left of centre. Openings are fitted 'to the approved layout for each project'; the sash side and floor height are not published. A lit, empty interior shows through the door.

**I4 (Sprout Pod):** source https://sproutpod.ie/gallery
- Credible model likeness, not an exact replica.
- Vertical cedar cladding, a flat single-pitch roof with a dark fascia, a separate tall narrow fixed light and a full-height dark glazed door right of centre divided by a cedar strip carrying a wall light, a high slot window on the side wall and a low step follow the official gallery image.
- A second front wall light sits right of the door (the gallery shows one front light); there are no wall lights beside the side slot (the gallery shows two); the step has a timber tread (the gallery step is grey). Depth and height are not published; 'Compact Office' is not a published configuration.

## Records

- Derivatives: Pillow 13.0.0, LANCZOS 1200 × 900, WebP quality 86, method 6; the Sprout original (3:2) is centre-cropped to 4:3 first.
- Supplier permission: NOT_GRANTED for all four.
- Census: `prove-atlas-a.mjs` scope-limited reads 1,528 -> 1,529 (the Honesty organisation-wide Irish availability read).
