# PlotNua release process

*Founder decision, 23 October 2026. This is how every PlotNua release reaches production.*

## The rules

1. **Nothing reaches production without Colin's explicit approval.** Production changes only when Colin runs `--release` and types the confirmation.
2. **The Image Rights Gate decides, for one exact commit.**
   - Pushing a `release/*` branch starts the gate by itself on exactly that commit.
   - The scripts accept only a green run on the release's own 40-character commit, on its own release branch.
   - A green run on any other commit, branch or workflow never counts, however recent.
   - If a later run on the same commit failed, the release is refused.
3. **Nobody vouches for the gate by hand.** There is no "Run workflow" click and no `GATE_GREEN=yes`. If GitHub cannot be read, the scripts refuse.
4. **Never forced.** Releases are fast-forwards of production. Rollbacks are revert commits.

## Step by step

| Step | Who | What happens |
|---|---|---|
| 1 · Prepare | Claude | Builds and tests the change locally from current production. Writes the release folder: report, preview `site/`, bundle, `deploy-<name>.sh`, `rollback-<name>.sh`. The scripts come from `atlas-tools/release/make-release-scripts.py`. |
| 2 · Preview | Colin | Opens the preview on Mac and iPhone. |
| 3 · Stage | Colin, after approving | `bash deploy-<name>.sh --stage` · runs every check in a clean checkout · pushes **only** `release/<name>` · the gate starts by itself · the script waits (up to 20 min) and prints the result and run link. Production is unchanged. |
| 4 · Release | Colin, after approving | `bash deploy-<name>.sh --release` · re-checks everything · confirms the gate passed on exactly this commit · asks you to type `RELEASE <commit>` · fast-forwards `main`. |
| 5 · Verify | Claude | Verifies production live and reports. |
| Rollback | Colin only | `bash rollback-<name>.sh`, confirmed by typing `ROLLBACK <commit>` · revert commits · production content returns exactly to the previous commit. |

**Any time:** `bash deploy-<name>.sh --status` prints the gate result for the release commit.

## What the scripts refuse

The scripts push nothing when any of these is true:
- `main` has moved since the release was prepared;
- the bundle hash, commit, tree, commit count or exact changed-file list differs;
- a commit message would skip CI;
- the release's own gate does not run on `release/*` pushes;
- any production check fails;
- the gate has not passed on exactly this commit;
- the confirmation was not typed at the keyboard.

## Pieces

| File | Role |
|---|---|
| `.github/workflows/image-rights-gate.yml` | Runs on `main`, `release/**`, pull requests and manual dispatch. **Only push-started runs count for main's required check.** Permissions: `contents: read`. No secrets. |
| `atlas-tools/release/push-release-branch.sh` | Pushes a release branch with the release App token in Actions (refuses without it), or the caller's credentials elsewhere. Never `main`, never forced. |
| `atlas-tools/release/gate-result.py` | Reads the gate result for one exact commit and branch. Read-only. Exit codes: 0 passed · 2 failed · 3 pending · 4 no run · 5 unreadable. |
| `atlas-tools/release/prove-gate-result.py` | 18 recorded cases, run in the gate itself: only the exact commit's own green run approves. |
| `atlas-tools/release/deploy-template.sh`, `rollback-template.sh` | The guarded scripts every release is generated from. |
| `atlas-tools/release/make-release-scripts.py` | Fills the templates: commit, tree, file list, bundle, standard and release-specific checks. |

## GitHub access

- **Reading the gate:** the repository is public, so the scripts read GitHub's API with no token.
- **If the repository is ever made private:** run `gh auth login` once on the Mac (classic `repo` scope, or a fine-grained token with *Actions: read* and *Metadata: read* on this repository). The reader then uses `gh` automatically.
- **Pushing:** stays your SSH key. No new permissions are needed.
- **Server-side backstop:** the `protect-main` ruleset blocks deletion and force-pushes. Its **required status check `gate` (GitHub Actions)** was switched on 10 Nov 2026, then switched off again the same evening (see below). It goes back on after the Stage 1 release is verified.

