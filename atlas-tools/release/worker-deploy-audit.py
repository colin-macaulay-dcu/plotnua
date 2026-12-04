#!/usr/bin/env python3
"""INDEPENDENT DAILY AUDIT OF LIVE CLOUDFLARE WORKER DEPLOYMENTS (founder decision 28 Nov 2026)

    python3 atlas-tools/release/worker-deploy-audit.py [--hours 48] [--report out.json]

Every deployment of every Worker in the account within the look-back window must be traceable to an authorised record:
a job of that Worker's own deploy workflow, run on main by GitHub Actions, whose run time encloses the deployment.
For plotnua-site (production, after A5) the deployed commit must also pass the deploy authority independently
(plotnua-deploy-authority.py, from this checkout): routine, founder-approved, or approved in plotnua-site-production.

Anything else is a DISCREPANCY: a dashboard or command-line deployment, a deployment outside every authorised run, an
unknown Worker, a Worker with no deploy workflow, or a plotnua.ie deployment the authority would not have allowed.
Discrepancies exit 1, and the workflow opens (or comments on) an "ops-alert" issue, which GitHub e-mails to the
founder. Reads only: Cloudflare (account-level Workers read through the existing token), GitHub's public run records.

Env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GH_TOKEN (read), GITHUB_REPOSITORY. Logs are public: no identifier,
e-mail address or credential is printed.
"""
import datetime as dt, importlib.util, json, os, re, subprocess, sys, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = os.environ.get("GITHUB_REPOSITORY", "colin-macaulay-dcu/plotnua")
# Worker -> the workflows allowed to deploy it (all on main, all already behind their own approval rules)
AUTHORISED = {
    "plotnua-site": ["plotnua-site-deploy.yml"],
    "plotnua-site-staging": ["plotnua-site-deploy.yml"],
    "plotart-site": ["plotart-site-deploy.yml"],
    "plotart-studio": ["studio-deploy.yml", "plotart-checkout-deploy.yml"],   # the checkout release also redeploys the Studio
    "plotart-checkout": ["plotart-checkout-deploy.yml"],
    "plotart-checkout-test": ["plotart-checkout-deploy.yml", "plotart-basket-test.yml", "plotart-checkout-stripe-test.yml",
                              "plotart-checkout-test-setup.yml"],
    "plotart-studio-test": ["plotart-checkout-deploy.yml", "plotart-basket-test.yml", "plotart-checkout-stripe-test.yml",
                            "plotart-checkout-test-setup.yml"],
    "plotart-enquiry": ["plotart-enquiry-relay-deploy.yml", "commercial-capture-config.yml"],   # capture tokens (29 Nov 2026)
    "plotnua-garden-board": ["plotnua-garden-deploy.yml"],
    "plotnua-garden-lead": ["garden-lead-deploy.yml"],
    "plotnua-garden-register": ["garden-register-pause.yml"],
    "plotnua-ideas": ["plotnua-ideas-deploy.yml"],
    "plotart-application-review": ["application-review-deploy.yml"],
    "plotnua-art-space-register": ["application-review-deploy.yml", "commercial-capture-config.yml"],   # forwarding switch and token
}
# Test Workers (no public traffic) may be deployed by their test workflows from development branches too
TEST_WORKERS = {"plotart-checkout-test", "plotart-studio-test", "plotnua-site-staging"}
NON_DEPLOYING = {"host", "check", "preview", "approval", "authority"}   # jobs that never hold the credential
SLACK_BEFORE, SLACK_AFTER = dt.timedelta(seconds=60), dt.timedelta(seconds=180)


def cf(path):
    req = urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/%s%s" % (os.environ["CLOUDFLARE_ACCOUNT_ID"], path),
                                 headers={"Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"]})
    with urllib.request.urlopen(req, timeout=30) as r:
        d = json.load(r)
    if not d.get("success"):
        raise RuntimeError("Cloudflare API refused %s" % path.split("?")[0].rsplit("/", 2)[-2:])
    return d["result"]


GH_TIMEOUT = 120   # seconds per GitHub API call: a stalled call fails the audit (and alerts) instead of hanging silently


