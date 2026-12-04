# Stripe TEST-mode check pack: card and Klarna (runbook)

Prepared 4 December 2026 on the non-production branch `dev/plotart-klarna-switch-and-purchase-event`.

**Status: not active and not authorised.** Online payment completion has been suspended since 2 December 2026, and Klarna is not authorised. Nothing here deploys, enables or changes a live setting. The pack talks only to Stripe **TEST** mode, or to an offline mock. It refuses a live key before making any request.

It gathers the evidence for the AML founder checklist (`plotart-aml/10`):

| Checklist item | What the pack shows |
|---|---|
| **8** Artists able to take payments | Why the Studio showed no artist ready after 2 Dec (mechanism, local). That onboarding, capabilities and the Studio's "ready" mapping work on a TEST account. Card payments and refunds are unchanged |
| **9** Purchase measurement | The confirmed-sale (`purchase`) event for a paid order, with no personal data. Proof that it is connected to no page |
| **K3** Stripe TEST check | Whether the platform can request `klarna_payments` on a full-Dashboard (Standard-type) artist account. Klarna Checkout Session and payment as direct charges. Model B reads Klarna's fee and its VAT and reimburses it |
| K2 (supporting) | `CHECKOUT_KLARNA` off gives card only. On, it applies only to eligible single-artwork orders |
| K4 (supporting) | How Klarna refunds behave, as the basis for the drafted PA-BPT and PA-PAY clauses |

## Files

- `test/stripe-testmode-klarna.mjs`: the pack. Phases: `mechanism switch onboarding capabilities card klarna modelb refunds webhook ga4`.
- `test/mock-stripe-klarna.mjs`: an offline, stateful mock of the Stripe TEST endpoints the pack uses. It refuses every other host.
- `test/prove-klarna-test-pack.mjs`: proves the pack offline, with negative controls (17 checks).
- Evidence is written to `stripe-test-evidence/klarna/` (or `klarna-mock/`), which Git ignores. It is JSON and Markdown and holds no secrets.

## 1. Offline proof (runs now, no keys)

```
cd worker/plotart-studio
node test/prove-klarna-test-pack.mjs              # 17/17
node test/stripe-testmode-klarna.mjs --mock       # 47 checks: 41 PASS, 6 INFO, 0 FAIL
```

A mock run proves the script, not Stripe. Every provider result is labelled `mock`.

## 2. Prerequisites for the real TEST run

1. **A Stripe TEST secret key** (`sk_test_…` or a restricted `rk_test_…`). It needs these permissions on Connect accounts: Accounts write, Checkout Sessions, PaymentIntents, Charges, Refunds, Application fees, Events read.
   - The existing GitHub environment `checkout-test` holds `CHECKOUT_TEST_STRIPE_SECRET_KEY`.
   - Do not put a key in a file, in chat or in this repository.
2. **An onboarded TEST connected account** (`CHECKOUT_TEST_ACCOUNT`).
   - Option 1: reuse the account named `reuse_account` in `test/stripe-test-run.json`.
   - Option 2: run phase `onboarding` once, then complete the O2 link with Stripe's TEST data.
3. **Optional:** Playwright Chromium, which clicks Stripe's TEST "Authorise test payment" page headlessly. Without it, the link is written to `klarna-authorise-link.txt` for one manual click.

## 3. Running it

**On the founder's own machine** (the key stays in the shell):

```
cd worker/plotart-studio
read -s STRIPE_SECRET_KEY && export STRIPE_SECRET_KEY
export CHECKOUT_TEST_ACCOUNT=acct_…              # the TEST connected account
node test/stripe-testmode-klarna.mjs             # all phases
# with headless authorisation:
KLARNA_AUTHORISE=playwright PLAYWRIGHT_FROM=/path/with/node_modules node test/stripe-testmode-klarna.mjs
# or wait up to 3 minutes while you click the link yourself:
KLARNA_WAIT_SECONDS=180 node test/stripe-testmode-klarna.mjs
```

**From GitHub Actions:** not wired.

- `plotart-checkout-stripe-test.yml` runs only on pushes to `plotart/managed-checkout-pilot` or `plotart/multi-artist-basket`, or by dispatch from `main`. It runs `stripe-testmode-checks.mjs`.
- To run this pack there, the workflow needs one extra step, `node test/stripe-testmode-klarna.mjs`, using the same secret and `CHECKOUT_TEST_ACCOUNT` variable. Add it only as part of a governed change to `main`, with the founder's approval of the `checkout-test` environment run.

**Never:**
- set `CHECKOUT_KLARNA` in any configuration (the pack switches it on only inside its own process);
- use a live key;
- point the pack at a production artist's account.

## 4. Expected results and what each one decides

