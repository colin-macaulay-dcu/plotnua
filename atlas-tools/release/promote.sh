#!/usr/bin/env bash
# PlotNua · promote a checked release commit to main, verify it live, and roll back automatically (automation v1).
# Called by .github/workflows/release-promote.yml from a copy of the scripts taken from main (never from the release).
#   bash promote.sh <40-char sha> <release branch>
# Env (overridable for the local proof): HEALTH_CMD (gets the expected commit as its last argument),
# HEALTH_MAX_SECONDS (can shorten, never extend the 16-minute health deadline), PAGES_CMD,
# PURGE_CMD (gets main-before and the released commit; cf-purge.py by default, CLOUDFLARE_PURGE_TOKEN from the caller),
# WORKER_CMD (see below; WORKER_WAIT_MINUTES from the caller).
# Env (GitHub Actions): RELEASE_PUSH_TOKEN, the 1-hour "PlotNua Release" App token minted by the calling job from the
# release-automation environment (main only); main and the prod/ tag are pushed with it. RELEASE_PUSH_REMOTE (proof only).
# Exit 0 = released and verified (or nothing to do); 1 = refused (nothing changed) ; 2 = released, then not verified live
# (live check failed, or the Worker did not serve it: approval pending or rejected, deploy failed, superseded); only conclusive Worker failure is rollback-eligible.
set -euo pipefail
SHA="$1"; BRANCH="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
CUSTOM_HEALTH_CMD="${HEALTH_CMD:-}"
HEALTH_CMD="${HEALTH_CMD:-python3 $HERE/site-health.py --distinguish-unresolved --expect-commit}"
PAGES_CMD="${PAGES_CMD:-bash $HERE/pages-build.sh}"
PURGE_CMD="${PURGE_CMD:-python3 $HERE/cf-purge.py}"
# WORKER_CMD (gets the released commit, and --rollback-of <failed release> for an automatic rollback): used instead of the
# Pages build when the released commit's flags.json says "plotnua_host": "worker" (worker-release-wait.py by default).
WORKER_CMD="${WORKER_CMD:-python3 $HERE/worker-release-wait.py}"
# A revert is a new commit: it gets no exemption from main's required checks. It is pushed to its own release branch by
# push-release-branch.sh (the "PlotNua Release" App token in GitHub Actions), so its gate starts on that PUSH, and it is
# then promoted like any other release (Stage 1, 10 Nov 2026: nothing is dispatched any more).
PUSH_CMD="${PUSH_CMD:-bash $HERE/push-release-branch.sh}"
SUM="${GITHUB_STEP_SUMMARY:-/dev/null}"
refuse() { echo "REFUSED: $*"; echo "- **refused:** $*" >> "$SUM"; exit 1; }
conclusive_health_failure() {
  [ "$1" = 20 ] || { [ -n "$CUSTOM_HEALTH_CMD" ] && [ "$1" = 1 ]; }
}
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || refuse "bad commit id"
[[ "$BRANCH" == release/auto/* ]] || refuse "not a release/auto/ branch"
# Stage 2 (founder approval to prepare, 21 Nov 2026): main and its prod/ tag are pushed as the "PlotNua Release" GitHub
# App, never with the workflow's built-in GITHUB_TOKEN, so that main's "Restrict updates" ruleset can admit the App
# alone. In GitHub Actions a missing App token is a refusal before anything happens; nothing is pushed.
if [ "${GITHUB_ACTIONS:-}" = "true" ] && [ -z "${RELEASE_PUSH_TOKEN:-}" ]; then
  refuse "no RELEASE_PUSH_TOKEN (the PlotNua Release App token) in GitHub Actions: main and production tags are only pushed as the App"
fi
# release_push <refspec>...: ONE atomic push. GitHub applies every ref or none, so main never moves without its prod/
# tag and the tag never exists without main. In Actions it authenticates with the App token only (the empty extraheader
# first clears the built-in token that actions/checkout stored, as push-release-branch.sh does); elsewhere (the local
# proof) it is an ordinary push. Never forces, never prints the token.
release_push() {
  local out rc remote auth
  if [ -n "${RELEASE_PUSH_TOKEN:-}" ]; then
    remote="${RELEASE_PUSH_REMOTE:-https://github.com/${GITHUB_REPOSITORY:?}.git}"
    auth=$(printf 'x-access-token:%s' "$RELEASE_PUSH_TOKEN" | base64 | tr -d '\n')
    set +e
    out=$(git -c http.https://github.com/.extraheader= -c "http.https://github.com/.extraheader=AUTHORIZATION: basic $auth" \
        push -q --atomic "$remote" "$@" 2>&1); rc=$?
    set -e
    out="${out//"$RELEASE_PUSH_TOKEN"/***}"; out="${out//"$auth"/***}"
  else
    set +e; out=$(git push -q --atomic origin "$@" 2>&1); rc=$?; set -e
  fi
  [ -z "$out" ] || printf '%s\n' "$out"
  return "$rc"
}
git fetch -q origin main "$BRANCH"
BEFORE=$(git rev-parse origin/main)
[ "$(git rev-parse "origin/$BRANCH")" = "$SHA" ] || refuse "$BRANCH has moved since its checks ran"
if [ "$BEFORE" = "$SHA" ]; then echo "nothing to release: main is already ${SHA:0:7}"; exit 0; fi
git merge-base --is-ancestor "$BEFORE" "$SHA" || refuse "${SHA:0:7} does not contain the current main ${BEFORE:0:7}"
# A carry/refreshed branch may be an ahead-by-N but byte-identical merge.
# Do not create a prod tag or start a Worker merely to publish the same tree.
if [ "$(git rev-parse "$BEFORE^{tree}")" = "$(git rev-parse "$SHA^{tree}")" ]; then
  echo "nothing to release: candidate tree equals current main"
  echo "- **no content changes against main: no production push**" >> "$SUM"
  exit 0
fi
# Retrieve exact generated-byte expectations before publication. A historical release
# candidate without this gate artifact must be refreshed, never published unchecked.
HOST=$(git show "$SHA:atlas-tools/release/flags.json" 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin).get("plotnua_host","pages"))' 2>/dev/null || echo pages)
if [ "$HOST" = worker ] && [ -z "$CUSTOM_HEALTH_CMD" ]; then
  PN_H5_MANIFEST=$(mktemp); export PN_H5_MANIFEST
  trap 'rm -f "$PN_H5_MANIFEST"' EXIT
  python3 "$HERE/rendered-h5.py" retrieve --sha "$SHA" --branch "$BRANCH" --out "$PN_H5_MANIFEST" || refuse "missing or invalid rendered H5 gate artifact; refresh the candidate on current main"
fi
# Refuse before pushing if an aged App token cannot support verification and a revert.
python3 "$HERE/run-bounded-health.py" --check-budget || refuse "too little time for the live check and rollback"
# The original release may have finished during the rollback's own gate wait.
# Reconcile immediately before the rollback's main push, not when it is created.
if [[ "$BRANCH" == release/auto/rollback-* ]]; then
  ORIGINAL_HOST=$(git show "$BEFORE:atlas-tools/release/flags.json" 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin).get("plotnua_host","pages"))' 2>/dev/null || echo pages)
  # Preserve only the deliberately named, explicitly approved manual route.
  # A branch name alone is not sufficient: verify GitHub's exact trigger
  # record and the actual founder review of this workflow run again.
  if [[ "$BRANCH" =~ ^release/auto/rollback-[0-9a-f]{7}$ ]]; then
    [ "$BRANCH" = "release/auto/rollback-${BEFORE:0:7}" ] &&
      [ "$(git rev-list --parents -n1 "$SHA")" = "$SHA $BEFORE" ] ||
        refuse "manual rollback is not directly on the original release"
    python3 - "$SHA" "$BRANCH" <<'PY_AUTH' || refuse "manual rollback lacks the exact founder push gate trigger"
import json, os, re, sys
try:
    sha, branch = sys.argv[1:]
    event = json.load(open(os.environ["GITHUB_EVENT_PATH"]))
    run = event["workflow_run"]
    if not (os.environ["GITHUB_EVENT_NAME"] == "workflow_run"
            and re.fullmatch(r"[1-9][0-9]{0,19}", os.environ["GITHUB_RUN_ID"])
            and event["repository"]["full_name"] == "colin-macaulay-dcu/plotnua"
            and run["workflow_id"] == 367810080 and type(run["id"]) is int and run["id"] > 0
            and run["head_sha"] == sha and run["head_branch"] == branch
            and run["event"] == "push" and run["status"] == "completed" and run["conclusion"] == "success"
            and run["actor"]["login"] == "colin-macaulay-dcu"):
        sys.exit(1)
except Exception:
    sys.exit(1)
PY_AUTH
    FOUNDER=colin-macaulay-dcu APPROVAL_ENV=website-production REPO=colin-macaulay-dcu/plotnua \
      bash "$HERE/verify-founder-approval.sh" "$GITHUB_RUN_ID" ||
      refuse "manual rollback requires this exact run's protected founder approval"
    echo "Intentional founder-approved manual rollback; automatic late-success safeguard does not override this explicit decision."
    echo "- **explicit manual rollback:** exact founder push and website-production review verified" >> "$SUM"
  elif [ "$ORIGINAL_HOST" = worker ]; then
    [ "$(git rev-list --parents -n1 "$SHA")" = "$SHA $BEFORE" ] || refuse "rollback is not directly on the original release"
    set +e; $WORKER_CMD "$BEFORE" --reconcile; original_rc=$?; set -e
    case "$original_rc" in
      0)
        # Exact original artifact, not the revert's artifact. The trusted checker
        # validates the original SHA and full path set again, and runs H1–H6.
        hrc=0
        if [ -z "$CUSTOM_HEALTH_CMD" ]; then
          ORIGINAL_MANIFEST=$(mktemp)
          ORIGINAL_BRANCH="release/auto/${BRANCH#release/auto/rollback-}"
          if ! python3 "$HERE/rendered-h5.py" retrieve --sha "$BEFORE" --branch "$ORIGINAL_BRANCH" --out "$ORIGINAL_MANIFEST"; then
            rm -f "$ORIGINAL_MANIFEST"
            refuse "cannot verify original release artifact before rollback; no main push"
          fi
          PN_H5_MANIFEST="$ORIGINAL_MANIFEST" python3 "$HERE/run-bounded-health.py" $HEALTH_CMD "$BEFORE" || hrc=$?
          rm -f "$ORIGINAL_MANIFEST"
        else
          python3 "$HERE/run-bounded-health.py" $HEALTH_CMD "$BEFORE" || hrc=$?
        fi
        if [ "$hrc" = 0 ]; then
          git fetch -q origin main
          [ "$(git rev-parse origin/main)" = "$BEFORE" ] || refuse "main advanced during original health verification"
          echo "LATE SUCCESS: original release ${BEFORE:0:12} is deployed and passes full health; revert not released"
          echo "- **late success:** original release ${BEFORE:0:12} passed complete health; rollback not pushed to main" >> "$SUM"
          printf "rollback_skipped_late_success=%s\n" "$BEFORE" >> "${PROMOTE_OUT:-${GITHUB_OUTPUT:-/dev/null}}"
          exit 0
        fi
        conclusive_health_failure "$hrc" || refuse "original health check inconclusive (exit $hrc); rollback held"
        echo "Original release has a conclusive failed live health check; rollback remains necessary."
        ;;
      4|5) echo "Original release has a conclusive rejected/failed Worker deploy; rollback remains necessary." ;;
      *) refuse "original release outcome is unresolved or superseded (exit $original_rc); rollback held" ;;
    esac
    # Main must still be the original target after the independent health probe.
    git fetch -q origin main
    [ "$(git rev-parse origin/main)" = "$BEFORE" ] || refuse "main advanced during rollback reconciliation"
    python3 "$HERE/run-bounded-health.py" --check-budget || refuse "too little time remains for rollback verification"
  fi
fi
{ echo "### Release ${SHA:0:7} from \`$BRANCH\`"; echo "- main before: \`$BEFORE\`"; echo "- files changed:"; git diff --name-only "$BEFORE" "$SHA" | sed 's/^/  - `/; s/$/`/'; } >> "$SUM"
T="prod/$(date -u +%Y%m%d-%H%M%S)-${SHA:0:7}"; git tag "$T" "$SHA"
# fast-forward only (no force); main's rulesets still require the gate on $SHA and refuse a non-fast-forward
if release_push "$SHA:refs/heads/main" "refs/tags/$T"; then
  echo "- released and tagged \`$T\` (pushed as the PlotNua Release App)" >> "$SUM"
else
  # The push reported a failure. Re-read main before deciding: if GitHub did apply it (an error after the update, e.g. a
  # dropped connection), the release is live and MUST still get its live check and, if needed, its rollback below.
  if ! git fetch -q origin main 2>/dev/null; then
    # main cannot be re-read, so whether the release is live is unknown: never claim "nothing was released"
    echo "FOUNDER ATTENTION: the push of ${SHA:0:7} reported an error and main could not be re-read; check main and the live site"
    echo "- **the push reported an error and main could not be re-read: whether ${SHA:0:7} is live is unknown. FOUNDER ATTENTION: check main and the live site.**" >> "$SUM"
    exit 2
  fi
  if [ "$(git rev-parse origin/main 2>/dev/null)" != "$SHA" ]; then
    git tag -d "$T" > /dev/null 2>&1 || true
    refuse "the push of main and its production tag was rejected (main moved, a ruleset refused it, or the App token was not accepted): nothing was released"
  fi
  echo "- **the push reported an error but main is now \`${SHA:0:7}\`: continuing to the live check**" >> "$SUM"
fi
# Which host serves plotnua.ie for this commit (flags.json, read by plotnua-site-deploy.yml from the same commit).
HOST=$(git show "$SHA:atlas-tools/release/flags.json" 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin).get("plotnua_host","pages"))' 2>/dev/null || echo pages)
NOT_LIVE=""
if [ "$HOST" = worker ]; then
  # Hosting migration A5 (regression: runs 47706855231 and 47714163602, 6 Dec 2026): plotnua.ie is the plotnua-site Worker,
  # which goes live only through its own production job (plotnua-site-deploy.yml, started by the push of main; a material
  # range waits for the founder in plotnua-site-production). Wait for THAT deploy of this exact commit and for the
  # existing live-commit verification, then purge and run the unchanged byte-for-byte check. Not deployed is not a
  # content failure: unresolved observations hold the candidate; only terminal failures can request a revert.
  echo "- host: plotnua-site Worker (\`plotnua_host: worker\`); waiting for its production deploy of \`${SHA:0:7}\`" >> "$SUM"
  # The App token (1 hour, minted at RELEASE_TOKEN_T0) must still push the revert if the live check fails: the wait ends
  # at least 25 minutes before it expires (the byte-for-byte check retries for up to about 16 minutes).
  W="${WORKER_WAIT_MINUTES:-30}"
  if [[ "${RELEASE_TOKEN_T0:-}" =~ ^[0-9]+$ ]]; then
    left=$(( (3600 - ($(date +%s) - RELEASE_TOKEN_T0)) / 60 - 25 )); [ "$left" -ge 5 ] || left=5
    [ "$left" -ge "$W" ] || W=$left
  fi
  export WORKER_WAIT_MINUTES="$W"
  echo "- waiting up to $W minutes for the Worker deploy (and, if needed, the founder's approval in plotnua-site-production)" >> "$SUM"
  WARGS=("$SHA"); [[ "$BRANCH" != release/auto/rollback-* ]] || WARGS+=(--rollback-of "$BEFORE")
  set +e; $WORKER_CMD "${WARGS[@]}"; wrc=$?; set -e
  case "$wrc" in
    0)  echo "- Worker: plotnua.ie serves \`${SHA:0:7}\` (plotnua-live-commit.py)" >> "$SUM" ;;
    10) echo "- Worker: no deploy needed for this rollback (the Worker never served \`${BEFORE:0:7}\`)" >> "$SUM" ;;
    3)  NOT_LIVE="pending: the founder's approval of the Worker deploy (plotnua-site-production) was still waiting" ;;
    4)  NOT_LIVE="rejected: the Worker deploy was not approved in plotnua-site-production" ;;
    5)  NOT_LIVE="failed: the Worker production job did not deploy (its own checks failed or it rolled itself back)" ;;
    6)  NOT_LIVE="superseded: main moved on before the Worker deployed this commit" ;;
    *)  NOT_LIVE="unknown: whether the Worker serves this commit could not be established (exit $wrc)" ;;
  esac
  if [ -z "$NOT_LIVE" ]; then
    set +e; $PURGE_CMD "$BEFORE" "$SHA"; prc=$?; set -e
    [ "$prc" = 0 ] || echo "- Cloudflare purge did not complete (exit $prc); the live check decides" >> "$SUM"
  fi
else
PAGES_OUT=$(mktemp); export PAGES_OUT
$PAGES_CMD || true
# Targeted Cloudflare purge (regression: run 47706855231, 6 Dec 2026, where Cloudflare served the previous pages after
# Pages had built the release, so the live check failed and the release was rolled back). Only once Pages has confirmed
# a build of this EXACT commit, and only the changed pages the live check compares (cf-purge.py). It never decides the
# release: whatever its outcome, the unchanged live check below runs next and a failure still rolls back. A rollback
# release comes through here too, so its pages are purged the same way.
if grep -qx "pages_built=$SHA" "$PAGES_OUT" 2>/dev/null; then
  set +e; $PURGE_CMD "$BEFORE" "$SHA"; prc=$?; set -e
  [ "$prc" = 0 ] || echo "- Cloudflare purge did not complete (exit $prc); the live check decides" >> "$SUM"
else
  echo "- Cloudflare purge not attempted: Pages did not confirm a build of ${SHA:0:7}; the live check decides" >> "$SUM"
fi
rm -f "$PAGES_OUT"
fi
if [ -z "$NOT_LIVE" ]; then
  hrc=0
  python3 "$HERE/run-bounded-health.py" $HEALTH_CMD "$SHA" || hrc=$?
  if [ "$hrc" = 0 ]; then echo "- live check passed" >> "$SUM"; echo "RELEASED ${SHA:0:7}"; exit 0; fi
  echo "- **live check did not verify the release (exit $hrc)**" >> "$SUM"
  if [ "$HOST" = worker ] && ! conclusive_health_failure "$hrc"; then
    echo "UNRESOLVED: Worker health did not finish conclusively; no rollback created"
    echo "- **unresolved health verification: no rollback; recheck the exact deployment**" >> "$SUM"
    exit 2
  fi
fi
if [ -n "$NOT_LIVE" ]; then
  echo "NOT LIVE on the Worker: $NOT_LIVE (not a live-content failure: the live check was not run)"
  echo "- **not live on the Worker: $NOT_LIVE.** This is not a live-content failure; the byte-for-byte check was not run." >> "$SUM"
  printf 'worker_not_live=%s\n' "${NOT_LIVE%%:*}" >> "${PROMOTE_OUT:-${GITHUB_OUTPUT:-/dev/null}}"
  # No evidence of bad content when approval/deploy is pending, still
  # running, unreadable or superseded. Release the queue without a revert.
  if [ "$wrc" != 4 ] && [ "$wrc" != 5 ]; then
    if [[ "$BRANCH" == release/auto/rollback-* ]]; then
      echo "FOUNDER ATTENTION: rollback deployment remains unresolved"
      echo "- **rollback deployment remains unresolved: FOUNDER ATTENTION**" >> "$SUM"
    fi
    echo "UNRESOLVED: no terminal Worker failure; NOT reverted automatically"
    echo "- **unresolved or superseded Worker result: no rollback; recheck exact run**" >> "$SUM"
    exit 2
  fi
  if [[ "$BRANCH" == release/auto/rollback-* ]]; then
    echo "- **the rollback \`${SHA:0:7}\` is not live on the Worker: FOUNDER ATTENTION** (approve or check its plotnua-site-deploy run)" >> "$SUM"; exit 2
  fi
else
  echo "live check FAILED"
fi
# --- automatic rollback: a revert commit on top (never a reset), released through the same checked route ---
if [[ "$BRANCH" == release/auto/rollback-* ]]; then echo "- **a rollback release failed its live check: no further automatic action**" >> "$SUM"; exit 2; fi
git fetch -q origin main
if [ "$(git rev-parse origin/main)" != "$SHA" ]; then
  if [ -n "$NOT_LIVE" ]; then echo "- **not live on the Worker ($NOT_LIVE) and main moved after the release: NOT reverted automatically**" >> "$SUM"
  else echo "- **live check failed and main moved after the release: NOT reverted automatically**" >> "$SUM"; fi
  exit 2
fi
# A release that changed workflow files cannot be reverted automatically: the release App has no Workflows permission
# (by design), so GitHub would refuse the revert's push. Those releases come through the founder route and are rolled
# back by the founder's rollback-<name>.sh.
WF=$(git diff --name-only "$BEFORE" "$SHA" -- .github/workflows | tr '\n' ' ')
if [ -n "$WF" ]; then
  echo "FOUNDER ROLLBACK REQUIRED: ${SHA:0:7} changed workflow files ($WF)"
  { echo "- **live check failed and this release changed workflow files (\`$WF\`): automatic rollback is not possible.**"
    echo "  **FOUNDER ROLLBACK REQUIRED** (\`rollback-<name>.sh\`, or a revert of ${BEFORE:0:7}..${SHA:0:7} through the release route)."; } >> "$SUM"
  printf 'founder_rollback_required=%s\n' "${SHA}" >> "${PROMOTE_OUT:-${GITHUB_OUTPUT:-/dev/null}}"
  exit 2
fi
git -c user.name="PlotNua release automation" -c user.email="hello@plotnua.ie" checkout -q -B plotnua-rollback "$SHA"
git -c user.name="PlotNua release automation" -c user.email="hello@plotnua.ie" revert --no-edit "$BEFORE..$SHA" > /dev/null
[ -z "$(git diff "$BEFORE" HEAD --stat)" ] || { echo "- **revert does not restore ${BEFORE:0:7} exactly: NOT pushed**" >> "$SUM"; exit 2; }
# The rollback branch keeps the released branch's topic, so "Release to production" can leave the rollbacks of
# self-promoting publishers (plotart, garden, ideas) to their own promote step, exactly like their releases.
RB="release/auto/rollback-${BRANCH#release/auto/}"
$PUSH_CMD "$(git rev-parse HEAD)" "$RB" || { echo "- **the revert could not be pushed to \`$RB\`: FOUNDER ROLLBACK REQUIRED**" >> "$SUM"; exit 2; }
# record the revert for the caller: promote-after-gate.sh waits for this exact commit's push-started gate and promotes
# it (in "Release to production" a second run started by that gate then finds nothing left to release).
printf 'rollback_branch=%s\nrollback_sha=%s\n' "$RB" "$(git rev-parse HEAD)" >> "${PROMOTE_OUT:-${GITHUB_OUTPUT:-/dev/null}}"
echo "- **automatic rollback requested**: \`$RB\` (content identical to \`${BEFORE:0:7}\`) goes through the gate and is released by the next run" >> "$SUM"
exit 2
