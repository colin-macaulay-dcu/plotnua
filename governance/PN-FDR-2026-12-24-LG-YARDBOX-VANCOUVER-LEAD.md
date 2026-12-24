# PN-FDR-2026-12-24-LG-YARDBOX-VANCOUVER-LEAD

**Decision (Colin MacAulay, founder, 24 Dec 2026):**
- **Lead:** Yardbox The Vancouver (Atlas `reckMDqp4tVjAjM7b`) leads the Yardbox card in Living in the Garden, through a default-lead override for Yardbox only.
- **Image:** Yard Box's photograph-only image, hotlinked and credited.
- **Wording:** the targeted Vancouver buyer wording correction. Groundworks are excluded; the base is customer-provided or quoted separately, as the supplier says; no unsupported services claims.
- **Out of scope:** other listings and outreach.

**Image (verified 24 Dec 2026)**
- **File:** `https://images.squarespace-cdn.com/content/v1/619124cac9d9895faff3d303/7f5b5d4a-257d-4f76-835c-dead47d12f0c/854A5433.JPG`
  - 2500 × 1667 photograph, no drawing.
  - Published on https://www.yardbox.co.uk/gallery.
- **Exact model:** it is the photograph inside Yard Box's own Vancouver card on https://www.yardbox.co.uk/models. That card shows the composite `854A5433+copy-2.jpg`: an elevation drawing above this photo.
  - Re-checked pixel for pixel on 24 Dec. The composite's rows 1210–2878 match this file with a mean absolute difference of 2.8/255 (JPEG noise; control 112).
  - Atlas already holds this file as asset `recOwRs3TWWSUyiOr` ("Preferred Results Hero (photograph only)", Approved, Supplier Provided, repointed 29 Sep 2026).
  - The composite is asset `rec8PJVLlT5fytpnX` (secondary).
- **Model details:** The Vancouver is the 5.2 × 3.2 m footprint (15 m² living) model on /models.
- **Rights:** IPO-032 (Yard Box, Granted with Conditions, founder-confirmed, 29 Sep 2026).
  - Scope: Yard Box's own Squarespace namespace `/content/v1/619124cac9d9895faff3d303/`.
  - Conditions: attribution on every use; referenced from Yard Box's site, never copied.
  - Credit: "Image: Yard Box".
  - No crop is derived from the composite; that would require copying.
- **Card:** checked at desktop 1440 px and phone 390 px on the live card. 4:3, downscaled from 2500 px, no upscaling or artefacts.

**Buyer wording (Atlas, unchanged)**
- **Source records:** Atlas has held the corrected wording since 16 Oct 2026 (ATLPOP2).
  - Installation Model `recEdSJuJCx0O9s2W`: "SUPPLIER-INSTALLED; GROUNDWORKS AND MAINS CONNECTION NOT INCLUDED IN THE PRICE"; product-linked to The Vancouver only.
  - Price record `recLlcQ2vddp15Qso`: Known Exclusions.
- **Each statement re-read on the supplier's site, 24 Dec 2026:**
  - "Prices exclude groundworks." (/models)
  - The base is best installed in advance by the customer, or Yardbox can provide it as an extra (/faqs; T&C 7.5–7.6).
  - The customer is solely responsible for the mains connection and its cost (T&C 7.8).
- **Superseded wording:** the earlier published "TURNKEY INSTALLATION INCLUDED — FOUNDATIONS AND SERVICES INSIDE THE SCOPE" is no longer shown on The Vancouver.
- **No Atlas write was needed:** the Atlas values were already correct; only the published copy was stale.

**This change**
1. **`.github/scripts/apply_authorised_imagery.py`:**
   - Asset `recOwRs3TWWSUyiOr` now carries the photograph-only URL, as in Atlas.
   - The composite is added as `rec8PJVLlT5fytpnX`, secondary.
   - The recommendation universe's Vancouver `imagery`/`imagerySet` follow (guards pass; no matching field changed).
2. **`discovery-living-in-the-garden.html`, The Vancouver only:**
   - The image above.
   - Price includes: Installation.
   - Additional costs: "Groundworks and base — Excluded from the price: the base is provided by the customer or quoted separately by the maker"; "Mains electrical connection — Arranged and paid for by the customer".
   - Not stated by the maker: VAT, Delivery.
   - Known exclusions: the price record's text.
   - "What Atlas records": the corrected Installation Model.
   - The price stays "Price not published".
3. **`lg-editorial-leads.json` (new) and `build.py`:**
   - The founder-approved default lead `yardbox → reckMDqp4tVjAjM7b` is written into the page data on every build.
   - The build fails if that building leaves Yardbox's Garden Rooms list.
4. **`build.py` `costs()`:** a price record quoting "Prices exclude groundworks" names groundworks and base as excluded, and a T&C putting the mains connection on the customer names it as such. Today this matches the three Yardbox price records only, so a rebuild keeps the wording.
5. **`assets/discovery-gallery/lg-gallery.js`:**
   - Rooms `pick` honours `D.leads` on the DEFAULT sort only.
   - A–Z, Lowest and Highest price, and every filter are unchanged.
   - Makers without an entry are untouched.

**Effects on Yardbox siblings**
- The Toronto and The Whistler are unchanged in this release.
- Their published copy still reads "TURNKEY INSTALLATION INCLUDED — FOUNDATIONS AND SERVICES INSIDE THE SCOPE" under "What Atlas records". Their Atlas records already hold the corrected wording.
- A later full rebuild from the Atlas price records also applies the groundworks and mains lines to them. That is accurate, but it is outside this release.

**Not done, and why**
- A targeted universe sync of the whole Vancouver Atlas record was dry-run. It moves the Atlas-A census by one scope-limited read (Vancouver's warranty, Organisation-Wide), so the pinned count would need updating.
- That pin change was blocked pending explicit approval, so the sync is not part of this release.
- The gallery wording above comes straight from the Atlas records and supplier pages, and does not depend on it.

Unchanged: every other listing, Your Plot's code and behaviour, the price sorts, and Atlas. No supplier contact.
