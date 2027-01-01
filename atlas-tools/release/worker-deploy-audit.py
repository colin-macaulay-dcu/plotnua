#!/usr/bin/env python3
"""INDEPENDENT DAILY AUDIT OF LIVE CLOUDFLARE WORKER DEPLOYMENTS (founder decision 28 Nov 2026)

    python3 atlas-tools/release/worker-deploy-audit.py [--hours 48] [--report out.json]

Every deployment of every Worker in the account within the look-back window must be traceable to an authorised record:
a job of that Worker's own deploy workflow, run on main by GitHub Actions, whose run time encloses the deployment.
For plotnua-site (production, after A5) the deployed commit must also pass the deploy authority independently
(plotnua-deploy-authority.py, from this checkout): routine, founder-approved, or approved in plotnua-site-production.

COVERAGE (4 Dec 2026, issue #148). Cloudflare's deployments list has been observed to hold only the latest 10
deployments per Worker. The audit asks for every page (page/per_page, as Cloudflare's API reference documents); when
the list it gets is still full and does not reach back to the window start, the earlier part of the window (the GAP)
is examined from two other records, and the audit FAILS unless they cover it completely:
  - Cloudflare's version history of that Worker (paged; the sequential version numbers read must be contiguous and must
    reach back before the window): every version uploaded in the gap must come from wrangler or the API inside an
    authorised run of that Worker, or be an acknowledged dashboard version;
  - for plotnua-site, GitHub's records of the production runs on main that actually deployed: each must have uploaded
    a version in the gap and must pass the deploy authority against the run that deployed before it.
The audit says so in a COVERAGE line (never "complete"); a re-deployment of an existing version (a rollback) inside a
gap creates no version and stays invisible there. A production deployment whose predecessor is no longer listed is
compared with the last production run that actually deployed before it (not with the 1 Dec baseline, which made every
approved change since then look unapproved); if no predecessor can be established, that is itself a discrepancy.

APPROVED RANGES (4 Dec 2026, PR #149). A founder approval in plotnua-site-production covers exactly the range the
deploy authority showed him: from the live commit printed by that run's own host job to the approved commit. It covers
a later deployment only through that range (so an approval given in a run that was then SUPERSEDED carries to the run
that deploys on top of it, and never further back than what he was shown). An unreadable host log covers nothing.

FAIL CLOSED (4 Dec 2026, PR #149). Missing evidence is never authorisation. An unreadable GitHub or Cloudflare record,
or a list longer than the audit reads, ends the audit with exit 2 (an alert). A gap that the version history or
GitHub's records do not fully cover, a version or a deploying run that matches nothing, a production run whose effect
cannot be determined (deployed, then failed without a confirmed rollback), an unknown predecessor, and a plotnua.ie
deployment that is not its production run's own commit (or that run's automatic rollback) are DISCREPANCIES.

Anything else is a DISCREPANCY: a dashboard or command-line deployment, a deployment outside every authorised run, an
unknown Worker, a Worker with no deploy workflow, or a plotnua.ie deployment the authority would not have allowed.
A dashboard deployment is acknowledged only if EVERY version it deploys is listed, for that Worker, in
governance/worker-dashboard-changes.json. Discrepancies exit 1, and the workflow opens (or comments on) an "ops-alert"
issue, which GitHub e-mails to the founder. Reads only: Cloudflare (account-level Workers read through the existing
token), GitHub's public run records. A version's author is never kept, reported or printed.

Env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID (optional, from a SECRET so GitHub masks it), GH_TOKEN (read),
GITHUB_REPOSITORY. Logs are public: no identifier, e-mail address or credential is printed.

ACCOUNT ID (4 Dec 2026, #149 assurance review). The workflow passed the account id from a repository VARIABLE, which
GitHub does not mask, so every run printed it in the step's env block. The workflow now passes it from a secret (masked)
or not at all: without it the audit reads it from Cloudflare with the existing token (exactly one account, else it
stops with exit 2 and an alert). Everything the audit prints, and its report, passes through redact(): the account id,
and any other 32-hex identifier, is replaced by "[account id masked]".

HISTORICAL DECISIONS (founder approval 4 Dec 2026, issue #148). Seven named workflow_dispatch runs on 27-28 Nov may
count as workers.dev-only test deployments of plotnua-site before the public-site cutover, but only when the deployment
is before the recorded cutover, its exact "test <sha12>" message matches the run, it falls inside that run's successful
site job, and every deployed version id is present in that job's log. Two exact pre-cutover evidence gaps are accepted
as historical limitations; they remain visibly PARTIAL coverage and never make a wider or later gap pass. Both
decisions are data in governance/worker-audit-historical-decisions.json and are changed only by review.

ACKNOWLEDGED MANUAL DEPLOYMENTS (proposal, 5 Dec 2026, issue #153). A deployment Cloudflare records as made with
wrangler or the API, but which no authorised workflow run made (for example, the founder setting a secret by hand), may
be acknowledged only by an exact entry in the same file: the Worker, every version id it deploys (as the Cloudflare
dashboard shows them) and its time (to within 60 seconds). Never for plotnua-site. Nothing else passes: a split deployment, another Worker,
another time or a dashboard deployment stays a discrepancy. An acknowledged entry is reported as acknowledged-manual.
"""
import datetime as dt, importlib.util, json, os, re, subprocess, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
HISTORICAL_FILE = HERE.parents[1] / "governance/worker-audit-historical-decisions.json"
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
CF_LIST_LIMIT = 10                       # Cloudflare has listed only the latest 10 deployments of a Worker
CF_PER_PAGE, CF_MAX_PAGES = 100, 20      # paged reads of Cloudflare's lists; a longer list is a read failure, not "all"
GH_MAX_PAGES = 5                         # paged reads of GitHub's run lists; a longer record is a read failure
PREDECESSOR_LOOKBACKS = (dt.timedelta(hours=24), dt.timedelta(days=14))   # how far before a deploy GitHub is searched
PREDECESSOR_LOOKBACK = PREDECESSOR_LOOKBACKS[0]
SITE_WORKFLOW = "plotnua-site-deploy.yml"
WORKFLOW_SOURCES = ("wrangler", "api")   # how Cloudflare records a workflow's wrangler deploy
UNKNOWN = "unknown"


