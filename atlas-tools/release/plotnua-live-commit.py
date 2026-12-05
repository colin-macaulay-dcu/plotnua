#!/usr/bin/env python3
"""WHICH COMMIT DOES THE plotnua-site PRODUCTION WORKER SERVE NOW? (4 Dec 2026, #149 assurance review, weakness 2)

    python3 atlas-tools/release/plotnua-live-commit.py        (in plotnua-site-deploy.yml, host job; reads GitHub)

Prints one line per production run examined, then LIVE=<40-hex commit> or LIVE=unknown. LIVE is the commit of the
newest push run of plotnua-site-deploy.yml on main whose production job ACTUALLY DEPLOYED. It replaces "the newest
run whose production job concluded success", which also counted a SUPERSEDED job: the stale-candidate guard makes such
a job succeed although it deploys nothing, so the commit read as live was newer than the one served, and the deploy
authority then judged a range narrower than the real one (a fail-open error).

A production job deployed only if ALL of this holds (GitHub's step records, not its log):
  - its deploy step ("Record the version live now ...") concluded success, AND
  - its live check ("Live check ...") concluded success: that step runs only when the deploy step set deployed=true,
    and a failed live check rolls back and fails the job;
  - and, where its log can be read, the job did not itself print a SUPERSEDED line (a contradiction is UNKNOWN).
It did not deploy if the job was skipped or cancelled before deploying, its deploy step did not succeed, or its deploy
step succeeded but it printed "SUPERSEDED during the checks" and its live check was skipped.

Markers are matched only on lines the job PRINTED. GitHub copies each step's script into the job log (in colour
codes), and the script contains every marker; such echo lines never count (the fail-open bug found in #149).

FAIL CLOSED. Anything else is UNKNOWN and ends with LIVE=unknown, which the workflow turns into a MATERIAL decision
(the founder's approval in plotnua-site-production), never "routine": an unreadable GitHub record, a production job
without step records, a deploy step that succeeded with a missing or contradictory live check, a superseded-during-
the-checks job whose log is unreadable or does not say so, a job that deployed and then failed without a confirmed
rollback, or a full page of runs none of which deployed. Only when GitHub's whole run list is read (a short page)
and no run ever deployed is the A4-verified baseline (flags.json plotnua_worker_baseline) the live commit.
Logs are public: prints commits, run ids and reasons only.
"""
import json, os, re, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = os.environ.get("GITHUB_REPOSITORY", "colin-macaulay-dcu/plotnua")
WORKFLOW = "plotnua-site-deploy.yml"
PER_PAGE = 100
SHA = re.compile(r"^[0-9a-f]{40}$")
DEPLOYED, NONE, UNKNOWN = "deployed", "none", "unknown"
TIMEOUT = 120


def gh(path):
    r = subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=TIMEOUT)
    if r.returncode:
        raise RuntimeError("GitHub API %s unreadable" % path.split("?")[0])
    return json.loads(r.stdout)


def job_log(job_id):
    """The job's raw log, or None if it cannot be read."""
    r = subprocess.run(["gh", "api", f"repos/{REPO}/actions/jobs/{job_id}/logs"], capture_output=True, text=True,
                       timeout=TIMEOUT)
    return r.stdout if r.returncode == 0 else None


def said(log, marker):
    """Did the job itself print a line starting with `marker`? Echoed script lines (colour codes) never count."""
    return any(re.sub(r"^\d{4}-\d\d-\d\dT[\d:.]+Z ", "", line).startswith(marker) for line in (log or "").splitlines())


def step(job, prefix):
    return next((s for s in job.get("steps") or [] if s.get("name", "").startswith(prefix)), None)


