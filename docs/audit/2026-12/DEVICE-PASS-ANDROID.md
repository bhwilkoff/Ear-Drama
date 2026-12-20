# Android device pass, 2026-12-19 (audit A09)

The make-an-ear-drama flow had never run on a device. This pass drove the app on every Android
device on the bench. **The Pixel 8a sat behind its secure lock screen for the whole pass and nobody
was there to open it, so personas 1 to 4 and 6 (all phone work, including the microphone) did not
run.** The Google TV and the Fire TV did, and found two real defects, fixed below.

## Devices and builds

| Device | Serial | Build | State found | State left |
|---|---|---|---|---|
| Pixel 8a | `adb-3B211JEKB14516-...` | 1.2.46-debug, installed over the bench's debug install with data kept (twice) | secure keyguard up, MyQ behind it; a passcode is never typed | app not launched, lock untouched |
| Google TV (Dongle R 4K) | 10.0.0.55:5555 | 1.2.46-debug, then the fixed build | launcher in front | Ear Drama stopped |
| Fire TV (AFTKRT) | 10.0.0.139:5555 | 1.2.46-debug (first install), then the fixed build | launcher in front, app not installed | Ear Drama stopped |

One local `./gradlew :app:assembleDebug` (debug key, so `install -r` kept data). Every launch used the
mute door; the playback seen was muted. Leases `android`, `pixel`, `androidtv`, `firetv` were held by one
process for the run and released at the end. Frames: `build/qa/android-pass/` (this worktree); the
Google TV's earlier four are in `build/qa/gtv-2026-12-19/`.

## Persona 5, listening basics on the TVs (the only persona that could run)

