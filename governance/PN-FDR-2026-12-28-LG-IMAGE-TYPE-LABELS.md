# PN-FDR-2026-12-28-LG-IMAGE-TYPE-LABELS

**Decision (Colin MacAulay, founder, 28 Dec 2026):** publish the Living in the Garden image-type labels and captions as previewed on 28 Dec 2026 (preview commit 04d4bc0e), with both Yard Box changes.

## What is published
- Every gallery image on cards, ranges and detail views (Garden Rooms and Garden Homes) carries a visible type label and a short caption, set from recorded provenance.
- A key above the galleries explains the labels:
  - **Photograph:** camera image of a real build or display model.
  - **Photograph + drawing:** supplier composite combining an elevation drawing with a photograph.
  - **Visualisation:** digital render of a design or configuration.
  - **AI illustration:** AI-generated concept, with details that may vary.
- Approved AI captions are kept word for word. Supplier credits, source links and configuration caveats are unchanged.
- BIOBUILDS Wanderlust product media: each item is labelled Photograph, or Floor plan for the plan.

## Yard Box
- **The Toronto (`recLEonLKyhNTUiAt`):**
  - Now uses Yard Box's photograph-only file `.../523fe7f4-c01f-45f9-a0af-22ffe6d8926a/Yard-Box-Patrick-26.JPG`, labelled Photograph.
  - Atlas asset `rec3FDMBST0pgNyyy` ("Preferred Results Hero (photograph only)", Approved, Supplier Provided) has held this file since 29 Sep 2026.
  - The composite card file is kept as secondary asset `rec6TTtziZ0XV8mJF` and is not the lead image.
  - Grant IPO-032; credit "Image: Yard Box"; hotlinked from Yard Box's own namespace, never copied.
  - `apply_authorised_imagery.py` and the recommendation universe now follow Atlas; the guards pass.
- **The Whistler (`receaph6vCI7xtS5K`):**
  - Keeps `whistler+5.PNG`, which has no photograph-only version.
  - It is set to kind `composite` through `lg-image-types.json`, so it shows the label "Photograph + drawing" and the caption "Supplier composite showing an elevation drawing and a photograph."
  - Credit unchanged.

## Image counts on the page (92 images shown)
| Label | Images |
|---|---|
| AI illustration | 66 |
| Photograph | 14 |
| Visualisation | 11 |
| Photograph + drawing | 1 |

Concept Modular Signature Office has no image file (`kind: pending`), so nothing is shown for it.

## Flagged for later confirmation (no change now)
- **BIOBUILDS Wanderlust:**
  - The supplier-provided media record declares all ten files to be photographs, and they stay labelled Photograph on that basis.
  - Two files, the snow exterior and the kitchen interior, look rendered. Confirm their medium with BIOBUILDS when next in contact.
  - No outreach is authorised by this decision.

## Checks
- **Page guard (`prove-premium-discovery-living-garden.py`):**
  - The allowed head now includes `pn-discovery-gallery.css?v=3`.
  - Two fault patterns were updated to the new markup. 50 of 50 faults are still caught.
