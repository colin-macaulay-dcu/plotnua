#!/usr/bin/env python3
"""Proof of verified data corrections and retired addresses (founder approval 30 Nov 2026).

    python3 atlas-tools/release/studio/prove-data-correction.py

A  classification (migration-check.py, the governed checker): only an exact, paired, allowlisted correction is a
   "correction"; everything else stays "destructive" (founder approval), including a reverse of a retired address.
B  the trusted classifier (risk-classify.py) on real candidate commits: redirects.json is routine only as an
   append-only (or chain-collapse) change with exact old pages, the artist's own destination and its paired correction;
   loops, chains, collisions, foreign destinations, removals, reuse and unpaired changes are material.
C  the correction runner (d1-correction.mjs) against a local stand-in for the D1 REST API (SQLite with the real Studio
   schema; a request's statements run as one transaction, like a D1 batch): preflight, single-batch apply, the
   execution-time recheck, concurrency, atomicity, partial application, idempotent re-runs, record-level verification.
D  recovery: a full restore returns every table to before; the founder-approved reverse correction restores the
   business data (the record's address) while the audit rows of both corrections are intentionally RETAINED and
   updated_at differs: the proof states exactly which data is identical and which is not.
Touches nothing outside a temporary folder.
"""
import http.server, json, os, re, shutil, sqlite3, subprocess, sys, tempfile, threading

HERE = os.path.dirname(os.path.abspath(__file__))
REL = os.path.dirname(HERE)
REPO = os.path.abspath(os.path.join(REL, "..", ".."))
sys.path.insert(0, HERE); sys.path.insert(0, REL)
import correction as CORR  # noqa: E402
import retired_addresses as RA  # noqa: E402

ok = bad = 0
def check(c, m, extra=""):
    global ok, bad
    if c: ok += 1
    else:
        bad += 1; print("FAIL", m, ("· " + str(extra)[:400]) if extra else "")

T = tempfile.mkdtemp(prefix="pa-correction-")
ID, ID2 = "aks1ttuiytg", "bxq7plm2z9a"

# ---------------------------------------------------------------- A. classification by the governed checker
def tree(root, redirects):
    for d in ("atlas-tools/release/studio", "worker/plotart-studio/migrations", "worker/plotart-site"):
        os.makedirs(os.path.join(root, d), exist_ok=True)
    for f in ("migration-check.py", "correction.py"):
        shutil.copy(os.path.join(HERE, f), os.path.join(root, "atlas-tools/release/studio", f))
    for f in ("auto-policy.json", "retired_addresses.py"):
        shutil.copy(os.path.join(REL, f), os.path.join(root, "atlas-tools/release", f))
    shutil.copy(os.path.join(REPO, "worker/plotart-studio/schema.sql"), os.path.join(root, "worker/plotart-studio/schema.sql"))
    for f in os.listdir(os.path.join(REPO, "worker/plotart-studio/migrations")):
        if f.endswith(".sql"):
            shutil.copy(os.path.join(REPO, "worker/plotart-studio/migrations", f), os.path.join(root, "worker/plotart-studio/migrations", f))
    open(os.path.join(root, "worker/plotart-site/redirects.json"), "w").write(json.dumps({"artists": redirects}))

def entry(f, t, aid=ID, pages=("index.html",)):
    return {"from": f, "to": t, "artist_id": aid, "name": "X", "since": "2026-11-30", "reason": "test", "pages": list(pages)}

def klass(sql, name, redirects, tables="artists,audit"):
    root = tempfile.mkdtemp(dir=T); tree(root, redirects)
    p = os.path.join(root, "worker/plotart-studio/migrations", name); open(p, "w").write(sql)
    import hashlib
    r = subprocess.run([sys.executable, os.path.join(root, "atlas-tools/release/studio/migration-check.py"), p,
                        hashlib.sha256(sql.encode()).hexdigest(), tables, "Proof: classification of a candidate migration."], capture_output=True, text=True)
    m = re.search(r"^MIGRATION CLASS: (\w+)$", r.stdout, re.M)
    return m.group(1) if m else "refused:" + r.stdout[-200:]

