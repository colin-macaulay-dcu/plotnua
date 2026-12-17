# Targeted publication — Jeszara Farm & Timber Products

- Organisation: `recPWI3Y3kv07WOTq` (Jeszara Farm & Timber Products)
- Scope: products `recAn8tKcQ79cym3o`, `recF4NhyAPpE9QisD`
- Atlas read: snapshot, sha256 `282ece16b4e354c0fa049e6f80d7d61ca7cda72dbf5aa737f80b880b21dbb77e`
- Built on commit `89488a1ba6eb`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `recAn8tKcQ79cym3o` — not published
- `recF4NhyAPpE9QisD` — not published

## Living in the Garden (garden rooms)

- **NEW** `recAn8tKcQ79cym3o` Jeszara Insulated Garden Room 10ft x 8ft — Deluxe
- **NEW** `recF4NhyAPpE9QisD` Jeszara Insulated Garden Room 8ft x 8ft — Deluxe

Header: sourceGardenRoomCount 601 → 603; eligibleCount 589 → 591; highConfidenceCount 176 → 178; confirmedIrishAvailabilityCount 292 → 294; priceEvidenceSummary {"verified": 293, "present-unverified":… → {"verified": 295, "present-unverified":…; organisationCount 66 → 67; governedDigest 9f77b9eb30b32cd11c792648c39e2e54ce88a94… → 9d2553463de093f57846a710dce659372bead5b…
Detail partitions updated: suppliers

## Supplier entry

- `.name`: <absent> → Jeszara Farm & Timber Products
- `.locality`: <absent> → {"jurisdiction": "Republic of Ireland"}
- `.organisationType`: <absent> → Manufacturer
- `.lastReviewed`: <absent> → 2026-12-17

## Imagery

- snapshot carries no Asset records; approved-image-assets-v1.json unchanged
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- discovery-living-in-the-garden.html · gardenRooms figures {"products": 589, "makers": 66, "confirmed": 288, "noRoute": 43} → {"products": 591, "makers": 67, "confirmed": 290, "noRoute": 43}
- Search counts {"possibility": 38, "product": 734, "supplier": 66, "journey": 9} → {"possibility": 38, "product": 736, "supplier": 67, "journey": 9}
- Search universe pin re-frozen `64ba06555b0ef70f…` → `c6b7aaa19a5271b5…` (logged in governance/SEARCH-V1-CONTRACT.md)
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
- REVIEW prove-atlas-a —     PASS   the explanatory Phase 1 placements survive unchanged |     PASS   the AA-001 note names the lockup as the single brand exception |     PASS   the lockup carries no fill, border, radius or shadow |     PASS   no Atlas mark on any other page | ============================================================================ | FAILED — 1 check(s).

## Files that change

- atlas-tools/build-search-index.py
- atlas-tools/search-supplier-aliases.json
- discovery-living-in-the-garden.html
- garden-room-detail-index-v1.json
- garden-room-detail-suppliers-v1.json
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json
