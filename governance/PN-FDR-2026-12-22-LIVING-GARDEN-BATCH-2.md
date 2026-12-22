# PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2

**Decision (Colin MacAulay, founder, 22 Dec 2026):** "Colin approves B1-aurora.jpg, B2-concept-office.jpg, B5-dreux.jpg and B6-the-lagan.jpg for temporary use as labelled AI illustrations on the main Living in the Garden overview grid."

**Scope:**
- **Where:** each image goes on its own building's listing in the on-page gallery of `discovery-living-in-the-garden.html`, in Garden Rooms only. That listing is the overview card; the same image also shows in that building's range and detail views on this page.
- **Label:** each carries "AI illustration" and the caption "AI concept illustration. Design details may vary. Supplier-approved imagery pending.".
- **Duration:** temporary.
- **Not in this phase:** the individual maker pages.

**Not approved:** B3-doolin.jpg, B4-green-retreats-g2.jpg, B7-waltons-classic.jpg and B8-sweden-c.jpg; individual maker pages; any other page, building, image, crop or derivative; Atlas changes.

**Machine-readable record:** `governance/living-garden-batch-2-use-2026-12-22.json`, pinned by SHA-256 `37aa7071da7819d8ea45c5c6ea7a4aafb30ee835cf7901db8cdbab0c93dd7452` in `atlas-tools/validate-image-provenance.js`. P16 binds each file to its own building and collection (`lgUseBatch`). P5, P6 and P8 bind each file to its provenance record through `FOUNDER_LG_BATCH2_CARDS`.

| ID | Maker · building | Atlas | Approved file | Original (ChatGPT) | Web asset |
|---|---|---|---|---|---|
| B1 | Berko Pod Systems Ltd · Berko Pod Systems — The Aurora Garden Room | `recOouN9E03OAvBh4` | `B1-aurora.jpg` | `exec-9d9d1d53-a93d-4c75-8676-c0c6cac70c6d.png` (SHA-256 `716c168a5be7f2c9…`) | `8990a0b83e540472.webp` |
| B2 | Bertilo · Concept Office | `recv567ypoUWHSHgD` | `B2-concept-office.jpg` | `exec-3fc1aa2c-f96b-4821-98b7-3183f5d9f159.png` (SHA-256 `6f6422b3ab03d5c7…`) | `cec3a937ec1a3022.webp` |
| B5 | Quick-Garden · DREUX Garden Office 4 × 4 | `recsp5WcfaTUUPUEe` | `B5-dreux.jpg` | `exec-30ab2d04-5cf5-48c0-8d4a-1c0831abee40.png` (SHA-256 `e7ff456164251412…`) | `5f987e5961dc06b4.webp` |
| B6 | Total Garden Rooms · Total Garden Rooms — The Lagan | `rectLIGqPbuuTcz1f` | `B6-the-lagan.jpg` | `exec-aa81b076-4e74-4369-bfd1-54b6c993ac3b.png` (SHA-256 `5c55a4aebd48124f…`) | `f3616077b792390a.webp` |

**Generation:**
- OpenAI ImageGen in ChatGPT, 22 Dec 2026.
- Each original carries a valid OpenAI C2PA manifest: created, trainedAlgorithmicMedia, 0 ingredients.
- Each approved JPEG is a same-size export of its original. Visual match: mean pixel difference under 0.4, against more than 34 for every other file.
- Prompts are stored word for word from `PlotNua-Batch-2-ImageGen-Manifest.json`, which records no image inputs (`reference_inputs: []`).

**Derivatives:** Pillow 13.0.0 from the approved JPEG: LANCZOS to 1200 × 900, WebP quality 86, method 6, no crop.

**Supplier permission:** NOT_GRANTED for all four.

**Replacement:** `atlas-tools/prototypes/garden-buildings/lg-tile-illustrations.json` (applied by `build.py`) places each illustration only while its building has no cleared image of its own. A supplier image cleared for that building replaces it on the next build.

**Atlas:** unchanged.
