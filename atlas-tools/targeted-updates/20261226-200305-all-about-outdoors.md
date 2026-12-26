# Targeted publication — All About Outdoors

- Organisation: `reccM9Gg66ZuZC0m3` (All About Outdoors)
- Scope: products `recdVIxRHcL2ywdCm`
- Atlas read: Atlas read 2026-12-26 via the Airtable connector (read-only), converted to the Atlas REST shape for publish-targeted-update --snapshot; scope: product recdVIxRHcL2ywdCm (Honesty, All About Outdoors) and its Irish Availability feature value; no pricing or availability records exist; assets omitted (gallery imagery is governed separately) (selects as plain names and links as record ids, as the REST API returns them), sha256 `79a0b78703a8a88b620c75e7b9ea1641d112f04f555c77175386095270eb062e`
- Built on commit `2610b2b2fff9`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `recdVIxRHcL2ywdCm` — not published

## Living in the Garden (garden rooms)

- **NEW** `recdVIxRHcL2ywdCm` Honesty Timber Garden Room 4 × 4 m Apex

Header: sourceGardenRoomCount 657 → 658; eligibleCount 645 → 646; withCaveatCount 429 → 430; confirmedIrishAvailabilityCount 332 → 333; missingPriceCount 224 → 225; priceEvidenceSummary {"verified": 339, "present-unverified":… → {"verified": 339, "present-unverified":…; governedDigest eb3bd97d9770c91dc783d9a02dcfc7b0115f484… → 994b930d2b6f1bea9f3903f30765cd8a4d94b1f…
Detail partitions updated: sources

## Imagery

- Atlas Asset records for this organisation: 0 before, 0 now
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- Search counts {"possibility": 38, "product": 790, "supplier": 76, "journey": 9} → {"possibility": 38, "product": 791, "supplier": 76, "journey": 9}
- Search universe pin re-frozen `d633de29ad7b8812…` → `1c5da5a5497c6cb4…` (logged in governance/SEARCH-V1-CONTRACT.md)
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
- garden-room-detail-evidence-v1.json
- garden-room-detail-index-v1.json
- garden-room-detail-sources-v1.json
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json
