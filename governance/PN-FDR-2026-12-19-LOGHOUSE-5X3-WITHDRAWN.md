# PN-FDR-2026-12-19-LOGHOUSE-5X3-WITHDRAWN

**Decision-maker:** Colin MacAulay (founder) · **Date:** 19 December 2026 · **Amends:** PN-FDR-2026-12-18-MODERN-ALL-BANDS-CONCEPTS

## Decision

Withdraw the AI illustration on the Loghouse ECO 5.0 × 3.0 m External Rendering card (`loghouse-eco-5x3-rendered`, `assets/img/d9e39af47df588e1.webp`). Show the image placeholder until a verified image exists.

## Reason

- The illustration shows a pitched gable roof.
- Loghouse's own product photographs on loghouse.ie (ECO garden room pages, read 19 Dec 2026) show a flat-roofed box, including a white rendered version.
- The image therefore misrepresents the model's roofline. That roofline is part of the Modern brief.

## Effect

- The WebP is deleted from the repository.
- Its provenance record is removed from `image-provenance-records.json`. This follows P9: a withdrawn image's record goes with it.
- Its pin is removed from `FOUNDER_ALLBANDS_CARDS` in `validate-image-provenance.js`.
- `prove-modern-allbands-exception-narrow.mjs` now expects exactly 13 records under the 18 Dec decision. This narrows the exception and admits nothing new.
- The other 13 images and their records are unchanged.
