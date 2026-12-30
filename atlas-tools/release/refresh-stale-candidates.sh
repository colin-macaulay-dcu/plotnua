#!/usr/bin/env bash
# PlotNua · refresh release candidates that went stale while waiting for the founder (27 Nov 2026).
#
# Why: "Release to production" fast-forwards main only to a candidate that contains the current main (promote.sh). If
# anything else reaches main while a candidate waits for approval (another release, a merged pull request), the approval
# is wasted: the founder approves, then promote refuses (run 46038279459, 27 Nov 2026). On every push to main
# (release-freshness.yml) this runs in two separate jobs, so no job holds both powers:
#
#   --cancel   (job "stale": actions: write, NO App key) For each "Release to production" run WAITING for approval whose
#              candidate no longer contains main: cancel it, so it can't be approved in vain. Writes the stale candidate
#              branches to $GITHUB_OUTPUT (stale=...). It never pushes and never dispatches anything.
#   --refresh BRANCH...  (job "refresh": the PlotNua Release App, contents only, NO actions: write) For each stale
#              candidate: merge main into it (an ordinary merge commit: nothing forced; main and the old branch are never
#              changed) and push the result as a NEW release/auto/ branch. That push starts the Image rights gate on the
#              new commit; only if it passes does a new "Release to production" run ask the founder again. An approval
#              is never carried over.
#
# Freshness v2 (founder approval 29 Nov 2026, after run #813, where main moved while a candidate was still in its gate):
#   --cancel also finds candidates still IN their gate (queued or running) that no longer contain main: their gate is
#            cancelled (it could only end in a refused preview) and they are refreshed like a waiting one.
#   --after-promote RUN_ID  (job "stale", on a completed "Release to production" run) if that run's PREVIEW refused because
#            the candidate no longer contains main, and nothing has replaced the candidate yet, it is refreshed once. A
#            founder rejection, a failed promotion or a re-run of an already-replaced candidate is never acted on.
#   --refresh waits for main to be quiet (QUIET_SECONDS, default 180) so a burst of Studio publications costs one
#            refresh, but never longer than QUIET_MAX_SECONDS (default 900): it then refreshes against the main of that
#            moment, so the window can never delay a release indefinitely. A later generation of the same topic, or a
#            candidate of the topic that already contains main, means it was already replaced: nothing is pushed (this
#            also stops two concurrent freshness runs from making two replacements; the workflow is serialised too).
#
# No loops: a candidate is refreshed at most MAX_REFRESH times (generation -rf1, -rf2, ... in its branch name); after
# that, or on a merge conflict, or when a newer candidate for the same topic already contains main, nothing is pushed and
# an ops alert explains why. This script only runs on pushes to main and never pushes main, so its own pushes can't
# start it again.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${GITHUB_REPOSITORY:?}"; MAX_REFRESH="${MAX_REFRESH:-3}"
MODE="${1:-}"; shift || true
git fetch -q origin main
MAIN=$(git rev-parse origin/main)
alert() { bash "$HERE/ops-alert.sh" "$1" "$2" || echo "ops alert not sent: $1"; }
# shellcheck source=candidate-lib.sh
. "$HERE/candidate-lib.sh"
valid() { cand_valid "$1"; }
topic_of() { cand_topic "$1"; }
gen_of() { cand_gen "$1"; }
QUIET_SECONDS="${QUIET_SECONDS:-180}"; QUIET_MAX_SECONDS="${QUIET_MAX_SECONDS:-900}"
# refused_stale RUN_ID: print the candidate branch of a completed "Release to production" run, and succeed, only if its
# PREVIEW refused (approval never started), the candidate no longer contains main, and nothing has replaced it yet.
# A founder rejection, a failed promotion, a publisher branch or a re-run of an already replaced candidate is never acted on.
refused_stale() {
  local run="$1" title br preview approval head sup
  title=$(gh api "repos/$REPO/actions/runs/$run" --jq '.display_title' || true); br="${title##* · }"
  if ! valid "$br" || cand_publisher "$br"; then echo "run $run: not a website release candidate; nothing to do" >&2; return 1; fi
  preview=$(gh api "repos/$REPO/actions/runs/$run/jobs" --jq '[.jobs[] | select(.name=="preview")][0].conclusion // ""' || true)
  approval=$(gh api "repos/$REPO/actions/runs/$run/jobs" --jq '[.jobs[] | select(.name=="approval")][0].conclusion // ""' || true)
  if [ "$preview" != failure ] || { [ -n "$approval" ] && [ "$approval" != skipped ]; }; then
    echo "run $run: its preview did not refuse (preview=$preview, approval=$approval); nothing to do" >&2; return 1; fi
  head=$(git ls-remote origin "refs/heads/$br" | cut -f1)
  [ -n "$head" ] || { echo "run $run: $br no longer exists; nothing to do" >&2; return 1; }
  git fetch -q origin "$head"
  if git merge-base --is-ancestor "$MAIN" "$head"; then echo "run $run: $br contains main; refused for another reason; nothing to do" >&2; return 1; fi
  if sup=$(cand_superseded_by "$br" "$head" "$MAIN"); then
    echo "run $run: $br already replaced by $sup; nothing to do (re-running that run cannot release it)" >&2; return 1; fi
  echo "$br"
}


