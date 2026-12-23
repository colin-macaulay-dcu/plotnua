# Package N · Privacy notice V23 draft: homeowner introductions and quote requests

Status: **ready for founder approval (23 Dec 2026). Not applied to `privacy.html`, not released.** The exact change
is `atlas-tools/privacy_v23_layer.py` (apply with `--apply` only after approval), and its proof
`atlas-tools/prove-privacy-v23.py` binds the wording to the Worker's code.
It replaces the unpublished V20 draft in `PACKAGE-N-INTRODUCTIONS.md` §2. Since then the "V20" label has been used by
the PlotArt notice, the live notice is V21, and V22 is pending in PR #147.

Applied after approval with a `privacy_v23_layer.py` + `prove-privacy-v23.py` pair, the same pattern as V21 and V22,
on top of whichever of V21 or V22 is live. If you prefer one release, it can be folded into V22.
Version label: `V23 · Homeowner introductions and quote requests, privacy notice 2027-01-INTRODUCTIONS-V1`.
The Worker's `INTRO_PRIVACY_VERSION` is set to the same label when the notice is published.

Quote buttons stay **disabled**. NOOK Prefab's 12 Nov email confirms a trial of direct introductions, but it names
neither NOOK 10 nor NOOK 20, and it does not confirm sale reporting by referral reference. `INTRO_SUPPLIERS` and
`plotnua-introductions.json` `suppliers` stay empty until that is confirmed in writing.

## 1 · New section after §6: "6A. Homeowner Introductions and Quote Requests" (`id="introductions"`)

> Some PlotNua pages let you ask PlotNua to introduce you to a supplier, or to request a quote for a specific product
> through PlotNua. It is free, and you are under no obligation to buy anything.
>
> **What we collect.** Your name, your email address, your county, your project timeframe and, if you choose to add
> one, a short description of your project. We also record the PlotNua page you used, the product (for a quote), the
> supplier you chose (if any), the date and time, a reference number for your request, and a record of the exact
> permission wording you agreed to. We do not ask for your phone number, Eircode or address, and we do not record your
> IP address with your request.
>
> **Requests that do not name a supplier.** PlotNua uses what you send to review your request and reply to you. Your
> details are not shared with any supplier unless you later agree to a supplier we name to you.
>
> **Quotes and introductions to a named supplier.** These are offered only for suppliers that have agreed in writing
> to receive introductions, and only for the products that agreement covers. If you agree that PlotNua may share your
> enquiry with that supplier, a person at PlotNua sends it your name, email address, county, timeframe, your
> description (if you added one), the product and your reference. This is not done automatically, and nothing is sent
> to a supplier until a person at PlotNua sends it. From that point the supplier handles your details under its own
> privacy policy, and any agreement you make is between you and the supplier.
>
> **References and referral fees.** PlotNua researches suppliers independently. Where a commercial referral
> arrangement exists, PlotNua may receive a referral fee. Such arrangements do not determine our editorial
> recommendations. Where a supplier has agreed to do so, it may tell us, by your reference, whether an introduction led
> to a sale, and we record that against your request. We do not use cookies or tracking links to attribute
> sales.
>
> **How it works.** Requests are received by a PlotNua service hosted on infrastructure provided by Cloudflare and
> recorded in Airtable. When a request arrives, an email delivery service acting for PlotNua under its data processing
> terms sends PlotNua a short internal notice. The notice contains the reference, the county, the timeframe, the
> product (if any) and the supplier named (if any). It never contains your name, email address or description.
>
> **How long we keep it.** Each request carries a deletion date 12 months after it is made, and is deleted
> automatically shortly after that date. We keep a request for longer only while it is still active, or where we must
> keep a record for legal or accounting reasons (for example, a referral fee that has been invoiced). In that case we
> record the reason, keep only what that record needs, and delete it when the reason no longer applies. Deleted records
> may remain for a limited period in our service providers' recovery systems before they are permanently removed.
>
> **Your choices.** You can ask us at any time to delete your request, or withdraw your permission to share it with a
> supplier. Withdrawing does not affect anything shared before you withdrew. To do either, contact hello@plotnua.ie.

