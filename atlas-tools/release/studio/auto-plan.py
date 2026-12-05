#!/usr/bin/env python3
"""PlotArt Studio · automatic release plan (automated release governance, founder approval 29 Nov 2026).

    python3 atlas-tools/release/studio/auto-plan.py <live studio commit> <target commit on main>

Run from the trusted checkout of main by .github/workflows/studio-auto-release.yml. Prints one JSON object:
  studio_changed   whether anything the Studio Worker is built from changes between the live release and the target
  class            routine | material, by the trusted classifier (risk-classify.py from main), Studio scope only
  reasons          the classifier's reasons
  migrations       every migration file added since the live release, in order: file, sha256, tables it writes, additive,
                   class (additive | correction | destructive; correction = a verified data correction, 30 Nov 2026)
Read-only: it never deploys, migrates, pushes or contacts anything.
"""
import hashlib, importlib.util, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("risk_classify", os.path.join(HERE, "..", "risk-classify.py"))
RC = importlib.util.module_from_spec(spec); spec.loader.exec_module(RC)
SCOPE = ["worker/plotart-studio/", "assets/brand/", "plotart/assets/"]
MIGDIR = "worker/plotart-studio/migrations/"
WRITES = re.compile(r"(?:CREATE\s+(?:TABLE|(?:UNIQUE\s+)?INDEX)\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:\w+\s+ON\s+)?|INSERT\s+(?:OR\s+\w+\s+)?INTO\s+|UPDATE\s+(?!(?:ON|OF)\b)|DELETE\s+FROM\s+|ALTER\s+TABLE\s+|DROP\s+(?:TABLE|INDEX)\s+(?:IF\s+EXISTS\s+)?)[`\"\[]?([A-Za-z_][A-Za-z0-9_]*)", re.I)


def git(*a):
    return subprocess.run(["git", *a], check=True, capture_output=True, text=True).stdout


def main():
    if len(sys.argv) != 3 or not all(re.fullmatch(r"[0-9a-f]{40}", x) for x in sys.argv[1:]):
        print(json.dumps({"error": "usage: auto-plan.py <40-char live commit> <40-char target commit>"})); return 1
    live, target = sys.argv[1:]
    changed = [p for p in git("diff", "--name-only", "--no-renames", live, target).split("\n") if p and any(p.startswith(s) for s in SCOPE)]
    out = {"live": live, "target": target, "studio_changed": bool(changed), "class": "material", "reasons": [], "migrations": []}
    if not changed:
        out["reasons"] = ["nothing the Studio is built from changes"]; print(json.dumps(out)); return 0
    try:
        ok, why = RC.classify(live, target, SCOPE)
    except Exception as e:          # fail closed
        ok, why = False, [f"could not classify: {type(e).__name__}"]
    out["class"], out["reasons"] = ("routine" if ok else "material"), why[:30]
    added = git("diff", "--name-only", "--diff-filter=A", "--no-renames", live, target, "--", MIGDIR).split()
    for f in sorted(x for x in added if re.fullmatch(re.escape(MIGDIR) + r"\d{4}_[a-z0-9_]+\.sql", x)):
        sql = git("show", f"{target}:{f}")
        body = re.sub(r"/\*.*?\*/", " ", re.sub(r"--[^\n]*", " ", sql), flags=re.S)
        tables = sorted({m.group(1).lower() for m in WRITES.finditer(body)})
        try: cls = RC.migration_class(live, target, f)
        except Exception: cls = "destructive"          # fail closed
        out["migrations"].append({"file": os.path.basename(f), "sha256": hashlib.sha256(sql.encode()).hexdigest(),
                                  "tables": ",".join(tables) or "none", "additive": cls == "additive", "class": cls})
    print(json.dumps(out)); return 0


if __name__ == "__main__":
    sys.exit(main())
