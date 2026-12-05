#!/usr/bin/env python3
"""PlotArt and PlotNua automated release governance: classify one release candidate as ROUTINE or MATERIAL.
Founder approval of the governance proposal, 29 November 2026.

    python3 risk-classify.py <base sha> <candidate sha> [scope]      (run from a checkout that has both commits)
    scope (optional): comma-separated path prefixes; only changes under them are judged (used by the Studio deploy, whose
    base is the live Studio release: website files that changed since then are not part of a Studio deployment).

Always run from a TRUSTED copy of atlas-tools/release taken from main before the candidate is looked at; the policy
(auto-policy.json) is read from this script's own directory, never from the candidate. So a candidate that edits the
classifier or the policy is judged by the rules already on main, and is material anyway because those files are
protected.

ROUTINE only if every one of these holds (anything else, any error or any doubt: MATERIAL, exit 2):
  - the candidate contains the base (a fast-forward) and changes 1..max_files files;
  - no changed, added, deleted or renamed path (old or new name) matches a protected pattern;
  - every changed path matches a routine pattern, or is a migration that the governed migration checker classifies as
    additive (new tables and indexes only);
  - no added or removed line in a non-exempt file matches a sensitive pattern (commission, rental rates, agreement and
    privacy versions, payments, credentials, access, switches, destructive SQL): protected behaviour cannot be changed
    indirectly through a file that is otherwise routine;
  - no symlink, submodule or file-mode change; binaries only under routine image patterns and within the size limit.
Prints a short report; exit 0 = routine, 2 = material, 1 = unreadable (treated as material by every caller).
"""
import json, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
POLICY = json.load(open(os.path.join(HERE, "auto-policy.json")))


def glob_re(p):
    out, i = "", 0
    while i < len(p):
        if p.startswith("**/", i): out += "(?:.*/)?"; i += 3
        elif p.startswith("**", i): out += ".*"; i += 2
        elif p[i] == "*": out += "[^/]*"; i += 1
        elif p[i] == "?": out += "[^/]"; i += 1
        else: out += re.escape(p[i]); i += 1
    return re.compile("^" + out + "$")


PROT = [glob_re(p) for p in POLICY["protected"]]
ROUT = [glob_re(p) for p in POLICY["routine"]]
EXEMPT = [glob_re(p) for p in POLICY["sensitive_exempt_paths"]]
MIG = glob_re(POLICY["migrations"])
SENS_ALL = [re.compile(x) for x in POLICY["sensitive_lines"]["all"]]
SENS_CODE = [re.compile(x) for x in POLICY["sensitive_lines"]["code"]]
CODE = [glob_re(p) for p in POLICY["code_paths"]]
IMAGES = re.compile(r"\.(png|jpe?g|webp|svg|ico|gif|avif)$", re.I)
match = lambda pats, path: any(p.match(path) for p in pats)


def git(*a):
    return subprocess.run(["git", *a], check=True, capture_output=True, text=True).stdout


def migration_additive(base, sha, path):
    return migration_class(base, sha, path) == "additive"


