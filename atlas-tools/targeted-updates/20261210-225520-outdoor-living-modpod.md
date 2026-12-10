# Targeted publication — Outdoor Living (ModPod)

- Organisation: `recn9B3Qn43VUXxAg` (Outdoor Living (ModPod))
- Scope: products `recyMjzPUzBOvXD7Q`
- Atlas read: ATLAS READ-BACK — scoped read of Atlas Core appoLZFWesvoPhZGR via the Airtable connector (read-only), 10 Dec 2026, after the founder-directed Product Feature Value corrections to recyMjzPUzBOvXD7Q (borrowed ModPod evidence removed: recn7YQNueJoIVA7A, recc9awS1Kg7WEwEy, recljyHrJMa9Cxjhz, recLnKytzn1whGuVZ, recSayyIV0xY63jjy). Unchanged long texts transcribed from the published detail file; the dry-run change report is the check that nothing else moved., sha256 `28328f99fa16fa52860b5453ca1e63582dca09e97daf13007d60a24f52e7a850`
- Built on commit `16078beec654`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `recyMjzPUzBOvXD7Q` — discovery-living-in-the-garden.html, garden-room-detail-alternatives-v1.json, garden-room-detail-bestfor-v1.json, garden-room-detail-considerations-v1.json, garden-room-detail-evidence-v1.json, garden-room-detail-planningconsiderations-v1.json, garden-room-detail-strengths-v1.json, garden-room-detail-typicalhomeowner-v1.json, garden-room-recommendation-universe-v1.json, search-index-v1.json

## Living in the Garden (garden rooms)

- changed `recyMjzPUzBOvXD7Q` The Nova 17.8m Pavillion Sun Room
    - `.qualification.evidenceSignals.irishAvailabilityBasis`: AVAILABLE IN REPUBLIC OF IRELAND. Irish retailer, Co. Wickl… → AVAILABLE IN REPUBLIC OF IRELAND. Sold by an Irish retailer…
    - `.qualification.evidenceSignals.irishAvailabilityScope`: Organisation-Wide → Product-Specific
    - `.features.warranty.text`: WARRANTY UNKNOWN. DURATION: none published. A domain-restri… → WARRANTY UNKNOWN. DURATION: none published. A domain-restri…
    - `.features.installationModel.text`: INSTALLATION AVAILABLE (OPTIONAL). Read from the product's … → INSTALLATION AVAILABLE (OPTIONAL). Read from the product's …
    - `.features.irishAvailability.text`: AVAILABLE IN REPUBLIC OF IRELAND. Irish retailer, Co. Wickl… → AVAILABLE IN REPUBLIC OF IRELAND. Sold by an Irish retailer…
    - `.features.irishAvailability.evidenceScope`: Organisation-Wide → Product-Specific
    - `.features.insulationRating.text`: YEAR-ROUND INSULATED. ModPod Nova at 17.8 m2, on the publis… → YEAR-ROUND USABILITY NOT ESTABLISHED. Read from the product…
    - `.features.insulationRating.evidenceScope`: Range-Level → Product-Specific

Header: unchanged
Detail partitions updated: alternatives

## Imagery

- snapshot carries no Asset records; approved-image-assets-v1.json unchanged
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- Search counts {"possibility": 38, "product": 725, "supplier": 65, "journey": 9} → {"possibility": 38, "product": 725, "supplier": 65, "journey": 9}
- Search universe pin re-frozen `5549ee9d7bfb62a6…` → `e8853c1e1e7a15ea…` (logged in governance/SEARCH-V1-CONTRACT.md)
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
- REVIEW prove-atlas-a —     PASS   the explanatory Phase 1 placements survive unchanged |     PASS   the AA-001 note names the lockup as the single brand exception |     PASS   the lockup carries no fill, border, radius or shadow |     PASS   no Atlas mark on any other page | ============================================================================ | FAILED — 2 check(s).

## Files that change

- atlas-tools/build-search-index.py
- garden-room-detail-alternatives-v1.json
- garden-room-detail-evidence-v1.json
- garden-room-detail-index-v1.json
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json
