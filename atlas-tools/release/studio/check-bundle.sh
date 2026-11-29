#!/usr/bin/env bash
# PlotArt Studio · the committed bundle (worker/plotart-studio/src/assets.js) must be exactly what the committed sources build.
# The same check as the Studio deploy guard (guard.sh), run earlier: by request-release.sh before a release branch is pushed,
# so a stale bundle is caught before the gate, the founder's approval and a refused Studio deploy (29 Nov 2026).
#   bash atlas-tools/release/studio/check-bundle.sh [commit]   (default HEAD) · exit 0 = consistent, 1 = stale
set -euo pipefail
COMMIT="${1:-HEAD}"; W=worker/plotart-studio
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
git archive "$COMMIT" "$W" assets/brand plotart/assets | tar -x -C "$TMP"
( cd "$TMP/$W" && node build-assets.mjs >/dev/null )
git show "$COMMIT:$W/src/assets.js" | cmp -s - "$TMP/$W/src/assets.js" \
  || { echo "REFUSED: the committed $W/src/assets.js does not match its sources; run (cd $W && node build-assets.mjs) and commit"; exit 1; }
echo "Studio bundle consistent with its sources"
