#!/usr/bin/env python3
"""PlotNua · wait until the plotnua-site Worker serves a released commit (release automation, 7 Dec 2026).

    python3 atlas-tools/release/worker-release-wait.py <released commit> [--rollback-of <failed release>]

Why (regression: "Release to production" runs 47706855231 and 47714163602, 6 Dec 2026): since hosting migration A5
(flags.json "plotnua_host": "worker") plotnua.ie is served by the plotnua-site Worker, which goes live only through its
own production job in plotnua-site-deploy.yml (started by the push of main). A MATERIAL range waits there for the
founder in plotnua-site-production. promote.sh waited for GitHub Pages instead, so the live check compared the new
commit with a Worker still serving the old files, failed, and rolled back a release that had never been deployed.

What it does, read-only (GitHub's own run, job and approval records; it deploys, approves and pushes nothing):
  1. finds the push run of plotnua-site-deploy.yml on main for EXACTLY <released commit>;
  2. while its "approval" job waits in plotnua-site-production, prints the direct approval link (the run page, where
     "Review deployments" is), once, and keeps waiting until WORKER_WAIT_MINUTES (default 30) have passed;
  3. reads the outcome of its "production" job with the same rules plotnua-live-commit.py uses (deployed / did not
     deploy / unknown, fail closed);
  4. once it deployed, runs the existing live-commit verification (plotnua-live-commit.py) and requires LIVE to be
     exactly <released commit>.
Only then does promote.sh purge the changed pages and run the unchanged byte-for-byte live check (H5).

--rollback-of <failed release>: for an automatic rollback (a revert whose content equals the commit before the failed
release). If the Worker never served the failed release (live commit known and different), the rollback needs no
Worker deploy: the site still serves the earlier content and the byte-for-byte check of the revert decides (exit 10).
If the Worker did serve it, or the live commit cannot be read, the revert's own Worker deploy is waited for as above.

Exit codes (one line "WORKER=<word>" is printed last):
  0  live        the Worker deployed <released commit> and plotnua-live-commit.py reads it as live
  10 not-needed  (rollback only) the Worker never served the failed release; the live check decides
  3  pending     the founder's approval in plotnua-site-production was still waiting when the time ran out
  4  rejected    the deploy was rejected (or its approval cancelled) in plotnua-site-production
  5  failed      the Worker production job ran but did not deploy (deploy failed, or its own live check rolled it back)
  6  superseded  main moved on: the stale-candidate guard (or GitHub's concurrency) replaced this deploy
  7  unknown     no run found in time, a record unreadable or contradictory, or the live commit is another commit
Pending, rejected, failed and superseded are NOT live-content failures; promote.sh reports them as such.
Env: GH_TOKEN (actions: read), GITHUB_REPOSITORY, WORKER_WAIT_MINUTES (default 30), WORKER_POLL_SECONDS (default 30).
Logs are public: prints commits, run ids, links and reasons only.
"""
import importlib.util, json, os, re, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = os.environ.get("GITHUB_REPOSITORY", "colin-macaulay-dcu/plotnua")
SERVER = os.environ.get("GITHUB_SERVER_URL", "https://github.com")
WORKFLOW = "plotnua-site-deploy.yml"
APPROVAL_ENV = "plotnua-site-production"
SHA = re.compile(r"^[0-9a-f]{40}$")
CODES = {"live": 0, "not-needed": 10, "pending": 3, "rejected": 4, "failed": 5, "superseded": 6, "unknown": 7}

_spec = importlib.util.spec_from_file_location("plotnua_live_commit", HERE / "plotnua-live-commit.py")
LC = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(LC)


