#!/usr/bin/env bash
# PlotNua · release an APPROVED candidate, carrying the approval onto a newer main when that is safe (1 Dec 2026).
#   bash atlas-tools/release/carry-promote.sh <approved sha> <release/auto/... branch>
#
# Called by "Release to production" after the founder's approval of exactly <approved sha> has been verified on the run.
#   - main unchanged since the candidate was prepared: promote.sh, exactly as before.
#   - main moved: allowed ONLY when cand_carryable says main gained routine work in files this release does not touch.
#     Main is merged into the approved commit (nothing forced, main's work kept), the result is checked to carry
#     byte-for-byte the change the founder approved (git diff base..approved == git diff main..carried, binary-safe),
#     pushed to release/auto/carry-<topic>-<sha7> by the release App, and released by promote-after-gate.sh only after
#     the Image rights gate passes on that exact commit (main's ruleset requires it as well). If main moves again
#     during the gate, it is carried again (at most CARRY_TRIES times).
#   - anything else: refused; nothing released; the founder's renewed approval is needed (the freshness workflow
#     refreshes the candidate as before).
set -euo pipefail
SHA="$1"; BRANCH="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
SUM="${GITHUB_STEP_SUMMARY:-/dev/null}"
TRIES="${CARRY_TRIES:-3}"
PROMOTE_CMD="${PROMOTE_CMD:-bash $HERE/promote.sh}"
AFTER_GATE_CMD="${AFTER_GATE_CMD:-bash $HERE/promote-after-gate.sh}"
PUSH_CMD="${PUSH_CMD:-bash $HERE/push-release-branch.sh}"
refuse() { echo "REFUSED: $*"; echo "- **not released:** $*" >> "$SUM"; exit 1; }
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || refuse "bad commit id"
[[ "$BRANCH" == release/auto/* && "$BRANCH" != release/auto/carry-* ]] || refuse "not a release/auto/ candidate branch"
CAND_LIB_DIR="$HERE"; . "$HERE/candidate-lib.sh"
git fetch -q origin main "$BRANCH"
[ "$(git rev-parse "origin/$BRANCH")" = "$SHA" ] || refuse "$BRANCH has moved since it was approved"
MAIN=$(git rev-parse origin/main)
if [[ "$BRANCH" =~ ^release/auto/rollback-[0-9a-f]{7}$ ]]; then
  [ "$BRANCH" = "release/auto/rollback-${MAIN:0:7}" ] &&
    [ "$(git rev-list --parents -n1 "$SHA")" = "$SHA $MAIN" ] ||
      refuse "manual rollback no longer directly reverts current main: request again, never carry"
fi
if git merge-base --is-ancestor "$MAIN" "$SHA"; then exec $PROMOTE_CMD "$SHA" "$BRANCH"; fi

TOPIC=$(cand_topic "$BRANCH")
APPROVED_PATCH=""
for n in $(seq 1 "$TRIES"); do
  git fetch -q origin main; MAIN=$(git rev-parse origin/main)
  WHY=$(cand_carryable "$SHA" "$MAIN" 2>&1) || refuse "main moved to ${MAIN:0:7} in a way the approval does not cover (${WHY:-not carryable}): renewed approval is needed"
  BASE=$(git merge-base "$SHA" "$MAIN")
  [ -n "$APPROVED_PATCH" ] || APPROVED_PATCH=$(git diff --binary --full-index "$BASE" "$SHA" | sha256sum | cut -c1-64)
  WT=$(mktemp -d); git worktree add -q --detach "$WT" "$SHA"
  if ! git -C "$WT" -c user.name="PlotNua Release" -c user.email="release@plotnua.ie" merge -q --no-edit \
      -m "Carry approved ${SHA:0:7} (${TOPIC}) onto main ${MAIN:0:7}: routine work in other files only; the approved change is unchanged" "$MAIN" 2>/dev/null; then
    git -C "$WT" merge --abort 2>/dev/null || true; git worktree remove --force "$WT"; refuse "merging main ${MAIN:0:7} conflicts: renewed approval is needed"
  fi
  X=$(git -C "$WT" rev-parse HEAD); git worktree remove --force "$WT"
  CARRIED_PATCH=$(git diff --binary --full-index "$MAIN" "$X" | sha256sum | cut -c1-64)
  [ "$CARRIED_PATCH" = "$APPROVED_PATCH" ] || refuse "the carried commit would not be byte-for-byte the approved change (approved ${APPROVED_PATCH:0:12}, carried ${CARRIED_PATCH:0:12})"
  CBR="release/auto/carry-${TOPIC}-${X:0:7}"
  { echo "### Approval carried onto the newer main (attempt $n of $TRIES)"
    echo "- approved commit \`${SHA:0:7}\` (\`$BRANCH\`); production moved from its base \`${BASE:0:7}\` to \`${MAIN:0:7}\` with routine work in other files only"
    echo "- carried commit \`${X:0:7}\` on \`$CBR\`: the change is byte-for-byte the approved one (patch sha256 \`${APPROVED_PATCH:0:16}\`)"
    echo "- released only after the Image rights gate passes on \`${X:0:7}\` itself"; } >> "$SUM"
  $PUSH_CMD "$X" "$CBR" || refuse "the carried commit could not be pushed to $CBR"
  # promote-after-gate releases an automatic rollback itself; the workflow must not try that again
  set +e; OUT=$(GITHUB_OUTPUT= $AFTER_GATE_CMD "$X" "$CBR" 2>&1); RC=$?; set -e
  printf '%s\n' "$OUT"
  [ "$RC" = 0 ] && exit 0
  if printf '%s' "$OUT" | grep -q "does not contain the current main" && [ "$n" -lt "$TRIES" ]; then
    echo "main moved again while ${X:0:7} was checked; carrying again"; continue
  fi
  exit "$RC"
done
refuse "main kept moving while the carried release was checked ($TRIES attempts): nothing released; the approval can be given again on the refreshed candidate"
