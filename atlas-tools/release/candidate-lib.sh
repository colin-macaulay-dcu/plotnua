# PlotNua · shared helpers for release candidates (sourced by refresh-stale-candidates.sh and release-preview.sh).
# Freshness v2 (founder approval 29 Nov 2026, after run #813). Pure functions over git; nothing here pushes or cancels.
# Candidate branch names: release/auto/<topic>[-rf<N>]-<sha7>. <N> is the automatic refresh generation (0 = as requested).
cand_stem() { local t="${1#release/auto/}"; echo "${t%-[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]}"; }
cand_topic() { local t; t=$(cand_stem "$1"); echo "${t%-rf[0-9]*}"; }
cand_gen() { local t; t=$(cand_stem "$1"); if [[ "$t" =~ -rf([0-9]+)$ ]]; then echo "${BASH_REMATCH[1]}"; else echo 0; fi; }
cand_valid() { [[ "$1" =~ ^release/auto/[A-Za-z0-9._/-]+$ && "$1" != *..* ]]; }
# Branches that the PlotArt, Garden and Idea Board publishers promote themselves: never touched by this machinery.
cand_publisher() {
  case "${1#release/auto/}" in plotart-*|garden-*|ideas-*|rollback-plotart-*|rollback-garden-*|rollback-ideas-*) return 0 ;; esac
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
