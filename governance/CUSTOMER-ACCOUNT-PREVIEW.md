# Customer account preview

The customer account lives at `plotnua.ie/account.html` and is reachable from My Plot and the PlotArt homepage. The account lists paid PlotArt artwork orders, including items bought as part of a basket. Orders are read by the verified checkout email. Staging uses a separate database of sample orders.

My Plot continues to work for guests. An account holder can explicitly import building names, saved discovery titles and links from this browser. Import deduplicates items and leaves the original browser data intact. The saved property-check answers and recommendation notes do not move into the account. To copy later guest saves, use the same import button again.

## Local checks and preview

`node --test worker/plotnua-site/test/prove-customer-account.mjs` requires Node with `node:sqlite`. The test uses in-memory SQLite, a mock email provider, and the real order-reader SQL against the checkout table schema.

`node worker/plotnua-site/test/preview-customer-account.mjs` serves the demo at `http://localhost:8798/account.html`. Use `buyer@example.test` and code `123456`. Use `other@example.test` for the other sample account. The process listens only on loopback and sends no email.

## Staging setup before release

- Provision an isolated customer Auth project using Supabase's email-code flow. Configure both confirmation and sign-in templates to send a one-time email code, test delivery and rate limits, and use that project's publishable/anon key. Artist Studio accounts use their own project.
- Apply `worker/plotnua-site/customer-schema.sql` to an isolated account database so account storage never needs checkout-database access.
- Deploy the separate order reader as a Worker with no public routes, workers.dev hostname, or preview URLs, using `worker/plotart-studio/wrangler.customer-orders.toml` with the correct checkout database binding. Verify external requests cannot reach it. Stage against fixture orders before any production access.
- Bind the account database as `CUSTOMER_DATA` and the internal order reader as `CUSTOMER_ORDER_SERVICE` on the appropriate PlotNua Worker. Set `CUSTOMER_AUTH_URL`, `CUSTOMER_AUTH_KEY`, and the exact `CUSTOMER_ACCOUNT_ORIGIN`. Set `CUSTOMER_ACCOUNTS_ENABLED=true` only after those dependencies are ready. Keep staging and production resources separate.
- Review the privacy notice and account retention/deletion process before public launch. Confirm that historical orders were issued to the stored checkout email, test delivery to real test mailboxes in staging, and run the existing release gates before promoting the public entry points.

The customer staging site uses `worker/plotnua-site/wrangler.customer-account-staging.toml`. Its order reader uses the `staging` environment in `worker/plotart-studio/wrangler.customer-orders.toml`, which binds only to the sample-order database. Supply the Auth project URL and publishable key as staging Worker settings, then add the approved test inboxes to the `CUSTOMER_ACCOUNT_TEST_EMAILS` secret. The staging API remains disabled until all three are present.

The sign-in form accepts the 6–10 digits supported by Supabase. Preserve leading zeroes, and refer to an “email code” in both templates so the copy does not assume a fixed length. Resend's built-in test sender is for the staging owner's inbox only. Sending from PlotNua's domain or to other recipients requires a verified sending domain in the Resend account.

## Closing a customer account

Use the production customer Auth project and the `plotnua-customer-accounts` database. Verify the requester's identity through the account email before making changes. Record the Auth user ID from the matching email in the customer project's Authentication dashboard, then remove that user there to stop further sign-ins to the account. In the account database, delete `customer_sessions`, `customer_saves` and `customer_profiles` rows that match that `customer_id`. Verify all three tables return zero rows for the ID and confirm closure to the requester. Leave the separate checkout database and its order and payment retention periods in place.