MASK = "[account id masked]"
HEX32 = re.compile(r"(?<![0-9A-Fa-f])[0-9A-Fa-f]{32}(?![0-9A-Fa-f])")   # the shape of a Cloudflare account id
_account = []


def redact(text):
    """Remove the account id (and any 32-hex identifier) from text the audit prints or reports."""
    for a in _account + [os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()]:
        if a:
            text = re.sub(re.escape(a), MASK, text, flags=re.I)
    return HEX32.sub(MASK, text)


def emit(text):
    print(redact(text))


def _cf_get(url):
    token = os.environ["CLOUDFLARE_API_TOKEN"]
    req = urllib.request.Request(url, headers={"Authorization": "Bearer " + token})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def account_id():
    """The account id: from the environment (a masked secret), else the one account the token can see. Never printed."""
    if not _account:
        a = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
        if not a:
            d = _cf_get("https://api.cloudflare.com/client/v4/accounts?per_page=50")
            ids = [x.get("id") for x in (d.get("result") or []) if x.get("id")] if d.get("success") else []
            if len(ids) != 1:
                raise RuntimeError(f"the Cloudflare account cannot be determined (the token sees {len(ids)} accounts): "
                                   "set the CLOUDFLARE_ACCOUNT_ID secret in the plotart-site environment")
            a = ids[0]
        _account.append(a)
    return _account[0]


def cf(path):
    d = _cf_get("https://api.cloudflare.com/client/v4/accounts/%s%s" % (account_id(), path))
    if not d.get("success"):
        raise RuntimeError("Cloudflare API refused %s" % path.split("?")[0].rsplit("/", 2)[-2:])
    return d["result"]


def cf_deployments(name):
    """Every deployment Cloudflare lists for a Worker, newest first, reading every page, and whether the read ended on a
    full page (more may exist). A page that adds nothing new (an endpoint that ignores the page parameter) or a short
    page ends the walk; more than CF_MAX_PAGES full pages is a read failure, so part of a list is never reported as the
    whole."""
    out, seen, page = [], set(), 1
    while True:
        res = cf(f"/workers/scripts/{name}/deployments?page={page}&per_page={CF_PER_PAGE}")
        items = (res.get("deployments") if isinstance(res, dict) else res) or []
        new = [i for i in items if i.get("id") not in seen]
        seen.update(i.get("id") for i in new)
        out += new
        if not new or len(items) < CF_PER_PAGE:
            return sorted(out, key=lambda d: t(d["created_on"]), reverse=True), len(items) >= CF_PER_PAGE
        page += 1
        if page > CF_MAX_PAGES:
            raise RuntimeError(f"{name}: Cloudflare deployments list longer than {CF_MAX_PAGES} pages")


def versions_since(name, start):
    """Cloudflare's version history of a Worker back to `start`: (versions, None) when provably complete, else
    (versions read, reason). Each version keeps only its id, number, time and source (never its author). Complete means:
    the versions read reach back before `start` (or to version 1) and their sequential numbers have no hole."""
    out, seen, page = [], set(), 1
    while page <= CF_MAX_PAGES:
        res = cf(f"/workers/scripts/{name}/versions?page={page}&per_page={CF_PER_PAGE}")
        items = (res.get("items") if isinstance(res, dict) else res) or []
        new = [i for i in items if i.get("id") not in seen]
        for i in new:
            seen.add(i.get("id"))
            md = i.get("metadata") or {}
            out.append({"id": i.get("id"), "number": i.get("number"), "created_on": md.get("created_on"),
                        "source": md.get("source") or "?"})
        if any(v["number"] == 1 or (v["created_on"] and t(v["created_on"]) < start) for v in out):
            break
        if not new or len(items) < CF_PER_PAGE:
            break
        page += 1
    if any(not v["id"] or v["created_on"] is None or v["number"] is None for v in out):
        return out, "a version has no id, number or time"
    out.sort(key=lambda v: -v["number"])
    if not any(v["number"] == 1 or t(v["created_on"]) < start for v in out):
        return out, "the version history read does not reach back to the window start"
    nums = [int(v["number"]) for v in out]
    if any(a - b != 1 for a, b in zip(nums, nums[1:])):
        return out, "the version numbers read are not contiguous"
    return out, None


GH_TIMEOUT = 120   # seconds per GitHub API call: a stalled call fails the audit (and alerts) instead of hanging silently


def gh(path):
    out = subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=GH_TIMEOUT)
    if out.returncode:
        raise RuntimeError("GitHub API %s unreadable" % path.split("?")[0])
    return json.loads(out.stdout)


def t(s):
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def _now():
    return dt.datetime.now(dt.timezone.utc)


def windows(workflow, since, any_branch=False):
    """(start, end, run, head_sha) for every job of the workflow on main since `since` that ran far enough to deploy."""
    out, page = [], 1
    while True:
        runs = gh(f"repos/{REPO}/actions/workflows/{workflow}/runs?branch=main&per_page=100&page={page}&created=>={since.strftime('%Y-%m-%dT%H:%M:%SZ')}")["workflow_runs"]
        for r in runs:
            if (r.get("head_branch") != "main" and not any_branch) or r.get("path", "").rsplit("/", 1)[-1] != workflow:
                continue
            for j in run_jobs(r["id"]):   # every attempt
                if j.get("name") in NON_DEPLOYING:
                    continue
                if j.get("started_at") and j.get("completed_at") and j.get("conclusion") in ("success", "failure", "cancelled"):
                    out.append((t(j["started_at"]), t(j["completed_at"]), r["id"], r["head_sha"], j["name"], j["id"]))
        if len(runs) < 100:
            break
        page += 1
        if page > GH_MAX_PAGES:   # never report a partial record as the whole one (fail closed, 4 Dec 2026)
            raise RuntimeError(f"more than {GH_MAX_PAGES * 100} {workflow} runs in the window: GitHub record too long to read")
    return out


_jobs = {}


def run_jobs(run_id):
    """Every job (every attempt) of a run, read once per audit."""
    if run_id not in _jobs:
        _jobs[run_id] = gh(f"repos/{REPO}/actions/runs/{run_id}/jobs?filter=all&per_page=100")["jobs"]
    return _jobs[run_id]


_logs, _log_failures = {}, {}


class NoLogRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def download_job_log(job_id):
    """Fetch GitHub's signed download separately so the runner token stays on api.github.com."""
    opener = urllib.request.build_opener(NoLogRedirect)
    request = urllib.request.Request(
        f"https://api.github.com/repos/{REPO}/actions/jobs/{job_id}/logs",
        headers={"Authorization": "Bearer " + os.environ["GH_TOKEN"],
                 "Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28"},
    )
    try:
        with opener.open(request, timeout=GH_TIMEOUT) as response:
            return response.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as error:
        if error.code != 302:
            raise
        location = error.headers.get("Location", "")
        error.close()

    target = urllib.parse.urlsplit(location)
    if target.scheme != "https" or not target.hostname or target.username or target.password:
        raise ValueError("Invalid job log download URL")
    with opener.open(location, timeout=GH_TIMEOUT) as response:
        return response.read().decode("utf-8", errors="replace")


def job_log(job_id):
    """Cache log text; report only failure categories and keep missing evidence fail-closed."""
    if job_id not in _logs:
        try:
            _logs[job_id] = download_job_log(job_id)
        except (OSError, ValueError, KeyError) as error:
            _logs[job_id] = None
            reason = f"HTTP {error.code}" if isinstance(error, urllib.error.HTTPError) else type(error).__name__
            _log_failures[reason] = _log_failures.get(reason, 0) + 1
    return _logs[job_id]


def evidence(d, hit):
    """How strongly a deployment is tied to its authorised run:
       verified-version  the run's own log names this deployment's Worker version id;
       verified-commit   the deployment's message names the run's own commit ("main <sha12>" / "test <sha12>");
       window-only       consistent with the run's time window only (the workflow does not log the version)."""
    versions = [v.get("version_id", "") for v in d.get("versions", []) if v.get("version_id")]
    log = job_log(hit[5]) or ""   # an unreadable log only lowers the strength reported; it never authorises
    if versions and any(v in log for v in versions):
        return "verified-version"
    m = re.fullmatch(r"(?:main|test) ([0-9a-f]{12})", (d.get("annotations") or {}).get("workers/message", ""))
    if m and hit[3].startswith(m.group(1)):
        return "verified-commit"
    return "window-only"


def printed(log, pattern):
    """The last line the job itself printed that matches `pattern` at its start (never an echoed script line, which
    GitHub prefixes with colour codes); None when there is none."""
    hits = [re.match(pattern, re.sub(r"^\d{4}-\d\d-\d\dT[\d:.]+Z ", "", line)) for line in (log or "").splitlines()]
    hits = [h for h in hits if h]
    return hits[-1] if hits else None


def said(log, marker):
    """Did the job itself print a line starting with `marker`? GitHub's job log also echoes every step's script (in
    colour codes), and that script contains every marker ("SUPERSEDED", "Rolled back to", "ROLLBACK FAILED"); those echo
    lines must never count, or a job that really deployed would read as one that deployed nothing."""
    return any(re.sub(r"^\d{4}-\d\d-\d\dT[\d:.]+Z ", "", line).startswith(marker) for line in (log or "").splitlines())


def deployed_at(job):
    """When a plotnua-site-deploy.yml "production" job put its commit live; None if it did not; (UNKNOWN, why) when the
    records cannot say (fail closed: reported as a discrepancy).

    The job concludes "success" also when it deployed nothing (SUPERSEDED by a newer commit of main, at the start or
    during the checks). Only a real deploy sets deployed=true, and only deployed=true runs the live check, so: the job
    succeeded, its deploy step succeeded AND its live check ran and passed (a failed live check rolls back and fails the
    job). Without step records, the log must name the new version and must not say it deployed nothing. A job that did
    not succeed although its deploy step did: its log must show that nothing was deployed or that the automatic
    rollback completed; otherwise its commit may have stayed live."""
    if job.get("name") != "production":
        return None
    steps = job.get("steps") or []
    deploy = next((s for s in steps if s.get("name", "").startswith("Record the version live now")), None)
    live = next((s for s in steps if s.get("name", "").startswith("Live check")), None)
    if job.get("conclusion") != "success":
        if job.get("conclusion") in (None, "skipped"):
            return None
        if steps and not (deploy and deploy.get("conclusion") == "success"):
            return None   # the deploy step failed or never ran: the live version is unchanged
        log = job_log(job["id"])
        if log is None:
            return (UNKNOWN, "the job did not succeed after its deploy step, and its log is unreadable")
        if not said(log, "Current Version ID") or said(log, "SUPERSEDED"):
            return None
        if said(log, "Rolled back to") and not said(log, "ROLLBACK FAILED"):
            return None
        return (UNKNOWN, "it deployed, then failed without a confirmed rollback")
    if deploy and live:
        ok = deploy.get("conclusion") == "success" and live.get("conclusion") == "success"
        return t(deploy.get("completed_at") or job["completed_at"]) if ok else None
    log = job_log(job["id"])
    if log is None:
        return (UNKNOWN, "no step record and no readable log")
    if said(log, "Current Version ID") and not said(log, "SUPERSEDED"):
        return t(job["completed_at"])
    return None


_production, _unknown = {}, {}


def production_deploys(since):
    """(deploy time, run id, head sha, job start) of every push run of plotnua-site-deploy.yml on main created since
    `since` whose production job actually deployed, oldest first. Rehearsals (workflow_dispatch) deploy staging, not
    plotnua.ie. A run whose effect cannot be determined is recorded in _unknown (run -> reason)."""
    if since not in _production:
        out, page = [], 1
        while True:
            runs = gh(f"repos/{REPO}/actions/workflows/{SITE_WORKFLOW}/runs?branch=main&event=push&per_page=100&page={page}&created=>={since.strftime('%Y-%m-%dT%H:%M:%SZ')}")["workflow_runs"]
            for r in runs:
                if r.get("head_branch") != "main" or r.get("event") != "push" or r.get("path", "").rsplit("/", 1)[-1] != SITE_WORKFLOW:
                    continue
                for j in run_jobs(r["id"]):
                    at = deployed_at(j)
                    if isinstance(at, tuple):
                        _unknown[r["id"]] = at[1]
                    elif at:
                        out.append((at, r["id"], r["head_sha"], t(j["started_at"]) if j.get("started_at") else at))
            if len(runs) < 100:
                break
            page += 1
            if page > GH_MAX_PAGES:   # never report a partial record as the whole one
                raise RuntimeError("more than 500 plotnua-site-deploy runs in the window: GitHub record too long to read")
        _production[since] = sorted(set(out))
    return _production[since]


