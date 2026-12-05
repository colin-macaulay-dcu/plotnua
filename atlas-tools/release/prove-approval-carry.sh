#!/usr/bin/env bash
# PROVE · approval follows the change (1 Dec 2026). Local only: a scratch origin, stub classifier, stub gate.
#   bash atlas-tools/release/prove-approval-carry.sh
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
PASS=0; FAIL=0
ok() { if [ "$1" = 0 ]; then PASS=$((PASS+1)); echo "  PASS  $2"; else FAIL=$((FAIL+1)); echo "  FAIL  $2 ${3:-}"; fi; }
G() { git -c user.name=p -c user.email=p@example.test "$@"; }
git init -q --bare "$T/origin.git"
G clone -q "$T/origin.git" "$T/w" 2>/dev/null; cd "$T/w"
printf 'a\n' > a.txt; printf 'b\n' > b.txt; G add -A; G commit -qm base; G push -q origin HEAD:main
BASE=$(git rev-parse HEAD)
G checkout -q -b cand; printf 'a approved\n' > a.txt; G commit -qam "material change"; SHA=$(git rev-parse HEAD)
G push -q origin "$SHA:refs/heads/release/auto/feat-${SHA:0:7}"
BR="release/auto/feat-${SHA:0:7}"
routine() { G checkout -q --detach origin/main 2>/dev/null || G checkout -q --detach main; printf '%s\n' "$2" > "$1"; G add -A; G commit -qm "routine $1"; G push -q origin HEAD:main; G fetch -q origin; }
G fetch -q origin
export CARRY_CLASSIFY_CMD="$T/classify.sh"
printf '#!/usr/bin/env bash\necho "CLASS: ${CLASS_OUT:-routine}"\n' > "$T/classify.sh"; chmod +x "$T/classify.sh"
export CAND_LIB_DIR="$HERE"; . "$HERE/candidate-lib.sh"

# C1-C3: the rule
routine c.txt c1; MAIN=$(git rev-parse origin/main)
cand_carryable "$SHA" "$MAIN" 2>/dev/null; ok $? "C1 main gained routine work in another file: the approval carries"
CLASS_OUT=material cand_carryable "$SHA" "$MAIN" 2>/dev/null; [ $? != 0 ]; ok $? "C2 main gained material work: renewed approval needed"
G checkout -q -b overlap "$MAIN"; printf 'a other\n' > a.txt; G commit -qam "touch a"; OV=$(git rev-parse HEAD)
cand_carryable "$SHA" "$OV" 2>/dev/null; [ $? != 0 ]; ok $? "C3 main changed a file this release changes: renewed approval needed"

# stubs: push a branch; the gate+promote (fast-forward only, refusing a stale commit, like promote.sh)
cat > "$T/push.sh" <<'EOF'
#!/usr/bin/env bash
git push -q origin "$1:refs/heads/$2" && echo "$2" >> "$PUSHLOG"
EOF
cat > "$T/after.sh" <<'EOF'
#!/usr/bin/env bash
set -e
if [ -f "$MOVE_ONCE" ]; then rm -f "$MOVE_ONCE"; W=$(mktemp -d); git worktree add -q --detach "$W" origin/main; (cd "$W" && printf 'x\n' > d.txt && git -c user.name=p -c user.email=p@example.test add -A && git -c user.name=p -c user.email=p@example.test commit -qm "routine during gate" && git push -q origin HEAD:main); git worktree remove --force "$W"; fi
git fetch -q origin main
git merge-base --is-ancestor origin/main "$1" || { echo "REFUSED: ${1:0:7} does not contain the current main"; exit 1; }
git push -q origin "$1:main"; echo "RELEASED ${1:0:7}"
EOF
printf '#!/usr/bin/env bash\necho "PROMOTED $1"\n' > "$T/promote.sh"
chmod +x "$T/push.sh" "$T/after.sh" "$T/promote.sh"
export PUSH_CMD="$T/push.sh" AFTER_GATE_CMD="$T/after.sh" PROMOTE_CMD="$T/promote.sh" PUSHLOG="$T/pushes" MOVE_ONCE="$T/move" GITHUB_STEP_SUMMARY="$T/sum"
: > "$T/pushes"

