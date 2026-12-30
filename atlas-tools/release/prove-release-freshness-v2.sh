#!/usr/bin/env bash
# PROVE · freshness v2 (founder approval 29 Nov 2026, after run #813) against a local bare repository and a stand-in `gh`.
# Nothing touches GitHub.   bash atlas-tools/release/prove-release-freshness-v2.sh
set -uo pipefail
# These scenarios prove the cancel/refresh path; an approval that can carry onto a moved main (routine work in other
# files only, 1 Dec 2026) is proved by prove-approval-carry.sh. Here main's moves are classified as material.
export CARRY_CLASSIFY_CMD="${CARRY_CLASSIFY_CMD:-echo CLASS: material}"
HERE="$(cd "$(dirname "$0")" && pwd)"; T=$(mktemp -d); trap 'kill $(jobs -p) 2>/dev/null; rm -rf "$T"' EXIT
pass=0; fail=0; ok() { if eval "$2"; then echo "  PASS  $1"; pass=$((pass+1)); else echo "  FAIL  $1"; fail=$((fail+1)); fi; }
echo "PROVE · release candidate freshness v2"
git init -q --bare "$T/origin.git"; git clone -q "$T/origin.git" "$T/w" 2>/dev/null; cd "$T/w"
git config user.name t; git config user.email t@example.invalid; git checkout -q -b main
echo a > a.html; git add -A; git commit -qm base; git push -q origin HEAD:main 2>/dev/null
cand() { git checkout -q -B "c-$1" main; echo "$2" > "$3"; git add -A; git commit -qm "$1"; local s; s=$(git rev-parse HEAD); git push -q origin "$s:refs/heads/release/auto/$1-${s:0:7}" 2>/dev/null; git checkout -q main; echo "$s"; }
mainmove() { git checkout -q main; git pull -q origin main 2>/dev/null; echo "$1" >> main-$RANDOM.txt; git add -A; git commit -qm "main: $1"; git push -q origin HEAD:main 2>/dev/null; git rev-parse HEAD; }
br() { git ls-remote "$T/origin.git" "refs/heads/release/auto/$1" | cut -f2 | sed 's#refs/heads/##'; }
count() { git ls-remote "$T/origin.git" "refs/heads/release/auto/$1" | wc -l | tr -d ' '; }
# --- stand-in gh: state lives in files under $T/gh/ ---
mkdir -p "$T/bin" "$T/gh"; : > "$T/gh/waiting"; : > "$T/gh/gates_in_progress"; : > "$T/gh/gates_queued"; : > "$T/gh/failed"; : > "$T/gh.log"; : > "$T/alerts.log"
cat > "$T/bin/gh" <<EOF
#!/usr/bin/env bash
echo "\$*" >> "$T/gh.log"
a="\$*"
case "\$1 \$2" in
  "run list")
    case "\$a" in
      *release-promote.yml*waiting*) cat "$T/gh/waiting" ;;
      *release-promote.yml*failure*) cat "$T/gh/failed" ;;
      *image-rights-gate.yml*in_progress*) cat "$T/gh/gates_in_progress" ;;
      *image-rights-gate.yml*queued*) cat "$T/gh/gates_queued" ;;
    esac ;;
  "run cancel") echo cancelled ;;
  "api repos/o/r/actions/runs/"*)
    id=\$(echo "\$2" | sed -E 's#.*/runs/([0-9]+).*#\\1#')
    case "\$a" in
      *"/jobs"*preview*) cat "$T/gh/run-\$id.preview" 2>/dev/null ;;
      *"/jobs"*approval*) cat "$T/gh/run-\$id.approval" 2>/dev/null ;;
      *display_title*) cat "$T/gh/run-\$id.title" 2>/dev/null ;;
    esac ;;
  "label create") ;;
  "issue list") echo "" ;;
  "issue create"|"issue comment") echo "\$@" >> "$T/alerts.log" ;;
esac
EOF
chmod +x "$T/bin/gh"
run() { QUIET_SECONDS="${Q:-0}" QUIET_MAX_SECONDS="${QM:-900}" QUIET_POLL_SECONDS=1 PATH="$T/bin:$PATH" GITHUB_ACTIONS=true GITHUB_REPOSITORY=o/r GITHUB_OUTPUT="$T/ghout" RELEASE_PUSH_TOKEN=test-token RELEASE_PUSH_REMOTE="$T/origin.git" bash "$HERE/refresh-stale-candidates.sh" "$@"; }
stale_out() { sed -n 's/^stale=//p' "$T/ghout" | tail -1; }
promote_run() { echo "Release to production · $2" > "$T/gh/run-$1.title"; echo "$3" > "$T/gh/run-$1.preview"; echo "$4" > "$T/gh/run-$1.approval"; }
preview() { PATH="$T/bin:$PATH" GITHUB_STEP_SUMMARY="$T/sum" GITHUB_OUTPUT="$T/pvout" NO_ROUTINE=1 bash "$HERE/release-preview.sh" "$1" "$2"; }

