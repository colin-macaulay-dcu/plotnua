#!/usr/bin/env bash
# Proof of the checked release route (automation v1, revised 1 Nov 2026: no bypass of main's rules; revised 10 Nov 2026,
# Stage 1: release branches are PUSHED with the release App token so the gate starts on the push; nothing is dispatched).
# A throw-away local "origin" stands in for GitHub. A pre-receive hook plays the role of the main ruleset's required
# status check: main may only move to a commit recorded in checks-passed (what the Image rights gate does on GitHub),
# never by force. A post-receive hook records every release/* push (the push event that starts the gate) and, for an
# automatic rollback branch, records its gate as passed. gate() marks an ordinary release's gate as passed.
# Never touches GitHub, Pages or production.        bash atlas-tools/release/prove-release-promote.sh
set -uo pipefail
P="$(cd "$(dirname "$0")" && pwd)/promote.sh"
T=$(mktemp -d); cd "$T"; fails=0
ok() { if eval "$2"; then echo "  PASS  $1"; else echo "  FAIL  $1"; fails=$((fails+1)); fi; }
git init -q --bare origin.git; touch "$T/checks-passed"
cat > origin.git/hooks/pre-receive <<EOS
#!/bin/bash
while read old new ref; do
  [ "\$ref" = refs/heads/main ] || continue
  grep -qx "\$new" "$T/checks-passed" || { echo "ruleset: required check 'gate' has not passed on \${new:0:7}"; exit 1; }
  [ "\$old" = 0000000000000000000000000000000000000000 ] || git merge-base --is-ancestor "\$old" "\$new" || { echo "ruleset: non-fast-forward"; exit 1; }