| Step | What the frame showed | Verdict |
|---|---|---|
| Google TV Home, before the fix (`gtv-01-home`, `gtv-02b-after-right`) | A wide photo of the Lux Radio Theatre filled the whole screen; the show's name and Listen live were below the fold. First Right from the rail moved focus onto Listen live **off screen**: no ring anywhere. | FAIL, defect 1 |
| Google TV Home, after the fix (`gtv-30-home-fixed`) | Hero on its board: picture left, "ON THE AIR · DRAMA", "Lux Radio Theater", event line, **Listen live with the focus ring**, All stations, the genre dial under it. | PASS |
| Fire TV Home (`ftv-02-right`), light theme | Same hero; Right from the rail moved the ring to All stations; dark ring readable on the light board. | PASS |
| Google TV Search, before the fix (`gtv-10-search`, `gtv-11-after-back`) | Keyboard opens over the page on arrival (kept: it is the field's job). Back puts it away, but Down, Left, Right and Center then did nothing on screen: focus stayed in the field and the keyboard came back at the next key. | FAIL, defect 2 |
| Google TV Search, after the fix (`gtv-31-search-after-back`) | Back puts the keyboard away and focus lands on **Shows** with its ring; Down reached the filter chips; Center on "single recordings" switched the list (`gtv-32-filter1940`). Filters: Popular, Network, decades, genres. | PASS |
| Google TV Library (`gtv-20-library`) | Up next with progress ("12:53 of 29:44"), Account and preferences below. | PASS |
| Fire TV Library, scrolled (`ftv-20-library-down`) | Up next, Radio (Off), Show a reading, About; focus ring on About. No Downloads place on a TV (by design: Downloads is the phone's). | PASS |
| Google TV show page (`gtv-41-episode`) | Series page: Play, Follow, episode rows, ring on the first row. Right edge of "10 min" touches the card's edge. | PASS, nit |
| Google TV episode page (`gtv-42-open-ep`) | Inferno II on its board, Play focused with ring, add and download buttons. | PASS |
| Back from the episode (`gtv-43-back`) | Returned to the series page with the ring on the **first** row, not on Inferno II. | FAIL, known: ANDROID-DESIGN §9.2c "Not yet: Back landing on the item the viewer left"; not fixed here |
| Fire TV radio mode (`ftv-10-radio`, `ftv-11-radio-later`) | Console radio full screen, needle moved between frames; `dumpsys media_session` state=3, position advancing, Back 15 and Forward 30 custom actions. Muted. | PASS |
| Series key that is not in the catalog (`gtv-40-series`) | "This series is not in the catalog." with Back. | PASS |

## Persona 3, Join, on the TVs

| Step | What the frame showed | Verdict |
|---|---|---|
| `https://eardrama.org/read` on the Google TV (`gtv-50-join-link`) | "Open this on a phone, tablet or computer.", `eardrama.org/read`, one Back button holding focus. | PASS |
| Show a reading (`appname_start_read_pair`, `gtv-51-show-a-reading`) | Pairing code from the live Worker in large type, "On the leader's device: Reading, then Add a screen.", Leave focused. | PASS |

## Not tested, and why

- **Persona 1 (stranger: Home, Record, a play with three parts), persona 2 (director: microphone check
  and the dead-input path, take, Put down, Recorded, Play, Share and Save a copy, file pulled and
  checked with ffprobe), persona 3 on a phone (Join field with a code and a link, share card, a class),
  persona 4 (reader, Listen Through), and persona 6 (home button, rotation and notification shade
  mid-take; audio focus; a phone call can never be placed):** the Pixel 8a was behind a secure
  keyguard (`isKeyguardShowing=true`, frame `000-pixel-before`). A passcode or pattern is never typed
  and `wm dismiss-keyguard` does nothing on a secure lock. The TVs have no microphone and no Record
  tab, so none of this has a second place to run. `tools/adb_drive.py` (new: launch by door, tap and
  assert by label, rotate, shade, shot) is written and checked against the Fire TV's tree, ready for
  the first unlocked Pixel.
- A TV text-entry run (typing a query on the on-screen keyboard) was not done; Search was judged by
  its keyboard, filters and focus.
- Settings: neither TV has a Settings screen (Library's Account and preferences holds the controls);
  the Pixel's was not reached.
- Downloads place: phone only; not reached.

## Defects found

1. **Google TV Home: the on-air hero hid its own words and its focus.** Cause: `OnAirHero` asked
   `ItemLead.window` for its picture with no `plateMax`, so a wide photo ran the full board width
   and filled the 540 dp screen; Listen live and the show's name lay below it, where the first Right
   put focus out of sight. `ItemHead` already capped a TV's plate at 30% of the screen's height; Home's
   hero never did. Fix: `ItemLead.hero(art, width, screenHeight, tv)` caps the plate on a TV and stands
   the words beside it, and `OnAirHero` uses it. Test: `ItemLeadTest.aTvHeroPlateLeavesRoomForItsWordsAndAPhonesDoesNot`;
   with the cap removed it fails at `ItemLeadTest.kt:90` ("the hero's window is at most 30% of the screen"),
   with it, it passes. Verified on the Google TV and the Fire TV (frames above).
2. **TV Search: no key left the field once the keyboard was put away.** Cause: Back hides Gboard but
   leaves the field focused, and the keyboard takes the D-pad again at the next key. Fix:
   `TvFocusDownWhenKeyboardCloses()` (Television.kt) moves focus down when the keyboard goes from
   shown to hidden; called from `SearchScreen` after `ClaimTvFocus`. Test: `TvLeaveFieldTest`
   (`tvImeClosed`). The Compose focus move itself is proved on the glass only (frames above): the unit
   test holds the trigger, not the move.

## Seen on the way, not fixed

- Back from an episode lands on the series page's first row (known, §9.2c).
- "10 min" on a series-page row touches the row's right edge on the Google TV.
- The Google TV's cold Home draws a spinner for about 12 seconds on a debug build.
- The disk filled twice during the pass (a 113 MiB shell failure at the worst point). Cleared the
  Gradle build cache and Homebrew downloads; other worktrees' build folders are the bulk.
- Test history: the muted radio run left "Inferno I, 0:20" in the Fire TV's Up next.

## Phone pass 2026-12-20

The Pixel 8a was unlocked for this pass. One local `./gradlew :app:assembleDebug` of this worktree (1.2.62-debug),
`adb install -r` over the bench install (data kept), every launch through the mute door, lease `pixel` held by one process and
released at the end. The microphone is the phone's own; the room was quiet but not dead, so the meter and the level detector
heard ambient sound (a dead input could not be made, see below). Frames: `docs/audit/2026-12/device-pass-android-phone/`
(1080 wide, jpg); the whole run is in `build/qa/phone/` in the worktree. Device-state changes: deleted the old "Caesar
Rodney's Ride" production (it blocked a second ear drama without an account; the Delete path is the step under test),
added "Phone Pass Knock" (a recorded two-part test play), one 7 MB download made and removed, the two test files in Downloads
removed, rotation left locked to portrait (the bench script sets it).

| Step | Frame | Verdict |
|---|---|---|
| 1 Home on a cold start, before the fix | `01-firstrun`, `01c` | FAIL, defect P1 (the Resume card was above the top of the list) |
| 1 Home on a cold start, after the fix; light | `60-home-after-fix`, `100-light-home` (not kept) | PASS |
| 1 Search (Shows, filters, the decade by genre grid) | `02-search` | PASS (Sort chip runs off the edge on purpose: the row scrolls) |
| 1 Show page, before the fix | `04-show` | FAIL, defect P2 (genre link and network on two baselines) |
| 1 Show page, after the fix | `110-show-fixed-kicker` | PASS |
| 1 Play muted, mini player, Now Playing | `06-nowplaying` | PASS (play, pause, scrub 3:26 / -19:12, speed, sleep, voices, cast). There is no status line to see while a recording plays normally; "Add to queue" sits at the screen's foot with its lower edge under the gesture bar |
| 1 Resume after backgrounding | `07` (not kept) | PASS: the card showed the episode just heard, "20 min left" |
| 2 Add a script (typed), cast, Next | `13-cast` | PASS. A speaker who appears once ("BEN: Only me.") is not made a part: "1 line has no part"; assigned by hand the line keeps its "BEN:" prefix (open, O1) |
| 2 Microphone permission, refused | `32-denied` | PASS: "Ear Drama needs the microphone to record your part." with Start recording and Open settings |
| 2 Microphone check | `33-mic-check` | PASS: input name "Pixel 8a", meter, "No headphones", "Cues are shown, not played.", Start recording enabled once the ambient sound moved the meter. Dead-input refusal not reachable on a live microphone (O2) |
| 2 Record a take (Run through), silence | `35-recording` | PASS: "Recording 0:03", red only on the record state, the line framed in red, the system's green microphone chip up; the take ended itself on the line-end detector |
| 2 Home button mid-take, return | `39-returned` | PASS: "The take stopped when you left the app." with Start recording; no half take kept |
| 4 Rotation mid-take, before the fix | `38-rotated-midtake`, `47-land-after-stop` | FAIL, defects P3 and P4 |
| 4 Rotation mid-take, after the fix | `62-after-rotate-stop` | PASS: the clock carried on (0:14 at the turn), Stop ended the run, "Discard the run / Keep 1 take" |
| 2 Stop with no rotation | `50-stop-noRotate` | PASS |
| 2 Put down, Take part again | `66-putdown` | PASS: BEN back to "Take part", no confirmation (nothing is lost) |
| 2 Recorded state | `69-recorded-top` | PASS: Play, Share, Save a copy, Read along |
| 2 Save a copy | `70-savecopy` | PASS: the picker offers "Phone Pass Knock.m4a"; the saved file is AAC LC, mono, 48 kHz, 22.8 s, 281 KB (ffprobe) |
| 3 Join, empty field | (focuses the field) | PASS |
| 3 Join, a code the live Worker does not know (`QQQQQQ`) | `73-join-bad` | PASS: "No reading with that code." from the real Worker |
| 3 Join, three letters | (text only) | PASS: "That is not a code or an Ear Drama link." |
| 3 Join, a real room | not run | NOT REACHED (O3): every room tool in `tools/` runs against the local Worker; none creates a room on the live one |
| 5 Library, Making, "On this device" row, Delete | `21`/`22-ondevice` (kept: 22) | PASS: per production "No account . N takes . size", Delete with its sentence; the Caesar Rodney delete worked |
| 5 Clear this device (words) | `81-clear-confirm` | PASS: "1 ear drama, 7 readings, 74 takes, 1 script and 3 marked scripts will be deleted from this device." Cancelled, not run |
| 5 Downloads place | `92-downloads-place` | PASS, one nit: "Waiting" for about 30 s on Wi-Fi before the 7.4 MB arrived (WorkManager's start), then "Downloaded" (O4) |
| 5 Settings words under Library | `21-making` (text) | PASS: Account and preferences holds Sign in, Voices, Radio, Listen together, Export my data, About |
| 6 Bring your own script, file picker | `96-imported` | PASS: "Open a file" opened the system picker, a three-line text file filled Title (the file's name) and Script, "2 parts . 5 lines". The heading line of the file counted as a line (O5) |
| Light and dark | `103-light-own`, `100` | PASS, no truncation seen at 1080 x 2400. In a forced-light run the status bar icons drew white on white (door only: the doors change the app's theme, not the system bar; not a product path) |
| Touch targets | uiautomator bounds | PASS for buttons (48 dp and up); the trash icons on Record's "Yours" rows are 63 px glyphs inside the row's clickable |

### Defects found and fixed here

- **P1 Home hid its own Resume card on a cold start.** The card arrives after the on-air block, and a lazy list keeps the
  item it was showing when one appears above it, so the card sat above the top of the screen until the person scrolled up.
  Fix: `ListenScreen` takes a list state and goes back to the top when the card arrives and the list still rests where the
  arrival pushed it (`HomeResume.revealAfterArrival`, a scrolled list is left alone). Test: `HomeResumeTest`
  ("a list the card pushed down..."). Verified on the glass (`60-home-after-fix`).
- **P2 The genre link and the network sat on two baselines** ("MYSTERY" low, "- CBS" high) on every show head: the kicker Row
  was top-aligned and the link carries a 48 dp touch target. Fix: `GenreKicker` centers its Row. Verified (`110`).
- **P3 Rotating or folding in the middle of a take stranded the recorder.** The run, the line or the playback was launched in
  the composable's own coroutine scope; a rotation swaps the phone dock for the wide pane, which disposes that scope and
  cancels the run mid-listen. The phase stayed Listening, the screen said "Recording 1:51" and Stop, the microphone was
  closed (the system chip gone, `dumpsys audio` showed no input), and Stop did nothing (it called pause on a run nobody was
  awaiting). Diagnostic first: `EDDIAG` prints showed Stop reaching `RecordingSession.pause()` on the same session with
  the phase still Listening. Fix: `TakeWork` (a studio-long scope, cancelled in `StudioModel.close()`); every studio
  launch that records or plays a take goes through `StudioModel.launch`. Test: `TakeWorkTest` (a run survives the layout's
  scope; the layout's own scope would have ended it; closing the studio ends it). With `cancel()` made a no-op the third
  test fails ("closing the studio ends its work"). Verified: record, rotate, Stop, "Keep 1 take" (`62`).
- **P4 The "Recording" clock restarted at 0:01 on every rotation** (a local counter in the status row). Fix: the clock is
  taken from when the microphone opened (`StudioModel.listenSince`, `SystemClock.elapsedRealtime`). Verified: 0:14 across the turn.

### Open (not fixed, not blocking)

- O1 A line assigned by hand to a part keeps its speaker prefix ("BEN: Only me." is spoken with "BEN:" in it). The web and
  Apple paths were not compared.
- O2 The dead-input refusal ("No sound from this microphone.") needs a silent input; a live microphone always moves the meter.
  The path is covered by `MicCheckTest`; it was not seen on a device.
- O3 Join to a real room on the live Worker (and a class code) not run: no tool creates a room there.
- O4 "Waiting" for about 30 s at the start of a download on Wi-Fi; the status says nothing about why.
- O5 A script file's heading line (no speaker, no colon) counts as a line ("5 lines" for four speeches).
- O6 Record's "Yours" and Library's "On this device" list seven identical "The Albany Depot" rows (no date, no length of
  take, no way to tell them apart before opening one).
- O7 Now Playing's "Add to queue" is cut at its lower edge by the gesture bar on a 2400 px screen (scrolls).
- O8 `uiautomator dump` fails ("could not get idle state") while any media plays or the mini player's progress animates;
  `tools/adb_drive.py` needs a pause first (`KEYCODE_MEDIA_PAUSE`), or a fallback to a screenshot-only step.