class GitHub:
    """GitHub's records, read with `gh api`. prove-worker-release-wait.py replaces this with a scripted stand-in."""

    def api(self, path):
        r = subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=120)
        if r.returncode:
            raise RuntimeError("GitHub API %s unreadable" % path.split("?")[0])
        return json.loads(r.stdout)

    def runs(self):
        # no head_sha/branch server filter (unreliable, see promote-after-gate.sh): the commit is matched locally
        return self.api(f"repos/{REPO}/actions/workflows/{WORKFLOW}/runs?event=push&per_page=50").get("workflow_runs")

    def jobs(self, run_id):
        return self.api(f"repos/{REPO}/actions/runs/{run_id}/jobs?filter=latest&per_page=100").get("jobs")

    def approvals(self, run_id):
        return self.api(f"repos/{REPO}/actions/runs/{run_id}/approvals")

    def main_head(self):
        r = subprocess.run(["git", "ls-remote", f"{SERVER}/{REPO}", "refs/heads/main"], capture_output=True, text=True,
                           timeout=60)
        return r.stdout.split("\t")[0] if r.returncode == 0 else ""

    def live_commit(self):
        """(sha or None, lines): the existing live-commit verification, plotnua-live-commit.py."""
        try:
            return LC.live_commit()
        except Exception as e:   # noqa: BLE001 - unreadable record: unknown, never live
            return None, ["record unreadable (%s)" % e]

    def effect(self, job):
        return LC.effect(job)


def summary(line):
    p = os.environ.get("GITHUB_STEP_SUMMARY")
    if p:
        with open(p, "a", encoding="utf-8") as f:
            f.write(line + "\n")


def finish(word, why):
    print("%s: %s" % (word.upper(), why))
    print("WORKER=%s" % word)
    return CODES[word]


def find_run(gh, sha):
    runs = gh.runs()
    if not isinstance(runs, list):
        raise RuntimeError("run list unreadable")
    mine = [r for r in runs if r.get("head_sha") == sha and r.get("event") == "push" and r.get("head_branch") == "main"
            and (r.get("path") or "").rsplit("/", 1)[-1] == WORKFLOW]
    return max(mine, key=lambda r: r.get("id", 0)) if mine else None


def rejected(gh, run_id):
    """'rejected' if the founder rejected this run in plotnua-site-production, else None."""
    for a in gh.approvals(run_id) or []:
        if a.get("state") == "rejected" and any(e.get("name") == APPROVAL_ENV for e in a.get("environments") or []):
            return "rejected by %s" % ((a.get("user") or {}).get("login") or "a reviewer")
    return None


