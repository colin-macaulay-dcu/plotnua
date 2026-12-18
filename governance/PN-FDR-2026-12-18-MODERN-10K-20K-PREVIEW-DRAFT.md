# Modern · €10,000–€20,000 Garden Room tier (DRAFT, not a founder decision)

**Status: release candidate on PR #255, awaiting founder approval of the three image hashes below.** Colin directed on 18 Dec 2026 that this tier go live through the protected release workflow. The tier is now the default for Modern + €10,000–€20,000 on the branch. This is the 18 December 2026 revision of draft PR #255.

## Six cards

The preview opens only with `?preview=modern-10k-20k`, for Modern + €10,000–€20,000. Without the parameter the journey is unchanged.

| Slot | Product | Basis |
|---|---|---|
| 1 | Adman Multiroom 3 m × 4.2 m (`recXi7u4Hv7tTcB80`) | Atlas price record `rec6P2loZeEV7cPAj`: €11,250, VAT included, Standard Price, Verified, checked 17 Dec. Installed. Base and mains connection excluded. |
| 2 | Steeltech Home Office 3 m × 3 m grey (`recyZV6ZptbMTyXvC`) | Atlas `recQoUhNKE71GoREz`: €11,490, VAT included, Standard Price, Verified, checked 17 Dec. Concrete base required; installation scope not stated. |
| 3 | East Coast Carpentry Premium Composite 4 m × 3 m (`recMklMPlZN6DAmwc`) | Atlas `recIszql4JDtqnQmH`: €18,950, VAT included, Standard Price, Verified. Installed. Dublin and Wicklow only; SWA connection separate. |
| 4 | Shed Factory Ireland 16 × 10 ft Ultimate OMG | Published price, not an Atlas record, so not a budget match. |
| 5 | SteelFrame Garden Room | Published price range, not an Atlas record, so not a budget match. |
| Plot Twist | Loghouse 4 × 6 m glamping pod | Catalogue price with options, 2026 booklet p. 59. |

Slots 1–3 are rendered by the standard shortlist card and use their founder-approved concept images:
- Adman: `7a30f666bc424662`
- Steeltech: `c42f5b222da8e843`
- East Coast Carpentry: `c54ff25e413b6ae7`, prompt "one anthracite glazed entrance door and one separate window"

**Removed from the first revision:**
- Future Gaff Florence: its modern finish has no separate price.
- MyModular Moderno 8: unit-only price, and the page contradicts itself on delivery.
- The six handover JPGs: no generation record.

**Excluded from the main slots:**
- Concept Modular: its Atlas records are "Starting From" prices excluding VAT.
- Loghouse Hybrid: Loghouse is already the Plot Twist maker.

## Images for slots 4, 5 and Plot Twist (revision 4, 18 Dec 2026)

ChatGPT supplied three photorealistic AI illustrations in `PlotNua-Modern-10k-20k-Images-v3.zip`, with `image-provenance.json`:
- Generator: OpenAI ImageGen.
- Date: 18 Dec 2026.
- Reference inputs: none.
- Prompts: recorded verbatim in `image-provenance-records.json`.

Each original's SHA-256 was checked against the supplied JSON. The WebP derivatives were made with Pillow: LANCZOS resize to 1200 px wide, WebP at quality 84.

| Card | Original PNG SHA-256 (1672 × 941) | Web derivative | Derivative SHA-256 (1200 × 675) |
|---|---|---|---|
| Shed Factory Ultimate OMG | 72391ab39b9227252bf7bfe084593afc560bbfbd818f29b0bd276ac1fd500589 | assets/img/25ed049c5822815b.webp | 25ed049c5822815bd235e8d46a518ac65b6ce650fb5ed0b0a6fa7cfa967e416c |
| SteelFrame Garden Room | c4a010225ce3dc3f0a123374d5bbca5a4fbd604b372541faacd2f105bc2f2028 | assets/img/75351309b993a9bb.webp | 75351309b993a9bb70b6b514fc83a06189792d419e78e1db7b45ed38fe8bbac3 |
| Loghouse pod (Plot Twist) | a621b17ae9dffcb884b534e67a1a6d52f7caa7a2b4859444c800d39d1a4e4e5d | assets/img/9f0efb134742832e.webp | 9f0efb134742832e54f40cbf9a3e4f0bb62f911bad688258594868105ad2fa84 |

Checked against the written specifications on 18 Dec:
- Shed Factory: one glazed double door with one window on each side, and no decking.
- SteelFrame: one half-glass door and one large window.
- Loghouse: timber end wall with one pair of glazed doors, on block pads.

Each card shows an "AI illustration" chip and the caption "AI illustration. Design details may vary. Supplier-approved imagery pending."

**Gate:** the provenance guard declares all three and passes P1, P2 and P8. It refuses them on P5, P6 and P7 until a named human review and a hash-pinned founder decision for the product-card surface are recorded. Production stays gated.

## Approval needed before the gate can pass

The provenance guard refuses the three ChatGPT images on P5, P6 and P7, as it should.

**The change that would clear it is a founder exception in `atlas-tools/validate-image-provenance.js`**, decision `PN-FDR-2026-12-18-MODERN-10K-20K-CONCEPTS`. It would follow the same pattern as `PN-FDR-2026-12-17-GARDEN-ROOM-COVERAGE-CONCEPTS`. Each image would be pinned by:
- the WebP SHA-256 and path;
- a non-Atlas product key;
- the organisation;
- the product-card surface on `your-plot.html`;
- the exact caption;
- an empty reference-inputs list.

Claude's session was blocked from making that edit. It needs Colin's explicit approval, or Colin can make the edit himself.

**East Coast Carpentry correction: not made.** The Atlas price record `recIszql4JDtqnQmH` is Verified and includes VAT. However, the product record `recMklMPlZN6DAmwc` is Status "Researching", certification is "Blocked — Core Attribution or Evidence Missing" and Results eligibility is "Not Eligible — Gold Standard Not Achieved". Atlas therefore does not support marking it safe for matching. The card shows the published installed price, without a verified-match line.