echo "1 · the exact #813 timeline: candidate pushed, main moves while its gate runs, then its preview"
P=$(cand pn-ig pnig pn.html); PB="release/auto/pn-ig-${P:0:7}"
printf '201\t%s\t%s\tpush\n' "$PB" "$P" > "$T/gh/gates_in_progress"          # gate running, no promote run yet
M1=$(mainmove "studio-deploy-fix (PR #99)")
: > "$T/ghout"; run --cancel > "$T/o1" 2>&1
ok "#813: the candidate still in its gate is found stale" '[ "$(stale_out)" = "$PB" ]'
ok "#813: its now-pointless gate is cancelled" 'grep -q "run cancel 201" "$T/gh.log"'
run --refresh "$PB" > "$T/o2" 2>&1
R1=$(br "pn-ig-rf1-*"); R1S=$(git ls-remote "$T/origin.git" "refs/heads/$R1" | cut -f1)
ok "#813: one replacement (pn-ig-rf1-*) is pushed containing the new main and the change" '[ "$(count "pn-ig-rf1-*")" = 1 ] && git fetch -q origin "$R1S" && git merge-base --is-ancestor "$M1" "$R1S" && git merge-base --is-ancestor "$P" "$R1S"'
ok "#813: main and the original candidate are untouched" '[ "$(git ls-remote "$T/origin.git" refs/heads/main | cut -f1)" = "$M1" ] && [ "$(git ls-remote "$T/origin.git" "refs/heads/$PB" | cut -f1)" = "$P" ]'
git fetch -q origin; preview "$P" "$PB" > "$T/o3" 2>&1; rc=$?
ok "#813: the old candidate's preview ends SUPERSEDED (exit 0, no approval offered)" '[ $rc = 0 ] && grep -q "^superseded:" "$T/o3" && grep -q "release=false" "$T/pvout" && ! grep -q "release=true" "$T/pvout"'
promote_run 301 "$PB" failure skipped                                            # its preview had refused before the fix
: > "$T/ghout"; run --after-promote 301 > "$T/o4" 2>&1; : > "$T/ghout"; run --after-promote 301 >> "$T/o4" 2>&1
ok "#813: re-running the refused run twice refreshes nothing (already replaced)" '[ -z "$(stale_out)" ] && [ "$(count "pn-ig-*")" = 2 ] && [ "$(grep -c "stale candidates: none" "$T/o4")" = 2 ]'
ok "#813: the outdated commit is never promotable (preview offers nothing)" '! grep -q "release=true" "$T/pvout"'

echo "2 · reactive path: a preview refused, nothing replaced it yet"
X=$(cand topic-x x x.html); XB="release/auto/topic-x-${X:0:7}"; M2=$(mainmove "another release")
promote_run 302 "$XB" failure skipped
: > "$T/ghout"; run --after-promote 302 > "$T/o5" 2>&1
ok "reactive: the refused candidate is listed once" '[ "$(stale_out)" = "$XB" ]'
run --refresh "$XB" > "$T/o6" 2>&1; run --refresh "$XB" > "$T/o7" 2>&1
ok "reactive: exactly one replacement even if the refresh runs twice (concurrent triggers)" '[ "$(count "topic-x-rf1-*")" = 1 ] && grep -q "already refreshed" "$T/o7"'
: > "$T/ghout"; run --after-promote 302 > "$T/o8" 2>&1
ok "reactive: a duplicate completion event does nothing" '[ -z "$(stale_out)" ]'

echo "3 · never acted on"
Y=$(cand topic-y y y.html); YB="release/auto/topic-y-${Y:0:7}"; mainmove "more" >/dev/null
promote_run 303 "$YB" success failure                                            # founder rejected it
: > "$T/ghout"; run --after-promote 303 > "$T/o9" 2>&1
ok "a founder rejection is never refreshed" '[ -z "$(stale_out)" ] && grep -q "did not refuse" "$T/o9"'
PP=$(cand plotart-pub p p.html); PPB="release/auto/plotart-pub-${PP:0:7}"; mainmove "studio" >/dev/null
printf '202\t%s\t%s\tpush\n' "$PPB" "$PP" > "$T/gh/gates_in_progress"; : > "$T/ghout"; run --cancel > "$T/o10" 2>&1
ok "a PlotArt/Garden/Ideas publisher branch is never cancelled or refreshed" '! grep -q "run cancel 202" "$T/gh.log" && ! echo " $(stale_out) " | grep -q "plotart-pub"'
: > "$T/gh/gates_in_progress"
Z=$(cand topic-z z z.html); ZB="release/auto/topic-z-${Z:0:7}"; mainmove "z" >/dev/null
promote_run 304 "$ZB" failure skipped
: > "$T/ghout"; run --after-promote 304 >/dev/null 2>&1; git fetch -q origin; preview "$Z" "$ZB" > "$T/o11" 2>&1; rc=$?
ok "a stale candidate not yet replaced is still REFUSED by the preview (exit 1, exact-commit rule unchanged)" '[ $rc = 1 ] && grep -q "does not contain the current main" "$T/o11"'

