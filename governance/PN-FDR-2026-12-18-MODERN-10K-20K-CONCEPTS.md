# PN-FDR-2026-12-18-MODERN-10K-20K-CONCEPTS: Modern €10,000–€20,000 shortlist illustrations

**Decision.** On 18 December 2026, Colin MacAulay (founder) explicitly approved three revision 4 OpenAI ImageGen illustrations for use on their named product cards in the Modern €10,000–€20,000 garden-room shortlist (PR #255).
- He reviewed the desktop and mobile previews.
- His approval includes the Shed Factory illustration as shown, with horizontal cladding.
- The AI illustration labels and captions are retained.
- **This decision covers illustration use only. Merge and production deployment need a separate founder decision.**

| Card (product key) | WebP asset | WebP SHA-256 | Original PNG SHA-256 |
|---|---|---|---|
| Shed Factory Ireland 16 × 10 Ultimate OMG (`shed-factory-ultimate-omg-16x10`) | assets/img/25ed049c5822815b.webp | 25ed049c5822815bd235e8d46a518ac65b6ce650fb5ed0b0a6fa7cfa967e416c | 72391ab39b9227252bf7bfe084593afc560bbfbd818f29b0bd276ac1fd500589 |
| SteelFrame Garden Room (`steelframe-garden-room`) | assets/img/75351309b993a9bb.webp | 75351309b993a9bb70b6b514fc83a06189792d419e78e1db7b45ed38fe8bbac3 | c4a010225ce3dc3f0a123374d5bbca5a4fbd604b372541faacd2f105bc2f2028 |
| Loghouse 4 × 6 m glamping pod, Plot Twist (`loghouse-glamping-pod-4x6`) | assets/img/9f0efb134742832e.webp | 9f0efb134742832e54f40cbf9a3e4f0bb62f911bad688258594868105ad2fa84 | a621b17ae9dffcb884b534e67a1a6d52f7caa7a2b4859444c800d39d1a4e4e5d |

**Provenance.**
- Generator: OpenAI ImageGen, 18 Dec 2026.
- Reference inputs: none.
- Prompts: recorded verbatim in `image-provenance-records.json`.
- Derivatives: Pillow LANCZOS resize to 1200 × 675, WebP at quality 84.
- Hash check: on 18 Dec each WebP hash was checked against its register record and the file on the PR branch. Each original hash was checked against the supplied `image-provenance.json`.
- Supplier permission: NOT_GRANTED. These are original generations from written specifications.

**Scope of the exception.** It is pinned in `atlas-tools/validate-image-provenance.js` (`FOUNDER_M1020_CARDS`). Each image is bound by:
- its SHA-256 and path;
- its non-Atlas product key (a record carrying an Atlas product id is refused);
- its organisation;
- the `product-card` surface on `your-plot.html` only;
- the exact caption "AI illustration. Design details may vary. Supplier-approved imagery pending.";
- an empty `reference_inputs`.

It opens `product-card` to no other image. `atlas-tools/prove-m1020-exception-narrow.mjs` proves this: 10 widening faults, all refused.

**Named human review.** Each record carries `human_review` by Colin MacAulay (founder), 18 Dec 2026.

**Related.** The tier is the default shortlist for Modern + €10,000–€20,000. It shows three Atlas records (Adman, Steeltech, East Coast Carpentry), two published supplier prices (Shed Factory, SteelFrame) and the Loghouse Plot Twist.

The East Coast Carpentry product record is "Researching", its certification is Blocked and it is Not Eligible. Its card therefore shows the published installed price, with no verified-match line.
