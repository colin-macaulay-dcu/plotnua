# PN-FDR-2026-12-20-MODERN-IMAGE-BATCH-1

**Decision-maker:** Colin MacAulay (founder) · **Date:** 20 December 2026 · **Status: APPROVED images; publication through the release workflow only**

## Instruction

Implement the approved PlotNua garden-room images from Batch 1, reviewed on 20 December 2026:

1. Loghouse ECO Garden Room 3.0 × 3.0 m (External Rendering) uses `exec-e4603aaf-dece-42f1-ac13-e08ae069c464.png`. It replaces the PlotNua brand-mark fallback on Atlas record `recGGEJJyaWnXwpfY`.
2. Sprout Pod Garden Room 6.0 × 3.0 m uses `exec-8809be0c-e291-4b5e-9abe-f90cd2eba682.png`. It replaces "Image to follow" on card `sprout-pod-6x3-anthracite`.
3. The compact Sprout Pod image `exec-26eae1cc-31db-4955-994b-d97d0840628f.png` is visually approved. If its prompt cannot be confirmed as 3.0 × 3.0 m or 3.0 × 2.0 m, it stays pending.

Every updated card carries the visible "AI illustration" label and the caption "AI concept illustration. Design details may vary. Supplier-approved imagery pending."

## Provenance

- **Generation:** OpenAI ImageGen in ChatGPT, 20 Dec 2026, from **text prompts only**.
  - The prompt recorded for each image is the verbatim text in `prompts_1.json`. That file is PN-IMG-B1-2026-12-19 revision 1, SHA-256 `d612f90919135058dce8be18b9251597eaa97657c1feb5f3d342f976f55213e7`.
  - The founder pasted those prompts into ChatGPT. ChatGPT's own copy of the submitted prompt was not exported, so `prompt_basis.status` is `PREPARED_PROMPT_TEXT_FOUNDER_PASTED`.
- **Credentials:** each original carries an OpenAI C2PA credential (trainedAlgorithmicMedia) with 0 ingredients.
- **Hashes:** each original's SHA-256 was checked on the founder's Mac and in the build workspace.
- **Derivatives:** Pillow 13.0.0, LANCZOS 1536×1024 → 1200×800, WebP q86 m6, no crop.

| Original | Card | Original SHA-256 | WebP | WebP SHA-256 |
|---|---|---|---|---|
| exec-e4603aaf-dece-42f1-ac13-e08ae069c464.png | recGGEJJyaWnXwpfY | `446c107ce951f9adf56119f8759eaad56ae7c09ef0526d79890573d34326d1ed` | `assets/img/d9556d177f20e1d7.webp` | `d9556d177f20e1d707ae5d091299c5cdb3a4baf9f2ef5bb6d3069f623479f9ab` |
| exec-8809be0c-e291-4b5e-9abe-f90cd2eba682.png | sprout-pod-6x3-anthracite (Atlas ref rec65Ty3MUeC4ymAn) | `b6d580460b85a0fe7d5689c8df7ef51005fdb9afe9dcb028a764e89fb09f33e7` | `assets/img/8115c15e8df0b17f.webp` | `8115c15e8df0b17f0e57f2b7a8264a9206c738d15f9700b7f1ff6e818cd67173` |

## Held

`exec-26eae1cc-31db-4955-994b-d97d0840628f.png` (SHA-256 `7c0520e614d6e52ac574d439432d1d10ded3d0d37c295b217b2beb2576856735`) is **pending**.

- `review-2026-12-20.json` records its prompt only as a candidate "to confirm".
- `prompts_2.json` holds only conditional regeneration prompts.
- Neither file settles whether the 3 × 3 m or the 3 × 2 m prompt produced it.
- File timestamps don't settle it either: the generation order doesn't match the requested order.

The Sprout Pod 3 × 3 m and 3 × 2 m cards are unchanged.

## Guard

`FOUNDER_BATCH1_CARDS` in `atlas-tools/validate-image-provenance.js` pins, for each card:
- the WebP and original SHA-256 and the asset path
- the Atlas id or card key
- the product-card surface and the exact caption
- an empty `reference_inputs`
- permission NOT_GRANTED
