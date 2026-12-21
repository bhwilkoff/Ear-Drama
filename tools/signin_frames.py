#!/usr/bin/env python3
"""Whole-display frames of a device every few seconds, named by wall-clock time, for lining up against
signindiag.log and the test's SIGNIN-MARK lines. System sheets (Sign in with Apple) are in the frame.
  python3 tools/signin_frames.py <udid> <outdir> <minutes>"""
import sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import apple_device as ad

udid, out, minutes = sys.argv[1], Path(sys.argv[2]), float(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
end = time.time() + minutes * 60
while time.time() < end:
    stamp = time.strftime("%H%M%S")
    ok, why = ad.capture(udid, out / f"f-{stamp}.png")
    if not ok:
        print("skip", stamp, why[-80:])
        time.sleep(2)
