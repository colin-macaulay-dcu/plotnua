#!/usr/bin/env python3
"""Proof for plotnua-live-commit.py and the "Which commit is live now?" step of plotnua-site-deploy.yml (4 Dec 2026,
#149 assurance review, weakness 2). Offline: GitHub's run, job and log records are replaced by fakes shaped as recorded
on 3 and 4 Dec 2026 (run 47167921807 superseded during the checks, 47353590062 superseded at the start, 47395099032
deployed; each real log also carries the echoed script with "SUPERSEDED" in it). The step's own bash is executed with
the helper's output stubbed. Each guard is proved NECESSARY: removed in memory, the case it protects must then fail.
    python3 atlas-tools/release/prove-plotnua-live-commit.py"""
import contextlib, importlib.util, io, json, os, re, subprocess, sys, tempfile, types
from pathlib import Path
import yaml

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
HELPER = HERE / "plotnua-live-commit.py"
SRC = HELPER.read_text()
WFP = ROOT / ".github/workflows/plotnua-site-deploy.yml"
WFT = WFP.read_text()
BASE = json.load(open(HERE / "flags.json"))["plotnua_worker_baseline"]
spec = importlib.util.spec_from_file_location("auth", HERE / "plotnua-deploy-authority.py")
A = importlib.util.module_from_spec(spec); spec.loader.exec_module(A)


def load(src=SRC):
    m = types.ModuleType("live"); m.__file__ = str(HELPER)
    exec(compile(src, str(HELPER), "exec"), m.__dict__)
    return m


S = {k: k * 40 for k in "abcdef"}   # commits, newest run first
TS = "2026-12-03T18:08:41.1495314Z "
ECHO = (TS + "\x1b[36;1m  echo \"SUPERSEDED: main is now ${HEAD::12}; ${GITHUB_SHA::12} is not deployed\" | tee -a x\x1b[0m\n"
        + TS + "\x1b[36;1m[ \"$HEAD\" = \"$GITHUB_SHA\" ] || { echo \"SUPERSEDED during the checks: main is now ${HEAD::12}; "
        "nothing deployed\"; exit 0; }\x1b[0m\n" + TS + "\x1b[36;1m  curl -fsSI \"$TARGET/\" && R=\"Rolled back to ${PREV}\"\x1b[0m\n")
DEPLOYED_LOG = ECHO + TS + "Current Version ID: 00000000-0000-0000-0000-000000000001\n"
SUP_CHECKS_LOG = ECHO + TS + "SUPERSEDED during the checks: main is now aaaaaaaaaaaa; nothing deployed\n"
SUP_START_LOG = ECHO + TS + "SUPERSEDED: main is now aaaaaaaaaaaa; bbbbbbbbbbbb is not deployed\n"


def prod(jid, deploy, live, conclusion="success", attempt=1):
    steps = [{"name": "Stale-candidate guard (only the current head of main may go live)", "conclusion": "success"},
             {"name": "Record the version live now (the rollback target), then re-check freshness and deploy", "conclusion": deploy},
             {"name": "Live check (the target is served by the Worker and every page answers)", "conclusion": live}]
    return {"id": jid, "name": "production", "conclusion": conclusion, "run_attempt": attempt, "steps": steps}


DEPLOYED = lambda jid: prod(jid, "success", "success")
SUP_START = lambda jid: prod(jid, "skipped", "skipped")
SUP_CHECKS = lambda jid: prod(jid, "success", "skipped")


