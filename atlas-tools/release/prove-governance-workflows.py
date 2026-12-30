#!/usr/bin/env python3
"""Static proof of the automated release governance wiring (founder approval, 29 Nov 2026).
    python3 atlas-tools/release/prove-governance-workflows.py
Reads .github/workflows and checks that the no-approval routes cannot bypass the founder or change their own policy:
  - studio-production-auto is used only by studio-deploy.yml, only when main's classifier said routine, only on main;
  - every other job holding a Cloudflare credential for production stays in "studio-production." (founder reviewer);
  - promote-routine re-runs the trusted classifier copied from main and only runs for a routine, push-started candidate;
  - the orchestrator holds no secret and only starts the governed workflows on main;
  - the classifier's policy protects .github/, atlas-tools/release/ and itself.
"""
import glob, json, os, re, sys
import yaml

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
WF = {os.path.basename(p): (open(p).read(), yaml.safe_load(open(p))) for p in glob.glob(os.path.join(ROOT, ".github/workflows/*.yml"))}
POLICY = json.load(open(os.path.join(ROOT, "atlas-tools/release/auto-policy.json")))
fails = 0


def ok(label, cond):
    global fails
    print(("  PASS  " if cond else "  FAIL  ") + label); fails += 0 if cond else 1


def env_name(job):
    e = job.get("environment")
    return e.get("name") if isinstance(e, dict) else e


AUTO = "studio-production-auto"
users = [(f, j) for f, (_, y) in WF.items() for j, job in (y.get("jobs") or {}).items() if AUTO in str(env_name(job) or "")]
ok("studio-production-auto is used only by studio-deploy.yml (deploy and rollback)", sorted(users) == [("studio-deploy.yml", "deploy")] or sorted(users) == [("studio-deploy.yml", "rollback")] or sorted(users) == sorted([("studio-deploy.yml", "deploy"), ("studio-deploy.yml", "rollback")]))
txt, sd = WF["studio-deploy.yml"]
J = sd["jobs"]
ok("studio-deploy check runs only on main", J["check"].get("if") == "github.ref == 'refs/heads/main'")
ok("deploy's environment comes only from check (main's classifier)", J["deploy"]["environment"] == "${{ needs.check.outputs.environment }}")
route = next(s for s in J["check"]["steps"] if s.get("id") == "route")["run"]
ok("check routes to the auto environment only when risk-classify.py exits 0, else to the founder", 'E="studio-production."; A=false' in route and re.search(r'if \[ "\$FORCE_FOUNDER" != true \] && CLS=\$\(python3 atlas-tools/release/risk-classify\.py [^\n]*\); then E="\$AUTO_ENV"; A=true; fi', route) is not None)
ok("check uses main's checkout (no ref: the dispatched main), the deploy job re-classifies with main's copy", "ref" not in (J["check"]["steps"][0].get("with") or {}) and "git archive origin/main atlas-tools/release/risk-classify.py" in txt)
ok("the auto deploy verifies the token's scope before deploying", txt.index("cf-token-scope.py\" | tee") < txt.index("- name: Deploy the Worker"))
_sc = next(st for st in J["deploy"]["steps"] if "cf-token-scope.py\" | tee" in str(st.get("run", "")))["run"]
ok("a failed scope check stops the deploy job (pipefail before the tee; fix 29 Nov 2026)", "set -o pipefail" in _sc.split("cf-token-scope.py")[0])
ok("the founder can always require approval for a run (stricter only)", 'if [ "$FORCE_FOUNDER" != true ] && CLS=' in route)
ok("rollback runs when the routine production check fails, and marks the run failed",
   "needs.order-after.result != 'success'" in J["rollback"]["if"] and J["rollback"]["steps"][-1]["run"].strip() == "exit 1")
ok("pipeline credentials for the auto route live in release-automation, not in the deploy environment",
   env_name(J["order-before"]) == "release-automation" and env_name(J["order-after"]) == "release-automation")

prod = [(f, j) for f, (_, y) in WF.items() for j, job in (y.get("jobs") or {}).items() if "studio-production." in str(env_name(job) or "")]
others = sorted({f for f, _ in prod} - {"studio-deploy.yml"})
ok(f"every other production Worker workflow still waits in 'studio-production.' ({len(others)}: {', '.join(others)})",
   all(AUTO not in WF[f][0] for f in others) and len(others) >= 8)

rp_txt, rp = WF["release-promote.yml"]
pr = rp["jobs"]["promote-routine"]
ok("promote-routine runs only for a routine, push-started, non-offered candidate",
   all(x in pr["if"] for x in ["needs.preview.outputs.routine == 'true'", "needs.preview.outputs.release != 'true'", "github.event.workflow_run.event == 'push'"]) and "always()" not in pr["if"])
ok("promote-routine re-classifies with the trusted copy from main before promote.sh",
   '$RUNNER_TEMP/release-tools/risk-classify.py' in json.dumps(pr) and json.dumps(pr).index("risk-classify.py") < json.dumps(pr).index("promote.sh"))

# Targeted Cloudflare purge (6 Dec 2026, regression run 47706855231): its token reaches only the promote and rollback steps
# of the release-automation jobs (never the preview, the approval job or any other workflow), and is never echoed.
_purge = [(f, j, st.get("name")) for f, (_, y) in WF.items() for j, job in (y.get("jobs") or {}).items()
          for st in (job.get("steps") or []) if "PLOTNUA_CF_PURGE_TOKEN" in json.dumps(st)]
