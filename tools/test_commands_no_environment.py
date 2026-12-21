#!/usr/bin/env python3
"""A Commands body has no SwiftUI environment: a view built there that reads @Environment(Object.self) traps with "No
Observable object of type ... found" the moment its menu is built (2026-12-20: opening a studio window on the Mac aborted the
app, because StudioCommandItems read @Environment(AudioPlayer.self) inside RecordingCommands_macOS). Objects are passed in."""
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent / "apple"
src = (root / "Shared" / "StudioViews.swift").read_text()
m = re.search(r"struct StudioCommandItems: View \{(.*?)\n    var body", src, re.S)
bad = bool(m and "@Environment" in m.group(1))
print("StudioCommandItems reads @Environment: the Recording menu aborts the app" if bad else "ok: StudioCommandItems takes its player as a parameter")
sys.exit(1 if bad else 0)
