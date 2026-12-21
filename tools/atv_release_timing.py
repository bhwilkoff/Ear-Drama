#!/usr/bin/env python3
"""Release-build launch timing and Select-press accounting on the Apple TV (APP_LAUNCH_DIAG, LaunchDiag.swift).

  python3 tools/atv_release_timing.py install <App.app>
  python3 tools/atv_release_timing.py cold N [--cold-home]      N cold launches, one pulled log each
  python3 tools/atv_release_timing.py presses N                 N Select presses on Home's Resume, a log and a frame after each

Everything runs under the 'atv' lease, muted (APP_LAUNCH_DIAG=1 mutes the player even in Release), and ends by
terminating the app by pid and verifying it gone. Power is never touched.
"""
import argparse, json, re, subprocess, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import apple_device as ad  # noqa: E402
import bench  # noqa: E402
import devlease  # noqa: E402
from app_config import APPLE_BUNDLE_ID as BUNDLE  # noqa: E402

OUT = Path("build/tvrel")


def pull(udid, dest):
    ok, why = ad.pull_file(udid, BUNDLE, "Library/Caches/launchdiag.log", dest)
    return Path(dest).read_text() if ok else ""


def lines(text):
    out = []
    for ln in text.splitlines():
        ms, _, msg = ln.partition(" ")
        if ms.isdigit():
            out.append((int(ms), msg))
    return out


def first(ls, prefix):
    return next((ms for ms, m in ls if m.startswith(prefix)), None)


def launch(udid, mode="1"):
    t0 = time.time()
    ok, out = ad.launch(udid, BUNDLE, {"APP_LAUNCH_DIAG": mode})
    return ok, time.time() - t0, out


def cold(entry, n, mode):
    udid = entry["udid"]
    rows = []
    for i in range(n):
        ok, why = ad.terminate_verified(udid)[0], ""
        ok, secs, out = launch(udid, mode)
        time.sleep(4)
        ad.capture(udid, OUT / f"cold-{mode}-{i}-4s.png")
        time.sleep(8)
        text = pull(udid, OUT / f"cold-{mode}-{i}.log")
        ls = lines(text)
        row = {"i": i, "launch_cmd_s": round(secs, 2), "ok": ok,
               "app.init": first(ls, "app.init"), "catalog.open": first(ls, "catalog.open"),
               "home.init": first(ls, "home.init begin"), "home.appear": first(ls, "home.appear"),
               "home.focus": first(ls, "home.focus"), "home.loaded": first(ls, "home.loaded"),
               "lines": [f"{ms} {m}" for ms, m in ls]}
        rows.append(row)
        print(json.dumps({k: v for k, v in row.items() if k != "lines"}))
    (OUT / f"cold-{mode}.json").write_text(json.dumps(rows, indent=1))
    ad.teardown(entry)


def early(entry, n):
    """n relaunches, each with one Select sent a fixed time after the launch command returns (the press itself
    takes about as long again to reach the TV); the log says where focus was when it landed."""
    udid = entry["udid"]
    atv = ad.ATV(entry)
    delays = [0, 2, 4, 6, 8]
    rows = []
    for i in range(n):
        ad.terminate_verified(udid)
        ok, secs, out = launch(udid)
        time.sleep(delays[i % len(delays)])
        t0 = time.time()
        sent, why = atv.press("select")
        t1 = time.time()
        time.sleep(12)
        ls = lines(pull(udid, OUT / f"early-{i}.log"))
        row = {"i": i, "delay": delays[i % len(delays)], "sent": sent, "send_s": round(t1 - t0, 2), "since_launch_s": round(t1 - t0 + delays[i % len(delays)], 1),
               "landed": any(m.startswith("press.play") for _, m in ls), "presented": any(m.startswith("nowplaying.appear") for _, m in ls),
               "focus_ms": first(ls, "home.focus"), "log": [f"{ms} {m}" for ms, m in ls if not m.startswith(("onair", "topshelf", "catalog", "home.init", "home.appear"))]}
        rows.append(row)
        print(json.dumps({k: v for k, v in row.items() if k != "log"}))
        ad.capture(udid, OUT / f"early-{i}.png")
    (OUT / "early.json").write_text(json.dumps(rows, indent=1))
    ad.terminate_verified(udid)


def presses(entry, n):
    udid = entry["udid"]
    atv = ad.ATV(entry)
    ad.terminate_verified(udid)
    ok, secs, out = launch(udid)
    print("launched", ok, out[-80:])
    time.sleep(10)
    results = []
    prev = lines(pull(udid, OUT / "press-0.log"))
    for i in range(1, n + 1):
        before = len(prev)
        t0 = time.time()
        sent, why = atv.press("select")
        t1 = time.time()
        time.sleep(3)
        shot = OUT / f"press-{i:02d}.png"
        cap_ok, cap_why = ad.capture(udid, shot)
        cur = lines(pull(udid, OUT / f"press-{i}.log"))
        new = cur[before:]
        landed = any(m.startswith("press.play") for _, m in new)
        presented = any(m.startswith("nowplaying.appear") for _, m in new)
        focus_before = [m for _, m in prev if m.startswith("home.focus") or m.startswith("nowplaying.")]
        row = {"i": i, "sent": sent, "send_s": round(t1 - t0, 2), "why": why, "landed": landed, "presented": presented,
               "capture": cap_ok, "last_state_before": focus_before[-1] if focus_before else None,
               "new": [f"{ms} {m}" for ms, m in new]}
        results.append(row)
        print(json.dumps(row))
        # back to Home: Menu only while Now Playing is up (a Menu on Home would leave the app)
        for _ in range(3):
            lsn = cur
            up = [m for _, m in lsn if m.startswith("nowplaying.")]
            if not up or up[-1] != "nowplaying.appear":
                break
            atv.press("menu")
            time.sleep(3)
            cur = lines(pull(udid, OUT / f"press-{i}b.log"))
        prev = cur
    (OUT / "presses.json").write_text(json.dumps(results, indent=1))
    ad.teardown(entry)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd")
    ap.add_argument("arg", nargs="?")
    ap.add_argument("--cold-home", action="store_true")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    entry = bench.get("atv")
    with devlease.hold([bench.lease_name(entry)], task="atv release timing", wait=60):
        print("found power:", ad.ATV(entry).power_state())
        if a.cmd == "install":
            r = ad.devicectl("device", "install", "app", "--device", entry["udid"], a.arg, timeout=300)
            print((r.stdout + r.stderr)[-600:])
        elif a.cmd == "cold":
            cold(entry, int(a.arg), "cold" if a.cold_home else "1")
        elif a.cmd == "early":
            early(entry, int(a.arg))
        elif a.cmd == "presses":
            presses(entry, int(a.arg))
