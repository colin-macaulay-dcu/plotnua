#!/usr/bin/env python3
"""Proof of worker-release-wait.py (7 Dec 2026): the release waits for the plotnua-site Worker, never for GitHub Pages.

    python3 atlas-tools/release/prove-worker-release-wait.py

A scripted stand-in replaces GitHub (runs, jobs, approvals, main and the live-commit verification), so nothing here
reads GitHub, Cloudflare or plotnua.ie. Time is simulated: each poll advances the clock, nothing sleeps.
Regression: "Release to production" runs 47706855231 and 47714163602 (6 Dec 2026), whose Worker deploy runs
47707866630 and 47714342074 were still waiting for approval in plotnua-site-production when the live check failed.
"""
import contextlib, importlib.util, io, os, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("wrw", HERE / "worker-release-wait.py")
W = importlib.util.module_from_spec(spec)
spec.loader.exec_module(W)

A, B, C = "a" * 40, "b" * 40, "c" * 40
fails = 0


def ok(name, cond):
    global fails
    print("  %s  %s" % ("PASS" if cond else "FAIL", name))
    fails += 0 if cond else 1


def run(rid, sha, **kw):
    return dict({"id": rid, "head_sha": sha, "event": "push", "head_branch": "main",
                 "path": ".github/workflows/plotnua-site-deploy.yml"}, **kw)


def job(name, status="completed", conclusion="success"):
    return {"name": name, "status": status, "conclusion": conclusion if status == "completed" else None}


class Fake:
    """frames: list of dicts (one per poll; the last repeats): runs, jobs, approvals, main, live, effect."""

    def __init__(self, frames, live=(None, ["no record"])):
        self.frames, self.i, self._live, self.calls = frames, 0, live, []

    def f(self):
        return self.frames[min(self.i, len(self.frames) - 1)]

    def runs(self):
        fr = self.f()
        if fr.get("error"):
            raise RuntimeError("GitHub API unreadable")
        return fr.get("runs", [])

    def jobs(self, rid):
        self.calls.append(("jobs", rid))
        return self.f().get("jobs", {}).get(rid, [])

    def approvals(self, rid):
        return self.f().get("approvals", [])

    def main_head(self):
        return self.f().get("main", "")

    def live_commit(self):
        return self.f().get("live", self._live)

    def effect(self, j):
        return self.f().get("effect", ("deployed", "deploy step and live check succeeded"))


def go(frames, sha=A, extra=(), minutes=2, poll=30, env=None, live=(None, ["no record"])):
    gh = Fake(frames, live)
    t = [0.0]

    def clock():
        return t[0]

    def sleep(s):
        t[0] += s
        gh.i += 1
    out = io.StringIO()
    old = dict(os.environ)
    os.environ.update({"WORKER_WAIT_MINUTES": str(minutes), "WORKER_POLL_SECONDS": str(poll)})
    os.environ.update(env or {})
    os.environ.pop("GITHUB_STEP_SUMMARY", None)
    try:
        with contextlib.redirect_stdout(out):
            rc = W.main([sha, *extra], gh=gh, clock=clock, sleep=sleep)
    finally:
        os.environ.clear(); os.environ.update(old)
    return rc, out.getvalue(), gh


LINK = "https://github.com/colin-macaulay-dcu/plotnua/actions/runs/101"
WAITING = [job("host"), job("approval", "waiting"), job("production", "pending")]
APPROVED_RUNNING = [job("host"), job("approval"), job("production", "in_progress")]
DONE = [job("host"), job("approval"), job("production")]
ROUTINE = [job("host"), job("approval", "completed", "skipped"), job("production")]

# 1 pending approval: the exact run's link is surfaced once; at the deadline the outcome is "pending" (exit 3)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: WAITING}, "main": A}], minutes=2)
ok("pending approval: exit 3, WORKER=pending", rc == 3 and o.strip().endswith("WORKER=pending"))
ok("pending approval: the direct plotnua-site-production link of the exact run is shown, once",
   o.count("WORKER APPROVAL NEEDED") == 1 and LINK in o and "plotnua-site-production" in o and "::notice" in o)
ok("pending approval is not reported as a failed deploy or a content failure", "FAILED" not in o and "failed" not in o.split("WORKER=")[-1])
# 2 approval then successful deployment; the existing live-commit verification must read the exact commit
rc, o, gh = go([{"runs": [run(101, A)], "jobs": {101: WAITING}, "main": A},
                {"runs": [run(101, A)], "jobs": {101: APPROVED_RUNNING}, "main": A},
                {"runs": [run(101, A)], "jobs": {101: DONE}, "main": A, "live": (A, ["run 101 deployed"])}], minutes=10)
