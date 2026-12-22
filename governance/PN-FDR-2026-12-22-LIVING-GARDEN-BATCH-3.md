# PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-3

**Decision (Colin MacAulay, founder, 22 Dec 2026):** "Colin approves these four previewed AI illustrations for temporary use on the main Living in the Garden overview grid: C1 Lugarde Antwerp — bb2d62b423256a85.webp; C4 X-Gen X-Cosmo — 929b0daa410782c0.webp; C3 Koto Niwa — f726e617622187b4.webp; C5 Osses Model XII — 61b209e0c15e3d35.webp."

**Not part of this decision:** C6 Outdoor Living Nova, C7 Zomes ZomeOffice and C2 Modular House The Living.

**Scope:**
- **Where:** each image goes on its own building's listing in the on-page gallery of `discovery-living-in-the-garden.html` (Garden Rooms). That listing is the overview card; the same image also shows in that building's range and detail views on this page.
- **Label:** each carries "AI illustration" and the caption "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
- **Duration:** temporary.
- **Not in this phase:** the individual maker pages.

**Not approved:**
- Any other card.
- Individual maker pages.
- Any other page, building, image, crop or derivative.
- Atlas changes.

**Machine-readable record:** `governance/living-garden-batch-3-use-2026-12-22.json`.
- It is pinned by SHA-256 `f0afe6e5e9f9dbaf4549f38ce53dbaa9b93216c42ad226e4503807895410530b` in `atlas-tools/validate-image-provenance.js`.
- P16 binds each file to its own building and collection (`lgUseBatch`).
- P5, P6 and P8 bind each file to its provenance record through `FOUNDER_LG_BATCH3_CARDS`.

| ID | Maker · building | Atlas | Approved file | Original (ChatGPT) | Web asset |
|---|---|---|---|---|---|
| C1 | Lugarde · Garden Room Antwerp | `rec4Ze6W85ZIfsAMp` | `C1-antwerp-v1.jpg` | `exec-ce8abe48-bb99-4d7e-910d-b79e5b144146.png` | `bb2d62b423256a85.webp` |
| C4 | X-Gen Homes · X-Gen X-Cosmo | `recNxBcnoVpaO4u4o` | `C4-x-cosmo-v1.jpg` | `exec-b434607e-d916-4006-8857-6c4159e6c973.png` | `929b0daa410782c0.webp` |
| C3 | Koto · Koto Niwa Cabin | `rec63ZXToYnHjdZTk` | `C3-niwa-v3.jpg` | `exec-68618e84-7003-4440-a3ac-22ef58e02fe8.png` | `f726e617622187b4.webp` |
| C5 | Osses Group · Garden Office – Model XII | `recFsExBA8KV2lgXo` | `C5-osses-model-xii-v3.jpg` | `exec-6d4a4637-7473-4d64-8477-43fb025565f0.png` | `61b209e0c15e3d35.webp` |

## Visual check: recorded differences (from the comparison sheets)

**C1 Lugarde Garden Room Antwerp**
- **Sources:** the Lugarde P43 render and photo; https://lugarde.com/en/product-range/garden-rooms/garden-room-antwerp
- **Finial:** noticeably larger than the photo's small round finial. The render shows none.
- **Window:** the single PX37 window is kept out of view, because no official view shows which wall it is on.

**C4 X-Gen X-Cosmo**
- **Sources:** the X-Cosmo renders; https://www.x-genhomes.com/product-page/x-cosmo
- **Fascia:** thinner than the renders' deep dark fascia. The LED line is left out, as briefed.
- **Glazing:** one render shows a dark column between two runs of glazing. The illustration has one continuous run.
- **Ends and size:** the renders barely show the end walls, and the tile names no size (15–30 m² on the page).

**C3 Koto Niwa Cabin (v3)**
- **Source:** the credited photograph `Koto-Niwa-7.jpg`; https://koto.co.uk/koto-niwa-cabin
- **Gable:** only mildly asymmetric (the eaves sit at different heights).
- **Size:** the tile names no size.

**C5 Osses Garden Office – Model XII (v3)**
- **Source:** the photos under the Model XII heading; https://ossesgroup.eu/available-immediately
- **Accent band:** about 4.6% of the building's height, against about 6%. The warm amber timber colour matches.
- **Panels:** darker blue-grey with fine continuous ribs, rather than mid slate-grey panels in a visible grid.

## Generation and records

**Generation:**
- OpenAI ImageGen in ChatGPT, 22 Dec 2026.
- Each original carries a valid OpenAI C2PA manifest: created, trainedAlgorithmicMedia, 0 ingredients.
- The prompts are stored word for word from `PlotNua-Batch-3-ImageGen-Manifest.json` (C1, C4) and `PlotNua-Batch-3-Follow-Up-ImageGen-Manifest.json` (C3, C5). No image inputs were used.

**Derivatives:** made with Pillow 13.0.0 from the approved JPEG: LANCZOS resize to 1200 × 900, WebP quality 86, method 6, no crop.

**Supplier permission:** NOT_GRANTED for all four.

**Replacement:** `lg-tile-illustrations.json` places each illustration only while its building has no cleared image. A cleared supplier image replaces it on the next build.

**Atlas:** unchanged.
