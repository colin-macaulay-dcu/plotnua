# PN-FDR-2026-12-23-VAN-XL-WITHDRAWN

**Decision (Colin MacAulay, founder, 23 Dec 2026):** "The AI illustration on All About Outdoors' Van XL Family Timber Cabin materially differs from the supplier's published exterior. The Atlas record is recPRGtH0ycJzbxYw and the live image is assets/img/ee564ebdf2bc1aba.webp. Supplier source: https://allaboutoutdoors.ie/product/van-xl-family-timber-cabin/. Prepare a targeted release candidate that removes this illustration wherever it appears for Van XL, including the product detail and any range or overview card that inherits it. Use a text-only fallback unless this exact model already has a verified supplier photo or official render cleared for PlotNua."

**What is withdrawn:** `assets/img/ee564ebdf2bc1aba.webp`, Batch 1 item H2 (`PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-1`), Garden Homes. This was its only use: Van XL is All About Outdoors' only listing on `discovery-living-in-the-garden.html`, so the overview card, the range view and the detail view all drew on this one image. No other page referenced the file.

**Fallback:** text-only. No cleared supplier image exists for this model. Atlas organisation permission is `IPO-008`, "Unknown — Awaiting Reply", and there is no entry in `image-rights-records.json`.

**Removed together** (as in `PN-FDR-2026-12-19-LOGHOUSE-5X3-WITHDRAWN`):
- the listing's `img` in the page data;
- the H2 item in `lg-tile-illustrations.json`;
- the provenance record;
- the pinned card in `FOUNDER_LG_BATCH1_CARDS`;
- the WebP file.

The Batch 1 machine record keeps H2 under `withdrawn`, and its pin is updated.

**Unchanged:** the product data, price and supplier link, the gallery sorting rules, Atlas, and the public quote flow (off). No supplier contact.