ok("approved and deployed: exit 0 only once plotnua-live-commit reads LIVE = the exact commit", rc == 0 and "WORKER=live" in o)
# GitHub can record the deploy and live-check steps before its deployments API exposes that same run as the newest
# live deployment.  This is the production race from run 48427066671: the old live commit must be retried, not treated
# as an immediate release failure.
rc, o, _ = go([{"runs": [run(106, A)], "jobs": {106: DONE}, "main": A,
                "effect": ("deployed", "deploy step and live check succeeded"), "live": (B, ["old live record"])},
               {"runs": [run(106, A)], "jobs": {106: DONE}, "main": A,
                "effect": ("deployed", "deploy step and live check succeeded"), "live": (A, ["run 106 deployed"])}],
              minutes=5)
ok("deployed job with a briefly stale live record is retried until the exact commit is visible",
   rc == 0 and "live record still reads" in o and "WORKER=live" in o)
# GitHub's jobs endpoint may report a green production job a poll before its final step records settle.  That is not a
# failed deploy: keep polling and still require the independent live-commit record before accepting it.
rc, o, _ = go([{"runs": [run(104, A)], "jobs": {104: DONE}, "main": A,
                "effect": ("none", "deploy step did not run: nothing deployed"), "live": (B, ["old live record"])},
               {"runs": [run(104, A)], "jobs": {104: DONE}, "main": A,
                "effect": ("deployed", "deploy step and live check succeeded"), "live": (A, ["run 104 deployed"])}], minutes=5)
ok("green job with temporarily stale step records is retried, then confirmed by the exact live commit",
   rc == 0 and "still settling" in o and "WORKER=live" in o)
rc, o, _ = go([{"runs": [run(105, A)], "jobs": {105: DONE}, "main": A,
                "effect": ("none", "deploy step did not run: nothing deployed"), "live": (A, ["run 105 deployed"])}])
ok("green job with stale steps is accepted only when the independent live record already names the exact commit",
   rc == 0 and "WORKER=live" in o)
rc, o, _ = go([{"runs": [run(102, A)], "jobs": {102: ROUTINE}, "main": A, "live": (A, [])}])
ok("routine or already-approved deploy (approval job skipped): live without waiting, no approval notice", rc == 0 and "APPROVAL NEEDED" not in o)
# 3 the commit is matched exactly; the newest run for it counts
rc, o, gh = go([{"runs": [run(90, B), run(101, A), run(103, A)], "jobs": {103: DONE, 101: WAITING, 90: DONE}, "main": A,
                 "live": (A, [])}])
ok("only runs for the exact commit count, and the newest of them", rc == 0 and ("jobs", 103) in gh.calls and ("jobs", 90) not in gh.calls)
rc, o, _ = go([{"runs": [run(90, B)], "jobs": {90: DONE}, "main": A, "live": (B, [])}], minutes=1)
ok("no run for the exact commit within the window: unknown (exit 7), never live", rc == 7)
# 4 rejected or cancelled approval
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: [job("host"), job("approval", "completed", "failure"), job("production", "completed", "skipped")]},
                "approvals": [{"state": "rejected", "environments": [{"name": "plotnua-site-production"}], "user": {"login": "founder"}}], "main": A}])
ok("rejected in plotnua-site-production: exit 4, distinct from a failed deploy", rc == 4 and "WORKER=rejected" in o and "rejected by founder" in o)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: [job("host"), job("approval", "completed", "cancelled"), job("production", "completed", "skipped")]}, "main": A}])
ok("approval cancelled without approving: exit 4 (not approved)", rc == 4)
# 5 stale commit: main moved while the approval waited, or the production job was superseded/cancelled
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: WAITING}, "main": B}])
ok("stale commit (main moved while the approval waited): superseded (exit 6), and no approval link is offered for it", rc == 6 and "APPROVAL NEEDED" not in o)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: [job("host"), job("approval"), job("production", "completed", "cancelled")]}, "main": B}])
ok("production job cancelled by a newer push (concurrency): superseded (exit 6)", rc == 6)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: DONE}, "main": B, "effect": ("none", "superseded during the checks: nothing deployed")}])
ok("stale-candidate guard inside the Worker job: superseded (exit 6)", rc == 6)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: DONE}, "main": B, "effect": ("none", "deploy step skipped: nothing deployed")}])
ok("fresh-guard skip with main moved: superseded, not failed", rc == 6)
# 6 deployment failure
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: [job("host"), job("approval"), job("production", "completed", "failure")]}, "main": A,
                "effect": ("none", "deployed, failed its live check and was rolled back")}])
