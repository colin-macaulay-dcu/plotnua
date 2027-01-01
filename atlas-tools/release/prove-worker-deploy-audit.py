#!/usr/bin/env python3
"""Proof for worker-deploy-audit.py (issue #148, PR #149, 4 Dec 2026): complete coverage, the right predecessor, fail
closed on incomplete evidence, and every existing governance protection kept.
Offline except for git: cf(), gh() and the job logs are replaced by recorded-shape fakes; the deploy authority's own
decide() runs on real commits of this repository (needs full history).

Each guard is also proved NECESSARY: the audit's source is mutated in memory (the guard removed), and the case that
guard protects must then fail. A mutation whose text is no longer found in the audit fails the proof, so the guards
cannot drift away from their proofs unnoticed.
    python3 atlas-tools/release/prove-worker-deploy-audit.py"""
import contextlib, datetime as dt, importlib.util, io, json, os, re, subprocess, sys, tempfile, types
from pathlib import Path
import yaml

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
AUDIT = HERE / "worker-deploy-audit.py"
SRC = AUDIT.read_text()


def load_src(src):
    m = types.ModuleType("audit"); m.__file__ = str(AUDIT)
    exec(compile(src, str(AUDIT), "exec"), m.__dict__)
    return m


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


W, A = load_src(SRC), load("auth", "plotnua-deploy-authority.py")
def sha(r): return A.git("rev-parse", r).stdout.strip()
BOT, FOUNDER = "plotnua-release[bot]", "colin-macaulay-dcu"
PR143, CONTENT, BEFORE = sha("51d619c1"), sha("df2db713"), sha("51d619c1^1")   # #143 (material), the 3 Dec gallery publication
EARLIER = sha("51d619c1^1^1")
UPDATES = [{"ref": "refs/heads/main", "before": EARLIER, "after": BEFORE, "actor": {"login": FOUNDER}, "activity_type": "pr_merge"},
           {"ref": "refs/heads/main", "before": BEFORE, "after": PR143, "actor": {"login": FOUNDER}, "activity_type": "pr_merge"},
           {"ref": "refs/heads/main", "before": PR143, "after": CONTENT, "actor": {"login": BOT}, "activity_type": "push"}]
APPROVED_RUN = 47170142911   # the founder approved #143 in plotnua-site-production, 3 Dec 18:24 UTC
APPROVALS = [{"sha": PR143, "run": APPROVED_RUN, "environment": "plotnua-site-production"}]
ACKED = json.load(open(ROOT / "governance/worker-dashboard-changes.json"))["acknowledged"][0]["version_id"]
NOW = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
SITE_WF = "plotnua-site-deploy.yml"
def iso(x): return x.strftime("%Y-%m-%dT%H:%M:%SZ")
def H(h): return dt.timedelta(hours=h)
def M(m): return dt.timedelta(minutes=m)


def R(at, s, deployed=True, **kw):
    """A run: deploy time, head commit; kw: wf, conclusion, live (live-check conclusion), log (production job), host_log
    (host job: "Live commit: <sha>"), site_at (a staging job)."""
    return {"at": at, "sha": s, "deployed": deployed, **kw}


def dep(i, at, msg, src="wrangler", versions=None):
    return {"id": f"d{i}-{iso(at)}", "created_on": iso(at), "source": src, "annotations": {"workers/message": msg} if msg is not None else {},
            "versions": [{"version_id": v} for v in (versions or [f"v{i}-{iso(at)}"])]}


def auto_versions(runs, extra=(), drop=()):
    """The version history the runs imply: one wrangler version per deploying production run (at its deploy time),
    plus `extra` (time, source) entries, numbered contiguously from 101 (oldest first)."""
    vs = [(v["at"], "wrangler", f"ver{r}") for r, v in runs.items()
          if v.get("wf", SITE_WF) == SITE_WF and (v["deployed"] or v.get("live") == "failure") and r not in drop]
    vs += [(at, src, f"x{i}") for i, (at, src) in enumerate(extra)]
    vs.sort()
    return [{"id": vid, "number": 101 + i, "metadata": {"created_on": iso(at), "source": src, "author_email": "never-read@example.invalid"}}
            for i, (at, src, vid) in enumerate(vs)]


def scenario(site_deps, runs, other=None, approvals=APPROVALS, versions=None, mod=None, cf_mode="capped", per_page=100,
             vers_cap=None, gh_fail=None, many=None, hours=48):
    """site_deps: [(time, sha, run)] or deployment dicts, newest first; runs: {run: R(...)}; other: {Worker: [deployments]};
    versions: {Worker: [versions]} (plotnua-site defaults to auto_versions(runs)); cf_mode: "capped" (the observed
    behaviour: the latest 10, whatever the page) or "paged" (page/per_page honoured) or "endless"."""
    W = mod or globals()["W"]
    deps = [x if isinstance(x, dict) else dep(i, x[0], "main " + x[1][:12]) for i, x in enumerate(site_deps)]
    workers = {"plotnua-site": deps, **(other or {})}
    vers = {"plotnua-site": auto_versions(runs), **(versions or {})}

    def site_jobs(run, v):
        at, deployed = v["at"], v["deployed"]
        live = v.get("live") or ("success" if deployed else "skipped")
        steps = [{"name": "Stale-candidate guard (only the current head of main may go live)", "conclusion": "success"},
                 {"name": "Record the version live now (the rollback target), then re-check freshness and deploy", "conclusion": "success",
                  "completed_at": iso(at + dt.timedelta(seconds=30))},
                 {"name": "Live check (the target is served by the Worker and every page answers)", "conclusion": live}]
        jobs = [{"id": run * 10 + 1, "name": "host", "conclusion": "success", "started_at": iso(at - M(9)), "completed_at": iso(at - M(8))},
                {"id": run * 10, "name": "production", "conclusion": v.get("conclusion", "success"), "started_at": iso(at - M(4)),
                 "completed_at": iso(at + M(1)), "steps": steps}]
        if v.get("approval"):   # the founder's checkpoint job ("success", or "skipped" for routine/approved)
            jobs.append({"id": run * 10 + 3, "name": "approval", "conclusion": v["approval"], "started_at": iso(at - M(8)),
                         "completed_at": iso(at - M(5))})
        if v.get("site_at"):
            jobs.append({"id": run * 10 + 2, "name": "site", "conclusion": v.get("site_conclusion", "success"), "started_at": iso(v["site_at"] - M(2)),
                         "completed_at": iso(v["site_at"] + M(2))})
        return jobs

    def cf(path):
        p, _, q = path.partition("?")
        qs = dict(x.split("=", 1) for x in q.split("&")) if q else {}
        if p == "/workers/scripts": return [{"id": n} for n in workers]
        name, kind = p.split("/")[3], p.split("/")[4]
        page, per = int(qs.get("page", 1)), int(qs.get("per_page", 100))
        if kind == "deployments":
            items = workers[name]
            if cf_mode == "endless": return {"deployments": [dep(page * 1000 + i, NOW - H(page), "x") for i in range(per)]}
            if cf_mode == "capped": return {"deployments": items[:10]}
            return {"deployments": items[(page - 1) * per: page * per]}
        vs = sorted(vers.get(name, []), key=lambda v: -v["number"])
        if vers_cap: return {"items": vs[:vers_cap]}
        return {"items": vs[(page - 1) * per: page * per]}

    def gh(path):
        if gh_fail and gh_fail in path: raise RuntimeError("GitHub API %s unreadable" % path.split("?")[0])
        if "/actions/workflows/" in path:
            wf = path.split("/actions/workflows/")[1].split("/")[0]
            page = int(re.search(r"[?&]page=(\d+)", path).group(1))
            if many == wf:
                return {"workflow_runs": [{"id": 9 * 10**11 + page * 100 + i, "head_sha": CONTENT, "head_branch": "main", "event": "push",
                                           "path": f".github/workflows/{wf}"} for i in range(100)]}
            c = re.search(r"created=>=([0-9TZ:-]+)", path)
            since = W.t(c.group(1)) if c else None
            sel = [{"id": r, "head_sha": v["sha"], "head_branch": v.get("branch", "main"), "event": v.get("event", "push"), "path": f".github/workflows/{wf}"}
                   for r, v in runs.items() if v.get("wf", SITE_WF) == wf and (since is None or v["at"] - M(10) >= since)]
            return {"workflow_runs": sel if page == 1 else []}
        run = int(path.split("/runs/")[1].split("/")[0])
        if run >= 9 * 10**11: return {"jobs": []}
        v = runs[run]
        if re.search(r"/runs/\d+$", path):   # the run record
            return {"id": run, "head_sha": v["sha"], "head_branch": v.get("branch", "main"), "event": v.get("event", "push"),
                    "path": ".github/workflows/" + v.get("wf", SITE_WF)}
        if path.endswith("/approvals"):      # GitHub's run approvals record
            return v.get("approvals", [])
        if v.get("wf", SITE_WF) == SITE_WF: return {"jobs": site_jobs(run, v)}
        return {"jobs": [{"id": run * 10, "name": v.get("job", "deploy"), "conclusion": "success", "started_at": iso(v["at"] - M(4)),
                          "completed_at": iso(v["at"] + M(1))}]}

    logs = {r * 10: v["log"] for r, v in runs.items() if "log" in v}
    logs.update({r * 10 + 1: v["host_log"] for r, v in runs.items() if "host_log" in v})
    logs.update({r * 10 + 2: v["site_log"] for r, v in runs.items() if "site_log" in v})
    W.cf, W.gh, W.job_log = cf, gh, lambda job_id: logs.get(job_id, "")
    W.CF_PER_PAGE, W._now = per_page, lambda: NOW
    for c in (W._jobs, W._logs, W._production, W._authority, W._unknown, W._log_failures): c.clear()
    W._authority.update(module=A, updates=UPDATES, approved=approvals)
    out, rep = io.StringIO(), Path(tempfile.mkdtemp()) / "audit.json"
    with contextlib.redirect_stdout(out):
        code = W.main(["audit", "--hours", str(hours), "--report", str(rep)])
    return code, out.getvalue(), json.loads(rep.read_text())


