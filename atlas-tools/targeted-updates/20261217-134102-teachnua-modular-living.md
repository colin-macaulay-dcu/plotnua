# Targeted publication — TeachNua Modular Living

- Organisation: `recyvk5qXIB0aIzYR` (TeachNua Modular Living)
- Scope: products `rectk6hnN6eQRZ0rZ`
- Atlas read: Scoped Atlas connector export, sha256 `263d5f4269225d9baa91d0e6018f4c3183738f535d6f6e3060461c2cd299c191`
- Built on commit `38e4f1f51bfd`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `rectk6hnN6eQRZ0rZ` — not published

## Living in the Garden (garden rooms)

- **NEW** `rectk6hnN6eQRZ0rZ` TeachNua 20ft Garden Room

Header: sourceGardenRoomCount 592 → 593; eligibleCount 580 → 581; withCaveatCount 412 → 413; unknownIrishAvailabilityCount 308 → 309; unclassifiedIrishAvailabilityCount 3 → 4; priceEvidenceSummary {"verified": 284, "present-unverified":… → {"verified": 285, "present-unverified":…; organisationCount 65 → 66; governedDigest 5f82258c1c4d5b1f15d2e7529cb9d88d026688d… → ffbdf594ba7c06436fe9182f6ab23e59f1ee16f…
Detail partitions updated: suppliers

## Supplier entry

- `.name`: <absent> → TeachNua Modular Living
- `.locality`: <absent> → {"contractingEntity": "Teachnua Modular Living Li…
- `.organisationType`: <absent> → Modular Builder
- `.lastReviewed`: <absent> → 2026-08-28

## Imagery

- snapshot carries no Asset records; approved-image-assets-v1.json unchanged
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- discovery-living-in-the-garden.html · gardenRooms figures {"products": 580, "makers": 65, "confirmed": 280, "noRoute": 43} → {"products": 581, "makers": 66, "confirmed": 280, "noRoute": 43}
- Search counts {"possibility": 38, "product": 725, "supplier": 65, "journey": 9} → {"possibility": 38, "product": 726, "supplier": 66, "journey": 9}
- Search universe pin re-frozen `75cbf5d9031de6e1…` → `fa573714c92ea0a5…` (logged in governance/SEARCH-V1-CONTRACT.md)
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
- discovery-living-in-the-garden.html
- garden-room-detail-index-v1.json
- garden-room-detail-suppliers-v1.json
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json