good = CORR.render("0036", "artists", "slug", ID, "pigsy", "pigsy-art")
reds = [entry("ciaran-mccoy", "pigsy-art"), entry("pigsy", "pigsy-art")]
check(klass("-- header\n" + good, "0036_artist_address_pigsy_art.sql", reds) == "correction", "A1 an exact, paired artists.slug correction is a correction")
check(klass(good, "0036_x.sql", [entry("ciaran-mccoy", "pigsy")]) == "destructive", "A2 without its retired-address entry it is not (founder approval)")
check(klass(good, "0036_x.sql", [entry("pigsy", "pigsy-art", aid=ID2)]) == "destructive", "A3 an entry for another artist does not pair")
rev = CORR.render("0036", "artists", "slug", ID, "pigsy", "ciaran-mccoy")
check(klass(rev, "0036_x.sql", [entry("ciaran-mccoy", "pigsy")]) == "destructive", "A4 a REVERSE to a retired address is never automatic (founder approval)")
check(klass(good.replace("updated_at = ", "email = 'x@y.z', updated_at = "), "0036_x.sql", reds) == "destructive", "A5 one extra column: not a correction")
check(klass(good + "\nDELETE FROM enquiries;\n", "0036_x.sql", reds, "artists,audit,enquiries") == "destructive", "A6 one extra statement: not a correction")
check(klass(good.replace("WHERE id = '%s' AND slug = 'pigsy'" % ID, "WHERE slug = 'pigsy'"), "0036_x.sql", reds) == "destructive", "A7 no exact record id: not a correction")
check(klass(good.replace("AND NOT EXISTS (SELECT 1 FROM artists o WHERE o.slug = 'pigsy-art')", ""), "0036_x.sql", reds) == "destructive", "A8 no uniqueness recheck: not a correction")
em = good.replace("SET slug = 'pigsy-art'", "SET email = 'pigsy-art'")
check(klass(em, "0036_x.sql", reds) == "destructive", "A9 a field outside the allowlist (email): not a correction")
check(klass(good, "0036_x.sql", reds, "artists,audit,enquiries") == "destructive", "A10 extra declared tables: not a correction")
check(klass(good.replace("'migration-0036'", "'migration-0037'"), "0036_x.sql", reds) == "destructive", "A11 audit row not exactly as rendered: not a correction")
check(klass(open(os.path.join(REPO, "worker/plotart-studio/migrations/0035_artist_address_pigsy.sql")).read(), "0035_artist_address_pigsy.sql",
            [entry("ciaran-mccoy", "pigsy")]) == "destructive", "A12 the hand-written 0035 (already applied with approval) is not a correction")
pol = json.load(open(os.path.join(REL, "auto-policy.json")))
check([(f["table"], f["column"]) for f in pol["data_corrections"]["fields"]] == [("artists", "slug")], "A13 the allowlist is artists.slug only")

# ---------------------------------------------------------------- B. the trusted classifier on candidate commits
R = os.path.join(T, "repo"); os.makedirs(R)
sh = lambda *a: subprocess.run(a, cwd=R, check=True, capture_output=True, text=True).stdout.strip()
sh("git", "init", "-q", "-b", "main"); sh("git", "config", "user.name", "t"); sh("git", "config", "user.email", "t@t")
def w(path, text):
    p = os.path.join(R, path); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "w").write(text)
def rm(path):
    p = os.path.join(R, path)
    shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
def commit():
    sh("git", "add", "-A"); sh("git", "commit", "-qm", "c", "--allow-empty"); return sh("git", "rev-parse", "HEAD")
def gallery(slug, aid):
    return json.dumps({"artist": {"slug": slug, "display_name": "X"}, "publication": {"permission_ref": "PA-PERM-" + aid, "state": "approved"}, "works": []})
shutil.copytree(os.path.join(REPO, "worker/plotart-studio/migrations"), os.path.join(R, "worker/plotart-studio/migrations"))
shutil.copy(os.path.join(REPO, "worker/plotart-studio/schema.sql"), os.path.join(R, "worker/plotart-studio/schema.sql"))
w("plotart/artists/alpha-one/gallery.json", gallery("alpha-one", ID)); w("plotart/artists/alpha-one/index.html", "<p>gallery</p>")
w("plotart/artists/beta-one/gallery.json", gallery("beta-one", ID2)); w("plotart/artists/beta-one/index.html", "<p>gallery</p>")
w("worker/plotart-site/redirects.json", json.dumps({"artists": []}))
w("worker/plotart-site/src/index.js", "export default {};\n")
BASE = commit()

