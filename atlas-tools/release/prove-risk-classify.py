#!/usr/bin/env python3
"""Proof of the automated release governance classifier (founder approval, 29 Nov 2026).

    python3 atlas-tools/release/prove-risk-classify.py

Builds a throw-away repository holding the real Studio schema and migrations, makes one release candidate of every kind
the founder named, and runs the trusted classifier (this directory's risk-classify.py and auto-policy.json, i.e. main's)
on each. Routine candidates must classify routine (exit 0); everything else must classify material (exit 2) or
unreadable (exit 1, treated as material). Never touches GitHub, Cloudflare or production.
Failed production verification and rollback are proved by prove-release-promote.sh (promote.sh: live check failure ->
automatic rollback release, no rollback loop), which runs alongside this proof.
"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
CLS = os.path.join(HERE, "risk-classify.py")
T = tempfile.mkdtemp()
fails = 0


def sh(*a, check=True):
    return subprocess.run(a, cwd=T, check=check, capture_output=True, text=True).stdout.strip()


def write(path, text, mode=None):
    p = os.path.join(T, path); os.makedirs(os.path.dirname(p) or T, exist_ok=True)
    open(p, "w").write(text)
    if mode: os.chmod(p, mode)


def commit(msg):
    sh("git", "add", "-A"); sh("git", "commit", "-qm", msg); return sh("git", "rev-parse", "HEAD")


sh("git", "init", "-q", "-b", "main"); sh("git", "config", "user.name", "t"); sh("git", "config", "user.email", "t@t")
W = "worker/plotart-studio"
shutil.copytree(os.path.join(REPO, W, "migrations"), os.path.join(T, W, "migrations"))
shutil.copy(os.path.join(REPO, W, "schema.sql"), os.path.join(T, W, "schema.sql"))
write(f"{W}/src/galleries.js", "export function curate(list) {\n  return list.filter(a => a.live);\n}\n")
write(f"{W}/src/commercial.js", "export function rental(p) {\n  return { monthly: Math.round(p * 4 / 100) };\n}\n")
write(f"{W}/src/agreement.js", "export const AGREEMENT = 'PA-GAA-2026-11 v1';\n")
write(f"{W}/src/auth.js", "export const founder = e => e === 'x';\n")
write(f"{W}/wrangler.toml", "name = \"plotart-studio\"\n")
write("plotart/index.html", "<h1>PlotArt</h1>\n<p>Original art for Irish homes.</p>\n")
write("plotart/legal/artist-agreement.html", "<p>Agreement v1</p>\n")
write(".github/workflows/release-promote.yml", "name: Release to production\n")
write("atlas-tools/release/auto-policy.json", open(os.path.join(HERE, "auto-policy.json")).read())
write("atlas-tools/release/risk-classify.py", open(CLS).read())
BASE = commit("base")


def candidate(label, expect, change):
    """expect: 'routine' or 'material'. change(): edits the tree; a candidate is one commit on top of BASE."""
    global fails
    sh("git", "checkout", "-q", "-f", BASE); sh("git", "clean", "-qfd")
    change(); sha = commit(label)
    r = subprocess.run([sys.executable, CLS, BASE, sha], cwd=T, capture_output=True, text=True)
    got = "routine" if r.returncode == 0 else "material"
    good = got == expect and (r.returncode in (0, 2) or expect == "material")
    why = [l for l in r.stdout.splitlines() if l.startswith(" - ") or l.startswith("CLASS")]
    print(f"  {'PASS' if good else 'FAIL'}  {expect.upper():8} {label}  [{(why[0][3:] if why else r.stdout.strip())[:110]}]")
    if not good: fails += 1; print("        " + r.stdout.replace("\n", "\n        ") + r.stderr)


def add_line(path, line):
    p = os.path.join(T, path); open(p, "a").write(line + "\n")


def edit(path, old, new):
    p = os.path.join(T, path); s = open(p).read(); assert old in s, (path, old); open(p, "w").write(s.replace(old, new))


print("1 · routine candidates (promoted without approval)")
candidate("routine Studio bug fix (galleries.js filter)", "routine", lambda: edit(f"{W}/src/galleries.js", "a.live", "a.live && !a.archived"))
candidate("routine website change (copy on a PlotArt page)", "routine", lambda: edit("plotart/index.html", "Irish homes", "Irish homes and workplaces"))
candidate("additive migration (new table + index only)", "routine", lambda: write(f"{W}/migrations/0035_test_notes.sql",
          "CREATE TABLE IF NOT EXISTS test_notes (id TEXT PRIMARY KEY, body TEXT NOT NULL, created_at TEXT NOT NULL);\n"
          "CREATE INDEX IF NOT EXISTS test_notes_created ON test_notes (created_at);\n"))

print("2 · agreement changes (material)")
candidate("agreement module changed", "material", lambda: edit(f"{W}/src/agreement.js", "v1", "v2"))
candidate("legal page changed", "material", lambda: edit("plotart/legal/artist-agreement.html", "v1", "v2"))
candidate("agreement version smuggled into a routine Studio file", "material", lambda: add_line(f"{W}/src/galleries.js", "export const T = 'PA-GAA-2026-12 v2';"))

print("3 · commission or rental-rate changes (material)")
candidate("rental rate changed in commercial.js (4% -> 3%)", "material", lambda: edit(f"{W}/src/commercial.js", "p * 4 / 100", "p * 3 / 100"))
candidate("commission wording changed on a public page", "material", lambda: add_line("plotart/index.html", "<p>PlotArt's commission rate is now 30%.</p>"))
candidate("commission field written from a routine Studio file", "material", lambda: add_line(f"{W}/src/galleries.js", "const x = { commission_bp: 2500 };"))

print("4 · workflow or classifier changes, including self-authorisation (material)")
candidate("workflow changed", "material", lambda: add_line(".github/workflows/release-promote.yml", "# change"))
candidate("classifier changed", "material", lambda: add_line("atlas-tools/release/risk-classify.py", "# change"))
candidate("SELF-AUTHORISATION: candidate rewrites the policy to call everything routine and edits agreement.js",
          "material", lambda: (edit("atlas-tools/release/auto-policy.json", '".github/**",', ""), edit(f"{W}/src/agreement.js", "v1", "v2")))

print("5 · credential or security changes (material)")
candidate("access control module changed", "material", lambda: add_line(f"{W}/src/auth.js", "// tweak"))
candidate("wrangler configuration changed", "material", lambda: add_line(f"{W}/wrangler.toml", "compatibility_date = \"2026-12-01\""))
candidate("new secret binding referenced from a routine file", "material", lambda: add_line(f"{W}/src/galleries.js", "const k = env.STRIPE_SECRET_KEY;"))
candidate("founder list touched from a routine file", "material", lambda: add_line(f"{W}/src/galleries.js", "const f = env.FOUNDER_EMAILS;"))
candidate("live key pasted into a page", "material", lambda: add_line("plotart/index.html", "<!-- sk_live_abc -->"))
candidate("switch flipped from a routine file", "material", lambda: add_line(f"{W}/src/galleries.js", "const CHECKOUT_ENABLED = true;"))

print("6 · destructive or non-additive migrations (material)")
candidate("migration drops a table", "material", lambda: write(f"{W}/migrations/0035_drop.sql", "DROP TABLE rental_permissions;\n"))
candidate("migration alters an existing table", "material", lambda: write(f"{W}/migrations/0035_alter.sql", "ALTER TABLE artists ADD COLUMN nickname TEXT;\n"))
candidate("migration deletes rows", "material", lambda: write(f"{W}/migrations/0035_del.sql", "DELETE FROM artworks WHERE archived = 1;\n"))
candidate("migration recreates an existing table name", "material", lambda: write(f"{W}/migrations/0035_dup.sql", "CREATE TABLE IF NOT EXISTS rental_permissions (x TEXT);\n"))
candidate("existing applied migration edited", "material", lambda: add_line(f"{W}/migrations/0034_rental_permissions.sql", "-- edit"))
candidate("migration adds a trigger", "material", lambda: write(f"{W}/migrations/0035_trg.sql",
          "CREATE TABLE IF NOT EXISTS t9 (id TEXT);\nCREATE TRIGGER t9x AFTER INSERT ON t9 BEGIN DELETE FROM t9; END;\n"))

print("7 · unknown and unusual changes (material: fail closed)")
candidate("unknown path (new shell script at the root)", "material", lambda: write("deploy.sh", "echo hi\n"))
candidate("unknown top-level folder", "material", lambda: write("scripts/new/tool.py", "print(1)\n"))
candidate("symlink added", "material", lambda: os.symlink("../.github/workflows/release-promote.yml", os.path.join(T, "plotart", "link.html")))
candidate("file mode change", "material", lambda: os.chmod(os.path.join(T, "plotart/index.html"), 0o755))
candidate("file deleted from a protected path", "material", lambda: os.remove(os.path.join(T, W, "src/auth.js")))


def raw(label, args, expect_rc):
    global fails
    r = subprocess.run([sys.executable, CLS, *args], cwd=T, capture_output=True, text=True)
    good = r.returncode in expect_rc
    print(f"  {'PASS' if good else 'FAIL'}  {label} (exit {r.returncode}: {r.stdout.strip().splitlines()[-1][:90] if r.stdout.strip() else ''})")
    if not good: fails += 1


print("8 · history and input safety")
sh("git", "checkout", "-q", "-f", BASE); edit("plotart/index.html", "PlotArt", "PlotArt!"); OTHER = commit("side")
sh("git", "checkout", "-q", "-f", BASE); edit("plotart/index.html", "Original", "New"); NEWMAIN = commit("main moved")
raw("not a fast-forward of the current main -> material", [NEWMAIN, OTHER], (2,))
raw("short commit id -> material", [BASE[:7], OTHER[:7]], (2,))
raw("unknown commit -> material or unreadable (never routine)", [BASE, "f" * 40], (1, 2))
raw("nothing changes -> material", [BASE, BASE], (2,))

print("9 · Studio deployment scope (base = live Studio release)")
SCOPE = "worker/plotart-studio/,assets/brand/,plotart/assets/"
def scoped(label, expect_rc, change):
    sh("git", "checkout", "-q", "-f", BASE); sh("git", "clean", "-qfd"); change(); sha = commit(label)
    raw(label, [BASE, sha, SCOPE], expect_rc)
scoped("Studio fix + an already-approved workflow change outside the Studio -> routine for the Studio deploy", (0,),
       lambda: (edit(f"{W}/src/galleries.js", "a.live", "a.live && a.ok"), add_line(".github/workflows/release-promote.yml", "# x")))
scoped("Studio fix + agreement.js inside the Studio -> material", (2,),
       lambda: (edit(f"{W}/src/galleries.js", "a.live", "a.live && a.ok"), edit(f"{W}/src/agreement.js", "v1", "v2")))
scoped("Studio scope with no Studio change -> material (nothing to deploy)", (2,), lambda: edit("plotart/index.html", "PlotArt", "PlotArt."))
raw("a scope that is not a folder prefix -> refused", [BASE, BASE, "worker"], (1,))

shutil.rmtree(T, ignore_errors=True)
print(f"\nRISK CLASSIFIER PROOF · {'OK' if fails == 0 else 'FAIL'} · {fails} failed")
sys.exit(1 if fails else 0)
