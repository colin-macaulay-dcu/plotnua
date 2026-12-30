#!/usr/bin/env python3
"""Run the release's existing health check under a hard wall-clock budget.

This wrapper does not judge content or approve a release. Nonzero/timeout is
returned to promote.sh so its existing rollback logic still runs. A process
with a slowly trickling response can outlive a socket timeout, so enforce the
limit independently of the health checker and terminate its process group.
"""
import os
import signal
import subprocess
import sys
import time

MAX_SECONDS = 16 * 60  # the release process's documented verification window
ROLLBACK_RESERVE = 8 * 60  # leave time to push the revert with the original App token
KILL_GRACE = 5


def budget():
    # Smaller values are used by the local proof; no caller can raise the cap.
    cap = min(MAX_SECONDS, int(os.environ.get("HEALTH_MAX_SECONDS", MAX_SECONDS)))
    if cap < 1:
        raise ValueError("health budget must be positive")
    t0 = os.environ.get("RELEASE_TOKEN_T0", "")
    if t0:
        age = int(time.time()) - int(t0)
        if age < 0:
            raise ValueError("release token clock is in the future")
        cap = min(cap, 3600 - age - ROLLBACK_RESERVE - KILL_GRACE)
    return cap


def kill_group(proc, sig):
    try:
        os.killpg(proc.pid, sig)
    except ProcessLookupError:
        pass


def main():
    try:
        seconds = budget()
    except ValueError as exc:
        print(f"HEALTH REFUSED: {exc}", flush=True)
        return 125
    if seconds < 1:
        print("HEALTH REFUSED: no verification time remains before the rollback reserve", flush=True)
        return 125
    if sys.argv[1:] == ["--check-budget"]:
        return 0
    if len(sys.argv) < 2:
        print("HEALTH REFUSED: missing health command", flush=True)
        return 125
    print(f"HEALTH: checking live release (hard deadline {seconds}s)", flush=True)
    try:
        proc = subprocess.Popen(sys.argv[1:], start_new_session=True,
                                env={**os.environ, "PYTHONUNBUFFERED": "1"})
    except OSError as exc:
        print(f"HEALTH REFUSED: unable to start checker ({type(exc).__name__})", flush=True)
        return 125
    try:
        return proc.wait(timeout=seconds)
    except subprocess.TimeoutExpired:
        print(f"HEALTH TIMED OUT after {seconds}s; no verified result", flush=True)
        kill_group(proc, signal.SIGTERM)
        try:
            proc.wait(timeout=KILL_GRACE)
        except subprocess.TimeoutExpired:
            pass
        # A child may still hold the inherited output pipe after its parent exits.
        kill_group(proc, signal.SIGKILL)
        try:
            proc.wait(timeout=2)
        except subprocess.TimeoutExpired:
            print("HEALTH: checker did not exit after SIGKILL; returning failure", flush=True)
        return 124


if __name__ == "__main__":
    sys.exit(main())