def raises(fn):
    try:
        fn(); return None
    except Exception as e:   # noqa: BLE001 (the audit turns every exception into exit 2 and an alert)
        return str(e) or type(e).__name__


P = []
def check(name, ok, detail=""):
    P.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else "\n" + detail))


def disc(rep, *words):
    return any(all(w in p for w in words) for p in rep["discrepancies"])


# The 3 Dec layout: ten routine deployments listed, the oldest is df2db713; the founder-approved deployment of #143 (run
# 47170142911, ~23 min earlier) and the one before it are no longer listed.
T0 = NOW - H(20)
listed = [(T0 + H(i), CONTENT, 3000 + i) for i in range(9, -1, -1)]
runs = {r: R(at, s) for at, s, r in listed}
runs[APPROVED_RUN] = R(T0 - M(23), PR143)
runs[2999] = R(T0 - M(10), PR143, deployed=False)                       # SUPERSEDED: job succeeded, nothing deployed
runs[900] = R(NOW - H(50), BEFORE)                                      # before the window: predecessor of the #143 deploy
no_history = {r: v for r, v in runs.items() if 3000 <= r < 3010}
b_list = [(T0 + H(i), CONTENT, 3000 + i) for i in range(9, 0, -1)] + [(T0, PR143, 4000)]
b_runs = {r: R(at, s) for at, s, r in b_list}; b_runs[900] = runs[900]
b2 = dict(runs); b2[4001] = b2.pop(APPROVED_RUN)                        # the same deploy, but not the approved run
def dash(v, worker="plotnua-art-space-register"):
    return {worker: [dep(0, NOW - H(3), None, src="dash", versions=v if isinstance(v, list) else [v])]}
short = listed[:5]

CASES = {}
def case(key, label, fn):
    CASES[key] = (label, fn)


# ---- the ten cases of #149 (kept, unchanged in intent) --------------------------------------------------------------
case("a", "df2db713: predecessor off the list, approved predecessor run on GitHub -> no discrepancy",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"], o))(*scenario(listed, runs, mod=W)))
case("a2", "the approved #143 run is cross-checked from GitHub (and passes on its plotnua-site-production approval)",
     lambda W: (lambda c, o, r: (any(x["run"] == APPROVED_RUN and x["evidence"] == "github-run-only" for x in r["deployments"]), o))(*scenario(listed, runs, mod=W)))
case("a3", "a SUPERSEDED run (job success, nothing deployed) is neither a predecessor nor counted",
     lambda W: (lambda c, o, r: (all(x["run"] != 2999 for x in r["deployments"]), o))(*scenario(listed, runs, mod=W)))
case("d", "coverage line when the list is truncated: version history and GitHub runs named, never 'complete'",
     lambda W: (lambda c, o, r: ("COVERAGE  plotnua-site: Cloudflare lists only the latest 10 deployments" in o
                                 and "version history (complete; 1 version(s)) and GitHub run records (1 production run(s) on main)" in o
                                 and "coverage PARTIAL" in o and r["coverage"] != "complete", o))(*scenario(listed, runs, mod=W)))
case("a4", "no deploying run on GitHub before it (14 days) and the list is full -> predecessor unknown -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, CONTENT[:12], "cannot be established"), o))(*scenario(listed, no_history, mod=W)))
case("b", "listed material deployment without an approved run -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, PR143[:12], "MATERIAL"), o))(*scenario(b_list, b_runs, approvals=[], mod=W)))
case("b2", "material run older than the list, without approval -> discrepancy from GitHub records",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, PR143[:12], "GitHub run 4001"), o))(*scenario(listed, b2, approvals=[], mod=W)))
case("c", "unacknowledged dashboard deployment -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "plotnua-art-space-register", "dash"), o))(
         *scenario(short, runs, dash("00000000-0000-0000-0000-000000000000"), mod=W)))
case("c2", "acknowledged dashboard version -> no discrepancy",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"], o))(*scenario(short, runs, dash(ACKED), mod=W)))
case("d2", "a list that is not full reports complete coverage and no COVERAGE line",
     lambda W: (lambda c, o, r: (r["coverage"] == "complete" and "COVERAGE" not in o and "coverage complete" in o, o))(
         *scenario(short, runs, dash(ACKED), mod=W)))

# ---- R1 complete coverage -----------------------------------------------------------------------------------------
case("R1.1", "Cloudflare pages honoured: every deployment in the window is read -> coverage complete, df2db713 attributed",
     lambda W: (lambda c, o, r: (c == 0 and r["coverage"] == "complete" and r["checked_deployments"] == 11, o))(
         *scenario([(at, s, rr) for at, s, rr in listed] + [(runs[APPROVED_RUN]["at"], PR143, APPROVED_RUN), (runs[900]["at"], BEFORE, 900)],
                   runs, cf_mode="paged", per_page=5, mod=W)))
case("R1.2", "Cloudflare ignores the page parameter (same 10 every page): the walk stops and the gap is still examined",
     lambda W: (lambda c, o, r: (c == 0 and r["coverage"] != "complete" and "1 production run(s) on main" in o, o))(
         *scenario(listed, runs, per_page=10, mod=W)))
case("R1.3", "truncated list and a version history that does not reach the window start -> COVERAGE GAP discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "plotnua-site", "COVERAGE GAP", "does not reach back"), o))(
         *scenario(listed, runs, vers_cap=3, mod=W)))