case "$MODE" in
--cancel)
  RUNS=$(gh run list -R "$REPO" -w release-promote.yml --status waiting --limit 20 --json databaseId,displayTitle \
    --jq '.[] | "\(.databaseId)\t\(.displayTitle)"' || true)
  STALE=()
  while IFS=$'\t' read -r RUN TITLE; do
    [ -n "${RUN:-}" ] || continue
    BR="${TITLE##* · }"
    valid "$BR" || { echo "run $RUN: candidate branch not named in its title; left alone"; continue; }
    HEAD=$(git ls-remote origin "refs/heads/$BR" | cut -f1)
    [ -n "$HEAD" ] || { echo "run $RUN: $BR no longer exists; left alone"; continue; }
    git fetch -q origin "$HEAD"
    if git merge-base --is-ancestor "$MAIN" "$HEAD"; then echo "run $RUN: ${HEAD:0:7} on $BR still contains main ${MAIN:0:7}"; continue; fi
    if WHY=$(cand_carryable "$HEAD" "$MAIN" 2>&1); then
      echo "run $RUN: main moved to ${MAIN:0:7} with routine work in other files only; the approval waiting for ${HEAD:0:7} on $BR stays valid (it carries onto the newer main when given)"
      continue
    fi
    echo "run $RUN: ${HEAD:0:7} on $BR is stale (main is now ${MAIN:0:7}: ${WHY:-changed}); cancelling its waiting approval"
    gh run cancel "$RUN" -R "$REPO" || echo "run $RUN could not be cancelled (it may have just finished)"
    STALE+=("$BR")
  done <<< "$RUNS"
  # Freshness v2: candidates still in their gate (no promote run yet), which the loop above cannot see.
  for ST in queued in_progress; do
    GATES=$(gh run list -R "$REPO" -w image-rights-gate.yml --status "$ST" --limit 50 --json databaseId,headBranch,headSha,event \
      --jq '.[] | "\(.databaseId)\t\(.headBranch)\t\(.headSha)\t\(.event)"' || true)
    while IFS=$'\t' read -r GRUN BR GSHA GEV; do
      [ -n "${GRUN:-}" ] || continue
      valid "$BR" || continue
      cand_publisher "$BR" && continue
      [ "${GEV:-}" = push ] || continue
      HEAD=$(git ls-remote origin "refs/heads/$BR" | cut -f1)
      [ -n "$HEAD" ] && [ "$HEAD" = "$GSHA" ] || continue
      git fetch -q origin "$HEAD"
      git merge-base --is-ancestor "$MAIN" "$HEAD" && continue
      if SUP=$(cand_superseded_by "$BR" "$HEAD" "$MAIN"); then echo "gate $GRUN: $BR already replaced by $SUP; left alone"; continue; fi
      if cand_carryable "$HEAD" "$MAIN" 2>/dev/null; then echo "gate $GRUN: $BR can carry onto main ${MAIN:0:7} (routine work in other files only); left running"; continue; fi
      case " ${STALE[*]:-} " in *" $BR "*) continue ;; esac
      echo "gate $GRUN: ${HEAD:0:7} on $BR went stale during its checks (main is now ${MAIN:0:7}); cancelling that gate"
      gh run cancel "$GRUN" -R "$REPO" || echo "gate $GRUN could not be cancelled (it may have just finished)"
      STALE+=("$BR")
    done <<< "$GATES"
  done
  # ... and candidates whose preview already refused in the last 2 hours (the "after a release run" trigger can be dropped
  # by GitHub when another freshness run is pending, so this pass does not rely on it).
  SINCE=$(date -u -d '-2 hours' +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v-2H +%Y-%m-%dT%H:%M:%SZ)
  REFUSED=$(gh run list -R "$REPO" -w release-promote.yml --status failure --limit 20 --json databaseId,createdAt \
    --jq ".[] | select(.createdAt >= \"$SINCE\") | .databaseId" || true)
  for R in $REFUSED; do
    BR=$(refused_stale "$R" 2>/dev/null) || continue
    case " ${STALE[*]:-} " in *" $BR "*) continue ;; esac
    echo "run $R: its preview refused $BR because main moved on; refreshing it"; STALE+=("$BR")
  done
  echo "stale=${STALE[*]:-}" >> "${GITHUB_OUTPUT:-/dev/null}"
  echo "stale candidates: ${STALE[*]:-none}" ;;
--after-promote)
  RUN="${1:-}"; [[ "$RUN" =~ ^[0-9]+$ ]] || { echo "usage: --after-promote RUN_ID"; exit 2; }
  if BR=$(refused_stale "$RUN"); then
    echo "stale=$BR" >> "${GITHUB_OUTPUT:-/dev/null}"; echo "stale candidates: $BR (its preview refused: main moved on)"
  else
    echo "stale=" >> "${GITHUB_OUTPUT:-/dev/null}"; echo "stale candidates: none"
  fi ;;