def migration_class(base, sha, path):
    """The governed migration checker (trusted copy, next to this script) judges the candidate's migration against what
    already exists on the BASE: base schema.sql and base migrations, so a candidate cannot hide an existing table."""
    import hashlib, shutil
    sql = git("show", f"{sha}:{path}")
    tables = sorted(set(m.group(1) for m in re.finditer(
        r"(?:CREATE\s+(?:TABLE|INDEX)\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:\w+\s+ON\s+)?|INSERT\s+(?:OR\s+\w+\s+)?INTO\s+|UPDATE\s+(?!(?:ON|OF)\b)|DELETE\s+FROM\s+|ALTER\s+TABLE\s+|DROP\s+(?:TABLE|INDEX)\s+(?:IF\s+EXISTS\s+)?)([A-Za-z_][A-Za-z0-9_]*)", sql, re.I)))
    root = tempfile.mkdtemp()
    try:
        tools = os.path.join(root, "atlas-tools", "release", "studio"); os.makedirs(tools)
        for f in ("migration-check.py", "correction.py"):                       # trusted copies (main's), 30 Nov 2026
            shutil.copy(os.path.join(HERE, "studio", f), tools)
        for f in ("auto-policy.json", "retired_addresses.py"):
            shutil.copy(os.path.join(HERE, f), os.path.dirname(tools))
        try:                                                                   # the candidate's retired addresses (data)
            red = git("show", f"{sha}:{POLICY['retired_addresses']['file']}")
            os.makedirs(os.path.join(root, "worker", "plotart-site"))
            open(os.path.join(root, POLICY["retired_addresses"]["file"]), "w").write(red)
        except Exception:
            pass
        w = os.path.join(root, "worker", "plotart-studio"); os.makedirs(os.path.join(w, "migrations"))
        open(os.path.join(w, "schema.sql"), "w").write(git("show", f"{base}:worker/plotart-studio/schema.sql"))
        for f in git("ls-tree", "--name-only", base, "worker/plotart-studio/migrations/").split():
            if f.endswith(".sql"): open(os.path.join(w, "migrations", os.path.basename(f)), "w").write(git("show", f"{base}:{f}"))
        mine = os.path.join(w, "migrations", os.path.basename(path))
        if os.path.exists(mine): return "destructive"   # an existing migration was changed: never routine
        open(mine, "w").write(sql)
        r = subprocess.run([sys.executable, os.path.join(tools, "migration-check.py"), mine, hashlib.sha256(sql.encode()).hexdigest(),
                            ",".join(tables) or "none", "Classification only (risk-classify.py): which class is this migration?"], capture_output=True, text=True)
        if r.returncode != 0: return "destructive"
        m = re.search(r"^MIGRATION CLASS: (additive|correction)$", r.stdout, re.M)
        return m.group(1) if m else "destructive"
    finally:
        shutil.rmtree(root, ignore_errors=True)


def retired_addresses_problems(base, sha, status):
    """worker/plotart-site/redirects.json is routine only as an append-only (or chain-collapse) change that the published
    tree and the paired Studio corrections agree with (release/retired_addresses.py, main's copy). [] = routine."""
    import importlib.util as iu
    f = POLICY["retired_addresses"]["file"]
    load = lambda n, p: (lambda sp: (lambda m: (sp.loader.exec_module(m), m)[1])(iu.module_from_spec(sp)))(iu.spec_from_file_location(n, p))
    RA, CORR = load("retired_addresses", os.path.join(HERE, "retired_addresses.py")), load("correction", os.path.join(HERE, "studio", "correction.py"))
    if status not in ("A", "M"):
        return [f"retired addresses deleted or renamed: {f}"]
    try:
        base_text = git("show", f"{base}:{f}") if status == "M" else None
        cand = git("show", f"{sha}:{f}")
        new = RA.changes(base_text, cand)
        entries = RA.parse(cand)
    except RA.Refused as e:
        return [f"retired addresses: {e}"]
    def read(p):
        try: return git("show", f"{sha}:{p}")
        except subprocess.CalledProcessError: return None
    def listdir(d):
        return [x for x in git("ls-tree", "-r", "--name-only", sha, "--", d).split("\n") if x]
    probs = [f"retired addresses: {p}" for p in RA.check_tree(entries, read, listdir)]
    # the moved gallery was that artist's own on main: an old address can never be pointed at someone else's gallery
    for n in new:
        try:
            was = json.loads(git("show", f"{base}:plotart/artists/{n['from']}/gallery.json"))
        except Exception:
            was = None
        if not was or was.get("publication", {}).get("permission_ref") != "PA-PERM-" + n["artist_id"]:
            probs.append(f"retired address {n['from']} was not the published gallery of artist {n['artist_id']} on main")
    added = [x for x in git("diff", "--name-only", "--diff-filter=A", "--no-renames", base, sha, "--", "worker/plotart-studio/migrations/").split() if x]
    corrections = []
    for m in added:
        c = CORR.parse(git("show", f"{sha}:{m}"), m)
        if c: corrections.append((c["id"], c["old"], c["new"]))
    for n in new:
        if (n["artist_id"], n["from"], n["to"]) not in corrections:
            probs.append(f"retired address {n['from']} -> {n['to']} has no paired artists.slug correction migration in this release")
    return probs


