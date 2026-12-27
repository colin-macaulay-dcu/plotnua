# PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-33

**Decision (Colin MacAulay, founder, 27 Dec 2026):** "I approve the KODA Loft and The Living 32 m² illustrations as labelled AI concepts. Implement option B for Kodasema: establish a narrow targeted update to correct the European product link and dimensions without refreshing unrelated catalogue records. Retain the Modular House window specification caveat. … Keep Van XL on hold pending its corrected illustration."

## Images
Each image is placed on its own building only, on `discovery-living-in-the-garden.html` (Garden Homes), and is labelled "AI illustration". Caption: "AI concept illustration. Design details may vary. Supplier-approved imagery pending." Both images are range-level concepts and temporary until a verified supplier image is cleared. Neither is a supplier photograph or an exact, manufacturer-approved model.

| Item | Atlas | Original | sha256 | Web file |
|---|---|---|---|---|
| H33-1 | Kodasema KODA Loft `recQD8jUOrgNw8sX4` | `kodasema-concept.png` | `85a875a6…784d` | `assets/img/7d01d452533f5aeb.webp` |
| H33-2 | Modular House The Living 32 m² `recFImuDiFZK3BRWe` | `modular-house-concept.png` | `1266a097…62c8` | `assets/img/dc2ac44b221bd8de.webp` |

**Held:** All About Outdoors Van XL (`van-xl-concept.png`, `8787906c…f234`). The visible right wall has no windows, but the supplier plan shows living-room windows there.

## Modular House window-specification caveat
- The supplier's configurator overview states "2× windows + French door".
- Its glazing details list:
  - a French door 1600×2100;
  - three windows 700×2100 with top-hung casements;
  - a bathroom window 600×600.
- The illustration shows two tall windows, the French doors and the end-wall bathroom window.
- Window count and placement are unconfirmed; placement is estimated from the floor plan.
- The caveat is recorded in the provenance record and the use record.

## KODA Loft: European mapping (option B)
**Atlas changes, 27 Dec 2026, at the founder's direction:**
- Product URL changed from `https://kodasema.com/us/` (the US home page, US "KODA Loft Classic", about 7.44 × 3.94 × 3.99 m) to `https://kodasema.com/en/koda-loft/`.
- The Description's dimensions sentence and the External Dimensions value (`reckKroNceRo2ZZMJ`) now carry the EU figures: L7226 × W3930 × H4000 mm.
- New Source `reciiK81coshhsZhS` ("Kodasema — KODA Loft product page (EU)") replaces the product-level link to the shared homepage source. The homepage source stays linked to the feature values and pricing.
- The price record is unchanged.

**Published by `atlas-tools/publish-targeted-home-update.py`** (new, narrow):
- It runs the Additional Home generator's own code on a scoped snapshot.
- It takes only `productUrl`, `sources` and `description` for the one product, and refuses if any other field would change.
- A tamper test confirms the refusal: an altered Irish availability is refused.
- Every other record and header field, including `generated`, is unchanged.
- Report: `atlas-tools/targeted-updates/20261227-094703-additional-home-recQD8jUOrgNw8sX4.md`.

**Page:** `build.py --apply-illustrations --refresh-home recQD8jUOrgNw8sX4` (new, narrow).
- It rebuilds that one home's `url` and `desc` with `homes_data()`, and places the two approved images.
- Its boundary refuses any other change.
- The `--from-page` round trip is byte-identical.

## Provenance
- **Package:** `PlotNua-Batch-33-Review-Handoff-2026-12-27.zip`, Drive file `1i6tA10PX_hicOy3QDftlpDNSAiUDCkOe`, zip sha256 `cd60d548…a09f`, which matches the founder's stated value.
- **Originals:** each PNG's SHA-256 matches the package JSON.
- **Prompts:** text only, `reference_inputs: []`, stored word for word in `image-provenance-records.json`.
- **C2PA** (c2pa-python 0.39.1):
  - issuer OpenAI OpCo, LLC;
  - trainedAlgorithmicMedia;
  - signed 27 Dec 2026, 08:56 UTC;
  - 0 ingredients;
  - Valid, with status `signingCredential.untrusted` because the signer is not on the local trust list.
- **Web files:** Pillow 13.0.0, LANCZOS 1200×900, WebP q86, method 6.
- **Machine-readable record:** `governance/living-garden-batch-33-use-2026-12-27.json`, pinned by SHA-256 in `atlas-tools/validate-image-provenance.js`.

**Supplier permission:** NOT_GRANTED for both. Kodasema IPO-020 is awaiting reply; the Modular House outreach of 2 Oct 2026 is awaiting reply. No supplier image is hosted or was used as an input.
