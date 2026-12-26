#!/usr/bin/env python3
"""A stopped web check takes its browser with it.

# MEASURES (function): after a web check is stopped, no headless browser is left running on the Mac
# IF RED (2): hold; stopped runs would leave browsers eating the owner's memory
# SEEN RED: tools/web_run.py: `            signal.signal(sig, _stop)` -> `            pass`
# RUN: python3 tools/test_web_run_cleanup.py
"""
import os
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

TOOLS = Path(__file__).resolve().parent


def alive(pid):
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False


def until(check, seconds=20):
    end = time.time() + seconds
    while time.time() < end:
        if check():
            return True
        time.sleep(0.05)
    return False


with tempfile.TemporaryDirectory() as tmp:
    pidfile, fake = Path(tmp) / "pid", Path(tmp) / "browser"
    # A stand-in browser that never announces itself: the script is stopped while it waits.
    fake.write_text(f"#!/bin/sh\necho $$ > '{pidfile}'\nexec sleep 60\n")
    fake.chmod(0o755)
    script = subprocess.Popen([sys.executable, "-c",
                               f"import sys; sys.path.insert(0, {str(TOOLS)!r}); import web_run; "
                               f"web_run.CHROME = {str(fake)!r}; web_run._launch({tmp!r})"])
    try:
        assert until(lambda: pidfile.exists() and pidfile.read_text().strip()), "the stand-in browser never started"
        browser = int(pidfile.read_text())
        script.terminate()
        script.wait(timeout=20)
        gone = until(lambda: not alive(browser), 10)
        if not gone:
            os.killpg(browser, signal.SIGKILL)
        assert gone, "FAIL: the browser outlived the stopped script"
    finally:
        if script.poll() is None:
            script.kill()

print("PASS: a stopped web check closes its browser")