case("R1.4", "a hole in the version numbers -> COVERAGE GAP discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "COVERAGE GAP", "not contiguous"), o))(
         *scenario(listed, runs, versions={"plotnua-site": [v for v in auto_versions(runs) if v["number"] != 105]}, mod=W)))
case("R1.5", "a dashboard version uploaded inside the gap -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "in the coverage gap) from the dash"), o))(
         *scenario(listed, runs, versions={"plotnua-site": auto_versions(runs, extra=[(NOW - H(30), "dash")])}, mod=W)))
case("R1.6", "a wrangler version inside the gap outside every authorised run (unmatched version) -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "in the coverage gap, wrangler) matches no authorised workflow run"), o))(
         *scenario(listed, runs, versions={"plotnua-site": auto_versions(runs, extra=[(NOW - H(30), "wrangler")])}, mod=W)))
case("R1.7", "a GitHub run that deployed in the gap with no version in Cloudflare's history (unmatched run) -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, f"GitHub run {APPROVED_RUN}", "no version from that run"), o))(
         *scenario(listed, runs, versions={"plotnua-site": auto_versions(runs, drop={APPROVED_RUN})}, mod=W)))
PA = {r: R(NOW - H(1 + i), "a" * 40, wf="plotart-site-deploy.yml") for i, r in enumerate(range(5000, 5010))}
case("R1.8", "any Worker, not only plotnua-site: a truncated plotart-site list with no version history -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "plotart-site", "COVERAGE GAP"), o))(
         *scenario(short, {**runs, **PA}, other={"plotart-site": [dep(i, v["at"], "main aaaaaaaaaaaa") for i, v in enumerate(PA.values())]},
                   mod=W)))
case("R1.9", "a deployments list longer than the audit reads -> the audit stops (exit 2, alert), never 'all read'",
     lambda W: (lambda e: (e is not None and "longer than" in e, e))(raises(lambda: scenario(listed, runs, cf_mode="endless", mod=W))))
case("R1.10", "a GitHub run list longer than 500 runs -> the audit stops (exit 2, alert), never a silent partial read",
     lambda W: (lambda e: (e is not None and "too long to read" in e, e))(
         raises(lambda: scenario(short, runs, other={"plotart-site": [dep(0, NOW - H(1), "main aaaaaaaaaaaa")]}, many="plotart-site-deploy.yml", mod=W))))
case("R1.11", "a version's author is never kept (nor reported, nor printed)",
     lambda W: (lambda c, o, r: ("never-read" not in json.dumps(r) + o + json.dumps(W.versions_since("plotnua-site", NOW - H(48)), default=str), o))(
         *scenario(listed, runs, mod=W)))

# ---- R2 the right predecessor ---------------------------------------------------------------------------------------
RB = dict(runs); RB[2997] = R(T0 - M(31), BEFORE, deployed=False, conclusion="failure", live="failure",
                               log="Current Version ID: vX\nRolled back to vA; now serving vA; the site answers")
RB[2996] = R(T0 - M(60), PR143)
rb_list = [dep(0, T0, "main " + CONTENT[:12]),
           dep(1, T0 - M(30), "automatic rollback: failed live check (run 2997)", versions=["vA"]),
           dep(2, T0 - M(32), "main " + BEFORE[:12], versions=["vX"]),
           dep(3, T0 - M(60), "main " + PR143[:12], versions=["vA"])]
case("R2.1", "an automatic rollback before it: the predecessor is the version rolled back to (#143), not the failed deploy",
     lambda W: (lambda c, o, r: (not disc(r, CONTENT[:12]), o))(*scenario(rb_list, RB, approvals=[], mod=W)))
UK = dict(runs); UK[2995] = R(T0 - M(30), CONTENT)
uk_list = [dep(0, T0, "main " + CONTENT[:12]), dep(1, T0 - M(30), "", src="api", versions=["vZ"])]
case("R2.2", "the deployment before it names no commit -> its predecessor is unknown -> discrepancy (not a pass)",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, CONTENT[:12], "cannot be established"), o))(*scenario(uk_list, UK, mod=W)))
LB = {3000: R(T0, CONTENT), 3001: R(T0 + H(1), CONTENT), 905: R(T0 - H(72), PR143)}
case("R2.3", "the last deploying run is 3 days earlier: found within 14 days (no fall-back to the 1 Dec baseline)",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"], o))(
         *scenario([(T0 + H(1), CONTENT, 3001), (T0, CONTENT, 3000)], LB, mod=W)))
case("R2.4", "a run that deployed, failed its live check and could NOT roll back -> effect unknown -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "production run 2998", "cannot be determined"), o))(
         *scenario(listed, {**runs, 2998: R(T0 - M(40), PR143, deployed=False, conclusion="failure", live="failure",
                                             log="Current Version ID: vQ\nROLLBACK FAILED: restore from the Cloudflare dashboard")}, mod=W)))
case("R2.5", "a run that deployed, failed its live check and rolled back -> not a predecessor, no discrepancy",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"] and all(x["run"] != 2998 for x in r["deployments"]), o))(
         *scenario(listed, {**runs, 2998: R(T0 - M(40), PR143, deployed=False, conclusion="failure", live="failure",
                                             log="Current Version ID: vQ\nRolled back to vP; now serving vP; the site answers")}, mod=W)))
ECHO = ("2026-12-03T18:30:00.0000000Z \x1b[36;1m[ \"$HEAD\" = \"$GITHUB_SHA\" ] || { echo \"SUPERSEDED during the checks: main is now; "
        "nothing deployed\"; exit 0; }\x1b[0m\n2026-12-03T18:31:00.0000000Z \x1b[36;1m  curl -fsSI \"$TARGET/\" && R=\"Rolled back to ${PREV}\" "
        "|| R=\"Rolled back, but\"\x1b[0m\n")   # GitHub echoes each step's script into the job log, as recorded on 3 Dec
case("R2.11", "a real-shaped log (the script echoed, with SUPERSEDED and 'Rolled back to' in it): deployed + ROLLBACK FAILED -> unknown",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "production run 2998", "cannot be determined"), o))(
         *scenario(listed, {**runs, 2998: R(T0 - M(40), PR143, deployed=False, conclusion="failure", live="failure",
                                             log=ECHO + "2026-12-03T18:32:00.0000000Z Current Version ID: vQ\n"
                                                        "2026-12-03T18:33:00.0000000Z ROLLBACK FAILED: restore from the Cloudflare dashboard")}, mod=W)))
case("R2.6", "the same run with its log unreadable -> effect unknown -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "production run 2998", "unreadable"), o))(
         *scenario(listed, {**runs, 2998: R(T0 - M(40), PR143, deployed=False, conclusion="failure", live="failure", log=None)}, mod=W)))