def wait(sha, gh, minutes, poll, clock=time.monotonic, sleep=time.sleep):
    deadline = clock() + minutes * 60
    told, last = False, None
    while True:
        say, waiting_approval = None, False
        try:
            run = find_run(gh, sha)
            if run is None:
                say = "no plotnua-site-deploy push run for %s yet" % sha[:12]
            else:
                link = "%s/%s/actions/runs/%s" % (SERVER, REPO, run["id"])
                jobs = {j.get("name"): j for j in gh.jobs(run["id"]) or []}
                host, appr, prod = jobs.get("host"), jobs.get("approval"), jobs.get("production")
                if host and host.get("status") == "completed" and host.get("conclusion") != "success":
                    return finish("failed", "the Worker deploy run %s stopped in its host/authority job (%s): %s"
                                  % (run["id"], host.get("conclusion"), link))
                why = rejected(gh, run["id"])
                if why:
                    return finish("rejected", "the Worker deploy of %s was %s in %s: %s"
                                  % (sha[:12], why, APPROVAL_ENV, link))
                if appr and appr.get("status") == "completed" and appr.get("conclusion") in ("failure", "cancelled"):
                    return finish("rejected", "the approval job in %s ended %s without an approval: %s"
                                  % (APPROVAL_ENV, appr.get("conclusion"), link))
                if prod and prod.get("status") == "completed":
                    c = prod.get("conclusion")
                    if c == "cancelled":
                        return finish("superseded", "the Worker production job was cancelled (a newer push to main "
                                      "replaced it): %s" % link)
                    if c == "skipped":
                        return finish("unknown", "the Worker production job was skipped: %s" % link)
                    kind, why = gh.effect(prod)
                    if kind == "deployed":
                        live, lines = gh.live_commit()
                        for line in lines:
                            print("  " + line)
                        if live == sha:
                            summary("- Worker deploy [run %s](%s): plotnua.ie serves `%s` (plotnua-live-commit.py)"
                                    % (run["id"], link, sha[:12]))
                            return finish("live", "the Worker deployed %s and plotnua-live-commit.py reads LIVE=%s"
                                          % (sha[:12], live[:12]))
                        if live and gh.main_head() not in ("", sha):
                            return finish("superseded", "the Worker now serves %s: main moved on" % live[:12])
                        # The production job and its live check can be recorded a few seconds before the deployments
                        # API used by plotnua-live-commit.py exposes that same job as the newest live deployment.  A
                        # different live commit while main still names this candidate is therefore inconclusive, not
                        # an immediate failure: keep polling until the independent live record catches up or the
                        # normal deadline fails closed.
                        say = "run %s: deployed; live record still reads %s, waiting for %s" % \
                              (run["id"], (live or "unknown")[:12], sha[:12])
                        if clock() >= deadline:
                            return finish("unknown", "the Worker job deployed, but the live commit still reads %s, "
                                          "not %s, after %d minutes"
                                          % ((live or "unknown")[:12], sha[:12], minutes))
                        if say != last:
                            print("  waiting: " + say)
                            last = say
                        sleep(poll)
                        continue
                    # GitHub can expose a successful job before its final step records have settled.  In that brief
                    # window effect() sees no deploy step and used to declare a false failure, even though the same
                    # job's deploy and live-check steps appeared moments later.  A green job is not enough to prove a
                    # deployment, but it is enough to keep polling: accept only the independent live-commit record.
                    if c == "success" and kind in ("none", "unknown"):
                        head = gh.main_head()
                        if "superseded" in why or (kind == "none" and head not in ("", sha)):
                            return finish("superseded", "%s (main moved on): %s" % (why, link))
                        live, lines = gh.live_commit()
                        for line in lines:
                            print("  " + line)
                        if live == sha:
                            summary("- Worker deploy [run %s](%s): plotnua.ie serves `%s` (live record settled before "
                                    "the job-step record)" % (run["id"], link, sha[:12]))
                            return finish("live", "the successful Worker job's step record was still settling, but "
                                          "plotnua-live-commit.py reads LIVE=%s" % live[:12])
                        say = "run %s: production succeeded; deployment step record is still settling (%s)" % \
                              (run["id"], why)
                        # Do not classify this as failed.  Re-read the job and live record on the next poll; if they
                        # never become conclusive, the normal deadline below fails closed as unknown.
                        if clock() >= deadline:
                            return finish("unknown", "the Worker production job succeeded, but its deployment record "
                                          "did not settle after %d minutes (%s)" % (minutes, why))
                        if say != last:
                            print("  waiting: " + say)
                            last = say
                        sleep(poll)
                        continue
                    if "superseded" in why or (kind == "none" and gh.main_head() not in ("", sha)):
                        return finish("superseded", "%s (main moved on): %s" % (why, link))
                    if kind == "none":
                        return finish("failed", "the Worker production job did not deploy (%s): %s" % (why, link))
                    return finish("unknown", "%s: %s" % (why, link))
                head = gh.main_head()
                if head and head != sha and not (prod and prod.get("status") == "in_progress"):
                    return finish("superseded", "main is now %s; %s will not be deployed by its own run (%s)"
                                  % (head[:12], sha[:12], link))
                waiting_approval = bool(appr and appr.get("status") in ("waiting", "queued", "pending", "requested"))
                if waiting_approval and not told:
                    told = True
                    msg = ("plotnua.ie is served by the plotnua-site Worker: its deploy of %s WAITS FOR THE FOUNDER in %s. "
                           "Approve it here (Review deployments): %s" % (sha[:12], APPROVAL_ENV, link))
                    print("::notice title=Worker approval needed::" + msg)
                    print("WORKER APPROVAL NEEDED: " + msg)
                    summary("- **Worker deploy waits for approval in `%s`:** [run %s](%s) (commit `%s`)"
                            % (APPROVAL_ENV, run["id"], link, sha[:12]))
                state = "approval %s" % appr.get("status") if appr and appr.get("status") != "completed" else \
                        "production %s" % (prod.get("status") if prod else "not started")
                say = "run %s: %s" % (run["id"], state)
        except Exception as e:   # noqa: BLE001 - a read error is retried until the deadline, then reported as unknown
            say = "record unreadable (%s)" % e
        if say != last:
            print("  waiting: " + say)
            last = say
        if clock() >= deadline:
            if waiting_approval:
                return finish("pending", "the founder's approval in %s was still waiting after %d minutes (%s)"
                              % (APPROVAL_ENV, minutes, say))
            return finish("unknown", "nothing conclusive after %d minutes (%s)" % (minutes, say))
        sleep(poll)


