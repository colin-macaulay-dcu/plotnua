#!/usr/bin/env python3
"""Re-pin the canonical PlotNua header region in the Premium Discovery guards for "Back to top" (21 Dec 2026).

The header renderer (atlas-tools/pn_header.py) now loads one more script in its BAR block:
    <script src="assets/identity/pn-to-top.js?v=1" defer></script>
The Premium Discovery editorial guards freeze each page's header and hero together, so each reports exactly one
failure, in that region. This one-use migration (same cases and method as repin-plotnua-header-overhaul.py) is
STRICTER than that one: for every page it proves that the stored value is reproduced exactly when that single script
line is taken out again, i.e. the line is the only change; only then does it replace the stored value, and it proves
every guard green afterwards.
"""
from __future__ import annotations

import importlib.util
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / "atlas-tools"
sys.path.insert(0, str(TOOLS))
import pn_header  # noqa: E402

spec = importlib.util.spec_from_file_location("repin_overhaul", TOOLS / "repin-plotnua-header-overhaul.py")
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)


def top_line(page: str) -> str:
    return '<script src="%s" defer></script>\n' % pn_header.href(page, pn_header.TOP_JS)


def value_of(guard, src: str, key: str, kind: str):
    if kind == "hashed":
        return guard.facts(src)[key]
    if hasattr(guard, "pre_main"):
        return guard.pre_main(src)
    return guard.regions(src)[1]


def main() -> int:
    subprocess.run([sys.executable, str(TOOLS / "build-global-header.py"), "--check"], cwd=ROOT, check=True)
    subprocess.run([sys.executable, str(TOOLS / "prove-global-header.py")], cwd=ROOT, check=True)
    import json
    loaded = []
    for slug, base_name, key, kind, mode in R.CASES:
        guard, path = R.load_guard(slug)
        R.only_header_failure(path)
        src = R.prepared_source(guard, mode)
        line = top_line(guard.PAGE)
        if src.count(line) != 1:
            raise SystemExit(f"REFUSED: {guard.PAGE} must carry the Back to top script exactly once")
        base = TOOLS / "premium-discovery" / base_name
        old = json.loads(base.read_text(encoding="utf-8"))[key]
        if value_of(guard, src.replace(line, "", 1), key, kind) != old:
            raise SystemExit(f"REFUSED: {guard.PAGE}: the header region differs by more than the Back to top script")
        loaded.append((path, base, key, value_of(guard, src, key, kind)))
    for path, base, key, value in loaded:
        R.replace_one_json_value(base, key, value)
        print(f"REPinned {base.name}: {key}")
    for path, _b, _k, _v in loaded:
        subprocess.run([sys.executable, str(path)], cwd=ROOT, check=True, capture_output=True)
    print(f"PLOTNUA BACK TO TOP REPIN · OK — {len(loaded)} guards, header region only, the one script line proved the only change")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