# The 1 and 3 Dec pattern: the founder approved a material range in a run that was then SUPERSEDED (nothing deployed);
# the next run deployed on top of it. EARLIER -> BEFORE (material) -> PR143 (approved) -> CONTENT (routine).
def carried(W, host_log):
    rr = {4200: R(T0, CONTENT), 4199: R(T0 - H(1), EARLIER), 4198: R(T0 - M(30), PR143, deployed=False)}
    if host_log is not False: rr[4198]["host_log"] = host_log
    return scenario([(T0, CONTENT, 4200), (T0 - H(1), EARLIER, 4199)], rr,
                    approvals=[{"sha": PR143, "run": 4198, "environment": "plotnua-site-production"}], mod=W)
case("R2.7", "an approval given in a SUPERSEDED run covers the range it showed (EARLIER..#143): CONTENT on top is authorised",
     lambda W: (lambda c, o, r: (not disc(r, CONTENT[:12]), o))(*carried(W, "Live commit: " + EARLIER)))
case("R2.8", "the same approval with the approving run's host log unreadable covers nothing -> discrepancy",
     lambda W: (lambda c, o, r: (disc(r, CONTENT[:12], "MATERIAL"), o))(*carried(W, None)))
case("R2.9", "the founder was shown only BEFORE..#143: the earlier material update is not covered -> discrepancy",
     lambda W: (lambda c, o, r: (disc(r, CONTENT[:12], "MATERIAL"), o))(*carried(W, "Live commit: " + BEFORE)))

BASE = json.load(open(HERE / "flags.json"))["plotnua_worker_baseline"]
BL = [(T0 + H(i), CONTENT, 4300 + i) for i in range(9, 0, -1)] + [(T0, BASE, 4300)]
case("R2.10", "the first production deploy of the A4 baseline itself, with nothing earlier: compared with the baseline, no 'unknown'",
     lambda W: (lambda c, o, r: (not disc(r, BASE[:12], "cannot be established") and "A4 baseline in flags.json, deployed itself" in o, o))(
         *scenario(BL, {rr: R(at, s_) for at, s_, rr in BL}, approvals=[], mod=W)))

# ---- R3 fail closed -------------------------------------------------------------------------------------------------
case("R3.1", "a split dashboard deployment (one acknowledged version, one not) -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "plotnua-art-space-register", "dash"), o))(
         *scenario(short, runs, dash([ACKED, "11111111-1111-1111-1111-111111111111"]), mod=W)))
case("R3.2", "an acknowledged version id deployed on a different Worker -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "plotart-site", "dash"), o))(*scenario(short, runs, dash(ACKED, "plotart-site"), mod=W)))
MAN = list(short); MAN[0] = dep(0, short[0][0], "manual")
case("R3.3", "a plotnua.ie deployment inside a production run that is not that run's commit -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "is not the commit of the production run"), o))(*scenario(MAN, runs, mod=W)))
ST = dict(runs); ST[3009] = R(T0 + H(9), CONTENT, site_at=T0 + H(9) - M(30))
case("R3.4", "a plotnua.ie deployment inside the staging job of a run only (not its production job) -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "plotnua-site", "matches no authorised workflow run"), o))(
         *scenario([(T0 + H(9) - M(30), CONTENT, 3009)] + short[1:], ST, mod=W)))
case("R3.5", "GitHub's API unreadable -> the audit stops (exit 2, alert), never a pass",
     lambda W: (lambda e: (e is not None and "unreadable" in e, e))(raises(lambda: scenario(listed, runs, gh_fail="/jobs", mod=W))))
ENV = {4002: R(T0, CONTENT, host_log="Live commit: " + BEFORE), 4003: R(T0 - H(1), BEFORE)}
case("R3.6", "a range approval counts only from plotnua-site-production (the same record in website-production does not)",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, CONTENT[:12], "MATERIAL"), o))(
         *scenario([(T0, CONTENT, 4002), (T0 - H(1), BEFORE, 4003)], ENV,
                   approvals=[{"sha": CONTENT, "run": 4002, "environment": "website-production"}], mod=W)))

# ---- R6 authority as recorded by the DEPLOYING run at the time (retrospective audit run 47418884708, 4 Dec 2026) -------
# Eight plotnua.ie deployments of 1-3 Dec were reported "MATERIAL without the founder's approval" although each deploying
# run had recorded its authority (founder approval in plotnua-site-production, or decision=routine/approved). Here the
# deploy authority's records of TODAY do not reproduce it (no approvals listed): EARLIER -> BEFORE -> #143 are material.
FOUNDER_OK = [{"state": "approved", "user": {"login": FOUNDER}, "environments": [{"name": "plotnua-site-production"}]}]
def rec(W, host_log, approval=None, approvals_=None, approved=(), extra=None, **kw):
    rr = {4500: R(T0, PR143, host_log=host_log, approval=approval, approvals=approvals_ or [], **kw), 4499: R(NOW - H(51), EARLIER)}   # 4499: before the window
    rr.update(extra or {})
    return scenario([(T0, PR143, 4500), (NOW - H(51), EARLIER, 4499)], rr, approvals=list(approved), mod=W)
def HL(live, decision): return f"2026-12-01T08:10:00.0000000Z Live commit: {live}\n2026-12-01T08:11:00.0000000Z DECISION={decision}\n"
case("R6.1", "the deploying run recorded decision=material and the founder approved THAT run in plotnua-site-production -> no discrepancy",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"] and any(x.get("authority", "").startswith("material, approved by the founder")
                                                                             for x in r["deployments"]), o))(
         *rec(W, HL(EARLIER, "material"), approval="success", approvals_=FOUNDER_OK)))
case("R6.2", "the deploying run recorded decision=routine (approval job not run) for exactly that range -> no discrepancy",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"] and "decision=routine recorded by run 4500" in o, o))(
         *rec(W, HL(EARLIER, "routine"), approval="skipped")))
case("R6.3", "the deploying run's host log unreadable -> discrepancy that says the recorded authority cannot be checked (fail closed)",
     lambda W: (lambda c, o, r: (c == 1 and len(r["discrepancies"]) == 1 and disc(r, PR143[:12], "MATERIAL", "cannot be checked", "unreadable"), o))(
         *rec(W, None, approval="success", approvals_=FOUNDER_OK)))
case("R6.4", "decision=material and an approval job that succeeded, but no founder review of that run -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and len(r["discrepancies"]) == 1 and disc(r, PR143[:12], "MATERIAL", "without the founder's approval of that run"), o))(
         *rec(W, HL(EARLIER, "material"), approval="success",
              approvals_=[{"state": "approved", "user": {"login": "someone-else"}, "environments": [{"name": "plotnua-site-production"}]}])))
case("R6.5", "decision=routine recorded although the approval job ran: contradictory record -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and len(r["discrepancies"]) == 1 and disc(r, PR143[:12], "MATERIAL", "its approval job ran"), o))(
         *rec(W, HL(EARLIER, "routine"), approval="success", approvals_=FOUNDER_OK)))
case("R6.6", "the run compared with a newer commit (BEFORE) than was live (EARLIER): EARLIER..BEFORE uncovered -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and len(r["discrepancies"]) == 1 and disc(r, PR143[:12], "MATERIAL", "is not covered"), o))(
         *rec(W, HL(BEFORE, "routine"), approval="skipped")))
case("R6.7", "the same, with EARLIER..BEFORE approved by the founder in a SUPERSEDED run -> covered, no discrepancy",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"], o))(
         *rec(W, HL(BEFORE, "routine"), approval="skipped", approved=[{"sha": BEFORE, "run": 4498, "environment": "plotnua-site-production"}],
              extra={4498: R(T0 - M(30), BEFORE, deployed=False, host_log="Live commit: " + EARLIER)})))