## 2 · Consequential edits to existing sections

- **§2 Information We Collect.** After the supplier-enquiry sentence, add: "If you request an introduction or a quote
  through PlotNua, we collect the information described in Section 6A."
- **§3 How We Use Your Information.** Add to the list: "to review introduction and quote requests, reply to you and,
  only with your permission, pass your request to the supplier you chose".
- **§10 Third-Party Services and Links.** Add: "Introduction and quote requests described in Section 6A are received
  by a PlotNua service hosted on infrastructure provided by Cloudflare and recorded in Airtable in their own table;
  PlotNua's internal notice of a new request is sent by an email delivery service acting for PlotNua under its data
  processing terms."
- **§11 Legal Basis for Processing.** Add: "For introduction and quote requests (Section 6A): steps taken at your
  request and PlotNua's legitimate interest in responding to enquiries; your consent to share your request with the
  supplier you chose; and, where a supplier reports an outcome, PlotNua's legitimate interest in checking referral
  fees."
- **§12 How Long We Keep Information.** Add: "Introduction and quote requests carry a deletion date 12 months after
  they are made and are deleted automatically shortly after it, unless still active or needed as a legal or
  accounting record, as described in Section 6A."
- **§17 Changes to This Policy.** "Last updated" becomes the month V23 is published.

## 3 · Cross-check: every statement against what the code does (main `eba2a6fb` + this branch)

| Notice says | What the system does | Evidence |
|---|---|---|
| Collects name, email, county, timeframe, optional description | The Worker accepts only these homeowner fields. County must be one of 32 counties, timeframe one of five values, description at most 1,000 characters | `introduction.js` handler: `ALLOWED` keys, `COUNTIES`, `TIMEFRAMES`; Airtable fields `homeowner_name`, `homeowner_email`, `county`, `timeframe`, `description` |
| Records page, product, supplier, date/time, reference, permission wording | Writes `page`, `product_id` (product quotes only), `supplier_name`, `created_at`, `request_id` (`PNI-…`), `consent_text_hash` (SHA-256 of the exact sentence shown) and `privacy_version` | `fields` object in `handleIntroduction`; spec `airtable-introduction-requests.json` (20 fields); I56 and I57; the wording is recoverable from the row alone through the retained register (§3B) |
| No phone, Eircode, address or IP address recorded | None of these are accepted keys. The rate limit is one global in-memory counter, with no per-IP key. No `console` logging | `ALLOWED` list; `hits.set('intro', …)`; no `console.` in `introduction.js` |
| Timing and honeypot not mentioned | `elapsed_ms` and `gotcha` are checked and then discarded, never stored | handler: checked before any field, absent from `fields` |
| Named-supplier quotes only for suppliers with a written agreement, only covered products | `supplier` must be in `INTRO_SUPPLIERS`, and `product` must be in that entry's `products`; otherwise the request is refused and nothing is written. Both lists ship empty | I01, I58–I61 |
| A person at PlotNua sends it; nothing automatic | The Worker contacts only Airtable and the founder-notice email service. There is no supplier delivery code. The `introduced_to` and `INTRODUCED` status are set by a person | `fetch` targets in `introduction.js`; the spec's `founder_fills` |
| What is sent to the supplier | The manual handoff, defined by the approved consent sentence and the email drafted for Dimple: name, email, county, timeframe, description, product, reference | `SUPPLIER_CONSENT_TEMPLATE`; NOOK draft email (23 Dec) |
| Sale outcome recorded by reference | **Process, not code.** Reconciliation is manual, in `notes`, or in the optional `sale_reported` fields if approved. The notice makes it conditional on the supplier agreeing to report, which NOOK has **not** yet confirmed | readiness doc §3 |
| No cookies or tracking links for attribution | The quote form sends no partner link or code. The optional analytics events `pn_quote_*` fire only with statistics consent and carry no personal data | `lg-gallery.js` `qev()` |
| Internal notice: reference, county, timeframe, product, supplier; never name, email or description | `founderNotice()` text contains exactly these, plus a fixed instruction line | I68; the founder-notice checks in `prove-introduction.mjs` |
| Deletion date 12 months; deleted shortly after | `delete_after` = created + 12 months. The daily cron at 03:23 UTC deletes rows whose `delete_after` is before today and whose `retain_reason` is empty, so deletion happens on the first run after that date | `deleteAfter()`, `purgeExpired()`, I47–I55 |
| Longer only while active, or for a legal or accounting record | `retain_reason` (set by a person) stops deletion. When it is cleared, the next run deletes the row | I48 and the mutation set |
| Provider recovery systems | Airtable trash and revision history keep deleted rows for a plan-dependent period. Email-service logs hold only the founder notice, which has no contact details | `PACKAGE-N-INTRODUCTIONS.md` §2A |
| Delete or withdraw on request | Handled manually at hello@plotnua.ie. A person deletes the row | manual process |

