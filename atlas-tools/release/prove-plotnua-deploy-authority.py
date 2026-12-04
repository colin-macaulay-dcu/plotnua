#!/usr/bin/env python3
"""Proof for plotnua-deploy-authority.py (A5 governance, 28 Nov 2026). Uses real commits of this repository (needs full
history) with recorded, then deliberately altered, records of how main moved. Offline except for git.
    python3 atlas-tools/release/prove-plotnua-deploy-authority.py"""
import importlib.util, json, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("auth", Path(__file__).with_name("plotnua-deploy-authority.py"))
A = importlib.util.module_from_spec(spec); spec.loader.exec_module(A)
def sha(r): return A.git("rev-parse", r).stdout.strip()
def upd(before, after, actor, kind="push"): return {"ref": "refs/heads/main", "before": sha(before), "after": sha(after), "actor": {"login": actor}, "activity_type": kind}
BOT, FOUNDER = "plotnua-release[bot]", "colin-macaulay-dcu"
P = []
def check(name, got, want):
    P.append(got == want); print(("PASS " if got == want else "FAIL ") + f"{name}: {got}" + ("" if got == want else f" (expected {want})"))
studio = upd("789e5544d7", "af8a884cbf", BOT)                       # genuine Studio publication, 26 Nov
anna = upd("19d0502e2597a3ad560620c16cf322c2f95456aa", "0b3210cf917bbb1fd50d13e12d35f7d814acb2da", BOT)  # first publication, 2 Dec
release = upd("77c6d341", "f82d9a13", BOT)                            # release-promote, approved by the founder 28 Nov
merge = upd("4c75fc09", "9feb5c7b", FOUNDER, "pr_merge")              # a PR merge (code), no GitHub approval
docs = upd("f82d9a13", "f54f7b5c", FOUNDER, "pr_merge")               # PR #83: a document only
wf = upd(sys.argv[1] + "~1", sys.argv[1], BOT) if len(sys.argv) > 1 else None   # PR #74 (workflow change) as if the App pushed it
appr = [{"sha": sha("f82d9a13"), "run": 46136546374}]
check("1 Studio publication by the Release App", A.classify(studio, set())[0], "routine")
check("1b first artist publication with regenerated homepage totals", A.classify(anna, set())[0], "routine")
check("2 founder-approved release", A.classify(release, {a["sha"] for a in appr})[0], "approved")
check("3 code + tools pushed as the Release App without approval (disguised publication)", A.classify(release, set())[0], "material")
check("4 PR merge of code", A.classify(merge, set())[0], "material")
check("5 PR merge that changes nothing plotnua.ie serves", A.classify(docs, set())[0], "routine")
if wf: check("6 workflow change, even pushed as the Release App", A.classify(wf, set())[0], "material")
check("7 old-token push (github-actions[bot])", A.classify(upd("789e5544d7", "af8a884cbf", "github-actions[bot]"), set())[0], "material")
check("8 malformed record", A.classify({"before": "x", "after": "y", "actor": {"login": BOT}}, set())[0], "material")
# a change to the shared serving code (not a published file) is still material
common = next((l for l in A.git("log", "--format=%H", "-n", "1", "origin/main", "--", "worker/site-common/serve.js").stdout.split()), None)
if common: check("6b shared serving code (worker/site-common) changed by a PR merge", A.classify(upd(common + "~1", common, FOUNDER, "pr_merge"), set())[0], "material")
chain = [release, docs]
check("9 chain approved + unpublished", A.decide(sha("77c6d341"), sha("f54f7b5c"), chain, appr)[1], "approved")
check("10 chain with a gap in the record", A.decide(sha("77c6d341"), sha("f54f7b5c"), [docs], appr)[1], "material")
check("11 HEAD does not contain LIVE", A.decide(sha("f54f7b5c"), sha("77c6d341"), chain, appr)[1], "material")
check("12 chain with one unapproved code merge", A.decide(sha("4c75fc09"), sha("9feb5c7b"), [merge], appr)[1], "material")
check("13 HEAD already live", A.decide(sha("f54f7b5c"), sha("f54f7b5c"), [], [])[1], "routine")
# 14: a deployment status forged through the API (no run of an approval workflow, or no founder review) never counts
calls = {"deps": [{"id": 1, "sha": sha("9feb5c7b")}, {"id": 2, "sha": sha("9feb5c7b")}],
         "st1": [{"state": "success", "log_url": "", "environment_url": ""}],
         "st2": [{"state": "success", "log_url": "https://github.com/x/y/actions/runs/7/job/1", "environment_url": ""}],
         "run7": {"path": ".github/workflows/other.yml", "head_branch": "main"}}
