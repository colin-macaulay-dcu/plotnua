# Targeted publication — Contain Yourself

- Organisation: `reckT8U7KD68PwIKI` (Contain Yourself)
- Scope: products `recerG20eefrISl2y`
- Atlas read: Atlas read-only snapshot (MCP), 20 Dec 2026 ~17:19 UTC, scoped to reckT8U7KD68PwIKI, sha256 `93ad5bb2b9a36d5682506dad5e224a367746e3c03298a4b93e6dec66b3b9d77f`
- Built on commit `6d66fca49fa2`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `recerG20eefrISl2y` — not published

## Living in the Garden (garden rooms)

- **NEW** `recerG20eefrISl2y` Home Office 20 ft × 8 ft (new)

Header: sourceGardenRoomCount 652 → 653; eligibleCount 640 → 641; highConfidenceCount 215 → 216; confirmedIrishAvailabilityCount 331 → 332; priceEvidenceSummary {"verified": 338, "present-unverified":… → {"verified": 338, "present-unverified":…; organisationCount 71 → 72; governedDigest eec9d75ac6c6d049cc5550a9ddb89fdf494723d… → 25322e2d997ac53cb5602044ab61d25b8798bb7…
Detail partitions updated: sources

## Imagery

- snapshot carries no Asset records; approved-image-assets-v1.json unchanged
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- discovery-living-in-the-garden.html · gardenRooms figures {"products": 640, "makers": 71, "confirmed": 327, "noRoute": 43} → {"products": 641, "makers": 72, "confirmed": 328, "noRoute": 43}
- Search counts {"possibility": 38, "product": 785, "supplier": 71, "journey": 9} → {"possibility": 38, "product": 786, "supplier": 72, "journey": 9}
- Search universe pin re-frozen `71955d18d432941a…` → `7f3161eca931b3b4…` (logged in governance/SEARCH-V1-CONTRACT.md)
- Homepage figures (index.html, atlas-stats.json) are the whole-Atlas census written by atlas-stats.yml, not publication counts: untouched by design.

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
- PRE-EXISTING prove-atlas-a — e unchanged |     PASS   the AA-001 note names the lockup as the single brand exception |     PASS   the lockup carries no fill, border, radius or shadow |     PASS   no Atlas mark on any other page | ============================================================================ | FAILED — 2 check(s).

## Files that change

- atlas-tools/build-search-index.py
- atlas-tools/search-supplier-aliases.json
- discovery-living-in-the-garden.html
- garden-room-detail-evidence-v1.json
- garden-room-detail-index-v1.json
- garden-room-detail-sources-v1.json
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json
