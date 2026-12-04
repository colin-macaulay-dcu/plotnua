#!/usr/bin/env python3
"""OFFLINE REPLAY OF THE WORKER DEPLOYMENT AUDIT FROM A RECORDED RUN (4 Dec 2026, PR #149; retrospective B1 audit)

    gh api repos/OWNER/REPO/actions/jobs/JOB_ID/logs > audit.log        (the job log of a past audit run)
    python3 atlas-tools/release/replay-worker-deploy-audit.py audit.log --now 2026-12-04T18:11:55Z --hours 192 [--report out.json]
        [--no-job-logs]   (replay as the audit job saw GitHub: no job log readable; see below)

Runs THIS checkout's worker-deploy-audit.py against the Cloudflare deployments a past audit printed (its evidence rows
and DISCREPANCY lines), with GitHub's run, job and approval records read live (read-only, through gh). No Cloudflare
credential is used and nothing is written anywhere except the optional report.

What a recorded log cannot give, the replay does not invent: a deployment's Worker version id (the placeholder
"not-recorded-in-run-log" is used, which is never acknowledged; an "acknowledged-dashboard" row takes the id of the
acknowledgement entry recorded for that Worker and minute), deployments outside the recorded window,
seconds (times are to the minute), the message of a window-only deployment, and Cloudflare's version history (empty).
A gap the version history should cover is therefore reported as a COVERAGE GAP: incomplete evidence fails closed.

Evidence rows that also name the predecessor ("... production  after <sha12> (<how>)") are read too (4 Dec 2026: the
rows of every plotnua.ie production deployment carry it, and the replay had silently dropped them all).

--no-job-logs replays with every GitHub job log unreadable. The audit job has never read one: every audit run on record
reports 0 deployments "verified by version id", although each plotnua.ie production job prints its version id. Replaying
run 47418884708 without the logs reproduces its eight "MATERIAL without the founder's approval" discrepancies; with the
logs readable they do not occur.
"""
import datetime as dt, importlib.util, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROW = re.compile(r"^\s+(verified-version|verified-commit|window-only|acknowledged-dashboard)\s+(\S+)\s+(\d{4}-\d\d-\d\dT\d\d:\d\d)\s+run (\S+)\s+([0-9a-f]{12})?\s*(\S+)(?:\s+after .*)?\s*$")
DASH = re.compile(r"DISCREPANCY\s+(\S+): deployment at (\d{4}-\d\d-\d\d \d\d:\d\d) UTC made from the (\S+) ")
UNMATCHED = re.compile(r"DISCREPANCY\s+(\S+): deployment at (\d{4}-\d\d-\d\d \d\d:\d\d) UTC \((\S+)\) matches no authorised")
PLACEHOLDER = "not-recorded-in-run-log"
ACK = json.load(open(HERE.parents[1] / "governance/worker-dashboard-changes.json"))["acknowledged"]


def recorded(log_text):
    """{Worker: [deployment]} from an audit log: evidence rows and the DISCREPANCY lines that name a deployment."""
    workers, n = {}, 0
    for raw in log_text.splitlines():
        line = re.sub(r"^\d{4}-\d\d-\d\dT[\d:.]+Z ", "", raw)
        m, d = ROW.match(line), None
        if m:
            ev, name, at, run, commit, job = m.groups()
            msg = f"main {commit}" if ev == "verified-commit" and commit else ""
            if ev == "acknowledged-dashboard":   # the version id comes from the acknowledgement record of that Worker and minute
                vid = [a["version_id"] for a in ACK if a.get("worker") == name and a.get("time", "")[:16] == at]
                d = {"source": "dash", "msg": "", "versions": vid[:1] or [PLACEHOLDER], "at": at}
            else:
                d = {"source": "wrangler", "msg": msg, "versions": [PLACEHOLDER], "at": at}
        elif DASH.search(line):
            name, at, src = DASH.search(line).groups()
            d = {"source": src, "msg": "", "versions": [PLACEHOLDER], "at": at.replace(" ", "T")}
        elif UNMATCHED.search(line):
            name, at, src = UNMATCHED.search(line).groups()
            d = {"source": src, "msg": "", "versions": [PLACEHOLDER], "at": at.replace(" ", "T")}
        if d:
            n += 1
            workers.setdefault(name, []).append({"id": f"recorded-{n}", "created_on": d["at"] + ":00Z", "source": d["source"],
                                                 "annotations": {"workers/message": d["msg"]} if d["msg"] else {},
                                                 "versions": [{"version_id": v} for v in d["versions"]]})
    return workers


def main(argv):
    log = Path(argv[1]).read_text(errors="replace")
    now = dt.datetime.fromisoformat(argv[argv.index("--now") + 1].replace("Z", "+00:00"))
    hours = argv[argv.index("--hours") + 1] if "--hours" in argv else "48"
    spec = importlib.util.spec_from_file_location("audit", HERE / "worker-deploy-audit.py")
    W = importlib.util.module_from_spec(spec); spec.loader.exec_module(W)
    workers = recorded(log)
    names = sorted(workers)
    if not workers:
        print("REPLAY · no recorded deployments found in the log"); return 2

    def cf(path):
        p = path.partition("?")[0]
        if p == "/workers/scripts":
            return [{"id": n} for n in names]
        name, kind = p.split("/")[3], p.split("/")[4]
        if kind == "deployments":
            return {"deployments": sorted(workers.get(name, []), key=lambda d: d["created_on"], reverse=True)}
        return {"items": []}   # the version history was not recorded: the replay never invents it

    W.cf, W._now = cf, lambda: now
    if "--no-job-logs" in argv:
        W.job_log = lambda job_id: None
    if "_now" not in W.__dict__ or not hasattr(W.main, "__code__") or "_now" not in W.main.__code__.co_names:
        # an audit version that reads the clock directly (before PR #149): widen the window to the same start
        hours = str(int(hours) + int((dt.datetime.now(dt.timezone.utc) - now).total_seconds() // 3600) + 1)
    print(f"REPLAY · {sum(len(v) for v in workers.values())} recorded deployment(s) of {len(names)} Worker(s) · now {now:%Y-%m-%d %H:%M} UTC"
          " · GitHub records read live · Cloudflare version history not recorded")
    args = ["audit", "--hours", hours] + (["--report", argv[argv.index("--report") + 1]] if "--report" in argv else [])
    return W.main(args)


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv))
    except Exception as e:  # noqa: BLE001
        print(f"REPLAY · could not complete: {e}")
        sys.exit(2)