## Automated releases (`release/auto/`) and the PlotNua Release App

*Stage 1, 10 November 2026.*

**What GitHub counts.** GitHub only counts a gate run toward `main`'s required `gate` check if the run was started by a **push** (or a pull request). A run that was **dispatched** shows a green check, but it never satisfies the rule, and it never starts "Release to production". On 10 Nov a PlotArt release was refused for exactly this reason.

**How the route works now:**

1. **Pushing the branch.** The release tools (`request-release.sh`, and `promote.sh` for automatic rollbacks) push the `release/auto/…` branch through `push-release-branch.sh`.
   - **In GitHub Actions** the push uses a 1-hour token of the GitHub App **"PlotNua Release"** (ID 5704323). The App is installed on this repository only. Its permissions are Contents read & write and Metadata read. It has **no Workflows permission**.
   - **Without that token, in Actions, the push is refused**, so nothing is released.
   - **On a Mac or in a Claude session** it is an ordinary push with the caller's own credentials.
2. **Gate and promotion.** The gate starts on that push. Nothing dispatches it any more.
   - "Release to production" promotes `release/auto/*` branches, except the publishers that promote their own releases and rollbacks: `plotart-`, `garden-` and `ideas-`.
   - Atlas stats, Atlas Match and Claude-session releases are promoted by "Release to production".
   - **Moving `main` (Stage 2, 21 Nov 2026).** `promote.sh` pushes `main` and its `prod/` tag **as the PlotNua Release App**, in **one atomic push**: GitHub applies both or neither. Before this, `main` was moved with the workflow's built-in `GITHUB_TOKEN` (`github-actions[bot]`).
     - In GitHub Actions, `promote.sh` **refuses before doing anything** if the App token is missing.
     - If the push reports an error, `promote.sh` re-reads `main`. If GitHub did apply it, the release still gets its live check and, if needed, its automatic rollback, so a release is never left unverified. If `main` cannot be re-read at all, the run stops with **"FOUNDER ATTENTION"** (exit 2, so the failure alert fires) and never claims that nothing was released.
     - The token is never printed: git's output is redacted.
     - An App push, unlike a `GITHUB_TOKEN` push, starts the read-only `push: main` checks (the Image rights gate and the evidence checks). "Release to production" ignores `main`, as it already does for the founder's pull-request merges.
     - This is what lets main's planned **"Restrict updates"** ruleset admit the App alone (it is not active yet; it needs separate founder approval).
     - **Workflow-file changes** cannot be pushed by the App (no Workflows permission). They reach `main` only by a pull request that the founder merges.
3. **Where the key lives.** The App key is the environment secret `RELEASE_APP_KEY` of the environment **`release-automation`** (deployment branches: `main` only), alongside the variable `RELEASE_APP_ID`.
   - Only the releasing jobs use that environment, with `deployment: false`, so no deployment records are created. The one exception is the read-only Atlas dry run (`atlas-match-qualification-dry-run.yml`), which uses it only for the Airtable token and never references the key.
   - The key is never stored in the repository or in any report.
   - **The Airtable token lives here too** (founder decision 21 Nov 2026). `AIRTABLE_TOKEN` is an environment secret of `release-automation`, no longer a repository secret. It is a read-only token (`data.records:read`, Atlas Core `appoLZFWesvoPhZGR` only), used by Atlas stats, the Atlas Match refresh and the Atlas dry run.
     - The main-only branch rule holds for `deployment: false` jobs: probe run 44889398808 (21 Nov 2026), where a development branch was refused before the job started.
     - The Cloudflare Workers keep their own Airtable tokens as Worker secrets; this one is for GitHub Actions only.
