# PN-FDR-2026-12-18-MODERN-STUDIO-SPROUT-CONCEPTS: Sprout Pod and Modular House Studio card illustrations

**Decision.** On 18 December 2026, Colin MacAulay (founder) approved two exact WebP files for inclusion in draft PR #262 as labelled AI concept illustrations.
- He reviewed the desktop and mobile card previews.
- The caption is "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
- One "AI illustration" chip is shown on the image.
- **This decision covers illustration use only. Merge and production deployment need a separate founder decision.**

| Card (Atlas product) | Shortlists | WebP asset | WebP SHA-256 | Original PNG SHA-256 |
|---|---|---|---|---|
| Sprout Pod Garden Room 3.0 × 2.0 m, standard anthracite panel (`recJSRoTiZ7nXLGOq`) | Modern, Not sure | assets/img/3af1e311f4391db4.webp | 3af1e311f4391db49679a882801c941cd02e162dc79dd23ad718c1eb7eb741a6 | 40fc860fe36caac0f49cfd4b0e191681d3e5f848f0aa56108ee02888725b0dd0 |
| Modular House, The Studio 25 m² (`recbwAaAUFUWj5OvT`) | Modern, €30,000+ and Not sure | assets/img/99033b3a0d445c17.webp | 99033b3a0d445c1779606c6f96b97d49ff466452daadb30d82375d66e1dcd95b | 8c3e8869c7df9bbe3d67e16c54be12d20a00d8b63d50164ce74474014032fc65 |

**Provenance.**
- Generator: OpenAI ImageGen, 18 December 2026. This is stated in `provenance.txt` in `modern-garden-room-concepts.zip`, which Colin supplied (zip SHA-256 3221d4f9e744d4aa605e2e6a4e122a12a9586838f995817836f6a8824eba9758).
- Both original PNGs are 1536 × 1024, and both hashes match `provenance.txt`.
- Reference inputs: none.
- **Prompts.** The register records the full prompts drafted for these images. ChatGPT generated each image from its own **shortened version** of the drafted prompt, and the exact shortened text was not kept. Each record therefore carries `prompt_basis.status = DRAFTED_PROMPT_SHORTENED_BY_CHATGPT`, and the drafted prompt is not presented as the verbatim generation prompt.
- Derivatives: Pillow 13.0.0, Lanczos resize to 1200 × 800, WebP quality 86, method 6. No crop and no other edit.
- Specification basis:
  - Sprout Pod: Atlas records an anthracite roof and panel walls as standard, with a standard metal panel front. The door and window arrangement is illustrative.
  - Studio: Atlas records 25 m² (5.0 × 5.0 m or 6.0 × 4.15 m), a steel frame, composite cladding and uPVC glazing. The glazing layout, roof form and finishes are illustrative.
- Supplier permission: NOT_GRANTED (Sprout Pod and Modular House outreach awaiting reply).

**Scope of the exception.** It is pinned in `atlas-tools/validate-image-provenance.js` (`FOUNDER_STUDIO_SPROUT_CARDS`), in the same form as the other original-concept decisions. Each image is bound by:
- its SHA-256 and path;
- its Atlas product id and organisation;
- the `product-card` surface on `your-plot.html` only;
- the exact caption;
- an empty `reference_inputs`;
- supplier permission NOT_GRANTED.

**Replaced image.** The Studio card's previous illustration, `assets/img/b96c8bad092cfc38.png` (PN-FDR-2026-12-16-MODERN-GARDEN-ROOM-AI-CARDS), moves to `superseded_records` and its file leaves the branch.

**Named human review.** Each record carries `human_review` by Colin MacAulay (founder), 18 December 2026.