def github_predecessor(when, own_run, since=None):
    """The last production run on main that deployed plotnua-site before `when` (not the deployment's own run), searched
    24 hours back and then 14 days back; None if GitHub's records show none."""
    for back in PREDECESSOR_LOOKBACKS:
        prior = [p for p in production_deploys(when - back) if p[0] < when and p[1] != own_run]
        if prior:
            return prior[-1]
    return None


def visible_predecessor(when, deps, complete):
    """What Cloudflare's own list says was live before a plotnua-site deployment at `when`:
       (sha12, how)        the previous listed deployment names its commit ("main <sha12>"), or re-deploys exactly the
                           version of an earlier listed "main <sha12>" deployment (an automatic rollback);
       ("baseline", how)   the whole history is listed and none is earlier (the A4 baseline, unless GitHub shows a
                           production run that deployed before it);
       (None, why)         the previous listed deployment names no commit: unknown (a discrepancy);
       (None, None)        the predecessor is not listed at all (ask GitHub)."""
    earlier = sorted((x for x in deps if t(x["created_on"]) < when), key=lambda x: t(x["created_on"]), reverse=True)
    if not earlier:
        return ("baseline", "the Worker's first deployment") if complete else (None, None)
    msg = lambda x: re.fullmatch(r"main ([0-9a-f]{12})", (x.get("annotations") or {}).get("workers/message", ""))
    vids = lambda x: sorted(v.get("version_id") or "" for v in x.get("versions", []))
    x = earlier[0]
    if msg(x):
        return msg(x).group(1), "the previous listed deployment"
    for y in earlier[1:]:
        if msg(y) and vids(x) and all(vids(x)) and vids(y) == vids(x):
            return msg(y).group(1), "the previous listed deployment re-deployed that commit's version"
    return None, f"the deployment before it ({x.get('source') or '?'}, {t(x['created_on']):%Y-%m-%d %H:%M} UTC) names no commit"


_authority, _window_hours = {}, [48]


def recovered_historical_material_baseline(record, run, live, head, deployment, deps, host):
    """Reviewed, exact historical reconciliation only; not a new path for authorising a deployment.

    Recover a missing host baseline only where the actual immediately preceding Cloudflare version
    and this version both agree with their original successful production jobs. The caller still
    verifies the material decision, GitHub founder review, and ancestry as usual.
    """
    if (record.get("status") != "founder-approved" or record.get("worker") != "plotnua-site"
            or record.get("founder") != "colin-macaulay-dcu" or not record.get("review_evidence")
            or record.get("run") != run or record.get("commit") != head
            or record.get("predecessor_commit") != live or record.get("host_job") != host.get("id")
            or deployment is None or deps is None):
        return None
    if not all(re.fullmatch(r"[0-9a-f]{40}", x) for x in (live, head)):
        return None
    hostlog = job_log(host["id"])
    if (not printed(hostlog, r"Live commit: unknown\s*$")
            or printed(hostlog, r"Live commit: [0-9a-f]{40}\s*$")
            or not printed(hostlog, r"DECISION=material\s*$")
            or not printed(hostlog, r"The live commit cannot be determined: this deploy is treated as MATERIAL \(founder approval\)\s*$")):
        return None
    if len([d for d in deps if d.get("id") == deployment.get("id")]) != 1 or not deployment.get("id"):
        return None
    now = t(deployment["created_on"])
    ties = [d for d in deps if t(d["created_on"]) == now]
    if len(ties) != 1:
        return None
    earlier = [d for d in deps if t(d["created_on"]) < now]
    if not earlier:
        return None
    before = max(t(d["created_on"]) for d in earlier)
    predecessors = [d for d in earlier if t(d["created_on"]) == before]
    if len(predecessors) != 1:
        return None
    prior = predecessors[0]
    def match_version(d, version, commit):
        return (d.get("source") == "wrangler"
                and (d.get("annotations") or {}).get("workers/message") == f"main {commit[:12]}"
                and len(d.get("versions", [])) == 1
                and d["versions"][0].get("version_id") == version
                and d["versions"][0].get("percentage", 100) == 100)
    previous_version = record.get("predecessor_version")
    deployed_version = record.get("version")
    if not (match_version(prior, previous_version, live) and match_version(deployment, deployed_version, head)):
        return None
    if now <= before:
        return None
    def original_production(run_id, job_id, commit, version, when):
        r = gh(f"repos/{REPO}/actions/runs/{run_id}")
        if (r.get("path", "").rsplit("/", 1)[-1] != SITE_WORKFLOW or r.get("head_branch") != "main"
                or r.get("event") != "push" or r.get("head_sha") != commit):
            return None
        jobs = [j for j in run_jobs(run_id) if j.get("id") == job_id and j.get("name") == "production"
                and j.get("conclusion") == "success" and j.get("started_at") and j.get("completed_at")]
        if len(jobs) != 1:
            return None
        j = jobs[0]
        if not (t(j["started_at"]) - SLACK_BEFORE <= when <= t(j["completed_at"]) + SLACK_AFTER
                and isinstance(deployed_at(j), dt.datetime)):
            return None
        log = job_log(job_id)
        if (not printed(log, rf"Current Version ID: {re.escape(version)}\s*$")
                or said(log, "SUPERSEDED") or said(log, "Rolled back to") or said(log, "ROLLBACK FAILED")):
            return None
        return log
    priorlog = original_production(record["predecessor_run"], record["predecessor_job"], live, previous_version, before)
    currentlog = original_production(run, record["production_job"], head, deployed_version, now)
    if not (priorlog and currentlog
            and printed(currentlog, rf"Rollback target \(version live before this deploy\): {re.escape(previous_version)}\s*$")
            and printed(currentlog, rf"founder approval confirmed: run {run} approved by colin-macaulay-dcu for plotnua-site-production \(reviewer required, no admin bypass, main only\)\s*$")):
        return None
    return live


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
        # main's update record is read page by page back to the earliest commit this audit can compare with: the
        # window, the 14-day predecessor search and two days' margin (one page covered only about three days)
        back = _now() - dt.timedelta(hours=_window_hours[0]) - PREDECESSOR_LOOKBACKS[-1] - dt.timedelta(days=2)
        _authority.update(module=m, updates=m.fetch_updates(since=back.strftime("%Y-%m-%dT%H:%M:%SZ")),
                          approved=m.fetch_approved())
    return _authority


