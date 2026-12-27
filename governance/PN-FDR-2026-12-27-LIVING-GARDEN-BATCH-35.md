# PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-35

**Decisions (Colin MacAulay, founder, 27 Dec 2026):**

1. "Founder approval granted for Batch 35. 1. Publish the corrected Van XL and Bofin Type A AI illustrations following provenance and C2PA validation. … 4. Preserve all existing publication holds, provenance requirements and imagery disclosures."
2. After it emerged that another session's Batch 34 had already published different Van XL and Bofin images: "1. Van XL: replace Batch 34 with the approved Batch 35 illustration. 2. Bofin: retain Batch 34. Retire the duplicate Batch 35 illustration. 3. Concept Modular: proceed with Signature Cabin 36 m² as the representative building. Resolve the horizontal louvre correction before publication and retain the supplier specification caveats."

## Published: H35-1, Van XL (replaces Batch 34's H34-2)
| Atlas | Original | sha256 | Web file |
|---|---|---|---|
| All About Outdoors Van XL Family Timber Cabin `recPRGtH0ycJzbxYw` | `van-xl-corrected.png` | `4cb288ad…43a1` | `assets/img/c9408dde3a06f1b4.webp` |

**Placement and labelling**
- On its own building only, in Garden Homes on `discovery-living-in-the-garden.html`, labelled "AI illustration".
- Caption: "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
- A range-level concept, temporary until a verified supplier image is cleared. Not a supplier photograph or an exact, manufacturer-approved model.

**What the image shows**
- A corner porch opening onto both the gable end and the long side, with a part-glazed single door and two-pane windows under it.
- A window on the visible long side.
- It follows the supplier's CAD renders and 3D plan where the supplier's hero image conflicts with them.

**Unconfirmed:** the shingle roof (an option), the exact scale and the walls not shown.

**Provenance**
- Package `PlotNua-Batch-35-Review-Handoff-2026-12-27.zip`, Drive `1dKTpI4sZbIArwp0LT9TBf3e4h5DJ_FZ8`, zip SHA-256 `51e753d7…e8a5`.
- The prompt is EXACT and text-only (`reference_inputs: []`), and is stored word for word in `image-provenance-records.json`.
- C2PA (c2pa-python 0.39.1): issuer OpenAI OpCo, LLC; trainedAlgorithmicMedia; signed 2026-12-27T12:51:12Z; 0 ingredients; Valid, with status `signingCredential.untrusted` (the signer is not on the local trust list).
- Web derivative: Pillow 13.0.0, LANCZOS 1200×900, WebP q86, method 6.
- Supplier permission is NOT_GRANTED (IPO-008).

**Batch 34's H34-2 removed** (`01bbe600c8526838.webp`), following the precedent of `PN-FDR-2026-12-23-VAN-XL-WITHDRAWN`:
- removed together: page image, build input, provenance record, pinned card and file;
- `governance/living-garden-batch-34-use-2026-12-27.json` keeps H34-2 under `withdrawn` and is re-pinned;
- the page was rebuilt with `build.py --apply-illustrations --withdraw recPRGtH0ycJzbxYw` (new): only that building's image changed;
- the `--from-page` round trip is byte-identical.

## Retired: H35-2, Bofin
- `bofin-type-a.png` (`c63b4225…828c5b`) was never published or hosted.
- The Bofin keeps Batch 34's `a57b37081c4b3f26.webp`.
- The retirement is recorded under `retired` in `governance/living-garden-batch-35-use-2026-12-27.json`.

## Held: H35-3, Concept Modular Signature Cabin 36 m² (`recqsw7UCWcnwUwas`)
Signature Cabin 36 m² is Concept Modular's representative building. The two dead products were held under `PN-FDR-2026-12-27-CONCEPT-MODULAR-HOLD`, now live.

**First generation, not published:**
- File `concept-modular-signature-36.png`, sha256 `d075bb00…74a3`.
- Package `PlotNua-Batch-35-Signature-36-Review-Handoff.zip`, Drive `1By8cQaQDZVsQ_fYQfAdi0AHDEkKD98e2`, zip SHA-256 `bd32c37b…2a00`.
- C2PA: OpenAI, signed 2026-12-27T14:32:25Z, 0 ingredients, Valid.

**Why it is held:** it shows vertical timber louvre screens, but the supplier's render has horizontal slats. The founder directed that the horizontal louvre correction be resolved before publication. A corrected brief has been returned for generation.

**Supplier caveats to keep on the eventual record:**
- The supplier's floor plan (11500 × 3300) shows a 700 mm end window and does not draw the terrace. Its render and page text describe a fully glazed end and a "covered slatted terrace".
- Furnishings, lights and exact scale are illustrative.