def reconcile(sha, gh):
    """Single read before committing a gated revert. A green wrapper alone never counts."""
    def terminal(word, why):
        # A failed/rejected latest attempt may be a retry of a commit that
        # actually deployed earlier. Do not let a later failure override an
        # independent live record of that exact SHA (or unknown live state).
        live, lines = gh.live_commit()
        for line in lines:
            print("  " + line)
        if not live or live == sha:
            return finish("unknown", "terminal attempt does not establish that the original commit is not live")
        return finish(word, why)

    try:
        if gh.main_head() != sha:
            return finish("superseded", "main no longer names the original release")
        run = find_run(gh, sha)
        if run is None:
            return finish("unknown", "no exact production run record yet")
        jobs = gh.jobs(run["id"])
        if not isinstance(jobs, list):
            return finish("unknown", "job records unreadable")
        by_name = {j.get("name"): j for j in jobs}
        host, appr, prod = by_name.get("host"), by_name.get("approval"), by_name.get("production")
        if prod and prod.get("status") != "completed":
            return finish("pending", "exact Worker production still running")
        if prod and prod.get("status") == "completed":
            kind, why = gh.effect(prod)
            if kind == "deployed" and prod.get("conclusion") == "success":
                live, lines = gh.live_commit()
                for line in lines:
                    print("  " + line)
                if live == sha and gh.main_head() == sha:
                    return finish("live", "exact Worker deploy and independent live record agree")
                return finish("unknown", "actual deploy record does not agree with live/main")
            if kind == "none" and "superseded" in why:
                return finish("superseded", why)
            if kind == "none" and prod.get("conclusion") == "failure":
                return terminal("failed", why)
            if prod.get("conclusion") not in ("skipped",):
                return finish("unknown", "no conclusive deployed or failed production result: " + why)
        why = rejected(gh, run["id"])
        if why:
            return terminal("rejected", why)
        if appr and appr.get("status") != "completed":
            return finish("pending", "exact Worker approval is still pending")
        if host and host.get("status") == "completed" and host.get("conclusion") == "failure":
            return terminal("failed", "exact Worker authority job conclusively failed")
        if appr and appr.get("status") == "completed" and appr.get("conclusion") == "failure":
            return terminal("rejected", "exact approval job concluded failure")
        return finish("unknown", "exact Worker has no conclusive terminal outcome")
    except Exception as exc:
        return finish("unknown", "record unreadable (%s)" % type(exc).__name__)


def main(argv, gh=None, clock=time.monotonic, sleep=time.sleep):
    args = [a for a in argv if not a.startswith("--")]
    rb = argv[argv.index("--rollback-of") + 1] if "--rollback-of" in argv else None
    if rb:
        args = [a for a in args if a != rb]
    if len(args) != 1 or not SHA.match(args[0]) or (rb is not None and not SHA.match(rb)):
        print("usage: worker-release-wait.py <40-hex commit> [--rollback-of <40-hex commit>]")
        return 2
    sha, gh = args[0], gh or GitHub()
    if "--reconcile" in argv:
        if rb is not None:
            return 2
        return reconcile(sha, gh)
    minutes = float(os.environ.get("WORKER_WAIT_MINUTES") or 30)
    poll = float(os.environ.get("WORKER_POLL_SECONDS") or 30)
    if rb:
        live, lines = gh.live_commit()
        for line in lines:
            print("  " + line)
        if live and live != rb:
            summary("- rollback: the Worker never served `%s` (it serves `%s`): no Worker deploy needed; the "
                    "byte-for-byte live check decides" % (rb[:12], live[:12]))
            return finish("not-needed", "the Worker serves %s, not the failed release %s: it still serves the earlier "
                          "content, so the live check of %s decides" % (live[:12], rb[:12], sha[:12]))
        print("  the Worker %s: waiting for the revert's own Worker deploy"
              % ("served the failed release" if live == rb else "live commit is unknown"))
    return wait(sha, gh, minutes, poll, clock, sleep)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