def run(M, runs, logs=None, fail=None, extra_runs=0):
    """runs: [(sha, [jobs])] newest first. logs: {job id: text or None (unreadable)}."""
    logs = logs or {}
    listed = [{"id": 100 + i, "head_sha": s, "head_branch": "main", "event": "push", "path": ".github/workflows/plotnua-site-deploy.yml"}
              for i, (s, _) in enumerate(runs)]
    listed += [{"id": 900 + i, "head_sha": S["f"], "head_branch": "main", "event": "push",
                "path": ".github/workflows/plotnua-site-deploy.yml"} for i in range(extra_runs)]
    jobs = {100 + i: j for i, (_, j) in enumerate(runs)}

    def gh(path):
        if fail and fail in path: raise RuntimeError("GitHub API %s unreadable" % path.split("?")[0])
        if "/actions/workflows/" in path: return {"workflow_runs": listed}
        rid = int(path.split("/runs/")[1].split("/")[0])
        return {"jobs": [{"id": rid * 10, "name": "host", "conclusion": "success"}] + jobs.get(rid, [])}
    M.gh, M.job_log = gh, lambda jid: logs.get(jid, "")
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        M.main()   # the helper's real output path: its last line is LIVE=<commit> or LIVE=unknown
    last = out.getvalue().splitlines()[-1]
    return None if last == "LIVE=unknown" else last[len("LIVE="):]


CASES = {}
def case(key, label, want, fn):
    CASES[key] = (label, want, fn)


case("1", "the newest run deployed (deploy step and live check succeeded) -> its commit", S["a"],
     lambda M: run(M, [(S["a"], [DEPLOYED(1)])], {1: DEPLOYED_LOG}))
case("2", "a run SUPERSEDED at the start (job success, deploy step skipped) is not live -> the older deploy", S["b"],
     lambda M: run(M, [(S["a"], [SUP_START(1)]), (S["b"], [DEPLOYED(2)])], {1: SUP_START_LOG, 2: DEPLOYED_LOG}))
case("3", "a run SUPERSEDED during the checks (deploy step success, live check skipped, printed) is not live", S["b"],
     lambda M: run(M, [(S["a"], [SUP_CHECKS(1)]), (S["b"], [DEPLOYED(2)])], {1: SUP_CHECKS_LOG, 2: DEPLOYED_LOG}))
case("4", "a deployed run whose log carries the echoed script (SUPERSEDED in it) still counts as deployed", S["a"],
     lambda M: run(M, [(S["a"], [DEPLOYED(1)])], {1: DEPLOYED_LOG}))
case("5", "deploy step success + live check skipped, but only the ECHOED script says SUPERSEDED -> unknown (fail closed)", None,
     lambda M: run(M, [(S["a"], [SUP_CHECKS(1)]), (S["b"], [DEPLOYED(2)])], {1: ECHO, 2: TS + "Current Version ID: v\n"}))
case("6", "superseded during the checks with its log unreadable -> unknown", None,
     lambda M: run(M, [(S["a"], [SUP_CHECKS(1)]), (S["b"], [DEPLOYED(2)])], {1: None, 2: DEPLOYED_LOG}))
case("7", "live check passed but the job printed SUPERSEDED -> contradictory -> unknown", None,
     lambda M: run(M, [(S["a"], [DEPLOYED(1)])], {1: SUP_CHECKS_LOG}))
case("8", "a production job without step records -> unknown", None,
     lambda M: run(M, [(S["a"], [{"id": 1, "name": "production", "conclusion": "success", "steps": []}])]))
case("9", "GitHub's run record unreadable -> unknown", None,
     lambda M: run(M, [(S["a"], [DEPLOYED(1)])], fail="/jobs"))
case("10", "an earlier attempt deployed then failed without a confirmed rollback -> unknown", None,
     lambda M: run(M, [(S["a"], [prod(1, "success", "failure", "failure"), SUP_START(2)])],
                   {1: ECHO + TS + "Current Version ID: v\n" + TS + "ROLLBACK FAILED: restore from the Cloudflare dashboard\n"}))
case("11", "an earlier attempt failed its live check and was rolled back -> not live -> the older deploy", S["b"],
     lambda M: run(M, [(S["a"], [prod(1, "success", "failure", "failure")]), (S["b"], [DEPLOYED(2)])],
                   {1: ECHO + TS + "Rolled back to v0; now serving v0; the site answers\n", 2: DEPLOYED_LOG}))
