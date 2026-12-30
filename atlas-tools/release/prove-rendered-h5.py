#!/usr/bin/env python3
"""Offline proof of exact Worker H5 bytes and fail-closed gate artifact metadata."""
import hashlib
import importlib.util
import io
import json
import pathlib
import subprocess
import tempfile
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
spec = importlib.util.spec_from_file_location("h5", HERE / "rendered-h5.py")
h5 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h5)
sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
paths = h5.h5_paths(ROOT, sha)
data = h5.generate(ROOT, sha)
files = h5.validate(data, sha, paths)
import plotnua_site_build as builder

def reject(kind, fn):
    try:
        fn()
    except Exception:
        return
    raise AssertionError("accepted " + kind)

changes = 0
with tempfile.TemporaryDirectory() as td:
    for path in paths:
        raw = h5.exact_source(ROOT, sha, path)
        out = pathlib.Path(td) / path
        out.write_bytes(raw)
        builder.render_published_file(path, out)
        body = out.read_bytes()
        assert h5.equals(200, body, files[path]), path
        assert not h5.equals(404, body, files[path]), path
        assert not h5.equals(200, body + b"bad", files[path]), path
        assert not h5.equals(200, bytes(len(body)), files[path]), path
        if raw != body:
            changes += 1
            assert not h5.equals(200, raw, files[path]), path
        else:
            assert h5.equals(200, raw, files[path]), path

branch = "release/auto/proof"
run = dict(id=19, workflow_id=h5.WORKFLOW_ID, head_sha=sha, head_branch=branch,
           status="completed", conclusion="success", event="push", run_attempt=3)
def zip_bytes(name, payload):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as z:
        z.writestr(name, payload)
    return stream.getvalue()
blob = zip_bytes(h5.MEMBER, data)
artifact = dict(id=31, name=f"rendered-h5-{sha}-3", expired=False,
                digest="sha256:" + h5.digest(blob), size_in_bytes=len(blob),
                workflow_run=dict(id=19, head_sha=sha, head_branch=branch))
assert h5.select_artifact(run, [artifact], branch, sha) == artifact
assert h5.archive_payload(artifact, blob) == data
for key, value in {"workflow_id": 0, "head_sha": "1"*40, "head_branch": "release/auto/other", "status":"waiting",
                   "conclusion":"failure", "event":"pull_request", "run_attempt": 2}.items():
    reject(f"run {key}", lambda: h5.select_artifact(dict(run, **{key:value}), [artifact], branch, sha))
for key, value in {"expired": True, "digest": "broken", "size_in_bytes": h5.LIMIT+1,
                   "name":"wrong", "workflow_run":dict(id=20, head_sha=sha, head_branch=branch)}.items():
    reject(f"artifact {key}", lambda: h5.select_artifact(run, [dict(artifact, **{key:value})], branch, sha))
reject("missing artifact", lambda: h5.select_artifact(run, [], branch, sha))
reject("duplicate artifact", lambda: h5.select_artifact(run, [artifact, artifact], branch, sha))
reject("modified archive", lambda: h5.archive_payload(artifact, blob + b"bad"))
bad = zip_bytes("../h5-manifest.json", data)
reject("unsafe member", lambda: h5.archive_payload(dict(artifact,digest="sha256:"+h5.digest(bad)), bad))
reject("foreign commit", lambda: h5.validate(data, "0"*40, paths))
reject("wrong path set", lambda: h5.validate(data, sha, paths[:-1]))
reject("duplicate JSON key", lambda: h5.validate(data.replace(b'"schema": 1',b'"schema": 1, "schema": 1'), sha, paths))
m = json.loads(data)
m["files"][paths[0]]["sha256"]="bad"
reject("malformed digest", lambda: h5.validate(json.dumps(m).encode(),sha,paths))
# Exercise the real trusted retrieval path, including exact gate selection,
# run metadata and artifact listing, with a fully offline API fixture.
import os
with tempfile.TemporaryDirectory() as td:
    fixture = pathlib.Path(td) / "gate.json"
    old = os.environ.get("PN_GATE_FIXTURE")
    try:
        fixture.write_text(json.dumps({"workflow_runs": [dict(run, path=".github/workflows/image-rights-gate.yml")]}))
        os.environ["PN_GATE_FIXTURE"] = str(fixture)
        prefix = f"repos/{h5.REPO}/actions"
        responses = {
          f"{prefix}/runs/19": json.dumps(run).encode(),
          f"{prefix}/runs/19/artifacts?per_page=100": json.dumps({"total_count":1,"artifacts":[artifact]}).encode(),
          f"{prefix}/artifacts/31/zip": blob,
        }
        h5.api = responses.__getitem__
        assert h5.retrieve(ROOT, sha, branch) == data
        responses[f"{prefix}/runs/19"] = json.dumps(dict(run, id=20)).encode()
        reject("wrong authoritative run ID", lambda: h5.retrieve(ROOT, sha, branch))
        responses[f"{prefix}/runs/19"] = json.dumps(run).encode()
        responses[f"{prefix}/runs/19/artifacts?per_page=100"] = json.dumps({"total_count":2,"artifacts":[artifact]}).encode()
        reject("incomplete artifact page", lambda: h5.retrieve(ROOT, sha, branch))
        fixture.write_text(json.dumps({"workflow_runs": [dict(run, path=".github/workflows/image-rights-gate.yml", conclusion="failure")]}))
        reject("failed gate cannot retrieve artifact", lambda: h5.retrieve(ROOT, sha, branch))
    finally:
        if old is None:
            del os.environ["PN_GATE_FIXTURE"]
        else:
            os.environ["PN_GATE_FIXTURE"] = old
print(f"Rendered H5 proof: {len(paths)} exact paths, {changes} intentional transformations, all negative checks refused.")
