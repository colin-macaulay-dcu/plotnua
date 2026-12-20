# Targeted publication — Modular Solutions

- Organisation: `rec0XnaK0sUugLG1p` (Modular Solutions)
- Scope: products `rec5JjZcCvvHUER5p`, `recKMy1t1NZCWrbjG`
- Atlas read: Atlas read-only snapshot (MCP), 20 Dec 2026 ~17:19 UTC, scoped to rec0XnaK0sUugLG1p, sha256 `1ba44d72165d5507cff719d96c7a23ef72ec6101c911b0da77b28d2f6f539d2c`
- Built on commit `c649754aa208`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `rec5JjZcCvvHUER5p` — not published
- `recKMy1t1NZCWrbjG` — not published

## Living in the Garden (garden rooms)

- **NEW** `rec5JjZcCvvHUER5p` Premium Insulated Modular Office 4 × 2.3 m (RAL 7016)
- **NEW** `recKMy1t1NZCWrbjG` Site / Portable Office Cabin 6 × 2.3 m (RAL 7016)

Header: sourceGardenRoomCount 650 → 652; eligibleCount 638 → 640; highConfidenceCount 213 → 215; confirmedIrishAvailabilityCount 329 → 331; priceEvidenceSummary {"verified": 338, "present-unverified":… → {"verified": 338, "present-unverified":…; organisationCount 70 → 71; governedDigest 8cfa9a96ecf48008976a01234b4ea30078356fd… → eec9d75ac6c6d049cc5550a9ddb89fdf494723d…
Detail partitions updated: sources

## Imagery

- snapshot carries no Asset records; approved-image-assets-v1.json unchanged
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- discovery-living-in-the-garden.html · gardenRooms figures {"products": 638, "makers": 70, "confirmed": 325, "noRoute": 43} → {"products": 640, "makers": 71, "confirmed": 327, "noRoute": 43}
- Search counts {"possibility": 38, "product": 783, "supplier": 70, "journey": 9} → {"possibility": 38, "product": 785, "supplier": 71, "journey": 9}
- Search universe pin re-frozen `3767e986ee203e4e…` → `71955d18d432941a…` (logged in governance/SEARCH-V1-CONTRACT.md)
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