case("R6.8", "only the echoed script names a decision (no line the job printed) -> no recorded authority -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and len(r["discrepancies"]) == 1 and disc(r, PR143[:12], "MATERIAL", "recorded no live commit or no decision"), o))(
         *rec(W, f"2026-12-01T08:10:00.0000000Z Live commit: {EARLIER}\n2026-12-01T08:10:30.0000000Z \x1b[36;1m  echo DECISION=routine",
              approval="skipped")))
case("R6.9", "a record from a run that was not a push run on main (a dispatched rehearsal) does not count -> discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and len(r["discrepancies"]) == 1 and disc(r, PR143[:12], "MATERIAL", "is not a push run"), o))(
         *rec(W, HL(EARLIER, "routine"), approval="skipped", event="workflow_dispatch")))
def log_failures():
    m = load_src(SRC)

    def forbidden(job_id):
        raise m.urllib.error.HTTPError("", 403, "", {}, None)

    m.download_job_log = forbidden
    return m.job_log(1) is None and m.job_log(1) is None and m.job_log(2) is None and m._log_failures == {"HTTP 403": 2} and 'emit("  JOB LOGS' in SRC

check("R6.10 unreadable job logs are cached and counted by HTTP status", log_failures(), "")


def signed_job_log():
    m = load_src(SRC)
    location = "https://logs.example.test/job?signature=example"
    requests = []

    def open_log(request, timeout):
        requests.append(request)
        if len(requests) == 1:
            raise m.urllib.error.HTTPError("", 302, "", {"Location": location}, io.BytesIO())
        return io.BytesIO(b"DECISION=material\n")

    original_token = os.environ.get("GH_TOKEN")
    try:
        os.environ["GH_TOKEN"] = "mock-audit-token"
        from unittest.mock import patch
        with patch.object(m.urllib.request, "build_opener", return_value=types.SimpleNamespace(open=open_log)):
            output = m.job_log(17)
    finally:
        if original_token is None:
            os.environ.pop("GH_TOKEN", None)
        else:
            os.environ["GH_TOKEN"] = original_token
    return (output == "DECISION=material\n" and len(requests) == 2
            and requests[0].full_url.startswith("https://api.github.com/")
            and requests[0].get_header("Authorization") == "Bearer mock-audit-token"
            and requests[1] == location)


check("R6.11 signed job log downloads never forward the GitHub token", signed_job_log(), "")

# ---- R7 founder-approved historical decisions for issue #148 (4 Dec 2026) -----------------------------------------
HIST_RUN = 45990734111
HIST_AT = dt.datetime.fromisoformat("2026-11-27T11:29:00+00:00")
HIST_VERSION = "11111111-2222-4333-8444-555555555555"
def historical_test(W, run=HIST_RUN, at=HIST_AT, message=None, event="workflow_dispatch", site_log=None, branch="main"):
    message = message if message is not None else "test " + CONTENT[:12]
    site_log = site_log if site_log is not None else "Current Version ID: " + HIST_VERSION
    rr = {run: R(at, CONTENT, deployed=False, event=event, branch=branch, site_at=at, site_log=site_log)}
    # Fixed historical fixture: keep its actual deployment within the window whatever day the proof runs.
    hours = int((NOW - at).total_seconds() // 3600) + 2
    return scenario([dep(0, at, message, versions=[HIST_VERSION])], rr, mod=W, hours=hours)
case("R7.1", "an exact named pre-cutover workers.dev-only test deployment is recognised",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"] and any(x.get("evidence") == "pre-cutover-test"
                                                                                for x in r["deployments"]), o))(*historical_test(W)))
case("R7.2", "a pre-cutover test run not named in the founder-approved record remains a discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and not any(x.get("evidence") == "pre-cutover-test" for x in r["deployments"]), o))(
         *historical_test(W, run=45990734112)))
case("R7.3", "a named test run after the public-site cutover remains a discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and not any(x.get("evidence") == "pre-cutover-test" for x in r["deployments"]), o))(
         *historical_test(W, at=dt.datetime.fromisoformat("2026-12-01T00:00:00+00:00"))))
case("R7.4", "the historical test message must be exactly test <run sha12>",
     lambda W: (lambda c, o, r: (c == 1 and not any(x.get("evidence") == "pre-cutover-test" for x in r["deployments"]), o))(
         *historical_test(W, message="manual test " + CONTENT[:12])))
case("R7.5", "the historical run must be workflow_dispatch on main",
     lambda W: (lambda c, o, r: (c == 1 and not any(x.get("evidence") == "pre-cutover-test" for x in r["deployments"]), o))(
         *historical_test(W, event="push")))
case("R7.6", "every deployed version id must be printed by that run's successful site job",
     lambda W: (lambda c, o, r: (c == 1 and not any(x.get("evidence") == "pre-cutover-test" for x in r["deployments"]), o))(
         *historical_test(W, site_log="Uploaded plotnua-site")))

GAP_END = dt.datetime.fromisoformat("2026-11-27T00:09:00+00:00")
GAP_RUNS = {7000 + i: R(GAP_END + H(i), "a" * 40, wf="plotart-site-deploy.yml", job="deploy") for i in range(10)}
GAP_DEPS = [dep(i, v["at"], "main aaaaaaaaaaaa") for i, v in enumerate(GAP_RUNS.values())]
def historical_gap(W, hours):
    return scenario([], GAP_RUNS, other={"plotart-site": GAP_DEPS}, versions={"plotart-site": []}, mod=W, hours=hours)
GAP_FROM = dt.datetime.fromisoformat("2026-11-23T22:28:00+00:00")
def hours_back_to(at):   # a window that starts at `at` (rounded so it never starts later), whatever today's date
    return int((NOW - at).total_seconds() // 3600) + 1
# 5 Dec 2026: the windows were fixed hour counts (263 and 265 h), so they drifted with the clock and R7.8 began to fail
# on 5 Dec. They now start at fixed points: inside the accepted interval (R7.7) and two hours before it (R7.8).
case("R7.7", "the exact accepted plotart-site historical gap stays visibly PARTIAL but is not a discrepancy",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"] and r["coverage"] != "complete"
                                  and "founder-accepted historical gap" in o, o))(*historical_gap(W, hours_back_to(GAP_FROM + H(2)))))