def classify(base, sha):
    r = subprocess.run([sys.executable, os.path.join(REL, "risk-classify.py"), base, sha], cwd=R, capture_output=True, text=True)
    return r.returncode, r.stdout

def move(old, new, aid, reds, migration=True, num="0036", page_override=None):
    sh("git", "mv", "plotart/artists/%s" % old, "plotart/artists/%s" % new)
    w("plotart/artists/%s/gallery.json" % new, gallery(new, aid))
    w("worker/plotart-site/redirects.json", json.dumps({"artists": reds}, indent=2))
    for rel, doc in RA.pages([e for e in reds if e["from"] == old]).items():
        w("plotart/" + rel, page_override if page_override and rel.endswith("index.html") else doc)
    if migration:
        w("worker/plotart-studio/migrations/%s_artist_address_%s.sql" % (num, new.replace("-", "_")),
          "-- proof\n" + CORR.render(num, "artists", "slug", aid, old, new))

def case(name, build, want_routine, base=None):
    sh("git", "checkout", "-q", "-B", "c-" + re.sub(r"\W", "", name), base or BASE)
    build()
    sha = commit()
    rc, out = classify(base or BASE, sha)
    check((rc == 0) == want_routine and (rc in (0, 2)), "B %s: %s" % (name, "routine" if want_routine else "material"), out[-500:])
    return sha

E1 = [entry("alpha-one", "alpha-two")]
S1 = case("address change with exact pages, own destination and paired correction", lambda: move("alpha-one", "alpha-two", ID, E1), True)
case("redirect entry without its correction migration", lambda: move("alpha-one", "alpha-two", ID, E1, migration=False), False)
case("an old page that is not the exact redirect page", lambda: move("alpha-one", "alpha-two", ID, E1, page_override="<meta http-equiv=refresh content='0;url=https://evil.example/'>"), False)
case("a destination that is another artist's gallery", lambda: move("alpha-one", "alpha-two", ID2, [entry("alpha-one", "alpha-two", aid=ID2)]), False)
case("a loop (to == from)", lambda: (move("alpha-one", "alpha-two", ID, E1), w("worker/plotart-site/redirects.json", json.dumps({"artists": [entry("alpha-one", "alpha-one")]}))), False)
case("a chain (a destination that is itself retired)", lambda: (move("alpha-one", "alpha-two", ID, E1),
     w("worker/plotart-site/redirects.json", json.dumps({"artists": E1 + [entry("alpha-two", "alpha-three")]}))), False)
case("a collision (two artists to one address)", lambda: (move("alpha-one", "alpha-two", ID, E1),
     w("worker/plotart-site/redirects.json", json.dumps({"artists": E1 + [entry("beta-one", "alpha-two", aid=ID2)]}))), False)
case("a URL as destination", lambda: (move("alpha-one", "alpha-two", ID, E1),
     w("worker/plotart-site/redirects.json", json.dumps({"artists": [dict(E1[0], to="https://evil.example/")]}))), False)
case("redirect change together with Worker code", lambda: (move("alpha-one", "alpha-two", ID, E1), w("worker/plotart-site/src/index.js", "export default {x:1};\n")), False)
case("a correction of another field (email) alongside", lambda: (move("alpha-one", "alpha-two", ID, E1),
     w("worker/plotart-studio/migrations/0037_x.sql", CORR.render("0037", "artists", "slug", ID, "alpha-one", "alpha-two").replace("SET slug =", "SET email ="))), False)
# after the first move is on main: removal, retargeting without a move, reuse, and a second move (chain collapse)
case("removing a retired address (it would be free for reuse)", lambda: w("worker/plotart-site/redirects.json", json.dumps({"artists": []})), False, base=S1)
case("retargeting a retired address without the artist moving", lambda: w("worker/plotart-site/redirects.json", json.dumps({"artists": [entry("alpha-one", "beta-one")]})), False, base=S1)
def reuse():
    w("plotart/artists/alpha-one/gallery.json", gallery("alpha-one", ID2))