def baseline():
    return json.load(open(HERE / "flags.json")).get("plotnua_worker_baseline", "")


def acknowledged(name, d, ack):
    """A dashboard deployment is acknowledged only if it deploys at least one version and EVERY version it deploys is
    listed for this Worker (a split deployment with one unacknowledged version is not)."""
    vs = [v.get("version_id") for v in d.get("versions", [])]
    return bool(vs) and all(v in ack and ack[v].get("worker") == name for v in vs)


def main(argv):
    hours = int(argv[argv.index("--hours") + 1]) if "--hours" in argv else 48
    now = _now()
    since = now - dt.timedelta(hours=hours)
    _window_hours[0] = hours
    ack = {a["version_id"]: a for a in json.load(open(HERE.parents[1] / "governance/worker-dashboard-changes.json"))["acknowledged"]}
    historical = json.load(open(HISTORICAL_FILE))
    manual = historical.get("acknowledged_manual_deployments", [])
    test_runs = {int(r) for r in historical["pre_cutover_test_runs"]}
    cutover = t(historical["plotnua_public_worker_cutover"])
    accepted_gaps = historical["accepted_coverage_gaps"]
    reviewed_baselines = historical.get("recovered_material_baselines", [])
    visible_deployments = {}  # only actual version-labelled Cloudflare list entries, never inferred gap entries
    problems, checked, cache, coverage = [], 0, {}, []
    strength = {"verified-version": 0, "verified-commit": 0, "window-only": 0}
    rows = []
    _unknown.clear()
    _log_failures.clear()

    def authorised_window(name, when):
        """The first job of an authorised workflow whose time encloses `when`; for plotnua-site only production jobs."""
        for wf in AUTHORISED[name]:
            key = (wf, name in TEST_WORKERS)
            if key not in cache:
                cache[key] = windows(wf, since - dt.timedelta(hours=2), any_branch=name in TEST_WORKERS)
            hit = next((w for w in cache[key] if w[0] - SLACK_BEFORE <= when <= w[1] + SLACK_AFTER
                        and (name != "plotnua-site" or w[4] == "production")), None)
            if hit:
                return hit
        return None

    def manual_ack(name, deployment, when):
        """A founder-acknowledged deployment made by hand with wrangler or the API (never plotnua-site): on its own
        Worker, deploying exactly the listed version ids, at the listed time (to within 60 seconds)."""
        if name == "plotnua-site" or deployment.get("source") not in WORKFLOW_SOURCES:
            return None
        vs = sorted(v.get("version_id") for v in deployment.get("versions", []) if v.get("version_id"))
        for a in manual:
            if a.get("worker") != name:
                continue
            if not vs or vs != sorted(a.get("version_ids", [])):
                continue
            if abs((when - t(a["time"])).total_seconds()) > 60:
                continue
            return a
        return None

    def pre_cutover_test(name, deployment, when):
        """The one founder-approved historical exception: an exact, logged workers.dev-only test deploy.

        It is deliberately narrower than authorised_window(): only the seven reviewed run ids, before the cutover,
        workflow_dispatch on main, the successful `site` job, an exact test message for that run's commit, and every
        version id printed by that same job. Missing or unreadable evidence returns no match and remains a discrepancy.
        """
        if name != "plotnua-site" or when >= cutover or deployment.get("source") != "wrangler":
            return None
        msg = (deployment.get("annotations") or {}).get("workers/message", "")
        m = re.fullmatch(r"test ([0-9a-f]{12})", msg)
        versions = [v.get("version_id") for v in deployment.get("versions", []) if v.get("version_id")]
        if not m or not versions:
            return None
        key = (SITE_WORKFLOW, False)
        if key not in cache:
            cache[key] = windows(SITE_WORKFLOW, since - dt.timedelta(hours=2))
        matches = [w for w in cache[key] if w[2] in test_runs and w[4] == "site"
                   and w[0] - SLACK_BEFORE <= when <= w[1] + SLACK_AFTER and w[3].startswith(m.group(1))]
        if len(matches) != 1:
            return None
        hit = matches[0]
        record = gh(f"repos/{REPO}/actions/runs/{hit[2]}")
        job = next((j for j in run_jobs(hit[2]) if j.get("id") == hit[5]), None)
        if (record.get("path", "").rsplit("/", 1)[-1] != SITE_WORKFLOW or record.get("head_branch") != "main"
                or record.get("event") != "workflow_dispatch" or not job or job.get("name") != "site"
                or job.get("conclusion") != "success"):
            return None
        log = job_log(hit[5])
        if log is None or not all(v in log for v in versions):
            return None
        return hit

    def unlabelled_cutover_predecessor(deployment, when):
        """Recover the last workers.dev test baseline from its exact logged Cloudflare version."""
        run = 46176334389
        version = "d3851caa-294a-4b46-be3e-bbabd8786e73"
        commit = "f54f7b5c212e55b31987738b21fec4acbfec482d"
        if (run not in test_runs or when >= cutover or deployment.get("source") != "wrangler"
                or (deployment.get("annotations") or {}).get("workers/message") not in (None, "", f"test {commit[:12]}")
                or [v.get("version_id") for v in deployment.get("versions", [])] != [version]):
            return None
        record = gh(f"repos/{REPO}/actions/runs/{run}")
        if (record.get("path", "").rsplit("/", 1)[-1] != SITE_WORKFLOW
                or record.get("head_branch") != "main" or record.get("event") != "workflow_dispatch"
                or record.get("head_sha") != commit):
            return None
        jobs = [job for job in run_jobs(run) if job.get("name") == "site" and job.get("conclusion") == "success"
                and job.get("started_at") and job.get("completed_at")
                and t(job["started_at"]) - SLACK_BEFORE <= when <= t(job["completed_at"]) + SLACK_AFTER]
        if len(jobs) == 1 and printed(job_log(jobs[0]["id"]), rf"Current Version ID: {version}\s*$"):
            return commit
        return None

    def accepted_coverage_gap(name, start, end):
        """True only when this incomplete interval is wholly inside an exact founder-accepted historical gap."""
        return any(g.get("worker") == name and t(g["from"]) <= start and end <= t(g["to"])
                   for g in accepted_gaps)

    def judge(commit, run, when, live, how, where):
        """plotnua.ie production: the deployed commit must pass the deploy authority against what was live before it.
        No established predecessor is never "routine": it is a discrepancy."""
        auth = authority()
        A = auth["module"]
        if rows and rows[-1]["run"] == run:   # the evidence: what it was compared with, and where that came from
            rows[-1]["predecessor"] = f"{(live or 'unknown')[:12]} ({how})"
        if not live:
            problems.append(f"plotnua-site: {commit[:12]} went live at {when:%Y-%m-%d %H:%M} UTC{where}, but what was live "
                            f"before it cannot be established ({how}), so its approval cannot be checked")
            return
        head = A.git("rev-parse", commit).stdout.strip()
        live = A.git("rev-parse", live).stdout.strip() if len(live) < 40 else live
        if covered(live, head):
            return
        ok, why, unreadable = run_authority(run, live, head)
        if ok:   # the authority the deploying run itself recorded at the time covers what it actually replaced
            if rows and rows[-1]["run"] == run:
                rows[-1]["authority"] = why
            return
        if unreadable:
            problems.append(f"plotnua-site: {commit[:12]} went live at {when:%Y-%m-%d %H:%M} UTC{where} as a MATERIAL change by "
                            f"today's records, and the authority recorded at the time cannot be checked: {why}")
        else:
            problems.append(f"plotnua-site: {commit[:12]} went live at {when:%Y-%m-%d %H:%M} UTC{where} as a MATERIAL change "
                            f"without the founder's approval ({why})")

    def run_authority(run, live, head):
        """(authorised, how, unreadable): the authority the DEPLOYING run recorded at the time it deployed (founder
        decision, 4 Dec 2026: the audit must not re-classify a past deployment with today's records alone).

        The run must be a push run of plotnua-site-deploy.yml on main for exactly this commit. Its host job printed the
        commit it compared with ("Live commit: L") and the deploy authority's verdict ("DECISION=..."), and the
        workflow then gated production on it:
          routine | approved  the approval job did not run (it runs only for "material");
          material            the approval job succeeded AND GitHub's run approvals record the founder's own "approved"
                              review of THAT run in plotnua-site-production.
        That authority covers L..head. It covers this deployment when L is what Cloudflare shows was live before it, or
        an ancestor of it (a wider range); when L is newer (a SUPERSEDED commit the run took for live), live..L must be
        covered in turn by the ranges above. Fail closed: an unreadable log, a missing or contradictory line, several
        host attempts that disagree, or no founder review covers nothing. An unreadable GitHub record stops the audit."""
        auth = authority()
        A = auth["module"]
        r = gh(f"repos/{REPO}/actions/runs/{run}")
        if (r.get("path", "").rsplit("/", 1)[-1] != SITE_WORKFLOW or r.get("head_branch") != "main" or r.get("event") != "push"
                or r.get("head_sha") != head):
            return False, f"run {run} is not a push run of {SITE_WORKFLOW} on main for this commit", False
        jobs = run_jobs(run)
        hosts = [j for j in jobs if j.get("name") == "host" and j.get("conclusion") == "success"]
        if not hosts:
            return False, f"run {run} has no successful host job", False
        seen = set()
        for h in hosts:
            log = job_log(h["id"])
            if log is None:
                return False, f"the host job log of run {run}, which recorded its live commit and decision, is unreadable", True
            L, D = printed(log, r"Live commit: ([0-9a-f]{40})\s*$"), printed(log, r"DECISION=(routine|approved|material)\s*$")
            seen.add((L.group(1) if L else None, D.group(1) if D else None))
        if len(seen) != 1:
            return False, f"the host attempts of run {run} recorded different live commits or decisions", False
        L, D = seen.pop()
        recovered = False
        if L is None and D == "material" and len(hosts) == 1 and (run, head) in visible_deployments:
            deployment, deps = visible_deployments[(run, head)]
            matches = [rec for rec in reviewed_baselines if rec.get("run") == run and rec.get("commit") == head]
            if len(matches) == 1:
                L = recovered_historical_material_baseline(matches[0], run, live, head, deployment, deps, hosts[0])
                recovered = L is not None
        if not (L and D):
            return False, f"run {run}'s host job recorded no live commit or no decision", False
        ran = [j for j in jobs if j.get("name") == "approval" and j.get("conclusion") not in (None, "skipped")]
        if D in ("routine", "approved"):
            if ran:
                return False, f"run {run} recorded decision={D} but its approval job ran", False
            how = f"decision={D} recorded by run {run}"
        else:
            founder = any(a.get("state") == "approved" and (a.get("user") or {}).get("login") == A.FOUNDER
                          and any(e.get("name") == "plotnua-site-production" for e in a.get("environments", []))
                          for a in gh(f"repos/{REPO}/actions/runs/{run}/approvals"))
            if not (ran and all(j.get("conclusion") == "success" for j in ran) and founder):
                return False, f"run {run} recorded decision=material without the founder's approval of that run", False
            how = f"material, approved by the founder in plotnua-site-production in run {run}"
            if recovered:
                how += "; separately reviewed exact historical predecessor recovered from Cloudflare and original production logs"
        anc = lambda a, b: a == b or A.git("merge-base", "--is-ancestor", a, b).returncode == 0
        if not anc(live, head):
            return False, f"{head[:12]} does not contain the commit live before it", False
        if anc(L, live):
            return True, f"{how}, from {L[:12]}", False
        if anc(live, L) and anc(L, head) and covered(live, L):
            return True, f"{how}, from {L[:12]}; {live[:12]}..{L[:12]} covered", False
        return False, f"{how}, but only from {L[:12]}; {live[:12]}..{L[:12]} is not covered", False

    decided, ranges = {}, {}

    def approved_from(run):
        """The live commit from which the founder approved run `run` in plotnua-site-production: the "Live commit:" line
        of that run's own host job, i.e. the range the deploy authority showed him. None when the log cannot say."""
        if run not in ranges:
            host = next((j for j in run_jobs(run) if j.get("name") == "host"), None)
            m = re.search(r"Live commit: ([0-9a-f]{40})", (job_log(host["id"]) if host else None) or "")
            ranges[run] = m.group(1) if m else None
        return ranges[run]

    def covered(live, head, depth=4):
        """Is every update of main from `live` to `head` routine or founder-approved? Directly (the deploy authority), or
        through ranges the founder approved in plotnua-site-production: run R approved from L (its host job's live
        commit) to X (its approved commit), so live..L and X..head must be covered in turn. This is how an approval
        given in a run that was then SUPERSEDED (nothing deployed) carries to the next run that deploys on top of it
        (1 and 3 Dec 2026). The deploying run's own approval counts the same way: only for the range it showed."""
        auth = authority()
        A = auth["module"]
        if (live, head) not in decided:
            decided[(live, head)] = A.decide(live, head, auth["updates"], auth["approved"])[1]
        if decided[(live, head)] != "material":
            return True
        if depth == 0:
            return False
        anc = lambda a, b: a == b or A.git("merge-base", "--is-ancestor", a, b).returncode == 0
        for a in auth["approved"]:
            if a.get("environment") != "plotnua-site-production" or a.get("sha") == live:
                continue
            L, X = approved_from(a["run"]), a.get("sha", "")
            if not L or not (anc(live, L) and anc(L, X) and anc(X, head)):
                continue
            if (L == live or covered(live, L, depth - 1)) and (X == head or covered(X, head, depth - 1)):
                return True
        return False

    scripts = [s["id"] for s in cf("/workers/scripts")]
    for name in sorted(scripts):
        deps, full = cf_deployments(name)
        recent = [d for d in deps if t(d["created_on"]) >= since]
        oldest = min((t(d["created_on"]) for d in deps), default=None)
        # earlier deployments in the window may not be listed: the list is as long as Cloudflare's observed limit, or
        # the read ended on a full page, and it does not reach back to the window start
        truncated = bool(deps) and oldest > since and (len(deps) >= CF_LIST_LIMIT or full)
        if name not in AUTHORISED:
            if recent:
                problems.append(f"{name}: {len(recent)} deployment(s) but no deploy workflow is authorised for this Worker")
            if truncated:
                coverage.append(f"{name}: Cloudflare lists only the latest {len(deps)} deployments; the oldest visible is "
                                f"{oldest:%Y-%m-%d %H:%M} UTC, so earlier deployments in the window cannot be examined")
            continue
        for d in recent:
            checked += 1
            when, src = t(d["created_on"]), (d.get("source") or "?")
            msg = (d.get("annotations") or {}).get("workers/message", "")
            if src not in WORKFLOW_SOURCES and acknowledged(name, d, ack):
                strength["acknowledged-dashboard"] = strength.get("acknowledged-dashboard", 0) + 1
                rows.append({"worker": name, "deployment": d.get("id"), "time": d["created_on"], "evidence": "acknowledged-dashboard",
                             "versions": [v.get("version_id") for v in d.get("versions", [])], "run": None, "commit": "", "job": "dashboard"})
                continue
            if src not in WORKFLOW_SOURCES:
                problems.append(f"{name}: deployment at {when:%Y-%m-%d %H:%M} UTC made from the {src} (not by an authorised workflow)")
                continue
            if manual_ack(name, d, when):
                strength["acknowledged-manual"] = strength.get("acknowledged-manual", 0) + 1
                rows.append({"worker": name, "deployment": d.get("id"), "time": d["created_on"], "evidence": "acknowledged-manual",
                             "versions": [v.get("version_id") for v in d.get("versions", [])], "run": None, "commit": "", "job": "manual"})
                continue
            historical_test = pre_cutover_test(name, d, when)
            hit = historical_test or authorised_window(name, when)
            if hit:
                ev = "pre-cutover-test" if historical_test else evidence(d, hit)
                strength[ev] = strength.get(ev, 0) + 1
                rows.append({"worker": name, "deployment": d.get("id"), "versions": [v.get("version_id") for v in d.get("versions", [])],
                             "time": d["created_on"], "run": hit[2], "commit": hit[3], "job": hit[4], "evidence": ev})
            if not hit:
                problems.append(f"{name}: deployment at {when:%Y-%m-%d %H:%M} UTC ({src}) matches no authorised workflow run on main")
                continue
            if name != "plotnua-site":
                continue
            if historical_test:
                rows[-1]["authority"] = "founder-approved workers.dev-only pre-cutover test"
                continue
            # plotnua.ie production: a production job may deploy only its own commit ("main <sha12>") or roll back to the
            # version live before it; any other deployment inside a run window (a hand-run wrangler) is not authorised.
            m = re.fullmatch(r"main ([0-9a-f]{12})", msg)
            rb = re.fullmatch(r"automatic rollback: failed live check \(run (\d+)\)", msg)
            if not ((m and hit[3].startswith(m.group(1))) or (rb and int(rb.group(1)) == hit[2])):
                problems.append(f"plotnua-site: deployment at {when:%Y-%m-%d %H:%M} UTC is not the commit of the production "
                                f"run it falls in (run {hit[2]}) nor that run's automatic rollback")
                continue
            if not m:
                continue   # the run's own automatic rollback to the version that was live before it
            prev, how = visible_predecessor(when, deps, complete=not full and len(deps) < CF_LIST_LIMIT)
            if prev is None and how is not None:
                prior = max((d for d in deps if t(d["created_on"]) < when), key=lambda d: t(d["created_on"]))
                matched = unlabelled_cutover_predecessor(prior, t(prior["created_on"]))
                if matched:
                    prev, how = matched, "exact Cloudflare version logged by pre-cutover test run 46176334389"
            if prev == "baseline" or (prev is None and how is None):   # not listed: the last run that deployed before it
                g = github_predecessor(when, hit[2], since)
                if g:
                    prev, how = g[2], f"GitHub run {g[1]}"
                elif prev == "baseline":   # the whole history is listed, GitHub shows no earlier deploy: the A4 baseline
                    prev, how = baseline(), "the A4 baseline in flags.json (whole history listed, no earlier run on GitHub)"
                elif hit[3] == baseline():   # deploying the A4-verified baseline itself changes nothing it verified
                    prev, how = baseline(), "the A4 baseline in flags.json, deployed itself"
                else:
                    prev, how = None, "not listed by Cloudflare and no deploying run on GitHub"
            if prev is not None and how == "the previous listed deployment":
                visible_deployments[(hit[2], hit[3])] = (d, deps)
            judge(hit[3], hit[2], when, prev, how, "")
        if not truncated:
            continue
        # THE GAP, from the window start to the oldest listed deployment: covered only by a complete version history
        # (and, for plotnua-site, GitHub's deploying runs); anything less is a discrepancy.
        gap = f"{since:%Y-%m-%d %H:%M} to {oldest:%Y-%m-%d %H:%M} UTC"
        vers, why = versions_since(name, since)
        in_gap = [v for v in vers if v["created_on"] and since <= t(v["created_on"]) < oldest]
        accepted_gap = bool(why) and accepted_coverage_gap(name, since, oldest)
        if why and not accepted_gap:
            problems.append(f"{name}: COVERAGE GAP {gap}: Cloudflare lists only the latest {len(deps)} deployments and "
                            f"{why}, so deployments in the gap cannot be examined")
        for v in in_gap:
            when = t(v["created_on"])
            if v["source"] not in WORKFLOW_SOURCES:
                if not (v["id"] in ack and ack[v["id"]].get("worker") == name):
                    problems.append(f"{name}: version uploaded at {when:%Y-%m-%d %H:%M} UTC (in the coverage gap) from the "
                                    f"{v['source']} (not by an authorised workflow)")
            elif not authorised_window(name, when):
                problems.append(f"{name}: version uploaded at {when:%Y-%m-%d %H:%M} UTC (in the coverage gap, {v['source']}) "
                                f"matches no authorised workflow run on main")
        older = 0
        if name == "plotnua-site":
            # Production runs older than the oldest listed deployment: checked from GitHub's run records, each against the
            # run that deployed before it; each must have uploaded a version inside its own production job.
            seen = {r["run"] for r in rows if r["worker"] == name}
            prods = production_deploys(since - PREDECESSOR_LOOKBACK)
            for i, (at, run, sha, start) in enumerate(prods):
                if not (since <= at < oldest) or run in seen:
                    continue
                older += 1
                checked += 1
                strength["github-run-only"] = strength.get("github-run-only", 0) + 1
                rows.append({"worker": name, "deployment": None, "versions": [], "time": at.strftime("%Y-%m-%dT%H:%M:%SZ"),
                             "run": run, "commit": sha, "job": "production", "evidence": "github-run-only"})
                if not why and not any(v["source"] in WORKFLOW_SOURCES and start - SLACK_BEFORE <= t(v["created_on"]) <= at + SLACK_AFTER
                                       for v in in_gap):
                    problems.append(f"plotnua-site: GitHub run {run} deployed {sha[:12]} at {at:%Y-%m-%d %H:%M} UTC (in the "
                                    f"coverage gap) but Cloudflare's version history has no version from that run")
                if i:
                    prev, how = prods[i - 1][2], f"GitHub run {prods[i - 1][1]}"
                else:
                    g = github_predecessor(at, run)
                    prev, how = (g[2], f"GitHub run {g[1]}") if g else (None, "no deploying run on GitHub before it")
                    if not g and sha == baseline():   # the first production deploy (A5) put the A4-verified baseline live
                        prev, how = sha, "the A4 baseline in flags.json, deployed itself"
                judge(sha, run, at, prev, how, f" (GitHub run {run}, older than Cloudflare's list)")
        coverage.append(f"{name}: Cloudflare lists only the latest {len(deps)} deployments (oldest {oldest:%Y-%m-%d %H:%M} UTC); "
                        f"the gap {gap} was checked from Cloudflare's version history "
                        f"({'complete' if not why else 'INCOMPLETE: ' + why + ('; founder-accepted historical gap' if accepted_gap else '')}; {len(in_gap)} version(s))"
                        + (f" and GitHub run records ({older} production run(s) on main)" if name == "plotnua-site" else "")
                        + "; a rollback to an existing version inside the gap leaves no version and cannot be seen")
    for run, why in sorted(_unknown.items()):
        problems.append(f"plotnua-site: production run {run}: whether it left its commit live cannot be determined ({why})")
    report = {"evidence": strength, "deployments": rows, "checked_deployments": checked, "workers": len(scripts), "window_hours": hours, "discrepancies": problems,
              "coverage": coverage or "complete", "unreadable_job_logs": dict(_log_failures),
              "time": now.strftime("%Y-%m-%dT%H:%M:%SZ")}
    if "--report" in argv:
        Path(argv[argv.index("--report") + 1]).write_text(redact(json.dumps(report, indent=1)))
    emit(f"WORKER DEPLOY AUDIT · {len(scripts)} Workers · {checked} deployment(s) in {hours} h · {len(problems)} discrepancy(ies)"
          f" · coverage {'PARTIAL' if coverage else 'complete'}")
    emit("  evidence: %d verified by version id, %d verified by commit, %d consistent with a run window only"
          % (strength["verified-version"], strength["verified-commit"], strength["window-only"]))
    if strength.get("github-run-only"):
        emit("  %d production run(s) checked from GitHub run records only" % strength["github-run-only"])
    for c in coverage:
        emit("  COVERAGE  " + c)
    if _log_failures:
        emit("  JOB LOGS  %d GitHub job log(s) could not be read (%s): evidence that depends on them is not counted"
             % (sum(_log_failures.values()), ", ".join(f"{k} x{n}" for k, n in sorted(_log_failures.items()))))
    for r in rows:
        emit(f"  {r['evidence']:22} {r['worker']:28} {r['time'][:16]}  run {r['run']}  {r['commit'][:12]}  {r['job']}"
             + (f"  after {r['predecessor']}" if r.get("predecessor") else "")
             + (f"; authorised as recorded at the time: {r['authority']}" if r.get("authority") else ""))
    for p in problems:
        emit("  DISCREPANCY  " + p)
    return 1 if problems else 0


def run(argv):
    try:
        return main(argv)
    except Exception as e:  # an audit that cannot read its sources is itself an alert
        emit(f"WORKER DEPLOY AUDIT · could not complete: {e}")
        return 2


if __name__ == "__main__":
    sys.exit(run(sys.argv))