4. **Automatic rollback.**
   - The revert is pushed to `release/auto/rollback-<topic>` with the App token, gated on its push, and released.
   - **Releases that changed `.github/workflows/` cannot be reverted by the App**, by design. The run stops with **"FOUNDER ROLLBACK REQUIRED"**, and the founder runs `rollback-<name>.sh`.
4a. **Targeted Cloudflare purge before the live check** (prepared 6 Dec 2026; active once the founder merges it and the secret exists).
   - **Why (corrected 7 Dec 2026).** This item assumed that plotnua.ie was GitHub Pages behind a Cloudflare cache. It is not: since hosting migration A5 (`flags.json` `plotnua_host: worker`) plotnua.ie is served by the `plotnua-site` Worker. Runs 47706855231 and 47714163602 failed because that Worker never deployed the release (see 4b), not because of the cache. The purge is kept: it is harmless and clears any cached copy once the host serves the new files.
   - **When.** `promote.sh` purges only after the active host has confirmed the **exact** released commit (Pages: `pages-build.sh` reports `pages_built=<sha>`; Worker: see 4b), and before the unchanged live check. A rollback release goes through the same `promote.sh`, so its pages are purged the same way.
   - **What.** `cf-purge.py` purges only the PlotNua HTML pages that changed between `main` before and the released commit **and** that H5 compares byte for byte (`live_pages.h5_paths`, shared with `site-health.py`), as `https://plotnua.ie/<path>`, plus a page's own canonical URL where it differs. URLs are sorted and sent in batches of at most 30. Unchanged pages, other files and pages H5 does not check are never purged.
   - **It never decides a release.** Exit 0 means purged or nothing to purge, 3 means skipped (no token) and 1 means failed; each outcome is written to the run summary. The live check runs next in every case, and a failed check still rolls back.
   - **Credential.** The environment secret `PLOTNUA_CF_PURGE_TOKEN` of `release-automation`: a Cloudflare API token with **Zone > Cache Purge** on the zone **plotnua.ie only**, and nothing else. It is passed as `CLOUDFLARE_PURGE_TOKEN` to the promote and rollback steps of `release-promote.yml` only (checked by `prove-governance-workflows.py`), sent only in the purge request's header, and never printed.
   - **Not covered.** The publishers that promote their own releases (`plotart-`, `garden-`, `ideas-`) run in other environments without this secret. Their purge is skipped and their live check behaves as before.
   - **Proof.** `prove-cf-purge.py`, run by `prove-release-promote.sh` (selection and ordering, exclusion, failure handling, token redaction, and the regression case), and the purge cases in `prove-release-promote.sh` (order, exact-commit confirmation, failure and rollback).