def classify(base, sha, scope=None):
    why = []
    if not re.fullmatch(r"[0-9a-f]{40}", sha) or not re.fullmatch(r"[0-9a-f]{40}", base):
        return False, ["commit ids are not full 40-character ids"]
    if subprocess.run(["git", "merge-base", "--is-ancestor", base, sha]).returncode != 0:
        return False, ["the candidate does not contain the base (not a fast-forward)"]
    raw = git("diff", "--raw", "-z", "--no-renames", "--no-ext-diff", base, sha).split("\0")
    entries = []
    i = 0
    while i < len(raw) - 1:
        meta, path = raw[i], raw[i + 1]; i += 2
        if not meta.startswith(":"): continue
        old_mode, new_mode, _, _, status = meta[1:].split(" ")
        if scope and not any(path.startswith(p) for p in scope): continue
        entries.append((old_mode, new_mode, status, path))
    if not entries: return False, ["nothing changes" + (" in scope" if scope else "")]
    if len(entries) > POLICY["limits"]["max_files"]: return False, [f"{len(entries)} files change (limit {POLICY['limits']['max_files']})"]
    for om, nm, st, path in entries:
        if match(PROT, path): why.append(f"protected: {path}")
        elif MIG.match(path):
            if st != "A" or migration_class(base, sha, path) not in ("additive", "correction"):
                why.append(f"migration neither additive nor a verified correction (or deleted/changed): {path}")
        elif path == POLICY.get("retired_addresses", {}).get("file"):
            why.extend(retired_addresses_problems(base, sha, st))
        elif not match(ROUT, path): why.append(f"not a routine path: {path}")
        modes = {m for m in (om, nm) if m != "000000"}
        if modes - {"100644", "100755"}: why.append(f"symlink, submodule or unusual file mode: {path}")
        if om not in ("000000", nm) and nm != "000000": why.append(f"file mode change: {path}")
    # a retired address keeps exactly its redirect pages: anything written there (a new gallery, a reissued address, an
    # edited page) is checked against main's retired addresses, whether or not redirects.json itself changes
    rf = POLICY.get("retired_addresses", {}).get("file")
    if rf and not any(p == rf for _, _, _, p in entries):
        try:
            import importlib.util as iu
            sp = iu.spec_from_file_location("retired_addresses", os.path.join(HERE, "retired_addresses.py")); RA = iu.module_from_spec(sp); sp.loader.exec_module(RA)
            ents = RA.parse(git("show", f"{base}:{rf}"))
        except Exception:
            ents = []
        olds = {e["from"] for e in ents}
        if any(p.startswith("plotart/artists/") and p.split("/")[2] in olds for _, _, _, p in entries):
            def read(p):
                try: return git("show", f"{sha}:{p}")
                except subprocess.CalledProcessError: return None
            listdir = lambda d: [x for x in git("ls-tree", "-r", "--name-only", sha, "--", d).split("\n") if x]
            why.extend(f"retired address changed: {p}" for p in RA.check_tree(ents, read, listdir))
    if why: return False, why
    # sensitive lines, in every non-exempt text file (added and removed lines both count)
    for om, nm, st, path in entries:
        if match(EXEMPT, path): continue
        if IMAGES.search(path):
            if st != "D":
                size = int(git("cat-file", "-s", f"{sha}:{path}"))
                if size > POLICY["limits"]["max_binary_mb"] * 1024 * 1024: why.append(f"image over the size limit: {path}")
            continue
        diff = git("diff", "--no-ext-diff", "--unified=0", base, sha, "--", path)
        if "Binary files" in diff and not IMAGES.search(path): why.append(f"binary file outside the image patterns: {path}"); continue
        for line in diff.splitlines():
            if line.startswith(("+++", "---")) or not line.startswith(("+", "-")): continue
            for s in SENS_ALL + (SENS_CODE if match(CODE, path) else []):
                if s.search(line[1:]):
                    why.append(f"sensitive line in {path}: /{s.pattern}/ matches {line[:100]!r}"); break
            if len(why) > 20: break
    return (not why), why or [f"{len(entries)} files, all routine paths, no protected file, no sensitive line"]


def main():
    if len(sys.argv) not in (3, 4): print("usage: risk-classify.py <base sha> <candidate sha> [scope prefixes]"); return 1
    scope = [p for p in sys.argv[3].split(",") if p] if len(sys.argv) == 4 else None
    if scope is not None and (not scope or any(not p.endswith("/") or p.startswith("/") or ".." in p for p in scope)):
        print("CLASS: material (scope prefixes must be folder paths ending in /)"); return 1
    try:
        ok, why = classify(sys.argv[1], sys.argv[2], scope)
    except Exception as e:   # unreadable: fail closed
        print(f"CLASS: material (could not classify: {type(e).__name__}: {str(e)[:200]})"); return 1
    print(f"policy {POLICY['version']}")
    for w in why[:30]: print(" - " + w)
    print("CLASS: " + ("routine" if ok else "material"))
    return 0 if ok else 2


if __name__ == "__main__":
    sys.exit(main())