case("12", "a failed run whose only 'Rolled back to' is the echoed script -> unknown (never a confirmed rollback)", None,
     lambda M: run(M, [(S["a"], [prod(1, "success", "failure", "failure")])], {1: ECHO}))
case("13", "a full page of runs none of which deployed -> unknown, never the baseline", None,
     lambda M: run(M, [(S["a"], [SUP_START(1)])], {1: SUP_START_LOG}, extra_runs=99))
case("14", "the whole run list read and no run ever deployed -> the A4-verified baseline", BASE,
     lambda M: run(M, [(S["a"], [SUP_START(1)])], {1: SUP_START_LOG}))
case("15", "a deploy step that did not succeed while its live check passed -> contradictory -> unknown", None,
     lambda M: run(M, [(S["a"], [prod(1, "failure", "success")])]))
case("16", "the step records lack the live check -> unknown", None,
     lambda M: run(M, [(S["a"], [{"id": 1, "name": "production", "conclusion": "success", "steps": DEPLOYED(1)["steps"][:2]}])]))
case("18", "a job that succeeded with a failed (or any other) live-check conclusion -> contradictory -> unknown", None,
     lambda M: run(M, [(S["a"], [prod(1, "success", "failure")])]))

P = []
def check(name, ok, detail=""):
    P.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  ({detail})"))


for key, (label, want, fn) in CASES.items():
    got = fn(load())
    check(f"{key} {label}", got == want, f"got {got}, want {want}")

# the helper's own output: LIVE=unknown, never a commit, when the record cannot say; exit 0 so the step goes on
M = load(); M.live_commit = lambda: (_ for _ in ()).throw(RuntimeError("boom"))
out = io.StringIO()
with contextlib.redirect_stdout(out): rc = M.main()
check("17 an exception prints 'record unreadable' and LIVE=unknown", rc == 0 and out.getvalue().splitlines()[-1] == "LIVE=unknown", out.getvalue())

# ---- the workflow step, executed: what it hands to the deploy authority ---------------------------------------------
wf = yaml.safe_load(WFT)
host = wf["jobs"]["host"]
step = next(s for s in host["steps"] if s.get("id") == "live")
auth = next(s for s in host["steps"] if s.get("id") == "authority")


def step_live(stub, script=None):
    """Run the step's bash with host=worker and the helper's output replaced by `stub`; return live= it outputs."""
    body = (script or step["run"]).replace("${{ steps.host.outputs.host }}", "worker").replace("${{ github.event.before }}", "")
    body = body.replace("python3 atlas-tools/release/plotnua-live-commit.py", "printf '%s\\n' \"$STUB\"")
    d = tempfile.mkdtemp()
    env = dict(os.environ, STUB=stub, RUNNER_TEMP=d, GITHUB_OUTPUT=d + "/out", GITHUB_STEP_SUMMARY=d + "/sum")
    subprocess.run(["bash", "-e", "-c", body], env=env, cwd=ROOT, capture_output=True, text=True, timeout=30)
    o = Path(d, "out").read_text() if Path(d, "out").exists() else ""
    m = re.findall(r"^live=(.*)$", o, re.M)
    return m[-1] if m else "NO OUTPUT"


W = {
    "W1": ("a determined live commit is handed on", lambda sc=None: step_live(f"run 1 x deployed\nLIVE={S['b']}", sc), S["b"]),
    "W2": ("LIVE=unknown hands on an empty live commit (no baseline fall-back)", lambda sc=None: step_live("run 1 x unknown\nLIVE=unknown", sc), ""),
    "W3": ("a helper that printed no LIVE line hands on an empty live commit", lambda sc=None: step_live("Traceback ...", sc), ""),
    "W4": ("only a line that STARTS with LIVE= counts (an indented or quoted one does not)",
           lambda sc=None: step_live(f"  LIVE={S['c']}\necho \"LIVE={S['d']}\"\nLIVE=unknown", sc), ""),
}
for k, (label, fn, want) in W.items():
    got = fn()
    check(f"{k} step: {label}", got == want, f"got {got!r}")
