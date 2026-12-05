#!/usr/bin/env python3
"""Finds the recent AUTHORISED plotart.ie releases and rebuilds each one, so the read-only monitors can tell a
verified release apart from an unexpected change (prepared 29 Nov 2026, founder direction: verified, authorised
releases must not produce misleading failures; genuine unexpected differences must still fail).

    GH_TOKEN=... python3 atlas-tools/release/authorised-releases.py <repo-root> <out-dir> [--count 3] [--before <ISO time>] > releases.json

A release counts as authorised only when ALL of these hold:
  * it is a run of .github/workflows/plotart-site-deploy.yml on the main branch (push or manual "deploy");
  * the run's job "deploy" (the only job holding the plotart-site environment and its credential) succeeded;
  * the commit it deployed is on main.
For each such release (newest first, up to --count, default 3) the site is rebuilt from that exact commit with the
same builder and indexing mode the deploy used, into <out-dir>/<commit>. Prints JSON:
  [{"commit", "run_id", "run_url", "deployed_at", "event", "authority", "dist"}]
`authority` is the conclusion of the run's shadow deploy-authority job (informational until it is made binding).
Read-only: it changes nothing on GitHub or Cloudflare and needs only actions:read.
"""
import json, os, re, subprocess, sys, urllib.request
from pathlib import Path

REPO = os.environ.get("GITHUB_REPOSITORY", "colin-macaulay-dcu/plotnua")
WORKFLOW = "plotart-site-deploy.yml"


def api(path):
    req = urllib.request.Request("https://api.github.com/repos/" + REPO + path,
                                 headers={"Accept": "application/vnd.github+json", "User-Agent": "plotnua-monitor"})
    tok = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if tok:
        req.add_header("Authorization", "Bearer " + tok)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def git(root, *a):
    return subprocess.run(["git", "-C", str(root), *a], check=True, capture_output=True, text=True).stdout.strip()


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    root, out_dir = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    count = int(sys.argv[sys.argv.index("--count") + 1]) if "--count" in sys.argv else 3
    before = sys.argv[sys.argv.index("--before") + 1] if "--before" in sys.argv else None   # re-judging an old run
    runs = api(f"/actions/workflows/{WORKFLOW}/runs?branch=main&status=success&per_page=30")["workflow_runs"]
    found = []
    for run in runs:
        if len(found) >= count:
            break
        if before and run["updated_at"] > before:
            continue
        if run.get("head_branch") != "main" or run.get("event") not in ("push", "workflow_dispatch"):
            continue
        jobs = api(f"/actions/runs/{run['id']}/jobs?per_page=50")["jobs"]
        deploy = [j for j in jobs if j["name"] == "deploy"]
        if not deploy or deploy[0]["conclusion"] != "success":
            continue                                       # verify-only or skipped runs deployed nothing
        sha = run["head_sha"]
        if not re.fullmatch(r"[0-9a-f]{40}", sha):
            continue
        try:
            git(root, "merge-base", "--is-ancestor", sha, "origin/main")
        except subprocess.CalledProcessError:
            continue                                       # never accept a commit that is not on main
        auth = [j["conclusion"] for j in jobs if j["name"] == "authority"]
        dist = out_dir / sha
        if not dist.is_dir():
            wt = out_dir / ("src-" + sha[:12])
            git(root, "worktree", "add", "--detach", "--force", str(wt), sha)
            toml = (wt / "worker/plotart-site/wrangler.toml").read_text(encoding="utf-8")
            m = re.search(r'^INDEXING *= *"([a-z]+)"', toml, re.M)
            mode = {"noindex": "test", "index": "live"}.get(m.group(1) if m else "", None)
            if not mode:
                continue
            subprocess.run([sys.executable, "atlas-tools/plotart_site_build.py", ".", str(dist), "--mode", mode],
                           cwd=wt, check=True, capture_output=True)
            git(root, "worktree", "remove", "--force", str(wt))
        found.append({"commit": sha, "run_id": run["id"], "run_url": run["html_url"], "deployed_at": run["updated_at"],
                      "event": run["event"], "authority": auth[0] if auth else None, "dist": str(dist)})
    json.dump(found, sys.stdout, indent=1)
    print()


if __name__ == "__main__":
    main()
