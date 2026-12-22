# PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2C

**Decision (Colin MacAulay, founder, 22 Dec 2026):** "Colin approves these two temporary AI illustrations for the main Living in the Garden overview grid: Waltons Classic 3 × 3 m — B7-waltons-classic-v2.jpg → 5f3fd7cd74c3d4d6.webp; Hansa24 Sweden C G0267 — B8-sweden-c-v3.jpg → 923057eb980c3c47.webp."

**Held:** Green Retreats G2 (`B4-green-retreats-g2-v3.jpg` → `b93c3171bb84da31.webp`). It stays held until one of these ties the exterior to the 2.8 × 2.7 m variant:
- an official image;
- a dimensioned drawing;
- supplier confirmation.

**Supersedes:** the unreleased candidates of PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2B. Their release was cancelled before production, and none of those files was published.

**Scope:**
- **Where:** each image goes on its own building's listing in the on-page gallery of `discovery-living-in-the-garden.html`, in the collection shown below. That listing is the overview card; the same image also shows in that building's range and detail views on this page.
- **Label:** each carries "AI illustration" and the caption "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
- **Duration:** temporary.
- **Not in this phase:** the individual maker pages.

**Not approved:**
- Green Retreats G2.
- Individual maker pages.
- Any other page, building, image, crop or derivative.
- Atlas changes. The Waltons price stays in the separate Atlas check.

**Machine-readable record:** `governance/living-garden-batch-2c-use-2026-12-22.json`.
- It is pinned by SHA-256 `4385947e410b8814ef612b86603a438e86c3932e01394a9040c558da1a2f9f33` in `atlas-tools/validate-image-provenance.js`.
- P16 binds each file to its own building and collection (`lgUseBatch`).
- P5, P6 and P8 bind each file to its provenance record through `FOUNDER_LG_BATCH2C_CARDS`.

| ID | Collection | Maker · building | Atlas | Approved file | Original (ChatGPT) | Web asset |
|---|---|---|---|---|---|---|
| B7 | Garden Rooms | Waltons · The Classic Insulated Garden Room 3m x 3m | `recwjSM2Fzqi1ZWB3` | `B7-waltons-classic-v2.jpg` | `exec-766187e8-d0dd-4432-9c43-f58d7a7c69aa.png` | `5f3fd7cd74c3d4d6.webp` |
| B8 | Garden Homes | Hansa24 Group · One Bedroom Log Cabin Sweden C | `recxZcEXwgG0z2Oj8` | `B8-sweden-c-v3.jpg` | `exec-67ed2dce-e600-4623-97dd-5c087a53085f.png` | `923057eb980c3c47.webp` |

## Visual check: recorded differences

Both images were compared side by side with the official supplier visuals under the standing workflow. Neither differs materially. The visible differences, as recorded in the revised approval list, are below.

**B7 Waltons Classic 3m x 3m**
- **Sources:**
  - Waltons' 3m x 3m product image (front and left side).
  - The "Classic Home Office 3m x 3m" image.
  - https://www.waltons.co.uk/products/the-classic-insulated-garden-room (3m x 3m option).
- **Wider timber section:** the plain section between the doors and the left front corner is wider than on the official building, about a third of the front.
  - This puts the doors just right of centre. On the official building they sit left of centre, with only a narrow strip beside them.
  - It is a proportion difference, not an extra or missing opening.
- **Soffit downlights:** they match Waltons' own image.

**B8 Hansa24 Sweden C G0267**
- **Sources:**
  - Summerhouse24 G0267 renders 01 and 02.
  - The dimensioned plan (image 08).
  - https://summerhouse24.ie/one-bedroom-log-cabin-sweden-c-g0267/.
- **Hidden walls:** the view is from the front right, so the left gable (two tall windows) and the rear wall are out of sight and not checked. Nothing shown conflicts with the plan.
- **Roof pitch:** it reads similar to the official renders. Both look lower than the stated 35°.
- **Door position:** it sits slightly left of the middle.

## Generation and records

**Generation:**
- OpenAI ImageGen in ChatGPT, 22 Dec 2026.
- Each original carries a valid OpenAI C2PA manifest: created, trainedAlgorithmicMedia, 0 ingredients.
- The prompts are stored word for word from `PlotNua-Batch-2b-Visual-Correction-Manifest.json`. No image inputs were used.

**Derivatives:** made with Pillow 13.0.0 from the approved JPEG: LANCZOS resize to 1200 × 900, WebP quality 86, method 6, no crop.

**Supplier permission:** NOT_GRANTED for both.

**Waltons price:** the card's "£7,049.99 kit price" comes from Atlas. It stays in the separate Atlas price check and is unchanged here.

**Replacement:** `lg-tile-illustrations.json` (applied by `build.py`) places each illustration only while its building has no cleared image. A cleared supplier image replaces it on the next build.

**Atlas:** unchanged.
