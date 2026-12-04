#!/usr/bin/env python3
"""Proof for worker-deploy-audit.py: predecessor and coverage when Cloudflare lists only 10 deployments (issue #148,
4 Dec 2026). Offline except for git: cf(), gh() and the job logs are replaced by recorded-shape fakes; the deploy
authority's own decide() runs on real commits of this repository (needs full history).
    python3 atlas-tools/release/prove-worker-deploy-audit.py"""
import contextlib, datetime as dt, importlib.util, io, json, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
def load(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
W, A = load("audit", "worker-deploy-audit.py"), load("auth", "plotnua-deploy-authority.py")
def sha(r): return A.git("rev-parse", r).stdout.strip()
BOT, FOUNDER = "plotnua-release[bot]", "colin-macaulay-dcu"
PR143, CONTENT, BEFORE = sha("51d619c1"), sha("df2db713"), sha("51d619c1^1")   # #143 (material), the 3 Dec gallery publication
UPDATES = [{"ref": "refs/heads/main", "before": BEFORE, "after": PR143, "actor": {"login": FOUNDER}, "activity_type": "pr_merge"},
           {"ref": "refs/heads/main", "before": PR143, "after": CONTENT, "actor": {"login": BOT}, "activity_type": "push"}]
APPROVED_RUN = 47170142911   # the founder approved #143 in plotnua-site-production, 3 Dec 18:24 UTC
APPROVALS = [{"sha": PR143, "run": APPROVED_RUN, "environment": "plotnua-site-production"}]
ACKED = json.load(open(HERE.parents[1] / "governance/worker-dashboard-changes.json"))["acknowledged"][0]["version_id"]
NOW = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
def iso(x): return x.strftime("%Y-%m-%dT%H:%M:%SZ")

def scenario(site_deps, runs, other=None, approvals=APPROVALS):
    """site_deps: [(time, sha, run)] newest first; runs: {run: (deploy time, head sha, deployed?)}; other: extra Workers."""
    deps = [{"id": f"d{i}", "created_on": iso(at), "source": "wrangler", "annotations": {"workers/message": "main " + s[:12]},
             "versions": [{"version_id": f"v{i}"}]} for i, (at, s, _) in enumerate(site_deps)]
    workers = {"plotnua-site": deps, **(other or {})}
    def job(run, at, deployed):
        live = "success" if deployed else "skipped"
        steps = [{"name": "Stale-candidate guard (only the current head of main may go live)", "conclusion": "success"},
                 {"name": "Record the version live now (the rollback target), then re-check freshness and deploy", "conclusion": "success",
                  "completed_at": iso(at + dt.timedelta(seconds=30))},
                 {"name": "Live check (the target is served by the Worker and every page answers)", "conclusion": live}]
        return {"id": run * 10, "name": "production", "conclusion": "success", "started_at": iso(at - dt.timedelta(minutes=4)),
                "completed_at": iso(at + dt.timedelta(minutes=1)), "steps": steps}
    def cf(path):
        if path == "/workers/scripts": return [{"id": n} for n in workers]
        return {"deployments": workers[path.split("/")[3]]}
    def gh(path):
        if "/workflows/plotnua-site-deploy.yml/runs?" in path:
            if "page=1" not in path: return {"workflow_runs": []}
            return {"workflow_runs": [{"id": r, "head_sha": s, "head_branch": "main", "event": "push",
                                       "path": ".github/workflows/plotnua-site-deploy.yml"} for r, (_, s, _) in runs.items()]}
        if "/workflows/" in path: return {"workflow_runs": []}
        run = int(path.split("/runs/")[1].split("/")[0])
        at, _, deployed = runs[run]
        return {"jobs": [{"id": run * 10 + 1, "name": "host", "conclusion": "success", "started_at": iso(at - dt.timedelta(minutes=9)),
                          "completed_at": iso(at - dt.timedelta(minutes=8))}, job(run, at, deployed)]}
    W.cf, W.gh, W.job_log = cf, gh, lambda job_id: ""
    for c in (W._jobs, W._logs, W._production, W._authority): c.clear()
    W._authority.update(module=A, updates=UPDATES, approved=approvals)
    out, rep = io.StringIO(), Path(tempfile.mkdtemp()) / "audit.json"
    with contextlib.redirect_stdout(out):
        code = W.main(["audit", "--hours", "48", "--report", str(rep)])
    return code, out.getvalue(), json.loads(rep.read_text())

P = []
def check(name, ok, detail=""):
    P.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else "\n" + detail))