done
EOS
chmod +x origin.git/hooks/pre-receive
# Stage 2: GitHub's rulesets judge each ref of a push on its own. The per-ref "update" hook plays that: it can refuse the
# prod/ tag (tag ruleset) or main ("Restrict updates") alone, so only an --atomic push keeps main and its tag together.
cat > origin.git/hooks/update <<EOS
#!/bin/bash
case "\$1" in refs/tags/prod/*) [ ! -e "$T/reject-tags" ] || { echo "ruleset: cannot create \$1"; exit 1; };; esac
[ "\$1" != refs/heads/main ] || [ ! -e "$T/reject-main" ] || { echo "ruleset: cannot update this protected ref"; exit 1; }
exit 0
EOS
chmod +x origin.git/hooks/update
cat > origin.git/hooks/post-receive <<EOS
#!/bin/bash
while read old new ref; do
  case "\$ref" in refs/heads/release/*) echo "\$new \${ref#refs/heads/}" >> "$T/push-events";; esac
  case "\$ref" in refs/heads/release/auto/rollback-*) echo "\$new" >> "$T/checks-passed";; esac
done
EOS
chmod +x origin.git/hooks/post-receive
git clone -q origin.git w 2>/dev/null; cd w; git config user.name t; git config user.email t@t; git checkout -q -b main
echo v1 > index.html; git add -A; git commit -qm base; git rev-parse HEAD >> "$T/checks-passed"; git push -q origin main
export PAGES_CMD=true GITHUB_STEP_SUMMARY=/dev/null
# The proof plays a caller outside GitHub Actions (plain pushes to the throw-away origin), even when it runs inside the
# gate in Actions; the App-token cases in section 5 set GITHUB_ACTIONS / RELEASE_PUSH_TOKEN explicitly.
unset GITHUB_ACTIONS RELEASE_PUSH_TOKEN RELEASE_PUSH_REMOTE
gate() { git -C "$T/w" fetch -q origin "$1" && git -C "$T/w" rev-parse "origin/$1" >> "$T/checks-passed"; }   # the gate passes
rel() { git checkout -q -B "release/auto/$1" origin/main; echo "$2" > index.html; git commit -qam "$1"; git push -q -f origin "release/auto/$1"; git rev-parse HEAD; }
main() { git ls-remote origin refs/heads/main | cut -f1; }
# 0 the ruleset itself
git checkout -q -B direct origin/main; echo unchecked > index.html; git commit -qam unchecked; U=$(git rev-parse HEAD)
git push -q origin "$U:refs/heads/main" 2>/dev/null; ok "a direct push of an unchecked commit to main is refused" '[ "$(main)" != "$U" ]'
# 1 success
S=$(rel one v2); gate release/auto/one; HEALTH_CMD=true bash "$P" "$S" release/auto/one >/dev/null 2>&1; rc=$?
ok "a release whose gate passed fast-forwards main" '[ $rc = 0 ] && [ "$(main)" = "$S" ]'
ok "it is tagged prod/..." 'git ls-remote --tags origin | grep -q "prod/.*-${S:0:7}"'
# 1b unchecked release
S=$(rel unchecked v2b); HEALTH_CMD=true bash "$P" "$S" release/auto/unchecked >/dev/null 2>&1; rc=$?
ok "promote cannot move main to a commit whose gate has not passed (no bypass)" '[ $rc != 0 ] && [ "$(main)" != "$S" ]'
# 2 live check fails -> revert released through the same checked route
git fetch -q origin; B=$(main); S=$(rel two BROKEN); gate release/auto/two
printf '#!/bin/bash\n[ "$1" != "%s" ]\n' "$S" > "$T/h2"; chmod +x "$T/h2"
HEALTH_CMD="$T/h2" bash "$P" "$S" release/auto/two >/dev/null 2>&1; rc=$?
ok "a failed live check exits 2 (alert) and leaves the bad release live only until the revert is released" '[ $rc = 2 ] && [ "$(main)" = "$S" ]'
git fetch -q origin; RB="release/auto/rollback-two"; R=$(git rev-parse "origin/$RB" 2>/dev/null || echo none)
ok "the revert is a new commit on its own release branch (rollback-<topic>), with content identical to before" '[ "$R" != none ] && [ -z "$(git diff "$B" "$R")" ] && git merge-base --is-ancestor "$S" "$R"'
ok "the revert was PUSHED to its branch (its gate starts on that push; nothing is dispatched)" 'grep -qx "$R $RB" "$T/push-events"'
HEALTH_CMD=true bash "$P" "$R" "$RB" >/dev/null 2>&1; rc=$?
ok "the revert is then released like any other commit: main back to the previous content" '[ $rc = 0 ] && [ "$(main)" = "$R" ] && [ -z "$(git diff "$B" "$(main)")" ]'
# 2a a stalled check must time out inside the promoter, not cancel the protected job or bypass its rollback.
git fetch -q origin; B=$(main); S=$(rel hung HANG); gate release/auto/hung
printf '#!/bin/bash\n[ "$1" = "%s" ] || exit 1\nsleep 30\n' "$S" > "$T/hang"; chmod +x "$T/hang"
START=$(date +%s); O=$(mktemp)
HEALTH_MAX_SECONDS=1 HEALTH_CMD="$T/hang" PROMOTE_OUT="$O" bash "$P" "$S" release/auto/hung > "$T/hangout" 2>&1; rc=$?
git fetch -q origin; RB=release/auto/rollback-hung; R=$(git rev-parse "origin/$RB" 2>/dev/null || echo none)
ok "health timeout: hard deadline returns through normal rollback, not job cancellation" '[ $rc = 2 ] && [ $(($(date +%s) - START)) -lt 12 ] && grep -q "HEALTH TIMED OUT" "$T/hangout" && grep -q "live check FAILED" "$T/hangout" && grep -qx "rollback_sha=$R" "$O" && [ "$R" != none ] && [ -z "$(git diff "$B" "$R")" ]'
HEALTH_MAX_SECONDS=1 HEALTH_CMD=true bash "$P" "$R" "$RB" > /dev/null 2>&1; rc=$?
ok "health timeout: gated rollback restores exact prior content" '[ $rc = 0 ] && [ "$(main)" = "$R" ] && [ -z "$(git diff "$B" "$(main)")" ]'
git fetch -q origin; B=$(main); S=$(rel spent EXPIRED); gate release/auto/spent
RELEASE_TOKEN_T0=$(($(date +%s) - 3200)) HEALTH_CMD=true bash "$P" "$S" release/auto/spent > "$T/spentout" 2>&1; rc=$?
ok "health budget: aged App token is refused before main or its tag can move" '[ $rc = 1 ] && [ "$(main)" = "$B" ] && grep -q "no verification time remains" "$T/spentout" && ! git ls-remote --tags origin | grep -q "prod/.*-${S:0:7}"'
# 2b a failing rollback release does not loop
git fetch -q origin; S=$(rel three BROKEN2); gate release/auto/three
printf '#!/bin/bash\nexit 1\n' > "$T/hx"; chmod +x "$T/hx"
HEALTH_CMD="$T/hx" bash "$P" "$S" release/auto/three >/dev/null 2>&1
git fetch -q origin; RB="release/auto/rollback-three"; R=$(git rev-parse "origin/$RB")
HEALTH_CMD="$T/hx" bash "$P" "$R" "$RB" >/dev/null 2>&1; rc=$?
ok "a rollback that also fails its live check stops (alert, no revert of the revert)" '[ $rc = 2 ] && ! git ls-remote origin | grep -q "rollback-rollback-"'
# 3 refusals
git fetch -q origin; M=$(main)
git checkout -q -B release/auto/old "$B"; echo old > index.html; git commit -qam old; git push -q -f origin release/auto/old; S=$(git rev-parse HEAD); gate release/auto/old
HEALTH_CMD=true bash "$P" "$S" release/auto/old >/dev/null 2>&1; rc=$?
ok "a release that does not contain the current main is refused" '[ $rc = 1 ] && [ "$(main)" = "$M" ]'
S=$(rel four v4); gate release/auto/four; echo v5 > index.html; git commit -qam later; git push -q origin release/auto/four
HEALTH_CMD=true bash "$P" "$S" release/auto/four >/dev/null 2>&1; rc=$?
ok "a branch that moved after its checks is refused" '[ $rc = 1 ] && [ "$(main)" = "$M" ]'
HEALTH_CMD=true bash "$P" "$S" feature/x >/dev/null 2>&1; rc=$?
ok "only release/auto/* branches can be promoted" '[ $rc = 1 ]'
ok "promote.sh never forces a push" '! grep -qE "push[^#]*(-f|--force)" "$P"'
# 4 promote-after-gate.sh (fix 5 Nov 2026): releases started inside a workflow, and automatic rollbacks, reach main
# The exact-commit assertion below protects slash-containing automatic release branches from silent gate lookup misses.
PA="$(dirname "$P")/promote-after-gate.sh"
ok "after-gate: GitHub fetches recent gate runs without unreliable branch/commit filters, then exact-matches the SHA locally" \
  '! grep -Fq -- '\''--commit "$2"'\'' "$PA" && ! grep -Fq -- '\''--branch "$1"'\'' "$PA" && grep -Fq -- '\''-w image-rights-gate.yml -L 30'\'' "$PA" && grep -Fq '\''select(.headSha'\'' "$PA"'
printf '#!/bin/bash\nif grep -qx "$2" "%s/checks-passed"; then printf "completed\\tsuccess\\n"; elif grep -qx "$2" "%s/gate-failed" 2>/dev/null; then printf "completed\\tfailure\\n"; else printf "in_progress\\t\\n"; fi\n' "$T" "$T" > "$T/gstatus"; chmod +x "$T/gstatus"
export GATE_STATUS_CMD="$T/gstatus" GATE_POLL=0 GATE_TRIES=3
git fetch -q origin; git checkout -q -B tmp origin/main
S=$(rel five v5x); gate release/auto/five; HEALTH_CMD=true bash "$PA" "$S" release/auto/five >/dev/null 2>&1; rc=$?
ok "after-gate: a release whose gate passed on its exact commit reaches main" '[ $rc = 0 ] && [ "$(main)" = "$S" ]'
git fetch -q origin; M=$(main); S=$(rel six v6x); echo "$S" > "$T/gate-failed"
HEALTH_CMD=true bash "$PA" "$S" release/auto/six >/dev/null 2>&1; rc=$?
ok "after-gate: a failed gate releases nothing" '[ $rc = 1 ] && [ "$(main)" = "$M" ]'
S=$(rel seven v7x); HEALTH_CMD=true bash "$PA" "$S" release/auto/seven >/dev/null 2>&1; rc=$?
ok "after-gate: a gate that never finishes releases nothing" '[ $rc = 1 ] && [ "$(main)" = "$M" ]'
HEALTH_CMD=true bash "$PA" "$S" feature/y >/dev/null 2>&1; rc=$?
ok "after-gate: only release/auto/* branches" '[ $rc = 1 ] && [ "$(main)" = "$M" ]'
git fetch -q origin; B=$(main); S=$(rel eight BROKEN8); gate release/auto/eight
printf '#!/bin/bash\n[ "$1" != "%s" ]\n' "$S" > "$T/h8"; chmod +x "$T/h8"
O=$(mktemp); HEALTH_CMD="$T/h8" GITHUB_OUTPUT="$O" bash "$PA" "$S" release/auto/eight >/dev/null 2>&1; rc=$?
git fetch -q origin; RB="release/auto/rollback-eight"; R=$(git rev-parse "origin/$RB" 2>/dev/null || echo none)
ok "after-gate: a failed live check is rolled back AUTOMATICALLY to production (main = revert, content as before)" '[ $rc = 2 ] && [ "$(main)" = "$R" ] && [ -z "$(git diff "$B" "$(main)")" ]'
ok "after-gate: the rollback reached main only after its own push-started gate passed on its exact commit" 'grep -qx "$R" "$T/checks-passed" && grep -qx "$R $RB" "$T/push-events"'
ok "after-gate: the rollback is reported (rollback_branch / rollback_sha)" 'grep -qx "rollback_sha=$R" "$O" && grep -qx "rollback_branch=$RB" "$O"'
git fetch -q origin; S=$(rel nine BROKEN9); gate release/auto/nine
HEALTH_CMD="$T/hx" bash "$PA" "$S" release/auto/nine >/dev/null 2>&1; rc=$?
git fetch -q origin; R=$(git rev-parse "origin/release/auto/rollback-nine")
ok "after-gate: a rollback that also fails its live check stops (no revert of the revert)" '[ $rc = 2 ] && ! git ls-remote origin | grep -q "rollback-rollback-"'
git fetch -q origin; M=$(main); git checkout -q -B release/auto/rollback-fake "$M"; echo x > index.html; git commit -qam fake; F=$(git rev-parse HEAD)
echo "$F" >> "$T/gate-failed"; sed -i "/^$F\$/d" "$T/checks-passed" 2>/dev/null; git push -q -f origin release/auto/rollback-fake; sed -i "/^$F\$/d" "$T/checks-passed"
HEALTH_CMD=true bash "$PA" "$F" release/auto/rollback-fake >/dev/null 2>&1; rc=$?
ok "after-gate: a rollback branch whose gate has not passed is never promoted" '[ $rc = 1 ] && [ "$(main)" = "$M" ]'
ok "promote-after-gate.sh never forces a push" '! grep -qE "push[^#]*(-f|--force)" "$PA"'
# 5 Stage 1 (10 Nov 2026): App-token push of release branches, no dispatch, founder rollback for workflow changes
PB="$(dirname "$P")/push-release-branch.sh"; RR="$(dirname "$P")/request-release.sh"
git fetch -q origin; git checkout -q -B tmp5 origin/main; echo v10 > index.html; git commit -qam ten; C=$(git rev-parse HEAD)
o=$(GITHUB_ACTIONS=true RELEASE_PUSH_TOKEN= bash "$PB" "$C" release/auto/ten 2>&1); rc=$?
ok "push-release-branch: in GitHub Actions WITHOUT the App token it refuses and pushes nothing" '[ $rc = 1 ] && ! git ls-remote origin | grep -q "release/auto/ten"'
o=$(GITHUB_ACTIONS=true RELEASE_PUSH_TOKEN=ghs_SECRETTOKEN123 RELEASE_PUSH_REMOTE="$T/origin.git" bash "$PB" "$C" release/auto/ten 2>&1); rc=$?
ok "push-release-branch: with the App token it pushes the exact commit (the gate starts on that push)" '[ $rc = 0 ] && [ "$(git ls-remote origin refs/heads/release/auto/ten | cut -f1)" = "$C" ] && grep -qx "$C release/auto/ten" "$T/push-events"'
ok "push-release-branch: the token never appears in its output" '! printf "%s" "$o" | grep -q SECRETTOKEN'
o=$(bash "$PB" "$C" main 2>&1); rc=$?
ok "push-release-branch: refuses anything that is not a release/ branch (never main)" '[ $rc = 1 ] && [ "$(main)" != "$C" ]'
ok "push-release-branch never forces a push" '! grep -qE "push[^#]*(-f|--force)" "$PB"'
ok "no release tool dispatches the gate any more (gh workflow run)" '! grep -l "gh workflow run" $(ls "$(dirname "$P")"/*.sh | grep -v /prove-)'
o=$(GITHUB_ACTIONS=true RELEASE_PUSH_TOKEN= GITHUB_REPOSITORY=x/y bash "$RR" eleven --no-wait 2>&1); rc=$?
ok "request-release: in Actions without the App token nothing is requested or pushed" '[ $rc = 1 ] && ! git ls-remote origin | grep -q "release/auto/eleven"'
# a release that changed a workflow file fails its live check: no automatic revert, founder rollback reported
git fetch -q origin; B=$(main); git checkout -q -B release/auto/wf origin/main; mkdir -p .github/workflows; echo "name: x" > .github/workflows/x.yml; git add -A; git commit -qm wf; git push -q -f origin release/auto/wf; S=$(git rev-parse HEAD); gate release/auto/wf
O=$(mktemp); HEALTH_CMD="$T/hx" PROMOTE_OUT="$O" bash "$P" "$S" release/auto/wf > "$T/wfout" 2>&1; rc=$?
ok "a workflow-changing release that fails its live check is NOT reverted automatically (App has no Workflows permission)" '[ $rc = 2 ] && ! git ls-remote origin | grep -q "rollback-wf"'
ok "... and FOUNDER ROLLBACK REQUIRED is reported (output and step output)" 'grep -q "FOUNDER ROLLBACK REQUIRED" "$T/wfout" && grep -qx "founder_rollback_required=$S" "$O"'
# 6 Stage 2 (21 Nov 2026): main and its prod/ tag are pushed as the PlotNua Release App, in ONE atomic push
tags() { git ls-remote --tags origin "prod/*-$1" | wc -l | tr -d ' '; }
ACT=(env GITHUB_ACTIONS=true GITHUB_REPOSITORY=x/y RELEASE_PUSH_REMOTE="$T/origin.git" RELEASE_PUSH_TOKEN=ghs_SECRETTOKEN123)
git fetch -q origin; git checkout -q -B tmp6 origin/main; M=$(main); S=$(rel s2a v20); gate release/auto/s2a
o=$(GITHUB_ACTIONS=true RELEASE_PUSH_TOKEN= HEALTH_CMD=true bash "$P" "$S" release/auto/s2a 2>&1); rc=$?
ok "stage 2: in GitHub Actions WITHOUT the App token promote.sh refuses and changes nothing (no main, no tag)" '[ $rc = 1 ] && [ "$(main)" = "$M" ] && [ "$(tags "${S:0:7}")" = 0 ] && printf "%s" "$o" | grep -q "no RELEASE_PUSH_TOKEN"'
o=$("${ACT[@]}" HEALTH_CMD=true bash "$P" "$S" release/auto/s2a 2>&1); rc=$?
ok "stage 2: with the App token the release reaches main AND its prod/ tag (one push)" '[ $rc = 0 ] && [ "$(main)" = "$S" ] && [ "$(tags "${S:0:7}")" = 1 ]'
ok "stage 2: the App token never appears in promote.sh output (success)" '! printf "%s" "$o" | grep -q SECRETTOKEN'
git fetch -q origin; M=$(main); S=$(rel s2b v21); gate release/auto/s2b; touch "$T/reject-tags"
o=$("${ACT[@]}" HEALTH_CMD=true bash "$P" "$S" release/auto/s2b 2>&1); rc=$?; rm -f "$T/reject-tags"
ok "stage 2: if the prod/ tag is refused, main does NOT move either (atomic): refused, nothing released" '[ $rc = 1 ] && [ "$(main)" = "$M" ] && [ "$(tags "${S:0:7}")" = 0 ] && printf "%s" "$o" | grep -q "nothing was released"'
touch "$T/reject-main"; o=$("${ACT[@]}" HEALTH_CMD=true bash "$P" "$S" release/auto/s2b 2>&1); rc=$?; rm -f "$T/reject-main"
ok "stage 2: if main is refused, no prod/ tag is created either (atomic)" '[ $rc = 1 ] && [ "$(main)" = "$M" ] && [ "$(tags "${S:0:7}")" = 0 ]'
o=$(env GITHUB_ACTIONS=true GITHUB_REPOSITORY=x/y RELEASE_PUSH_REMOTE="$T/no-such-remote-ghs_SECRETTOKEN123" RELEASE_PUSH_TOKEN=ghs_SECRETTOKEN123 HEALTH_CMD=true bash "$P" "$S" release/auto/s2b 2>&1); rc=$?
ok "stage 2: a rejected push (bad remote or token) is a refusal, main unchanged" '[ $rc = 1 ] && [ "$(main)" = "$M" ]'
ok "stage 2: ... and the token is redacted even from git's own error output" '! printf "%s" "$o" | grep -q SECRETTOKEN && printf "%s" "$o" | grep -qF "***"'
# an error reported AFTER GitHub applied the push (e.g. a dropped connection) must never skip the live check
mkdir -p "$T/fakebin"; printf '#!/bin/bash\nfor a in "$@"; do [ "$a" = push ] && { %s "$@"; exit 1; }; done\nexec %s "$@"\n' "$(command -v git)" "$(command -v git)" > "$T/fakebin/git"; chmod +x "$T/fakebin/git"
printf '#!/bin/bash\necho checked "$1" >> "%s/health-ran"\n' "$T" > "$T/hok"; chmod +x "$T/hok"; rm -f "$T/health-ran"
o=$(PATH="$T/fakebin:$PATH" "${ACT[@]}" HEALTH_CMD="$T/hok" bash "$P" "$S" release/auto/s2b 2>&1); rc=$?
ok "stage 2: a push that errors although main moved still gets its live check (never an unverified release)" '[ $rc = 0 ] && [ "$(main)" = "$S" ] && grep -qx "checked $S" "$T/health-ran"'
# ... and if main cannot even be re-read after that error, the outcome is unknown: alert (exit 2), never "nothing released"
git fetch -q origin; M=$(main); S=$(rel s2d v22); gate release/auto/s2d
printf '#!/bin/bash\nfor a in "$@"; do [ "$a" = push ] && { %s "$@"; touch "%s/pushed"; exit 1; }; [ "$a" = fetch ] && [ -e "%s/pushed" ] && exit 1; done\nexec %s "$@"\n' "$(command -v git)" "$T" "$T" "$(command -v git)" > "$T/fakebin/git"; rm -f "$T/pushed" "$T/health-ran"
o=$(PATH="$T/fakebin:$PATH" "${ACT[@]}" HEALTH_CMD="$T/hok" bash "$P" "$S" release/auto/s2d 2>&1); rc=$?; rm -f "$T/pushed"
ok "stage 2: a push error with main unreadable afterwards is reported for the founder (exit 2), never as \"nothing released\"" '[ $rc = 2 ] && printf "%s" "$o" | grep -q "FOUNDER ATTENTION" && ! printf "%s" "$o" | grep -q "nothing was released"'
# the automatic rollback in Actions mode: revert pushed and released as the App, with its own gate, main restored
git fetch -q origin; B=$(main); S=$(rel s2c BROKEN20); gate release/auto/s2c
printf '#!/bin/bash\n[ "$1" != "%s" ]\n' "$S" > "$T/h20"; chmod +x "$T/h20"
O=$(mktemp); o=$("${ACT[@]}" HEALTH_CMD="$T/h20" GITHUB_OUTPUT="$O" bash "$PA" "$S" release/auto/s2c 2>&1); rc=$?
git fetch -q origin; R=$(git rev-parse origin/release/auto/rollback-s2c 2>/dev/null || echo none)
ok "stage 2: automatic rollback in Actions: revert released as the App, main back to the previous content, both tagged" '[ $rc = 2 ] && [ "$(main)" = "$R" ] && [ -z "$(git diff "$B" "$(main)")" ] && [ "$(tags "${S:0:7}")" = 1 ] && [ "$(tags "${R:0:7}")" = 1 ]'
ok "stage 2: ... and the token never appears in that output either" '! printf "%s" "$o" | grep -q SECRETTOKEN'
ok "stage 2: promote.sh pushes main only through the atomic App push (no other push of main)" '! grep -vE "^\s*#" "$P" | grep -qE "git[^#]*push[^#]*refs/heads/main" && [ "$(grep -c "push -q --atomic" "$P")" = 2 ] && [ "$(grep -vE "^\s*#" "$P" | grep -cE "(^|[^_])push[^#]*refs/(heads/main|tags)")" = 0 ]'
# 6 targeted Cloudflare purge (regression: "Release to production" run 47706855231, 6 Dec 2026): only after Pages confirms a
# build of the EXACT commit, before the unchanged live check, never deciding the release; the rollback is purged the same way
unset GITHUB_ACTIONS RELEASE_PUSH_TOKEN RELEASE_PUSH_REMOTE
printf '#!/bin/bash\necho "pages_built=${CONFIRM:-$(git ls-remote origin refs/heads/main | cut -f1)}" >> "$PAGES_OUT"; echo pages >> "%s/order"\n' "$T" > "$T/pg"
printf '#!/bin/bash\necho "purge $1 $2" >> "%s/order"; exit ${PURGE_RC:-0}\n' "$T" > "$T/pu"
printf '#!/bin/bash\necho "health $1" >> "%s/order"; [ "$1" != "${BAD:-none}" ]\n' "$T" > "$T/hp"; chmod +x "$T/pg" "$T/pu" "$T/hp"
P6() { : > "$T/order"; : > "$T/sum6"; GITHUB_STEP_SUMMARY="$T/sum6" PAGES_CMD="$T/pg" PURGE_CMD="$T/pu" HEALTH_CMD="$T/hp" "$@"; }
git fetch -q origin; B=$(main); S=$(rel p6a v6a); gate release/auto/p6a
P6 bash "$P" "$S" release/auto/p6a >/dev/null 2>&1; rc=$?
ok "purge: released, and the order is Pages confirmed -> purge (main before, release) -> live check" '[ $rc = 0 ] && [ "$(main)" = "$S" ] && [ "$(cat "$T/order")" = "$(printf "pages\npurge %s %s\nhealth %s" "$B" "$S" "$S")" ]'
git fetch -q origin; B=$(main); S=$(rel p6b v6b); gate release/auto/p6b
: > "$T/order"; : > "$T/sum6"; GITHUB_STEP_SUMMARY="$T/sum6" PAGES_CMD=true PURGE_CMD="$T/pu" HEALTH_CMD="$T/hp" bash "$P" "$S" release/auto/p6b >/dev/null 2>&1; rc=$?
ok "purge: not attempted when Pages did not confirm the build; the live check still runs and decides" '[ $rc = 0 ] && [ "$(cat "$T/order")" = "health $S" ] && grep -q "purge not attempted" "$T/sum6"'
git fetch -q origin; B=$(main); S=$(rel p6c v6c); gate release/auto/p6c
CONFIRM=$B P6 bash "$P" "$S" release/auto/p6c >/dev/null 2>&1; rc=$?
ok "purge: not attempted when Pages confirmed a DIFFERENT commit (only the exact candidate counts)" '[ $rc = 0 ] && [ "$(cat "$T/order")" = "$(printf "pages\nhealth %s" "$S")" ]'
git fetch -q origin; B=$(main); S=$(rel p6d v6d); gate release/auto/p6d
PURGE_RC=3 P6 bash "$P" "$S" release/auto/p6d >/dev/null 2>&1; rc=$?
ok "purge: skipped (no token, exit 3) never blocks: the live check runs and the release stands when it passes" '[ $rc = 0 ] && [ "$(main)" = "$S" ] && grep -q "health $S" "$T/order" && grep -q "did not complete (exit 3)" "$T/sum6"'
git fetch -q origin; B=$(main); S=$(rel p6e BROKEN6); gate release/auto/p6e
PURGE_RC=1 BAD=$S P6 bash "$P" "$S" release/auto/p6e >/dev/null 2>&1; rc=$?
git fetch -q origin; RB="release/auto/rollback-p6e"; R=$(git rev-parse "origin/$RB" 2>/dev/null || echo none)
ok "purge: a FAILED purge leaves the byte-for-byte live check in charge: it fails, and the automatic rollback is created" '[ $rc = 2 ] && [ "$(cat "$T/order")" = "$(printf "pages\npurge %s %s\nhealth %s" "$B" "$S" "$S")" ] && [ "$R" != none ] && [ -z "$(git diff "$B" "$R")" ]'
P6 bash "$P" "$R" "$RB" >/dev/null 2>&1; rc=$?
ok "purge: the rollback release purges the same pages (bad release -> revert) before ITS live check, then restores main" '[ $rc = 0 ] && [ "$(main)" = "$R" ] && [ "$(cat "$T/order")" = "$(printf "pages\npurge %s %s\nhealth %s" "$S" "$R" "$R")" ] && [ -z "$(git diff "$B" "$(main)")" ]'
n=$(grep -vE "^\s*#" "$P"); ln() { printf "%s\n" "$n" | grep -nF -- "$1" | cut -d: -f1; }
PU=($(ln '$PURGE_CMD "$BEFORE" "$SHA"')); LW=$(ln '$WORKER_CMD "${WARGS[@]}"'); LP=$(printf "%s\n" "$n" | grep -n '^$PAGES_CMD' | cut -d: -f1); LH=$(ln 'python3 "$HERE/run-bounded-health.py" $HEALTH_CMD "$SHA"')
ok "purge: promote.sh purges only after the host confirmed the commit (Worker wait, or Pages build) and before the live check (static order)" '[ ${#PU[@]} = 2 ] && [ "$LW" -lt "${PU[0]}" ] && [ "${PU[0]}" -lt "$LP" ] && [ "$LP" -lt "${PU[1]}" ] && [ "${PU[1]}" -lt "$LH" ]'
mkdir -p "$T/fakecurl"; printf '#!/bin/bash\ncase "$*" in *"-X POST"*) exit 0;; esac\nprintf "{\\"status\\":\\"built\\",\\"commit\\":\\"%%s\\"}" "$(git ls-remote origin refs/heads/main | cut -f1)"\n' > "$T/fakecurl/curl"; chmod +x "$T/fakecurl/curl"
: > "$T/pout"; o=$(PATH="$T/fakecurl:$PATH" PAGES_OUT="$T/pout" GITHUB_REPOSITORY=x/y GH_TOKEN=dummy bash "$(dirname "$P")/pages-build.sh" 2>&1); rc=$?
ok "pages-build.sh records the confirmation for the exact commit main points at (pages_built=<40-char sha>)" '[ $rc = 0 ] && [ "$(cat "$T/pout")" = "pages_built=$(main)" ]'
# 7 plotnua.ie served by the plotnua-site Worker (flags.json "plotnua_host": "worker"; regression: runs 47706855231 and
# 47714163602, 6 Dec 2026, where the live check compared the release with a Worker still serving the old files). The
# Worker wait (WORKER_CMD) replaces the Pages build: purge and the byte-for-byte check only once the Worker serves the
# exact commit; pending, rejected, failed and superseded deploys are reported as NOT LIVE, never as content failures.
printf '#!/bin/bash\nif [ "${2:-}" = --reconcile ]; then echo "reconcile $1" >> "%s/order"; exit ${RECONCILE_RC:-4}; fi\necho "worker $* w=${WORKER_WAIT_MINUTES:-}" >> "%s/order"\n[ -z "${MOVE_MAIN:-}" ] || { rm -rf "%s/mv"; git clone -q -b main "%s/origin.git" "%s/mv" 2>/dev/null; cd "%s/mv" && git -c user.name=t -c user.email=t@t commit -q --allow-empty -m moved && git rev-parse HEAD >> "%s/checks-passed" && git push -q origin HEAD:main; }\nexit ${WRC:-0}\n' "$T" "$T" "$T" "$T" "$T" "$T" "$T" > "$T/wk"; chmod +x "$T/wk"
P7() { : > "$T/order"; : > "$T/sum7"; GITHUB_STEP_SUMMARY="$T/sum7" PAGES_CMD="$T/pg" PURGE_CMD="$T/pu" HEALTH_CMD="$T/hp" WORKER_CMD="$T/wk" "$@"; }
git fetch -q origin; git checkout -q -B tmp7 origin/main; mkdir -p atlas-tools/release
echo '{"plotnua_host": "pages"}' > atlas-tools/release/flags.json; git add -A; git commit -qm pages-host; git checkout -q -B release/auto/w7p; git push -q -f origin release/auto/w7p; S=$(git rev-parse HEAD); gate release/auto/w7p
B=$(main); P7 bash "$P" "$S" release/auto/w7p >/dev/null 2>&1; rc=$?
ok "worker: with plotnua_host \"pages\" the GitHub Pages path is unchanged (Pages -> purge -> live check; no Worker wait)" '[ $rc = 0 ] && [ "$(cat "$T/order")" = "$(printf "pages\npurge %s %s\nhealth %s" "$B" "$S" "$S")" ]'
git fetch -q origin; git checkout -q -B release/auto/w7h origin/main; echo '{"plotnua_host": "worker"}' > atlas-tools/release/flags.json; git commit -qam worker-host; git push -q -f origin release/auto/w7h; S=$(git rev-parse HEAD); gate release/auto/w7h
B=$(main); P7 bash "$P" "$S" release/auto/w7h >/dev/null 2>&1; rc=$?
ok "worker: successful deployment: Worker confirms the exact commit -> purge -> live check, and no Pages build is awaited" '[ $rc = 0 ] && [ "$(main)" = "$S" ] && [ "$(cat "$T/order")" = "$(printf "worker %s w=30\npurge %s %s\nhealth %s" "$S" "$B" "$S" "$S")" ]'
for c in "3 pending" "4 rejected" "5 failed"; do set -- $c; K=$2
  git fetch -q origin; B=$(main); S=$(rel "w7$2" "v7$2"); gate "release/auto/w7$2"
  O=$(mktemp); WRC=$1 PROMOTE_OUT="$O" P7 bash "$P" "$S" "release/auto/w7$2" > "$T/out7" 2>&1; rc=$?
  git fetch -q origin; R=$(git rev-parse "origin/release/auto/rollback-w7$2" 2>/dev/null || echo none)
  ok "worker: $2 deploy: no purge and NO live check, reported as not live (not a content failure), worker_not_live=$2" '[ $rc = 2 ] && [ "$(cat "$T/order")" = "worker $S w=30" ] && grep -q "not a live-content failure" "$T/sum7" && grep -q "NOT LIVE on the Worker: $K" "$T/out7" && ! grep -q "live check FAILED" "$T/out7" && grep -qx "worker_not_live=$K" "$O"'
  if [ "$1" = 3 ]; then
    ok "worker: pending approval releases queue without synthesizing a rollback" '! git ls-remote origin | grep -q "rollback-w7pending" && [ "$(main)" = "$S" ]'
  else
    ok "worker: genuine $2 deploy still creates exact-content rollback candidate" '[ "$R" != none ] && [ -z "$(git diff "$B" "$R")" ]'
  fi
done
git fetch -q origin; M0=$(main); S=$(rel w7s v7s); gate release/auto/w7s
WRC=6 MOVE_MAIN=1 P7 bash "$P" "$S" release/auto/w7s >/dev/null 2>&1; rc=$?
git fetch -q origin
ok "worker: stale commit (main moved on, the Worker superseded it): reported, NOT reverted, no live check" '[ $rc = 2 ] && [ "$(main)" != "$S" ] && ! git ls-remote origin | grep -q "rollback-w7s" && grep -q "superseded" "$T/sum7" && grep -q "no rollback" "$T/sum7" && ! grep -q "^health" "$T/order"'
git fetch -q origin; B=$(main); S=$(rel w7r BROKEN7); gate release/auto/w7r
BAD=$S P7 bash "$P" "$S" release/auto/w7r >/dev/null 2>&1; rc=$?
git fetch -q origin; RB=release/auto/rollback-w7r; R=$(git rev-parse "origin/$RB" 2>/dev/null || echo none)
ok "worker: Worker deployed but the byte-for-byte check failed -> live check FAILED -> automatic revert created" '[ $rc = 2 ] && [ "$R" != none ] && [ -z "$(git diff "$B" "$R")" ] && grep -q "^health $S" "$T/order"'
WRC=10 P7 bash "$P" "$R" "$RB" >/dev/null 2>&1; rc=$?
ok "worker: rollback: the Worker wait is told the failed release (--rollback-of); not needed -> purge -> live check of the revert" '[ $rc = 0 ] && [ "$(main)" = "$R" ] && [ "$(cat "$T/order")" = "$(printf "reconcile %s\nworker %s --rollback-of %s w=30\npurge %s %s\nhealth %s" "$S" "$R" "$S" "$S" "$R" "$R")" ]'
git fetch -q origin; S=$(rel w7q BROKEN7q); gate release/auto/w7q
BAD=$S P7 bash "$P" "$S" release/auto/w7q >/dev/null 2>&1
git fetch -q origin; RB=release/auto/rollback-w7q; R=$(git rev-parse "origin/$RB")
WRC=3 P7 bash "$P" "$R" "$RB" > "$T/out7" 2>&1; rc=$?
ok "worker: rollback whose Worker deploy still awaits approval: FOUNDER ATTENTION, no live check, no revert of the revert" '[ $rc = 2 ] && grep -q "FOUNDER ATTENTION" "$T/sum7" && ! grep -q "^health" "$T/order" && ! git ls-remote origin | grep -q "rollback-rollback-"'
git fetch -q origin; S=$(rel w7t v7t); gate release/auto/w7t
RELEASE_TOKEN_T0=$(( $(date +%s) - 3000 )) P7 bash "$P" "$S" release/auto/w7t >/dev/null 2>&1
ok "worker: the wait ends in time for the App token (minted 50 min ago -> at most 5 more minutes)" 'grep -q "^worker $S w=5$" "$T/order"'
git fetch -q origin; S=$(rel w7u v7u); gate release/auto/w7u
RELEASE_TOKEN_T0=$(date +%s) WORKER_WAIT_MINUTES=20 P7 bash "$P" "$S" release/auto/w7u >/dev/null 2>&1
ok "worker: a fresh token keeps the configured window (WORKER_WAIT_MINUTES)" 'grep -q "^worker $S w=20$" "$T/order"'
# Regression 30 Dec: a late success should never be reverted after its rollback gate.
git fetch -q origin; B=$(main); S=$(rel late BROKEN-LATE); gate release/auto/late
BAD=$S P7 bash "$P" "$S" release/auto/late > "$T/late-initial" 2>&1; rc=$?
ok "late original genuinely fails initial content check and creates rollback" '[ $rc = 2 ] && grep -q "live check FAILED" "$T/late-initial"'
[ $rc = 2 ] || cat "$T/late-initial"
git fetch -q origin; RB=release/auto/rollback-late; R=$(git rev-parse "origin/$RB")
O=$(mktemp); RECONCILE_RC=0 PROMOTE_OUT="$O" P7 bash "$P" "$R" "$RB" > "$T/lateout" 2>&1; rc=$?
ok "late success after rollback gate: actual exact Worker + full health pass, no revert or tag" '[ $rc = 0 ] && [ "$(main)" = "$S" ] && grep -q "LATE SUCCESS" "$T/lateout" && grep -qx "rollback_skipped_late_success=$S" "$O" && ! git ls-remote --tags origin | grep -q "prod/.*-${R:0:7}" && [ "$(cat "$T/order")" = "$(printf "reconcile %s\nhealth %s" "$S" "$S")" ]'
for code in 3 6 7; do
  RECONCILE_RC=$code P7 bash "$P" "$R" "$RB" > "$T/lateout" 2>&1; rc=$?
  ok "rollback held when original result is unresolved/superseded ($code)" '[ $rc = 1 ] && [ "$(main)" = "$S" ] && ! git ls-remote --tags origin | grep -q "prod/.*-${R:0:7}"'
done
RECONCILE_RC=0 BAD=$S WRC=10 P7 bash "$P" "$R" "$RB" > "$T/lateout" 2>&1; rc=$?
ok "late original actual deploy but still fails full health: genuine rollback retained" '[ $rc = 0 ] && [ "$(main)" = "$R" ] && grep -q "conclusive failed live health" "$T/lateout"'
# Exercise the actual gate-wait entrypoint too: its nested late success must not claim a rollback was released.
git fetch -q origin; S=$(rel late-after-gate LATE-GATE); gate release/auto/late-after-gate
printf '#!/bin/bash\nif [ ! -e "%s/late-seen" ]; then touch "%s/late-seen"; exit 1; fi\nexit 0\n' "$T" "$T" > "$T/late-health"; chmod +x "$T/late-health"
O=$(mktemp)
RECONCILE_RC=0 GITHUB_OUTPUT="$O" HEALTH_CMD="$T/late-health" WORKER_CMD="$T/wk" PURGE_CMD="$T/pu" bash "$PA" "$S" release/auto/late-after-gate > "$T/lateout" 2>&1; rc=$?
ok "actual promote-after-gate entrypoint: late-success skips gated revert, leaves original main, no false rollback result" '[ $rc = 0 ] && [ "$(main)" = "$S" ] && grep -q "ROLLBACK SKIPPED" "$T/lateout" && ! grep -q "ROLLBACK RELEASED" "$T/lateout" && ! grep -q "^rollback_sha=" "$O"'
git fetch -q origin; B=$(main); S=$(rel unknown UNKNOWN); gate release/auto/unknown
WRC=7 P7 bash "$P" "$S" release/auto/unknown > "$T/lateout" 2>&1; rc=$?
ok "unknown Worker timeout: original candidate remains main, no automatic rollback" '[ $rc = 2 ] && [ "$(main)" = "$S" ] && ! git ls-remote origin | grep -q "rollback-unknown"'
git fetch -q origin; B=$(main); S=$(rel worker-hang HANGING); gate release/auto/worker-hang
O=$(mktemp)
HEALTH_CMD="$T/hang" # replace the old hang fixture's expected SHA
printf '#!/bin/bash\nsleep 30\n' > "$T/whang"; chmod +x "$T/whang"
HEALTH_MAX_SECONDS=1 HEALTH_CMD="$T/whang" WORKER_CMD="$T/wk" PURGE_CMD="$T/pu" PROMOTE_OUT="$O" bash "$P" "$S" release/auto/worker-hang > "$T/lateout" 2>&1; rc=$?
unset HEALTH_CMD
ok "Worker health deadline: inconclusive, no rollback" '[ $rc = 2 ] && [ "$(main)" = "$S" ] && grep -q "HEALTH TIMED OUT" "$T/lateout" && ! git ls-remote origin | grep -q "rollback-worker-hang"'
git fetch -q origin; git checkout -q -B release/auto/no-op origin/main; git commit -q --allow-empty -m no-op; S=$(git rev-parse HEAD); git push -q origin release/auto/no-op; gate release/auto/no-op
B=$(main); P7 bash "$P" "$S" release/auto/no-op > "$T/lateout" 2>&1; rc=$?
ok "ahead but identical tree: no production ref or tag change" '[ $rc = 0 ] && [ "$(main)" = "$B" ] && ! git ls-remote --tags origin | grep -q "prod/.*-${S:0:7}" && grep -q "tree equals current main" "$T/lateout"'
O=$(mktemp); GITHUB_OUTPUT="$O" bash "$(dirname "$P")/release-preview.sh" "$S" release/auto/no-op > "$T/preview-noop" 2>&1; rc=$?
ok "ahead but identical tree: preview offers no duplicate approval" '[ $rc = 0 ] && grep -qx "release=false" "$O" && ! grep -qx "release=true" "$O" && grep -q "tree equals current main" "$T/preview-noop"'
# Intentional founder rollback, named exactly by the manual template. It
# may revert healthy content, but only with the exact protected approval.
git fetch -q origin; B=$(main); MB="release/auto/rollback-${B:0:7}"
git checkout -q -B "$MB" "$B"; git revert --no-edit "$B" >/dev/null
MS=$(git rev-parse HEAD); git push -q origin "$MB"; gate "$MB"
O=$(mktemp)
ACTOR=colin-macaulay-dcu EVENT=push GITHUB_OUTPUT="$O" bash "$(dirname "$P")/release-preview.sh" "$MS" "$MB" > "$T/manual-preview" 2>&1; rc=$?
ok "manual founder branch is offered for protected approval, never routine" '[ $rc = 0 ] && grep -qx "release=true" "$O" && ! grep -qx "routine=true" "$O" && grep -q "intentional founder manual rollback" "$T/manual-preview"'
ACTOR=not-founder EVENT=push GITHUB_OUTPUT="$O" bash "$(dirname "$P")/release-preview.sh" "$MS" "$MB" >/dev/null 2>&1; rc=$?
ok "manual lookalike branch from another actor is refused in preview" '[ $rc = 1 ]'
cat > "$T/manual-gh" <<'MANUAL_GH'
#!/bin/bash
case "$2" in
  */deployment-branch-policies*) echo '{"total_count":1,"branch_policies":[{"name":"main","type":"branch"}]}' ;;
  */environments/*) echo '{"name":"website-production","can_admins_bypass":false,"protection_rules":[{"type":"required_reviewers","prevent_self_review":false,"reviewers":[{"type":"User","reviewer":{"login":"colin-macaulay-dcu"}}]},{"type":"branch_policy"}],"deployment_branch_policy":{"custom_branch_policies":true,"protected_branches":false}}' ;;
  */approvals) if [ -n "${DENY_MANUAL:-}" ]; then echo '[]'; else echo '[{"state":"approved","user":{"login":"colin-macaulay-dcu"},"environments":[{"name":"website-production"}]}]'; fi ;;
  *) exit 1 ;;
