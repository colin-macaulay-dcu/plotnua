#!/usr/bin/env python3
"""Re-pin only the canonical PlotNua header region in Premium Discovery guards.

The Premium Discovery editorial guards deliberately freeze each page's header and
hero together.  The 21 Dec 2026 global-header overhaul changes the canonical
header on every governed page, while the separate global-header guard proves that
the replacement is exactly the shared renderer.  This one-use migration refuses
to run unless each affected editorial guard reports one, and only one, failure:
its combined header/hero region.  It then replaces only that region's stored
value and proves every guard green again.
"""
from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / "atlas-tools"


CASES = [
    ("hidden-bins", "hidden-bins-base.json", "pre_main", "hashed", "journey"),
    ("hidden-cars", "hidden-cars-base.json", "pre_main", "hashed", "search-journey"),
    ("driveway-income", "driveway-income-base.json", "pre_main", "hashed", "journey"),
    ("parcel-house", "parcel-house-base.json", "pre_main", "hashed", "answer-journey"),
    ("power-station", "power-station-base.json", "pre_main", "hashed", "answer-journey"),
    ("above-and-beyond", "above-and-beyond-base.json", "pre", "raw", "answer"),
    ("your-home-on-screen", "your-home-on-screen-base.json", "pre", "raw", "answer"),
    ("home-exchange", "home-exchange-base.json", "pre", "raw", "answer-journey"),
    ("borrowed-garden", "the-borrowed-garden-base.json", "pre", "raw", "search-journey"),
    ("garden-retreat", "garden-retreat-base.json", "pre", "raw", "plain"),
]


def load_guard(slug: str):
    path = TOOLS / f"prove-premium-discovery-{slug}.py"
    spec = importlib.util.spec_from_file_location("header_repin_" + slug.replace("-", "_"), path)
    guard = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(guard)
    return guard, path


def prepared_source(guard, mode: str) -> str:
    src = (ROOT / guard.PAGE).read_text(encoding="utf-8")
    if "journey" in mode:
        src = guard.strip_journey_cta(src)
    if "search" in mode:
        src = guard.strip_search_focus(guard.PAGE, src)
    if "answer" in mode:
        src = guard.strip_homeowner_answer(guard.PAGE, src)
    return src


def only_header_failure(path: Path) -> None:
    result = subprocess.run([sys.executable, str(path)], cwd=ROOT, text=True, capture_output=True)
    lines = [line.strip() for line in (result.stdout + result.stderr).splitlines()
             if line.strip().startswith("FAIL ")]
    if result.returncode == 0 or len(lines) != 1:
        raise SystemExit(f"REFUSED: {path.name} must have exactly one failing assertion; got {lines!r}")
    if "header" not in lines[0].lower() and "H3 hero" not in lines[0]:
        raise SystemExit(f"REFUSED: {path.name} failure is not confined to the combined header/hero region: {lines[0]}")


def replace_one_json_value(path: Path, key: str, new_value: str) -> None:
    raw = path.read_text(encoding="utf-8")
    data = json.loads(raw)
    old_value = data[key]
    if old_value == new_value:
        raise SystemExit(f"REFUSED: {path.name} {key} is already current")
    old_token = json.dumps(old_value, ensure_ascii=False)
    new_token = json.dumps(new_value, ensure_ascii=False)
    if raw.count(old_token) != 1:
        raise SystemExit(f"REFUSED: {path.name} does not contain exactly one encoded {key} value")
    path.write_text(raw.replace(old_token, new_token, 1), encoding="utf-8")


def main() -> int:
    subprocess.run([sys.executable, str(TOOLS / "build-global-header.py"), "--check"],
                   cwd=ROOT, check=True)
    subprocess.run([sys.executable, str(TOOLS / "prove-global-header.py")], cwd=ROOT, check=True)

    loaded = []
    for slug, base_name, key, kind, mode in CASES:
        guard, path = load_guard(slug)
        only_header_failure(path)
        src = prepared_source(guard, mode)
        if kind == "hashed":
            value = guard.facts(src)[key]
        elif hasattr(guard, "pre_main"):
            value = guard.pre_main(src)
        else:
            value = guard.regions(src)[1]
        loaded.append((path, TOOLS / "premium-discovery" / base_name, key, value))

    for path, base, key, value in loaded:
        replace_one_json_value(base, key, value)
        print(f"REPinned {base.name}: {key}")

    for path, _base, _key, _value in loaded:
        subprocess.run([sys.executable, str(path)], cwd=ROOT, check=True)
    print(f"PLOTNUA HEADER OVERHAUL REPIN · OK — {len(loaded)} guards, header region only")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