# The 3 Dec layout: ten routine deployments listed, the oldest is df2db713; the founder-approved deployment of #143 (run
# 47170142911, ~23 min earlier) and the one before it are no longer listed.
T0 = NOW - dt.timedelta(hours=20)
listed = [(T0 + dt.timedelta(hours=i), CONTENT, 3000 + i) for i in range(9, -1, -1)]
runs = {r: (at, s, True) for at, s, r in listed}
runs[APPROVED_RUN] = (T0 - dt.timedelta(minutes=23), PR143, True)
runs[2999] = (T0 - dt.timedelta(minutes=10), PR143, False)              # SUPERSEDED: job succeeded, nothing deployed
runs[900] = (NOW - dt.timedelta(hours=50), BEFORE, True)                # before the window: predecessor of the #143 deploy

code, out, rep = scenario(listed, runs)
check("a  df2db713: predecessor off the list, approved predecessor run on GitHub -> no discrepancy", code == 0 and not rep["discrepancies"], out)
check("a2 the approved #143 run is cross-checked from GitHub (and passes on its plotnua-site-production approval)",
      any(r["run"] == APPROVED_RUN and r["evidence"] == "github-run-only" for r in rep["deployments"]), out)
check("a3 a SUPERSEDED run (job success, nothing deployed) is neither a predecessor nor counted",
      all(r["run"] != 2999 for r in rep["deployments"]), out)
check("d  coverage line when the list is truncated",
      "COVERAGE  plotnua-site: Cloudflare lists only the latest 10 deployments; 1 production run(s) on main in the window are older" in out
      and "coverage PARTIAL" in out and rep["coverage"] != "complete", out)

no_history = {r: v for r, v in runs.items() if 3000 <= r < 3010}
code, out, rep = scenario(listed, no_history)
check("a4 no deploying run on GitHub before it -> 1 Dec baseline as before -> still a discrepancy",
      code == 1 and any(CONTENT[:12] in p and "MATERIAL" in p for p in rep["discrepancies"]), out)

# (b) #143 deployed with no founder approval on record: material, so a discrepancy, whether listed or seen only on GitHub
b_list = [(T0 + dt.timedelta(hours=i), CONTENT, 3000 + i) for i in range(9, 0, -1)] + [(T0, PR143, 4000)]
b_runs = {r: (at, s, True) for at, s, r in b_list}; b_runs[900] = runs[900]
code, out, rep = scenario(b_list, b_runs, approvals=[])
check("b  listed material deployment without an approved run -> discrepancy",
      code == 1 and any(PR143[:12] in p and "MATERIAL" in p for p in rep["discrepancies"]), out)
b2 = dict(runs); b2[4001] = b2.pop(APPROVED_RUN)                        # the same deploy, but not the approved run
code, out, rep = scenario(listed, b2, approvals=[])
check("b2 material run older than the list, without approval -> discrepancy from GitHub records",
      code == 1 and any(PR143[:12] in p and "GitHub run 4001" in p for p in rep["discrepancies"]), out)

# (c) a dashboard deployment is a discrepancy unless its exact version id is acknowledged
def dash(v): return {"plotnua-art-space-register": [{"id": "x", "created_on": iso(NOW - dt.timedelta(hours=3)), "source": "dashboard",
                                                     "versions": [{"version_id": v}]}]}
short = listed[:5]
code, out, rep = scenario(short, runs, dash("00000000-0000-0000-0000-000000000000"))
check("c  unacknowledged dashboard deployment -> discrepancy",
      code == 1 and any("plotnua-art-space-register" in p and "dashboard" in p for p in rep["discrepancies"]), out)
code, out, rep = scenario(short, runs, dash(ACKED))
check("c2 acknowledged dashboard version -> no discrepancy", code == 0 and not rep["discrepancies"], out)
check("d2 a list that is not full reports complete coverage and no COVERAGE line",
      rep["coverage"] == "complete" and "COVERAGE" not in out and "coverage complete" in out, out)

print(f"WORKER DEPLOY AUDIT PROOF · {sum(P)} passed, {len(P) - sum(P)} failed")
sys.exit(0 if all(P) else 1)