--refresh)
  # Quiet window: wait until main has not moved for QUIET_SECONDS, but never longer than QUIET_MAX_SECONDS in all.
  if [ "$#" -gt 0 ] && [ "$QUIET_SECONDS" -gt 0 ]; then
    START=$(date +%s); LAST=$MAIN; LASTCHANGE=$START
    while :; do
      NOW=$(date +%s)
      [ $((NOW - LASTCHANGE)) -ge "$QUIET_SECONDS" ] && { echo "main quiet for ${QUIET_SECONDS}s at ${LAST:0:7}"; break; }
      [ $((NOW - START)) -ge "$QUIET_MAX_SECONDS" ] && { echo "main still busy after ${QUIET_MAX_SECONDS}s: refreshing against ${LAST:0:7} now (the window never delays longer)"; break; }
      sleep "${QUIET_POLL_SECONDS:-15}"
      git fetch -q origin main; CUR=$(git rev-parse origin/main)
      [ "$CUR" != "$LAST" ] && { LAST=$CUR; LASTCHANGE=$(date +%s); echo "main moved to ${CUR:0:7}; waiting for it to settle"; }
    done
    MAIN=$LAST
  fi
  for BR in "$@"; do
    valid "$BR" || { echo "skipping $BR: not a release/auto/ branch"; continue; }
    if [[ "$BR" =~ ^release/auto/rollback-[0-9a-f]{7}$ ]]; then
      echo "$BR: explicit manual rollback is not carried/refreshed; founder must request again on exact current main"
      continue
    fi
    HEAD=$(git ls-remote origin "refs/heads/$BR" | cut -f1); [ -n "$HEAD" ] || continue
    git fetch -q origin "$HEAD"
    if git merge-base --is-ancestor "$MAIN" "$HEAD"; then echo "$BR already contains main"; continue; fi
    TOPIC=$(topic_of "$BR"); GEN=$(gen_of "$BR")
    # already replaced: a later refresh generation of this topic, or a candidate of it that contains main (e.g. re-requested
    # by hand, or pushed by a concurrent freshness run): nothing to do
    if SUP=$(cand_superseded_by "$BR" "$HEAD" "$MAIN"); then
      if [ "$(cand_gen "$SUP")" -gt "$GEN" ]; then echo "$BR: already refreshed as $SUP; not refreshed again"
      else echo "$BR: $SUP already contains main; not refreshed"; fi
      continue
    fi
    if [ "$GEN" -ge "$MAX_REFRESH" ]; then
      alert "Release candidate stale: refresh limit reached (manual action needed)" "${HEAD:0:7} ($BR) went stale again after $GEN automatic refreshes, so it was not refreshed again (this stops a busy main from looping). Nothing was released and its waiting approval or gate was cancelled. ACTION: when main is quiet, run: bash atlas-tools/release/request-release.sh ${TOPIC} (from a branch rebased on main)."
      continue
    fi
    WT=$(mktemp -d); git worktree add -q --detach "$WT" "$HEAD"
    if git -C "$WT" -c user.name="PlotNua Release" -c user.email="release@plotnua.ie" merge -q --no-edit \
        -m "Merge main ${MAIN:0:7} into ${TOPIC} (automatic refresh $((GEN + 1)) of a stale release candidate)" "$MAIN" 2>/dev/null; then
      NEW=$(git -C "$WT" rev-parse HEAD); NBR="release/auto/${TOPIC}-rf$((GEN + 1))-${NEW:0:7}"
      if SUP=$(cand_superseded_by "$BR" "$HEAD" "$MAIN"); then
        echo "$BR: $SUP appeared while refreshing; nothing pushed"
      elif [ "$(git rev-parse "$MAIN^{tree}")" = "$(git -C "$WT" rev-parse "$NEW^{tree}")" ]; then
        echo "$BR: refreshed tree exactly equals main; no replacement gate or approval (review any still-intended reverted content separately)"
      elif bash "$HERE/push-release-branch.sh" "$NEW" "$NBR"; then
        alert "Release candidate refreshed: approval needed again" "Main moved to ${MAIN:0:7} while ${HEAD:0:7} ($BR) waited for approval, so that approval was cancelled before it could be approved in vain. Main was merged into it (nothing forced; main's newer work kept) and pushed as ${NEW:0:7} on $NBR. The Image rights gate now runs on it; if it passes, a new Release to production run will ask for approval."
      else
        alert "Release candidate stale: refresh not pushed" "Main moved to ${MAIN:0:7} while ${HEAD:0:7} ($BR) waited; its approval was cancelled. The refreshed commit could not be pushed (for example because main changed workflow files, which the release App may not push): rebase it and request the release again."
      fi
    else
      git -C "$WT" merge --abort 2>/dev/null || true
      alert "Release candidate stale: manual rebase needed" "Main moved to ${MAIN:0:7} while ${HEAD:0:7} ($BR) waited for approval; its approval was cancelled. Merging main into it conflicts, so nothing was pushed: rebase it and request the release again."
    fi
    git worktree remove --force "$WT"
  done ;;
*) echo "usage: refresh-stale-candidates.sh --cancel | --after-promote RUN_ID | --refresh BRANCH..."; exit 2 ;;
esac
