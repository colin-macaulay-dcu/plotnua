#!/usr/bin/env python3
"""H5 expected Worker bytes. Generate in the no-secret gate; verify using trusted main code.
Never import renderer code or derive expected digests from the live response in the promoter.
"""
import argparse
import hashlib
import importlib.util
import io
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import zipfile

from live_pages import h5_paths

REPO = "colin-macaulay-dcu/plotnua"
WORKFLOW_ID = 367810080
LIMIT = 1_000_000
MEMBER = "h5-manifest.json"
HEX = re.compile(r"[0-9a-f]{64}")
SHA = re.compile(r"[0-9a-f]{40}")


def digest(body):
    return hashlib.sha256(body).hexdigest()


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate key")
        result[key] = value
    return result


def decode(raw):
    if len(raw) > LIMIT:
        raise ValueError("oversized manifest")
    return json.loads(raw, object_pairs_hook=unique)


def validate(raw, sha, paths):
    m = decode(raw)
    if (type(m) is not dict or set(m) != {"schema", "commit", "host", "files"} or
        m["schema"] != 1 or type(m["schema"]) is not int or m["commit"] != sha or m["host"] != "worker" or
        type(m["files"]) is not dict or set(m["files"]) != set(paths)):
        raise ValueError("manifest schema, commit, host or path-set mismatch")
    for item in m["files"].values():
        if (type(item) is not dict or set(item) != {"sha256", "size"} or
            not isinstance(item["sha256"], str) or not HEX.fullmatch(item["sha256"]) or
            type(item["size"]) is not int or item["size"] <= 0):
            raise ValueError("malformed file expectation")
    return m["files"]


def equals(status, body, expected):
    return status == 200 and len(body) == expected["size"] and digest(body) == expected["sha256"]


def exact_source(root, sha, path):
    return subprocess.check_output(["git", "show", f"{sha}:{path}"], cwd=root)


def generate(root, sha):
    # This function is called only on an isolated read-only gate runner.
    if subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip() != sha:
        raise ValueError("gate checkout is not the expected commit")
    sys.path.insert(0, str(root / "atlas-tools"))
    import plotnua_site_build as builder
    import fnmatch
    paths = h5_paths(root, sha)
    excludes, allow = builder.jekyll_excludes(root), builder.allowlist(root)
    files = {}
    with tempfile.TemporaryDirectory() as td:
        for path in paths:
            if not builder.jekyll_publishes(path, excludes) or not any(fnmatch.fnmatchcase(path, p) and ("/" in p or "/" not in path) for p in allow):
                raise ValueError("H5 path is not authorised for publication: " + path)
            out = pathlib.Path(td) / path
            out.write_bytes(exact_source(root, sha, path))
            builder.render_published_file(path, out)
            body = out.read_bytes()
            files[path] = {"sha256": digest(body), "size": len(body)}
    raw = json.dumps({"schema": 1, "commit": sha, "host": "worker", "files": files}, sort_keys=True).encode()
    validate(raw, sha, paths)
    return raw


def api(path):
    # GH_TOKEN from GitHub Actions has actions:read; avoid exposing the release App token.
    out = subprocess.run(["gh", "api", path], capture_output=True, timeout=60, check=True).stdout
    if len(out) > LIMIT:
        raise ValueError("oversized GitHub API response")
    return out


def select_artifact(run, artifacts, branch, sha):
    if (run.get("workflow_id") != WORKFLOW_ID or run.get("event") != "push" or run.get("head_sha") != sha or
        run.get("head_branch") != branch or run.get("status") != "completed" or run.get("conclusion") != "success" or
        type(run.get("id")) is not int or type(run.get("run_attempt")) is not int):
        raise ValueError("gate run is not an exact successful push")
    name = f"rendered-h5-{sha}-{run['run_attempt']}"
    found = [a for a in artifacts if a.get("name") == name]
    if len(found) != 1:
        raise ValueError("exact gate artifact is missing or ambiguous")
    a = found[0]
    wf = a.get("workflow_run") or {}
    if (wf.get("id") != run["id"] or wf.get("head_sha") != sha or wf.get("head_branch") != branch or
        a.get("expired") is not False or type(a.get("id")) is not int or
        type(a.get("size_in_bytes")) is not int or not 0 < a["size_in_bytes"] <= LIMIT or
        not isinstance(a.get("digest"), str) or not re.fullmatch(r"sha256:[0-9a-f]{64}", a["digest"])):
        raise ValueError("artifact provenance, digest, expiry or size invalid")
    return a


def archive_payload(a, blob):
    if len(blob) > LIMIT or "sha256:" + digest(blob) != a["digest"]:
        raise ValueError("archive digest mismatch")
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        members = z.infolist()
        if len(members) != 1 or members[0].filename != MEMBER or members[0].is_dir() or members[0].file_size > LIMIT:
            raise ValueError("unexpected archive members")
        return z.read(members[0])


def retrieve(root, sha, branch):
    spec = importlib.util.spec_from_file_location("gate_result", pathlib.Path(__file__).with_name("gate-result.py"))
    gate = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(gate)
    code, run = gate.verdict(gate.fetch(sha, branch), sha, branch)
    if code != 0:
        raise ValueError("gate is not successful for this exact commit")
    if type(run.get("id")) is not int:
        raise ValueError("invalid run id")
    prefix = f"repos/{REPO}/actions"
    # Fetch authoritative run metadata and exact attempt separately.
    run_id = run["id"]
    run = decode(api(f"{prefix}/runs/{run_id}"))
    if run.get("id") != run_id:
        raise ValueError("unexpected run metadata")
    listings = decode(api(f"{prefix}/runs/{run['id']}/artifacts?per_page=100"))
    if listings.get("total_count") != len(listings.get("artifacts", [])):
        raise ValueError("artifact listing incomplete")
    a = select_artifact(run, listings["artifacts"], branch, sha)
    raw = archive_payload(a, api(f"{prefix}/artifacts/{a['id']}/zip"))
    validate(raw, sha, h5_paths(root, sha))
    return raw


def main():
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=["generate", "retrieve"])
    p.add_argument("--sha", required=True)
    p.add_argument("--branch")
    p.add_argument("--out", type=pathlib.Path, required=True)
    args = p.parse_args()
    if not SHA.fullmatch(args.sha):
        p.error("must specify full commit")
    root = pathlib.Path.cwd()
    if args.mode == "retrieve" and not (args.branch or "").startswith("release/auto/"):
        p.error("must specify exact release branch")
    try:
        raw = generate(root, args.sha) if args.mode == "generate" else retrieve(root, args.sha, args.branch)
        args.out.write_bytes(raw)
        print("H5 expected Worker bytes manifest verified for", args.sha)
    except Exception as exc:
        # Never print gh stderr, which could contain credentials.
        print("H5 expected Worker manifest refused:", type(exc).__name__, str(exc) if isinstance(exc, ValueError) else "")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
