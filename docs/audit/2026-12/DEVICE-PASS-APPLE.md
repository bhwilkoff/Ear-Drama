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
