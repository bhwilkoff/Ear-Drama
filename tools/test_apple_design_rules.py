#!/usr/bin/env python3
"""Source checks for Apple design-doc rules that no unit test can reach
(menus, the TV shell, haptics call sites). Each check runs on the real source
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


def controls_menu(text):
    m = re.search(r"struct PlaybackCommands_macOS.*?\n}\n", text, re.S)
    return m.group(0) if m else ""


def no_bare_space_in_controls(text):
    """macOS-DESIGN §5.3: no Controls item takes a bare key."""
    menu = controls_menu(text)
    return bool(menu) and "modifiers: [])" not in menu and ".onKeyPress(.space)" in text


def menus_take_no_bare_key(files):
    """macOS-DESIGN §5.3: no menu item takes a bare key, and no two items take one chord (December 2026 G2, G3)."""
    chords = []
    for name, text in files.items():
        for m in re.finditer(r"struct (\w+Commands_macOS|StudioCommandItems)\b.*?\n}\n", text, re.S):
            if re.search(r"keyboardShortcut\([^()]*?, modifiers: \[\]\)", m.group(0)):
                return False
            chords += re.findall(r'keyboardShortcut\(("?[^()]*?"?), modifiers: (\[[^\]]*\]|\.\w+)\)', m.group(0))
    return len(chords) == len(set(chords))


def go_and_help_menus(text):
    """macOS-DESIGN §5.5, §5.6."""
    return all(s in text for s in (
        'CommandMenu("Go")', 'keyboardShortcut("f", modifiers: .command)',
        'keyboardShortcut("[", modifiers: .command)', "CommandGroup(replacing: .help)",
        "SiteLinks.credits", "SiteLinks.privacy", "SiteLinks.takedown"))


def tv_way_back(text):
    """tvOS-DESIGN §5.4: every tab root carries the Now Playing entry."""
    stack = re.search(r"private func stack<.*?\n    }\n", text, re.S)
    return bool(stack) and "NowPlayingEntry_tvOS()" in stack.group(0) and "store.isPlayerPresented = true" in text


def tv_versions(text):
    """tvOS-DESIGN §4.4, R5."""
    return "VersionsSection_tvOS(detail: detail)" in text and "recording: recording, presentPlayer: true" in text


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


def detail_share_twin(text):
    """iOS-DESIGN §4.4: Share carries the https twin."""
    return "ShareLink(item: SiteLinks.episode(episode.id)" in text


def tv_share_code(text):
    """tvOS-DESIGN §3.6: the TV's Share is a QR code of the https twin."""
    return ("ShareCodeSheet_tvOS(title: ItemLead.episodeTitle(episode), url: SiteLinks.episode(episode.id))" in text
            and "ShareCode.image(url.absoluteString)" in text)


def phone_shell_is_four_verbs(text, home):
    """iOS-DESIGN §3.1 (Decision 092, was 075's five): the bar is Home, Search, Record, Library at
    every width, Search holding Browse; no Surprise tab and no gate that lists one (the Duo's strip shows hidden tabs,
    2026-11-14); Stations and Surprise are Home's pushes."""
    tabs = re.findall(r"Tab\(AppTab\.(\w+)\.title", text)
    return (tabs == ["home", "search", "record", "library"]
            and "showsSurpriseTab" not in text and "AppTab.surprise" not in text
            and "AppTab.stations" not in text and "store.push(Route.surprise)" in home
            and "store.push(Route.stations)" in read("apple/Shared/HomeOnAir.swift"))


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


def red_means_recording(files):
    """Decision 064, owner 2026-10-29: "Red means recording." The record red is
    set only where recording happens, and the recording controls take it."""
    rx = re.compile(r"\bbrand(On)?Record\b")
    outside = [p for p, t in files.items()
               if not p.endswith(("Shared/RecordingScreen.swift", "Shared/StudioViews.swift", "Shared/PlaysGrammar.swift", "Core/Design.swift")) and rx.search(t)]
    rec = files.get("apple/Shared/RecordingScreen.swift", "")
    grammar = files.get("apple/Shared/PlaysGrammar.swift", "")
    return (not outside and rec.count("Color.brandRecord") >= 3
            and "case .record: Color.brandRecord" in grammar and "case .record: Color.brandOnRecord" in grammar)


