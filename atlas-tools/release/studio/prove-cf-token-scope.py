#!/usr/bin/env python3
"""Proof of cf-token-scope.py against a local stand-in for the Cloudflare API (never the real API).
    python3 atlas-tools/release/studio/prove-cf-token-scope.py
"""
import json, os, subprocess, sys, threading
from http.server import BaseHTTPRequestHandler, HTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
PROFILE = {"name": "narrow"}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        p, prof = self.path, PROFILE["name"]
        ok = lambda res: (200, {"success": True, "result": res})
        no = (403, {"success": False, "errors": [{"code": 10000, "message": "Authentication error"}]})
        if p.endswith("/tokens/verify") and p.startswith("/user"): code, body = ok({"status": "active" if prof != "expired" else "expired"})
        elif p.endswith("/workers/scripts"): code, body = ok([{"id": "plotart-studio"}])
        elif p.startswith("/zones?"): code, body = ok([{"id": "z1"}, {"id": "z2"}] if prof != "no-zones" else [])   # any account token lists zone names
        elif p.startswith("/zones/"): code, body = ok([{"id": "r"}]) if (prof == "broad-dns" and p.startswith("/zones/z2/dns")) else no
        elif p.endswith("/access/apps"): code, body = ok([{"id": "app"}] if prof == "broad-access" else [])   # filtered, not refused
        elif prof == "broad" and p.endswith("/d1/database"): code, body = ok([{"name": "plotart-studio"}])
        elif prof == "admin" and (p.endswith("/members") or p == "/user/tokens"): code, body = ok([{"id": "m"}])
        else: code, body = no
        data = json.dumps(body).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(data)


srv = HTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_port}"
fails = 0


def run(label, profile, expect, env_extra=None):
    global fails
    PROFILE["name"] = profile
    env = dict(os.environ, CLOUDFLARE_API_TOKEN="test-token-value", CLOUDFLARE_ACCOUNT_ID="acct", CF_SCOPE_TEST="1", CF_API_BASE=base)
    env.update(env_extra or {})
    r = subprocess.run([sys.executable, os.path.join(HERE, "cf-token-scope.py")], env=env, capture_output=True, text=True)
    good = r.returncode == expect and "test-token-value" not in r.stdout + r.stderr and "acct" not in r.stdout
    print(f"  {'PASS' if good else 'FAIL'}  {label} (exit {r.returncode}; {r.stdout.strip().splitlines()[-1]})")
    if not good: fails += 1; print(r.stdout)


run("a Workers-Scripts-only token passes", "narrow", 0)
run("a token that can also read D1 is refused", "broad", 1)
run("a token that can manage members and tokens is refused", "admin", 1)
run("a token that can read a zone's DNS records is refused", "broad-dns", 1)
run("a token that can see Access applications is refused", "broad-access", 1)
run("an account with no zones passes", "no-zones", 0)
run("an expired or inactive token is refused", "expired", 1)
run("no token in the environment is refused", "narrow", 1, {"CLOUDFLARE_API_TOKEN": ""})
run("an unreachable API is refused (fail closed)", "narrow", 1, {"CF_API_BASE": "http://127.0.0.1:9"})
run("a test address that is not local is ignored (real API would be used; here: no network = fail closed)", "narrow", 1,
    {"CF_API_BASE": "http://example.com:1", "CLOUDFLARE_API_TOKEN": "test-token-value"})
srv.shutdown()
print(f"\nCF TOKEN SCOPE PROOF · {'OK' if fails == 0 else 'FAIL'} · {fails} failed")
sys.exit(1 if fails else 0)