ok("the Cloudflare purge token is used only by release-promote.yml's promote and rollback steps, in release-automation",
   bool(_purge) and all(f == "release-promote.yml" and env_name(rp["jobs"][j]) == "release-automation"
                        and n.startswith(("Promote, verify live", "Release the automatic rollback")) for f, j, n in _purge)
   and all("PLOTNUA_CF_PURGE_TOKEN" not in json.dumps(rp["jobs"][j]) for j in ("preview", "approval")))
ok("the purge token is passed only as CLOUDFLARE_PURGE_TOKEN, never echoed or written by a run step",
   all("PLOTNUA_CF_PURGE_TOKEN" not in str(st.get("run", "")) and "CLOUDFLARE_PURGE_TOKEN" not in str(st.get("run", ""))
       for _, (_, y) in WF.items() for job in (y.get("jobs") or {}).values() for st in (job.get("steps") or [])))

# plotnua.ie on the plotnua-site Worker (7 Dec 2026, regressions 47706855231 and 47714163602): "Release to production" waits
# for the Worker's own production deploy of the exact commit (worker-release-wait.py) while it holds the production-site
# lock. Nothing in plotnua-site-deploy.yml may need that lock or wait for "Release to production", or the two would block.
_sd = WF["plotnua-site-deploy.yml"][1]["jobs"]
_grp = lambda j: str((j.get("concurrency") or {}).get("group", "")) if isinstance(j.get("concurrency"), dict) else str(j.get("concurrency") or "")
ok("the Worker deploy never takes the production-site lock that a waiting release holds (no deadlock)",
   all(_grp(j) != "production-site" for j in _sd.values()) and "production-site" not in str(WF["plotnua-site-deploy.yml"][1].get("concurrency", "")))
# Every actual user of the shared production queue must opt into retaining waiting jobs.
# Approval stays outside that queue; preserve the Worker's separate, deliberately superseding group above.
_shared = [(f, j, job.get("concurrency")) for f, (_, y) in WF.items() for j, job in (y.get("jobs") or {}).items() if _grp(job) == "production-site"]
ok("all five shared production promotion jobs retain waiting jobs, never cancel a running promotion",
   len(_shared) == 5 and all(c.get("queue") == "max" and c.get("cancel-in-progress") is False for _, _, c in _shared)
   and not rp["jobs"]["approval"].get("concurrency"))
ok("the Worker approval job has no concurrency group (a waiting approval holds nothing up) and production needs only host and approval",
   not _sd["approval"].get("concurrency") and sorted(_sd["production"]["needs"]) == ["approval", "host"]
   and "workflow_run" not in str(WF["plotnua-site-deploy.yml"][1].get(True, WF["plotnua-site-deploy.yml"][1].get("on"))))
_rel = [(j, st) for j in ("promote", "promote-atlas", "promote-routine") for st in rp["jobs"][j]["steps"]
        if str(st.get("name", "")).startswith(("Promote, verify live", "Release the automatic rollback"))]
ok("every release and rollback step bounds the Worker wait and starts the token clock (WORKER_WAIT_MINUTES, RELEASE_TOKEN_T0)",
   len(_rel) == 6 and all(int((st.get("env") or {}).get("WORKER_WAIT_MINUTES", 0)) >= 15 and "export RELEASE_TOKEN_T0=$(date +%s)" in str(st.get("run", ""))
                          for _, st in _rel))
ok("each release job's timeout covers two Worker waits, the live checks and the rollback's gate",
   all(int(rp["jobs"][j]["timeout-minutes"]) >= 2 * max(int((st.get("env") or {}).get("WORKER_WAIT_MINUTES", 0)) for jj, st in _rel if jj == j) + 70
       for j in ("promote", "promote-atlas", "promote-routine")))

oa_txt, oa = WF["studio-auto-release.yml"]
ok("the orchestrator holds no secret and no environment", "secrets." not in oa_txt and all(not j.get("environment") for j in oa["jobs"].values()))
ok("the orchestrator runs only on main and starts only the governed workflows on main",
   oa["jobs"]["release"]["if"].startswith("github.ref == 'refs/heads/main'") and set(re.findall(r"gh workflow run (\S+)", oa_txt)) == {"studio-d1-migration.yml", "studio-deploy.yml"} and oa_txt.count("--ref main") == 2)
ok("the orchestrator starts only additive migrations and verified corrections (30 Nov 2026); anything else stops",
   '[ "$C" != additive ] && [ "$C" != correction ]' in oa_txt and "STOP=yes" in oa_txt)
ok("a scheduled run only retries a failed migration, at most 3 attempts, then escalates once",
   '[ "$EVENT" = schedule ] && [ "$FAILED" = 0 ]' in oa_txt and '[ "$FAILED" -ge 3 ]' in oa_txt and "ops-alert.sh" in oa_txt
   and '[ "$EVENT" = schedule ] && [ "$TRIED" = no ]' in oa_txt)
ok("no workflow uses pull_request_target", not any("pull_request_target" in str(y.get(True, y.get("on"))) for _, y in WF.values()))

prot = POLICY["protected"]
ok("the policy protects workflows, the release tooling (classifier and policy) and CODEOWNERS",
   all(p in prot for p in [".github/**", "atlas-tools/release/**", "CODEOWNERS"]))
print(f"\nGOVERNANCE WORKFLOWS PROOF · {'OK' if fails == 0 else 'FAIL'} · {fails} failed")
sys.exit(1 if fails else 0)
