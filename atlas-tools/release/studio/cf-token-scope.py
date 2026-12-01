#!/usr/bin/env python3
"""PlotArt Studio · Cloudflare deploy credential scope check (automated release governance, founder approval 29 Nov 2026).

Runs BEFORE the deploy credential is used by an automatic (no-approval) deployment, every time. Read-only: it only sends
GET requests. It proves the token can do what a Studio deployment needs and nothing broader:
  needed   the token is active, and can list the account's Workers scripts (Workers Scripts: Edit includes read)
  refused  D1 databases, KV, R2, Pages, Access applications, account members, API token management, DNS zones
Anything broader, any unexpected answer, or no answer at all: FAIL (exit 1), and the deployment does not start.
Prints only check names and PASS/FAIL; never the token, the account identifier or any response body. On a FAIL it adds a
sanitised diagnosis (1 Dec 2026): the HTTP status, Cloudflare's success flag, its numeric error codes, and how many items
a list returned. Never a name, identifier, message text or other content from the response.
  CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... python3 cf-token-scope.py
"""
import json, os, sys, urllib.error, urllib.request

TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN", "")
ACCT = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
BASE = "https://api.cloudflare.com/client/v4"
if os.environ.get("CF_SCOPE_TEST") == "1" and os.environ.get("CF_API_BASE", "").startswith("http://127.0.0.1:"):
    BASE = os.environ["CF_API_BASE"]          # the proof's local stand-in only; never a real host


def get(path):
    req = urllib.request.Request(BASE + path, headers={"Authorization": "Bearer " + TOKEN, "User-Agent": "PlotArt-scope-check/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try: body = json.loads(e.read().decode() or "{}")
        except Exception: body = {}
        return e.code, body
    except Exception:
        return 0, {}


def diagnose(st, b):
    """Sanitised: status, success flag, numeric error codes, list length. Nothing that identifies anything."""
    b = b if isinstance(b, dict) else {}
    codes = sorted({e.get("code") for e in (b.get("errors") or []) if isinstance(e, dict) and isinstance(e.get("code"), int)})
    res = b.get("result")
    n = len(res) if isinstance(res, list) else ("object" if isinstance(res, dict) else "none")
    return "[HTTP %s; success=%s; error codes=%s; result items=%s]" % (st or "no answer", b.get("success"), codes or "none", n)


def main():
    fails = 0
    def report(ok, name, st=None, b=None):
        nonlocal fails
        print(("PASS  " if ok else "FAIL  ") + name + ("" if ok or st is None else "  " + diagnose(st, b))); fails += 0 if ok else 1
    if not TOKEN or not ACCT:
        print("FAIL  the deploy credential or the account identifier is not available in this environment"); return 1
    st, b = get("/user/tokens/verify")
    if not (st == 200 and b.get("success") and (b.get("result") or {}).get("status") == "active"):
        st, b = get(f"/accounts/{ACCT}/tokens/verify")      # an account-owned token
    report(st == 200 and b.get("success") is True and (b.get("result") or {}).get("status") == "active", "the token is active", st, b)
    st, b = get(f"/accounts/{ACCT}/workers/scripts")
    report(st == 200 and b.get("success") is True, "it can read the account's Workers scripts (needed to deploy)", st, b)
    refused = [("D1 databases", f"/accounts/{ACCT}/d1/database"),
               ("Workers KV", f"/accounts/{ACCT}/storage/kv/namespaces"),
               ("R2 storage", f"/accounts/{ACCT}/r2/buckets"),
               ("Pages projects", f"/accounts/{ACCT}/pages/projects"),
               ("Access applications (who may sign in)", f"/accounts/{ACCT}/access/apps"),
               ("account members", f"/accounts/{ACCT}/members"),
               ("API token management (user)", "/user/tokens"),
               ("API token management (account)", f"/accounts/{ACCT}/tokens")]
    for name, path in refused:
        st, b = get(path)
        report(st in (401, 403) or (st in (400, 404) and b.get("success") is False) or (st == 200 and b.get("success") is False),
               f"it is refused {name}", st, b)
    st, b = get("/zones?per_page=5")
    report(st in (401, 403) or (st == 200 and b.get("success") is True and b.get("result") == []) or b.get("success") is False,
           "it sees no DNS zone", st, b)
    print(f"CLOUDFLARE DEPLOY CREDENTIAL SCOPE · {'OK' if fails == 0 else 'FAIL'} · {fails} failed")
    return 0 if fails == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
