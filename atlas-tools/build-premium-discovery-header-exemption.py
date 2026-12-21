#!/usr/bin/env python3
"""Re-baseline only the global-header portion of premium Discovery proofs.

The premium guards still pin every hero, slider and disclosure. Their old
pre-main baselines also captured the site-wide header, which is now governed
separately. This migration derives header-free pre-main values from the exact
green main commit immediately before the Discoveries navigation update and
changes only that one JSON field in each baseline.
"""

import importlib.util
import json
import os
import subprocess
import sys


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASELINE_REF = "609a397f391fda2ecb31fd0f58b5d214f92c77ab"

TARGETS = [
    ("prove-premium-discovery-above-and-beyond.py", "above-and-beyond-base.json", "pre", "pre_main"),
    ("prove-premium-discovery-borrowed-garden.py", "the-borrowed-garden-base.json", "pre", "pre_main"),
    ("prove-premium-discovery-driveway-income.py", "driveway-income-base.json", "pre_main", "parts_hash"),
    ("prove-premium-discovery-garden-retreat.py", "garden-retreat-base.json", "pre", "regions"),
    ("prove-premium-discovery-hidden-bins.py", "hidden-bins-base.json", "pre_main", "parts_hash"),
    ("prove-premium-discovery-hidden-cars.py", "hidden-cars-base.json", "pre_main", "parts_hash"),
    ("prove-premium-discovery-home-exchange.py", "home-exchange-base.json", "pre", "pre_main"),
    ("prove-premium-discovery-parcel-house.py", "parcel-house-base.json", "pre_main", "parts_hash"),
    ("prove-premium-discovery-power-station.py", "power-station-base.json", "pre_main", "facts"),
    ("prove-premium-discovery-your-home-on-screen.py", "your-home-on-screen-base.json", "pre", "pre_main"),
]


def load_script(name):
    path = os.path.join(ROOT, "atlas-tools", name)
    spec = importlib.util.spec_from_file_location("premium_header_" + name.replace("-", "_"), path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def source_at(ref, page):
    return subprocess.check_output(
        ["git", "show", "%s:%s" % (ref, page)], cwd=ROOT, text=True
    )


def expected_value(module, source, mode):
    if mode == "pre_main":
        return module.pre_main(source)
    if mode == "regions":
        return module.regions(source)[1]
    if mode == "parts_hash":
        return module.h(module.parts(source)[1])
    if mode == "facts":
        return module.facts(source)["pre_main"]
    raise ValueError("unknown mode " + mode)


def normalise_declared_exemptions(module, source):
    """Apply the same pre-existing exemptions each premium proof applies."""
    if hasattr(module, "strip_journey_cta"):
        source = module.strip_journey_cta(source)
    if hasattr(module, "strip_homeowner_answer"):
        source = module.strip_homeowner_answer(module.PAGE, source)
    if hasattr(module, "strip_search_focus"):
        source = module.strip_search_focus(module.PAGE, source)
    return source


def rewrite_one(script_name, base_name, key, mode, check):
    module = load_script(script_name)
    source = normalise_declared_exemptions(module, source_at(BASELINE_REF, module.PAGE))
    wanted = expected_value(module, source, mode)
    path = os.path.join(ROOT, "atlas-tools", "premium-discovery", base_name)
    text = open(path, encoding="utf-8").read()
    data = json.loads(text)
    current = data[key]
    if check:
        if current != wanted:
            raise SystemExit("PREMIUM HEADER EXEMPTION CHECK FAILED: %s %s" % (base_name, key))
        return
    old_field = '"%s": %s' % (key, json.dumps(current, ensure_ascii=False))
    new_field = '"%s": %s' % (key, json.dumps(wanted, ensure_ascii=False))
    if text.count(old_field) != 1:
        raise SystemExit("refusing ambiguous baseline rewrite: %s %s" % (base_name, key))
    open(path, "w", encoding="utf-8").write(text.replace(old_field, new_field, 1))


def main():
    check = "--check" in sys.argv
    for target in TARGETS:
        rewrite_one(*target, check=check)
    print(
        "PREMIUM HEADER EXEMPTION · %s — 10 hero baselines exclude only the separately governed global header"
        % ("CHECK OK" if check else "BUILT")
    )


if __name__ == "__main__":
    main()