def gh(path):
    out = subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=GH_TIMEOUT)
    if out.returncode:
        raise RuntimeError("GitHub API %s unreadable" % path.split("?")[0])
    return json.loads(out.stdout)


def t(s):
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def windows(workflow, since, any_branch=False):
    """(start, end, run, head_sha) for every job of the workflow on main since `since` that ran far enough to deploy."""
    out, page = [], 1
    while page <= 5:
        runs = gh(f"repos/{REPO}/actions/workflows/{workflow}/runs?branch=main&per_page=100&page={page}&created=>={since.strftime('%Y-%m-%dT%H:%M:%SZ')}")["workflow_runs"]
        for r in runs:
            if (r.get("head_branch") != "main" and not any_branch) or r.get("path", "").rsplit("/", 1)[-1] != workflow:
                continue
            for j in gh(f"repos/{REPO}/actions/runs/{r['id']}/jobs?filter=all&per_page=100")["jobs"]:   # every attempt
                if j.get("name") in NON_DEPLOYING:
                    continue
                if j.get("started_at") and j.get("completed_at") and j.get("conclusion") in ("success", "failure", "cancelled"):
                    out.append((t(j["started_at"]), t(j["completed_at"]), r["id"], r["head_sha"], j["name"], j["id"]))
        if len(runs) < 100:
            break
        page += 1
    return out


_logs = {}


def job_log(job_id):
    """The job's raw log text (cached); '' if GitHub no longer has it."""
    if job_id not in _logs:
        r = subprocess.run(["gh", "api", f"repos/{REPO}/actions/jobs/{job_id}/logs"], capture_output=True, text=True,
                           timeout=GH_TIMEOUT)
        _logs[job_id] = r.stdout if r.returncode == 0 else ""
    return _logs[job_id]


def evidence(d, hit):
    """How strongly a deployment is tied to its authorised run:
       verified-version  the run's own log names this deployment's Worker version id;
       verified-commit   the deployment's message names the run's own commit ("main <sha12>" / "test <sha12>");
       window-only       consistent with the run's time window only (the workflow does not log the version)."""
    versions = [v.get("version_id", "") for v in d.get("versions", []) if v.get("version_id")]
    log = job_log(hit[5])
    if versions and any(v in log for v in versions):
        return "verified-version"
    m = re.fullmatch(r"(?:main|test) ([0-9a-f]{12})", (d.get("annotations") or {}).get("workers/message", ""))
    if m and hit[3].startswith(m.group(1)):
        return "verified-commit"
    return "window-only"


_authority = {}


def authority():
    """The deploy authority module and its two GitHub record sets, loaded ONCE per audit.

    The founder-approval record (fetch_approved) costs several hundred sequential GitHub API calls (about 140 s,
    4 Dec 2026). Since the A4/A5 cutover every routine publication deploys plotnua-site to production, so the
    48-hour window holds dozens of production deployments; fetching both records afresh for each one (twice for
    the approvals) ran the audit past its 20-minute limit on 2, 3 and 4 Dec 2026. The records describe main as a
    whole, not one deployment, so one read per audit gives every deployment exactly the same evidence as before."""
    if not _authority:
        spec = importlib.util.spec_from_file_location("auth", HERE / "plotnua-deploy-authority.py")
        m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
        _authority.update(module=m, updates=m.fetch_updates(), approved=m.fetch_approved())
    return _authority