case("R7.8", "a gap beginning before the accepted interval remains a discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and disc(r, "COVERAGE GAP"), o))(*historical_gap(W, hours_back_to(GAP_FROM - H(2)))))

# ---- R8 acknowledged manual deployments (proposal, 5 Dec 2026, issue #153) ------------------------------------------
MAN_AT = (NOW - H(3)).replace(second=0)
MAN_VERS = ["aaaaaaaa-0000-4000-8000-000000000001"]
def manual_case(W, worker="plotart-studio", entry_worker="plotart-studio", versions=MAN_VERS, entry_versions=MAN_VERS,
                at=MAN_AT, entry_at=MAN_AT, src="wrangler"):
    d = dep(0, at, "", src=src, versions=versions)
    hist = json.load(open(ROOT / "governance/worker-audit-historical-decisions.json"))
    hist["acknowledged_manual_deployments"] = [{"worker": entry_worker, "version_ids": entry_versions,
                                                "time": iso(entry_at), "change": "proof", "reason": "proof"}]
    f = Path(tempfile.mkdtemp()) / "hist.json"; f.write_text(json.dumps(hist))
    W.HISTORICAL_FILE = f
    try:
        return scenario(short, runs, {worker: [d]}, mod=W)
    finally:
        W.HISTORICAL_FILE = ROOT / "governance/worker-audit-historical-decisions.json"
ackd = lambda r: any(x.get("evidence") == "acknowledged-manual" for x in r["deployments"])
case("R8.1", "an exact acknowledged manual deployment is reported as acknowledged-manual, not a discrepancy",
     lambda W: (lambda c, o, r: (c == 0 and not r["discrepancies"] and ackd(r), o))(*manual_case(W)))
case("R8.2", "a manual deployment with a version not in the entry remains a discrepancy",
     lambda W: (lambda c, o, r: (c == 1 and not ackd(r), o))(*manual_case(W, versions=MAN_VERS + ["bbbbbbbb-0000-4000-8000-000000000002"])))
case("R8.3", "an entry counts only for its own Worker",
     lambda W: (lambda c, o, r: (c == 1 and not ackd(r), o))(*manual_case(W, entry_worker="plotart-site")))
case("R8.4", "the deployment time must match the entry to within 60 seconds",
     lambda W: (lambda c, o, r: (c == 1 and not ackd(r), o))(*manual_case(W, entry_at=MAN_AT - M(5))))
case("R8.5", "plotnua-site can never be acknowledged this way",
     lambda W: (lambda c, o, r: (c == 1 and not ackd(r), o))(*manual_case(W, worker="plotnua-site", entry_worker="plotnua-site")))
case("R8.6", "a dashboard deployment is not cleared by a manual entry",
     lambda W: (lambda c, o, r: (c == 1 and not ackd(r), o))(*manual_case(W, src="dash")))

# ---- R4 governance kept ---------------------------------------------------------------------------------------------
WFP = ROOT / ".github/workflows/worker-deploy-audit.yml"
def wf_checks(text):
    """The audit workflow's protections: main only, schedule, read-only towards the repository, step timeout shorter
    than the job's, the alert on failure or cancellation through ops-alert.sh, the report and the window input."""
    y, bad = yaml.safe_load(text), []
    job = y["jobs"]["audit"]
    on = y.get(True) or y.get("on")
    if job.get("if") != "github.ref == 'refs/heads/main'": bad.append("main-only condition")
    if not (on or {}).get("schedule"): bad.append("daily schedule")
    perms = y.get("permissions", {})
    if perms.get("contents") != "read" or any(v == "write" for k, v in perms.items() if k != "issues"): bad.append("read-only permissions")
    steps = job["steps"]
    run = next((s for s in steps if "worker-deploy-audit.py" in s.get("run", "")), None)
    alert = next((s for s in steps if "ops-alert.sh" in s.get("run", "")), None)
    if not run or "set -o pipefail" not in run["run"]: bad.append("audit step (pipefail)")
    if not run or not (run.get("timeout-minutes", 999) < job.get("timeout-minutes", 0)): bad.append("step timeout below job timeout")
    if not alert or alert.get("if") != "failure() || cancelled()": bad.append("alert on failure() || cancelled()")
    if not alert or steps.index(alert) < steps.index(run): bad.append("alert after the audit")
    if "vars.CLOUDFLARE_ACCOUNT_ID" in text or (run and "vars." in str(run.get("env"))):
        bad.append("account id from a variable (GitHub prints it in the public log)")
    return bad
WFT = WFP.read_text()
check("R4.1 the audit workflow keeps main-only, schedule, read-only, step timeout, pipefail and the alert step",
      not wf_checks(WFT), str(wf_checks(WFT)))
for label, old, new in [("main-only condition", "if: github.ref == 'refs/heads/main'", "if: always()"),
                        ("alert condition", "if: failure() || cancelled()", "if: failure()"),
                        ("step timeout", "timeout-minutes: 15", "timeout-minutes: 25"),
                        ("pipefail", "set -o pipefail\n", "\n"),
                        ("account id source (a secret, masked)", "${{ secrets.CLOUDFLARE_ACCOUNT_ID }}", "${{ vars.CLOUDFLARE_ACCOUNT_ID }}")]:
    check(f"R4.1m mutating the workflow's {label} is caught", WFT.count(old) == 1 and wf_checks(WFT.replace(old, new)), label)
env = {k: v for k, v in os.environ.items() if not k.startswith("CLOUDFLARE_")}
r = subprocess.run([sys.executable, str(AUDIT)], capture_output=True, text=True, env=env, cwd=ROOT, timeout=60)
check("R4.2 an audit that cannot read its sources exits 2 (the workflow alerts)", r.returncode == 2 and "could not complete" in r.stdout, r.stdout + r.stderr)
ackf = json.load(open(ROOT / "governance/worker-dashboard-changes.json"))
check("R4.3 the acknowledgement file is the only source of acknowledgements, each entry names its Worker and version",
      "governance/worker-dashboard-changes.json" in SRC and all(a.get("worker") and re.fullmatch(r"[0-9a-f-]{36}", a.get("version_id", ""))
                                                              for a in ackf["acknowledged"]), "")
check("R4.4 the authorised workflows of every Worker are unchanged from #149's base", W.AUTHORISED == {
    "plotnua-site": ["plotnua-site-deploy.yml"], "plotnua-site-staging": ["plotnua-site-deploy.yml"], "plotart-site": ["plotart-site-deploy.yml"],
    "plotart-studio": ["studio-deploy.yml", "plotart-checkout-deploy.yml"], "plotart-checkout": ["plotart-checkout-deploy.yml"],
    "plotart-checkout-test": ["plotart-checkout-deploy.yml", "plotart-basket-test.yml", "plotart-checkout-stripe-test.yml", "plotart-checkout-test-setup.yml"],
    "plotart-studio-test": ["plotart-checkout-deploy.yml", "plotart-basket-test.yml", "plotart-checkout-stripe-test.yml", "plotart-checkout-test-setup.yml"],
    "plotart-enquiry": ["plotart-enquiry-relay-deploy.yml", "commercial-capture-config.yml"], "plotnua-garden-board": ["plotnua-garden-deploy.yml"],
    "plotnua-garden-lead": ["garden-lead-deploy.yml"], "plotnua-garden-register": ["garden-register-pause.yml"],
    "plotnua-ideas": ["plotnua-ideas-deploy.yml"], "plotart-application-review": ["application-review-deploy.yml"],
    "plotnua-art-space-register": ["application-review-deploy.yml", "commercial-capture-config.yml"]}
      and W.TEST_WORKERS == {"plotart-checkout-test", "plotart-studio-test", "plotnua-site-staging"}
      and W.NON_DEPLOYING == {"host", "check", "preview", "approval", "authority"}, "")
hist = json.load(open(ROOT / "governance/worker-audit-historical-decisions.json"))
MANUAL_ACKS = [("plotart-studio", ("c4b09aeb-8fc0-4f1f-b540-f4c264fc1626",)), ("plotart-studio", ("570dba1b-a766-42ee-92a0-9c81d9195523",))]   # (Worker, (version ids)) of each founder-approved entry; changed only together with the record
check("R4.5 the historical decision record names only the seven reviewed runs and the two accepted gaps",
      set(hist["pre_cutover_test_runs"]) == {45990734111, 45999691613, 46001487388, 46003923865, 46035459737, 46151835077, 46176334389}
      and {(g["worker"], g["from"], g["to"]) for g in hist["accepted_coverage_gaps"]} == {
          ("plotart-site", "2026-11-23T22:28:00Z", "2026-11-27T00:09:00Z"),
          ("plotnua-site", "2026-11-23T22:28:00Z", "2026-11-27T11:29:00Z")}
      and [(a["worker"], tuple(a["version_ids"])) for a in hist.get("acknowledged_manual_deployments", [])] == MANUAL_ACKS
      and all(a["worker"] != "plotnua-site" and a["version_ids"] and a["reason"] for a in hist.get("acknowledged_manual_deployments", [])), "")

# ---- R5 the account id is never printed or reported (4 Dec 2026, #149 assurance review) -----------------------------
FAKE_ID = "0f1e2d3c4b5a69788796a5b4c3d2e1f0"                       # synthetic: the shape of a Cloudflare account id
HEX32 = re.compile(r"(?<![0-9A-Fa-f])[0-9A-Fa-f]{32}(?![0-9A-Fa-f])")
def leak_free(*texts):
    return not any(FAKE_ID in x.lower() or HEX32.search(x) for x in texts)
@contextlib.contextmanager
def account_env(value):
    old = os.environ.get("CLOUDFLARE_ACCOUNT_ID")
    os.environ["CLOUDFLARE_ACCOUNT_ID"] = value
    try: yield
    finally:
        if old is None: os.environ.pop("CLOUDFLARE_ACCOUNT_ID", None)
        else: os.environ["CLOUDFLARE_ACCOUNT_ID"] = old
def with_id_everywhere(W):
    """The id reaches the audit's data on every printed path: an unknown Worker's name, a dashboard deployment's
    source, a coverage line and a discrepancy (upper case too)."""
    with account_env(FAKE_ID):
        W._account.clear()
        other = {f"stray-{FAKE_ID}": [dep(0, NOW - H(2), "x")],
                 "plotnua-art-space-register": [dep(1, NOW - H(3), None, src=f"dash {FAKE_ID.upper()}")]}
        return scenario(listed, runs, other, mod=W)
case("R5.1", "the account id appears nowhere in the audit's printed output (any path, any case)",
     lambda W: (lambda c, o, r: (leak_free(o) and "[account id masked]" in o, o))(*with_id_everywhere(W)))
case("R5.2", "the account id appears nowhere in the audit's report",
     lambda W: (lambda c, o, r: (leak_free(json.dumps(r)), json.dumps(r)[:400]))(*with_id_everywhere(W)))
def other_id(W):
    """An id of the same shape that is NOT the configured one (another account, a discovered id): masked by shape."""
    with account_env(FAKE_ID):
        W._account.clear()
        return scenario(short, runs, {f"stray-{'ab' * 16}": [dep(0, NOW - H(2), "x")]}, mod=W)
case("R5.5", "any other 32-hex identifier is masked by its shape, not only the configured account id",
     lambda W: (lambda c, o, r: (leak_free(o, json.dumps(r)), o))(*other_id(W)))
def failing_with_url(W):
    with account_env(FAKE_ID):
        W._account.clear()
        def cf(path): raise RuntimeError(f"refused https://api.cloudflare.com/client/v4/accounts/{FAKE_ID}{path}")
        W.cf = cf
        out = io.StringIO()
        with contextlib.redirect_stdout(out): code = W.run(["audit"])
    return code, out.getvalue()
case("R5.3", "an audit that fails with the account URL in its error exits 2 and never prints the id",
     lambda W: (lambda c, o: (c == 2 and "could not complete" in o and leak_free(o), o))(*failing_with_url(W)))
def discovered(W, accounts):
    with account_env(""):
        W._account.clear()
        W._cf_get = lambda url: {"success": True, "result": [{"id": a} for a in accounts]}
        e = raises(W.account_id)
        return (W._account[0] if W._account else None), e
case("R5.4", "without the secret the account comes from Cloudflare only when the token sees exactly one",
     lambda W: (lambda one, none, two: (one == (FAKE_ID, None) and none[1] and two[1] and "cannot be determined" in two[1]
                                        and leak_free(two[1]), (one, none, two)))(
         discovered(W, [FAKE_ID]), discovered(W, []), discovered(W, [FAKE_ID, "1" * 32])))

# ---- run every case on the audit as it is ---------------------------------------------------------------------------
for key, (label, fn) in CASES.items():
    ok, detail = fn(W)
    check(f"{key} {label}", ok, detail)

# ---- mutations: remove each guard; the case it protects must then fail -------------------------------------------------
MUTATIONS = [
    ("gap without a complete version history is a discrepancy", "R1.3",
     '        if why and not accepted_gap:\n            problems.append(f"{name}: COVERAGE GAP',
     '        if False:\n            problems.append(f"{name}: COVERAGE GAP'),
    ("version numbers must be contiguous", "R1.4",
     "    if any(a - b != 1 for a, b in zip(nums, nums[1:])):", "    if False:"),
    ("a non-workflow version in the gap is a discrepancy", "R1.5",
     '            if v["source"] not in WORKFLOW_SOURCES:\n                if not (v["id"] in ack',
     '            if False:\n                if not (v["id"] in ack'),
    ("a gap version must match an authorised run", "R1.6",
     "            elif not authorised_window(name, when):", "            elif False:"),
    ("a deploying run in the gap must match a version", "R1.7",
     '                if not why and not any(v["source"] in WORKFLOW_SOURCES', '                if False and not any(v["source"] in WORKFLOW_SOURCES'),
    ("every page of the deployments list is read", "R1.1",
     "        page += 1\n        if page > CF_MAX_PAGES:\n            raise RuntimeError(f\"{name}: Cloudflare deployments",
     "        return sorted(out, key=lambda d: t(d['created_on']), reverse=True), True\n        if page > CF_MAX_PAGES:\n            raise RuntimeError(f\"{name}: Cloudflare deployments"),
    ("the coverage gap is examined for every Worker, not only plotnua-site", "R1.8",
     "        if not truncated:\n            continue", "        if not truncated or name != \"plotnua-site\":\n            continue"),
    ("a GitHub run list longer than the audit reads stops the audit", "R1.10",
     '            raise RuntimeError(f"more than {GH_MAX_PAGES * 100} {workflow} runs in the window: GitHub record too long to read")',
     "            break"),
    ("version authors are dropped", "R1.11",
     '"source": md.get("source") or "?"})', '"source": md.get("source") or "?", "author": md.get("author_email")})'),
    ("a rollback is resolved to the version it restored", "R2.1",
     "    for y in earlier[1:]:\n        if msg(y)", "    for y in []:\n        if msg(y)"),
    ("no established predecessor is a discrepancy, never a pass", "R2.2",
     "        if not live:\n            problems.append(", "        if not live:\n            return\n            problems.append("),
    ("no established predecessor is a discrepancy (full list, no GitHub run)", "a4",
     "        if not live:\n            problems.append(", "        if not live:\n            return\n            problems.append("),
    ("GitHub is searched 14 days back before any fall-back", "R2.3",
     "PREDECESSOR_LOOKBACKS = (dt.timedelta(hours=24), dt.timedelta(days=14))", "PREDECESSOR_LOOKBACKS = (dt.timedelta(hours=24),)"),
    ("the predecessor comes from GitHub's deploying runs, not the 1 Dec baseline", "a",
     "                g = github_predecessor(when, hit[2], since)", "                g = None"),
    ("only the A4 baseline itself may be compared with the baseline when nothing earlier exists", "R2.10",
     "                elif hit[3] == baseline():", "                elif False:"),
    ("log markers count only on lines the job printed, never in its echoed script", "R2.11",
     '.startswith(marker) for line in (log or "").splitlines())', '.find(marker) >= 0 for line in (log or "").splitlines())'),
    ("a deployed-then-failed run without a confirmed rollback is UNKNOWN", "R2.4",
     '        return (UNKNOWN, "it deployed, then failed without a confirmed rollback")', "        return None"),
    ("an unreadable log of a deployed-then-failed run is UNKNOWN", "R2.6",
     '            return (UNKNOWN, "the job did not succeed after its deploy step, and its log is unreadable")', "            return None"),
    ("only a passed live check makes a run a deploy (SUPERSEDED runs excluded)", "a3",
     '        ok = deploy.get("conclusion") == "success" and live.get("conclusion") == "success"', '        ok = deploy.get("conclusion") == "success"'),
    ("every version of a dashboard deployment must be acknowledged", "R3.1",
     "    return bool(vs) and all(v in ack", "    return bool(vs) and any(v in ack"),
    ("an acknowledgement counts only for its own Worker", "R3.2",
     '    return bool(vs) and all(v in ack and ack[v].get("worker") == name for v in vs)', "    return bool(vs) and all(v in ack for v in vs)"),
    ("a plotnua.ie deployment must be its production run's own commit", "R3.3",
     "            if not ((m and hit[3].startswith(m.group(1))) or (rb and int(rb.group(1)) == hit[2])):", "            if False:"),
    ("plotnua.ie deployments match production jobs only", "R3.4",
     '                        and (name != "plotnua-site" or w[4] == "production")), None)', "), None)"),
    ("the founder's approval is checked for material changes", "b",
     "        if covered(live, head):\n            return", "        if True:\n            return"),
    ("the deploying run's recorded authority is consulted", "R6.2",
     "        ok, why, unreadable = run_authority(run, live, head)", "        ok, why, unreadable = False, 'not consulted', False"),
    ("an unreadable host log is reported as unreadable evidence, not as a missing approval", "R6.3",
     "            if log is None:\n                return False, f\"the host job log", "            if False:\n                return False, f\"the host job log"),
    ("a recorded material decision counts only with the founder's own review of that run", "R6.4",
     "            if not (ran and all(j.get(\"conclusion\") == \"success\" for j in ran) and founder):", "            if not ran:"),
    ("a recorded routine decision is rejected when the approval job ran", "R6.5",
     "            if ran:\n                return False, f\"run {run} recorded decision={D}", "            if False:\n                return False, f\"run {run} recorded decision={D}"),
    ("the part between the live commit and the run's own live commit must be covered", "R6.6",
     "        if anc(live, L) and anc(L, head) and covered(live, L):", "        if anc(live, L) and anc(L, head):"),
    ("a recorded line counts only when the job printed it (never the echoed script)", "R6.8",
     '    hits = [re.match(pattern, re.sub(r"^\\d{4}-\\d\\d-\\d\\dT[\\d:.]+Z ", "", line)) for line in (log or "").splitlines()]',
     "    hits = [re.search(pattern, line) for line in (log or \"\").splitlines()]"),
    ("only a push run of the deploy workflow on main can record authority", "R6.9",
     '        if (r.get("path", "").rsplit("/", 1)[-1] != SITE_WORKFLOW or r.get("head_branch") != "main" or r.get("event") != "push"',
     '        if (r.get("path", "").rsplit("/", 1)[-1] != SITE_WORKFLOW or r.get("head_branch") != "main"'),
    ("only a named historical run may count", "R7.2", "w[2] in test_runs and w[4] == \"site\"", "True and w[4] == \"site\""),
    ("the historical exception ends at the recorded public-site cutover", "R7.3", 'if name != "plotnua-site" or when >= cutover or deployment.get("source") != "wrangler":', 'if name != "plotnua-site" or False or deployment.get("source") != "wrangler":'),
    ("the historical message must match exactly", "R7.4", 're.fullmatch(r"test ([0-9a-f]{12})", msg)',
     're.search(r"test ([0-9a-f]{12})", msg)'),
    ("the historical run must be workflow_dispatch", "R7.5", 'or record.get("event") != "workflow_dispatch" or not job or job.get("name") != "site"', 'or False or not job or job.get("name") != "site"'),
    ("the historical job log must name every deployed version", "R7.6",
     "log is None or not all(v in log for v in versions)", "False"),
    ("an accepted gap must stay wholly inside its reviewed interval", "R7.8",
     't(g["from"]) <= start and end <= t(g["to"])', "True"),
    ("an approval range counts only from plotnua-site-production", "R3.6",
     '            if a.get("environment") != "plotnua-site-production" or a.get("sha") == live:', '            if a.get("sha") == live:'),
    ("a superseded run's approval carries through the range it showed", "R2.7",
     "            if (L == live or covered(live, L, depth - 1)) and (X == head or covered(X, head, depth - 1)):", "            if False:"),
    ("an approval covers only from the live commit it showed", "R2.9",
     "            if (L == live or covered(live, L, depth - 1)) and", "            if True and"),
    ("a dashboard deployment is a discrepancy unless acknowledged", "c",
     '                problems.append(f"{name}: deployment at {when:%Y-%m-%d %H:%M} UTC made from the {src}', "                (f\"{name}: deployment at {when:%Y-%m-%d %H:%M} UTC made from the {src}"),
]
MUTATIONS += [
    ("everything printed is redacted", "R5.1", "def emit(text):\n    print(redact(text))", "def emit(text):\n    print(text)"),
    ("the 32-hex shape is masked, not only the configured value", "R5.5",
     "    return HEX32.sub(MASK, text)", "    return text"),
    ("the report is redacted", "R5.2", "write_text(redact(json.dumps(report, indent=1)))", "write_text(json.dumps(report, indent=1))"),
    ("a failure message is redacted", "R5.3", '        emit(f"WORKER DEPLOY AUDIT · could not complete: {e}")',
     '        print(f"WORKER DEPLOY AUDIT · could not complete: {e}")'),
    ("a discovered account must be the only one", "R5.4", "            if len(ids) != 1:", "            if not ids:"),
    ("a manual entry must list every deployed version", "R8.2",
     "            if not vs or vs != sorted(a.get(\"version_ids\", [])):", "            if not vs:"),
    ("a manual entry counts only for its own Worker", "R8.3", "            if a.get(\"worker\") != name:", "            if False:"),
    ("a manual entry must match the deployment time", "R8.4", "            if abs((when - t(a[\"time\"])).total_seconds()) > 60:", "            if False:"),
    ("plotnua-site is never acknowledged as a manual deployment", "R8.5",
     "        if name == \"plotnua-site\" or deployment.get(\"source\") not in WORKFLOW_SOURCES:",
     "        if deployment.get(\"source\") not in WORKFLOW_SOURCES:"),
]
for label, key, old, new in MUTATIONS:
    n = SRC.count(old)
    if n != 1:
        check(f"M  [{key}] {label}: guard text found once in the audit", False, f"found {n} times: {old!r}")
        continue
    try:
        ok, _ = CASES[key][1](load_src(SRC.replace(old, new)))
    except Exception:   # noqa: BLE001 (a crash of the mutated audit also counts as the case failing)
        ok = False
    check(f"M  [{key}] {label}: removing the guard makes the case fail", not ok, "the case still passed without the guard")

print(f"WORKER DEPLOY AUDIT PROOF · {sum(P)} passed, {len(P) - sum(P)} failed")
sys.exit(0 if all(P) else 1)
