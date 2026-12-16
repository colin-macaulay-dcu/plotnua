# PN-FDR-2026-12-16-CABIN17-AI-CARD · founder policy exception

**Decision:** Colin MacAulay, founder, 16 December 2026, in writing in the Claude session of that date. "I'm overriding my earlier PlotNua project rules for this specific release … I authorise the project-policy change and publication of this card."

## What it permits, exactly

| Item | Value |
|---|---|
| Image | `assets/img/517a9dfd577375f8.png`, 1504 × 1046 PNG, 1,958,973 bytes. Published unchanged. |
| SHA-256 | `517a9dfd577375f8b78d2031e360fadec8ed95316e28f2a18be8ab530f336e09` |
| Source file | Founder's `Documents/ChatGPT/PlotNua/Charcoal-Modular-Cabin-with-Oak-Slats.png`, byte-identical to the file he attached in the session. |
| Product | Concept Modular Cabin 17m², Atlas product `recQ5bWFXPQlaTVkN` |
| Surface | The Your Plot garden-room shortlist card only (`your-plot.html`, surface `product-card`). Not Product Detail, not the Full Atlas assessment, not any other page or product. |
| Caption | "AI illustration of this model. Supplier-approved imagery pending.", directly beneath the image |
| Unchanged | The product's rank, its price (From €34,500, supply only) and its card actions. The image plays no part in ranking. |

## Provenance, recorded truthfully

- **Origin.** The file's own signed C2PA credential identifies it: OpenAI Media Service, ChatGPT gpt-image, created 2026-12-16T11:11:21Z, trainedAlgorithmicMedia, validation Valid. It records no ingredients.
- **Reference.** The founder states it was made with Concept Modular's own image of this model as a visual reference: Atlas asset `recIlZdLa4xYl01Y6`. This is recorded as `FOUNDER_STATED`; the file neither proves nor disproves it.
- **Visual comparison, corrected the same afternoon.**
  - **What was wrong:** the first comparison used the Atlas reference `recIlZdLa4xYl01Y6`, a grey and white render on a lawn. That render is no longer used on the maker's page, so the earlier finding that this image differs in colourway, setting and angle was wrong.
  - **The real source:** the Cabin 17 page's main image is now a **real photograph by Concept Modular**, `…_Cabin-17-Exterior.webp` (1920 × 1081). This image is a **close AI recreation of that photograph**. It shows the same building and configuration: charcoal cladding, oak-slat panels, side window, four-panel glazed front with door and rounded corners. It has the same industrial yard, palisade fence and warehouse, and the same front-left three-quarter view.
  - **The differences:** a tighter, lower crop; the supplier's "trade prices" sign removed; and the ground cleaned up.
  - **Atlas:** the reference asset `recIlZdLa4xYl01Y6` points at an image the maker no longer shows.
- **Supplier permission: not granted.** Concept Modular has not replied to PlotNua's image-permission outreach (IPO-006; four outbound messages, 9 September to 15 October 2026). Atlas permission status is unchanged, and nothing in this decision or its record grants or implies a permission.

## Rules overridden for this image only

These are the register rules: "Never recreate a supplier photograph"; "Never imply an AI illustration depicts a named supplier's actual product"; "AI illustrations do not appear on individual supplier product cards". They correspond to validator checks P6, P7, P8 and P10 in `atlas-tools/validate-image-provenance.js`, plus the P5 reference-disclosure form. The decision also departs from the founder's standing rules that supplier images are never altered or generated, and that no product image is used without verified permission.

**Every other rule still applies,** and the general rules are unchanged for every other image:
- P1 and P2: the file must be declared and its hash must match.
- P9: the record must be referenced by a page.
- P11: provenance never grants a permission.
- The image rights gate.

## How it is held

- **Pin.** `FOUNDER_EXCEPTION_CABIN17` in the validator ties the exception to the SHA-256, path, product, surface, page, caption, founder-stated reference and NOT_GRANTED status. Any change fails closed.
- **Proof.** `atlas-tools/prove-cabin17-exception-narrow.mjs` plants nine widenings and requires all nine to be caught:
  - a different product;
  - an extra surface;
  - a claimed grant;
  - a missing reference;
  - a changed caption in the record;
  - the caption removed from the page;
  - another AI image on product-card;
  - another image claiming the decision;
  - depicting the organisation.

## Withdrawal

Remove the card block that references `PN_AI_CARD_PRODUCT` in `your-plot.html`, remove the record, and the validator's P9 and P1 will require the asset to go too. If Concept Modular objects, or grants its own imagery, the image comes down. In the second case the supplier's image replaces it through the normal grant route.

## Withdrawn

The image, its record and the card code were removed (branch `takedown/cabin17-ai-card`) after it was found to recreate Concept Modular's own photograph. The validator's pinned exception now matches no record and admits nothing.
