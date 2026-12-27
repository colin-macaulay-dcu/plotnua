# PN-FDR-2026-12-26-POD17-SHOWROOM — The Pod Factory Pod 17: bespoke showroom example

**Decision (Colin MacAulay, founder, 26 Dec 2026):** publish The Pod Factory's Pod 17 card (`rec6emodtImdSPOUm`, PROD-000069) as the supplier's bespoke showroom example, keeping the already-live photograph, with the caveat that the pictured dimensions are inferred from the supplier's model listing. Add the official Pod 17 product link through the normal targeted release.

## Approved evidence
- Product page: https://www.thepodfactory.ie/garden-office/pod-17-home-office-garden-studio/ (WordPress page 2298, read 26 Dec 2026). States "Measuring: 3.6m x 5.8m" — a single published size — and "Like all of our Pods, Pod 17 is fully bespoke". No standard door, window or cladding specification is published.
- Live image (unchanged): asset PN-ASSET-PODFACTORY-PF-01-POD17-SHOWROOM, https://www.thepodfactory.ie/wp-content/uploads/2023/05/Showroom-Pod-17-scaled.jpg (2560 × 1182, photograph; supplier alt "Pod 17- Modular build- Studio Garden Office").
- Same building on the Pod 17 page itself: `/wp-content/uploads/2022/03/Garden-Room-Pod-17-Ireland.jpg`, `Garden-Room-Pod-17-Showroom-Ireland.jpg`, `Pod-17-Garden-Room-Yoga-Ireland.jpg`, `Office-Garden-Room-17-Pod-Factory.jpg` (900 × 600, alt text naming Pod 17). Element match: grey render, dark fascia, flat overhanging roof; vertical cedar strip left; three-leaf anthracite bifold door with handle left; large horizontal cedar panel right; same step, pot and paving.
- Caveat: the pictured unit's dimensions are inferred from the model listing (front-to-height ratio about 2.1 is consistent with a 5.8 m front — an estimate). Other Pod 17 builds on the same page show different finishes, so layout and finish vary per order.
- Rights: IPO-050, Granted with Conditions — Founder Confirmed; credit "Image: The Pod Factory" linked to thepodfactory.ie; scope www.thepodfactory.ie/wp-content/uploads/.
- Crops: whole front visible at desktop 366 × 275 and phone 356 × 267 (private comparison, Batch 27).

## What changes
- Atlas already held the product URL (set 2026-11-11); the published universe was stale (`productUrl: null`). Targeted publication `atlas-tools/targeted-updates/20261226-222543-the-pod-factory.md` refreshes this one product (productUrl and the qualification fields that follow from it; missingProductUrlCount 163 → 162). All validators OK.
- Gallery: one field, this product's `url`, now points to the Pod 17 page instead of falling back to the maker homepage. No maker, other product, image or markup changes.
- No Atlas record was edited. Elm Doolin, Garden Room Ireland QC6 and Don Modular stay held.