case("reissuing a retired address to a new gallery", reuse, False, base=S1)
def second():
    move("alpha-two", "alpha-three", ID, [entry("alpha-one", "alpha-three"), entry("alpha-two", "alpha-three")], num="0037")
    for rel, doc in RA.pages([entry("alpha-one", "alpha-three")]).items():
        w("plotart/" + rel, doc)
case("a second move collapses the chain: every old address answers in one hop", second, True, base=S1)

# ---------------------------------------------------------------- C. the runner against a local D1 stand-in
DB = os.path.join(T, "studio.db")
HOOK = {"before_batch": None, "fail_second": False, "non_atomic": False}
def split(sql):
    sql = re.sub(r"--[^\n]*", "", sql)
    return [s.strip() for s in sql.split(";") if s.strip()]
class D1(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        stmts, params = split(body["sql"]), body.get("params", [])
        con = sqlite3.connect(DB, isolation_level=None); con.row_factory = sqlite3.Row
        out = []
        try:
            if len(stmts) > 1 and HOOK["before_batch"]:
                HOOK["before_batch"](con); HOOK["before_batch"] = None
            con.execute("BEGIN")
            for i, s in enumerate(stmts):
                if HOOK["fail_second"] and i == 1 and len(stmts) > 1:
                    HOOK["fail_second"] = False; raise sqlite3.OperationalError("injected failure on the second statement")
                before = con.total_changes
                cur = con.execute(s, params if len(stmts) == 1 else [])
                rows = [dict(r) for r in cur.fetchall()]
                out.append({"results": rows, "meta": {"changes": con.total_changes - before}})
                if HOOK["non_atomic"] and i == 0 and len(stmts) > 1:   # simulate a partial application (only the first statement lands)
                    HOOK["non_atomic"] = False; con.execute("COMMIT"); con.close()
                    return self.reply(500, {"success": False, "errors": [{"message": "connection lost"}]})
            con.execute("COMMIT")
            self.reply(200, {"success": True, "result": out})
        except Exception as e:
            try: con.execute("ROLLBACK")
            except Exception: pass
            self.reply(400, {"success": False, "errors": [{"message": str(e)}]})
        finally:
            con.close()
    def reply(self, code, obj):
        b = json.dumps(obj).encode(); self.send_response(code); self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), D1)
threading.Thread(target=srv.serve_forever, daemon=True).start()
API = "http://127.0.0.1:%d" % srv.server_address[1]

def fresh_db():
    if os.path.exists(DB): os.remove(DB)
    con = sqlite3.connect(DB); con.executescript(open(os.path.join(REPO, "worker/plotart-studio/schema.sql")).read())
    for aid, slug, mail in ((ID, "pigsy", "a@example.test"), (ID2, "beta-one", "b@example.test"), ("ccc333ddd44", "gamma-one", "c@example.test")):
        con.execute("INSERT INTO artists (id, slug, email, display_name, created_at, updated_at) VALUES (?,?,?,?,?,?)", (aid, slug, mail, slug.upper(), "2026-11-01", "2026-11-01"))
    con.execute("INSERT INTO audit (at, actor, role, action, artist_id, detail) VALUES ('2026-11-02','x','founder','invite',?,'{}')", (ID,))
    con.commit(); con.close()

CJ = os.path.join(T, "correction.json"); MIG = os.path.join(T, "0036_artist_address_pigsy_art.sql"); SNAP = os.path.join(T, "snap.json")
c = CORR.parse(good, "0036_artist_address_pigsy_art.sql"); json.dump(c, open(CJ, "w")); open(MIG, "w").write("-- proof\n" + good)
def run(mode, arg=None):
    r = subprocess.run(["node", os.path.join(HERE, "d1-correction.mjs"), mode, CJ] + ([arg] if arg else []), capture_output=True, text=True, env=dict(os.environ, D1_API_BASE=API))
    return r.returncode, r.stdout + r.stderr
def q(sql, *p):
    con = sqlite3.connect(DB); con.row_factory = sqlite3.Row
    try: return [dict(r) for r in con.execute(sql, p).fetchall()]
    finally: con.close()