def main(argv):
    hours = int(argv[argv.index("--hours") + 1]) if "--hours" in argv else 48
    now = dt.datetime.now(dt.timezone.utc)
    since = now - dt.timedelta(hours=hours)
    ack = {a["version_id"]: a for a in json.load(open(HERE.parents[1] / "governance/worker-dashboard-changes.json"))["acknowledged"]}
    problems, checked, cache = [], 0, {}
    strength = {"verified-version": 0, "verified-commit": 0, "window-only": 0}
    rows = []
    scripts = [s["id"] for s in cf("/workers/scripts")]
    for name in sorted(scripts):
        deps = cf(f"/workers/scripts/{name}/deployments").get("deployments", [])
        recent = [d for d in deps if t(d["created_on"]) >= since]
        if name not in AUTHORISED:
            if recent:
                problems.append(f"{name}: {len(recent)} deployment(s) but no deploy workflow is authorised for this Worker")
            continue
        for d in recent:
            checked += 1
            when, src = t(d["created_on"]), (d.get("source") or "?")
            msg = (d.get("annotations") or {}).get("workers/message", "")
            if src not in ("wrangler", "api") and any(v.get("version_id") in ack for v in d.get("versions", [])):
                strength["acknowledged-dashboard"] = strength.get("acknowledged-dashboard", 0) + 1
                rows.append({"worker": name, "deployment": d.get("id"), "time": d["created_on"], "evidence": "acknowledged-dashboard",
                             "versions": [v.get("version_id") for v in d.get("versions", [])], "run": None, "commit": "", "job": "dashboard"})
                continue
            if src not in ("wrangler", "api"):
                problems.append(f"{name}: deployment at {when:%Y-%m-%d %H:%M} UTC made from the {src} (not by an authorised workflow)")
                continue
            hit = None
            for wf in AUTHORISED[name]:
                key = (wf, name in TEST_WORKERS)
                if key not in cache:
                    cache[key] = windows(wf, since - dt.timedelta(hours=2), any_branch=name in TEST_WORKERS)
                hit = next((w for w in cache[key] if w[0] - SLACK_BEFORE <= when <= w[1] + SLACK_AFTER), None)
                if hit:
                    break
            if hit:
                ev = evidence(d, hit)
                strength[ev] += 1
                rows.append({"worker": name, "deployment": d.get("id"), "versions": [v.get("version_id") for v in d.get("versions", [])],
                             "time": d["created_on"], "run": hit[2], "commit": hit[3], "job": hit[4], "evidence": ev})
            if not hit:
                problems.append(f"{name}: deployment at {when:%Y-%m-%d %H:%M} UTC ({src}) matches no authorised workflow run on main")
                continue
            # plotnua.ie production: the deployed commit must pass the deploy authority on its own
            m = re.fullmatch(r"main ([0-9a-f]{12})", msg)
            if name == "plotnua-site" and m and hit[4] == "production":
                auth = authority()
                A = auth["module"]
                head = A.git("rev-parse", m.group(1)).stdout.strip()
                prev = next((re.fullmatch(r"main ([0-9a-f]{12})", (x.get("annotations") or {}).get("workers/message", ""))
                             for x in deps if t(x["created_on"]) < when and (x.get("annotations") or {}).get("workers/message", "").startswith("main ")), None)
                live = A.git("rev-parse", prev.group(1)).stdout.strip() if prev else \
                    json.load(open(HERE / "flags.json")).get("plotnua_worker_baseline", "")
                lines, decision = A.decide(live, head, auth["updates"], auth["approved"])
                approved_run = any(a["run"] == hit[2] and a.get("environment") == "plotnua-site-production" for a in auth["approved"])
                if decision == "material" and not approved_run:
                    problems.append(f"plotnua-site: {m.group(1)} went live at {when:%Y-%m-%d %H:%M} UTC as a MATERIAL change without the founder's approval")
    report = {"evidence": strength, "deployments": rows, "checked_deployments": checked, "workers": len(scripts), "window_hours": hours, "discrepancies": problems,
              "time": now.strftime("%Y-%m-%dT%H:%M:%SZ")}
    if "--report" in argv:
        Path(argv[argv.index("--report") + 1]).write_text(json.dumps(report, indent=1))
    print(f"WORKER DEPLOY AUDIT · {len(scripts)} Workers · {checked} deployment(s) in {hours} h · {len(problems)} discrepancy(ies)")
    print("  evidence: %d verified by version id, %d verified by commit, %d consistent with a run window only"
          % (strength["verified-version"], strength["verified-commit"], strength["window-only"]))
    for r in rows:
        print(f"  {r['evidence']:22} {r['worker']:28} {r['time'][:16]}  run {r['run']}  {r['commit'][:12]}  {r['job']}")
    for p in problems:
        print("  DISCREPANCY  " + p)
    return 1 if problems else 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv))
    except Exception as e:  # an audit that cannot read its sources is itself an alert
        print(f"WORKER DEPLOY AUDIT · could not complete: {e}")
        sys.exit(2)