4b. **The live check waits for the host that actually serves plotnua.ie** (prepared 7 Dec 2026; active once the founder merges it).
   - **Why.** Since hosting migration A5, `flags.json` says `"plotnua_host": "worker"`: plotnua.ie is the `plotnua-site` Worker, which goes live only through its own production job in `plotnua-site-deploy.yml` (started by the push of `main`). When the range since the commit the Worker serves contains anything material, that job waits for the founder in **`plotnua-site-production`**, a second environment. In runs 47706855231 and 47714163602 the Worker deploys (runs 47707866630 and 47714342074) were still waiting for that approval, so the live check compared the release with the old files, failed, and the releases were rolled back without ever being deployed.
   - **Host.** `promote.sh` reads `plotnua_host` from the released commit's `flags.json`, as `plotnua-site-deploy.yml` does. `pages` (or no flag): the GitHub Pages path is unchanged. `worker`: the steps below replace the Pages build.
   - **Worker path.** `worker-release-wait.py` (read-only) finds the `plotnua-site-deploy.yml` push run for the **exact** commit. While its approval job waits, it prints the **direct link** to that run (where "Review deployments" approves `plotnua-site-production`) and writes it to the run summary. It then reads the production job's outcome with the rules of `plotnua-live-commit.py`, and requires the existing live-commit verification (`plotnua-live-commit.py`) to read **LIVE = the released commit**. Only then does `promote.sh` purge the changed pages and run the unchanged byte-for-byte check (H5).
   - **Not live is not a content failure.** Outcomes: *pending* (approval still waiting when the window ends), *rejected* (rejected or cancelled in `plotnua-site-production`), *failed* (the Worker job did not deploy, or rolled itself back), *superseded* (main moved on; the stale-candidate guard or GitHub's concurrency replaced it), *unknown*. Each is reported as "not live on the Worker", with `worker_not_live=<outcome>` as a step output; the byte-for-byte check is not run. The release is then reverted like a failed one, so that `main` matches what plotnua.ie serves; a superseded release, where `main` has moved, is not reverted (as before). Request it again once the reason is resolved.
   - **Time allowed.** `WORKER_WAIT_MINUTES` (30) in `release-promote.yml`. The App token is minted once per step and lasts an hour, and the revert must still be pushable after the live check, so `promote.sh` ends the wait at least 25 minutes before the token expires (`RELEASE_TOKEN_T0`). The automatic rollback step mints a **fresh** App token (`app_rollback`, same pinned action and Contents-only scope; `prove-release-app-push.py` A2). Job timeouts: 180 minutes (`promote`) and 150 (`promote-atlas`, `promote-routine`). The publishers use the default of 30 minutes.
   - **Bounded live verification.** The existing H1–H6 and exact-byte comparisons remain unchanged; `run-bounded-health.py` limits the entire checker to 16 minutes (shorter when the release token has less time after an eight-minute revert-push reserve). It logs a timeout and returns failure to `promote.sh`, which follows the usual rollback path, rather than letting an indefinite response consume the whole job. A spent token is refused before moving main. Requests and results are logged as they happen.
   - **Rollback.** The revert is checked against the Worker with `--rollback-of <failed release>`:
     - **No Worker approval needed** when the Worker never served the failed release (it was pending, rejected, failed or superseded): `plotnua-live-commit.py` reads a different live commit, the site still serves the earlier files, and the byte-for-byte check of the revert decides. The revert's own `plotnua-site-deploy.yml` run may still wait for approval in `plotnua-site-production` (an App push outside the content boundaries is material); approving it later deploys content identical to what is live, and leaving it is harmless (the next push supersedes it).
     - **Worker approval needed** when the Worker did deploy the failed release (or its live commit cannot be read): the revert goes live only through its own Worker deploy, which waits for the founder in `plotnua-site-production`. The rollback step shows that run's direct link, waits for it, requires LIVE = the revert, purges, and runs the byte-for-byte check. If it is not approved in time, the run reports **FOUNDER ATTENTION** and raises the usual ops alert.
   - **Concurrency.** Checked by `prove-governance-workflows.py`: the Worker's production job uses its own group (`plotnua-site-cloudflare`), never the `production-site` lock a waiting release holds; its approval job has no group; and it depends only on `host` and `approval`. GitHub keeps one pending job per group, so a newer push to `main` replaces a pending Worker deploy; that is reported as *superseded*.
   - **One approval when the Worker is current.** `plotnua-deploy-authority.py` treats a commit approved in `website-production` as approved only if every update of `main` since the Worker's live commit is approved or routine. While the Worker lags behind `main`, each release also needs the `plotnua-site-production` approval.
   - **Proof.** `prove-worker-release-wait.py` (pending, approved and deployed, rejected, stale or superseded, deployment failure, live-commit mismatch, rollback with and without a Worker deploy; scripted, no network) and section 7 of `prove-release-promote.sh` (Pages path unchanged, order Worker → purge → live check, not-live outcomes, stale commit, rollback, token window).
5. **Proofs (run in the gate):**
   - `prove-release-app-push.py` (A1–A11, with a planted-fault self-test; A11 is the Stage 2 App push of `main` and `prod/` tags);
   - `prove-release-promote.sh` (local throw-away repositories; section 6 covers the Stage 2 atomic App push, with per-ref ruleset refusals, token redaction and the rollback in Actions mode).

## Founder approval before every website release (`website-production`)

*Stage 1, founder decision 20 November 2026. Active only once merged by the founder, after the environment exists.*

"Release to production" now has three jobs:

1. **preview** (read-only). It shows, in the run summary:
   - the exact commit and its title;
   - the production commit it builds on;
   - every changed file, with a link to the full comparison.
   It offers nothing for approval if the commit can never be released: the branch moved, or main has moved past it.
2. **approval.** It waits on the **`website-production`** environment, whose required reviewer is the founder. Open the run, choose *Review deployments*, then **Approve** or **Reject**.
   - Rejecting changes nothing.
   - An approval not given within 30 days expires, and nothing is released.
3. **promote.** It starts only after approval.
   - It first runs `verify-founder-approval.sh`. It refuses unless **all** of these hold, read from GitHub:
     - `website-production` has exactly two protection rules (required reviewers and the branch policy) and the founder's account is its ONLY required reviewer, with self-review allowed;
     - administrators cannot bypass it;
     - deployments are restricted to exactly the branch `main`;
     - this run carries his approval for `website-production`.
     Anything unreadable, incomplete or unexpected is a refusal, so an unprotected, missing or loosened environment can never wave a release through.
   - It then runs `promote.sh` as before: fast-forward only, refused if main moved while the release waited, live check, automatic rollback.
   - The `production-site` lock is taken by this job only, so a release waiting for approval never holds up the Garden and Idea Board publishers. All five actual users of the shared lock (three release routes plus garden and idea promotion) use `queue: max` and `cancel-in-progress: false`, so up to 100 waiting promotions are retained, one running at a time. This does not relax the exact approval, current-main or carry checks; overlapping or material changes may still require a new approval.

**Routine Atlas statistics refresh (founder policy, 20 November 2026).** The daily refresh continues automatically.
- The preview sends a release to the separate **promote-atlas** job, with no approval, only when `verify-atlas-refresh.sh` (from main) finds all of these:
  - it was pushed by the PlotNua Release App, in a push;
  - the branch is `release/auto/atlas-stats-<commit>`;
  - it is one commit directly on the current main;
  - it modifies only `index.html` and/or `atlas-stats.json`;
  - `index.html` differs only in the six Atlas figures;
  - `atlas-stats.json` differs only in its counts and time;
  - the page and the record agree, and no figure falls more than 20%.
- `promote-atlas` checks all of this again before release and refuses otherwise.
- Anything else, including an Atlas branch pushed by a person or a session, is offered for the founder's approval like every other release.
- Proofs: `prove-atlas-refresh.sh`, plus A10 and the job simulation.

**Unchanged by this checkpoint:** the publishers that promote their own releases (PlotArt galleries, Garden noticeboard, Idea Board), Studio and Worker deploys (`studio-production.`), and the gate.

**Proofs:**
- `prove-release-app-push.py` A9, with self-test;
- `prove-founder-approval.sh`, run by `prove-release-promote.sh`;
- `prove-approval-jobs.py`: the real job conditions under GitHub's rules, for every outcome, with planted faults.

**Key rotation:** once a year, or on suspicion.
1. Generate a new private key on the App page.
2. Paste it into `RELEASE_APP_KEY`.
3. Delete the old key.

**Emergency:** suspend or uninstall the App; releases are then refused, and nothing unchecked can reach production. To let checked releases through while that is fixed, untick the required check in `protect-main`.

## Automated release governance (founder approval, 29 Nov 2026)

Routine changes release without any founder approval; everything else waits exactly as before.

- **Policy:** `atlas-tools/release/auto-policy.json`. **Classifier:** `atlas-tools/release/risk-classify.py` (exit 0 routine, 2 material, 1 unreadable = material). Both live under `atlas-tools/release/**`, which the policy itself protects, and every caller runs the copy **from main**, so a candidate can never classify or authorise itself.
- **Routine** means: only routine paths; no protected file (workflows, release tooling, legal pages, agreements, payments, checkout, access, test-artist lists, Worker configuration, integrations); no added or removed line about commission, rental rates, agreement or privacy versions, payments, credentials, access, switches or destructive SQL; only additive migrations (new tables and indexes, judged by the governed migration checker); no symlink, mode change or unknown path.
- **Website:** `release-promote.yml` job `preview` classifies; a routine candidate goes to job `promote-routine` (re-classified, then the same `promote.sh`: freshness, atomic main + `prod/` tag, live check, automatic rollback).
- **Studio:** `studio-auto-release.yml` runs after every successful "Release to production". It applies new additive migrations through `studio-d1-migration.yml` (two verified backups first; studio-database-auto), never a non-additive one, then starts `studio-deploy.yml`, which routes itself: routine → `studio-production-auto` (token scope verified by `studio/cf-token-scope.py`, gallery order saved and compared in release-automation, automatic Worker rollback on failure); material → `studio-production.` (founder approval).
- **Proofs:** `prove-risk-classify.py` (every candidate kind), `prove-governance-workflows.py` (no bypass route), `studio/prove-cf-token-scope.py`, plus the existing approval, Atlas and promote proofs, all run by `prove-release-promote.sh`.
- **Founder-only settings:** the `studio-production-auto` environment (main only, no reviewer, a Workers-Scripts-only token and the four identifiers), and the main ruleset's "Restrict updates" (bypass: the PlotNua Release App; repository admins for pull requests only).

## Verified data corrections and retired artist addresses (founder approval 30 Nov 2026)

An artist-requested public address change needs no approval when it is prepared with
`python3 atlas-tools/plotart-artist-address.py <old> <new> <artist id> "<name>" "<reason>"` and released normally:

1. **Website release (routine).** The trusted classifier accepts `worker/plotart-site/redirects.json` only as an
   append-only change (or a chain collapse for the same artist) judged by `release/retired_addresses.py` (main's copy):
   no loops, chains, collisions, URLs or reissued addresses; the old address holds exactly its generated redirect pages;
   the destination is that artist's own published gallery (permission reference), and was theirs on main; and every new
   entry comes with its paired correction migration. Any other change under `worker/plotart-site/` stays material.
2. **plotart.ie** redeploys automatically and answers the old address with a 301 (one hop). plotnua.ie (GitHub Pages)
   serves the redirect pages; after the cutover its Worker sends old addresses to plotart.ie in one hop.
3. **Studio correction (routine).** `studio-auto-release.yml` starts the correction migration, which
   `release/studio/migration-check.py` classes `correction` only if it is exactly what `release/studio/correction.py`
   renders for an allowlisted field (`auto-policy.json` `data_corrections`: `artists.slug` only) and matches its redirect
   entry. It runs in `studio-database-auto`: read-only preflight → two verified backups → row-level snapshot → ONE D1
   batch (a transaction) whose SQL rechecks the expected previous value and uniqueness at the moment of the write →
   only declared tables changed, gallery order identical → record-by-record verification.
4. **Partial failure.** If the correction fails after the website release, publishing stays correct (the content
   pipeline maps the retired address) and the scheduled Studio automatic release retries it, at most 3 attempts in
   all, then opens one ops-alert issue. A re-run of the same correction is a no-op, or completes a missing audit row.

Never automatic: a reverse correction (it would reissue a retired address and remove its redirect), any other field,
any other migration that is not additive, a restore from backup, and any change to the rules above (all protected).
Proofs: `release/studio/prove-data-correction.py`, `prove-plotart-redirects.py`, launch check L25, plotart-site
`prove-site.mjs` section R.
