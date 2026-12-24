# PN-FDR-2026-12-24-LG-AI-WITHDRAWALS-2

**Decision (Colin MacAulay, founder, 24 Dec 2026):** "Prepare one release candidate from current main to withdraw the AI illustrations for KODA Loft (3d40ebf5a0842565.webp), The Bofin (0f8ca724fb229c6c.webp) and Rayco entry range (412fd1d90c9cac17.webp). Use text-only fallbacks wherever those images appear. Keep Sweden C in place. Preserve the product data, supplier links and supplier-image-first sort. Keep the public quote flow off."

**Basis:** the visual accuracy audit, part 1 (24 Dec 2026): `claude/living-in-the-garden-ai-accuracy-audit-part-1-2026-12-24.md`.

| Atlas | Listing | Withdrawn file | Official source | Finding |
|---|---|---|---|---|
| `recQD8jUOrgNw8sX4` | Kodasema KODA Loft | `3d40ebf5a0842565.webp` | https://kodasema.com/en/koda-loft/ | The official signature front (deep recessed frame around a covered terrace, upper loft glazing over lower glazing with a door) is absent; vertical instead of horizontal cladding; proportions taller and narrower. |
| `recO17811xKx4D2d8` | All In One Cabins The Bofin (One Bed Cabin) | `0f8ca724fb229c6c.webp` | https://allinonecabins.ie/one-bed-cabins/ | Roof far shallower than the official steep gable to a 4 m ridge; gable front shows a centred door with a window either side and square gable windows, where the official has the door left, one window right and two triangular loft windows. |
| `recDIcUb7S6pP8JCx` | Rayco Modular Homes Garden Room (entry range) | `412fd1d90c9cac17.webp` | https://raycomodularhomes.ie/homes/garden-rooms | No official entry-range configuration supports the pictured design; the one official installation photo shows a shallow-pitched roof, centred French doors in a flush cedar surround and a square window each side, against a flat roof, a recessed side door and a full-width glazing wall. |

**Removed together** (as in `PN-FDR-2026-12-23-VAN-XL-WITHDRAWN` and `PN-FDR-2026-12-19-LOGHOUSE-5X3-WITHDRAWN`):
- each listing's `img` in the page data;
- the item in `lg-tile-illustrations.json`;
- the provenance record;
- the pinned card;
- the WebP file.

Each image was its listing's only image, so the gallery card, range view and detail view fall back to text-only. No maker involved has a cleared supplier image. The Batch 1 and Batch 9 machine records keep the items under `withdrawn` and are re-pinned.

**Unchanged:**
- Sweden C (`923057eb980c3c47.webp`, close match).
- The product data, prices and supplier links.
- The gallery sorting rules (supplier-image-first).
- Atlas, and the public quote flow (off).

No supplier contact.
