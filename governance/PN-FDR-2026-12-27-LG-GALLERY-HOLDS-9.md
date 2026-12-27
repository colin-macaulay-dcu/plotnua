# PN-FDR-2026-12-27-LG-GALLERY-HOLDS-9

**Decision (Colin MacAulay, founder, 27 Dec 2026):**
- "Resolve the nine outstanding Garden Rooms cards … take unresolved or held listings off the public Garden Rooms gallery using reversible publication holds. Keep Atlas records and existing image declines."
- Scope, as clarified: "Scope removals to the nine named Garden Rooms listings on the public Living in the Garden gallery only. Do not apply a maker-wide hold across Your Plot or search … For accurate listings with image-only declines, keep the text listing unless evidence shows the supplier also declined being listed or does not serve Ireland."

**Mechanism:** a new gallery-only register, `atlas-tools/prototypes/garden-buildings/lg-gallery-holds.json`.
- `build.py` leaves each listed id out of the gallery, both on a full build and with `--apply-gallery-holds` on the page as it stands.
- It is reversible: delete the row and rebuild.
- Atlas records and the catalogue universe are unchanged, so Your Plot, search and matching are unchanged.

## Card-by-card outcome
| Card (Atlas) | Evidence | Outcome |
|---|---|---|
| Sanctum · Hampton 2.4 × 2.4 m (`recYMkEgF4dxk7iSP`) | On 2 Oct 2026 Sanctum said the Republic of Ireland "is not practical from a travel perspective" (IPO C2-FOLLOWUP-SANCTUM-GARDEN-STUDIOS-20261002). | **Gallery hold.** The image decline stands. |
| Booths · QC8 Gym (`recyqFWqZEX7pnIiv`) | No QC8 is on the supplier's site (only QCB5 and QC9). Delivery: England only. | **Gallery hold.** |
| Green Retreats · G2 2.8 × 2.7 m (`rece4PEPCVbX0Ll8r`) | Delivery is "within 100 miles of HP18". | **Gallery hold.** |
| KC Modular · 6 × 5 m Pavilion MB 20K (`recRyx6G2ZUspAfg0`) | "UK mainland delivery". The page gives conflicting codes and prices. | **Gallery hold.** The maker's only listing, so the KC card leaves the gallery (77 → 76 makers). |
| Bertilo · Concept Office (`recv567ypoUWHSHgD`) | Irish availability is unconfirmed (no reply to the 2 Oct outreach). The image is founder-held. | **Gallery hold.** |
| MyCabin.ie · Laois 3 × 3 m (`recTM01YMlTcsXklz`) | Irish supplier. The 17 Sep 2026 reply declines the image and pilot proposition only; it does not decline listing. | **Kept as a text-only listing.** The image decline (IPO-MYCABIN-20260917) is preserved. |
| Big Man Tiny Homes · Deluxe Home Office (`rech2D1aCz41kZtc5`) | Cork maker. The page says "25sqm" but "3m x 5.5 m"; the plan is L-shaped. The gallery entry shows no size. | **Kept as a text-only listing.** No unsupported size claim is displayed. |
| Modular Outlook · Garden Room & Home Office (`rec4FLya6JANt0656`) | Irish maker. The link goes to /1-2-bed/, which hosts the garden-room brochure PDF. | **Kept as a text-only listing.** Pointing the link at the PDF is a recommended Atlas correction, not made here. |
| Rayco · entry range (`recDIcUb7S6pP8JCx`) | Wexford maker. The link to /homes/garden-rooms is a valid garden-rooms page. | **Kept as a text-only listing.** |