**Gap found and corrected in this draft.** The V20 draft said requests are "deleted automatically 12 months after
they are made". The cron actually deletes them on the first daily run *after* the deletion date. The wording is now
"shortly after that date", which is accurate.

## 3A · Mismatches and conditions flagged for approval (23 Dec 2026)

Each item is a place where the notice is true only if something is done, or where wording was changed to match the
code.

1. **Deletion timing (wording corrected).** Rows are deleted by the 03:23 UTC run on the first day *after* their
   deletion date. They are not deleted exactly at 12 months. The notice says "shortly after that date".
2. **Deletion depends on a switch (condition).** The daily deletion runs only while `INTRO_WRITES_ENABLED` or
   `INTRO_RETENTION_ENABLED` is `"true"`. Both ship `"false"`. If writes are later switched off with retention also
   off, expired rows would stop being deleted and the notice would be untrue. **Condition:** set
   `INTRO_RETENTION_ENABLED="true"` at the console before the first real row is written, and never switch it off while
   rows exist. This is already step D18 of the private test.
3. **Deletion failures are silent (condition).** If Airtable refuses or fails, the run counts a failure and returns.
   The next day's run retries, because overdue rows still match. There is no alert, so a lasting failure would go
   unnoticed. **Condition until an alert exists:** check the table for overdue rows at least monthly. "Shortly after"
   holds only while the runs succeed.
4. **Internal notice (matches; one detail).** It contains the reference, supplier (or "General (no supplier named)"),
   county, timeframe, and the product as its **Atlas record id** (for example `recDa5vihxcYG9xoH`), not its name. It is
   sent only after the row is recorded, and not for a duplicate. It never contains the name, email or description:
   the function has no access to them, and `prove-privacy-v23.py` W4 runs it.
5. **Privacy version label (fixed in this change).** The Worker default was the old V20-era label
   `2026-12-INTRODUCTIONS-V1`. It is now `2027-01-INTRODUCTIONS-V1`, equal to the notice (W6). The console value must
   match, because deploys keep console variables. Set the month to the month of publication.
6. **Sale outcome (matches, no new fields).** The optional `sale_reported` fields are **not** in this release. An
   outcome a supplier reports is noted by a person in `notes`, which matches the notice's "we note that against your
   request". This is conditional on the supplier agreeing to report. NOOK has not confirmed.
7. **Edge logs (wording scoped).** The notice says PlotNua does not record the IP address *with your request*. That is
   true: the Worker neither reads nor logs it. Cloudflare's own network handling is covered by §10's existing Cloudflare
   wording.
8. **Delete or withdraw on request (process).** This is manual: a person deletes the row. No code is needed, but it
   must be done within the statutory period.

## 3B · Consent trace: from a request to the exact wording accepted (added 23 Dec 2026)