def fake(path):
    if "/deployments?" in path: return calls["deps"] if path.endswith("&page=1") and "website-production" in path else []
    if "/deployments/1/" in path: return calls["st1"]
    if "/deployments/2/" in path: return calls["st2"]
    if path.endswith("/runs/7"): return calls["run7"]
    if path.endswith("/runs/7/approvals"): return [{"state": "approved", "user": {"login": FOUNDER}, "environments": [{"name": "website-production"}]}]
    raise RuntimeError(path)
A.api = fake
check("14 forged deployment statuses are not approvals", A.fetch_approved(), [])
calls["run7"] = {"path": ".github/workflows/release-promote.yml", "head_branch": "main"}
check("15 a real approval run with the founder's review counts", [a["sha"] for a in A.fetch_approved()], [sha("9feb5c7b")])
calls["run7"] = {"path": ".github/workflows/plotnua-site-deploy.yml", "head_branch": "main"}
check("16 a website-production approval counts only from release-promote.yml", A.fetch_approved(), [])

# ---- 17-24 the whole window of main's record is read (4 Dec 2026): one page of 100 updates covered ~3 days ----------
# 260 real first-parent updates of main (newest first), served by a fake GitHub in pages of 100 that, like the real
# activity API, ignores page=N and pages by the cursor in its Link header only.
import contextlib, io, types
SRC = Path(A.__file__).read_text()
FP = A.git("rev-list", "--first-parent", "-n", "261", "8a9eea44").stdout.split()
LONG = [{"id": 10**6 - i, "ref": "refs/heads/main", "before": FP[i + 1], "after": FP[i], "actor": {"login": FOUNDER},
         "activity_type": "pr_merge", "timestamp": "2026-12-%02dT00:00:00Z" % (30 - i // 10)} for i in range(260)]
ALL_APPROVED = [{"sha": u["after"], "run": 1} for u in LONG]
BASE_URL = ("https://api.github.com/" + A.ACTIVITY.split("?")[0]
            + "?ref=refs%2Fheads%2Fmain&per_page=100&time_period=quarter&after=")
CANONICAL_BASE_URL = ("https://api.github.com/repositories/" + A.REPO_ID
                      + "/activity?ref=refs%2Fheads%2Fmain&per_page=100&time_period=quarter&after=")
def pager(M, record, mode="cursor"):
    calls = []
    def page(path):
        calls.append(path)
        if mode == "endless":
            n = len(calls); return [{"id": n * 1000 + i, "after": "f" * 40, "before": "e" * 40} for i in range(100)], BASE_URL + "c%d" % n
        if mode == "ignores-cursor": return record[:100], BASE_URL + "c1"
        k = int(path.rsplit("&after=c", 1)[1]) if "&after=c" in path else 0
        nxt = BASE_URL + "c%d" % (k + 1) if (k + 1) * 100 < len(record) else None
        if mode == "foreign" and nxt: nxt = "https://api.github.com/repos/someone/else/activity?after=c%d" % (k + 1)
        if mode == "canonical" and nxt: nxt = CANONICAL_BASE_URL + "c%d" % (k + 1)
        if mode == "wrong-id" and nxt: nxt = CANONICAL_BASE_URL.replace(A.REPO_ID, "999999999") + "c%d" % (k + 1)
        return record[k * 100:(k + 1) * 100], nxt
    M.api_page = page
    return calls
def mod(src=SRC):
    m = types.ModuleType("auth_m"); m.__file__ = A.__file__; exec(compile(src, A.__file__, "exec"), m.__dict__); return m
def raises(fn):
    try: fn(); return ""
    except Exception as e: return str(e)
LIVE_OLD, HEAD_NEW = FP[250], FP[0]   # 250 updates back: two and a half pages
CASES = {
 "17": ("a window older than one page is read in full (3 pages) and the chain is complete",
        lambda M: (lambda c: (len(M.fetch_updates(LIVE_OLD, HEAD_NEW)), len(c)))(pager(M, LONG)), (260, 3)),
 "17b": ("the same window decides on its merits (all approved), not as a gap",
         lambda M: (pager(M, LONG), M.decide(LIVE_OLD, HEAD_NEW, M.fetch_updates(LIVE_OLD, HEAD_NEW), ALL_APPROVED)[1])[1], "approved"),
 "18": ("a window inside the first page reads one page only",
        lambda M: (lambda c: (M.fetch_updates(FP[40], HEAD_NEW), len(c))[1])(pager(M, LONG)), 1),
 "19": ("a record longer than the hard cap fails closed with an explicit message",
        lambda M: (pager(M, LONG, "endless"), "hard cap of 30 pages" in raises(lambda: M.fetch_updates(LIVE_OLD, HEAD_NEW)))[1], True),
 "20": ("an API that repeats the same page (ignores the cursor) fails closed, never loops or reads a partial record as whole",
        lambda M: (pager(M, LONG, "ignores-cursor"), "same page" in raises(lambda: M.fetch_updates(LIVE_OLD, HEAD_NEW)))[1], True),
 "21": ("a next page outside this repository's record fails closed",
        lambda M: (pager(M, LONG, "foreign"), "not GitHub's record" in raises(lambda: M.fetch_updates(LIVE_OLD, HEAD_NEW)))[1], True),
 "21a": ("GitHub's permanent repository-id pagination link is accepted for this repository",
         lambda M: (lambda c: (len(M.fetch_updates(LIVE_OLD, HEAD_NEW)), len(c)))(pager(M, LONG, "canonical")), (260, 3)),
 "21b": ("a permanent repository-id pagination link for any other repository fails closed",
         lambda M: (pager(M, LONG, "wrong-id"), "not GitHub's record" in raises(lambda: M.fetch_updates(LIVE_OLD, HEAD_NEW)))[1], True),
 "22": ("a record that ends before LIVE (quarter exhausted) is still a gap: material",
        lambda M: (pager(M, LONG[:150]), M.decide(LIVE_OLD, HEAD_NEW, M.fetch_updates(LIVE_OLD, HEAD_NEW), ALL_APPROVED)[1])[1], "material"),
 "23": ("the audit's time-bounded read stops at the first page reaching before `since`",
        lambda M: (lambda c: (M.fetch_updates(since="2026-12-15T00:00:00Z"), len(c))[1])(pager(M, LONG)), 2),
}
def cap_main(M):
    pager(M, LONG, "endless"); M.fetch_approved = lambda: []
    out = io.StringIO()
    with contextlib.redirect_stdout(out): M.main(["x", LIVE_OLD, HEAD_NEW, "--fetch"])
    return out.getvalue().strip().splitlines()[-1], "hard cap" in out.getvalue()
CASES["24"] = ("in the workflow (--fetch) an exceeded cap prints the reason and DECISION=material", cap_main, ("DECISION=material", True))
def gh_include(M, text):
    M.subprocess = types.SimpleNamespace(run=lambda *a, **k: types.SimpleNamespace(returncode=0, stdout=text))
    return M.api_page(A.ACTIVITY)
NEXT = BASE_URL + "Y3Vyc29y"
CASES["25"] = ("GitHub's Link header (CRLF, next and prev) gives the next page; no rel=\"next\" ends the record",
               lambda M: (gh_include(M, f'HTTP/2.0 200 OK\r\nLink: <{NEXT}>; rel="next", <{BASE_URL}x>; rel="prev"\r\n\r\n[{{"id": 1}}]'),
                          gh_include(M, f'HTTP/2.0 200 OK\r\nLink: <{BASE_URL}x>; rel="prev"\r\n\r\n[]')),
               (([{"id": 1}], NEXT), ([], None)))
for k, (label, fn, want) in CASES.items():
    check(f"{k} {label}", fn(mod()), want)
check("17c the old single-page read of the same window was a gap (material): the false positive this fixes",
      A.decide(LIVE_OLD, HEAD_NEW, LONG[:100], ALL_APPROVED)[1], "material")
# mutations: remove each guard; the case it protects must then fail (a guard text not found once also fails)
MUT = [("pagination: only the first page is read", "17", "        if not nxt:\n            return out", "        if True:\n            return out"),
       ("the hard cap fails closed", "19", '    raise RuntimeError(f"main\'s activity record is longer than the hard cap', '    return out\n    raise RuntimeError(f"main\'s activity record is longer than the hard cap'),
       ("a repeated page fails closed", "20", "        if items and not new:", "        if False:"),
       ("a foreign next page fails closed", "21", "        if not valid_activity_page:", "        if False:"),
       ("the read stops once the window is covered", "18", "        if live and head and reaches(live, head, out):", "        if False:")]
for label, key, old, new in MUT:
    if SRC.count(old) != 1:
        check(f"M [{key}] {label}: guard text found once", SRC.count(old), 1); continue
    try: got = CASES[key][1](mod(SRC.replace(old, new)))
    except Exception as e: got = f"crash: {e}"
    P.append(got != CASES[key][2]); print(("PASS " if P[-1] else "FAIL ") + f"M [{key}] {label}: removing the guard makes the case fail ({got})")
print(f"PLOTNUA DEPLOY AUTHORITY · {sum(P)} passed, {len(P) - sum(P)} failed")
sys.exit(0 if all(P) else 1)
