#!/usr/bin/env python3
"""Drive the debug app on a real Android phone BY LABEL (uiautomator), one verb a call.

The device lease is the caller's: hold it (tools/devlease.py) and pass its holder pid in
DEVICE_LEASE_HOLDER_PID. Every capture deletes the target file first, so a failed dump
can never serve a stale tree. Mute is on in every launch (the door extras of app_config).

    adb_drive.py launch --es appname_start_tab record
    adb_drive.py tap "Start recording"          # first node whose text or content-desc matches
    adb_drive.py has "Recording"                # exit 0 when a node matches
    adb_drive.py labels                         # every label on screen
    adb_drive.py shot step-name                 # PNG into --out
    adb_drive.py key BACK | rotate 1 | shade
"""
import argparse
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import app_config as C  # noqa: E402

ADB = str(C.ADB)
PKG = C.ANDROID_PACKAGE_DEBUG
DEFAULT_SERIAL = C.DEVICES["android"]


def adb(serial, *args, binary=False, timeout=60):
    p = subprocess.run([ADB, "-s", serial, *args], capture_output=True, timeout=timeout)
    return p.stdout if binary else p.stdout.decode("utf-8", "replace")


def tree(serial, retries=3):
    """uiautomator cannot reach idle while media plays or a progress bar animates ("could not get idle state"):
    after a first failed dump the media is paused (muted, harmless), and a screen that still gives no tree is None."""
    for attempt in range(retries):
        if attempt == 1:
            adb(serial, "shell", "input", "keyevent", "KEYCODE_MEDIA_PAUSE")
            time.sleep(1)
        adb(serial, "shell", "rm", "-f", "/sdcard/ui.xml")
        adb(serial, "shell", "uiautomator", "dump", "/sdcard/ui.xml")
        xml = adb(serial, "shell", "cat", "/sdcard/ui.xml")
        if "<hierarchy" in xml:
            return ET.fromstring(xml[xml.index("<hierarchy"):])
        time.sleep(1)
    return None


def nodes(root):
    for n in root.iter("node"):
        m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", n.get("bounds", ""))
        if not m:
            continue
        b = tuple(int(x) for x in m.groups())
        yield n, b, n.get("text", ""), n.get("content-desc", "")


def find(root, label, exact=False):
    rx = re.compile(f"^{re.escape(label)}$" if exact else re.escape(label), re.I)
    best = None
    for n, b, t, d in nodes(root):
        if rx.search(t) or rx.search(d):
            if n.get("clickable") == "true" or best is None:
                best = (n, b, t, d)
                if n.get("clickable") == "true":
                    break
    return best


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--serial", default=DEFAULT_SERIAL)
    ap.add_argument("--out", default=str(C.QA_ROOT / "android-pass"))
    ap.add_argument("--exact", action="store_true")
    ap.add_argument("verb")
    ap.add_argument("rest", nargs=argparse.REMAINDER)
    a = ap.parse_args()
    s = a.serial
    v, r = a.verb, a.rest
    if v == "launch":
        cmd = ["shell", "am", "start", "-W", "-n", f"{PKG}/{C.ANDROID_MAIN_ACTIVITY}",
               "--ez", "appname_skip_onboard", "true", "--ez", "appname_mute", "true",
               "--ei", "appname_door_seconds", "0"] + r
        print(adb(s, *cmd)[-300:])
    elif v == "shot":
        Path(a.out).mkdir(parents=True, exist_ok=True)
        png = adb(s, "exec-out", "screencap", "-p", binary=True)
        p = Path(a.out) / f"{r[0]}.png"
        p.write_bytes(png)
        print(p)
    elif v in ("tap", "has", "wait"):
        label = r[0]
        deadline = time.time() + (float(r[1]) if len(r) > 1 else (15 if v == "wait" else 0))
        while True:
            root = tree(s)
            hit = find(root, label, a.exact) if root is not None else None
            if hit or time.time() >= deadline:
                break
            time.sleep(1.5)
        if not hit:
            print(f"NO MATCH: {label}")
            return 1
        n, b, t, d = hit
        if v == "tap":
            adb(s, "shell", "input", "tap", str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2))
        print(f"{'tapped' if v == 'tap' else 'found'}: {t or d!r} {b}")
    elif v == "labels":
        root = tree(s)
        if root is None:
            print("NO TREE: the screen never went idle; use `shot` for this step")
            return 1
        for n, b, t, d in nodes(root):
            if t or d:
                print(f"{b} {'C' if n.get('clickable') == 'true' else ' '} {t!r} {d!r}")
    elif v == "text":
        adb(s, "shell", "input", "text", r[0].replace(" ", "%s"))
    elif v == "key":
        adb(s, "shell", "input", "keyevent", f"KEYCODE_{r[0]}")
    elif v == "rotate":
        adb(s, "shell", "settings", "put", "system", "accelerometer_rotation", "0")
        adb(s, "shell", "settings", "put", "system", "user_rotation", r[0])
    elif v == "shade":
        adb(s, "shell", "cmd", "statusbar", "expand-notifications")
    elif v == "front":
        print(adb(s, "shell", "dumpsys window | grep -E 'mCurrentFocus'"))
    elif v == "swipe":
        adb(s, "shell", "input", "swipe", *r)
    return 0


if __name__ == "__main__":
    sys.exit(main())