**What the row holds.** The row keeps `kind`, `supplier_name`, `privacy_version` and `consent_text_hash`. The Worker
refuses a request unless the sentence the page sent hashes to the canonical sentence. That is `GENERAL_CONSENT`, or
`SUPPLIER_CONSENT_TEMPLATE` with the allow-listed trading name in place of `[supplier name]`. It then stores that
canonical hash, and `privacy_version` = `INTRO_PRIVACY_VERSION`.

**The gap before this revision.** The wording existed only as constants in the deployed Worker source. A future change
of wording would have left old hashes resolvable only by digging through git history. No record said which wording
went with which notice version, so "a record of the exact permission wording you agreed to" was not independently
supported.

**The fix (design).** `worker/garden-lead/consent-wording-register.json` is the retained source.
- It is **append-only**. Each wording has an id (`PNI-CONSENT-GENERAL-1`, `PNI-CONSENT-SUPPLIER-1`), its exact text or
  template, its hash and the privacy versions it was used under.
- Each privacy version maps to the notice that carries it (`2027-01-INTRODUCTIONS-V1` →
  `atlas-tools/privacy_v23_layer.py`, `#introductions`).
- A change of wording therefore means a **new** entry plus a new privacy label. Existing entries are never edited.

**Recovery.** For a row, rebuild each register sentence of the row's `kind` listed under its `privacy_version`
(inserting `supplier_name` for a supplier template). Keep the one whose SHA-256 equals `consent_text_hash`.
`node test/trace-consent.mjs <hash> <privacy_version> [supplier_name]` does this.

**Proofs.**

| ID | What it proves |
|---|---|
| I69 | The register holds the Worker's exact current wording, with correct hashes and unique ids. |
| I70 | A synthetic general request through the Worker recovers exactly one sentence, the one sent, using only the written row and the register (hashes recomputed independently with `node:crypto`). |
| I71 | The same for a synthetic supplier quote request (disposable allow-list); the recovered sentence names that supplier. |
| I71b | Changing the row's supplier or privacy version recovers nothing. |
| I72 | Append-only: every register entry already on main is still present and unchanged. |
| I72b | The Worker's privacy label is in the register and names the notice file that declares it. |
| N25 | Mutation: dropping `privacy_version` from the row is caught by I70 and I71. |
| prove-privacy-v23 W7 | The register holds the sentences the pages render (`plotnua_introductions.py`) and maps this notice's label to this notice. |

The notice wording ("a record of the exact permission wording you agreed to") now agrees with the design and is
unchanged.

## 3C · V23 against pending V22 (PR #147): overlap and release order

V22 (`dev/privacy-v22-final`, 1612681e, based on d04cc397) is **stale**. Its last anchor, `Last updated: November 2026`,
no longer exists on main, which already says December 2026, so it must be rebased before release whatever the order.
With that one anchor adjusted, tested mechanically on current main:

| Section | V22 | V23 | Overlap |
|---|---|---|---|
| §2 | none | pointer to §6A | none |
| §3 | none | one purpose bullet | none |
| §5 | new "Correspondence with artists, suppliers, partners and enquirers" | none | **Scope only.** V22's sub-section covers correspondence "outside the forms and registers described elsewhere". Introduction requests are a form described in §6A, so they stay with V23. After an introduction, any further email with the homeowner falls under §6A's "reply to you", not V22's. Consistent; no wording change. |
| §6A | none | new section | none |
| §8 | business contacts / Host Art wording | none | none |
| §10 | Resend and Anthropic paragraphs (anchor: Resend sentence) | one sentence before the Idea Board line, naming Resend as "the same email delivery service" | Different anchors in the same section. Both orders give an identical page. |
| §11 | rewrites the "legitimate interests in operating and improving the website" bullet | adds a 6A bullet before the "taking steps at the visitor's request" bullet | Adjacent bullets, no textual collision. Both orders give an identical page. |
| §12 | two retention lines after the PlotArt business line | one line after the supplier-enquiries line | Different anchors. Both orders give an identical page. |
| "Last updated" | changes it | leaves it | V22's anchor must be rebased. V23 sets the month only at its own release. |