esac
MANUAL_GH
chmod +x "$T/manual-gh"
event_fixture() { printf '{"repository":{"full_name":"colin-macaulay-dcu/plotnua"},"workflow_run":{"workflow_id":367810080,"id":41,"head_sha":"%s","head_branch":"%s","event":"push","status":"completed","conclusion":"success","actor":{"login":"%s"}}}\n' "$1" "$MB" "$2" > "$T/manual-event"; }
manual() { GITHUB_EVENT_NAME=workflow_run GITHUB_EVENT_PATH="$T/manual-event" GITHUB_RUN_ID=123 GH_CMD="$T/manual-gh" PUBLIC_API="/bin/false " RECONCILE_RC=0 P7 bash "$P" "$MS" "$MB" > "$T/manualout" 2>&1; }
event_fixture "$MS" not-founder; manual; rc=$?
ok "manual lookalike branch cannot bypass automatic check: exact push gate actor wrong" '[ $rc = 1 ] && [ "$(main)" = "$B" ]'
event_fixture "$B" colin-macaulay-dcu; manual; rc=$?
ok "manual lookalike branch cannot bypass automatic check: wrong gate SHA" '[ $rc = 1 ] && [ "$(main)" = "$B" ]'
event_fixture "$MS" colin-macaulay-dcu; DENY_MANUAL=1 manual; rc=$?
ok "manual founder branch without exact protected review cannot push" '[ $rc = 1 ] && [ "$(main)" = "$B" ]'
manual; rc=$?
ok "manual founder exact gate and protected review can intentionally revert otherwise healthy content" '[ $rc = 0 ] && [ "$(main)" = "$MS" ] && grep -q "Intentional founder-approved manual rollback" "$T/manualout" && ! grep -q "^reconcile" "$T/order"'
# Once main advances, the original manual rollback cannot be carried.
git fetch -q origin; bash "$(dirname "$P")/carry-promote.sh" "$MS" "$MB" > "$T/manualcarry" 2>&1; rc=$?
ok "stale manual rollback cannot be carried; request again directly on current main" '[ $rc = 1 ] && grep -q "manual rollback no longer directly reverts current main" "$T/manualcarry"'
echo; python3 "$(dirname "$P")/prove-worker-release-wait.py" 2>/dev/null | tail -1; rc=${PIPESTATUS[0]}; ok "Worker release wait proof passes (prove-worker-release-wait.py)" '[ $rc = 0 ]'
echo; python3 "$(dirname "$P")/prove-cf-purge.py" 2>/dev/null | tail -1; rc=${PIPESTATUS[0]}; ok "targeted Cloudflare purge proof passes (prove-cf-purge.py)" '[ $rc = 0 ]'
# founder approval checkpoint (Stage 1, 20 Nov 2026): the preview and the fail-closed approval check, proved separately
echo; bash "$(dirname "$P")/prove-atlas-refresh.sh" 2>/dev/null; rc=$?; ok "routine Atlas refresh exception proof passes (prove-atlas-refresh.sh)" '[ $rc = 0 ]'
echo; bash "$(dirname "$P")/prove-founder-approval.sh" 2>/dev/null; rc=$?; ok "founder approval checkpoint proof passes (prove-founder-approval.sh)" '[ $rc = 0 ]'
echo; python3 "$(dirname "$P")/prove-risk-classify.py" 2>/dev/null; rc=$?; ok "automated release governance classifier proof passes (prove-risk-classify.py)" '[ $rc = 0 ]'
echo; python3 "$(dirname "$P")/prove-governance-workflows.py" 2>/dev/null; rc=$?; ok "governance workflow wiring proof passes (prove-governance-workflows.py)" '[ $rc = 0 ]'
echo; python3 "$(dirname "$P")/studio/prove-cf-token-scope.py" 2>/dev/null; rc=$?; ok "Cloudflare deploy credential scope check proof passes (studio/prove-cf-token-scope.py)" '[ $rc = 0 ]'
echo; echo "RELEASE PROMOTE PROOF · $([ $fails = 0 ] && echo OK || echo FAIL) · $fails failed"; rm -rf "$T"; exit $fails
