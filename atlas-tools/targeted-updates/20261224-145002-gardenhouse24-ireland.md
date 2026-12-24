# Targeted publication — Gardenhouse24 Ireland

- Organisation: `reclA5R4kPCCwc8Pc` (Gardenhouse24 Ireland)
- Scope: products `recQmO34TajMZh10v`
- Atlas read: Atlas read 2026-12-24 (re-read after the Delivery Basis scope correction) via the Airtable connector (read-only), converted to the Atlas REST shape for publish-targeted-update --snapshot; assets deliberately omitted (Your Plot imagery out of scope), sha256 `40340bf79ce3f2f2f66b93ff2d5c8a9a4e8840c17ca8930280428c9a00f5b489`
- Built on commit `745eebf6939c`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `recQmO34TajMZh10v` — atlas-match-pool.json, atlas-recognition-pool.json, discovery-living-in-the-garden.html, garden-room-detail-alternatives-v1.json, garden-room-detail-bestfor-v1.json, garden-room-detail-considerations-v1.json, garden-room-detail-evidence-v1.json, garden-room-detail-planningconsiderations-v1.json, garden-room-detail-sources-v1.json, garden-room-detail-strengths-v1.json, garden-room-detail-typicalhomeowner-v1.json, garden-room-recommendation-universe-v1.json, recommendation-universe-v1.json, search-index-v1.json

## Living in the Garden (garden rooms)

- changed `recQmO34TajMZh10v` Monaco 28
    - `.priceEvidence.base`: 3624 → 3805
    - `.priceEvidence.includesVat`: Unknown → Yes
    - `.priceEvidence.evidenceScope`: null → Product-Specific
    - `.features.deliveryBasis`: <absent> → {"text": "FREE DELIVERY — kerbside delivery included in the…
    - `.price`: 3624 → 3805
    - `.priceScope`: null → Product-Specific
    - `.vatStatus`: Unknown → Yes
    - `.priceFreshUntil`: 2027-04-24 → 2027-06-22
    - `.priceEvidenceRef.evidenceScope`: null → Product-Specific
    - `.priceEvidenceRef.lastPriceCheck`: 2026-10-26 → 2026-12-24

Header: governedDigest 25322e2d997ac53cb5602044ab61d25b8798bb7… → 2aa65804497433217bdcff45890e69834dcabee…
Detail partitions updated: suppliers

## Supplier entry

- `.locality.installationModel`: Across Ireland, as an optional paid service price… → Across Ireland, as an optional paid service price…
- `.locality.irishPresence`: Yes — Irish-registered entity with an Irish head … → Yes — Irish-registered entity with an Irish head …
- `.locality.deliveryCoverage`: Free delivery across Ireland → Free kerbside delivery to mainland Ireland on ord…

## Imagery

- Atlas Asset records for this organisation: 0 before, 0 now
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- Search counts {"possibility": 38, "product": 786, "supplier": 72, "journey": 9} → {"possibility": 38, "product": 786, "supplier": 72, "journey": 9}
- Search universe pin re-frozen `7f3161eca931b3b4…` → `c4898f7713d76525…` (logged in governance/SEARCH-V1-CONTRACT.md)
- Homepage figures (index.html, atlas-stats.json) are the whole-Atlas census written by atlas-stats.yml, not publication counts: untouched by design.
- Also referenced in atlas-match-pool.json (legacy match pool): not a Discovery surface, not changed.
- Also referenced in atlas-recognition-pool.json (identity catalogue (generate_recognition_pool.py)): not a Discovery surface, not changed.
- Also referenced in recommendation-universe-v1.json (legacy recommendation universe): not a Discovery surface, not changed.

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
- REVIEW prove-atlas-a —     PASS   the explanatory Phase 1 placements survive unchanged |     PASS   the AA-001 note names the lockup as the single brand exception |     PASS   the lockup carries no fill, border, radius or shadow |     PASS   no Atlas mark on any other page | ============================================================================ | FAILED — 1 check(s).

## Files that change

- atlas-tools/build-search-index.py
- garden-room-detail-evidence-v1.json
- garden-room-detail-index-v1.json
- garden-room-detail-suppliers-v1.json
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json

## Scope adjustment before commit (24 Dec 2026)
The organisation-level supplier entry (`garden-room-detail-suppliers-v1.json`, Gardenhouse24 locality text, and its line in `garden-room-detail-index-v1.json`) was returned to main's version. That entry is shared by all eight Gardenhouse24 listings, and the founder instruction limits this change to Monaco 28. Only the Monaco 28 record, its evidence, the universe header digest and the search pin (with search index) change.
