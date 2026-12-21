#!/usr/bin/env python3
"""Guard: ATV.press rides one held-open connection, never a one-shot `atvremote ... select` per press.

2026-12-20 (tvOS release pass): 30 one-shot Selects, 11 reached the app with a phase missing or not at all; the app
played all 14 whole presses it got. A connection held open delivered 30 of 30.

    python3 tools/test_atv_press.py
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import apple_device as A  # noqa: E402


def main():
    fails = []
    ran = []
    A.ATV._run = lambda self, *cmd, timeout=40: ran.append(cmd) or type("R", (), {"returncode": 0, "stdout": "PowerState.On", "stderr": ""})()
    sent = []
    atv = A.ATV({"name": "tv", "address": "1.2.3.4", "pyatv_id": "AA"})
    atv.available = True
    atv._helper_press = lambda key: sent.append(key) or (True, "ok")
    ok, why = atv.press("select")
    if not ok or sent != ["select"]:
        fails.append(f"press did not go through the held connection: {sent}")
    if any("select" in cmd for cmd in ran):
        fails.append(f"press also ran a one-shot command: {ran}")
    A.ATV._run = lambda self, *cmd, timeout=40: type("R", (), {"returncode": 0, "stdout": "PowerState.Off", "stderr": ""})()
    sent.clear()
    ok, why = atv.press("select")
    if ok or sent:
        fails.append("a sleeping TV was pressed")
    if fails:
        print("FAIL\n" + "\n".join(fails))
        return 1
    print("ok: presses ride one held-open connection, and a sleeping TV is refused")
    return 0


if __name__ == "__main__":
    sys.exit(main())
