# PN-FDR-2026-12-27-CONCEPT-MODULAR-HOLD

**Decision (Colin MacAulay, founder, 27 Dec 2026, Batch 35 item 2):** "Review the two broken Concept Modular product links. Authorisation is granted to hold those products and establish Signature Cabin 36 m² as the new representative building, subject to verification."

## Verified (27 Dec 2026)
- `https://www.conceptmodular.ie/showcase/cabin-26-studio`: HTTP 404.
- `https://www.conceptmodular.ie/showcase/signature-cabin-25`: HTTP 404.
- Neither model is in the supplier's sitemap or home-page collection. That collection lists Standard Office, Signature Office, Cabin 17, Signature Cabin 36 and Spa and Gym Cabin.
- `https://www.conceptmodular.ie/showcase/signature-cabin-36`: HTTP 200, €72,500 ex VAT, 11.5 × 3.15 × 3 m.

## What changed
**Hold register:** `atlas-tools/publication-hold-products.json` has two rows, `"collection": "additional-home"`:
- `recPirZWLtauzxACc` Cabin 26m² Studio
- `recxVSbrKDFIVNTAV` Signature Cabin 25m²

**Additional Home generator:** `generate_additional_home_universe.py` now reads that register through `product_publication_hold()`. A named record becomes `publicVisibility: HOLD` with the row's reason; its qualification and class 3A are kept.

**Universe:** `additional-home-universe-v1.json` was updated with `atlas-tools/publish-targeted-home-update.py --hold`.
- Only those two records changed, and only these fields: `publicVisibility`, `holdReason`, `imagery`, `imagerySet`.
- Every other record and header field is unchanged.

**Page:** `discovery-living-in-the-garden.html` was rebuilt with `build.py --apply-illustrations --drop-held-homes`.
- The two held homes leave the Garden Homes gallery, as the full build's `homes_data()` would drop them.
- Only Concept Modular's list and coverage line changed, plus the eligible count (29 → 27).
- Signature Cabin 36 m² is now Concept Modular's only listed home.
- No image was added or removed.

**Atlas:** both products' Notes record the hold. Nothing is deleted.

## Not refreshed
The legacy `recommendation-universe-v1.json` (25 Aug 2026) still names both products. Your Plot does not read it; Your Plot reads `garden-room-recommendation-universe-v1.json`.

## Lifting the hold
The supplier republishes the model, or confirms it in writing, and the founder agrees.
