# Targeted publication — Garden Pod Solutions

- Organisation: `recdcWqZgRXRjpkdA` (Garden Pod Solutions)
- Scope: products `recdTH3snJFYUPZdl`
- Atlas read: Atlas read 2026-12-26 via the Airtable connector (read-only), converted to the Atlas REST shape for publish-targeted-update --snapshot; scope: product recdTH3snJFYUPZdl and its linked pricing records; assets omitted (gallery imagery is governed separately), sha256 `95b9cbd990973c6c53fdbc1717eb129e89a6ced162f2be2fa4ff6d7c063e1fec`
- Built on commit `c67679d0ebe0`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `recdTH3snJFYUPZdl` — not published

## Living in the Garden (garden rooms)

- **NEW** `recdTH3snJFYUPZdl` Garden Pod Solutions — Co. Meath garden entertainment project (completed bespoke build)

Header: sourceGardenRoomCount 656 → 657; eligibleCount 644 → 645; withCaveatCount 428 → 429; unknownIrishAvailabilityCount 324 → 325; missingPriceCount 223 → 224; priceEvidenceSummary {"verified": 339, "present-unverified":… → {"verified": 339, "present-unverified":…; organisationCount 75 → 76; governedDigest cbf7a7c0ba99223c3ca064f58b3b716b2a333a6… → eb3bd97d9770c91dc783d9a02dcfc7b0115f484…
Detail partitions updated: none

## Imagery

- snapshot carries no Asset records; approved-image-assets-v1.json unchanged
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- Search counts {"possibility": 38, "product": 789, "supplier": 75, "journey": 9} → {"possibility": 38, "product": 790, "supplier": 76, "journey": 9}
- Search universe pin re-frozen `984b636946a2c5f9…` → `d633de29ad7b8812…` (logged in governance/SEARCH-V1-CONTRACT.md)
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
- OK prove-atlas-a

## Files that change

- atlas-tools/build-search-index.py
- atlas-tools/search-supplier-aliases.json
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json
