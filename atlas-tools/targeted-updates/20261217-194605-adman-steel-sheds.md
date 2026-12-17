# Targeted publication — Adman Steel Sheds

- Organisation: `recOjnbeotdf0jnqH` (Adman Steel Sheds)
- Scope: products `recagT4dAtSxxdqv4`
- Atlas read: snapshot, sha256 `9a25917458a77f6a273b3ba6a38c2492ba49d7040ac827381fb2eb2c241db666`
- Built on commit `3cd9e5cad0b1`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `recagT4dAtSxxdqv4` — atlas-match-pool.json, atlas-recognition-pool.json, discovery-living-in-the-garden.html, garden-room-detail-alternatives-v1.json, garden-room-detail-bestfor-v1.json, garden-room-detail-considerations-v1.json, garden-room-detail-evidence-v1.json, garden-room-detail-planningconsiderations-v1.json, garden-room-detail-strengths-v1.json, garden-room-detail-typicalhomeowner-v1.json, garden-room-recommendation-universe-v1.json, search-index-v1.json

## Living in the Garden (garden rooms)

- changed `recagT4dAtSxxdqv4` Multiroom Garden Room 3m x 3.2m
    - `.qualification.evidenceSignals.productEvidenceCompleteness`: Blocked — Core Attribution or Evidence Missing → Product Evidence Complete — Organisation Gate Required
    - `.priceEvidence.includesVat`: Unknown → Yes
    - `.priceEvidence.evidenceScope`: null → Product-Specific
    - `.priceScope`: null → Product-Specific
    - `.vatStatus`: Unknown → Yes
    - `.priceFreshUntil`: 2027-05-05 → 2027-06-15
    - `.priceEvidenceRef.evidenceScope`: null → Product-Specific
    - `.priceEvidenceRef.lastPriceCheck`: 2026-11-06 → 2026-12-17

Header: governedDigest 91f423eadd7b0b56452a0bdb89bb799be18cf72… → 9f77b9eb30b32cd11c792648c39e2e54ce88a94…
Detail partitions updated: none

## Imagery

- snapshot carries no Asset records; approved-image-assets-v1.json unchanged
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- Search counts {"possibility": 38, "product": 734, "supplier": 66, "journey": 9} → {"possibility": 38, "product": 734, "supplier": 66, "journey": 9}
- Search universe pin re-frozen `d3ab619737f00a4d…` → `64ba06555b0ef70f…` (logged in governance/SEARCH-V1-CONTRACT.md)
- Homepage figures (index.html, atlas-stats.json) are the whole-Atlas census written by atlas-stats.yml, not publication counts: untouched by design.
- Also referenced in atlas-match-pool.json (legacy match pool): not a Discovery surface, not changed.
- Also referenced in atlas-recognition-pool.json (identity catalogue (generate_recognition_pool.py)): not a Discovery surface, not changed.

## Validation

- OK validate_garden_room_universe
- OK validate_garden_room_detail_evidence
- OK detail partitions + index
- OK imagery guards (--prove)
- OK image-rights manifest matches records
- OK image-rights gate (scan-html)
- OK image provenance
- OK maker explorer --check
- OK search index --check
- OK maker product links --check
- OK preview-request hold --check
- OK prove-atlas-a

## Files that change

- atlas-tools/build-search-index.py
- discovery-living-in-the-garden.html
- garden-room-detail-evidence-v1.json
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json