def table_hashes():
    con = sqlite3.connect(DB)
    try:
        names = [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
        return {n: json.dumps(con.execute('SELECT * FROM "%s" ORDER BY rowid' % n).fetchall()) for n in names}
    finally: con.close()
def full_cycle():
    rc1, o1 = run("preflight"); rc2, _ = run("save", SNAP); rc3, o3 = run("apply", MIG); rc4, o4 = run("verify", SNAP)
    return (rc1, rc2, rc3, rc4), o1 + o3 + o4
slug = lambda aid=ID: q("SELECT slug FROM artists WHERE id=?", aid)[0]["slug"]
ours = lambda: q("SELECT COUNT(*) n FROM audit WHERE action='data_correction' AND artist_id=? AND detail=?", ID, c["detail"])[0]["n"]

fresh_db(); before = table_hashes()
rcs, out = full_cycle()
after = table_hashes()
check(rcs == (0, 0, 0, 0) and "state: apply" in out and slug() == "pigsy-art" and ours() == 1, "C1 preflight, one-batch apply and verification succeed", out)
check(all(before[t] == after[t] for t in before if t not in ("artists", "audit")), "C2 no other table changed")
others = lambda h: [r for r in json.loads(h["artists"]) if r[0] != ID]
check(others(before) == others(after), "C3 no other artist record changed")
rcs, out = full_cycle()
check(rcs == (0, 0, 0, 0) and "state: done" in out and "already applied" in out and ours() == 1, "C4 a re-run is a no-op (no second audit row)", out)

fresh_db(); run("preflight"); run("save", SNAP)
con = sqlite3.connect(DB); con.execute("UPDATE artists SET slug='someone-else' WHERE id=?", (ID,)); con.commit(); con.close()
rc, out = run("apply", MIG)
check(rc == 1 and "unexpected data" in out and slug() == "someone-else" and ours() == 0, "C5 concurrent change before the write: refused, nothing written", out)

fresh_db(); run("preflight"); run("save", SNAP)
HOOK["before_batch"] = lambda con: con.execute("UPDATE artists SET slug='pigsy-art' WHERE id=?", (ID2,))
rc, out = run("apply", MIG)
check(rc == 1 and slug() == "pigsy" and slug(ID2) == "pigsy-art" and ours() == 0, "C6 new address taken at the moment of the write: the SQL's own recheck writes nothing", out)
rc, out = run("verify", SNAP)
check(rc == 1, "C7 ... and verification fails closed", out)

fresh_db(); run("preflight"); run("save", SNAP)
HOOK["before_batch"] = lambda con: con.execute("UPDATE artists SET slug='moved-meanwhile' WHERE id=?", (ID,))
rc, out = run("apply", MIG)
check(rc == 1 and slug() == "moved-meanwhile" and ours() == 0, "C8 previous value changed at the moment of the write: nothing written", out)

fresh_db(); run("preflight"); run("save", SNAP)
HOOK["fail_second"] = True
rc, out = run("apply", MIG)
check(rc == 1 and slug() == "pigsy" and ours() == 0, "C9 atomic: the audit statement fails, so the update is rolled back too (one batch)", out)
rcs, out = full_cycle()
check(rcs == (0, 0, 0, 0) and slug() == "pigsy-art" and ours() == 1, "C10 ... and the automatic retry then completes it", out)

fresh_db(); run("preflight"); run("save", SNAP)
HOOK["non_atomic"] = True
rc, out = run("apply", MIG)
check(rc == 1 and slug() == "pigsy-art" and ours() == 0, "C11 (defence in depth) a partial application is detected: record moved, audit row missing")
rc, out = run("preflight")
check(rc == 0 and "state: complete" in out, "C12 ... the next run recognises it as 'complete'", out)
rcs, out = full_cycle()
check(rcs == (0, 0, 0, 0) and ours() == 1, "C13 ... and completes only the audit row", out)

fresh_db()
con = sqlite3.connect(DB); con.execute("UPDATE artists SET slug='pigsy-art' WHERE id=?", (ID2,)); con.commit(); con.close()
rc, out = run("preflight")
check(rc == 1 and "1 record(s) hold the new value" in out, "C14 new address already held by another artist: refused in preflight", out)
fresh_db(); con = sqlite3.connect(DB); con.execute("DELETE FROM artists WHERE id=?", (ID,)); con.commit(); con.close()
rc, out = run("preflight")
check(rc == 1 and "0 records" in out, "C15 the record does not exist: refused", out)

fresh_db(); run("preflight"); run("save", SNAP); run("apply", MIG)
con = sqlite3.connect(DB); con.execute("UPDATE artists SET bio='edited meanwhile' WHERE id=?", (ID2,)); con.commit(); con.close()
rc, out = run("verify", SNAP)
check(rc == 1 and "other artists record(s) changed" in out, "C16 another record changed during the correction: verification fails closed", out)
fresh_db(); run("preflight"); run("save", SNAP); run("apply", MIG)
con = sqlite3.connect(DB); con.execute("UPDATE artists SET email='z@example.test' WHERE id=?", (ID,)); con.commit(); con.close()
rc, out = run("verify", SNAP)
check(rc == 1 and "a field other than slug" in out, "C17 a field other than the corrected one changed on the record: fails closed", out)
fresh_db(); run("preflight"); run("save", SNAP); run("apply", MIG)
con = sqlite3.connect(DB); con.execute("INSERT INTO audit (at, actor, role, action, artist_id, detail) VALUES ('t','artist','artist','edit',?,'{}')", (ID2,)); con.commit(); con.close()
rc, out = run("verify", SNAP)
check(rc == 0 and "1 unrelated audit row(s)" in out, "C18 unrelated audit activity meanwhile is reported, not mistaken for the correction", out)

# ---------------------------------------------------------------- D. recovery
fresh_db(); before = table_hashes()
dump = "\n".join(sqlite3.connect(DB).iterdump())                       # the backup (cf. the encrypted export)
full_cycle()
os.remove(DB); con = sqlite3.connect(DB); con.executescript(dump); con.close()  # a full restore (founder decision)
check(table_hashes() == before, "D1 a full restore returns EVERY table to its state before (the correction's audit row included)")
fresh_db(); before = table_hashes(); full_cycle()
con = sqlite3.connect(DB); con.executescript(rev.replace("'pigsy'", "'pigsy-art'", 2).replace("WHERE id = '%s' AND slug = 'pigsy-art'" % ID, "WHERE id = '%s' AND slug = 'pigsy-art'" % ID)
                                            if False else CORR.render("0037", "artists", "slug", ID, "pigsy-art", "pigsy")); con.close()
after = table_hashes()
check(slug() == "pigsy", "D2 the founder-approved reverse correction restores the record's address")
check(all(before[t] == after[t] for t in before if t not in ("artists", "audit")), "D3 every other table is identical to before")
strip = lambda h: [[v for i, v in enumerate(r) if i != 19] for r in json.loads(h["artists"])]   # updated_at (column 19) excluded
cols = [r[1] for r in sqlite3.connect(DB).execute("PRAGMA table_info(artists)")]
ui = cols.index("updated_at")
strip = lambda h: [[v for i, v in enumerate(r) if i != ui] for r in json.loads(h["artists"])]
check(strip(before) == strip(after) and before["artists"] != after["artists"], "D4 artists: business data identical; only updated_at of the one record differs (not claimed identical)")
added = q("SELECT action, detail FROM audit WHERE id > (SELECT MAX(id) FROM audit) - 2 ORDER BY id")
check(len(json.loads(after["audit"])) == len(json.loads(before["audit"])) + 2 and [json.loads(a["detail"])["to"] for a in added] == ["pigsy-art", "pigsy"],
      "D5 audit: exactly the two correction rows are RETAINED (forward and reverse); the database is therefore not claimed identical")
check(klass(CORR.render("0037", "artists", "slug", ID, "pigsy-art", "pigsy"), "0037_x.sql", [entry("pigsy", "pigsy-art")]) == "destructive",
      "D6 that reverse needs the founder: it would reissue a retired address (and its redirect entry would have to be removed: material)")

srv.shutdown(); shutil.rmtree(T, ignore_errors=True)
print("DATA CORRECTIONS · %d checks, %d passed, %d failed" % (ok + bad, ok, bad))
sys.exit(1 if bad else 0)