def effect(job):
    """(DEPLOYED | NONE | UNKNOWN, reason) for one production job (one attempt)."""
    c = job.get("conclusion")
    if c in (None, "skipped"):
        return NONE, "production job did not run"
    if not job.get("steps"):
        return UNKNOWN, "production job has no step records"
    deploy, live = step(job, "Record the version live now"), step(job, "Live check")
    if deploy is None or live is None:
        return UNKNOWN, "production job lacks its deploy or live-check step record"
    dc, lc = deploy.get("conclusion"), live.get("conclusion")
    if dc != "success":
        if dc in ("skipped", "failure", "cancelled", None) and lc in ("skipped", None):
            return NONE, f"deploy step {dc or 'did not run'}: nothing deployed"
        return UNKNOWN, f"deploy step {dc}, live check {lc}: contradictory step records"
    if c == "success":
        if lc == "success":
            log = job_log(job["id"])
            if log is not None and said(log, "SUPERSEDED"):
                return UNKNOWN, "live check passed but the job printed SUPERSEDED: contradictory"
            return DEPLOYED, "deploy step and live check succeeded"
        if lc == "skipped":
            log = job_log(job["id"])
            if log is None:
                return UNKNOWN, "deploy step succeeded, live check skipped, log unreadable"
            if said(log, "SUPERSEDED during the checks"):
                return NONE, "superseded during the checks: nothing deployed"
            return UNKNOWN, "deploy step succeeded, live check skipped, and the job did not print SUPERSEDED"
        return UNKNOWN, f"job succeeded with live check {lc}: contradictory"
    # the job did not succeed although its deploy step did: only a confirmed automatic rollback restores the old version
    log = job_log(job["id"])
    if log is None:
        return UNKNOWN, "deployed, then failed; log unreadable"
    if said(log, "SUPERSEDED during the checks"):
        return NONE, "superseded during the checks: nothing deployed"
    if said(log, "Rolled back to") and not said(log, "ROLLBACK FAILED"):
        return NONE, "deployed, failed its live check and was rolled back"
    return UNKNOWN, "deployed, then failed without a confirmed rollback"


def live_commit():
    """(sha or None, lines). None means the live commit cannot be determined (fail closed)."""
    lines = []
    runs = gh(f"repos/{REPO}/actions/workflows/{WORKFLOW}/runs?branch=main&event=push&status=success&per_page={PER_PAGE}")
    runs = runs.get("workflow_runs")
    if not isinstance(runs, list):
        return None, ["run list unreadable"]
    for r in runs:
        if (r.get("head_branch") != "main" or r.get("event") != "push"
                or (r.get("path") or "").rsplit("/", 1)[-1] != WORKFLOW or not SHA.match(r.get("head_sha") or "")):
            continue
        jobs = gh(f"repos/{REPO}/actions/runs/{r['id']}/jobs?filter=all&per_page=100").get("jobs")
        if not isinstance(jobs, list):
            return None, lines + [f"run {r['id']}: job list unreadable"]
        results = [effect(j) for j in jobs if j.get("name") == "production"]
        if not results:
            lines.append(f"run {r['id']}  {r['head_sha'][:12]}  no production job")
            continue
        for kind, why in results:
            lines.append(f"run {r['id']}  {r['head_sha'][:12]}  {kind:8}  {why}")
        if any(k == UNKNOWN for k, _ in results):
            return None, lines + [f"run {r['id']}: whether it deployed cannot be determined"]
        if any(k == DEPLOYED for k, _ in results):
            return r["head_sha"], lines
    if len(runs) >= PER_PAGE:
        return None, lines + [f"none of the latest {PER_PAGE} successful runs deployed: older record not read"]
    base = json.load(open(HERE / "flags.json")).get("plotnua_worker_baseline", "")
    if not SHA.match(base):
        return None, lines + ["no production run ever deployed and the A4 baseline is missing"]
    return base, lines + ["no production run ever deployed: the A4-verified baseline (flags.json)"]


def main():
    try:
        sha, lines = live_commit()
    except Exception as e:   # an unreadable record never makes the change routine
        sha, lines = None, [f"record unreadable ({e})"]
    for l in lines:
        print(l)
    print(f"LIVE={sha}" if sha else "LIVE=unknown")
    return 0


if __name__ == "__main__":
    sys.exit(main())
