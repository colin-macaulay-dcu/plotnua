# PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-1

**Decision (Colin MacAulay, founder, 22 Dec 2026):** "Colin approves publishing all nine illustrations from the existing Living in the Garden Batch 1 preview as shown, including their temporary use on the three Garden Homes tiles. The configuration uncertainties for KODA Loft, Ecohouse and THE HOP are accepted for temporary use as illustrations. Replace the illustrations individually as verified supplier images are cleared for publication."

**Scope:** each image on its own building's listing in the on-page gallery of `discovery-living-in-the-garden.html`, in the collection shown below. That covers the gallery tile, the maker range and the building detail. Each carries the "AI illustration" label and the caption "AI concept illustration. Design details may vary. Supplier-approved imagery pending.". The three Garden Homes uses are temporary.

**Not approved:** Any other page, building, image, crop or derivative. Atlas changes.

**Machine-readable record:** `governance/living-garden-batch-1-use-2026-12-22.json`, pinned by SHA-256 `37b28742620af0a2f2ac78c3ffb96b5d238f1d22e3a090fcfd085deb8839ac03` in `atlas-tools/validate-image-provenance.js`. Check P16 binds each file to its own building and collection (`lgUseB1`). P5, P6 and P8 bind each file to its provenance record through `FOUNDER_LG_BATCH1_CARDS`.

| ID | Collection | Maker · building | Atlas | Approved file | Original (ChatGPT) | Web asset |
|---|---|---|---|---|---|---|
| H1 | Garden Homes | All In One Cabins · The Bofin (One Bed Cabin) | `recO17811xKx4D2d8` | `H1-bofin.jpg` | `exec-b9c033ee-6f8b-4874-8cfc-385c7c5afd8a.png` (SHA-256 `8c53272e6b3b2893…`) | `0f8ca724fb229c6c.webp` |
| H2 | Garden Homes | All About Outdoors · Van XL Family Timber Cabin | `recPRGtH0ycJzbxYw` | `H2-van-xl.jpg` | `exec-f9d907c3-a2a6-4fe8-adcf-9b84c8d1a2d8.png` (SHA-256 `86553f3f2ae0b1a4…`) | `ee564ebdf2bc1aba.webp` |
| H3 | Garden Homes | Kodasema · Kodasema KODA Loft | `recQD8jUOrgNw8sX4` | `H3-koda-loft.jpg` | `exec-d93d7b5a-aed5-4bd7-abe4-1dcc8f931196.png` (SHA-256 `e8639cfc90ce157e…`) | `3d40ebf5a0842565.webp` |
| R1 | Garden Rooms | All About Outdoors · Gila Timber Cabin Home | `reca6osEFyjYGJIHr` | `R1-gila.jpg` | `exec-dc39faa1-bbc9-4123-a616-b51982d8b23c.png` (SHA-256 `3f3a638fbf8aa368…`) | `54779e036870e262.webp` |
| R2 | Garden Rooms | Ecohouse Building Systems · Eco Garden Room 3 x 3m | `recH01pLG7Ge59UPk` | `R2-ecohouse-3x3.jpg` | `exec-f481723f-27ed-49d2-bd0a-d7348b29bd46.png` (SHA-256 `c75b8f418786ff34…`) | `4224e1b1e62b2b32.webp` |
| R3 | Garden Rooms | Timber Living · Havana Garden Office Cabin | `rec3GvJzP3GvAZYPk` | `R3-havana.jpg` | `exec-a338b9ee-6bf5-489c-bbfa-65f71c191fa0.png` (SHA-256 `67b299bca7f17487…`) | `b6444c500ae481f3.webp` |
| R4 | Garden Rooms | Elevate Modular · The Ember Garden Room | `rechlK4GR8rJceNhR` | `R4-ember.jpg` | `exec-3b5e182a-f9db-4266-acad-29ce348eed6c.png` (SHA-256 `92b6ddc7ca83dec1…`) | `c0b66af14907415e.webp` |
| R5 | Garden Rooms | Garden Solutions 4U · Garden Solutions 4U — THE HOP 10ft x 8ft | `recW0YAPA867cz0GC` | `R5-the-hop.jpg` | `exec-8e48c618-bb01-40ed-b458-6cc7cce2e6ae.png` (SHA-256 `a5f2139871c38397…`) | `1424617d786297a1.webp` |
| R6 | Garden Rooms | MCD Garden Sheds · MCD Apex Cabin | `recbCzoK4cORY3W4c` | `R6-mcd-apex.jpg` | `exec-3c345149-2b2e-4e17-b943-4609500d89ec.png` (SHA-256 `2e1bb34a1830e00b…`) | `580dee3cae0c3b9c.webp` |

