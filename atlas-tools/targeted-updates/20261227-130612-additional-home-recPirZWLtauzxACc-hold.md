# Targeted Additional Home correction: Concept Modular Cabin 26m² Studio (recPirZWLtauzxACc)

- Decision: PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-35 (Colin MacAulay, 27 Dec 2026): hold the two Concept Modular products whose pages return 404 and establish Signature Cabin 36 m2 as the representative building
- Tool: atlas-tools/publish-targeted-home-update.py (founder publication hold from atlas-tools/publication-hold-products.json; fields publicVisibility, holdReason, imagery, imagerySet only)
- Snapshot: none (none: --hold reads atlas-tools/publication-hold-products.json only)
- Every other record and every header field (including "generated") unchanged; qualification, habitation, Irish availability, area, price, class 3A, visibility and imagery of this record unchanged.

## Changes

### publicVisibility

- old: `"PUBLISHABLE"`
- new: `"HOLD"`

### holdReason

- old: `null`
- new: `"PRODUCT PUBLICATION HOLD (founder, 2026-12-27): Product page https://www.conceptmodular.ie/showcase/cabin-26-studio returns HTTP 404 (checked 22, 25 and 27 Dec 2026); the model is absent from the supplier's sitemap and home-page collection (Standard Office, Signature Office, Cabin 17, Signature Cabin 36, Spa and Gym Cabin). Not offered as a current model."`