# C4: carried, byte-identical, released through the gate stub
OUT=$(bash "$HERE/carry-promote.sh" "$SHA" "$BR" 2>&1); RC=$?
G fetch -q origin; NEWMAIN=$(git rev-parse origin/main)
[ $RC = 0 ] && grep -q "^release/auto/carry-feat-" "$T/pushes" && [ "$(git show "$NEWMAIN:a.txt")" = "a approved" ] && [ "$(git show "$NEWMAIN:c.txt")" = "c1" ] \
  && [ "$(git diff --binary "$BASE" "$SHA" | sha256sum)" = "$(git diff --binary "$MAIN" "$NEWMAIN" | sha256sum)" ]
ok $? "C4 approved change carried onto the newer main: byte-for-byte the same change, main's routine work kept, released after the gate" "$OUT"

# C5: main unchanged -> plain promote
G checkout -q -b cand2 origin/main; printf 'b approved\n' > b.txt; G commit -qam m2; S2=$(git rev-parse HEAD); G push -q origin "$S2:refs/heads/release/auto/two-${S2:0:7}"
OUT=$(bash "$HERE/carry-promote.sh" "$S2" "release/auto/two-${S2:0:7}" 2>&1); echo "$OUT" | grep -q "^PROMOTED $S2"; ok $? "C5 main unchanged: promoted exactly as before" "$OUT"

# C6: overlap -> refused, nothing pushed
routine b.txt "b changed on main"; : > "$T/pushes"
OUT=$(bash "$HERE/carry-promote.sh" "$S2" "release/auto/two-${S2:0:7}" 2>&1); RC=$?
[ $RC != 0 ] && echo "$OUT" | grep -q "renewed approval" && [ ! -s "$T/pushes" ]; ok $? "C6 main changed the same file: nothing released, renewed approval needed" "$OUT"

# C7: material work on main -> refused
G checkout -q -b cand3 origin/main; printf 'e\n' > e.txt; G add -A; G commit -qm m3; S3=$(git rev-parse HEAD); G push -q origin "$S3:refs/heads/release/auto/three-${S3:0:7}"
routine f.txt f1
OUT=$(CLASS_OUT=material bash "$HERE/carry-promote.sh" "$S3" "release/auto/three-${S3:0:7}" 2>&1); [ $? != 0 ]; ok $? "C7 main gained material work: nothing released" "$OUT"

# C8: main moves again during the carried release's gate -> carried again, then released
touch "$T/move"; : > "$T/pushes"
OUT=$(bash "$HERE/carry-promote.sh" "$S3" "release/auto/three-${S3:0:7}" 2>&1); RC=$?
[ $RC = 0 ] && [ "$(wc -l < "$T/pushes")" = 2 ] && G fetch -q origin && [ "$(git show origin/main:e.txt)" = "e" ] && [ "$(git show origin/main:d.txt)" = "x" ]
ok $? "C8 main moved during the gate: carried again (2 pushes), then released with everything kept" "$OUT"

# C9: a carry branch is never a candidate of its own (never offered, refreshed or cancelled by the freshness machinery)
cand_publisher "release/auto/carry-feat-abcdef0"; ok $? "C9 release/auto/carry-* is left alone by the freshness machinery"
bash "$HERE/carry-promote.sh" "$SHA" "release/auto/carry-feat-${SHA:0:7}" > /dev/null 2>&1; [ $? != 0 ]; ok $? "C10 a carry branch cannot itself be carried"

echo "APPROVAL CARRY · $([ $FAIL = 0 ] && echo OK || echo FAILED) — $PASS passed, $FAIL failed"
[ $FAIL = 0 ]
