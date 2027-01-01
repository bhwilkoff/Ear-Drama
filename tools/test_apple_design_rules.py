#!/usr/bin/env python3
"""SOURCE RULE: Apple design-doc rules about the source itself, or that no unit test can reach
(menu key chords, call sites, an empty Library's way to Account). Each check runs on the real source
and on a broken copy; a check that passes the broken copy is itself a failure.

    python3 tools/test_apple_design_rules.py
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APPLE = ROOT / "apple"


def read(rel):
    return (ROOT / rel).read_text()


def menus_take_no_bare_key(files):
    """macOS-DESIGN §5.3: no menu item takes a bare key, and no two items take one chord (December 2026 G2, G3)."""
    chords = []
    for name, text in files.items():
        for m in re.finditer(r"struct (\w+Commands_macOS|StudioCommandItems)\b.*?\n}\n", text, re.S):
            if re.search(r"keyboardShortcut\([^()]*?, modifiers: \[\]\)", m.group(0)):
                return False
            chords += re.findall(r'keyboardShortcut\(("?[^()]*?"?), modifiers: (\[[^\]]*\]|\.\w+)\)', m.group(0))
    return len(chords) == len(set(chords))


def sections_do_not_load_themselves(sources):
    """A section or rows view that can be empty never owns its loading: a List (and a lazy stack) never runs the
    task of a child with nothing in it, so it would stay empty for good (2026-11-25: Home's Record a play)."""
    for text in sources.values():
        for m in re.finditer(r"struct \w*(?:Section|Rows|Row|Scene)\w*: View \{.*?\n\}\n", text, re.S):
            body = re.search(r"var body: some View \{\n(?:\s*//[^\n]*\n)*(\s+)Group \{\n(.*?)\n\1\}\n(.*?)\n    \}\n", m.group(0), re.S)
            if not body or ".task" not in body.group(3):
                continue
            inner, pad = body.group(2), body.group(1).strip("\n") + "    "
            if re.match(r"\s*switch\b", inner) and "EmptyView()" in inner:
                return False
            always = f"\n{pad}}} else" in "\n" + inner or re.match(r"\s*if [^\n]*\} else \{[^\n]*\}\s*$", inner)
            if re.match(r"\s*if\b", inner) and not always:
                return False
    return True


def haptics_through_mapping(files):
    """iOS-DESIGN §6.5: no feedback call names the system's feedback directly."""
    bad = []
    for path, text in files.items():
        if path.endswith("Core/Haptics.swift"):
            continue
        if re.search(r"\.sensoryFeedback\(\s*\.", text) or "FeedbackGenerator" in text:
            bad.append(path)
    return not bad


def player_numbers_named_once(files):
    """iOS-DESIGN §5.7: no player-number literal outside PlayerNumbers."""
    audio = files["apple/Core/Player/AudioPlayer.swift"]
    sleep = files["apple/Core/Player/SleepTimer.swift"]
    return ("skip(by: -3)" not in audio and ">= 5 {" not in audio and "[0.75" not in audio
            and "fadeSeconds: TimeInterval = 10" not in sleep)


def empty_states_through_one_view(files):
    """iOS-DESIGN §7.4: a title-only or search empty state is EmptyState, never
    a ContentUnavailableView of its own."""
    rx = re.compile(r'ContentUnavailableView\(\s*"|ContentUnavailableView\.search')
    return not [p for p, t in files.items() if not p.endswith("Shared/EmptyState.swift") and rx.search(t)]


# The bare fields, by file and first argument, each in a container the system draws (iOS-DESIGN §6.6).
SYSTEM_DRAWS = {
    ("OwnScreens.swift", '"Title"'): "Form row",
    ("OwnShareViews.swift", '"Note (optional)"'): "Form row",
    ("ReadViews.swift", '"Your name"'): "Form row",
    ("ReadViews.swift", '"Class code"'): "Form row",
    ("ReadViews.swift", '"Paste names'): "grouped List row",
    ("RelayViews.swift", '"Class code"'): "grouped List row",
    ("ClassPrivacyViews.swift", '"Approved by"'): "grouped List row",
    ("PlaysScreens.swift", '"Your name"'): "alert",
    ("InviteScreen.swift", '"Your name"'): "alert",
    ("SharedPlaysViews.swift", '"Your name"'): "alert",
    ("SharedPlaysViews.swift", '"Note"'): "Form row",
    ("SharedPlaysViews.swift", '"Name"'): "Form row",
    ("ReadRoomReader.swift", '"Line number"'): "alert",
    ("ReadRoomReader.swift", '"Code on the TV"'): "Form row",
    ("ClassReviewViews.swift", '"Note to'): "unpictured: needs a signed-in class",
}


# Fields still in the system's rounded border, by file and how many: each screen needs a signed-in class or a live room,
# or is a Mac popover that an app opened in the background does not present, so it is not changed until it can be
# pictured.
UNPICTURED = {
    "ClassPrivacyViews.swift": 1,  # Publish: Credit name
    "ReadRoomReader.swift": 1,     # a leader's note on a take
    "ScriptReader.swift": 1,       # the Mac reader's search popover
    "SeatPinStep.swift": 1,        # the seat card PIN
}


def fields_through_one_view(files):
    """iOS-DESIGN §6.6, macOS-DESIGN §6.4: a text field is the app's own field (`.pageField`), never the system's
    rounded border; a bare one stands only where the system draws its container."""
    for path, text in files.items():
        if text.count(".roundedBorder") > UNPICTURED.get(path.rsplit("/", 1)[-1], 0):
            return False
        if path.endswith("Shared/PageField.swift"):
            continue
        lines = text.split("\n")
        for i, line in enumerate(lines):
            m = re.search(r"\bTextField\(\s*", line)
            if not m or line.lstrip().startswith("//"):
                continue
            chunk = [line]
            for after in lines[i + 1:]:
                if not after.lstrip().startswith((".", "#if", "#endif", "//")):
                    break
                chunk.append(after)
            if ".pageField(" in "\n".join(chunk):
                continue
            if ".roundedBorder" in "\n".join(chunk) and path.rsplit("/", 1)[-1] in UNPICTURED:
                continue
            name, arg = path.rsplit("/", 1)[-1], line[m.end():]
            if not any(f == name and arg.startswith(first) for f, first in SYSTEM_DRAWS):
                return False
    return True


def titles_wear_the_face(files):
    """iOS-DESIGN §6.2: the navigation bar's titles are set once, at launch, in the bundled face."""
    face = files.get("apple/iOS/NavigationTitleFace_iOS.swift", "")
    calls = sum(t.count("NavigationTitleFace.install()") for t in files.values())
    return calls == 1 and "largeTitleTextAttributes" in face and "TypeRamp.displayFontName" in face


def casting_shows_no_line_ids(files):
    """AGENTS, raw data never shows: no view prints a casting range's ends, which are line ids."""
    return not [p for p, t in files.items() if re.search(r"\\\(\w+\.(?:from|to)\b(?!\s*[=!]=)", t)]


def make_a_class_is_at_the_top(files):
    """iOS-DESIGN §4.19b item 5 (owner, December 2026): Make a Class is a toolbar item on Record, never a row under
    the plays, which run past a thousand."""
    toolbar = re.search(r"\n        \.toolbar \{\n(.*?)\n        \}\n", files["apple/Shared/RecordScreen.swift"], re.S)
    return bool(toolbar) and '"make-class"' in toolbar.group(1)


def enter_code_is_in_the_bar(files):
    """iOS-DESIGN §4.14: Join With a Code is a toolbar item on Record, and no code field stands on the page."""
    screen = files["apple/Shared/RecordScreen.swift"]
    toolbar = re.search(r"\n        \.toolbar \{\n(.*?)\n        \}\n", screen, re.S)
    bar = toolbar.group(1) if toolbar else ""
    return '"join-open"' in bar and 'Button("Join With a Code")' in bar and "TextField(" not in screen and "JoinField(" not in screen


def red_means_recording(files):
    """Decision 064, owner 2026-10-29: "Red means recording." The record red is
    set only where recording happens, and the recording controls take it."""
    rx = re.compile(r"\bbrand(On)?Record\b")
    outside = [p for p, t in files.items()
               if not p.endswith(("Shared/StudioViews.swift", "Shared/PlaysGrammar.swift", "Core/Design.swift")) and rx.search(t)]
    rec = files.get("apple/Shared/StudioViews.swift", "")
    grammar = files.get("apple/Shared/PlaysGrammar.swift", "")
    return (not outside and rec.count("Color.brandRecord") >= 1
            and "case .record: Color.brandRecord" in grammar and "case .record: Color.brandOnRecord" in grammar)


def library_empty_keeps_navigation(text, struct):
    """iOS-DESIGN §7.4, tvOS-DESIGN §7.3a: an empty Library is the empty state
    at the head of the list, with Account and About (the site pages) still under it (direction B)."""
    m = re.search(r"struct " + struct + r": View \{.*?\n}\n", text, re.S)
    body = m.group(0) if m else ""
    empty, account, links = body.find("EmptyState("), body.find("AccountRow()"), body.find("About Ear Drama")
    # tvOS draws no List (§3.0): the page is a scroll view of the same things in the same order.
    lst = max(body.rfind("List {", 0, empty), body.rfind("ScrollView(.vertical) {", 0, empty))
    return (-1 < lst < empty < account < links) and "} else {" not in body[empty:empty + 200]


def main():
    failed = 0

    def ok(cond, msg):
        nonlocal failed
        print(f"  {'ok  ' if cond else 'FAIL'}  {msg}")
        if not cond:
            failed += 1

    tv = read("apple/tvOS/ContentView_tvOS.swift")
    detail = read("apple/Shared/ListScreens.swift")
    swift = {str(p.relative_to(ROOT)): p.read_text() for p in APPLE.rglob("*.swift") if "/Tests/" not in str(p)}

    cases = [
        ("haptics go through Haptic", haptics_through_mapping, swift,
         {**swift, "x.swift": ".sensoryFeedback(.success, trigger: x)"}),
        ("player numbers named once", player_numbers_named_once, swift,
         {**swift, "apple/Core/Player/AudioPlayer.swift":
          swift["apple/Core/Player/AudioPlayer.swift"].replace(
              "-PlayerNumbers.interruptionRewindSeconds", "-3")}),
    ]
    cases += [("no menu item takes a bare key or a chord twice", menus_take_no_bare_key, swift,
               {**swift, "apple/Shared/StudioViews.swift": swift["apple/Shared/StudioViews.swift"].replace(
                   'Button("Microphone…") { studio.recheck(force: true) }',
                   'Button("Microphone…") { studio.recheck(force: true) }.keyboardShortcut("m", modifiers: [])', 1)})]
    home_rows = {k: v for k, v in swift.items() if k.startswith(("apple/Shared/", "apple/tvOS/"))}
    cases += [
        ("a section that can be empty never loads itself", sections_do_not_load_themselves, home_rows,
         {**home_rows, "apple/Shared/HomeRows.swift": home_rows["apple/Shared/HomeRows.swift"].replace(
             "                    }\n                }\n            }\n        }\n    }\n}\n#endif",
             "                    }\n                }\n            }\n        }\n        .task { await finished.load() }\n    }\n}\n#endif", 1)}),
        ("the casting board prints no line id", casting_shows_no_line_ids, home_rows,
         {**home_rows, "x.swift": 'Text("\\(a.from ?? "start") to \\(a.to ?? "end")")'}),
        ("Make a Class is at the top of Record", make_a_class_is_at_the_top, swift,
         {**swift, "apple/Shared/RecordScreen.swift":
          swift["apple/Shared/RecordScreen.swift"].replace('.accessibilityIdentifier("make-class")', "", 1)}),
        ("Join With a Code is in Record's bar, and no code field is on the page", enter_code_is_in_the_bar, swift,
         {**swift, "apple/Shared/RecordScreen.swift":
          swift["apple/Shared/RecordScreen.swift"].replace('Button("Join With a Code")', 'Button("Join")')}),
        ("empty states go through EmptyState", empty_states_through_one_view, swift,
         {**swift, "x.swift": 'ContentUnavailableView("Nothing here", systemImage: "tray")'}),
        ("fields go through one view", fields_through_one_view, swift,
         {**swift, "apple/Shared/JoinSheet.swift": swift["apple/Shared/JoinSheet.swift"].replace(
             ".pageField(focused: $focused)", "", 1)}),
        ("navigation titles wear the app's face", titles_wear_the_face, swift,
         {**swift, "apple/iOS/NavigationTitleFace_iOS.swift":
          swift["apple/iOS/NavigationTitleFace_iOS.swift"].replace("TypeRamp.displayFontName", '"Helvetica"')}),
        ("no system rounded border", fields_through_one_view, swift,
         {**swift, "x.swift": ".textFieldStyle(.roundedBorder)"}),
        ("red means recording", red_means_recording, swift,
         {**swift, "apple/Shared/ListScreens.swift":
          swift["apple/Shared/ListScreens.swift"] + "\n.tint(Color.brandRecord)"}),
        ("an empty Library keeps Account and the site pages",
         lambda t: library_empty_keeps_navigation(t, "LibraryScreen"), detail,
         detail.replace("            AccountRow()\n", "", 1)),
        ("an empty TV Library keeps Account and the site pages",
         lambda t: library_empty_keeps_navigation(t, "LibraryScreen_tvOS"), tv,
         tv.replace("                            AccountRow()\n                                .frame(maxWidth: 640, alignment: .leading)\n", "", 1)),
    ]
    for name, check, real, broken in cases:
        ok(check(real), name)
        ok(broken != real and not check(broken), f"{name}: catches a broken copy")

    print(f"{failed} check(s) FAILED" if failed else f"all {len(cases)} Apple design rules hold, each with a negative control")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