check("W5 the deploy authority decides 'material' for an empty live commit",
      A.decide("", A.git("rev-parse", "HEAD").stdout.strip(), [], [])[1] == "material")
check("W6 the authority step passes the live step's output unchanged and treats a missing decision as material",
      '"${{ steps.live.outputs.live }}" "$GITHUB_SHA" --fetch' in auth["run"] and "*) D=material" in auth["run"])
check("W7 the old rule (any production job with conclusion success) is gone from the workflow",
      'select(.name=="production" and .conclusion=="success")' not in WFT)
check("W8 the step reads the helper's output from its own file, never from the job log",
      'sed -n \'s/^LIVE=//p\' "$RUNNER_TEMP/live.txt"' in step["run"] and "/logs" not in step["run"])

# ---- mutations: remove each guard; the case it protects must then fail -----------------------------------------------
MUT = [
    ("a superseded job (deploy step skipped) is not a deploy", "2", '    if dc != "success":\n        if dc in', '    if False:\n        if dc in'),
    ("only a passed live check makes a deploy", "3", '        if lc == "success":\n            log = job_log', '        if lc in ("success", "skipped"):\n            log = job_log'),
    ("markers count only on printed lines", "4", '.startswith(marker) for line in', '.find(marker) >= 0 for line in'),
    ("markers count only on printed lines (echo never confirms)", "5", '.startswith(marker) for line in', '.find(marker) >= 0 for line in'),
    ("an unreadable log is unknown", "6", '                return UNKNOWN, "deploy step succeeded, live check skipped, log unreadable"',
     '                return NONE, "deploy step succeeded, live check skipped, log unreadable"'),
    ("a printed SUPERSEDED contradicts a passed live check", "7", '            if log is not None and said(log, "SUPERSEDED"):', '            if False:'),
    ("no step records is unknown", "8", '        return UNKNOWN, "production job has no step records"', '        return NONE, "production job has no step records"'),
    ("an unknown run stops the search (fail closed)", "10", '        if any(k == UNKNOWN for k, _ in results):', '        if False:'),
    ("a full page with no deploy is unknown", "13", '    if len(runs) >= PER_PAGE:', '    if False:'),
    ("contradictory step records are unknown", "15", '        return UNKNOWN, f"deploy step {dc}, live check {lc}: contradictory step records"',
     '        return NONE, "x"'),
    ("a success with any other live-check conclusion is unknown", "18",
     '        return UNKNOWN, f"job succeeded with live check {lc}: contradictory"', '        return DEPLOYED, "x"'),
]
for label, key, old, new in MUT:
    if SRC.count(old) != 1:
        check(f"M [{key}] {label}: guard text found once", False, f"found {SRC.count(old)} times"); continue
    try:
        got = CASES[key][2](load(SRC.replace(old, new)))
    except Exception as e:   # noqa: BLE001
        got = f"crash: {e}"
    check(f"M [{key}] {label}: removing the guard makes the case fail", got != CASES[key][1], f"still {got}")
FALLBACK = '[[ "$LIVE" =~ ^[0-9a-f]{40}$ ]] || { LIVE=""; echo'
for label, key, new in [("the old baseline fall-back restored", "W2", FALLBACK + ' :; }\n  [ -n "$LIVE" ] || LIVE=' + BASE + '\n  true || {'),
                        ("the 40-hex check removed", "W4", 'true || { LIVE=""; echo')]:
    sc = step["run"].replace(FALLBACK, new)
    ok = step["run"].count(FALLBACK) == 1 and W[key][1](sc) != W[key][2]
    check(f"M [{key}] workflow: {label}: the step case fails", ok)

print(f"PLOTNUA LIVE COMMIT · {sum(P)} passed, {len(P) - sum(P)} failed")
sys.exit(0 if all(P) else 1)
