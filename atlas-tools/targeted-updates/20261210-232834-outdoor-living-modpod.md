# Targeted publication — Outdoor Living (ModPod)

- Organisation: `recn9B3Qn43VUXxAg` (Outdoor Living (ModPod))
- Scope: products `recyMjzPUzBOvXD7Q`
- Atlas read: ATLAS READ-BACK — scoped read of Atlas Core appoLZFWesvoPhZGR via the Airtable connector (read-only), 10 Dec 2026, after the founder-directed corrections (second pass 10 Dec 2026: installation delivery wording, Strengths price wording, availability recheck note, Brand linked to Palmako recrZIhWp8p9vgcXF) and the Product Feature Value corrections to recyMjzPUzBOvXD7Q (borrowed ModPod evidence removed: recn7YQNueJoIVA7A, recc9awS1Kg7WEwEy, recljyHrJMa9Cxjhz, recLnKytzn1whGuVZ, recSayyIV0xY63jjy). Unchanged long texts transcribed from the published detail file; the dry-run change report is the check that nothing else moved., sha256 `19e53f409e8b62ae3b0267756c48bdcc3b56bae0303703c3779a26fb57e8a1f3`
- Built on commit `163d6f8bc485`; tool atlas-tools/publish-targeted-update.py
- Mode: APPLY

## Where each product is published

- `recyMjzPUzBOvXD7Q` — discovery-living-in-the-garden.html, garden-room-detail-alternatives-v1.json, garden-room-detail-bestfor-v1.json, garden-room-detail-considerations-v1.json, garden-room-detail-evidence-v1.json, garden-room-detail-planningconsiderations-v1.json, garden-room-detail-strengths-v1.json, garden-room-detail-typicalhomeowner-v1.json, garden-room-recommendation-universe-v1.json, search-index-v1.json

## Living in the Garden (garden rooms)

- changed `recyMjzPUzBOvXD7Q` The Nova 17.8m Pavillion Sun Room
    - `.features.installationModel.text`: INSTALLATION AVAILABLE (OPTIONAL). Read from the product's … → INSTALLATION AVAILABLE (OPTIONAL). Read from the product's …

Header: unchanged
Detail partitions updated: strengths

## Imagery

- snapshot carries no Asset records; approved-image-assets-v1.json unchanged
- imagery pass:  19 product(s) now carry authorised imagery
- Every image is still decided by apply_authorised_imagery.py: live grant, scoped prefix, product link, required credit (+ photographer), link-back, medium.

## Maker Explorers, Search, homepage

- Search counts {"possibility": 38, "product": 725, "supplier": 65, "journey": 9} → {"possibility": 38, "product": 725, "supplier": 65, "journey": 9}
- Search universe pin re-frozen `e8853c1e1e7a15ea…` → `75cbf5d9031de6e1…` (logged in governance/SEARCH-V1-CONTRACT.md)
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
- garden-room-detail-evidence-v1.json
- garden-room-detail-index-v1.json
- garden-room-detail-strengths-v1.json
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json
