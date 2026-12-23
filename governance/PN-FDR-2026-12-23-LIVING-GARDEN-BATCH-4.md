# PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-4

**Decision (Colin MacAulay, founder, 23 Dec 2026):** "Colin has approved both text-only Batch 4 replacements for production: Brava (3fa8c2b9ec9eb295.webp) and Garden Office Solutions 12.5 m² (226ea9ea29424082.webp), reviewed on preview/living-garden-batch-4-text-only at 53515c6a."

**Not part of this decision:**
- Green Retreats G2, Zomes ZomeOffice and Modular House The Living.
- The earlier reference-sheet generations of these two cards (`5b4e78321d122faf.webp`, `7d4d29c8ba1fc9e9.webp`). Their ImageGen calls included the supplier reference sheet (`num_last_images_to_include: 1`). They stay unreleased on `preview/living-garden-batch-4-ai-tiles` (c800251a) as the review record.

**Scope:**
- **Where:** each image goes on its own building's listing in the on-page gallery of `discovery-living-in-the-garden.html` (Garden Rooms). That listing is the overview card; the same image also shows in that building's range and detail views on this page.
- **Label:** "AI illustration", with the caption "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
- **Duration:** temporary.
- **Not in this phase:** the individual maker pages.

**Not approved:**
- Any other card.
- Individual maker pages.
- Any other page, building, image, crop or derivative.
- Atlas changes.

**Machine-readable record:** `governance/living-garden-batch-4-use-2026-12-23.json`.
- It is pinned by SHA-256 `17ed21931c46d85f6ee561a802ef8679924de521392325140545ece40de7b405` in `atlas-tools/validate-image-provenance.js`.
- P16 binds each file to its own building and collection (`lgUseBatch`).
- P5, P6 and P8 bind each file to its provenance record through `FOUNDER_LG_BATCH4_CARDS`.
- `depicts_named_product` stays true (each image depicts the named building) under this founder card exception. `reference_inputs` is empty.

| ID | Maker · building | Atlas | Original (ChatGPT) | Web asset |
|---|---|---|---|---|
| D1 | Lasita Maja · Brava | `rec8F9RgkYuSmG5OH` | `exec-c3cd45e4-7476-4069-b7be-2ebbcce0fa9d.png` | `3fa8c2b9ec9eb295.webp` |
| D2 | Garden Office Solutions · Garden Office Solutions Garden Room 12.5m² | `recKHXaApIugjOKti` | `exec-35b69c94-4fad-478f-9924-0561c7e8a09a.png` | `226ea9ea29424082.webp` |

## Visual check: recorded differences (from the supplier comparison)

**D1 (Lasita Maja):** source Lasita render and KJ plan, https://lasita.com/products-gb/brava
- Setting: plain lawn and hedges, without the render's furniture, planting and paved path (as briefed).
- Roof edge: a thin grey membrane edge shows above the timber fascia.
- Canopy: the 2.5 m canopy reads shallower from the oblique front-left view; its geometry is consistent with the brief.
**D2 (Garden Office Solutions):** source Garden Office Solutions renders and plan, https://gardenofficesolutions.ie/garden-room-12-5m2
- Setting: a stone-slab path across plain lawn rather than the render's gravel path and planting (as briefed).

## Generation and records

**Generation:**
- OpenAI ImageGen in ChatGPT, 23 Dec 2026, each in a new conversation with no uploaded or earlier images in context.
- Each original carries a valid OpenAI C2PA manifest: created, trainedAlgorithmicMedia, 0 ingredients.
- The prompts are stored word for word from `PlotNua-Batch-4-Text-Only-Generation-Record.json`.

**Derivative:** made with Pillow from each original PNG: LANCZOS resize to 1200 × 900, WebP quality 86, method 6, no crop.

**Supplier permission:** NOT_GRANTED.

**Atlas:** unchanged.
