#!/usr/bin/env python3
"""The studio's pane on a real device (PLAYS-DESIGN §2.9 rule 7a; iOS-DESIGN §3.6f: no XCUITest on the open Duo).

Launches the DEBUG build muted, with the stub studio engine (no microphone) and a scratch store (nothing of the
person's is read or written), reads the app's last `[pane]` line, stops the app, and confirms it stopped. Run it with
the Duo open, flat, and in landscape, under its lease:

    python3 tools/studio_pane_check.py --device duo

Exit 0 the pane is right, 1 it is wrong, 2 nothing could be read (not a pass).
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time

import app_config
import apple_device
import bench
import devlease

ENV = {"APP_PANE_DIAG": "1", "APP_STUDIO_STUB": "1", "APP_MUTE": "1", "APP_SCRATCH": "1", "APP_SKIP_ONBOARD": "1",
       "APP_READER": "gut-53388", "APP_READER_PART": "role:NORA", "APP_READER_STUDIO": "1"}
LINE = re.compile(r"\[pane\] reader=(\d+) pane=(\d+) class=(\w+) safe=[-\d,]+ wordsLead=(-?\d+) "
                  r"wordsTrail=(-?\d+) wordsMid=(-?\d+) fold=(true|false)")


def judge(output):
    """(exit code, sentences) for the console's text: the last `[pane]` line decides."""
    found = LINE.findall(output)
    if not found:
        return 2, ["no [pane] line: the pane was not on screen, or the build has no door"]
    reader, pane, _, lead, trail, mid, fold = found[-1]
    if fold == "true":
        return 2, ["the screen is partly folded: open it flat"]
    wrong = []
    if not 340 <= int(pane) <= 380:
        wrong.append(f"the pane is {pane} of {int(reader)} pt, not 340 to 380")
    # The words, not the box around them: 1.3.29 put the box 16 in and the words flush against it.
    if int(lead) < 24:
        wrong.append(f"the heading's words start {lead} pt from the script's side, not 24")
    if int(trail) < 24:
        wrong.append(f"the heading's words end {trail} pt from the pane's trailing edge, not 24")
    # The script's title is centered 48 down on the open Duo; the empty bar is 82 tall.
    if int(mid) > 64:
        wrong.append(f"the heading is centered {mid} pt down, under an empty bar and not on the title's line")
    return (1, wrong) if wrong else (0, [f"pane {pane} of {reader} pt, words {lead} and {trail} pt in, heading {mid} pt down"])


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--device", default="duo")
    ap.add_argument("--play", default=ENV["APP_READER"])
    ap.add_argument("--part", default=ENV["APP_READER_PART"], help="the part to record, as role:NAME")
    ap.add_argument("--seconds", type=int, default=20)
    args = ap.parse_args()
    udid = bench.load()[args.device]["udid"]
    env = dict(ENV, APP_READER=args.play, APP_READER_PART=args.part)
    devicectl_env = dict(os.environ, DEVELOPER_DIR=app_config.DEVELOPER_DIR)
    with devlease.lease(args.device, task="studio pane check", wait=0):
        # --console stays attached and carries the app's prints; it is ours to end after `seconds`.
        run = subprocess.Popen(["xcrun", "devicectl", "device", "process", "launch", "--device", udid, "--console",
                                "--terminate-existing", "-e", json.dumps(env), app_config.APPLE_BUNDLE_ID],
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=devicectl_env)
        try:
            output, _ = run.communicate(timeout=args.seconds)
        except subprocess.TimeoutExpired:
            run.terminate()
            output, _ = run.communicate(timeout=30)
        # An app-only device may be asked to install, open, screenshot and stop, so no wake and no details call.
        for pid in apple_device.app_pids(udid) or []:
            apple_device._devicectl(["device", "process", "terminate", "--device", udid, "--pid", str(pid)], 60)
        time.sleep(3)
        left = apple_device.app_pids(udid)
    code, said = judge(output)
    for sentence in said:
        print(sentence)
    if left or left is None:
        print(f"could not confirm the app stopped: {left}")
        return 2
    print("app stopped")
    return code


if __name__ == "__main__":
    sys.exit(main())