ok("Worker job deployed, failed its own live check and rolled itself back: failed (exit 5)", rc == 5 and "WORKER=failed" in o)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: [job("host"), job("approval"), job("production", "completed", "failure")]}, "main": A,
                "effect": ("none", "deploy step failure: nothing deployed")}])
ok("Worker deploy step failed: failed (exit 5)", rc == 5)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: [job("host", "completed", "failure")]}, "main": A}])
ok("Worker run stopped in its host/authority job: failed (exit 5)", rc == 5)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: [job("host"), job("approval"), job("production", "completed", "failure")]}, "main": A,
                "effect": ("unknown", "deployed, then failed without a confirmed rollback")}])
ok("deployed then failed without a confirmed rollback: unknown (exit 7), never live", rc == 7)
# 7 the live-commit verification is required, not just a green job
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: DONE}, "main": A, "live": (C, ["run 99 deployed"])}])
ok("job green but plotnua-live-commit reads another commit (main unchanged): unknown (exit 7), never live", rc == 7)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: DONE}, "main": A, "live": (None, ["record unreadable"])}])
ok("job green but the live commit is unreadable: unknown (exit 7)", rc == 7)
rc, o, _ = go([{"runs": [run(101, A)], "jobs": {101: DONE}, "main": B, "live": (B, [])}])
ok("job green but the Worker already serves a newer main: superseded (exit 6)", rc == 6)
# 8 read errors are retried within the window
rc, o, _ = go([{"error": True}, {"runs": [run(101, A)], "jobs": {101: DONE}, "main": A, "live": (A, [])}], minutes=5)
ok("an unreadable record is retried, then the deploy is confirmed", rc == 0)
rc, o, _ = go([{"error": True}], minutes=1)
ok("a record unreadable for the whole window: unknown (exit 7)", rc == 7)
# 9 automatic rollback
rc, o, gh = go([{"runs": []}], extra=["--rollback-of", B], live=(C, ["run 50 deployed"]))
ok("rollback: the Worker never served the failed release -> no Worker deploy needed (exit 10), no run is awaited",
   rc == 10 and "WORKER=not-needed" in o and gh.calls == [])
rc, o, _ = go([{"runs": [run(201, A)], "jobs": {201: WAITING}, "main": A, "live": (B, [])},
               {"runs": [run(201, A)], "jobs": {201: DONE}, "main": A, "live": (A, [])}], extra=["--rollback-of", B], live=(B, []), minutes=5)
ok("rollback: the Worker served the failed release -> the revert's own Worker deploy (approval) is awaited and verified", rc == 0 and "APPROVAL NEEDED" in o)
rc, o, _ = go([{"runs": [run(201, A)], "jobs": {201: WAITING}, "main": A}], extra=["--rollback-of", B], live=(None, ["unreadable"]))
ok("rollback: live commit unknown -> fail closed: wait for the revert's Worker deploy (pending here, exit 3)", rc == 3)
# 10 usage
ok("usage: a short or missing commit is refused (exit 2)", W.main(["abc"], gh=Fake([{}])) == 2 and W.main([], gh=Fake([{}])) == 2)
ok("usage: --rollback-of needs a full commit", W.main([A, "--rollback-of", "xyz"], gh=Fake([{}])) == 2)
# 11 pre-rollback snapshot: actual successful deployment AND exact independent live/main record required.
def rec(**kw):
    frame = {"runs": [run(101,A)], "jobs": {101: DONE}, "main": A, "live":(A,[]) }
    frame.update(kw)
    return go([frame], extra=["--reconcile"])[0]
