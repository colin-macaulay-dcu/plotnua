#!/usr/bin/env bash
# PlotNua · show a website release to the founder BEFORE approval (Stage 1, founder decision 20 Nov 2026).
# Called by .github/workflows/release-promote.yml (job "preview") from a copy of the scripts taken from main.
#   bash release-preview.sh <40-char sha> <release branch>
# Writes, to the run summary: the commit, its branch, the main it builds on and every changed file. Writes the job
# output release=true only when the commit can actually be released (it contains the current main and adds something
# to it). It never pushes, tags or changes anything.
# Exit 0 = shown (release=true), nothing to release or superseded (release=false); 1 = refused: the commit can never be released
# (bad id, not a release branch, the branch has moved, or main has moved past it), so no approval is requested.
set -euo pipefail
SHA="$1"; BRANCH="$2"
SUM="${GITHUB_STEP_SUMMARY:-/dev/null}"; OUT="${GITHUB_OUTPUT:-/dev/null}"
REPO_URL="${REPO_URL:-https://github.com/${GITHUB_REPOSITORY:-colin-macaulay-dcu/plotnua}}"
refuse() { echo "REFUSED: $*"; { echo "### Website release not offered for approval"; echo "- **refused:** $*"; echo "- production is unchanged"; } >> "$SUM"; echo "release=false" >> "$OUT"; exit 1; }
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || refuse "bad commit id"
[[ "$BRANCH" == release/auto/* ]] || refuse "not a release/auto/ branch"
git fetch -q origin main "$BRANCH"
MAIN=$(git rev-parse origin/main)
[ "$(git rev-parse "origin/$BRANCH")" = "$SHA" ] || refuse "$BRANCH has moved since its checks ran"
if git merge-base --is-ancestor "$SHA" "$MAIN"; then
  echo "nothing to release: main ${MAIN:0:7} already contains ${SHA:0:7}"
  { echo "### Nothing to release"; echo "- main \`${MAIN:0:7}\` already contains \`${SHA:0:7}\`: no approval is needed and nothing will change"; } >> "$SUM"
  echo "release=false" >> "$OUT"; exit 0
fi
if [ "$(git rev-parse "$MAIN^{tree}")" = "$(git rev-parse "$SHA^{tree}")" ]; then
  echo "nothing to release: candidate tree equals current main; no approval needed"
  echo "- **no content changes against main: no approval offered**" >> "$SUM"
  echo "release=false" >> "$OUT"; exit 0
fi
# The founder's typed-confirmation rollback template intentionally names the
# original SHA prefix, unlike an automatic rollback's topic + candidate hash.
MANUAL_ROLLBACK=0
if [[ "$BRANCH" =~ ^release/auto/rollback-[0-9a-f]{7}$ ]]; then
  [ "$BRANCH" = "release/auto/rollback-${MAIN:0:7}" ] &&
    [ "$(git rev-list --parents -n1 "$SHA")" = "$SHA $MAIN" ] &&
    [ "${ACTOR:-}" = colin-macaulay-dcu ] && [ "${EVENT:-}" = push ] ||
      refuse "manual rollback must be the founder's exact push directly on current main; request again"
  MANUAL_ROLLBACK=1
fi
if ! git merge-base --is-ancestor "$MAIN" "$SHA"; then
  # Freshness v2 (29 Nov 2026, after run #813): a stale candidate that has already been replaced (a later automatic refresh
  # of its topic, or a candidate of its topic that contains main) is SUPERSEDED: nothing is offered, nothing is refreshed,
  # and re-running this run can never release it. Exit 0, so the freshness workflow does not treat it as a new refusal.
  # shellcheck source=candidate-lib.sh
  . "$(cd "$(dirname "$0")" && pwd)/candidate-lib.sh"
  if SUP=$(cand_superseded_by "$BRANCH" "$SHA" "$MAIN"); then
    echo "superseded: ${SHA:0:7} on $BRANCH was replaced by $SUP (main is now ${MAIN:0:7}); nothing to release, do not re-run"
    { echo "### Superseded: nothing to release"; echo "- \`${SHA:0:7}\` on \`$BRANCH\` no longer contains production (\`${MAIN:0:7}\`) and was replaced by \`$SUP\`"
      echo "- that candidate goes through its own checks and approval; re-running this run cannot release the old commit"; } >> "$SUM"
    echo "release=false" >> "$OUT"; exit 0
  fi
  # approval follows the change (1 Dec 2026): main moved only by routine work in other files, so the approval is asked
  # for this exact change and carries onto the newer main when given (carry-promote.sh); routine candidates refresh as before
  if WHY=$(cand_carryable "$SHA" "$MAIN" 2>&1) && ! python3 "$(cd "$(dirname "$0")" && pwd)/risk-classify.py" "$(git merge-base "$SHA" "$MAIN")" "$SHA" > /dev/null 2>&1; then
    CARRY_TIP="$MAIN"; MAIN=$(git merge-base "$SHA" "$MAIN")
    echo "main ${CARRY_TIP:0:7} moved on with routine work in other files only: offering ${SHA:0:7} against its own base ${MAIN:0:7} (the approval carries onto the newer main)"
  else
    refuse "${SHA:0:7} does not contain the current main ${MAIN:0:7} (main has moved on): the freshness workflow refreshes it automatically (no need to re-run this run)"
  fi
fi
# Routine Atlas statistics refresh (founder policy, 20 Nov 2026): released automatically by the separate promote-atlas
# job, ONLY if verify-atlas-refresh.sh (from main) says it is exactly that. Anything else, including any doubt, is
# offered to the founder for approval like every other release.
if [ -n "${ACTOR:-}" ] && ATLAS_WHY=$(bash "$(cd "$(dirname "$0")" && pwd)/verify-atlas-refresh.sh" "$SHA" "$BRANCH" "$ACTOR" "${EVENT:-}" 2>&1); then
  { echo "## Routine Atlas statistics refresh: released without approval (founder policy, 20 Nov 2026)"
    echo "- Commit [\`${SHA:0:7}\`]($REPO_URL/commit/$SHA) on \`$BRANCH\`, pushed by \`$ACTOR\`, on top of production \`${MAIN:0:7}\`"
    echo "- ${ATLAS_WHY}"
    echo "- Only index.html's six Atlas figures and atlas-stats.json change; the promote-atlas job checks this again before release."; } >> "$SUM"
  echo "release=false" >> "$OUT"; echo "atlas=true" >> "$OUT"
  echo "routine Atlas refresh: ${SHA:0:7} goes to promote-atlas (no approval)"; exit 0
fi
[ -z "${ACTOR:-}" ] || echo "not a routine Atlas refresh: ${ATLAS_WHY:-}"
# Automated release governance (founder approval, 29 Nov 2026): a ROUTINE candidate, as judged by the trusted policy and
# classifier copied from main (never the candidate's own), is promoted by job "promote-routine" without approval; that job
# classifies it again, fail closed, before anything reaches main. MATERIAL or uncertain candidates wait for the founder.
# NO_ROUTINE=1 (used only by the proofs of the approval path) can only make this STRICTER: everything waits for approval.
if [ "$MANUAL_ROLLBACK" = 1 ]; then CLS="intentional founder manual rollback requires explicit website-production approval"; ROUTINE=0
elif [ "${NO_ROUTINE:-}" = 1 ]; then CLS="routine route switched off (NO_ROUTINE=1)"; ROUTINE=0
else CLS=$(python3 "$(cd "$(dirname "$0")" && pwd)/risk-classify.py" "$MAIN" "$SHA" 2>&1) && ROUTINE=1 || ROUTINE=0; fi
if [ "$ROUTINE" = 1 ]; then
  { echo "## Routine release: promoted automatically (governance policy, 29 Nov 2026)"
    echo "- Commit [\`${SHA:0:7}\`]($REPO_URL/commit/$SHA) on \`$BRANCH\`, on top of production \`${MAIN:0:7}\`"
    echo "- Classifier (trusted copy from main): $(echo "$CLS" | grep -v '^CLASS' | tr '\n' ' ' | cut -c1-400)"
    echo "- promote-routine classifies it again before release; the live check and automatic rollback apply as always."; } >> "$SUM"
  echo "release=false" >> "$OUT"; echo "routine=true" >> "$OUT"
  echo "routine: ${SHA:0:7} goes to promote-routine (no approval)"; exit 0
fi
echo "material (founder approval): $(echo "$CLS" | tail -n 5 | tr '\n' ' ')"
N=$(git diff --name-only "$MAIN" "$SHA" | wc -l | tr -d ' ')
{
  echo "## Website release waiting for founder approval"
  echo ""
  echo "| | |"
  echo "|---|---|"
  echo "| Commit | [\`${SHA:0:7}\`]($REPO_URL/commit/$SHA) \`$SHA\` |"
  echo "| Title | $(git log -1 --format=%s "$SHA" | sed 's/|/\\|/g') |"
  echo "| Release branch | \`$BRANCH\` |"
  echo "| Builds on production (main) | \`${MAIN:0:7}\` |"
  echo "| Commits added | $(git rev-list --count "$MAIN..$SHA") |"
  echo "| Files changed | $N |"
  echo ""
  echo "Full comparison: $REPO_URL/compare/${MAIN:0:12}...${SHA:0:12}"
  echo ""
  echo "### Why this needs your approval (trusted classifier)"
  echo "$CLS" | grep -E '^ - |switched off|could not classify' | head -15 || true
  echo ""
  echo "### Files changed"
  # shellcheck disable=SC2016  # literal backticks (Markdown code), nothing to expand
  git diff --stat=200 "$MAIN" "$SHA" | sed '$d' | sed 's/^ */- `/; s/ *|/` |/'
  echo ""
  echo "**Approve** on this run's *Review deployments* (environment \`website-production\`) to release exactly this commit."
  echo "**Reject** to stop it: main and the live site stay exactly as they are."
  echo "If production (main) changes before you approve, your approval still releases exactly this change when main only gained routine work"
  echo "(artist publications and the like) in other files: it is merged onto the newer main, checked to be byte-for-byte the same change,"
  echo "and released only after the gate passes on that exact commit. Any other change to main stops it and asks you again."
  [ -z "${CARRY_TIP:-}" ] || echo "Production has already moved to \`${CARRY_TIP:0:7}\` (routine work in other files only); the comparison above is against this release's own base."
} >> "$SUM"
echo "release=true" >> "$OUT"
echo "offered for approval: ${SHA:0:7} on $BRANCH ($N file(s) changed against main ${MAIN:0:7})"