**Generation:** OpenAI ImageGen in ChatGPT, 22 Dec 2026, 09:06 to 09:10 UTC.
- Each original carries a valid OpenAI C2PA manifest: created, trainedAlgorithmicMedia, 0 ingredients.
- Each approved JPEG is a same-size export of its original. Matching was visual: mean pixel difference under 0.4 against more than 33 for every other file.
- Each prompt is stored word for word in `image-provenance-records.json` (`reference_inputs: []`). **Correction, 22 Dec 2026:** the records first stored only the review-sheet "Generation brief" and described it as the exact final prompt. Each prompt actually sent embedded that brief within shared format, framing, lighting and exclusion instructions. The nine `prompt` fields now hold the full prompts, from `PlotNua-Batch-1-Exact-ImageGen-Prompts.json` (supplied by Colin MacAulay). Images, originals, placements and the pinned decision record are unchanged.

**Derivatives:** Pillow 13.0.0 from the approved JPEG: LANCZOS to 1200 × 900, WebP quality 86, method 6, no crop.

**Accepted uncertainties (temporary use as illustrations):**
- **KODA Loft:** drawn to the US Loft Classic dimensions; the Irish/EU specification is unconfirmed.
- **Ecohouse 3 × 3 m:** the supplier's files are named 3.0 × 3.3 m, and the roof form is unverified.
- **THE HOP 10 × 8 ft:** the exact-size exterior is unverified.

**Supplier permission:** NOT_GRANTED for all nine.

**Replacement:** the build (`atlas-tools/prototypes/garden-buildings/lg-tile-illustrations.json`, applied by `build.py`) places each illustration only while its building has no cleared image of its own. A supplier image cleared for that building replaces it on the next build. Each file and record can then be retired individually.

**Atlas:** unchanged.

**Withdrawal, 23 Dec 2026 (PN-FDR-2026-12-23-VAN-XL-WITHDRAWN):** H2 Van XL Family Timber Cabin (`recPRGtH0ycJzbxYw`, `ee564ebdf2bc1aba.webp`) has been withdrawn by the founder because it materially differs from the supplier's published exterior. Eight illustrations remain. The machine-readable record moves H2 to `withdrawn`, and its SHA-256 pin is updated (previously `855f18fcc9d5b309…`).

**Withdrawal, 24 Dec 2026 (PN-FDR-2026-12-24-LG-AI-WITHDRAWALS-3):** 6 item(s) withdrawn by the founder after the visual accuracy audit: `recW0YAPA867cz0GC` Garden Solutions 4U — THE HOP 10ft x 8ft (`1424617d786297a1.webp`); `recbCzoK4cORY3W4c` MCD Apex Cabin (`580dee3cae0c3b9c.webp`); `rechlK4GR8rJceNhR` The Ember Garden Room (`c0b66af14907415e.webp`); `recH01pLG7Ge59UPk` Eco Garden Room 3 x 3m (`4224e1b1e62b2b32.webp`); `reca6osEFyjYGJIHr` Gila Timber Cabin Home (`54779e036870e262.webp`); `rec3GvJzP3GvAZYPk` Havana Garden Office Cabin (`b6444c500ae481f3.webp`). The machine-readable record moves them to `withdrawn` and is re-pinned (previously `02c3b52f78bf79d5…`).

**Withdrawal, 24 Dec 2026 (PN-FDR-2026-12-24-LG-AI-WITHDRAWALS-3):** `recW0YAPA867cz0GC` Garden Solutions 4U — THE HOP 10ft x 8ft (`1424617d786297a1.webp`); `recbCzoK4cORY3W4c` MCD Apex Cabin (`580dee3cae0c3b9c.webp`); `rechlK4GR8rJceNhR` The Ember Garden Room (`c0b66af14907415e.webp`); `recH01pLG7Ge59UPk` Eco Garden Room 3 x 3m (`4224e1b1e62b2b32.webp`); `reca6osEFyjYGJIHr` Gila Timber Cabin Home (`54779e036870e262.webp`); `rec3GvJzP3GvAZYPk` Havana Garden Office Cabin (`b6444c500ae481f3.webp`) withdrawn by the founder after the visual accuracy audit. Provenance record and pinned card removed; the listing is text-only on Living in the Garden and, where used, on the Your Plot shortlist. The image file is kept on disk for now (deletion is a separate step).

**Withdrawal, 24 Dec 2026 (PN-FDR-2026-12-24-LG-AI-WITHDRAWALS-2):** `recQD8jUOrgNw8sX4` Kodasema KODA Loft (`3d40ebf5a0842565.webp`); `recO17811xKx4D2d8` All In One Cabins The Bofin (One Bed Cabin) (`0f8ca724fb229c6c.webp`) has been withdrawn by the founder after the visual accuracy audit. The machine-readable record moves it to `withdrawn` and is re-pinned (previously `650440cb786cf5e0…`).
