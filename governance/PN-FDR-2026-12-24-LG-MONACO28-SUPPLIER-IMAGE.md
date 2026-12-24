# PN-FDR-2026-12-24-LG-MONACO28-SUPPLIER-IMAGE

**Decision (Colin MacAulay, founder, 24 Dec 2026):** authorises fixing and publishing the Monaco 28 listing (Atlas `recQmO34TajMZh10v`): the verified €3,805 kit price including VAT and free kerbside delivery, installation separate, with the verified, credited exact-model visualisation under IPO-024. Other products and Your Plot are out of scope.

**Verified on the supplier's site, 24 Dec 2026**
- **Product page:** https://gardenhouse24.ie/durable-garden-shed-monaco-28-ireland.html (H1 "Compact Garden Room Monaco 28 | 2.98 x 3.78m", product 965, SKU GH2800300/GH4417120).
  - Price: finalPrice €3,805.00, a flat-pack kit.
  - Delivery: "✔ FREE DELIVERY", kerbside.
  - Installation: optional, €1,430.
- **Terms & Conditions, "Prices":** https://gardenhouse24.ie/terms-conditions-gardenhouse24. Prices are in euro and include delivery costs and VAT; certain destinations may carry a delivery charge.

**Atlas (written and read back on 24 Dec 2026)**
- **Price record `recMPzFM2EUVnYwRC`:** Base Price €3,805 (was €3,624); Price Includes VAT: Yes; Last Price Check 2026-12-24; Product-Specific; Known Exclusions recorded.
- **Feature value `rec3N10PsO70TJtv4`:** Monaco 28 — Delivery Basis, "FREE DELIVERY — kerbside …", Verified, Product-Specific.
- **Asset `recvrPfOWEJGk8NIi`:** corrected in place, with no duplicate created.
  - The earlier Source URL was a Monaco 44 render.
  - Source URL is now `monaco_28_8-ireland_1.jpg` (1200 × 675, SHA-256 `3f3d0224679e001d80bc4580def08f2a11a4abc5f7fdc2f47f134a38a64974f1`).
  - Rights Status Supplier Provided; Publication Status Approved; alt text begins "Visualisation:".
- **Product `recQmO34TajMZh10v`:** Last Reviewed 2026-12-24.

**Rights:** IPO-024 (`recMJXwJNNajU7EjY`), Gardenhouse24 Ireland ORG-000010, Granted with Conditions — Founder Confirmed (4 Nov 2026).
- Scope: `d1l23c7hiawhq3.cloudfront.net/media/catalog/product/`.
- Credit "Image: Gardenhouse24", linked to gardenhouse24.ie.
- Renders labelled "Visualisation".
- Removed on request.

**This change**
- **Page data:** in `discovery-living-in-the-garden.html`, the Monaco 28 listing only:
  - the image (hotlinked, `kind: visualisation`, credit "Visualisation · Image: Gardenhouse24 ↗" linked to the product page);
  - price €3,805, VAT included, delivery included, installation as an additional cost;
  - fresh-until 2027-06-22.
- **Rights records:** the IPO-024 note in `image-rights-records.json` lists this use, and `image-rights-manifest.json` is regenerated.

**Unchanged:** every other listing, `your-plot.html`, the recommendation universe, Atlas beyond the four Monaco 28 records, and the gallery ordering rules (supplier-image-first moves the Gardenhouse24 tile up). No supplier contact.

**Price parity (added 24 Dec 2026, on instruction):** the gallery price parity gate requires the gallery figure to equal Your Plot's figure. The Monaco 28 record in the recommendation universe was brought into line through the established single-product tool. Command: `publish-targeted-update.py --organisation reclA5R4kPCCwc8Pc --product recQmO34TajMZh10v`. Report: `atlas-tools/targeted-updates/20261224-145002-gardenhouse24-ireland.md`.
- **Read-back:** Atlas, 24 Dec 2026. Assets were omitted, so Your Plot imagery is unchanged.
- **Monaco 28 record:**
  - price 3624 → 3805;
  - VAT Unknown → Yes;
  - price evidence scope → Product-Specific;
  - deliveryBasis added (Organisation-Wide);
  - last price check 2026-12-24;
  - priceFreshUntil 2027-06-22.
- **Downstream:** the header digest and search pin are re-frozen and logged in governance/SEARCH-V1-CONTRACT.md. The search index and evidence file are updated for Monaco 28 only.
- **Unchanged:** the Gardenhouse24 supplier entry (shared by its eight listings), every other product, and Your Plot's code and behaviour.
- **Atlas:** Delivery Basis `rec3N10PsO70TJtv4` Evidence Scope corrected to Organisation-Wide, because the free-delivery basis is company-wide terms.

**Wording correction (founder request, 24 Dec 2026, after release `c56fda7`):** on Monaco 28 only, "Price includes" now reads "Free kerbside delivery" instead of "Delivery". The wording comes from the existing verified Atlas Delivery Basis `rec3N10PsO70TJtv4` ("FREE DELIVERY — kerbside delivery included in the €3,805 kit price …"), which rests on the supplier's product page and Terms & Conditions.

`build.py` names kerbside-only free delivery when the Delivery Basis starts with "FREE DELIVERY" and mentions "kerbside", so a rebuild keeps the wording. Today that matches only Monaco 28: 1 of 641 garden rooms and 0 of 140 garden homes. Price, image, credit and every other listing are unchanged.
