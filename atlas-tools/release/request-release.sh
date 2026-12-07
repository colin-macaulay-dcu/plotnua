#!/usr/bin/env bash
# PlotNua · ask for a commit to be released through the checked route (automation v1, no bypass of main's rules).
#   bash atlas-tools/release/request-release.sh <topic> [--no-wait]
# The current HEAD (committed on top of origin/main) is pushed to release/auto/<topic>-<sha7> by push-release-branch.sh,
# so the Image rights gate starts on that PUSH (Stage 1, 10 Nov 2026: in GitHub Actions the push is made with the
# "PlotNua Release" App token RELEASE_PUSH_TOKEN; elsewhere with the caller's own credentials). Nothing is dispatched:
# a dispatched gate is never counted by main's required "gate" check and never starts "Release to production".
# "Release to production" then waits for the founder's approval (website-production, 20 Nov 2026) and fast-forwards
# main ONLY if the gate passed on that exact commit and he approved it, and verifies the live
# site. Waits (default 25 minutes) until main contains the commit.
# Exit 0 = released; 1 = not released (nothing changed on main).
set -euo pipefail
TOPIC="$1"; WAIT=1; [ "${2:-}" = "--no-wait" ] && WAIT=0
[[ "$TOPIC" =~ ^[a-z0-9][a-z0-9-]{1,60}$ ]] || { echo "REFUSED: bad topic"; exit 1; }
SHA=$(git rev-parse HEAD); BR="release/auto/$TOPIC-${SHA:0:7}"
git fetch -q origin main
git merge-base --is-ancestor origin/main "$SHA" || { echo "REFUSED: HEAD does not contain the current main"; exit 1; }
# Studio changed? Its committed bundle must match its sources, or the Studio deploy guard would refuse it after release (29 Nov 2026)
if ! git diff --quiet origin/main "$SHA" -- worker/plotart-studio plotart/assets assets/brand; then
  bash "$(cd "$(dirname "$0")" && pwd)/studio/check-bundle.sh" "$SHA" || { echo "REFUSED: nothing pushed"; exit 1; }
fi
bash "$(cd "$(dirname "$0")" && pwd)/push-release-branch.sh" "$SHA" "$BR" || { echo "REFUSED: $BR was not pushed: nothing released"; exit 1; }
echo "requested: ${SHA:0:7} on $BR (gate starts on the push; if it passes, the release WAITS for the founder's approval, except a routine Atlas statistics refresh pushed by the Release App)"
echo "approve or reject: https://github.com/colin-macaulay-dcu/plotnua/actions/workflows/release-promote.yml (the waiting run: Review deployments, website-production)"
# plotnua.ie on the plotnua-site Worker (7 Dec 2026): the release goes live only when the Worker deploys it. That deploy may
# need a SECOND approval (plotnua-site-production); the release run prints its direct link and waits for it.
if [ "$(git show "$SHA:atlas-tools/release/flags.json" 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin).get("plotnua_host","pages"))' 2>/dev/null)" = worker ]; then
  echo "plotnua.ie is served by the plotnua-site Worker: after that approval, its deploy of ${SHA:0:7} may also wait in plotnua-site-production (the release run shows the direct link): https://github.com/colin-macaulay-dcu/plotnua/actions/workflows/plotnua-site-deploy.yml"
fi
[ "$WAIT" = 1 ] || exit 0
for i in $(seq 1 150); do
  sleep 10; git fetch -q origin main
  if git merge-base --is-ancestor "$SHA" origin/main; then echo "RELEASED ${SHA:0:7}"; exit 0; fi
done
echo "NOT RELEASED within 25 minutes: it may still be waiting for the founder's approval; see the Image rights gate and Release to production runs for $BR"; exit 1
