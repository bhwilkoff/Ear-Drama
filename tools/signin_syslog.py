#!/usr/bin/env python3
"""The system half of a Sign in with Apple attempt: the device's live syslog from the processes that talk to Apple
(akd, the AuthKit/AuthenticationServices agents) and the app, written to a file for lining up against
signindiag.log. The app only ever sees ASAuthorizationError 1000; the server's answer is in akd's lines here.
Needs a device usbmuxd can reach (USB, or Wi-Fi sync: `idevice_id -n` lists it); CoreDevice-only pairings
(an open Duo on Wi-Fi) are not reachable, and the tool says so instead of writing an empty file.
  python3 tools/signin_syslog.py <udid> <out.log> <minutes>"""
import subprocess, sys, time

PROCS = "akd|AuthenticationServicesAgent|AuthKitUIService|AppleIDAuthAgent|AppSSODaemon|EarDrama|accountsd"

udid, out, minutes = sys.argv[1], sys.argv[2], float(sys.argv[3])
def seen(flag):
    # Wi-Fi devices come and go from usbmuxd's Bonjour list between calls: ask a few times.
    for _ in range(15):
        if udid in subprocess.run(["idevice_id", flag], capture_output=True, text=True).stdout.split():
            return True
        time.sleep(1)
    return False

network = udid not in subprocess.run(["idevice_id", "-l"], capture_output=True, text=True).stdout.split()
if network and not seen("-n"):
    print(f"BLIND: {udid} is not reachable through usbmuxd (USB or Wi-Fi sync); no syslog captured")
    sys.exit(3)
cmd = ["idevicesyslog", "-u", udid, "--no-colors", "-p", PROCS, "-o", out] + (["-n"] if network else [])
p = subprocess.Popen(cmd)
try:
    time.sleep(minutes * 60)
finally:
    p.terminate()
    p.wait(timeout=10)
lines = sum(1 for _ in open(out, errors="replace"))
print(f"signin_syslog: {lines} lines in {out}" if lines else f"BLIND: syslog stream wrote nothing to {out}")