def secondary_action_is_ink(files):
    """Decision 064: Keep (the take, once Use This Take) is an action, not wayfinding: an ink outline."""
    t = files.get("apple/Shared/RecordingScreen.swift", "")
    g = files.get("apple/Shared/PlaysGrammar.swift", "")
    i = t.find("controls.keep()")
    return ("case .ink: Color.brandPrimary" in g and i != -1
            and ".buttonStyle(.play(.ink))" in t[i:i + 200])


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

    mac = read("apple/macOS/ContentView_macOS.swift")
    phone = read("apple/iOS/ContentView_iOS.swift")
    tv = read("apple/tvOS/ContentView_tvOS.swift")
    detail = read("apple/Shared/ListScreens.swift")
    swift = {str(p.relative_to(ROOT)): p.read_text() for p in APPLE.rglob("*.swift") if "/Tests/" not in str(p)}

    cases = [
        ("Controls menu takes no bare key; Space is the window's", no_bare_space_in_controls, mac,
         mac.replace("Button(player.isPlaying ? \"Pause\" : \"Play\") { player.togglePlayPause() }",
                     "Button(player.isPlaying ? \"Pause\" : \"Play\") { player.togglePlayPause() }\n"
                     "                .keyboardShortcut(.space, modifiers: [])")),
        ("Go and Help menus", go_and_help_menus, mac, mac.replace('CommandMenu("Go")', 'CommandMenu("View")')),
        ("tvOS tab roots carry Now Playing", tv_way_back, tv,
         tv.replace("                        NowPlayingEntry_tvOS()\n", "")),
        ("tvOS Detail has Versions", tv_versions, tv, tv.replace("VersionsSection_tvOS(detail: detail)", "EmptyView()")),
        ("iPhone's bar is four verbs; Surprise from Home", lambda t: phone_shell_is_four_verbs(t, detail), phone,
         phone.replace("Tab(AppTab.record.title, systemImage: AppTab.record.symbol, value: AppTab.record)",
                       "Tab(AppTab.stations.title, systemImage: AppTab.stations.symbol, value: AppTab.stations)")),
        ("no Surprise tab gate returns", lambda t: phone_shell_is_four_verbs(t, detail), phone,
         phone + "\nprivate var showsSurpriseTab: Bool { true }\n"),
        ("tvOS Detail shares the https twin as a QR code", tv_share_code, tv,
         tv.replace("url: SiteLinks.episode(episode.id))", "url: episode.transcriptURL!)")),
        ("Detail shares the https twin", detail_share_twin, detail,
         detail.replace("SiteLinks.episode(episode.id)", "episode.transcriptURL!")),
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
        ("empty states go through EmptyState", empty_states_through_one_view, swift,
         {**swift, "x.swift": 'ContentUnavailableView("Nothing here", systemImage: "tray")'}),
        ("red means recording", red_means_recording, swift,
         {**swift, "apple/Shared/ListScreens.swift":
          swift["apple/Shared/ListScreens.swift"] + "\n.tint(Color.brandRecord)"}),
        ("the record control takes the red", red_means_recording, swift,
         {**swift, "apple/Shared/PlaysGrammar.swift":
          swift["apple/Shared/PlaysGrammar.swift"].replace(
              "case .record: Color.brandRecord", "case .record: Color.semanticError", 1)}),
        ("Keep is an ink action", secondary_action_is_ink, swift,
         {**swift, "apple/Shared/RecordingScreen.swift":
          swift["apple/Shared/RecordingScreen.swift"].replace("controls.keep() } label: {\n                    Label(\"Keep\", systemImage: \"checkmark\").frame(maxWidth: .infinity)\n                }\n                .buttonStyle(.play(.ink))", "controls.keep() } label: {\n                    Label(\"Keep\", systemImage: \"checkmark\").frame(maxWidth: .infinity)\n                }\n                .buttonStyle(.play(.way))", 1)}),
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