ok("reconcile: exact actual deploy and exact live commit -> healthy candidate for full health check", rec()==0)
ok("reconcile: green skipped wrapper never counts as deployment", rec(effect=("none","superseded during the checks"))==6)
ok("reconcile: green job missing deploy records is unknown even if old live record names SHA", rec(effect=("unknown","missing records"))==7)
ok("reconcile: independent live commit mismatch is unknown", rec(live=(B,[]))==7)
ok("reconcile: main advanced is superseded", rec(main=B)==6)
ok("reconcile: unreadable API is unknown", rec(error=True)==7)
ok("reconcile: exact run missing is unknown", rec(runs=[run(103,B)])==7)
ok("reconcile: in-progress production is pending", rec(jobs={101:APPROVED_RUNNING})==3)
ok("reconcile: pending approval is pending", rec(jobs={101:WAITING})==3)
ok("reconcile: explicit terminal Worker failed deploy remains rollback eligible", rec(jobs={101:[job("host"),job("approval"),job("production","completed","failure")]}, effect=("none","deploy step failed"),live=(B,[]))==5)
ok("reconcile: failed retry cannot override an independently live original SHA", rec(jobs={101:[job("host"),job("approval"),job("production","completed","failure")]}, effect=("none","deploy step failed"),live=(A,[]))==7)
ok("reconcile: failed retry with unknown current live record cannot authorize rollback", rec(jobs={101:[job("host"),job("approval"),job("production","completed","failure")]}, effect=("none","deploy step failed"),live=(None,[]))==7)
ok("reconcile: ambiguous failed deploy stays unknown", rec(jobs={101:[job("host"),job("approval"),job("production","completed","failure")]}, effect=("unknown","rollback failed"))==7)
ok("reconcile: explicit rejection remains rollback eligible", rec(jobs={101:[job("host"),job("approval","completed","failure"),job("production","completed","skipped")]},live=(B,[]))==4)
# Run the real health-check entrypoint without external requests. Verify the
# production opt-in exit contract, independent of the legacy scheduled consumer.
import json, runpy, tempfile, urllib.parse, urllib.request
from unittest.mock import patch
def health_run(mode, opt=True):
    class Response:
        def __init__(self,status,body=b"",headers=None):
            self.status,self.body,self.headers=status,body,headers or {}
        def read(self): return self.body
        def __enter__(self): return self
        def __exit__(self,*args): return False
    class Opener:
        def open(self,req,timeout=0):
            u=urllib.parse.urlsplit(req.full_url)
            if u.path=="/contact.html" and mode=="unreadable":
                raise OSError("fixture: socket unreadable")
            if u.path=="/contact.html" and mode=="bad":
                return Response(500,b"failure")
            if u.hostname=="plotart-studio.colin-a41.workers.dev":
                return Response(302,b"",{"Location":"https://fixture.cloudflareaccess.com/"})
            if u.hostname=="plotnua-ideas.colin-a41.workers.dev":
                return Response(405 if req.method=="GET" else 403 if req.headers.get("Origin")=="https://evil.example" else 503)
            if u.path in ("/discoveries","/discoveries.html"):
                return Response(301,b"",{"Location":"https://plotnua.ie/#discover"})
            return Response(200,b"PlotNua PlotArt Privacy Terms What Could Your Property Do?")
    previous=Path.cwd()
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/"atlas-tools"/"release"
        path.mkdir(parents=True)
        (path/"flags.json").write_text(json.dumps({"plotart_address":"plotnua.ie","ideas_submissions_open":False}))
        try:
            os.chdir(d)
            args=[str(HERE/"site-health.py")]+(["--distinguish-unresolved"] if opt else [])
            with patch.object(sys,"argv",args), patch.object(urllib.request,"build_opener",lambda *a:Opener()), patch("time.sleep",lambda n:None), contextlib.redirect_stdout(io.StringIO()):
                try: runpy.run_path(str(HERE/"site-health.py"),run_name="__main__")
                except SystemExit as exc: return exc.code
        finally:
            os.chdir(previous)
ok("real health entrypoint: completed healthy response exits 0",health_run("healthy")==0)
ok("real health entrypoint: completed observed failure exits 20",health_run("bad")==20)
ok("real health entrypoint: unreadable network exits unresolved 21",health_run("unreadable")==21)
ok("real health entrypoint: legacy invocation retains failure exit 1",health_run("bad",False)==1)
src = (HERE / "worker-release-wait.py").read_text()
ok("read-only: it never deploys, approves, dispatches or pushes", not any(k in src for k in
   ("pending_deployments", "wrangler", "workflow run", "dispatches", "git push", "-X POST", "method=\"POST\"")))

print("\nWORKER RELEASE WAIT PROOF · %s · %d failed" % ("OK" if fails == 0 else "FAIL", fails))
sys.exit(1 if fails else 0)