echo "4 · Studio bursts and the bounded quiet window"
B=$(cand topic-b b b.html); BB="release/auto/topic-b-${B:0:7}"; mainmove "first" >/dev/null
( sleep 1; mainmove "burst 1" >/dev/null; sleep 1; mainmove "burst 2" >/dev/null; git ls-remote "$T/origin.git" refs/heads/main | cut -f1 > "$T/lastmain" ) > /dev/null 2>&1 & BURST=$!
Q=3 QM=30 run --refresh "$BB" > "$T/o12" 2>&1; wait $BURST; LASTM=$(cat "$T/lastmain")
RB=$(git ls-remote "$T/origin.git" "refs/heads/release/auto/topic-b-rf1-*" | cut -f1)
ok "burst: the refresh waits out a burst running DURING it and makes one refresh on the final main" '[ "$(count "topic-b-rf1-*")" = 1 ] && git fetch -q origin "$RB" && git merge-base --is-ancestor "$LASTM" "$RB" && [ "$(grep -c "waiting for it to settle" "$T/o12")" -ge 1 ]'
C=$(cand topic-c c c.html); CB="release/auto/topic-c-${C:0:7}"; mainmove "c" >/dev/null
( for k in 1 2 3 4 5 6 7 8 9 10 11 12; do sleep 1; mainmove "busy $k" >/dev/null; done ) > /dev/null 2>&1 & BUSY=$!
S0=$(date +%s); Q=3 QM=5 run --refresh "$CB" > "$T/o13" 2>&1; S1=$(date +%s); kill $BUSY 2>/dev/null; wait $BUSY 2>/dev/null
ok "bounded: a main that never settles delays the refresh by at most QUIET_MAX_SECONDS" '[ $((S1 - S0)) -le 12 ] && grep -q "still busy after 5s" "$T/o13" && [ "$(count "topic-c-rf1-*")" = 1 ]'

echo "5 · limits and notices"
L=$(cand topic-l-rf3 l l.html); LB="release/auto/topic-l-rf3-${L:0:7}"; mainmove "l" >/dev/null
run --refresh "$LB" > "$T/o14" 2>&1
ok "limit: after three refreshes nothing is pushed and the notice says manual action is needed, with the command" '[ "$(count "topic-l-*")" = 1 ] && grep -q "manual action needed" "$T/alerts.log" && grep -q "request-release.sh topic-l" "$T/alerts.log"'
K=$(cand topic-k mine shared.html); KB="release/auto/topic-k-${K:0:7}"
git checkout -q main; git pull -q origin main 2>/dev/null; echo theirs > shared.html; git add -A; git commit -qm clash; git push -q origin HEAD:main 2>/dev/null
run --refresh "$KB" > "$T/o15" 2>&1
ok "conflict: nothing is pushed and a manual rebase is requested" '[ "$(count "topic-k-*")" = 1 ] && grep -q "manual rebase needed" "$T/alerts.log"'

echo "5b · original candidate already in history but its content reverted"
N=$(cand topic-noop n noop.html); NB="release/auto/topic-noop-${N:0:7}"
git checkout -q main; git pull -q origin main 2>/dev/null
git fetch -q origin "$N"; git merge -q --ff-only "$N"
git revert --no-edit "$N" >/dev/null; git push -q origin HEAD:main 2>/dev/null
run --refresh "$NB" > "$T/o-noop" 2>&1
ok "zero-diff refreshed ancestor creates no replacement gate/approval" '[ "$(count "topic-noop-*")" = 1 ] && grep -q "refreshed tree exactly equals main" "$T/o-noop"'

echo "6 · GitHub's new installation token format (~520 characters, ghs_<app>_<JWT>)"
LONG="ghs_123456_$(head -c 380 /dev/urandom | base64 | tr -d '\n=+/' | head -c 170).$(head -c 380 /dev/urandom | base64 | tr -d '\n=+/' | head -c 250).$(head -c 120 /dev/urandom | base64 | tr -d '\n=+/' | head -c 86)"
N=$(cand topic-tok t t.html)
o=$(GITHUB_ACTIONS=true GITHUB_REPOSITORY=o/r RELEASE_PUSH_TOKEN="$LONG" RELEASE_PUSH_REMOTE="$T/origin.git" bash "$HERE/push-release-branch.sh" "$N" "release/auto/topic-tok-long-${N:0:7}" 2>&1); rc=$?
ok "long token: a ${#LONG}-character token is accepted for the push" '[ $rc = 0 ] && [ "$(count "topic-tok-long-*")" = 1 ] && [ ${#LONG} -ge 500 ]'
ok "long token: never printed" '! printf "%s" "$o" | grep -qF "$LONG"'
o=$(GITHUB_ACTIONS=true GITHUB_REPOSITORY=o/r RELEASE_PUSH_TOKEN="$LONG" RELEASE_PUSH_REMOTE="$T/no-such-remote-$LONG" bash "$HERE/push-release-branch.sh" "$N" "release/auto/topic-tok-x-${N:0:7}" 2>&1)
ok "long token: still never printed when the push fails" '! printf "%s" "$o" | grep -qF "${LONG:20:200}"'

echo "PROVE RELEASE FRESHNESS v2 · $((pass+fail)) checks, $pass passed, $fail failed"; [ $fail = 0 ]
