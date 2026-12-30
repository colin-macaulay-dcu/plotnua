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
# (live check failed, or the Worker did not serve it: approval pending or rejected, deploy failed, superseded), rolled back.
set -euo pipefail
SHA="$1"; BRANCH="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
CUSTOM_HEALTH_CMD="${HEALTH_CMD:-}"
HEALTH_CMD="${HEALTH_CMD:-python3 $HERE/site-health.py --expect-commit}"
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
  # content failure: it is reported as what it is, and the release is still reverted so that main matches the live site.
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
  echo "- **live check did not verify the release (exit $hrc)**; rollback handling follows" >> "$SUM"
fi
if [ -n "$NOT_LIVE" ]; then
  echo "NOT LIVE on the Worker: $NOT_LIVE (not a live-content failure: the live check was not run)"
  echo "- **not live on the Worker: $NOT_LIVE.** This is not a live-content failure; the byte-for-byte check was not run." >> "$SUM"
  printf 'worker_not_live=%s\n' "${NOT_LIVE%%:*}" >> "${PROMOTE_OUT:-${GITHUB_OUTPUT:-/dev/null}}"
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