- **Text:** V22 then V23, and V23 then V22, produce **byte-identical** pages. V23 stays exactly reversible either way.
- **Code overlap:** both change `privacy_v21_layer.without_v21()` to remove the layer above V21 first. Whichever
  merges second chains them: `without_v21` → `without_v22` → `without_v23`.

**Proposed release order.**
1. **V23 when the introduction flow is ready for its private test**, independently of V22. V22 carries its own
   conditions (outreach suspension, legal interpretation, the billing entity), and nothing in V23 depends on V22.
2. **V22 rebased afterwards**, adding the chain step above.

If you approve both together, one release with V22 then V23 works just as well.

## 4 · Private end-to-end test: when and what

Run it only once **both** of these are approved and in place:
- this notice, published as V23 with the Worker's `INTRO_PRIVACY_VERSION` matching;
- the 20-field table, created and read back.

Steps (Package N §4 C–D):
1. Redeploy the closed Worker from main. The 26 Nov deploy predates `product_id` and duplicate handling.
2. At the Cloudflare console set `INTRO_WRITES_ENABLED=true`, `INTRO_NOTIFY_ENABLED=true` and the secrets.
   `INTRO_PUBLIC_ENABLED` stays `false`, and `INTRO_SUPPLIERS` stays empty.
3. `PNL_PREVIEW_KEY=… node worker/garden-lead/test/e2e-private.mjs` sends one marked general request through the
   preview gate. No supplier is named or contacted.
4. Check by hand:
   - two rows, with `test_record` ticked, `product_id` empty and `delete_after` 12 months ahead;
   - two founder emails with no name, email or description;
   - the same reference returned on a repeat submission, with no extra row.
5. **Retention (mandatory, all three).** The run makes two marked rows (D2 and D12d).
   - **Expired row:** backdate the first row's `delete_after`, with `retain_reason` empty. The next 03:23 UTC run must
     delete it.
   - **Retained row:** backdate the second row and set `retain_reason`. The same run must keep it, unchanged.
   - **Release:** clear the second row's `retain_reason`. The following run must delete it.
   - If any overdue row without a `retain_reason` survives a run, step D **fails**.
   - The consent trace (`trace-consent.mjs`) must recover the general sentence from each row.
6. Switch writes and notices back off until the NOOK scope is confirmed.

The product path (NOOK 10 and NOOK 20) is not tested against production until NOOK confirms in writing. It is covered
by the local Worker proofs I58–I68, which use a disposable allow-list and stubs.

## 5 · Future NOOK configuration (recorded 23 Dec 2026; NOT applied, the allow-list stays empty)

Apply only after NOOK confirms in writing that the direct-introduction trial covers both models **and** that NOOK will
report completed sales by PlotNua's referral reference. Both entries must carry the readable product name with the
Atlas id:

| Atlas id | Product name (as on Living in the Garden) | NOOK page |
|---|---|---|
| `recDa5vihxcYG9xoH` | NOOK 10 | https://nookprefab.com/pages/nook-base-garden-room |
| `rectQX4XpBbD6H3LU` | NOOK 20 | https://nookprefab.com/pages/nook-double-garden-room/ |

Target shape:
- **Worker `INTRO_SUPPLIERS`:**
  ```
  'nook-prefab': { name: 'NOOK Prefab', agreement: '<date and ref of Dimple's written confirmation>',
                   products: { recDa5vihxcYG9xoH: 'NOOK 10', rectQX4XpBbD6H3LU: 'NOOK 20' } }
  ```
- **Site config:** `atlas-tools/release/plotnua-introductions.json` `suppliers` gets the same entry (P07 requires the two
  to match).

The internal notice would then read `Product: NOOK 10 (recDa5vihxcYG9xoH)`.

This needs one small Worker change, proposed but not made here:
- `products` becomes an id-to-name map;
- the scope check and the notice read it;
- tests I58–I68 and W4 are extended to require the name.

It ships with the NOOK entry, for your approval. The notice wording ("the product") already covers a name.
