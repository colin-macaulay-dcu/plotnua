# Targeted Additional Home correction: Kodasema KODA Loft (recQD8jUOrgNw8sX4)

- Decision: PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-33 (Colin MacAulay, 27 Dec 2026, option B: correct the KODA Loft European product link and dimensions without refreshing unrelated records)
- Tool: atlas-tools/publish-targeted-home-update.py (generator code on a scoped snapshot; fields productUrl, sources, description only)
- Snapshot: snap-koda-home.json (Atlas read 2026-12-27 via the Airtable connector (read-only), converted to the Atlas REST shape; scope: Kodasema KODA Loft (recQD8jUOrgNw8sX4) after the founder-directed EU/US mapping fix (Product URL, Description, Sources link, External Dimensions value), its feature values, pricing, availability, features, organisation and its product-level source; assets omitted)
- Every other record and every header field (including "generated") unchanged; qualification, habitation, Irish availability, area, price, class 3A, visibility and imagery of this record unchanged.

## Changes

### productUrl

- old: `"https://kodasema.com/us/"`
- new: `"https://kodasema.com/en/koda-loft/"`

### sources

- old: `[{"title": "Kodasema — Homepage / Product Overview", "url": "https://kodasema.com/us/", "accessed": "2026-08-16"}]`
- new: `[{"title": "Kodasema — KODA Loft product page (EU)", "url": "https://kodasema.com/en/koda-loft/", "accessed": "2026-12-27"}]`

### description

- old: `"A movable timber-frame house — the original/classic KODA size. Fully finished, relocatable micro-house delivered in one piece on a trailer and installed within a working day. Nordic minimalist interior with high ceiling; multi-functional use (residence, home office, retail/café, hotel/guest cabin). External dimensions per manufacturer: L24'5\" x W12'11\" x H13'1\" (approx. 7.44m x 3.94m x 3.99m)."`
- new: `"A movable timber-frame house — the original/classic KODA size. Fully finished, relocatable micro-house delivered in one piece on a trailer and installed within a working day. Nordic minimalist interior with high ceiling; multi-functional use (residence, home office, retail/café, hotel/guest cabin). External dimensions per manufacturer (EU model): L7226 x W3930 x H4000 mm (approx. 7.23m x 3.93m x 4.0m)."`
