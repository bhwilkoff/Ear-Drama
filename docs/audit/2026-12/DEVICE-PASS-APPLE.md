# Apple device pass, 2026-12-19

The make-an-ear-drama flow had never run on an Apple device. This pass built the app once for iOS, once for
macOS and once for tvOS (debug, installed over the existing debug installs, data kept), drove it on the real
devices with a new tap-tier test (`apple/UITests/MakeFlowUITests.swift`), and read every frame. Frames are in
`docs/audit/2026-12/device-pass-apple/` (resized to 700 px; the full set stays in the run's result bundles under
`build/qa/`, which are not committed). Everything ran muted; the real microphone heard only the room.

## Devices and builds

| Device | Build | State found | Driven |
|---|---|---|---|
| iPhone 12 (`iphone`) | 1.2.48 (230) debug, `tools/ios_uitest.py` | unlocked, no Ear Drama running (Tidbits Trivia in the background, left alone); microphone refused for Ear Drama | yes, personas 1 to 4 and 6 |
| iPad Pro 12.9 (`ipad`) | the same build | unlocked | **blocked**: "Timed out while enabling automation mode", the iPadOS passcode prompt for UI Automation; never typed, skipped |
| iPhone Duo (`duo`, open) | the same build | unlocked, open | partly: stranger, studio and a take (frames come from the harness's per-display capture) |
| Mac (this machine) | 1.2.48 debug, `build/dd-mac` | no EarDrama running | doors and window captures only (the owner may be at the Mac: no clicks) |
| Apple TV 4K "Ben Bedroom" (`atv`) | 1.2.48 debug tvOS | asleep; woken through pyatv; left ON (the rule is never sleep a test device) | `home`, `search`, `browse-plays` scenarios |

Leases: `iphone`, `ipad`, `duo`, `mac`, `atv` were each taken for their run and released (`devlease.py` shows an empty
bench). No simulator was started. Disk was at 13 GB free; the build products are deleted at the end.

## Persona 1, the stranger (iPhone 12)

| Step | What the frame showed | Verdict |
|---|---|---|
| Record, the first 5 seconds (`iphone-stranger-1-record`) | the search field, the Code or link field with Join, then Today's Scene as a purple card with four lines of the script and Try a Line, Hear It, Read | pass: one clear lead |
| Scrolled (`iphone-stranger-2-record-scrolled`) | "Scenes for two voices" and "Ten minutes or less" rails, title blocks with the voice bar | pass |
| A play with 3 parts, its page (`iphone-cast-sheet-*`) | Answering the Phone: Record This (ink), Read, Read Together, then the parts | pass |
| Record This, the cast sheet, first screen (`iphone-cast-sheet-before`) | **two full-width sign-in buttons stood above the parts**; Take Part was below the tab bar | **defect D1, fixed** (`iphone-cast-sheet-invite-first`, then `iphone-cast-sheet-after-fix`: Take Part on the first screen, Invite below the parts) |

## Persona 2, the director (iPhone 12)

| Step | What the frame showed | Verdict |
|---|---|---|
| Take Part, name alert | "Take this part" with a name field; the part card then reads "Tester · 0 of 22" | pass |
| Start Recording with the microphone refused (`iphone-mic-refused`) | the red Start Recording stays, "Ear Drama needs the microphone to record your part." and Open Settings | pass (PLAYS-DESIGN 4.7 rule 1) |
| Settings (`iphone-settings-microphone`) | Ear Drama's page has the Microphone switch; turning it on relaunches the app (iOS does that) | pass |
| Start Recording with the microphone allowed | **the app crashed** (`EarDrama-2026-12-19-181825.ips`: `installTap` raised on an input node that read 2 ch at 0 Hz) | **defect D2, fixed** |
| The microphone check (`iphone-mic-check`, `-5s`) | "iPhone Microphone", a level meter in ink that moved in the quiet room, "No Headphones", "Cues are shown, not played.", Start Recording | pass (4.3 rules 3, 5; the quiet room moved the meter, so the dead-input refusal "No sound from this microphone." did not show: not testable with a live microphone) |
| Two lines, Step mode (`iphone-recording`, `iphone-take-review`) | red dot, "Recording 0:03", meter, the line outlined dashed; after Stop the review row Again, With Cue, Keep and "Take 1 of 1" | pass; **D3** below |
| Put Down, take it again (`iphone-put-down`) | "43 lines still need a voice", the part card "2 of 22", Take Part back; the studio reopens at Start Recording | pass: the two takes survive |
| A very short scene to the end | a script typed in (Two Doors, 2 parts, 4 lines), both parts recorded, the page says Recorded (`iphone-recorded`) | pass |
| Recorded, Play (muted) | Play leads in ink, Share and Save a Copy beside it, each part "Tester · recorded, 2 lines" with Record Again | pass |
| Save a Copy and Share (`iphone-save-copy-panel`) | the Files panel, "Save as Two Doors" with an **MP4 video glyph**; the staged file was `Two Doors.mp4` | **defect D4, fixed** (after: `Two Doors.m4a`) |
| The M4A | pulled with `devicectl device copy from`: `afinfo`: file type m4af, 1 ch, 48000 Hz, aac, 118.6 s, 1,448,838 bytes; `ffprobe`: Audio aac (LC) mp4a, 48000 Hz, mono, 97 kb/s | pass (the takes are whole 30-second room captures: a quiet reader is kept untrimmed, 4.7 rule 2) |

D3 (open, seen once): on a line that has a cue (Nora answers Mrs. C), the round control read **Cancel** while the status
row read "Recording 0:26" and went on to 2:10; the control never offered Stop, so the take ran until the test ended.
On a line with no cue the control read Stop. A run with a render probe in the control did not reproduce it (the
phase went cue, listening in one second and the control followed). Not fixed: no cause was found. The next pass
should press the control by label on a cue line and read the frame.

## Persona 3, Join (iPhone 12)

| Step | Frame | Verdict |
|---|---|---|
| "ABCD" (`iphone-join-short-code`) | "That is not a code or an Ear Drama link." | pass |
| A 6-character code | the room screen: "No reading with that code." | pass |
| The same code as a link | the same refusal | pass |
| An 8-character class code (`iphone-join-class-code`) | "No class has that code." No sign-in sheet came up | pass; the sign-in sheet was not reached, nothing was signed in |
| The share card | not reached: a real room code was not available | not tested |

## Persona 4, the reader and Listen Through

The reader is where the studio lives and ran (page, part tint, the outlined line, the dock). Listen Through played
nothing audible by design (muted); Read Along was not pressed. Verdict: reader pass, Listen Through not exercised.

## Persona 5, listening basics

| Device | Step | Verdict |
|---|---|---|
| Mac | Record (`mac-record`), a play's page (`mac-play-page`), the production window (`mac-production-window`: cast on the left, "Choose a part"), the reader with the studio pane (`mac-reader-studio`, Start Recording over the cast) | pass. The door asked for Answering the Phone and the studio window restored an earlier session's The Philanderer: window restoration wins over `APP_READER` (note, not fixed) |
| Mac menu bar | App, File, Edit, View, Go, Controls, Recording, Casting, Reader, Marks, Window, Help; Recording holds one item, Record; File has New Script, Open Script | pass; the Radio window is in the Window menu |
| Apple TV | Home (`tv-home`: On the air, Listen Live, All Stations, Surprise, station tiles), Search (`tv-search`: keyboard, Shows with filters and 2,663 single recordings), Search on Plays (`tv-search-plays`: 1,186 plays, "Ten minutes or less") | pass: focus lands on Listen Live and on the first key |
| Apple TV | a show page, radio mode, Top Shelf Continue, the pairing screen | **not tested** (no remote presses; the doors reach none of them) |
| iPhone Duo (open) | the studio as a page on the left and the studio panel on the right (`duo-open-studio`: Run through, Line by line, Step, the red Record control, takes, cast); it recorded two lines | pass. The mode shown is the Duo's own remembered one (Line by line); the end-to-end Recorded state was not reached there because the test presses Step's review |
| Duo fold and unfold mid-take | **not testable by an agent** (a hand folds it) | not tested |
| iPad | blocked by the UI Automation passcode prompt | not tested |

## Persona 6, interruptions (iPhone 12)

| Step | Frame | Verdict |
|---|---|---|
| Home button mid-take, back (`iphone-after-home`) | the take is kept ("Take 1 of 1"), "The microphone stopped.", Again, With Cue, Keep; it did not resume | pass (4.4a says Apple has no separate sentence for leaving) |
| Rotate to landscape (before the fix) | **crash** (`EarDrama-2026-12-19-201709.ips`, `ReaderSpread.body`, a range with its start past its end) | **defect D5, fixed** |
| Rotate to landscape (after, `iphone-landscape`) | no crash, take kept; but the page area is empty and the dock fills over half the screen | **D6, open**: a phone in landscape shows no script while the studio is open |
| Back to portrait (`iphone-portrait-again`) | page and take as before | pass |
| Lock and unlock | not done: never sleep a test device | not tested |
| Control Center | not done: no shade captures | not tested |
| The route changing | an unplug is not possible for an agent | not tested |

## Defects, cause and fix

| Id | Defect | Cause | Fix |
|---|---|---|---|
| D1 | The signed-out cast sheet put two sign-in buttons above the parts | `SharedProductionSection` drew `SignInButtons` inline and sat above the parts | an outlined **Invite** with the refusal under it, below the parts when signed out and not shared; pressing it opens `InviteSignInSheet`. UI test: Take Part is hittable on the first screen and no "Sign in with Apple" is on it (failed on the old layout, seen) |
| D2 | First Start Recording after the microphone was allowed aborted the app | `EngineLiveAudio` touched `engine.inputNode` for the first time after `engine.start()`; the node then read 2 ch at 0 Hz and `installTap` raised an Objective-C exception | `start()` reads the input node before the engine starts (the device log then read 1 ch 48000 Hz); `CaptureFormat.usable` guards both tap installs and a stale format ends in "The microphone stopped." instead of an abort. Unit test `CaptureFormatTests` with a mutant |
| D4 | Save a Copy and Share named the file `.mp4` with a video glyph | `UTType.mpeg4Audio` is `public.mpeg-4-audio`, whose preferred extension is `mp4` (checked with a Swift script) | `MixFile.contentType` is `com.apple.m4a-audio`; the exporter, the document and the Transferable use it. Unit test `MixFileTypeTests` with a mutant; on the device the staged file is `Two Doors.m4a` |
| D5 | Rotating the phone with the studio open crashed | `ReaderSpread` built `first..<min(first + per, pageCount)`; a spread past the last page while the layout is rebuilt makes first greater than last | `ReaderMath.pages(spread:per:count:)` clamps. Unit test `ReaderSpreadTests` with a mutant; on the device the rotation test passes |
| D7 | The review row's "With Cue" read "With..." on an iPhone 12 | three equal buttons in 390 pt | `lineLimit(1)` and `minimumScaleFactor(0.7)`; the frame after reads "With Cue" |

The unit tests run in `apple-plays-check.yml` on the cloud runner (this machine ran no unit tests: only the tap tier on
the devices). D2, D4 and D5 each show their failing state on the device in the frames and crash logs above.

## What could not be tested, and why

- iPad: the UI Automation passcode prompt; the passcode is the owner's step once per device.
- Duo: fold and unfold (hands), the Recorded state (the test is written for Step mode, the Duo remembered Line by
  line and the pass did not change the owner's setting). The harness's own screenshots on an open Duo are flat;
  its per-display captures were used.
- A dead microphone: the real microphone moved the meter in a quiet room.
- Lock, Control Center, the audio route: rules (never sleep a device, no shade captures) and hardware.
- Apple TV: a show page, radio mode, Top Shelf, pairing: no press path; the TV was woken and left on.
- Sign-in, a real room, a class: stopped before any account step.
- D3 (a take that offered Cancel) and D6 (landscape) are open.

## Changes to the binding docs

`docs/iOS-DESIGN.md` §4.12a (Invite signed out) and §4.19a (the make flow has now run on the iPhone 12).


## Update 2026-12-20
D6 (phone landscape, studio open: blank page, dock over half the screen): fixed in 1.2.61 by `ReaderMath.studioPlace`: on a compact-height phone narrower than 860 pt the dock sits in a 320 pt column beside the page. Built and tested in Core; the landscape page has not been seen on a device.


## iPad pass 2026-12-20

iPad Pro 12.9 (5th generation), bench name `ipad`, UI Automation on, muted, real device. `MakeFlowUITests`, first run on 1.2.62 debug (3 of 5 failing), then three runs after the fixes below. Frames are in `device-pass-apple/` with an `ipad-` prefix.

| Step | Frame | Verdict |
|---|---|---|
| testStranger (Record's first look) | not kept | PASS before and after. |
| testInterruptions (Home, return, rotate) | not kept | PASS. One full-suite run died with "Test crashed with signal kill" right after the rotation back to portrait (no EarDrama crash log, no jetsam entry on the device); the same test alone, and the next full run, passed. Open: an intermittent runner death on the iPad, not yet explained. |
| testDirector: the mic check | `ipad-mic-check-landscape-headphones.jpg` | TEST problem, fixed. The check showed ("iPad Microphone", "Headphones" row, Start Recording held until the meter moves). The test asserted the iPhone's route text ("No Headphones", "Cues are shown, not played", "iPhone Microphone"); the iPad had a headphone route, where the note is absent by design (`MicCheckView`). The test now reads the route first and asserts the matching words, and the input name as "(iPhone\|iPad) Microphone". The sideways frame was the harness leaving the iPad in landscape from an earlier test (the screenshot is the raw portrait buffer); `start` now sets portrait. |
| testShort: the studio | `ipad-before-studio-no-pane-portrait.jpg`, `ipad-after-studio-pane-portrait.jpg` | APP defect, fixed. In portrait (1024 pt, over the 860 pt switch) the studio opened with no pane and no dock: nothing to press. On iOS 27.1 and later `ArrangementView` was used on the iPad and drew no secondary pane in portrait (landscape drew it). The iPad now takes the plain side-by-side (`ScriptReader.swift` `arranged`); `ArrangementView` stays for the Duo and the iPhone. |
| testShort: Recorded leads with Play | `ipad-after-recorded.jpg` | PASS once the studio could be used: Recorded, Play, share, save. |
| Studio pane's round Record control | `ipad-after-studio-pane-portrait.jpg` | APP defect, fixed. The caption wrapped to "Recor / d" under a 52 pt button; it is now one line (`StudioViews.swift` `RecordControl`). |
| Cast column, Two Doors in portrait | `ipad-before-part-cards-truncated.jpg`, `ipad-after-cast-column.jpg` | APP defect, fixed. The part cards' verbs read "P...", "R...", "Le...", "T..." in a column about 37 percent of the width. `CardVerbs` stacks them when the row does not fit, and `PlayButtonStyle` scales a label down to 0.7 before it truncates ("Leave Sil..." is now "Leave Silent"). Applies to the held, open and shared part rows. |
| testJoin | `join-1-record` | TEST problem, fixed. The run died ("signal kill") while `snap` read up to 120 elements one by one on a tall iPad Record page with the keyboard up. `snap` now attaches one `app.debugDescription`. PASS after. |
| "Delete Ear Drama" in red | `ipad-after-cast-column.jpg` | Owner-rule conflict, not changed: red means a take being recorded only, and this row is the system's destructive role (a red `Button(role: .destructive)`). The owner decides whether it takes the ink color with a confirmation. |

Seen and not changed: in portrait the production page keeps its left column (about 600 pt) beside a nearly empty "Choose a part" pane; wasted width, no defect. The iPad's quiet room moved the meter within 10 s in all three runs after the first; the dead-microphone message did not appear.

Result: after the fixes `MakeFlowUITests` 5 of 5 on the iPad (last run, build 248); once in a full run `testInterruptions` was killed (above) and passed alone.


## Re-pass 2026-12-20 (1.2.75): iPhone and Duo

Local debug build 257 of main at 29a23718, installed by `tools/ios_uitest.py` on the iPhone 12 (bench `iphone`) and, by UDID, on the iPhone Duo (`duo` is not in the bench manifest, so the runner drove it ad hoc and its lease was keyed by the UDID). Muted, UI Automation already on, no passcode touched, no device locked or slept. Frames in `device-pass-apple/` with a `repass-` prefix. The Duo was open (unfolded) the whole time; fold and unfold are hands and were not driven. The Duo's `XCUIScreen` and `app.screenshot()` frames are one flat black on this build (the harness's blind check says so), so a Duo step is judged from the UI hierarchy attachments and the two frames the harness's per-display capture caught.

Both owner devices ran tests with `APP_RESET_USER_STATE`, which sets their lists aside; at the end each got one plain muted launch (no test door) so the app put the lists back, then was terminated by pid and confirmed not running. The restore itself was not read back from the device.

| Step | Device | Frame | Verdict |
|---|---|---|---|
| `MakeFlowUITests` (5 tests) | iPhone 12 | the frames below | 5 of 5 PASS, no new crash log |
| `MakeFlowUITests` (5 tests, plus the new `testControlMatchesStatus`) | Duo, open | hierarchy attachments | first run 5 of 6; `testShort` failed. TEST problem, fixed: the Duo remembers Line by line, where a kept take leaves the line current, so the test recorded line 1 twice per part (the page read "Tester · 1 of 2", never Recorded) and once pressed a Stop that had gone. `recordLines` now presses Next Line when no Keep is offered and only presses Stop when no Keep is on screen. After: `testShort` PASS, the Recorded state is on the hierarchy ("2 parts, 4 lines, Recorded", Play, Share, Save a Copy, both parts "Tester · recorded", Record Again) |
| D3: Cancel instead of Stop on a take | both | `repass-iphone-cue-playing-cancel.jpg` | NOT reproduced. New `testControlMatchesStatus` reads the round control every half second for 8 s on three lines and fails on Cancel beside a "Recording" row: iPhone 12 and Duo both PASS (pairs seen: Record, Stop without a timer yet, Stop with "Recording 0:0n"; never Cancel with a Recording row). What does show Cancel is the cue playing before the microphone opens (`repass-iphone-cue-playing-cancel.jpg`: status row "MRS. C", control Cancel, outlined line dashed): the old test pressed whatever read "Stop" or "Cancel" at 3 s, so an 1.2.48 reading of Cancel during a long cue is the designed state. The "Recording 0:26" beside Cancel in the 1.2.48 notes is not explained; D3 stays open and watched |
| D6 landscape studio on a compact phone | iPhone 12 | `repass-iphone-landscape-before-truncated.jpg`, `repass-iphone-landscape-after-review-row.jpg` | the 1.2.61 fix holds: page on the left, a 320 pt dock column on the right. APP defect found in it, fixed: the review row read "Ag..." and "Wit..." there. `StudioTransport` now draws icons and words when the three fit at their own width and words alone when they do not (`ViewThatFits`, `ReviewLabel`); after: "Again", "With Cue", "Keep" whole. In portrait on a 390 pt phone the row now also falls to words alone (the three with glyphs need about 377 pt of 350): a visible change, the glyph went |
| Recorded state | iPhone 12 | `repass-iphone-recorded.jpg` | pass: "2 parts, 4 lines, Recorded", Play leads, Share, Save a Copy, both parts recorded, Record Again. The sound card's verbs sit under the tab bar until scrolled (not a defect) |
| Studio, Step | iPhone 12 | `repass-iphone-studio-step.jpg` | pass: mode control, "Line 1 of 22", "No take", red Record, Studio, "2 of 24" |
| Studio on the open Duo | Duo | `repass-duo-open-studio-recording.jpg`, `repass-duo-open-studio-take-kept.jpg` | pass: Line by line, "Recording 0:03" with the meter and Stop; after the take "Take 2 of 2" and Record. Seen, not changed: on the Duo the page area shows the script's title page ("Two Doors, Parts, ANNA BEN") while the current line is "Line 1 of 2", so the line being recorded is not on screen. Not seen on the iPhone (the page follows there). Open: needs a person to say whether the page should turn to the current line in Line by line on this layout |
| Home kept on disk, cold | iPhone 12 | `repass-iphone-home-cold.jpg` | pass: the hero (Escape, On the air, Listen Live) and the station tiles are drawn at once, at 1 s |
| Home offline (`APP_FORCE_OFFLINE`, a faked state; the owner's network was not touched) | iPhone 12, Duo | `repass-iphone-home-offline.jpg` | pass: the hero drawn (iPhone: the label-art fallback until the picture loads), "You are offline." over the tab bar. Duo hierarchy: Escape "14 min in", Listen Live, the station list, all drawn |
| Stations Download menu | both | `repass-iphone-stations-no-download.jpg` | NOT reached. Tonight in 1948 has no clean episode on the clock, so the Download control is absent by design (`RadioDownloadMenu`), on both devices, after a 30 s wait. The ask text ("Download N episodes?", "About X MB. Wi-Fi only.") was therefore not seen; nothing was downloaded. `RepassUITests/testStationsDownloadAsk` opens the menu and the ask and leaves it with Cancel on a day that has a clean slot |
| Search with words | iPhone 12, Duo | `repass-iphone-search-open.jpg` | partly. The Search tab opens with Shows, Voices, Ear dramas, Filters, "1,271 shows", "2,659 single recordings". The Series and Single recordings wording is not on main, so skipped. A typed query was not run: there is no search field in the hierarchy until the system bar is pulled |
| Reader toolbar | iPhone 12, Duo | `repass-iphone-reader-more.jpg` | pass on the iPhone: the bottom bar holds the cast, download, hide, Listen and the round Record (always present) with "2 of 16"; More opens Search, Voices, Marks. On the Duo the reader door took longer than 10 s to open (the first run read Home), and with a 25 s wait `reader-more` was found |
| Library "On this device" | iPhone 12, Duo | `repass-iphone-library-making-empty.jpg` | NOT seen. Making is empty (the tests run in scratch), and an empty section is absent by design |
| Sign-out Keep / Clear words | both | none | NOT reached: signed out ("Account, Not signed in"); signing in was out of bounds |
| Fold and unfold mid-take | Duo | none | NOT tested: hands |
| Offline for real (the radio, a cold start with the network off) | none | none | skipped: it would change the owner's network settings |

Changes made: `StudioViews.swift` (review row), `MakeFlowUITests.swift` (`recordLines`, `testControlMatchesStatus`), `RepassUITests.swift` (new). The version was not bumped.

## Mac and Apple TV 2026-12-20 (1.2.79)

Debug builds of 1.2.79 from this worktree: tvOS on Ben Bedroom (`atv`, found asleep, woken, left on), macOS run from `build/dd-mac` (the owner's Mac idle for over an hour at the start; AX presses and keys into the app only, no pointer; window-only captures by `screencapture -l <id>`). All muted; the Mac studio ran on `APP_STUDIO_STUB=1` (no microphone). Frames carry the `mactv-` prefix in `device-pass-apple/`.

### Defects found, cause, fix

| Id | Defect | Cause | Fix |
|---|---|---|---|
| T1 | The tvOS debug build quit at launch ("Library not loaded: PDFKit", dyld); the harness read it as a silent death and rebooted the TV twice | `ScriptImport.swift` (Core, built on tvOS) used `#if canImport(PDFKit)`; the tvOS SDK has the headers, the box has no framework | `canImport(PDFKit) && !os(tvOS)` in both places; `tools/test_tvos_no_pdfkit.py` (in `prepush.sh`) fails on any bare `canImport(PDFKit)`. Seen on the box: the build then launches and draws Home |
| M1 | Mac: opening a studio window aborted the app ("No Observable object of type AudioPlayer found", crash report `EarDrama-2026-12-20-183156.ips`, `MainMenuItemHost.requestUpdate`) | `StudioCommandItems` is built inside `RecordingCommands_macOS` (a `Commands` body has no environment) and read `@Environment(AudioPlayer.self)` | the player is passed in (`RecordingCommands_macOS(player:)`, `StudioCommandItems(studio:player:)`); `tools/test_commands_no_environment.py` (in `prepush.sh`), negative control run on the old text. After: studio open, Recording menu built, Recording > Run-Up pressed, no abort |
| M2 | Mac production window at the default size: the cast column drew only its header card, about 137 pt tall, centered in a 720 pt window (`mactv-mac-cast-before-collapsed`); AX read the whole split view as 960 x 137 | `HSplitView` took its children's ideal height and `.frame(minHeight: 520)` does not stretch it | `maxHeight: .infinity` on both panes of `ProductionWindow_macOS`; after: the cast column fills the window (`mactv-mac-cast-after-1360`, `mactv-mac-studio-1360`) |

### Mac

| Step | Frame | Verdict |
|---|---|---|
| Production window, default size (960 x 720) | `mactv-mac-cast-before-collapsed` | M2, fixed |
| Production window at 1360 x 820 (cast sheet left, "Choose a part" right) | `mactv-mac-cast-after-1360` | pass after M2 |
| Take Part (name alert), then the single studio window: cast sheet, scenes list, page, inspector | `mactv-mac-studio-1360` | pass after M1; four columns at 1360, the scenes column mostly empty. A narrow window was not set (the restored size was 1360); not tested |
| Start Recording (stub), modes Run through / Line by line / Step, round Record | `mactv-mac-studio-started` | pass |
| Recording menu, Run-Up (menu press; the Shift-Command-R key itself was not typed) | menu pressed, "Recording 0:02" read in the inspector | pass |
| Close the window mid-take | window closed, app alive, no abort | pass for no crash; "close keeps the take" NOT verified: the stub records no file |
| Search with words ("murder") | `mactv-mac-search-words` | pass: Shows, then Single recordings, then Plays and Characters. Seen, not changed: the "Show more" link sits alone in the right column beside the last single recording |
| Library | `mactv-mac-library` | pass; no "On this device" section (nothing downloaded: empty sections are absent) and Account reads "Not signed in"; the sign-out words were not reachable |
| Stations | `mactv-mac-stations` | pass: the Download menu lists only Comedy (tonight's slots are unclaimed, so no Tonight entry) |
| Stations > Download > Comedy: the ask | `mactv-mac-stations-download-ask` | pass: "Download 2 episodes? About 56.9 MB. Wi-Fi only." Cancel, Download. Cancelled |
| Transport bar at 1180 pt (folded) | `mactv-mac-transport-1180` | pass: speed, Sleep, AirPlay and More |
| More menu | `mactv-mac-transport-more-menu` | pass: Level volume, SharePlay, Radio, Add to queue, Share, On the air; no Next story entry because there is no next story |
| Transport bar at 1400 pt (unfolded) | `mactv-mac-transport-1400-downloaded` | pass: every control is drawn |
| Controls > Download Episode | greyed on an unclaimed episode (Beyond the Grave); enabled on a LibriVox part, which downloaded 17.8 MB at once with no ask (single episode) | pass; the file was removed again with Remove Download (confirm dialog), `Download` is back |

Left behind on the Mac: nothing running (the debug app was quit by its pid); the muted play may have added "Part 1 Chapter 1" to the listening history of the app container (`APP_SCRATCH` covers only scripts and productions).

### Apple TV

Found asleep. Every `atv_run.py` scenario of this pass PASSED on text that was the Top Shelf on the tvOS home screen ("Continue"), because the app launched alive but not frontmost: the harness's `app_alive` check cannot tell. Frames below were taken by hand after `launch_app` brought the app forward, and each was read.

| Step | Frame | Verdict |
|---|---|---|
| Launch (before the T1 fix) | tvOS home screen with the Top Shelf's Continue row | T1, fixed |
| Home, first focus | `mactv-tv-home-resume-first` | pass: Resume (Play) is the first focus in the hero, then Listen Live, All Stations, Surprise; Continue below |
| Radio: Tonight and Stations | `mactv-tv-stations` | pass: Tonight in 1948 card first, genre stations, date line, the schedule credit; no Download on the TV |
| Show page | `mactv-tv-show-page` | pass: Play first and lifted, Follow, genre chip, the run strip, the Wikipedia blurb with "From Wikipedia" |
| Episode page | `mactv-tv-episode-page` | pass: Play with the length, Add to queue, Share, the show card, On the air faces |
| Search, "murder" typed by pyatv `text_set` | `mactv-tv-search-words-shelves`, `-episodes` | pass: Shows shelf, then Single recordings, then Episodes, then Automatic transcript |
| Back | Menu from Search opened the sidebar; Menu at Home left to the tvOS home screen | pass (system layers) |
| Offline Home (`APP_FORCE_OFFLINE`, the network untouched) | `mactv-tv-offline-home` | pass: "You are offline.", no Resume or Listen Live, focus on All Stations |
| Top Shelf | `mactv-tv-topshelf-after-play` | pass: Continue shows the faces of the episodes, the one just played first. No label tile was reachable |
| Now Playing and its options row (labels then icons) | see 'tvOS Now Playing' below | superseded: the 'never drawn' reading was wrong, see below. Original note: pressing Select on Resume or on the episode's Play started the episode (Continue showed "23 min left" afterwards) but no Now Playing was ever drawn (frames at 2, 7 and 13 s showed the page; Menu left the app). `APP_AUTOPLAY` also left the page up. Cause not found; the player is presented through `store.isPlayerPresented` in `PlayEpisodeAction`. Next pass: print the value on press |
| Time to first focus (debug) | six seconds after `launch_app` the frame was complete with the Resume focus | the capture takes about three seconds, so this is "under about eight seconds" on a debug build, not a measurement; release timing is still owed |

Left on the TV: on, at the tvOS home screen, the app terminated by pid (and none running). The TV had been rebooted twice by the harness's launch-death rule during the T1 failure.

### Harness notes

- `atv_run.py` scenarios can pass while the glass shows the tvOS home screen. Fronting by `launch_app` is not checked after a relaunch with `--terminate-existing`; a pass needs the app's own text, not the Top Shelf's "Continue".
- `tools/bench.json` is gitignored and absent in a fresh worktree: copy it from the main checkout.
- The Mac app is sandboxed: `APP_DOOR_FILE` must live in `~/Library/Containers/app.eardrama/Data/tmp/`, never `/tmp`.

## tvOS Now Playing (2026-12-20, debug 1.2.84 on Ben Bedroom)

Method: an env-free file log in the app's Caches (`NPDIAG`, removed afterward) at the Home play, `PlayEpisodeAction`, every `isPlayerPresented` write with its call stack, the Now Playing `onAppear`/`onDisappear`, the Home focus and the scene phase; pulled with `devicectl device copy from` after each run; pyatv Select pressed through the bench harness; a frame after each press, read.

Expected vs actual, per layer:

| Layer | Finding |
|---|---|
| Press reaches the Resume button | When it does, `Home.play` fires, `PlayEpisodeAction` resolves the detail, `player.play` runs, `isPlayerPresented` goes true, `NowPlaying_tvOS` appears (`mactv-tv-nowplaying-after-select`; episode-page Play 4 of 4). Now Playing is NOT broken on a Select |
| Press that never reached the button | About a third of the Select presses, in debug builds, left no `Home.play` line at all (the first focus lands about 8 s after launch on a debug build). The earlier pass read "Continue: 23 min left" as proof a play had started; that line was already on the TV before any press (first frame of this pass). The earlier "never drawn" was a press that did nothing, not a presenter that failed. Harness rule: press only after the app's first focus, and prove a press landed by a frame or a log, never by the Continue row |
| `APP_AUTOPLAY` leaves the page up | Real, proven in the log: Now Playing appears (`onAppear`), then `AppStore.drainInbox` writes `isPlayerPresented = false` about 10 s later, once the catalog is ready and the door's `.item` request drains (`mactv-tv-nowplaying-autoplay-before-fix`) |

Fix (Core, all platforms): `drainInbox` steps the player aside for a non-Play request only when the batch carries no Play; the autoplay door posts an item and its Play together. Test: `ListenFixesTests.aLinkStepsThePlayerAside` gains the item-with-Play batch (fails on the old text: the player is dismissed). After on the box: autoplay Now Playing still up at 16 s and 36 s (`mactv-tv-nowplaying-autoplay-after-fix`), Down from Pause lands on the options row, Sleep focused (`mactv-tv-nowplaying-options-focus`). Options row read as labels (1x, Sleep, Level: On, Radio, Add to queue). NOT reached: the icon-only state, which needs the row to outgrow the safe margins (a transcript plus a long Sleep value); not provoked.

## tvOS release pass 2026-12-20

A Release build of this worktree (1.2.79, signed with the development team, `xcodebuild -configuration Release -destination id=<atv>`) installed on Ben Bedroom (`atv`). Found on; it slept on its own near the end of the pass (its idle timer; the last check found it off), was woken, and is left on at the tvOS home screen with the app terminated by pid and confirmed not running; lease released. Every launch muted (`APP_LAUNCH_DIAG=1` mutes the player in Release too). New, env-gated and kept because the bug class recurs: `apple/Core/Store/LaunchDiag.swift` (`APP_LAUNCH_DIAG=1|cold`, or a `launchdiag.on` file in Caches for a launch the system makes without an environment) writes `Library/Caches/launchdiag.log`, each line stamped in ms since process start: launch stages, scene phase, every focus update, every remote press reaching the window (type and phase), main-thread stalls over 150 ms. `tools/atv_release_timing.py` drives it (`cold N`, `early N`, `presses N`). Frames are `tvrel-`.

### 1. Time to first focus: 8.6 to 9.0 s, the contract is 2 s

Cold launches, process start to focus on Resume (`home.focus`), warm Home snapshot, 5 runs: 8.98, 8.71, 8.77, 8.78, 8.65 s (median 8.77). With no kept snapshot (`cold`, a first-ever launch), 5 runs: 8.62, 8.63, 8.67, 8.65, 8.58 s. The same figure came from a launch by pyatv `launch_app` (8.99 s), so it is not the devicectl launch.

By layer (warm run, ms): `app.init` 11 to 60, Home view init 70 to 260 (snapshot read inside it: 13 ms), Home drawn (`home.appear`) 155 to 360, catalog open 260 to 490, Top Shelf publish 1 ms, `home.loaded` 310 to 590, focus on the sidebar's Home item 520 to 770, `scene.active` 1100 to 1320, **focus on Resume 8650 to 8980**. No main-thread stall over 150 ms in any run (one of 242 ms at 460). Home and its data are on the glass in under 0.6 s; nothing in the app waits for the 8 s.

Cause, by measurement: the focus engine puts focus on the sidebar's Home item at about 0.6 s (`tvrel-home-sidebar-holds-focus-4s.jpg`, `-9s.jpg`: the sidebar open, content dimmed, Resume not focused) and leaves it there until about 7.6 s after the scene is active, then moves it to Resume (`tvrel-home-focus-on-resume-13s.jpg`). Setting `landing` (FocusState) at launch, after scene active, retried every 500 ms for 8 s, and `resetFocus(in:)` all failed to move it earlier. One press does: a Select sent while the sidebar holds focus moves focus into Home at once (press at 1.5, 3.3, 5.4, 7.4 s after launch: focus on Resume at 1.49, 3.29, 5.40, 7.39 s), and does not play. The same build with `.tabViewStyle(.tabBarOnly)` landed focus on Resume at 1.34 s (one run). `defaultAdaptableTabBarPlacement` is unavailable on tvOS. So the hold belongs to `sidebarAdaptable`, the binding sidebar of tvOS-DESIGN 2.1, and the only change that meets 2 s found is a top tab bar. **Not changed: that is a design decision for the owner (fix the doc first).** Debug's "about 8 s" was the same number: the contract is missed in Release too.

### 2. Swallowed Select presses: the harness, not the app

Three runs of Select on Home's Resume (Release, a log after each press, a frame after each): 20, 30 and 30 presses with the old one-shot `atvremote ... select` (a fresh connection per press): 14 of 20, 20 of 30, 19 of 30 played, 53 of 80 (34% not). Run 3 read from the complete log, press by press: 14 presses reached the window as a whole began+ended pair and **all 14 played**; 7 reached it as began with no ended (a Button fires on the end, so nothing could happen), 1 as ended only (did not play; 5 other ended-only presses played), 3 never reached it in any phase. Whole press, no play: 0 of 14. Frames of an ignored press show Resume focused and settled (`tvrel-press-ignored-on-resume.jpg`), so it is not focus-not-settled; presses before first focus are a separate case (above: they move focus, they do not play), and those were sent deliberately in `early`, not counted here.

Control: one Companion connection held open for the run (`tools/atv_press_helper.py`), 30 Selects and 30 Menus: 30 of 30 whole select pairs, 30 plays, 30 Menu pairs. Verdict: the harness dropped about a third of its presses by opening a connection per press. **Fixed:** `ATV.press` now rides the held connection (`apple_device.py`); `tools/test_atv_press.py` (in `prepush.sh`), negative control run against the old text, fails on it. No app change for presses.

### 3. Now Playing, seen

`tvrel-now-playing-options.jpg`: the series line, title, date and network, the picture, progress with times, the 15 back, Pause, 30 forward round buttons, AirPlay, and the options row 1x, Sleep, Level: On, Radio, Add to queue. The previous pass's "no Now Playing drawn after Select" is not reproduced: Select plays (`press.play`), the player is presented in 0.1 s (`nowplaying.appear`), and Menu returns to Home with focus back on Resume in 0.6 s. That pass's presses were most likely the one-shot ones above.

Changes: `LaunchDiag.swift` and its marks (Release no-ops without the variable), `tools/atv_release_timing.py`, `tools/atv_press_helper.py`, `ATV.press`, `tools/test_atv_press.py`. The version was not bumped.

## Final re-pass 1.3.0 (Mac/Apple TV), 2026-12-21

Main at 8d6dcc8b (1.3.0, build 271). Mac: signed Debug build (`xcodebuild`, team signing, `build/dd-mac`) after `tools/localcheck.sh apple --platforms macos,tvos` passed; muted, `APP_STUDIO_STUB=1`, `APP_SCRATCH=1`; the owner's Mac had been idle over 5 hours (AX presses and clicks at AX-derived coordinates); window-only captures. Apple TV: Release build of this worktree on Ben Bedroom (`atv`, found off, woken, left on at the tvOS home screen, app terminated by pid and verified gone, lease released). Frames are `final-` in `device-pass-apple/`; every one cited was opened.

### Mac

| Check | Frame | Verdict |
|---|---|---|
| One studio window: cast column, scenes, page, inspector | `final-mac-studio` | pass: Take Part (name alert) opens one window at 1360 with all four columns; the cast card shows "Ben - 0 of 22" and Record |
| Start Recording opens the studio modes | `final-mac-studio-started` | pass: Run through / Line by line / Step, "Line 1 of 22", round Record, Takes, cast |
| Record then stop on the stub | `final-mac-mic-heard-nothing` | honest refusal "The microphone heard nothing." (the stub supplies no audio); so no take and no Recorded state were reached on the Mac this pass |
| Controls menu | read by AX | pass: Play, Back 15, Forward 30, Next Story, Download, Add to queue, Share Episode greyed with nothing playing; Speed, Sleep Timer, Radio, Show Radio live; Recording menu has Run-Up, Keep, Record Again, My Next/Previous Line |
| Queue wording | `final-mac-library-up-next` | pass: Library lists "Up next"; the menu verb is "Add to queue" (Decision 101: verb stays, list is Up next) |
| Search "Shows" | `final-mac-search-shows` | pass: scope control Shows / Voices / Ear dramas, "1,267 shows", "2,659 single recordings" |
| Add a Sound Here | not reached | it lives in the reader's marks menu (`ReaderMarks.swift:318`); not driven this pass |

Notes. (1) The unsigned localcheck build cannot fetch the catalog on this Mac ("Catalog unavailable", `final-mac-unsigned-catalog-unavailable`): an unsigned run uses `~/Library/Caches/app.eardrama`, not the container with the downloaded catalog. Use the signed build for Mac glass. Not an app defect. (2) State restoration reopened seven windows from earlier passes, including a stray "Production" window reading "Ear drama not found" (a scratch production that no longer exists); closed by hand. Observed, not changed. (3) A Space press with focus in the page turned the page instead of starting a take; Record is the button.

### Apple TV (Release 1.3.0)

First focus, five cold launches, process start to focus on Resume: 8.98, 8.62, 8.76, 8.76, 8.71 s (median 8.76). Same cause as the tick 86 measurement (the sidebarAdaptable tab view holds focus on Home, tvOS-DESIGN 2.1); not changed. Home and data are drawn by 0.17 to 0.46 s.

| Step | Frame | Verdict |
|---|---|---|
| Home, first focus | `final-tv-home-resume` | pass: Resume focused, Listen Live, All Stations, Surprise, Continue below |
| Down from Resume | `final-tv-continue-focus` | pass: first Continue card focused and lifted |
| Resume, Select | `final-tv-now-playing`, `final-tv-now-playing-options` | pass: Now Playing draws; 15, Pause, 30, AirPlay; options row 1x, Sleep, Level: On, Radio, Add to queue; Down from Pause lands on Sleep |
| Menu from Now Playing | `final-tv-home-mini-pill` | pass: back on Home, Resume focused, a "Tall Story Contest" pill at the top right |
| Radio: All Stations | `final-tv-radio-tonight` | pass: Tonight in 1942 card, genre cards, date line, "Year 1942", the schedule credit |
| Show page | `final-tv-show-page` | pass: Play lifted, Follow, genre chip, run strip, Wikipedia blurb with "From Wikipedia", season shelf |
| Search: Shows, then Singles shelf | `final-tv-singles-shelf` | pass: scope control Shows / Voices / Ear dramas / Plays; the "2,659 single recordings" chip opens the singles grid ("2,659 single recordings", with a chip back to "1,267 shows") |

Defect seen, not fixed (design call): the floating now-playing pill sits over the scrolled filter row on Search and takes focus before the chips (`final-tv-search-pill-overlap`: it covers "By decade" and the single-recordings chip). Selecting it opens Now Playing. Harness: after the first press of a run on a held Companion connection, later presses answered "remote_control is blocked" (three runs, while media was playing or had just started); reconnecting per press worked every time. `ATV.press` should retry once on a fresh connection; not changed this pass.

Left behind: the TV on at the tvOS home screen; Tall Story Contest's resume point on that TV moved to the end (a play, muted by `APP_LAUNCH_DIAG`); the Mac app quit by pid; no version bump.

## Final re-pass 1.3.0 (iPhone/Duo/iPad), 2026-12-21

Local debug build 271 of main at 8d6dcc8b, compiled behind `tools/localcheck.sh apple --platforms ios` (passed after waiting for another agent's build), installed by `tools/ios_uitest.py` (it holds the lease). Muted, real devices, no simulator, no passcode typed, nothing locked or slept. Frames in `device-pass-apple/` with a `final-` prefix.

Owner lists: the property list of the app was copied off each device before the run (`devicectl copy from`) and again after. iPhone 12: the tap tier set the lists aside, one plain muted launch put them back, and the three list keys read back with the same hashes as before. Duo: the app never launched under a test door, six keys identical before and after. iPad: the lists were still set aside from the 2026-12-20 pass; the plain launch restored them (four set-aside keys became three list keys, same hashes).

| Device | What ran | Result |
|---|---|---|
| iPhone 12 | `MakeFlowUITests` and `RepassUITests` (11 tests) | **BLOCKED by the system**: "Time Limit: You've reached your limit on Ear Drama" (`final-iphone-time-limit.png`) covered the app from the second test on. The runner marks every test after the first overlay frame BLIND, so the green tests (stranger, Home cold and offline, Library, reader toolbar, Search, Stations Download ask) prove nothing. Never tapped OK or Ask for More Time. The owner has to remove the App Limit on this phone (third time: 2026-11-01, 2026-11-15) |
| iPhone Duo | the same suites, twice | UI Automation never started ("Timed out while enabling automation mode", the passcode prompt for UI Automation); not typed. Skipped |
| Duo, open, landscape, no taps (glass runner, door launches, frames from the per-display capture) | see below | seen |
| iPad Pro 12.9 | the same suites | UI Automation refused ("Canceled by user" in LocalAuthentication, the passcode prompt). The glass runner then found the screen off or locked (0 OCR lines). Not woken (no remote wake on iOS) and no passcode: skipped |

Seen on the Duo (open, landscape), by door, not by tap:

| Flow | Frame | Verdict |
|---|---|---|
| Home resume | `final-duo-home-resume.png` | pass: Resume with CBS World News Today, April 11, 1943, "11 min left", progress and Play; the owner's own history is intact. Up next is below the first screen and was not scrolled to |
| Search with Shows | `final-duo-search-shows.png` | pass: Shows, Voices, Ear dramas; Filters; "1,267 shows"; "2,659 single recordings"; the genre by decade grid. A typed query was not run (no taps) |
| Record, Join by code | `final-duo-record-join.png` | pass: search field, "Code or link" with Join, Today's Scene (Telephoning to Santa Claus, 2 voices, About 7 min). A code was not entered |
| A play's page | `final-duo-play-page.png` | pass: Answering the Phone, cover, "STAGE PLAY . COMEDY", 3 voices, About 10 min |
| Studio (`APP_STUDIO_STUB`, `APP_STUDIO_PHASE=takes`) | `final-duo-studio-takes.png` | pass: Studio sheet, NORA "0 of 22", "Takes . Line 1" with Record, Cast with NORA You and MRS. C Bella (Kokoro) Default |
| Library, Making | `final-duo-library-making-empty.png` | pass for the empty state ("Nothing recorded yet", Record a Play, Account and preferences). "My work on this device" was NOT seen: nothing is recorded on this phone |

Not reached on any device, because no tap was possible: cast parts, the microphone check, a take, Recorded, the M4A share, a typed Join, downloads, Up next, a typed search, fold and unfold, and the iPad landscape studio. They stay fixed-unseen. No app change was made and the version was not bumped.

## tvOS pill check 1.3.2

Main at e446dd37 (1.3.2, build 273). Release build of this worktree (`xcodebuild -configuration Release -destination id=<atv>`, team signing) after `tools/localcheck.sh apple --platforms tvos` passed, installed on Ben Bedroom (`atv`, found off, woken; lease held and released). Launched muted (`APP_LAUNCH_DIAG=1`), driven by `ATV.press` (no "remote_control is blocked" this run). Frames are `pill132-tv-`; each was opened.

| Check | Frame | Verdict |
|---|---|---|
| Home before anything loads | `home-before-pill` | pass: Resume lifted and not clipped, hero at the old height (no pill row yet, as designed) |
| Select on Resume, Now Playing | `now-playing` | pass: Pause focused, 15/30, AirPlay, options row; Sam Shovel plays, muted |
| Menu to Home with media loaded | `home-pill-row` | pass: the pill is its own row (y 160 to 265); the hero moves down by that row and is whole (picture, title, all four buttons, Continue header); Resume still lifted and focused; compare `final-tv-home-resume` (no pill, hero at 160) |
| Search from the sidebar | `search-pill-focused` | pass: pill is a row above the field, focused first as the page's top |
| Down to the Shows grid, then scroll deep | `search-scrolled-chips`, `search-grid-clipped-below-pill` | pass: the grid is clipped at the bottom edge of the pill row; Shows, Filters, By decade and the single-recordings chip scroll out of view above the row and never slide under the pill (the bug in `final-tv-search-pill-overlap`) |
| Focus order | `search-filters-focus`, `search-pill-after-up` | pass: down from the pill is keyboard, Shows scope, Filters, grid; up from the grid is Filters, then the keyboard, then the pill, so the chip row is reached before the pill |
| Pill Select | `search-pill-opens-now-playing` | pass: Now Playing opens at 7:53, not from the start; Menu returns to Search |
| Show page | `show-page` | pass: Our Miss Brooks opens with Play, Follow, genre chip, season shelf |

No defect found; nothing changed in the app. Left behind: app terminated by pid and verified gone, TV on at the tvOS home screen, Sam Shovel's resume point moved forward (muted play), no version bump. `tools/bench.json` (gitignored) was copied into the worktree to reach the TV.

## tvOS first focus, fixed natively (1.3.3, 2026-12-21)

Owner the same day: *"The sidebar design comes from Apple's own interface design recommendations. Please fully research the right way to do this as I don't think you have found the solution for how to best design and implement for fully native implementation."* Release builds of this worktree on Ben Bedroom (`atv`, tvOS 27.4; found off, woken, lease held and released), muted (`APP_LAUNCH_DIAG=1`), each launch cold, focus read from LaunchDiag's `probe.focused` and `home.focus` lines (ms since process start). No version bump.

**Research.** Apple's article "Enhancing your app's content with tab navigation": the tvOS sidebar "collapses into a floating pill after a person selects a tab". WWDC24 10207 "Migrate your TVML app to SwiftUI": the floating sidebar is "the TV app's", "shrinks down to reveal the same compact indicator", and on tvOS `sidebarAdaptable` "simply gives you a sidebar, with all its associated behavior". The HIG (Tab bars, Sidebars) says nothing of launch focus. The tvOS 27 SDK: `UITabBarController.Mode.tabSidebar`, `.sidebar`, `UITabGroup.sidebarAppearance` and `collapsedByDefault` are unavailable on tvOS; SwiftUI has no collapsed-at-launch modifier (`tabViewSidebarHeader`/`Footer` are new in tvOS 27, nothing else). Two other apps hit the same hold and fixed it with a focus hand-off, not a hand-built sidebar: Plozz PR 16 (an invisible anchor in a hosting controller that takes focus back, about 80 ms on an Apple TV 4K, tvOS 27) and lytter PR 47 (FocusState retries plus a cover, simulator only).

**What Apple's own apps do** (cold launches on the same TV, frames at about 3, 6, 12 s): the TV app opens with the sidebar already its pill ("Home") and focus on the hero's Play, never expanded; Photos uses a top tab bar; Music and Fitness opened on their welcome screens and Podcasts on a spinner (no sidebar seen).

**Why no focus API worked.** At launch, with the sidebar open, the window's focus items (`UIFocusItemContainer.focusItems(in:)`, every container) are the three sidebar cells and empty section containers: Home's buttons are not in the focus tree until the sidebar closes, so `defaultFocus`, FocusState, `resetFocus` and a root `setNeedsFocusUpdate` had nothing to name.

| Variant (Release, cold) | Runs | Content takes focus |
|---|---|---|
| Shipped TabView (`APP_FOCUS_PROBE=system`, the negative control) | 3 | 8.96, 8.97, 9.08 s |
| Search tab without `role: .search` | 5 | 8.96 to 9.02 s |
| Home and Library in a `TabSection`, Search apart | 5 | 8.92 to 9.02 s |
| Two tabs | 5 | 8.90 to 9.01 s |
| Four tabs | 5 | 8.90 to 9.03 s |
| UIKit `UITabBarController` + `UITab`s (no sidebar: the top tab bar) | 5 | 0.77 to 0.82 s on the bar's Home |
| The same with a `UITabGroup` (still the top tab bar, `mode` automatic) | 5 | 0.80 to 0.91 s on the bar's Home |
| TabView in a hosting controller, a UIKit anchor behind Home takes the sidebar's launch focus, Home's FocusState then lands its default (probe) | 5 | 0.87 to 1.02 s |
| **Shipped fix** (`SidebarLaunchFocusHost` + `SidebarLaunchAnchor`) | 5 | **0.83, 0.89, 0.89, 0.92, 0.94 s** (Resume) |

The fix keeps the system sidebar whole, read from frames after each press (fresh Companion connection per press; a held one answered "remote_control is blocked" after the first): launch shows the pill and Resume focused (as the TV app); Left opens the sidebar over the dimmed Home; Down moves to Search; Select opens Search with the pill and focus on the keyboard; Menu opens the sidebar; Up and Select return to Home with Resume focused; Menu at Home's root opens the sidebar; Select on Resume presents Now Playing and Menu returns. The rule is tvOS-DESIGN §2.1a. Left behind: app terminated by pid and verified gone, TV on at the tvOS home screen, Sam Shovel's resume point moved forward (one muted play), lease released.

## tvOS pushed page over Home, fixed (1.3.6, 2026-12-21)

A screenshot run saw Stations and a series page drawn over Home with Home's Continue row showing through. Ben Bedroom (`atv`), muted. Reproduced with a Debug build and the launch door `APP_START_TAB=stations`: Stations over Home (hero and Continue visible). Negative control `APP_FOCUS_PROBE=system` (bare TabView), same door: Stations opaque. Host kept, hand-off disabled: still overlaid, so the cause is the launch-focus host itself, not its focus hand-off. Forwarding only the app's objects instead of the whole `EnvironmentValues`: still overlaid. Cause: a path given to the hosted NavigationStack before the host's view appeared (doors, and cold-launch deep links such as Top Shelf). A user's push from Home at 3.8 s after launch (Release) was opaque before and after. Fix: `AppStore.shellReady` is false on tvOS until the host's `viewDidAppear`; RootView drains the inbox only once it is true. After: door push opaque (the sidebar holds focus then, as the bare TabView did). Release, 3 cold launches: Resume focused at 0.81, 0.63, 0.61 s. Stations, an episode, a show page, the Year menu and Back all opaque and correct; 10 Selects on Resume opened Now Playing 10 times (log: 10 press pairs, 10 `nowplaying.appear`), and Home's now-playing pill appeared after play. "Select did nothing" was the harness: a held Companion connection answers "remote_control is blocked"; a fresh connection per press worked every time. App terminated and verified gone, lease released, no version bump.

## Final pass before submission, 2026-12-21 (1.3.8)

- iPhone 12: **blind**. A Screen Time "Time Limit" screen covered Ear Drama from the first test; nothing from that run counts.
- iPad Pro: UI Automation timed out (the passcode prompt); launch doors only: Home, Library signed out, Record.
- iPhone Duo (open): Home, a production's casting page, the reader, Library.
- Apple TV (Ben Bedroom): cold launch on Resume, episode, playback resumes, Back, series page, Top Shelf label tile and Select. A cold series or episode link held the sidebar open until 9.2 s after launch; fixed, Play focused at 0.6 s. Still open: a cold `search`, `stations` or `library` link leaves focus in the sidebar for about 8 s; the episode page says "Play" where the series page says "Resume".
- Mac: casting page, Account sign-in buttons, window size and position restored across a quit.
