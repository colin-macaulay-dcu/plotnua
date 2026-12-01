# PlotNua · shared helpers for release candidates (sourced by refresh-stale-candidates.sh and release-preview.sh).
# Freshness v2 (founder approval 29 Nov 2026, after run #813). Pure functions over git; nothing here pushes or cancels.
# Candidate branch names: release/auto/<topic>[-rf<N>]-<sha7>. <N> is the automatic refresh generation (0 = as requested).
cand_stem() { local t="${1#release/auto/}"; echo "${t%-[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]}"; }
cand_topic() { local t; t=$(cand_stem "$1"); echo "${t%-rf[0-9]*}"; }
cand_gen() { local t; t=$(cand_stem "$1"); if [[ "$t" =~ -rf([0-9]+)$ ]]; then echo "${BASH_REMATCH[1]}"; else echo 0; fi; }
cand_valid() { [[ "$1" =~ ^release/auto/[A-Za-z0-9._/-]+$ && "$1" != *..* ]]; }
# Branches that the PlotArt, Garden and Idea Board publishers promote themselves, and carried approved releases
# (release/auto/carry-*, pushed and promoted only by the run that holds the founder's approval): never touched here.
cand_publisher() {
  case "${1#release/auto/}" in plotart-*|garden-*|ideas-*|rollback-plotart-*|rollback-garden-*|rollback-ideas-*|carry-*) return 0 ;; esac
  return 1
}
# cand_superseded_by BRANCH SHA MAIN: print a candidate for the same topic that replaces BRANCH, and succeed, when
#   - a later refresh generation of the topic exists (an automatic refresh already took over), or
#   - another candidate of the topic (a different commit) already contains MAIN (e.g. re-requested by hand).
cand_superseded_by() {
  local br="$1" sha="$2" main="$3" topic gen s ref
  topic=$(cand_topic "$br"); gen=$(cand_gen "$br")
  while read -r s ref; do
    [ -n "${s:-}" ] || continue
    ref="${ref#refs/heads/}"; [ "$ref" = "$br" ] && continue
    [ "$(cand_topic "$ref")" = "$topic" ] || continue
    if [ "$(cand_gen "$ref")" -gt "$gen" ]; then echo "$ref"; return 0; fi
    if [ "$s" != "$sha" ] && git fetch -q origin "$s" 2>/dev/null && git merge-base --is-ancestor "$main" "$s"; then echo "$ref"; return 0; fi
  done < <(git ls-remote origin "refs/heads/release/auto/${topic}-*")
  return 1
}

# APPROVAL FOLLOWS THE CHANGE (founder instruction, 1 Dec 2026). Routine artist publications move main many times a day; a
# material candidate waiting for the founder used to be cancelled and re-offered on every move, so the founder had to
# race the automatic publications. An approval now stays valid while the change it approves stays exactly the same:
# cand_carryable SHA MAIN succeeds when SHA no longer contains MAIN only because main gained ROUTINE work (the trusted
# classifier on merge-base..MAIN) in files the candidate does not touch, so merging main into it cannot alter the
# approved change by a single byte (carry-promote.sh verifies that, and the gate runs on the carried commit).
# Anything else (overlapping files, material work on main, a conflict) is refused: renewed approval is needed.
cand_carryable() {
  local sha="$1" main="$2" base overlap cls here
  here="${CAND_LIB_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
  base=$(git merge-base "$sha" "$main") || { echo "no common history with main" >&2; return 1; }
  [ "$base" != "$main" ] || return 0
  overlap=$(comm -12 <(git diff --name-only "$base" "$sha" | sort -u) <(git diff --name-only "$base" "$main" | sort -u) | head -5 | tr '\n' ' ')
  [ -z "$overlap" ] || { echo "main changed files this release also changes: $overlap" >&2; return 1; }
  if [ -n "${CARRY_CLASSIFY_CMD:-}" ]; then cls=$($CARRY_CLASSIFY_CMD "$base" "$main" 2>&1) || true
  else cls=$(python3 "$here/risk-classify.py" "$base" "$main" 2>&1) || true; fi
  printf '%s\n' "$cls" | grep -qx 'CLASS: routine' || { echo "main gained work that is not routine since this release was prepared" >&2; return 1; }
  return 0
}