| Id | Expected | Evidences | If it differs |
|---|---|---|---|
| M1–M6 | PASS (local) | 8 | Code changed: re-read `checkout.js` `membership` and `switches` |
| M7 | PASS: accounts are `dashboard: full` (Standard-type, not Express). They request `card_payments` only | K3 | — |
| K2a–K2d | PASS | K2 | Switch logic regressed. Stop |
| O1–O3 | PASS: configuration accepted. Onboarding link on stripe.com. A new account cannot take charges | 8 | Accounts v2 or API version changed. Stop |
| O4–O5 | PASS: the TEST account is charges-, details- and payouts-enabled. The Studio maps it to **ready** with a key and **not ready** without one | 8 | Onboarding incomplete on the TEST account: finish it |
| C1 | PASS: `card_payments` active | 8 | — |
| C2, C3 | INFO: `transfers` and `klarna_payments` as found | 8 / K3 | — |
| C4 | PASS: the platform can request `klarna_payments` | **K3** | **INCONCLUSIVE** means Stripe leaves Klarna to each artist's own Dashboard. That is then an artist action, and the founder decides how to ask |
| C5 | PASS: `klarna_payments` is active with nothing new due | **K3** | INCONCLUSIVE plus new requirements means artists must accept or supply something: **founder decision on artist consent** |
| PC1–PC3 | PASS: a card-only session; a card direct charge with the €150 fee; Model B reads the card fee | 8 | Stage 1 regression. Stop |
| PK1 | PASS: Stripe accepts the card plus Klarna session the pilot would create | **K3** | FAIL with `payment_method_unactivated`: Klarna is not active on the account (see C4/C5) |
| PK2–PK3 | PASS: requires_action, then succeeded, as a `klarna` charge with the €150 application fee | **K3** | INCONCLUSIVE: click the link and re-run |
| PK4 | INFO: €4,500 by Klarna is not completed | K3 | — |
| MB0 | PASS: 6.14% + €0.49 → €61.87 on €1,000; €66.47 on €1,075 including delivery | K3 | — |
| MB1 | PASS: the whole Klarna fee is classed as processing, nothing excluded | **K3** | FAIL: `NOT_PROCESSING` in `checkout.js` excludes a Klarna fee line. Fix before activation |
| MB2 | PASS: VAT is 23% of the fee | **K3** | INCONCLUSIVE: no VAT line in TEST. Confirm on the first live statement |
| MB3 | INFO: the fee charged compared with the published 4.99% + €0.40 | K3 | TEST pricing may differ from live |
| MB4 | PASS: exact, idempotent application-fee refund of the fee plus VAT | **K3** | — |
| RF1–RF3 | PASS: partial and full Klarna refunds (may be pending first); the commission left after Model B is returned and no more | K4 | RF2 INCONCLUSIVE: the refund is still pending. Re-read later |
| RF4 | PASS: a card refund | 8 | — |
| RF5 | INFO: Klarna disputes cannot be simulated in TEST | K4 | — |
| W1–W3 | PASS: `account.updated` writes the cached flags; live events are refused; every Klarna-relevant event is handled and forwarded | 8 / K3 | — |
| W4 | INFO: the event types generated | K3 | — |
| G1–G3 | PASS: the purchase payload has no personal data or payment method, and is connected to nothing | **9** | — |

**K3 is met** when C4, C5, PK1, PK3, MB1, MB2 and MB4 all PASS. Record the run, the date and the evidence file in `plotart-aml/10` (K3 and item 8). **Item 8 is not closed by TEST alone** (section 5).

## 5. Item 8: the non-personal confirmation for production

TEST keys cannot read live artist accounts. The adapter refuses a test key in production, and an account from the other mode is never "ready" (M6). The production state therefore needs one of the following.

**(a) Aggregate of the Studio's cached flags (counts only).** This shows the state as at 2 Dec, when the webhook and refresh stopped (M4, M5):

```sql
SELECT p.livemode, p.charges_enabled, p.details_submitted, p.payouts_enabled,
       CASE WHEN a.founding = 1 THEN 'founding' ELSE 'commission' END AS kind, COUNT(*) AS n, MAX(p.checked_at) AS last_checked
FROM payment_accounts p JOIN artists a ON a.id = p.artist_id GROUP BY 1,2,3,4,5;
SELECT COUNT(*) AS opted_in_without_account FROM (SELECT artist_id FROM payment_pilot_events WHERE kind IN ('opted_in','left')
  GROUP BY artist_id HAVING MAX(at) = MAX(CASE WHEN kind = 'opted_in' THEN at END)) e LEFT JOIN payment_accounts p USING (artist_id) WHERE p.artist_id IS NULL;
```

**(b) The live status now.** This needs either:
- the founder's own Stripe Dashboard (Connect → Accounts, filtered by status: counts only); or
- a founder-approved read-only LIVE restricted key (Accounts: read) used once, outside the Studio.

Both are founder decisions. Nothing in this pack does either.
